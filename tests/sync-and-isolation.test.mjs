import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { writeTextAtomic, isProjectRoot } from '../hooks/fs-atomic.mjs';

const PLUGIN_ROOT = path.resolve(import.meta.dirname, '..');
const SYNC_SCRIPT = path.join(PLUGIN_ROOT, 'scripts', 'sync-workspace-core.mjs');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sync-test-'));
}

test('writeTextAtomic writes safely and handles directory creation', () => {
  const dir = makeTempDir();
  const target = path.join(dir, 'nested', 'test.txt');
  writeTextAtomic(target, 'hello atomic');
  assert.equal(fs.readFileSync(target, 'utf8'), 'hello atomic');
});

test('sync-workspace-core preserves custom AGENTS.md and user-modified scripts without --force', () => {
  const targetDir = makeTempDir();
  const customAgentsContent = '# Custom Study AGENTS.md\nDo not overwrite!';
  fs.writeFileSync(path.join(targetDir, 'AGENTS.md'), customAgentsContent, 'utf8');

  // Initial sync
  const res1 = spawnSync(process.execPath, [SYNC_SCRIPT, '--target', targetDir], { encoding: 'utf8' });
  assert.equal(res1.status, 0, `Sync 1 failed: ${res1.stderr}`);

  // Custom AGENTS.md must NOT be overwritten
  assert.equal(fs.readFileSync(path.join(targetDir, 'AGENTS.md'), 'utf8'), customAgentsContent);

  // Manifest must be created
  const manifestPath = path.join(targetDir, '.agents', '.core-manifest.json');
  assert.equal(fs.existsSync(manifestPath), true);

  // User modifies a synchronized script
  const scriptToTweak = path.join(targetDir, '.agents', 'scripts', 'get-memory-brief.ps1');
  if (fs.existsSync(scriptToTweak)) {
    fs.writeFileSync(scriptToTweak, '# User local patch', 'utf8');

    // Second sync without --force: must preserve user's patch
    const res2 = spawnSync(process.execPath, [SYNC_SCRIPT, '--target', targetDir], { encoding: 'utf8' });
    assert.equal(res2.status, 0);
    assert.equal(fs.readFileSync(scriptToTweak, 'utf8'), '# User local patch');

    // Third sync with --force: overwrites with core version
    const res3 = spawnSync(process.execPath, [SYNC_SCRIPT, '--target', targetDir, '--force'], { encoding: 'utf8' });
    assert.equal(res3.status, 0);
    assert.notEqual(fs.readFileSync(scriptToTweak, 'utf8'), '# User local patch');
  }
});

test('AC-09: running test suite or hooks in isolation does NOT pollute production lead_tool_chain.json', () => {
  const prodStatePath = path.join(process.env.USERPROFILE || process.env.HOME || '', '.gemini', 'antigravity', 'scratch', 'lead_tool_chain.json');
  let prodBefore = '';
  if (fs.existsSync(prodStatePath)) {
    prodBefore = fs.readFileSync(prodStatePath, 'utf8');
  }

  // Set isolated env and run hook
  const isolatedDir = makeTempDir();
  const isolatedState = path.join(isolatedDir, 'lead_tool_chain.json');
  const res = spawnSync(process.execPath, [path.join(PLUGIN_ROOT, 'hooks', 'reset-tool-chain.mjs')], {
    input: JSON.stringify({ conversationId: 'isolated-test-conv', terminationReason: 'NO_TOOL_CALL' }),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: isolatedState },
    encoding: 'utf8'
  });
  assert.equal(res.status, 0);
  assert.equal(fs.existsSync(isolatedState), true);

  if (fs.existsSync(prodStatePath)) {
    const prodAfter = fs.readFileSync(prodStatePath, 'utf8');
    const parsedAfter = JSON.parse(prodAfter);
    assert.equal(parsedAfter.conversations['isolated-test-conv'], undefined);
  }
});

