#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { extractConvId, isMainModule, readStdinText, resolveRuntimeStateDir, resolveWorkspaceRoot, tryParseJson, withStateLock, writeJsonAtomic } from './fs-atomic.mjs';
import { extractFileTarget, getToolArgs, isCodeMutationPath, isSpecArtifactPath } from './gate-lifecycle.mjs';
import { captureRlFromAskQuestion, isUiOrEditorialFile } from './intent-router.mjs';
import { extractSpawnedIdsFromTranscript, isMemoryPath, isMemoryScriptCmd, resolveTranscriptPath } from './memory-bootstrap.mjs';
import { isKnownSubagent, registerSubagent, updateConversationState } from './tool-chain-state.mjs';

let auditUiContent = null;
try { ({ auditUiContent } = await import('../scripts/audit-ui.mjs')); } catch {}

const WRITE_TOOLS = new Set(['write_file', 'create_file', 'write_to_file']);
const EDIT_TOOLS = new Set(['edit_file', 'replace_file_content', 'multi_replace_file_content']);
const READ_TOOLS = new Set(['read_file', 'view_file']);
const UI_AUDIT_TARGET_RE = /\.(?:tsx|jsx|vue|svelte|html|css|scss)$|(?:^|\/)locales\/ru\/[^/]+\.json$|\.ru\.json$/i;
const UI_AUDIT_SKIP_RE = /(?:^|\/)(?:memory|scratch|tests|dist|node_modules)\//i;

