import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isProjectRoot } from './fs-atomic.mjs';
import { cleanPath, isExplicitApproval, isMemoryPath, isScratchPath, NEGATION_RE } from './memory-bootstrap.mjs';
import { checkCodeQuality, EDIT_TOOLS, extractCodeContent, getToolArgs, inspectShellWrites, isCodeMutationPath, isSpecArtifactPath, MUTATE_TOOLS, SLOP_PATTERNS, WRITE_TOOLS } from './shell-write-guard.mjs';
import { incrementTurnTelemetryCounter, updateConversationState } from './tool-chain-state.mjs';

export { EDIT_TOOLS, extractCodeContent, getToolArgs, isCodeMutationPath, isSpecArtifactPath, MUTATE_TOOLS, SLOP_PATTERNS, WRITE_TOOLS };
export const SUBAGENT_TOOLS = new Set(['invoke_subagent', 'swarm']);
const READONLY_ROLE_RE = /\b(?:scout|auditor|explorer|research|audit|reviewer|code-reviewer|test-runner)\b/i;
const NEGATION_PROMPT_RE = /(?:\b(?:do\s+not|don't|never|avoid|without|must\s+not|should\s+not)\s+(?:modify|edit|write|create|delete|fix|refactor|patch|update|change|touch|mutate|implement|commit)|не\s+(?:изменя|редактир|пиш|созда|удаля|прав|фикс|рефактор)[а-яё]*)\b[^.;\n]*/giu;
const MUTATING_PROMPT_RE = /\b(?:implement|refactor|edit|modify|write\s+(?:code|file|files|tests?)|create\s+(?:file|files|module|component)|delete\s+(?:file|files)|fix\s+(?:bug|bugs|error|issue|test)|patch|migrate|update\s+(?:code|file|config)|build\s+(?:feature|app|module))\b|(?:реализуй|исправь|почини|отрефактор|создай\s+файл|измени\s+код|напиши\s+код)/iu;

export function extractFileTarget(payload = {}) {
  const a = getToolArgs(payload);
  return cleanPath([a.Path, a.TargetFile, a.path, a.filePath, a.file_path, a.targetFile, a.target_file, a.file, a.File].find((v) => typeof v === 'string' && v.trim()) ?? '');
}

function isSmallLocalizedEdit(toolName, payload) {
  if (toolName !== 'edit_file' && toolName !== 'replace_file_content') return false;
  const a = getToolArgs(payload), target = a.Target ?? a.TargetContent ?? a.target ?? a.targetContent, rep = a.Replacement ?? a.ReplacementContent ?? a.replacement ?? a.replacementContent;
  if (typeof target !== 'string' || typeof rep !== 'string') return false;
  return target.length > 0 && target.length <= 600 && rep.length <= 600 && target.split(/\r?\n/).length <= 15 && rep.split(/\r?\n/).length <= 15;
}

export function isReadOnlySubagent(payload) {
  const args = getToolArgs(payload), typeName = String(args.TypeName ?? args.typeName ?? '').trim().toLowerCase(), action = String(args.action ?? '').trim().toLowerCase();
  if (typeName === 'self') return false;
  if (action === 'status' || action === 'models') return true;
  const stripped = String(args.Prompt ?? args.prompt ?? args.brief ?? '').replace(NEGATION_PROMPT_RE, '');
  const hasMut = MUTATING_PROMPT_RE.test(stripped);
  if (typeName === 'research') return !hasMut;
  if (hasMut || (action === 'add' && (args.workspace === 'share' || args.workspace === 'branch'))) return false;
  return READONLY_ROLE_RE.test(String(args.Role ?? args.role ?? '').trim());
}

function validateSingleQuestion(q, idx) {
  if (/select\s+all\s+that\s+apply/i.test(String(q?.question || ''))) return `ask_question[${idx}]: remove "select all that apply".`;
  const opts = q?.options;
  if (!Array.isArray(opts) || opts.length < 2 || opts.length > 4) return `ask_question[${idx}]: provide 2-4 options.`;
  if (!String(opts[0] || '').trim().startsWith('(Recommended)')) return `ask_question[${idx}]: options[0] must start with "(Recommended)".`;
  for (const raw of opts) {
    const opt = String(raw || '').trim();
    if (/^(?:\(?other\)?|другое)$/i.test(opt)) return `ask_question[${idx}]: omit "Other" option.`;
    if (/^\d+[.)]\s+/.test(opt)) return `ask_question[${idx}]: omit manual option numbering ("1. ").`;
  }
  return null;
}

export function validateAskQuestion(payload = {}) {
  const questions = getToolArgs(payload)?.questions;
  if (!Array.isArray(questions) || questions.length === 0) return { allowed: false, decision: 'deny', reason: 'ask_question requires a non-empty questions array.' };
  for (let i = 0; i < questions.length; i++) {
    const err = validateSingleQuestion(questions[i], i);
    if (err) return { allowed: false, decision: 'deny', reason: err };
  }
  return { allowed: true };
}

function shouldEnforceLifecycle(tool, payload, convEntry, workspace) {
  if (!SUBAGENT_TOOLS.has(tool) || process.env.ANTIGRAVITY_ENFORCE_GATES === '1') return true;
  if (fs.existsSync(path.join(workspace, 'memory')) || isProjectRoot(workspace)) return true;
  if (convEntry.memoryInitialized || convEntry.memoryBriefInjected || convEntry.memoryRead || convEntry.gate0Passed || convEntry.specDrafted) return true;
  const a = getToolArgs(payload);
  return Boolean(a.TypeName || a.typeName || a.Role || a.role || a.Prompt || a.prompt || a.brief || a.action);
}

export function denyWithCap(convId, userInput, turnAnchor, convEntry, field, reason) {
  const currentCount = convEntry?.[field] || 0;
  incrementTurnTelemetryCounter({ conversationId: convId, lastUserInput: userInput, turnAnchor, field });
  const cappedReason = currentCount >= 2 ? `${reason} (Retry limit reached: bypassing gates is prohibited; human approval required).` : reason;
  return { allowed: false, decision: 'deny', reason: cappedReason };
}

function checkSpecWrite(payload) {
  const args = getToolArgs(payload), meta = args.ArtifactMetadata ?? args.artifactMetadata ?? {}, content = extractCodeContent(args);
  if (!(meta.RequestFeedback === true || meta.requestFeedback === true) || !/\bAC-\d+/i.test(content)) return { allowed: false, decision: 'deny', reason: 'Gate 1 SPEC Violation: SPEC-*.md must set ArtifactMetadata.RequestFeedback=true and include an AC-01 matrix.' };
  return { allowed: true };
}

function evaluateLeadGates(tool, payload, target, ctx) {
  const { convId, userInput, convEntry, transcript } = ctx, turnAnchor = transcript?.turnAnchor || '';
  const isResearch = SUBAGENT_TOOLS.has(tool) && isReadOnlySubagent(payload);
  if (!convEntry.gate0Passed && !transcript?.hasAskQuestion && !isResearch) return denyWithCap(convId, userInput, turnAnchor, convEntry, 'gate0Denies', 'Gate 0 Required: Call ask_question with 2-4 options ((Recommended) first) to align with the user.');
  if (WRITE_TOOLS.has(tool) && isSpecArtifactPath(target)) return checkSpecWrite(payload);
  if (MUTATE_TOOLS.has(tool) && isCodeMutationPath(target)) {
    const quality = checkCodeQuality(payload, target, tool, ctx.workspace);
    if (!quality.allowed) return quality;
  }
  const inputStr = typeof userInput === 'string' ? userInput : '', hasNegation = NEGATION_RE.test(inputStr);
  const userApproved = !hasNegation && Boolean(convEntry.specApproved || transcript?.hasSpecApproval || (convEntry.specDrafted && isExplicitApproval(inputStr)));
  if (userApproved && !convEntry.specApproved) updateConversationState(convId, { specApproved: true });
  const needsApproval = (SUBAGENT_TOOLS.has(tool) && !isReadOnlySubagent(payload)) || (!SUBAGENT_TOOLS.has(tool) && isCodeMutationPath(target));
  if (needsApproval && !userApproved) return denyWithCap(convId, userInput, turnAnchor, convEntry, 'gate1Denies', 'Gate 1 Required: Draft SPEC-YYYY-NNN (RequestFeedback=true) and obtain user approval before code/mutating subagents.');
  return { allowed: true };
}

export function evaluateMemoryAndLifecycleGate(toolName, payload, ctx) {
  const tool = String(toolName || '').replace(/^default_api:/i, '').toLowerCase();
  if (tool === 'ask_question') return validateAskQuestion(payload);
  if (tool === 'run_command') {
    const a = getToolArgs(payload), cmd = String(a.CommandLine ?? a.commandLine ?? a.command ?? a.cmd ?? payload?.command ?? payload?.cmd ?? '').trim();
    const sw = cmd ? inspectShellWrites(cmd, ctx.workspace) : { allowed: true, hasCodeWrite: false };
    if (!sw.allowed) return sw;
    if (!sw.hasCodeWrite || ctx.isSubagent) return { allowed: true };
    if (!ctx.convEntry.memoryRead && !ctx.convEntry.memoryBriefInjected && !ctx.transcript?.hasMemoryRead) return denyWithCap(ctx.convId, ctx.userInput, ctx.transcript?.turnAnchor || '', ctx.convEntry, 'memoryReadGateDenies', 'Carpati Memory Gate: Read memory/logs/ActiveSprintLog.md & memory/Index.md before modifying files or invoking subagents.');
    return evaluateLeadGates(tool, payload, sw.codeTarget, ctx);
  }
  if (!MUTATE_TOOLS.has(tool) && !SUBAGENT_TOOLS.has(tool)) return { allowed: true };
  if (!shouldEnforceLifecycle(tool, payload, ctx.convEntry, ctx.workspace)) return { allowed: true };
  const target = extractFileTarget(payload);
  if (!SUBAGENT_TOOLS.has(tool) && (isMemoryPath(target) || isScratchPath(target))) return { allowed: true };
  if (ctx.isSubagent) return MUTATE_TOOLS.has(tool) && isCodeMutationPath(target) ? checkCodeQuality(payload, target, tool, ctx.workspace) : { allowed: true };
  if (!ctx.convEntry.memoryRead && !ctx.convEntry.memoryBriefInjected && !ctx.transcript?.hasMemoryRead) return denyWithCap(ctx.convId, ctx.userInput, ctx.transcript?.turnAnchor || '', ctx.convEntry, 'memoryReadGateDenies', 'Carpati Memory Gate: Read memory/logs/ActiveSprintLog.md & memory/Index.md before modifying files or invoking subagents.');
  if (isSmallLocalizedEdit(tool, payload)) return checkCodeQuality(payload, target, tool, ctx.workspace);
  return evaluateLeadGates(tool, payload, target, ctx);
}
