import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { tryParseJson, withStateLock, writeJsonAtomic } from './fs-atomic.mjs';

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CANON_PATH = path.join(PLUGIN_ROOT, 'data', 'taste-canon.json');

export function resolveTasteLedgerPath({ ledgerPath } = {}) {
  if (ledgerPath && typeof ledgerPath === 'string' && ledgerPath.trim()) return path.resolve(ledgerPath.trim());
  const envPath = process.env.ANTIGRAVITY_TASTE_LEDGER;
  if (envPath && envPath.trim()) return path.resolve(envPath.trim());
  return path.join(os.homedir(), '.gemini', 'antigravity', 'taste-ledger.json');
}

export function resolveWorkspaceTastePath(workspace) {
  if (!workspace || typeof workspace !== 'string' || !workspace.trim()) return null;
  return path.join(path.resolve(workspace.trim()), 'memory', 'taste-ledger.json');
}

function resolveCanonPath(canonPath, workspace) {
  if (canonPath && fs.existsSync(canonPath)) return canonPath;
  if ((!canonPath || canonPath === DEFAULT_CANON_PATH) && workspace && typeof workspace === 'string' && workspace.trim()) {
    const wsCanon = path.join(path.resolve(workspace.trim()), '.agents', 'data', 'taste-canon.json');
    if (fs.existsSync(wsCanon)) return wsCanon;
  }
  return canonPath || DEFAULT_CANON_PATH;
}

function readCanonEntries(canonPath = DEFAULT_CANON_PATH) {
  if (!canonPath || !fs.existsSync(canonPath)) return [];
  const parsed = tryParseJson(fs.readFileSync(canonPath, 'utf8'), {});
  const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.rules) ? parsed.rules : []);
  return list.map((e) => {
    const rawPol = Number(e.polarity), polarity = rawPol < 0 ? -1 : (rawPol === 0 ? 0 : 1);
    return {
      id: String(e.id || ''), domain: String(e.domain || 'general'), pattern: String(e.pattern || '').trim(),
      polarity, weight: Number.isFinite(Number(e.weight)) ? Number(e.weight) : polarity,
      hits: Number.isFinite(Number(e.hits)) ? Number(e.hits) : 0, source: String(e.source || 'canon'), lastUpdated: e.lastUpdated || null
    };
  }).filter((e) => e.pattern);
}

function readLedgerFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return [];
  const parsed = tryParseJson(fs.readFileSync(filePath, 'utf8'), {});
  return Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.entries) ? parsed.entries : []);
}

function findMatchIndex(list, item) {
  const keyPat = String(item.pattern || '').trim().toLowerCase();
  const keyDom = String(item.domain || 'general').trim().toLowerCase();
  return list.findIndex((m) =>
    (item.id && m.id && m.id === item.id) ||
    (m.domain.toLowerCase() === keyDom && m.pattern.toLowerCase() === keyPat)
  );
}

function mergeEntries(baseEntries, overlayEntries) {
  const merged = baseEntries.map((e) => ({ ...e }));
  for (const item of overlayEntries) {
    if (!item || !item.pattern) continue;
    const idx = findMatchIndex(merged, item);
    if (idx >= 0) merged[idx] = { ...merged[idx], ...item };
    else merged.push({ ...item });
  }
  return merged;
}

export function loadTasteLedger({ workspace, canonPath = DEFAULT_CANON_PATH, ledgerPath } = {}) {
  const primaryPath = resolveTasteLedgerPath({ ledgerPath });
  const resolvedCanon = resolveCanonPath(canonPath, workspace);
  let entries = mergeEntries(readCanonEntries(resolvedCanon), readLedgerFile(primaryPath));
  const wsPath = resolveWorkspaceTastePath(workspace);
  if (wsPath && wsPath !== primaryPath && fs.existsSync(wsPath)) {
    entries = mergeEntries(entries, readLedgerFile(wsPath));
  }
  return { version: 1, path: primaryPath, entries };
}

