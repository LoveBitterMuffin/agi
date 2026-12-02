import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadTasteLedger, recordTasteSignal, buildTasteL0Brief } from '../hooks/taste-ledger.mjs';
import { ensureCarpatiMemory, buildL0Brief } from '../hooks/memory-bootstrap.mjs';
import { syncWorkspace } from '../scripts/sync-workspace-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const suiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-taste-suite-'));
const origLedger = process.env.ANTIGRAVITY_TASTE_LEDGER;
const origChain = process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
process.env.ANTIGRAVITY_TASTE_LEDGER = path.join(suiteDir, 'global-taste-ledger.json');
process.env.ANTIGRAVITY_CHAIN_STATE_PATH = path.join(suiteDir, 'lead_tool_chain.json');

test.after(() => {
  if (origLedger !== undefined) process.env.ANTIGRAVITY_TASTE_LEDGER = origLedger; else delete process.env.ANTIGRAVITY_TASTE_LEDGER;
  if (origChain !== undefined) process.env.ANTIGRAVITY_CHAIN_STATE_PATH = origChain; else delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  try { fs.rmSync(suiteDir, { recursive: true, force: true }); } catch {}
});
function isolatedEnv(ledgerFile) {
  const env = { ...process.env, ANTIGRAVITY_TASTE_LEDGER: ledgerFile, ANTIGRAVITY_CHAIN_STATE_PATH: path.join(suiteDir, 'chain.json') };
  delete env.ANTIGRAVITY_WORKSPACE; delete env.WORKSPACE_ROOT;
  return env;
}
test('loadTasteLedger seeds all 4 canon domains from data/taste-canon.json', () => {
  const ledger = loadTasteLedger({ ledgerPath: path.join(suiteDir, 'missing.json') });
  const domains = new Set(ledger.entries.map((e) => e.domain));
  assert.ok(domains.has('visual_proportions') && domains.has('color_harmony') && domains.has('literary_craft') && domains.has('design_systems') && ledger.entries.length >= 19);
  for (const [id, pol] of [['DS-01', 1], ['DS-02', 1], ['DS-03', -1], ['DS-04', -1]]) {
    const entry = ledger.entries.find((e) => e.id === id);
    assert.ok(entry && entry.polarity === pol, `Expected ${id} with polarity ${pol}`);
  }
});

test('recordTasteSignal updates weights and buildTasteL0Brief clamps to <= 10 lines', () => {
  const lp = path.join(suiteDir, 'signal-ledger.json');
  const pos1 = recordTasteSignal({ id: 'VP-01', domain: 'visual_proportions', pattern: 'Golden Ratio (1.618) hierarchical scale and asymmetric focal split', polarity: 1, ledgerPath: lp });
  assert.equal(pos1.entry.weight, 4);
  const neg1 = recordTasteSignal({ id: 'VP-05', domain: 'visual_proportions', pattern: 'Cramped uniform card clutter, arbitrary fixed widths, or synthetic corner crosshairs', polarity: -1, ledgerPath: lp });
  assert.equal(neg1.entry.weight, -4);
  const custom = recordTasteSignal({ domain: 'literary_craft', pattern: 'Short concrete verbs', polarity: 1, ledgerPath: lp });
  assert.equal(custom.entry.weight, 1);

  const brief = buildTasteL0Brief({ ledgerPath: lp, maxLines: 10 });
  const lines = brief.split('\n');
  assert.ok(lines.length <= 10, `Expected <= 10 lines, got ${lines.length}`);
  assert.equal(lines[0], '## RL Taste Ledger');
  assert.ok(lines.some((l) => l.startsWith('- [+] ')));
  assert.ok(lines.some((l) => l.startsWith('- [-] ')));
});

test('buildL0Brief stays <= 34 lines with RL Taste Ledger included', () => {
  const ws = fs.mkdtempSync(path.join(suiteDir, 'ws-l0-'));
  ensureCarpatiMemory(ws);
  const brief = buildL0Brief(ws);
  const lines = brief.split('\n');
  assert.ok(lines.length <= 34, `Expected <= 34 lines, got ${lines.length}`);
  assert.ok(brief.includes('## RL Taste Ledger'));
});

