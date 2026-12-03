import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { evaluateStop } from '../hooks/quad-loop-guard.mjs';
import { getTurnTelemetryState, incrementTurnTelemetryCounter, readChainState, updateConversationState } from '../hooks/tool-chain-state.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeEnv(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'post-life-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'memory', 'logs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'memory', 'Index.md'), '# Index\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'memory', 'logs', 'ActiveSprintLog.md'), '# Sprint\n', 'utf8');
  return {
    dir,
    statePath: path.join(dir, 'chain.json'),
    incPath: path.join(dir, 'incidents.json'),
    transcriptPath: path.join(dir, 'transcript.jsonl')
  };
}

function runHook(relPath, payload, env, args = []) {
  return spawnSync(process.execPath, [path.join(ROOT, relPath), ...args], {
    input: JSON.stringify(payload),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: env.statePath, ANTIGRAVITY_INCIDENTS_PATH: env.incPath, ANTIGRAVITY_WORKSPACE: env.dir },
    encoding: 'utf8'
  });
}

test('harness-post-tool handles string exitCode, ignores echo spoofing, skips missing tool name, and supports snake_case', (t) => {
  const env = makeEnv(t);
  const strFail = runHook('hooks/harness-post-tool.mjs', {
    conversation_id: 'snake-1',
    toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } },
    result: { exitCode: '1', stderr: 'test failed' }
  }, env);
  assert.equal(strFail.status, 0);
  const inc1 = JSON.parse(fs.readFileSync(env.incPath, 'utf8'));
  assert.equal(inc1.length, 1);

  runHook('hooks/harness-post-tool.mjs', { conversation_id: 'snake-1', toolCall: { name: 'run_command', args: { CommandLine: 'echo get-memory-brief.ps1' } }, result: { exitCode: 0, output: 'get-memory-brief' } }, env);
  runHook('hooks/harness-post-tool.mjs', { conversation_id: 'snake-1', toolCall: { name: 'run_command', args: { CommandLine: 'echo audit-memory.ps1' } }, result: { exitCode: 0, output: 'passed' } }, env);

  process.env.ANTIGRAVITY_CHAIN_STATE_PATH = env.statePath;
  try {
    const entry = readChainState(env.statePath).conversations['snake-1'];
    assert.equal(Boolean(entry?.memoryRead), false);
    assert.equal(Boolean(entry?.memoryAudited), false);
  } finally {
    delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  }

  const noTool = runHook('hooks/harness-post-tool.mjs', { conversation_id: 'snake-1', result: { exitCode: 1 } }, env);
  assert.equal(noTool.status, 0);
  assert.equal(JSON.parse(fs.readFileSync(env.incPath, 'utf8')).length, 1);

  const pre = runHook('hooks/validate-tool-call.mjs', { conversation_id: 'snake-1', toolCall: { name: 'read_file', args: { Path: 'README.md' } } }, env);
  assert.equal(pre.status, 0);
  assert.equal(JSON.parse(pre.stdout).decision, 'allow');
});

test('Stop honors continuationActive:true and ERROR terminationReason preserves hasCodeMutation', (t) => {
  const env = makeEnv(t);
  fs.writeFileSync(env.transcriptPath, '{"type":"USER_INPUT","content":"edit"}\n{"type":"PLANNER_RESPONSE","content":"working","tool_calls":[{"name":"edit_file"}]}\n', 'utf8');
  process.env.ANTIGRAVITY_CHAIN_STATE_PATH = env.statePath;
  try {
    updateConversationState('stop-c1', { hasCodeMutation: true, memoryAudited: false }, env.statePath);
    assert.deepEqual(evaluateStop({ conversation_id: 'stop-c1', continuationActive: true, terminationReason: 'NO_TOOL_CALL', transcriptPath: env.transcriptPath }), {});
    assert.deepEqual(evaluateStop({ conversation_id: 'stop-c1', terminationReason: 'ERROR', transcriptPath: env.transcriptPath }), {});
    assert.equal(readChainState(env.statePath).conversations['stop-c1'].hasCodeMutation, true);
  } finally {
    delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  }
});

test('SessionStart emits injectSteps and reset-tool-chain preserves stopRlRetries', (t) => {
  const env = makeEnv(t);
  const ss = runHook('hooks/session-start.mjs', { conversation_id: 'ss-1', workspacePaths: [env.dir] }, env);
  assert.equal(ss.status, 0);
  assert.ok(Array.isArray(JSON.parse(ss.stdout).injectSteps));

  process.env.ANTIGRAVITY_CHAIN_STATE_PATH = env.statePath;
  try {
    incrementTurnTelemetryCounter({ conversationId: 'rl-c1', lastUserInput: 'ui', field: 'stopRlRetries', filePath: env.statePath });
    const rst = runHook('hooks/reset-tool-chain.mjs', { conversation_id: 'rl-c1', lastUserInput: 'ui', invocationNum: 0 }, env);
    assert.equal(rst.stdout, '{}');
    assert.equal(getTurnTelemetryState({ conversationId: 'rl-c1', lastUserInput: 'ui', filePath: env.statePath }).stopRlRetries, 1);
  } finally {
    delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  }
});

test('audit-restraint accepts 4-space JS/TS code with JSDoc * lines and run-harness stage 1 succeeds', (t) => {
  const env = makeEnv(t);
  const jsdocCode = ['/**', ' * Demo helper', ' * @param {number} x', ' */', 'export function demo(x) {', '    if (x > 0) {', '        if (x < 10) {', '            return x;', '        }', '    }', '    return 0;', '}'].join('\n');
  const res = runHook('hooks/audit-restraint.mjs', {
    conversationId: 'jsdoc-1',
    toolCall: { name: 'write_file', args: { Path: path.join(env.dir, 'src', 'demo.mjs'), Content: jsdocCode } }
  }, env);
  assert.equal(res.status, 0);
  assert.equal(JSON.parse(res.stdout).decision, 'allow');

  const hRes = spawnSync(process.execPath, [path.join(ROOT, 'harness', 'run-harness.mjs'), '--stage', '1'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(hRes.status, 0, hRes.stderr || hRes.stdout);
});
