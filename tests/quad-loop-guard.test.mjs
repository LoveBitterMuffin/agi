import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { evaluateStop } from '../hooks/quad-loop-guard.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

const suiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-guard-suite-'));
const origStatePath = process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
const origIncPath = process.env.ANTIGRAVITY_INCIDENTS_PATH;
process.env.ANTIGRAVITY_CHAIN_STATE_PATH = path.join(suiteDir, 'chain.json');
process.env.ANTIGRAVITY_INCIDENTS_PATH = path.join(suiteDir, 'incidents.json');
test.after(() => {
  if (origStatePath !== undefined) process.env.ANTIGRAVITY_CHAIN_STATE_PATH = origStatePath;
  else delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  if (origIncPath !== undefined) process.env.ANTIGRAVITY_INCIDENTS_PATH = origIncPath;
  else delete process.env.ANTIGRAVITY_INCIDENTS_PATH;
  try { fs.rmSync(suiteDir, { recursive: true, force: true }); } catch {}
});

function makeEnv() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-guard-test-'));
  const statePath = path.join(dir, 'chain.json');
  const transcriptPath = path.join(dir, 'transcript.jsonl');
  return { dir, statePath, transcriptPath };
}

function runHook(relPath, payload, env) {
  return spawnSync(process.execPath, [path.join(ROOT, relPath)], {
    input: JSON.stringify(payload),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: env.statePath, ANTIGRAVITY_WORKSPACE: env.dir },
    encoding: 'utf8'
  });
}

test('AC-02: validate-tool-call exits with 0 and returns decision deny on denial', () => {
  const env = makeEnv();
  const payload = {
    conversationId: 'lead-test',
    lastUserInput: 'test task',
    toolCall: { name: 'run_command', args: { CommandLine: 'rm -rf /' } }
  };
  const res = runHook('hooks/validate-tool-call.mjs', payload, env);
  assert.equal(res.status, 0); // Must be exit 0 to avoid plugin runner crash!
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.decision, 'deny');
  assert.ok(parsed.reason.includes('unix-root-delete'));
});

test('AC-02: validate-tool-call exits with 0 and returns decision allow on allowed call', () => {
  const env = makeEnv();
  const payload = {
    conversationId: 'lead-test',
    lastUserInput: 'test task',
    toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } }
  };
  const res = runHook('hooks/validate-tool-call.mjs', payload, env);
  assert.equal(res.status, 0);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.decision, 'allow');
});

test('AC-03: evaluateStop handles model_stop as well as NO_TOOL_CALL without synthetic errors', () => {
  const env = makeEnv();
  fs.writeFileSync(env.transcriptPath, '{"type":"USER_INPUT","content":"hi"}\n{"type":"PLANNER_RESPONSE","content":"hello"}\n', 'utf8');

  // Normal stop with model_stop should return {} when no work is pending
  const stopModel = evaluateStop({
    conversationId: 'conv-stop-1',
    lastUserInput: 'hi',
    terminationReason: 'model_stop',
    transcriptPath: env.transcriptPath
  });
  assert.deepEqual(stopModel, {});

  // Normal stop with NO_TOOL_CALL should return {}
  const stopNoTool = evaluateStop({
    conversationId: 'conv-stop-2',
    lastUserInput: 'hi',
    terminationReason: 'NO_TOOL_CALL',
    transcriptPath: env.transcriptPath
  });
  assert.deepEqual(stopNoTool, {});
});

test('AC-03: harness-post-tool returns {} and extracts errors without throwing', () => {
  const env = makeEnv();
  const failPayload = {
    conversationId: 'conv-pt',
    toolCall: { name: 'run_command', args: { CommandLine: 'failing_cmd' } },
    result: { exitCode: 1, error: 'Command failed' }
  };
  const res = runHook('hooks/harness-post-tool.mjs', failPayload, env);
  assert.equal(res.status, 0);
  assert.equal(res.stdout.trim(), '{}'); // PostToolUse must return {}
});

test('AC-04: audit-restraint handles PreToolUse stdin for CLI/IDE keys, denies violations, allows valid/invalid JSON, exits 0', () => {
  const env = makeEnv();
  const bigFile = path.join(env.dir, 'oversized.mjs');
  const denyCli = runHook('hooks/audit-restraint.mjs', {
    conversationId: 'conv-audit',
    toolCall: { name: 'write_file', args: { Path: bigFile, Content: 'export const x = 1;\n'.repeat(160) } }
  }, env);
  assert.equal(denyCli.status, 0);
  assert.equal(JSON.parse(denyCli.stdout).decision, 'deny');
  assert.match(JSON.parse(denyCli.stdout).reason, /exceeds 150 lines/);

  const denyIde = runHook('hooks/audit-restraint.mjs', {
    conversationId: 'conv-audit',
    toolCall: { name: 'replace_file_content', args: { TargetFile: path.join(env.dir, 'bad.ts'), ReplacementContent: 'export const s = "APCA AAA PASS";' } }
  }, env);
  assert.equal(denyIde.status, 0);
  assert.equal(JSON.parse(denyIde.stdout).decision, 'deny');

  const allowIde = runHook('hooks/audit-restraint.mjs', {
    conversationId: 'conv-audit',
    toolCall: { name: 'write_to_file', args: { TargetFile: path.join(env.dir, 'ok.ts'), CodeContent: 'export const ok = true;\n' } }
  }, env);
  assert.equal(allowIde.status, 0);
  assert.equal(JSON.parse(allowIde.stdout).decision, 'allow');

  const badJson = spawnSync(process.execPath, [path.join(ROOT, 'hooks', 'audit-restraint.mjs')], {
    input: '{invalid-json',
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: env.statePath, ANTIGRAVITY_WORKSPACE: env.dir },
    encoding: 'utf8'
  });
  assert.equal(badJson.status, 0);
  assert.equal(JSON.parse(badJson.stdout).decision, 'allow');
  fs.rmSync(env.dir, { recursive: true, force: true });
});