test('syncWorkspace excludes scripts/data and rules/skills by default unless requested', () => {
  const targetDir = makeTempDir();
  const resDefault = spawnSync(process.execPath, [SYNC_SCRIPT, '--target', targetDir], { encoding: 'utf8' });
  assert.equal(resDefault.status, 0, resDefault.stderr);
  assert.equal(fs.existsSync(path.join(targetDir, '.agents', 'scripts', 'data')), false);
  assert.equal(fs.existsSync(path.join(targetDir, '.agents', 'data', 'taste-canon.json')), true);
  assert.equal(fs.existsSync(path.join(targetDir, '.agents', 'rules')), false);
  assert.equal(fs.existsSync(path.join(targetDir, '.agents', 'skills')), false);

  const resFull = spawnSync(process.execPath, [SYNC_SCRIPT, '--target', targetDir, '--include-rules-skills'], { encoding: 'utf8' });
  assert.equal(resFull.status, 0, resFull.stderr);
  assert.equal(fs.existsSync(path.join(targetDir, '.agents', 'rules', 'AGENTS.md')), true);
  assert.equal(fs.existsSync(path.join(targetDir, '.agents', 'skills')), true);
  fs.rmSync(targetDir, { recursive: true, force: true });
});

test('SessionStart is non-mutating for third-party repos without .agents and includes PLUGIN_ROOT scripts hint', () => {
  const repoDir = makeTempDir();
  fs.writeFileSync(path.join(repoDir, 'package.json'), '{"name":"third-party"}', 'utf8');
  const statePath = path.join(makeTempDir(), 'chain.json');
  const res = spawnSync(process.execPath, [path.join(PLUGIN_ROOT, 'hooks', 'session-start.mjs')], {
    input: JSON.stringify({ workspacePaths: [repoDir], conversationId: 'non-mutating-1' }),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: statePath },
    encoding: 'utf8'
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.existsSync(path.join(repoDir, '.agents')), false);
  assert.equal(fs.existsSync(path.join(repoDir, 'AGENTS.md')), false);
  const msg = JSON.parse(res.stdout)?.injectSteps?.[0]?.systemMessage?.systemMessage || '';
  assert.ok(msg.includes(path.join(PLUGIN_ROOT, 'scripts')));
  const skillDirs = fs.readdirSync(path.join(PLUGIN_ROOT, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(PLUGIN_ROOT, 'skills', d.name, 'SKILL.md'))).length;
  assert.ok(msg.includes(`24 SDLC agents, ${skillDirs} skills loaded`));

  fs.mkdirSync(path.join(repoDir, '.agents'), { recursive: true });
  const resWithAgents = spawnSync(process.execPath, [path.join(PLUGIN_ROOT, 'hooks', 'session-start.mjs')], {
    input: JSON.stringify({ workspacePaths: [repoDir], conversationId: 'non-mutating-2' }),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: statePath },
    encoding: 'utf8'
  });
  assert.equal(resWithAgents.status, 0, resWithAgents.stderr);
  assert.equal(fs.existsSync(path.join(repoDir, '.agents', 'scripts', 'audit-memory.ps1')), true);
  fs.rmSync(repoDir, { recursive: true, force: true });
});

test('no PLUGIN_ROOT pollution: runtime incidents route to auc-runtime when no workspace is open', () => {
  const pluginMemIncidents = path.join(PLUGIN_ROOT, 'memory', 'logs', 'harness_incidents.json');
  const pluginScratchIncidents = path.join(PLUGIN_ROOT, 'scratch', 'logs', 'harness_incidents.json');
  const hadMem = fs.existsSync(pluginMemIncidents);
  const hadScratch = fs.existsSync(pluginScratchIncidents);
  const env = { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: path.join(makeTempDir(), 'chain.json') };
  delete env.ANTIGRAVITY_WORKSPACE;
  delete env.WORKSPACE_ROOT;
  delete env.ANTIGRAVITY_INCIDENTS_PATH;

  const res = spawnSync(process.execPath, [path.join(PLUGIN_ROOT, 'hooks', 'harness-post-tool.mjs')], {
    cwd: PLUGIN_ROOT,
    input: JSON.stringify({ conversationId: 'no-ws-test', toolCall: { name: 'run_command', args: { CommandLine: 'false' } }, result: { exitCode: 1, error: 'boom' } }),
    env,
    encoding: 'utf8'
  });
  assert.equal(res.status, 0);
  assert.equal(fs.existsSync(pluginMemIncidents), hadMem);
  assert.equal(fs.existsSync(pluginScratchIncidents), hadScratch);
});
