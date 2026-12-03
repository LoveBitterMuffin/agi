import fs from 'node:fs';
import path from 'node:path';
import { buildTasteL0Brief } from './taste-ledger.mjs';

export const NEGATION_RE = /(?:(?<!\p{L})|\b)(?:(?<!больше\s+)не(?!\s+беспокой)|нет|отмена|стоп|отклонить|отклонено|отказываюсь|don'?t|not|wait|stop|reject|cancel|disagree)(?:(?!\p{L})|\b)/iu;
const STANDALONE_APPROVAL_RE = /^(?:proceed|approved?|confirm(?:ed)?|yes|go\s+ahead|ok|okay|lgtm|да|ок|хорошо|подтверждаю|утверждаю|продолжай(?:те)?|согласен|одобряю)[.!]?$/iu;
const EXPLICIT_APPROVAL_RE = /(?:\bthe\s+user\s+has\s+approved\s+this\s+document\b|(?:^|[.!]\s*)(?:proceed|approved?|confirm(?:ed)?|go\s+ahead|утверждаю|подтверждаю|продолжай(?:те)?)(?:\s*[,.!]|\s+(?:with|to|implementation|coding|spec|план|реализац)|\s*$))/iu;
const WRITE_TOOLS = new Set(['write_file', 'create_file', 'write_to_file']);
const READ_TOOLS = new Set(['read_file', 'view_file']);

const SPRINT_TMPL = ['# Active Sprint Log', '', '## Current Sprint', '- **Status:** Active', '- **Goal:** Project Development & Architecture Alignment', '- **Active Tasks:**', '  - [x] Initial Scaffolding & Verification', '  - [ ] Memory-Guided Feature Development', '', '## Recent Decisions', '- Adopted Antigravity Two-Layer Memory & Docs-as-Code pipeline.', '- Established strict micro-modularity and Gate 0 user alignment.'].join('\n');
const INDEX_TMPL = ['# AntiGravity Memory Index', '', '| ID | Chapter | Status | Version |', '| :--- | :--- | :--- | :--- |', '| CH-000 | [000_overview.md](wiki/chapters/000_overview.md) - High-level system overview | active | 1.0.0 |', '| CH-098 | [098_taste_canon.md](wiki/chapters/098_taste_canon.md) - RL Taste Canon & Preferences | active | 1.0.0 |', '| CH-099 | [099_learnings.md](wiki/chapters/099_learnings.md) - Learnings & pitfalls | active | 1.0.0 |'].join('\n');
const MOC_TMPL = ['# Memory Map of Content (MOC)', '', '- [Memory Index](Index.md)', '- [Active Sprint Log](logs/ActiveSprintLog.md)', '- [000 System Overview](wiki/chapters/000_overview.md)', '- [098 Taste Canon](wiki/chapters/098_taste_canon.md)', '- [099 Learnings](wiki/chapters/099_learnings.md)'].join('\n');
const OVERVIEW_TMPL = ['---', 'chapter_id: CH-000', 'version: 1.0.0', 'status: active', '---', '# 000: System Overview', '', '## System Identity & Core Contracts', 'Primary workspace architecture, runtime invariants, and tech stack boundaries.'].join('\n');
const TASTE_TMPL = ['---', 'chapter_id: CH-098', 'version: 1.0.0', 'status: active', '---', '# 098: RL Taste Canon & Preferences', '', '## Taste Preference Signals', 'Recorded style, proportion, color, and prose signals from user feedback.'].join('\n');
const LEARNINGS_TMPL = ['---', 'chapter_id: CH-099', 'version: 1.0.0', 'status: active', '---', '# 099: System Learnings & Known Pitfalls', '', '## Architectural Invariants', '1. Do not accumulate tool calls in main thread; delegate >=2 file tasks to subagents.', '2. Always execute Gate 0 ask_question before drafting specifications or coding.', '', '## 4. Template for Logging New Learnings', '```markdown', '### [LRN-YYYY-NNN] <Short Descriptive Title>', '- **Date / Trigger:** YYYY-MM-DD / <Command, Test, or Spec Context>', '- **Root Cause:** <Technical mechanism of the failure with file/line refs>', '- **Anti-Pattern:** <What failed and must be avoided>', '- **Deterministic Invariant:** <Concrete, verifiable rule preventing recurrence>', '```'].join('\n');

export function isExplicitApproval(text) {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (!trimmed || NEGATION_RE.test(trimmed)) return false;
  if (STANDALONE_APPROVAL_RE.test(trimmed)) return true;
  return !/\?\s*$/.test(trimmed) && EXPLICIT_APPROVAL_RE.test(trimmed);
}

function writeIfMissing(filePath, content, created) {
  if (fs.existsSync(filePath)) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  created.push(filePath);
}

export function ensureCarpatiMemory(workspace) {
  const mem = path.join(workspace, 'memory');
  for (const d of [mem, path.join(mem, 'logs'), path.join(mem, 'wiki', 'chapters'), path.join(mem, 'raw', 'inbox'), path.join(mem, 'raw', 'vault')]) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }
  const changelog = `# Changelog\n\n## [0.1.0] - ${new Date().toISOString().slice(0, 10)}\n### Added\n- Initial Carpati two-layer memory scaffold.\n`;
  const created = [];
  writeIfMissing(path.join(mem, 'raw', 'inbox', '.gitkeep'), '', created);
  writeIfMissing(path.join(mem, 'raw', 'vault', '.gitkeep'), '', created);
  writeIfMissing(path.join(mem, 'logs', 'ActiveSprintLog.md'), SPRINT_TMPL, created);
  writeIfMissing(path.join(mem, 'logs', 'CHANGELOG.md'), changelog, created);
  writeIfMissing(path.join(mem, 'MOC.md'), MOC_TMPL, created);
  writeIfMissing(path.join(mem, 'Index.md'), INDEX_TMPL, created);
  writeIfMissing(path.join(mem, 'wiki', 'chapters', '000_overview.md'), OVERVIEW_TMPL, created);
  writeIfMissing(path.join(mem, 'wiki', 'chapters', '098_taste_canon.md'), TASTE_TMPL, created);
  writeIfMissing(path.join(mem, 'wiki', 'chapters', '099_learnings.md'), LEARNINGS_TMPL, created);
  return { initialized: created.length > 0, created, memoryDir: mem };
}