function extractSpawnedConvId(payload, convId = '') {
  const result = payload?.result ?? payload?.toolResult;
  if (result && typeof result === 'object') {
    const direct = result.conversationId ?? result.conversation_id ?? result.subagentConversationId ?? result.id;
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
  }
  const text = typeof result === 'string' ? result : JSON.stringify(result || '');
  const match = text.match(/conversationId["':=\s\\]+([a-zA-Z0-9_-]{8,})/i);
  if (match && match[1] !== convId) return match[1];
  const ids = extractSpawnedIdsFromTranscript(resolveTranscriptPath({ ...payload, conversationId: convId }), convId);
  return ids[0] || '';
}

function resolveIncidentLogPath(workspace) {
  if (process.env.ANTIGRAVITY_INCIDENTS_PATH) return process.env.ANTIGRAVITY_INCIDENTS_PATH;
  const memDir = path.join(workspace, 'memory');
  return fs.existsSync(memDir) ? path.join(memDir, 'logs', 'harness_incidents.json') : path.join(workspace, 'scratch', 'logs', 'harness_incidents.json');
}

function appendIncident(workspace, command, exitCode, errorSlice) {
  const logPath = resolveIncidentLogPath(workspace);
  withStateLock(logPath, () => {
    const existing = fs.existsSync(logPath) ? tryParseJson(fs.readFileSync(logPath, 'utf8'), []) : [];
    const list = Array.isArray(existing) ? existing : [];
    list.push({ timestamp: new Date().toISOString(), command: command || 'unknown', exitCode: exitCode ?? 'error', errorSlice });
    writeJsonAtomic(logPath, list.slice(-50));
  });
}

function extractResultText(payload) {
  try {
    const err = payload?.error ?? payload?.result?.error;
    if (typeof err === 'string' && err.trim()) return err;
    if (err && typeof err === 'object') return err.message || JSON.stringify(err);
    if (typeof payload?.result?.stderr === 'string' && payload.result.stderr) return payload.result.stderr;
    if (typeof payload?.result?.output === 'string' && payload.result.output) return payload.result.output;
    if (typeof payload?.result?.stdout === 'string' && payload.result.stdout) return payload.result.stdout;
    return typeof payload?.result === 'string' ? payload.result : '';
  } catch { return ''; }
}

function isAskQuestionCancelled(payload) {
  const r = payload?.result ?? payload?.toolResult;
  if (!r) return false;
  if (typeof r === 'object') {
    if (r.cancelled === true || r.canceled === true || r.error) return true;
    const st = String(r.status || '').toLowerCase();
    if (st === 'cancelled' || st === 'canceled' || st === 'error' || st === 'aborted') return true;
  }
  const txt = typeof r === 'string' ? r : JSON.stringify(r);
  return /^(?:cancelled|canceled|aborted|user\s+cancelled|error:)/i.test(txt.trim());
}

function handleCommandResult(convId, workspace, stateDir, payload, isFailure) {
  const args = getToolArgs(payload), cmd = String(args.CommandLine ?? args.commandLine ?? args.command ?? payload?.commandLine ?? '').trim();
  if (isFailure) {
    const exitCode = payload?.result?.exit_code ?? payload?.result?.exitCode ?? payload?.exitCode;
    appendIncident(stateDir, cmd, exitCode, extractResultText(payload).slice(0, 500));
    return {};
  }
  if (!isMemoryScriptCmd(cmd) || /^\s*(?:echo|write-output|printf|rem|::|#)\b/i.test(cmd)) return {};
  const out = extractResultText(payload), patch = {};
  const hasSprint = fs.existsSync(path.join(workspace, 'memory', 'logs', 'ActiveSprintLog.md'));
  const hasIndex = fs.existsSync(path.join(workspace, 'memory', 'Index.md'));
  if (/(?:^|[;&|\s"'\\/])get-memory-brief\.(?:ps1|mjs)\b/i.test(cmd) && hasSprint && hasIndex && !/\b(?:error|exception|not recognized|cannot find|failed)\b/i.test(out)) patch.memoryRead = true;
  if (/(?:^|[;&|\s"'\\/])audit-memory\.(?:ps1|mjs)\b/i.test(cmd) && hasIndex && !/\b(?:audit failed|failed|violations?\s*:\s*[1-9]|error)\b/i.test(out)) patch.memoryAudited = true;
  if (Object.keys(patch).length > 0) updateConversationState(convId, patch);
  return {};
}

function runUiPostToolAudit(workspace, stateDir, target) {
  const norm = String(target || '').replace(/\\/g, '/');
  if (!auditUiContent || !norm || !UI_AUDIT_TARGET_RE.test(norm) || UI_AUDIT_SKIP_RE.test(norm)) return {};
  const resolved = path.isAbsolute(target) ? target : path.resolve(workspace, target);
  if (!fs.existsSync(resolved)) return {};
  const { errors, warnings } = auditUiContent(fs.readFileSync(resolved, 'utf8'), resolved);
  const findings = [...errors, ...warnings];
  if (findings.length === 0) return {};
  const lines = findings.slice(0, 5).map((f) => `[${f.rule}] ${f.file}:${f.line} - ${f.message}`);
  const summary = `UI/Locale audit (${errors.length} error(s), ${warnings.length} warning(s)):\n${lines.join('\n')}`;
  if (errors.length > 0) appendIncident(stateDir, `ui-audit:${target}`, 1, summary.slice(0, 500));
  return { injectSteps: [{ systemMessage: { systemMessage: summary } }] };
}

function trackPostToolState(tool, convId, workspace, payload, isFailure) {
  const stateDir = resolveRuntimeStateDir(payload);
  if (tool === 'run_command') return handleCommandResult(convId, workspace, stateDir, payload, isFailure);
  if (isFailure) return {};
  if (tool === 'ask_question') {
    const qs = getToolArgs(payload)?.questions;
    if (!Array.isArray(qs) || qs.length === 0 || isAskQuestionCancelled(payload)) return {};
    const rlRes = captureRlFromAskQuestion(payload, convId);
    updateConversationState(convId, { gate0Passed: true, ...(rlRes.recorded ? { rlPollCompleted: true } : {}) });
  } else if (tool === 'search_web') {
    updateConversationState(convId, { factsVerified: true });
  } else if (READ_TOOLS.has(tool) && isMemoryPath(extractFileTarget(payload))) {
    updateConversationState(convId, { memoryRead: true });
  } else if (WRITE_TOOLS.has(tool) || EDIT_TOOLS.has(tool)) {
    const target = extractFileTarget(payload), uiPatch = !isKnownSubagent(payload) && isUiOrEditorialFile(target) ? { uiTouched: true } : {};
    if (WRITE_TOOLS.has(tool) && isSpecArtifactPath(target)) updateConversationState(convId, { specDrafted: true });
    else if (isMemoryPath(target)) updateConversationState(convId, { memoryRead: true });
    else if (!isKnownSubagent(payload) && isCodeMutationPath(target)) updateConversationState(convId, { hasCodeMutation: true, memoryAudited: false, ...uiPatch });
    else if (uiPatch.uiTouched) updateConversationState(convId, uiPatch);
    return runUiPostToolAudit(workspace, stateDir, target);
  } else if (tool === 'invoke_subagent' || (tool === 'swarm' && String(getToolArgs(payload)?.action || '').toLowerCase() === 'add')) {
    const spawned = extractSpawnedConvId(payload, convId), args = getToolArgs(payload);
    if (spawned) registerSubagent(spawned, { role: args.Role || args.role || args.name || '', type: args.TypeName || args.typeName || tool, parent: convId });
  }
  return {};
}

async function main() {
  const raw = await readStdinText().catch(() => '');
  const payload = raw.trim() ? tryParseJson(raw, null, (e) => console.error(`PostTool JSON warning: ${e.message}`)) : null;
  if (!payload) { process.stdout.write('{}'); return 0; }
  const rawTool = payload?.toolCall?.name ?? payload?.tool_name ?? payload?.toolName ?? payload?.name ?? '';
  const tool = String(rawTool).replace(/^default_api:/i, '').toLowerCase().trim();
  if (!tool) { process.stdout.write('{}'); return 0; }
  const rawExit = payload?.result?.exit_code ?? payload?.result?.exitCode ?? payload?.exitCode;
  const hasExit = rawExit !== undefined && rawExit !== null && String(rawExit).trim() !== '';
  const parsedExit = hasExit ? Number(rawExit) : 0;
  const isFailure = (hasExit && (!Number.isFinite(parsedExit) || parsedExit !== 0)) || Boolean(payload?.error ?? payload?.result?.error);
  const out = trackPostToolState(tool, extractConvId(payload), resolveWorkspaceRoot(payload), payload, isFailure);
  process.stdout.write(JSON.stringify(out));
  return 0;
}

if (isMainModule(import.meta.url)) process.exitCode = await main();