test('session-start.mjs emits valid JSON with RL Taste Ledger with and without workspace', () => {
  const hookPath = path.join(ROOT, 'hooks', 'session-start.mjs');
  const env = isolatedEnv(path.join(suiteDir, 'session-ledger.json'));
  const noWs = spawnSync('node', [hookPath], { input: '{}', cwd: os.tmpdir(), env, encoding: 'utf8' });
  assert.equal(noWs.status, 0, noWs.stderr);
  const msgNoWs = JSON.parse(noWs.stdout)?.injectSteps?.[0]?.systemMessage?.systemMessage || '';
  assert.ok(msgNoWs.includes('## RL Taste Ledger'));

  const ws = fs.mkdtempSync(path.join(suiteDir, 'ws-hook-'));
  const withWs = spawnSync('node', [hookPath], { input: JSON.stringify({ workspaceRoot: ws }), cwd: ws, env, encoding: 'utf8' });
  assert.equal(withWs.status, 0, withWs.stderr);
  const msgWithWs = JSON.parse(withWs.stdout)?.injectSteps?.[0]?.systemMessage?.systemMessage || '';
  assert.ok(msgWithWs.includes('# L0 Carpati Memory Brief'));
  assert.ok(msgWithWs.includes('## RL Taste Ledger'));
});