const readLines = (fp) => (fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0) : []);

export function buildL0Brief(workspace) {
  const mem = path.join(workspace, 'memory');
  if (!fs.existsSync(mem)) return '';
  const sprint = readLines(path.join(mem, 'logs', 'ActiveSprintLog.md')).slice(0, 8);
  const index = readLines(path.join(mem, 'Index.md')).filter((l) => l.includes('wiki/chapters/')).slice(0, 6);
  const learn = readLines(path.join(mem, 'wiki', 'chapters', '099_learnings.md')).filter((l) => /^(\d+\.\s+|###\s+\[?LRN-|-\s+\*\*Deterministic Invariant)/.test(l.trim())).slice(0, 6);
  const taste = buildTasteL0Brief({ workspace, maxLines: 8 });
  const out = ['# L0 Carpati Memory Brief'];
  if (sprint.length) out.push('## ActiveSprintLog', ...sprint);
  if (index.length) out.push('## Chapters', ...index);
  if (learn.length) out.push('## Key Invariants & Learnings', ...learn);
  if (taste) out.push(...taste.split('\n'));
  return out.slice(0, 34).join('\n');
}

export const cleanPath = (p) => (typeof p === 'string' ? p.trim().replace(/^["']+|["']+$/g, '').trim().replace(/\\+/g, '/') : '');
export const isMemoryPath = (p) => Boolean(p && /(?:^|\/)memory(?:\/|$)/i.test(cleanPath(p)));
export const isScratchPath = (p) => Boolean(p && /(?:^|\/)(?:scratch|brain)(?:\/|$)/i.test(cleanPath(p)));
export const isMemoryScriptCmd = (c) => Boolean(c && typeof c === 'string' && /(?:get-memory-brief|audit-memory|record-learning|sync-spec|wiki-brief)/i.test(c));

export function scanTranscriptLifecycle(rows, helpers, turnStartIdx = -1) {
  let hasMemoryRead = false, hasAskQuestion = false, sawSpec = false, hasSpecApproval = false, hasMemoryAudited = false;
  for (let i = 0; i < rows.length; i++) {
    const { step } = rows[i];
    for (const tc of helpers.stepCalls(step)) {
      const name = helpers.callName(tc), args = helpers.callArgs(tc) || {};
      const raw = args.Path ?? args.TargetFile ?? args.path ?? args.filePath ?? args.file_path ?? args.targetFile ?? args.target_file ?? args.file ?? args.File ?? '';
      const target = cleanPath(raw).toLowerCase(), cmd = String(args.CommandLine ?? args.commandLine ?? args.command ?? '').trim();
      if ((READ_TOOLS.has(name) && isMemoryPath(target)) || (name === 'run_command' && /get-memory-brief/i.test(cmd))) hasMemoryRead = true;
      if ((turnStartIdx < 0 || i > turnStartIdx) && name === 'run_command' && /audit-memory(?:\.ps1|\.mjs)?/i.test(cmd) && !/^\s*(?:echo|write-output|printf|#)/i.test(cmd)) hasMemoryAudited = true;
      if (name === 'ask_question') hasAskQuestion = true;
      if (WRITE_TOOLS.has(name) && /(?:^|\/)spec-[^/]+\.md$/i.test(target)) { sawSpec = true; hasSpecApproval = false; }
    }
    if (helpers.isStepType(step, 'USER_INPUT')) {
      const text = helpers.stepText(step);
      if (NEGATION_RE.test(text)) hasSpecApproval = false;
      else if (sawSpec && isExplicitApproval(text) && (turnStartIdx < 0 || i >= turnStartIdx)) hasSpecApproval = true;
    }
  }
  return { hasMemoryRead, hasAskQuestion, hasSpecApproval, hasMemoryAudited };
}

export function resolveBrainTranscriptPath(convId, appDataDir = '') {
  const base = appDataDir ? path.join(appDataDir, 'brain') : (process.env.ANTIGRAVITY_BRAIN_DIR || path.join(process.env.USERPROFILE || process.env.HOME || '', '.gemini', 'antigravity', 'brain'));
  return path.join(base, convId, '.system_generated', 'logs', 'transcript.jsonl');
}

export function resolveTranscriptPath(payload = {}) {
  const given = payload?.transcriptPath ?? payload?.transcript_path;
  if (typeof given === 'string' && given.trim() && fs.existsSync(given.trim())) return given.trim();
  const convId = String(payload?.conversation_id ?? payload?.conversationId ?? '').trim();
  if (convId && convId !== 'default') {
    const brainPath = resolveBrainTranscriptPath(convId, payload?.appDataDir || '');
    if (fs.existsSync(brainPath)) return brainPath;
  }
  return '';
}

export function detectSubagentFromTranscript(convId, payload = {}) {
  if (!convId || convId === 'default') return false;
  const tPath = resolveTranscriptPath({ ...payload, conversationId: convId });
  if (!tPath || !fs.existsSync(tPath)) return false;
  let fd;
  try {
    fd = fs.openSync(tPath, 'r');
    const buf = Buffer.alloc(65536), n = fs.readSync(fd, buf, 0, 65536, 0);
    const str = buf.subarray(0, n).toString('utf8');
    return /\[Message\]\s+timestamp=.*sender=[a-zA-Z0-9_-]+/i.test(str) || (/###\s*1\.\s*Role\s*&\s*Objective/i.test(str) && /SYSTEM_MESSAGE|subagent/i.test(str));
  } catch { return false; }
  finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}

function collectSpawnedFromLine(line, parentConvId, ids) {
  let text = line;
  try { const s = JSON.parse(line); text = typeof s?.content === 'string' ? s.content : JSON.stringify(s); } catch {}
  if (!/subagent|invoke_subagent|logAbsoluteUri/i.test(text)) return;
  for (const re of [/conversationId["':=\s\\]+([a-zA-Z0-9_-]{8,})/gi, /brain[/\\]+([a-zA-Z0-9_-]{8,})[/\\]/gi]) {
    for (const m of text.matchAll(re)) if (m[1] !== parentConvId && !ids.includes(m[1])) ids.push(m[1]);
  }
}

export function extractSpawnedIdsFromTranscript(transcriptPath, parentConvId = '') {
  if (!transcriptPath || typeof transcriptPath !== 'string' || !fs.existsSync(transcriptPath)) return [];
  let fd;
  try {
    const size = fs.statSync(transcriptPath).size;
    if (size <= 0) return [];
    const start = Math.max(0, size - 65536), buf = Buffer.alloc(size - start);
    fd = fs.openSync(transcriptPath, 'r');
    fs.readSync(fd, buf, 0, buf.length, start);
    const lines = buf.toString('utf8').split(/\r?\n/).filter(Boolean).slice(-20), ids = [];
    for (let i = lines.length - 1; i >= 0; i--) collectSpawnedFromLine(lines[i], parentConvId, ids);
    return ids;
  } catch { return []; }
  finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}
