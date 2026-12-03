import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { checkSensitivePathAccess } from './command-guard.mjs';
import { tokenizeSegment, unwrapShellWrappers } from './command-unwrap.mjs';
import { cleanPath, isMemoryPath, isScratchPath } from './memory-bootstrap.mjs';

export const WRITE_TOOLS = new Set(['write_file', 'create_file', 'write_to_file']);
export const EDIT_TOOLS = new Set(['edit_file', 'replace_file_content', 'multi_replace_file_content']);
export const MUTATE_TOOLS = new Set([...WRITE_TOOLS, ...EDIT_TOOLS]);
export const CODE_EXT_RE = /\.(?:mjs|js|cjs|ts|tsx|jsx|py|ps1|vue|svelte|go|rs|java|cs|cpp|c|h|kt|swift|dart|sh|bash|rb|php|sql|tf|toml|xml|css|scss|html|json|yaml|yml)$/i;
export const CODE_DIR_RE = /(?:^|\/)(?:src|scripts|tests|hooks|harness|app|lib)(?:\/|$)/i;
export const SLOP_PATTERNS = [/APCA\s+(?:AAA|AA)\s+PASS/i, /WCAG\s+2\.\d\s+(?:AAA|AA)\s+PASS/i, /APCA\s+Lc\s+\d+/i, /STATUS\s*\/\/\s*NODE-PULSE/i, /v\d+\.\d+\.\d+\s*\/\/\s*SPEC/i, /HEX-AERO-DS\s*\/\/\s*v/i, /CARD\s*\/\/\s*CHAMFER/i, /System:\s*Operational/i, /AI\s*Core:\s*Ready/i, /Status:\s*Online/i, /INITIALIZING\.\.\./i];
const IGNORE_TARGET_RE = /^(?:\/dev\/(?:null|stdout|stderr|stdin)|nul|con|prn|aux|&\d+)$/i;

