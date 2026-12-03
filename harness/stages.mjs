import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { detectTestCommands, resolvePythonCmd, resolveShellRunner } from './detectors.mjs';

function resolveScript(root, pluginRoot, name) {
  const local = path.join(root, '.agents', 'scripts', name);
  if (fs.existsSync(local)) return local;
  const plugin = path.join(pluginRoot, 'scripts', name);
  return fs.existsSync(plugin) ? plugin : null;
}

function resolveLogDir(root) {
  if (process.env.ANTIGRAVITY_SHIELD_DIR) return path.resolve(process.env.ANTIGRAVITY_SHIELD_DIR);
  const isPluginTree = fs.existsSync(path.join(root, 'plugin.json')) && fs.existsSync(path.join(root, 'hooks.json')) && !fs.existsSync(path.join(root, '.agents'));
  if (isPluginTree) return path.join(os.homedir(), '.gemini', 'antigravity', 'scratch', 'logs');
  return path.join(root, 'scratch', 'logs');
}

function runPsStage(label, scriptName, args, ctx) {
  const scriptPath = resolveScript(ctx.root, ctx.pluginRoot, scriptName);
  if (!scriptPath) {
    console.error(`[FAIL] Missing script: ${scriptName}`);
    return false;
  }
  if (!ctx.shell) {
    console.log(`\n--- ${label} (${scriptName}) ---`);
    console.log(`[SKIP] PowerShell (pwsh) unavailable on ${process.platform}; skipping ${scriptName}`);
    return true;
  }
  console.log(`\n--- ${label} (${scriptName}) ---`);
  const res = spawnSync(ctx.shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...args], {
    cwd: ctx.root,
    stdio: 'inherit',
  });
  return res.status === 0;
}

function runShieldedCommand(label, cmd, logName, ctx) {
  console.log(`\n--- ${label} ---`);
  const effectiveCmd = cmd.startsWith('python ') ? `${resolvePythonCmd()} ${cmd.slice(7)}` : cmd;
  const logDir = resolveLogDir(ctx.root);
  fs.mkdirSync(logDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
  const logFile = path.join(logDir, `${stamp}_${logName.replace(/[^a-zA-Z0-9_-]/g, '_')}.log`);
  const started = Date.now();
  const res = spawnSync(effectiveCmd, { cwd: ctx.root, shell: true, encoding: 'utf8' });
  const elapsed = ((Date.now() - started) / 1000).toFixed(2);
  const combined = [res.stdout || '', res.stderr || ''].filter(Boolean).join('\n').trimEnd();
  fs.writeFileSync(logFile, combined, 'utf8');
  const lines = combined ? combined.split(/\r?\n/) : [];
  if (res.status === 0) {
    console.log(`[SHIELDED PASS] ${logName} succeeded in ${elapsed}s (Exit code: 0)`);
    console.log(`Log: ${logFile} (${lines.length} lines)`);
    return true;
  }
  console.error(`[SHIELDED FAIL] ${logName} failed with exit code ${res.status ?? 1} in ${elapsed}s`);
  console.error(`Full log: ${logFile} (${lines.length} lines)`);
  for (const line of lines.slice(-15)) console.error(line);
  return false;
}

function cleanPycache(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name === '__pycache__') fs.rmSync(full, { recursive: true, force: true });
    else if (!['node_modules', '.git', '.worktrees'].includes(entry.name)) cleanPycache(full);
  }
}

export function createContext(root, pluginRoot, options = {}) {
  return { root, pluginRoot, fast: Boolean(options.fast), selfHeal: Boolean(options.selfHeal), shell: resolveShellRunner() };
}

export function runStage1(ctx) {
  let ok = runPsStage('Stage 1: Memory Integrity', 'audit-memory.ps1', ['-RootDir', ctx.root], ctx);
  if (!ok && ctx.selfHeal) {
    console.log('[SELF-HEAL] Running self-heal.ps1 -All and retrying Stage 1...');
    runPsStage('Stage 1 Self-Heal', 'self-heal.ps1', ['-All'], ctx);
    ok = runPsStage('Stage 1 Retry', 'audit-memory.ps1', ['-RootDir', ctx.root], ctx);
  }
  return ok ? [] : ['Stage 1 (audit-memory)'];
}

export function runStage2(ctx) {
  const s2a = runPsStage('Stage 2a: Code Audit', 'audit-code.ps1', [], ctx);
  const s2b = runPsStage('Stage 2b: Restraint Audit', 'audit-restraint.ps1', [], ctx);
  return s2a && s2b ? [] : ['Stage 2 (code/restraint audit)'];
}

export function runStage3(ctx) {
  const tests = detectTestCommands(ctx.root, ctx.fast);
  if (tests.length === 0) {
    console.log('\n--- Stage 3: Test Matrix ---');
    console.log('[SKIP] No pytest, npm test, node --test, cargo test, or go test suite detected.');
    return [];
  }
  const failed = [];
  for (const t of tests) {
    const ok = runShieldedCommand(`Stage 3: Test Matrix (${t.log})`, t.cmd, t.log, ctx);
    if (t.log.includes('pytest')) cleanPycache(ctx.root);
    if (!ok) failed.push(`Stage 3 (${t.log})`);
  }
  return failed;
}

export function runStage4(ctx) {
  const s4a = runPsStage('Stage 4a: Release Audit', 'release-audit.ps1', ['-RootDir', ctx.root], ctx);
  const s4b = runPsStage('Stage 4b: Ping-Pong VerifyOnly', 'run-pingpong.ps1', ['-VerifyOnly'], ctx);
  return s4a && s4b ? [] : ['Stage 4 (release/pingpong)'];
}
