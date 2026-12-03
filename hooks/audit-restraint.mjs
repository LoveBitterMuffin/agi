#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isMainModule, readStdinText, resolveWorkspaceRoot } from './fs-atomic.mjs';
import { extractCodeContent, extractFileTarget, getToolArgs, SLOP_PATTERNS } from './gate-lifecycle.mjs';
import { isMemoryPath, isScratchPath } from './memory-bootstrap.mjs';

const MAX_FILE_LINES = 150, MAX_FN_LINES = 30, MAX_NESTING = 3;
const SKIP_DIRS = new Set(['node_modules', 'dist', 'scratch', 'data', 'output', 'templates']);
const JS_FN_RE = /^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)|^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*=>\s*\{/;
const PY_FN_RE = /^(\s*)(?:async\s+)?def\s+([A-Za-z0-9_]+)\s*\(/;
const isCommentOrBlank = (t) => !t || t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('#');

function checkPyFnLengths(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(PY_FN_RE);
    if (!m) continue;
    const baseIndent = m[1].length;
    let end = i;
    for (let j = i + 1; j < lines.length; j++) {
      const t = lines[j].trim();
      if (!t || t.startsWith('#')) continue;
      if (lines[j].match(/^\s*/)[0].length <= baseIndent) break;
      end = j;
    }
    if (end - i + 1 > MAX_FN_LINES) out.push(`Line ${i + 1}: Function "${m[2]}" exceeds ${MAX_FN_LINES} lines (${end - i + 1}L)`);
  }
  return out;
}

function checkJsFnLengths(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(JS_FN_RE);
    if (!m) continue;
    const name = m[1] || m[2] || 'anonymous';
    let depth = 0, opened = false, end = i;
    for (let j = i; j < lines.length; j++) {
      const s = lines[j].replace(/(['"`])(?:\\.|(?!\1).)*\1/g, ''), opens = (s.match(/\{/g) || []).length, closes = (s.match(/\}/g) || []).length;
      if (opens > 0) opened = true;
      depth += opens - closes;
      end = j;
      if (opened && depth <= 0) break;
    }
    if (end - i + 1 > MAX_FN_LINES) out.push(`Line ${i + 1}: Function "${name}" exceeds ${MAX_FN_LINES} lines (${end - i + 1}L)`);
  }
  return out;
}

function detectIndentUnit(lines, isPy) {
  if (isPy) return 4;
  for (const l of lines) {
    if (isCommentOrBlank(l.trim())) continue;
    const m = l.match(/^( +)[^ ]/);
    if (m && (m[1].length === 2 || m[1].length === 6)) return 2;
  }
  return 4;
}

function checkNesting(lines, filePath) {
  const unit = detectIndentUnit(lines, filePath.endsWith('.py')), out = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (isCommentOrBlank(raw.trim())) continue;
    const m = raw.match(/^([ \t]+)/);
    if (!m) continue;
    const level = (m[1].match(/\t/g) || []).length + Math.floor(m[1].replace(/\t/g, '').length / unit);
    if (level > MAX_NESTING) out.push(`Line ${i + 1}: Cognitive nesting exceeds ${MAX_NESTING} levels (actual: ${level})`);
  }
  return out;
}

export function auditLines(lines, filePath) {
  const violations = [], isTestFile = /(?:^|[\\/])tests[\\/]/i.test(filePath);
  if (!isTestFile && lines.length > MAX_FILE_LINES && !filePath.endsWith('.json') && !filePath.endsWith('AGENTS.md')) {
    violations.push(`File exceeds ${MAX_FILE_LINES} lines (actual: ${lines.length} lines)`);
  }
  if (!isTestFile) {
    for (let i = 0; i < lines.length; i++) {
      for (const pat of SLOP_PATTERNS) if (pat.test(lines[i])) violations.push(`Line ${i + 1}: Prohibited AI Slop pattern detected (${pat})`);
    }
  }
  return violations.concat(filePath.endsWith('.py') ? checkPyFnLengths(lines) : checkJsFnLengths(lines), checkNesting(lines, filePath));
}

export const auditFile = (filePath) => auditLines(fs.readFileSync(filePath, 'utf8').split(/\r?\n/), filePath);

export function scanDir(dir) {
  if (!dir || !fs.existsSync(dir)) return [];
  if (fs.statSync(dir).isFile()) { const v = auditFile(dir); return v.length > 0 ? [{ file: dir, violations: v }] : []; }
  let all = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) all = all.concat(scanDir(fullPath));
    else if (/\.(ts|js|mjs|py|vue|tsx|jsx)$/.test(entry.name)) { const v = auditFile(fullPath); if (v.length > 0) all.push({ file: fullPath, violations: v }); }
  }
  return all;
}

function denyJson(reason) {
  console.error(reason);
  process.stdout.write(JSON.stringify({ decision: 'deny', reason }));
  return 0;
}

function handleHookPayload(payload) {
  const target = extractFileTarget(payload);
  if (!target || isMemoryPath(target) || isScratchPath(target) || !/\.(ts|js|mjs|py|vue|tsx|jsx)$/i.test(target)) {
    process.stdout.write('{"decision":"allow"}');
    return 0;
  }
  const rawContent = extractCodeContent(getToolArgs(payload));
  const content = rawContent || (fs.existsSync(target) && fs.statSync(target).isFile() ? fs.readFileSync(target, 'utf8') : '');
  if (!content) { process.stdout.write('{"decision":"allow"}'); return 0; }
  const v = auditLines(content.split(/\r?\n/), target);
  if (v.length > 0) return denyJson(`Ponytail & Micro-Modularity Violation (${target}): ${v.slice(0, 3).join('; ')}`);
  process.stdout.write('{"decision":"allow"}');
  return 0;
}

async function main() {
  if (!process.stdin.isTTY && process.argv.length <= 2) {
    let raw = '';
    try { raw = await readStdinText(); } catch (err) { return denyJson(`BLOCKED by AUC (payload-error): ${err.message}`); }
    let payload = null;
    if (raw.trim()) {
      try { payload = JSON.parse(raw); } catch { return denyJson('BLOCKED by AUC (invalid-json): Hook payload is not valid JSON.'); }
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return denyJson('BLOCKED by AUC (invalid-payload): Hook payload must be a JSON object.');
    return handleHookPayload(payload);
  }
  const target = process.argv[2] ? path.resolve(process.argv[2]) : resolveWorkspaceRoot({});
  if (!fs.existsSync(target)) { console.error(`Audit skipped: target directory does not exist (${target}).`); return 1; }
  const violations = scanDir(target);
  if (violations.length === 0) { console.log('Ponytail & Micro-Modularity Hard Gate: PASSED (0 violations).'); return 0; }
  console.error(`Ponytail & Micro-Modularity Hard Gate: FAILED (${violations.length} files violated).`);
  for (const item of violations) console.error(`\nFile: ${item.file}\n  - ${item.violations.join('\n  - ')}`);
  return 1;
}

if (isMainModule(import.meta.url)) process.exitCode = await main();