export const getToolArgs = (payload = {}) => payload?.toolCall?.args ?? payload?.tool_args ?? payload?.toolArgs ?? payload?.arguments ?? {};
export const isSpecArtifactPath = (fp) => Boolean(fp && typeof fp === 'string' && /(?:^|\/)SPEC-[A-Za-z0-9_-]+\.md$/i.test(cleanPath(fp)));
export function extractCodeContent(args = {}) {
  const direct = args.Content ?? args.CodeContent ?? args.content ?? args.codeContent ?? args.Replacement ?? args.ReplacementContent ?? args.replacement ?? args.replacementContent ?? args.Text ?? args.text;
  if (typeof direct === 'string') return direct;
  return Array.isArray(args.ReplacementChunks) ? args.ReplacementChunks.map((c) => c?.ReplacementContent ?? '').join('\n') : '';
}
export function isCodeMutationPath(filePath) {
  const cleaned = cleanPath(filePath);
  if (!cleaned || isMemoryPath(cleaned) || isScratchPath(cleaned) || isSpecArtifactPath(cleaned)) return false;
  return CODE_DIR_RE.test(cleaned) || CODE_EXT_RE.test(cleaned) || /(?:^|\/)(?:Dockerfile|Makefile)$/i.test(cleaned);
}
function chunkTargetLines(c) {
  if (typeof c?.TargetContent === 'string' && c.TargetContent.length > 0) return c.TargetContent.split(/\r?\n/).length;
  if (Number.isFinite(Number(c?.StartLine)) && Number.isFinite(Number(c?.EndLine))) return Math.max(0, Number(c.EndLine) - Number(c.StartLine) + 1);
  return 0;
}
function computeProjectedLines(existingLines, tool, args) {
  if (tool !== 'multi_replace_file_content') {
    const tgt = args.Target ?? args.TargetContent ?? args.target ?? args.targetContent ?? '', rep = args.Replacement ?? args.ReplacementContent ?? args.replacement ?? args.replacementContent ?? '';
    return existingLines - (tgt ? String(tgt).split(/\r?\n/).length : 0) + (rep ? String(rep).split(/\r?\n/).length : 0);
  }
  let delta = 0;
  for (const c of (Array.isArray(args.ReplacementChunks) ? args.ReplacementChunks : [])) {
    const rep = String(c?.ReplacementContent ?? '');
    delta += (rep ? rep.split(/\r?\n/).length : 0) - chunkTargetLines(c);
  }
  return existingLines + delta;
}
export function checkCodeQuality(payload, target, tool = '', workspace = '') {
  const args = getToolArgs(payload), content = extractCodeContent(args);
  if (!target.includes('/tests/') && !target.includes('\\tests\\')) {
    for (const pat of SLOP_PATTERNS) if (pat.test(content)) return { allowed: false, decision: 'deny', reason: 'Anti-Slop Violation (Rule R-41): Synthetic telemetry or fake audit badge detected in code.' };
  }
  if (target.endsWith('.json') || target.endsWith('AGENTS.md')) return { allowed: true };
  if (EDIT_TOOLS.has(tool) && target) {
    const resolved = path.isAbsolute(target) ? target : path.resolve(workspace || process.cwd(), target);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      const existing = fs.readFileSync(resolved, 'utf8').split(/\r?\n/).length, projected = computeProjectedLines(existing, tool, args);
      if (existing > 150 && projected > existing) return { allowed: false, decision: 'deny', reason: `Legacy Ratchet Violation (Rule 04): File >150 lines must not grow (${existing} -> ${projected}L).` };
      if (existing <= 150 && projected > 150) return { allowed: false, decision: 'deny', reason: `Micro-Modularity Law Violation (Rule 04): Edit pushes source file over 150 lines (${projected}L).` };
      return { allowed: true };
    }
  }
  return content.split(/\r?\n/).length > 150 ? { allowed: false, decision: 'deny', reason: 'Micro-Modularity Law Violation (Rule 04): New source file exceeds 150 lines ceiling.' } : { allowed: true };
}
function extractPsWriteTarget(seg) {
  const m = seg.match(/\b(Out-File|Set-Content|Add-Content)\b([^\n;|&]+)/i);
  if (!m) return null;
  const cmd = m[1].toLowerCase(), tokens = tokenizeSegment(m[2]);
  let target = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].toLowerCase();
    if ((t === '-filepath' || t === '-path' || t === '-literalpath') && tokens[i + 1]) { target = tokens[i + 1]; break; }
    if (!tokens[i].startsWith('-') && !target) target = tokens[i];
  }
  return target ? { target, isAppend: cmd === 'add-content' || /-append\b/i.test(m[2]) } : null;
}
function collectInlineFileWrites(seg, writes) {
  if (/\bpython[0-9.]*\s+[^\n]*?-c\b/i.test(seg)) {
    for (const m of seg.matchAll(/open\(\s*['"]([^'"]+)['"]\s*,\s*['"]([wa])/gi)) writes.push({ target: m[1], isAppend: m[2].toLowerCase() === 'a' });
    for (const m of seg.matchAll(/Path\(\s*['"]([^'"]+)['"]\s*\)\.write_(?:text|bytes)\(/gi)) writes.push({ target: m[1], isAppend: false });
  }
  if (!/\b(?:node|nodejs)\s+[^\n]*?(?:-e|--eval)\b/i.test(seg)) return;
  for (const m of seg.matchAll(/fs\.(?:promises\.)?(writeFileSync|writeFile|appendFileSync|appendFile)\(\s*['"]([^'"]+)['"]/gi)) writes.push({ target: m[2], isAppend: m[1].toLowerCase().startsWith('append') });
}
function collectSegmentWrites(seg, writes) {
  for (const m of seg.matchAll(/(?:^|[^0-9>=&-])(>>?)\s*(?!&\d)(?:"([^"]+)"|'([^']+)'|([^\s;|&><]+))/g)) writes.push({ target: m[2] || m[3] || m[4], isAppend: m[1] === '>>' });
  for (const m of seg.matchAll(/\btee\b((?:\s+-[aiup]+\b)*)\s+(?:"([^"]+)"|'([^']+)'|([^\s;|&><-]+))/gi)) writes.push({ target: m[2] || m[3] || m[4], isAppend: /-[a-z]*a/i.test(m[1] || '') });
  for (const m of seg.matchAll(/\bsed\b[^\n]*(?:\s-[A-Za-z]*i|\s--in-place)[^\n]*\s(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_./\\:-]+))\s*$/gi)) writes.push({ target: m[1] || m[2] || m[3], isAppend: false });
  const ps = extractPsWriteTarget(seg);
  if (ps) writes.push(ps);
  collectInlineFileWrites(seg, writes);
}
function exceedsRatchet(cleaned, isAppend, workspace) {
  if (!isAppend || !workspace) return false;
  const resolved = path.isAbsolute(cleaned) ? cleaned : path.resolve(workspace, cleaned);
  return fs.existsSync(resolved) && fs.statSync(resolved).isFile() && fs.readFileSync(resolved, 'utf8').split(/\r?\n/).length >= 150;
}
export function inspectShellWrites(command, workspace = '') {
  const writes = [];
  for (const seg of unwrapShellWrappers(command)) collectSegmentWrites(seg, writes);
  let hasCodeWrite = false, codeTarget = '';
  for (const w of writes) {
    const cleaned = cleanPath(w.target);
    if (!cleaned || IGNORE_TARGET_RE.test(cleaned)) continue;
    const sens = checkSensitivePathAccess(cleaned);
    if (sens) return { allowed: false, decision: 'deny', reason: `BLOCKED by AUC (${sens.rule}): ${sens.reason}.` };
    if (!isCodeMutationPath(cleaned)) continue;
    hasCodeWrite = true;
    if (!codeTarget) codeTarget = cleaned;
    if (exceedsRatchet(cleaned, w.isAppend, workspace)) return { allowed: false, decision: 'deny', reason: `Legacy Ratchet Violation (Rule 04): Shell append to ${cleaned} exceeds 150 lines ceiling.` };
  }
  if (!hasCodeWrite) return { allowed: true, hasCodeWrite: false, codeTarget: '' };
  if (String(command || '').split(/\r?\n/).length > 150) return { allowed: false, decision: 'deny', reason: 'Micro-Modularity Law Violation (Rule 04): Shell write exceeds 150 lines ceiling.' };
  for (const pat of SLOP_PATTERNS) if (!/(?:^|\/)tests\//i.test(codeTarget) && pat.test(command)) return { allowed: false, decision: 'deny', reason: 'Anti-Slop Violation (Rule R-41): Synthetic telemetry or fake audit badge detected in shell write.' };
  return { allowed: true, hasCodeWrite: true, codeTarget };
}