function runCli(script, args, env) {
  const isPs = script.endsWith('.ps1');
  const cmd = isPs ? 'powershell' : 'node';
  const full = isPs ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, script), ...args] : [path.join(ROOT, script), ...args];
  const r = spawnSync(cmd, full, { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

test('record-taste.mjs and record-taste.ps1 update isolated ledger and 098_taste_canon.md', () => {
  const ws = fs.mkdtempSync(path.join(suiteDir, 'ws-cli-')), chPath = path.join(ws, 'memory', 'wiki', 'chapters', '098_taste_canon.md');
  fs.mkdirSync(path.dirname(chPath), { recursive: true });
  fs.writeFileSync(chPath, '---\nchapter_id: CH-098\nversion: 1.0.0\nstatus: active\n---\n# 098: Taste Canon\n', 'utf8');
  const env = isolatedEnv(path.join(suiteDir, 'cli-ledger.json'));
  assert.equal(runCli('scripts/record-taste.mjs', ['--domain', 'color_harmony', '--pattern', 'Warm ochre accent', '--polarity', '1', '--note', 'cli-mjs', '--workspace', ws], env).entry.weight, 1);
  assert.equal(runCli('scripts/record-taste.ps1', ['-Domain', 'literary_craft', '-Pattern', 'Passive corporate buzzwords', '-Polarity', '-1', '-Note', 'cli-ps1', '-RootDir', ws], env).entry.weight, -1);
  const chText = fs.readFileSync(chPath, 'utf8');
  assert.match(chText, /^version:\s*1\.0\.2$/m);
  assert.ok(chText.includes('Warm ochre accent') && chText.includes('Passive corporate buzzwords'));
});

test('polarity=0 (Pivot) preserves weight, omits neutral entries from L0 brief, and records 098_taste_canon.md', () => {
  const ws = fs.mkdtempSync(path.join(suiteDir, 'ws-pivot-'));
  ensureCarpatiMemory(ws);
  const lp = path.join(suiteDir, 'pivot-ledger.json'), env = isolatedEnv(lp);
  const fresh = recordTasteSignal({ domain: 'visual_proportions', pattern: 'Neutral grid pivot', polarity: 0, note: 'init', ledgerPath: lp });
  assert.deepEqual([fresh.entry.polarity, fresh.entry.weight, fresh.entry.hits], [0, 0, 1]);
  const kept = recordTasteSignal({ id: 'VP-01', domain: 'visual_proportions', pattern: 'Golden Ratio (1.618) hierarchical scale and asymmetric focal split', polarity: 0, note: 'keep-weight', ledgerPath: lp });
  assert.deepEqual([kept.entry.weight, kept.entry.polarity, kept.entry.lastNote], [3, 1, 'keep-weight']);
  assert.equal(buildTasteL0Brief({ ledgerPath: lp, maxLines: 20 }).includes('Neutral grid pivot'), false);
  assert.equal(runCli('scripts/record-taste.mjs', ['--domain', 'color_harmony', '--pattern', 'Pivot neutral tone', '--polarity', '0', '--note', 'pivot-mjs', '--workspace', ws], env).entry.weight, 0);
  const ps = runCli('scripts/record-taste.ps1', ['-Domain', 'color_harmony', '-Pattern', 'Pivot neutral tone', '-Polarity', '0', '-Note', 'pivot-ps1', '-RootDir', ws], env);
  assert.deepEqual([ps.entry.weight, ps.entry.hits], [0, 2]);
  const chText = fs.readFileSync(path.join(ws, 'memory', 'wiki', 'chapters', '098_taste_canon.md'), 'utf8');
  assert.ok(chText.includes('(color_harmony, 0, weight=0): Pivot neutral tone | note: pivot-mjs') && chText.includes('note: pivot-ps1'));
});

test('ensureCarpatiMemory scaffolds 098_taste_canon.md and registers CH-098 in Index.md and MOC.md', () => {
  const ws = fs.mkdtempSync(path.join(suiteDir, 'ws-mem-'));
  ensureCarpatiMemory(ws);
  const chText = fs.readFileSync(path.join(ws, 'memory', 'wiki', 'chapters', '098_taste_canon.md'), 'utf8');
  assert.match(chText, /^chapter_id:\s*CH-098$/m);
  assert.match(chText, /^version:\s*1\.0\.0$/m);
  assert.match(chText, /^status:\s*active$/m);
  assert.ok(fs.readFileSync(path.join(ws, 'memory', 'Index.md'), 'utf8').includes('CH-098'));
  assert.ok(fs.readFileSync(path.join(ws, 'memory', 'MOC.md'), 'utf8').includes('098_taste_canon.md'));
});

test('syncWorkspace syncs data/taste-canon.json and canon fallback resolves .agents/data/taste-canon.json', async () => {
  const ws = fs.mkdtempSync(path.join(suiteDir, 'ws-sync-'));
  const res = syncWorkspace(ws);
  assert.ok(res.dataCount >= 1 && res.updated.includes('.agents/data/taste-canon.json'));
  assert.equal(fs.existsSync(path.join(ws, '.agents', 'data', 'taste-canon.json')), true);
  const isoDir = fs.mkdtempSync(path.join(suiteDir, 'iso-hooks-'));
  fs.mkdirSync(path.join(isoDir, 'hooks'), { recursive: true });
  for (const f of ['taste-ledger.mjs', 'fs-atomic.mjs']) fs.copyFileSync(path.join(ROOT, 'hooks', f), path.join(isoDir, 'hooks', f));
  const isoMod = await import(pathToFileURL(path.join(isoDir, 'hooks', 'taste-ledger.mjs')).href);
  const loaded = isoMod.loadTasteLedger({ workspace: ws, ledgerPath: path.join(suiteDir, 'iso-missing.json') });
  assert.ok(loaded.entries.length >= 15);
});

test('all taste ledger files adhere to <= 150 line micro-modularity ceiling', () => {
  const files = ['hooks/taste-ledger.mjs', 'hooks/memory-bootstrap.mjs', 'hooks/session-start.mjs', 'scripts/record-taste.mjs', 'scripts/record-taste.ps1', 'scripts/sync-workspace-core.mjs', 'tests/taste-ledger.test.mjs'];
  for (const rel of files) {
    const count = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(count <= 150, `${rel} exceeds 150 lines (${count})`);
  }
});
