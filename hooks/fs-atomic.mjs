import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SLEEP_ARR = new Int32Array(new SharedArrayBuffer(4));
const RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const PROJECT_MARKERS = ['.agents', '.git', 'package.json', 'AGENTS.md', 'pyproject.toml', 'Cargo.toml', 'memory'];

export function isMainModule(metaUrl) {
  if (!process.argv[1] || !metaUrl) return false;
  const a = path.resolve(process.argv[1]), b = path.resolve(fileURLToPath(metaUrl));
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

export function extractConvId(payload = {}) {
  const id = payload?.conversation_id ?? payload?.conversationId;
  return typeof id === 'string' && id.trim() ? id.trim() : 'default';
}

export function sleepSync(ms) {
  Atomics.wait(SLEEP_ARR, 0, 0, ms);
}

export function tryParseJson(raw, fallback = null, onError = null) {
  try { return JSON.parse(raw); } catch (err) { if (onError) onError(err); return fallback; }
}

export function readFileRetry(filePath, encoding = 'utf8') {
  for (let attempt = 0; attempt < 5; attempt++) {
    try { return fs.readFileSync(filePath, encoding); } catch (err) {
      if (!RETRY_CODES.has(err.code) || attempt === 4) throw err;
      sleepSync(10 * (attempt + 1));
    }
  }
  return '';
}

function handleRenameFailure(tmp, err, attempt) {
  if (!RETRY_CODES.has(err.code) || attempt === 7) {
    if (fs.existsSync(tmp)) try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
  sleepSync(12 * (attempt + 1));
}

export function writeTextAtomic(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  for (let attempt = 0; attempt < 8; attempt++) {
    try { fs.renameSync(tmp, filePath); return; } catch (err) { handleRenameFailure(tmp, err, attempt); }
  }
}

export const writeJsonAtomic = (filePath, data) => writeTextAtomic(filePath, JSON.stringify(data, null, 2));

function cleanStaleLock(lockPath, staleMs = 5000) {
  try {
    if (Date.now() - fs.statSync(lockPath).mtimeMs <= staleMs) return;
    const stale = `${lockPath}.stale.${process.pid}.${Math.random().toString(16).slice(2, 6)}`;
    fs.renameSync(lockPath, stale);
    try { fs.unlinkSync(stale); } catch {}
  } catch (err) {
    if (err.code !== 'ENOENT' && !RETRY_CODES.has(err.code)) throw err;
  }
}

function acquireLock(lockPath, lockTimeoutMs = 3000) {
  const deadline = Date.now() + Math.max(2500, lockTimeoutMs);
  while (true) {
    try { return fs.openSync(lockPath, 'wx'); } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      cleanStaleLock(lockPath, 5000);
      if (Date.now() >= deadline) throw new Error(`Timed out acquiring state lock: ${lockPath}`);
      sleepSync(15);
    }
  }
}

export function withStateLock(filePath, fn, lockTimeoutMs = 3000) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const lockPath = `${filePath}.lock`, fd = acquireLock(lockPath, lockTimeoutMs);
  try { return fn(); } finally {
    fs.closeSync(fd);
    try { fs.unlinkSync(lockPath); } catch (err) { if (err.code !== 'ENOENT') console.error(`Lock cleanup warning: ${err.message}`); }
  }
}

export function samePath(a, b) {
  if (!a || !b) return false;
  const pa = path.resolve(a), pb = path.resolve(b);
  return process.platform === 'win32' ? pa.toLowerCase() === pb.toLowerCase() : pa === pb;
}

export function isExplicitWorkspaceTarget(payload = {}) {
  const wsPath = Array.isArray(payload?.workspacePaths) ? payload.workspacePaths.find((p) => typeof p === 'string' && p.trim()) : null;
  return Boolean(wsPath || payload?.workspaceRoot || payload?.workspace || payload?.cwd || payload?.projectRoot || process.env.ANTIGRAVITY_WORKSPACE || process.env.WORKSPACE_ROOT);
}

export function resolveWorkspaceRoot(payload = {}) {
  const wsPath = Array.isArray(payload?.workspacePaths) ? payload.workspacePaths.find((p) => typeof p === 'string' && p.trim()) : null;
  const candidates = [wsPath, payload?.workspaceRoot, payload?.workspace, payload?.cwd, payload?.projectRoot, process.env.ANTIGRAVITY_WORKSPACE, process.env.WORKSPACE_ROOT, process.cwd()];
  for (const c of candidates) if (typeof c === 'string' && c.trim()) return path.resolve(c.trim());
  return process.cwd();
}

export function resolveRuntimeStateDir(payload = {}) {
  const ws = resolveWorkspaceRoot(payload);
  if (samePath(ws, PLUGIN_ROOT) && !isExplicitWorkspaceTarget(payload)) {
    const home = process.env.USERPROFILE || process.env.HOME || '';
    return home ? path.join(home, '.gemini', 'antigravity', 'scratch', 'auc-runtime') : path.join(os.tmpdir(), 'auc-runtime');
  }
  return ws;
}

export const isProjectRoot = (targetDir) => Boolean(targetDir && fs.existsSync(targetDir) && PROJECT_MARKERS.some((m) => fs.existsSync(path.join(targetDir, m))));

export function readStdinText(maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0, settled = false;
    process.stdin.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      bytes += buf.length;
      if (bytes > maxBytes) { settled = true; process.stdin.destroy(); reject(new Error('hook payload exceeds size limit')); return; }
      chunks.push(buf);
    });
    process.stdin.on('end', () => { if (!settled) { settled = true; resolve(Buffer.concat(chunks).toString('utf8')); } });
    process.stdin.on('error', (err) => { if (!settled) { settled = true; reject(err); } });
  });
}
