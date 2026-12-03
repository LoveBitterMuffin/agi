import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { evaluateMemoryAndLifecycleGate, isReadOnlySubagent } from '../hooks/gate-lifecycle.mjs';

function makeWs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-bypass-'));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  return dir;
}

const baseCtx = (workspace, overrides = {}) => ({
  convId: 'lead-gate-test',
  userInput: 'build feature',
  convEntry: { memoryRead: true, gate0Passed: false, specDrafted: false, specApproved: false, ...overrides },
  transcript: { hasMemoryRead: true, hasAskQuestion: Boolean(overrides.gate0Passed), hasSpecApproval: Boolean(overrides.specApproved) },
  workspace,
  isSubagent: false
});

test('run_command shell writes (>, tee, sed -i, python -c) are blocked before Gate 0 and Gate 1', () => {
  const ws = makeWs();
  const cmds = [
    'echo "export const x = 1;" > src/a.mjs',
    'echo "export const x = 1;" | tee src/b.mjs',
    'sed -i "s/a/b/" src/c.mjs',
    'python -c "open(\'src/d.py\', \'w\').write(\'x=1\')"'
  ];
  try {
    for (const cmd of cmds) {
      const payload = { toolCall: { name: 'run_command', args: { CommandLine: cmd } } };
      const g0 = evaluateMemoryAndLifecycleGate('run_command', payload, baseCtx(ws));
      assert.equal(g0.allowed, false, `Expected Gate 0 block for: ${cmd}`);
      assert.match(g0.reason, /Gate 0 Required/);

      const g1 = evaluateMemoryAndLifecycleGate('run_command', payload, baseCtx(ws, { gate0Passed: true }));
      assert.equal(g1.allowed, false, `Expected Gate 1 block for: ${cmd}`);
      assert.match(g1.reason, /Gate 1 Required/);
    }
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test('swarm action=add is gated identically to invoke_subagent before Gate 0 and Gate 1', () => {
  const ws = makeWs();
  const payload = { toolCall: { name: 'swarm', args: { action: 'add', name: 'worker-1', brief: 'Implement module', workspace: 'share' } } };
  try {
    const g0 = evaluateMemoryAndLifecycleGate('swarm', payload, baseCtx(ws));
    assert.equal(g0.allowed, false);
    assert.match(g0.reason, /Gate 0 Required/);

    const g1 = evaluateMemoryAndLifecycleGate('swarm', payload, baseCtx(ws, { gate0Passed: true }));
    assert.equal(g1.allowed, false);
    assert.match(g1.reason, /Gate 1 Required/);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test('isReadOnlySubagent rejects mutating prompts on scout/research and allows negated prompts', () => {
  const scoutMut = { toolCall: { name: 'invoke_subagent', args: { Role: 'scout', Prompt: 'implement feature and edit files' } } };
  const researchMut = { toolCall: { name: 'invoke_subagent', args: { TypeName: 'research', Prompt: 'fix bug in auth.mjs' } } };
  const researchSafe = { toolCall: { name: 'invoke_subagent', args: { TypeName: 'research', Role: 'scout', Prompt: 'do not modify files; audit auth flow' } } };

  assert.equal(isReadOnlySubagent(scoutMut), false);
  assert.equal(isReadOnlySubagent(researchMut), false);
  assert.equal(isReadOnlySubagent(researchSafe), true);

  const ws = makeWs();
  try {
    const blocked = evaluateMemoryAndLifecycleGate('invoke_subagent', researchMut, baseCtx(ws, { gate0Passed: true }));
    assert.equal(blocked.allowed, false);
    assert.match(blocked.reason, /Gate 1 Required/);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test('edit_file, replace_file_content, and multi_replace_file_content deny edits pushing file >150L', () => {
  const ws = makeWs();
  const target = path.join(ws, 'src', 'mod.mjs');
  fs.writeFileSync(target, Array.from({ length: 145 }, (_, i) => `export const v${i} = ${i};`).join('\n'), 'utf8');
  const ctx = baseCtx(ws, { gate0Passed: true, specDrafted: true, specApproved: true });
  const bigRep = Array.from({ length: 12 }, (_, i) => `export const extra${i} = ${i};`).join('\n');
  const editArgs = { Path: target, Target: 'export const v0 = 0;', Replacement: bigRep };
  const ideArgs = { TargetFile: target, TargetContent: 'export const v0 = 0;', ReplacementContent: bigRep };
  const multiArgs = { TargetFile: target, ReplacementChunks: [{ StartLine: 1, EndLine: 1, ReplacementContent: bigRep }] };

  try {
    for (const [tool, args] of [['edit_file', editArgs], ['replace_file_content', ideArgs], ['multi_replace_file_content', multiArgs]]) {
      const res = evaluateMemoryAndLifecycleGate(tool, { toolCall: { name: tool, args } }, ctx);
      assert.equal(res.allowed, false, `Expected >150L deny for ${tool}`);
      assert.match(res.reason, /150 lines/);
    }
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test('evaluateLeadGates rejects false positives ("broken", "ok maybe later") and requires explicit approval', () => {
  const ws = makeWs();
  const writePayload = { toolCall: { name: 'write_file', args: { Path: path.join(ws, 'src', 'new.mjs'), Content: 'export const a = 1;\n' } } };
  try {
    for (const phrase of ['broken', 'ok maybe later']) {
      const ctx = { ...baseCtx(ws, { gate0Passed: true, specDrafted: true }), userInput: phrase };
      const denied = evaluateMemoryAndLifecycleGate('write_file', writePayload, ctx);
      assert.equal(denied.allowed, false, `Phrase "${phrase}" must not approve Gate 1`);
    }
    for (const okPhrase of ['Proceed', 'The user has approved this document.']) {
      const ctx = { ...baseCtx(ws, { gate0Passed: true, specDrafted: true }), userInput: okPhrase };
      const allowed = evaluateMemoryAndLifecycleGate('write_file', writePayload, ctx);
      assert.equal(allowed.allowed, true, `Phrase "${okPhrase}" should approve Gate 1`);
    }
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});