function applySignal(entries, signal, now) {
  const idx = findMatchIndex(entries, signal);
  if (idx < 0) {
    const nextId = signal.id || `RL-${String(entries.length + 1).padStart(3, '0')}`;
    entries.push({
      id: nextId, domain: signal.domain, pattern: signal.pattern,
      polarity: signal.polarity, weight: signal.polarity, hits: 1,
      source: signal.source, lastUpdated: now, ...(signal.note ? { lastNote: signal.note } : {})
    });
    return entries.length - 1;
  }
  const cur = entries[idx], curWeight = Number(cur.weight) || 0;
  const isPivot = signal.polarity === 0;
  const nextWeight = isPivot ? curWeight : curWeight + signal.polarity;
  const nextPolarity = isPivot ? (curWeight === 0 ? 0 : (Number(cur.polarity) || (curWeight > 0 ? 1 : -1))) : (nextWeight >= 0 ? 1 : -1);
  entries[idx] = {
    ...cur, weight: nextWeight, polarity: nextPolarity,
    hits: (Number(cur.hits) || 0) + 1, source: signal.source || cur.source || 'user-feedback',
    lastUpdated: now, ...(signal.note ? { lastNote: signal.note } : {})
  };
  return idx;
}

function upsertLedgerFile(targetPath, signal, canonPath) {
  return withStateLock(targetPath, () => {
    const existing = fs.existsSync(targetPath) ? readLedgerFile(targetPath) : [];
    const entries = mergeEntries(readCanonEntries(canonPath), existing);
    const now = new Date().toISOString();
    const idx = applySignal(entries, signal, now);
    writeJsonAtomic(targetPath, { version: 1, updatedAt: now, entries });
    return { ledgerPath: targetPath, entry: entries[idx], totalEntries: entries.length };
  });
}

export function recordTasteSignal({ id = '', domain, pattern, polarity, note = '', source = 'user-feedback', workspace, ledgerPath, canonPath = DEFAULT_CANON_PATH } = {}) {
  const cleanDomain = String(domain || '').trim(), cleanPattern = String(pattern || '').trim();
  if (!cleanDomain || !cleanPattern) throw new Error('domain and pattern are required');
  const rawPol = typeof polarity === 'string' ? polarity.trim() : polarity;
  const numPol = (rawPol === '' || rawPol === null || rawPol === undefined || typeof rawPol === 'boolean') ? NaN : Number(rawPol);
  if (numPol !== 1 && numPol !== 0 && numPol !== -1) throw new Error('polarity must be +1, 0, or -1');
  const signal = { id: String(id || '').trim(), domain: cleanDomain, pattern: cleanPattern, polarity: numPol, note: String(note || '').trim(), source: String(source || 'user-feedback').trim() };
  const primaryPath = resolveTasteLedgerPath({ ledgerPath });
  const resolvedCanon = resolveCanonPath(canonPath, workspace);
  const res = upsertLedgerFile(primaryPath, signal, resolvedCanon);
  const wsPath = resolveWorkspaceTastePath(workspace);
  if (wsPath && wsPath !== primaryPath && fs.existsSync(wsPath)) upsertLedgerFile(wsPath, signal, resolvedCanon);
  return res;
}

export function buildTasteL0Brief({ workspace, maxLines = 10, ledgerPath, canonPath = DEFAULT_CANON_PATH } = {}) {
  if (maxLines <= 0) return '';
  const { entries } = loadTasteLedger({ workspace, canonPath, ledgerPath });
  if (!entries.length) return '';
  const pos = entries.filter((e) => e.weight > 0 || (e.weight === 0 && e.polarity > 0)).sort((a, b) => b.weight - a.weight || (b.hits || 0) - (a.hits || 0));
  const neg = entries.filter((e) => e.weight < 0 || (e.weight === 0 && e.polarity < 0)).sort((a, b) => a.weight - b.weight || (b.hits || 0) - (a.hits || 0));
  const budget = Math.max(0, maxLines - 1);
  const posCap = Math.min(pos.length, Math.max(Math.ceil(budget / 2), budget - neg.length));
  const negCap = Math.min(neg.length, budget - posCap);
  const lines = ['## RL Taste Ledger'];
  for (const e of pos.slice(0, posCap)) lines.push(`- [+] (${e.domain} +${e.weight}) ${e.pattern}`);
  for (const e of neg.slice(0, negCap)) lines.push(`- [-] (${e.domain} ${e.weight}) ${e.pattern}`);
  return lines.slice(0, maxLines).join('\n');
}
