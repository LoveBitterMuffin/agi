import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isKnownSubagent, readChainState, recordToolCall, resolveSubagentContext } from '../hooks/tool-chain-state.mjs';
import { evaluateMemoryAndLifecycleGate, extractFileTarget, isSpecArtifactPath } from '../hooks/gate-lifecycle.mjs';
import { evaluatePreInvocation } from '../hooks/quad-loop-guard.mjs';
import { cleanPath, NEGATION_RE, scanTranscriptLifecycle } from '../hooks/memory-bootstrap.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'agy-parity-test-'));
}

test('AC-01: detectSubagentFromTranscript recognizes subagent transcript and registers', () => {
  const tmp = makeTempDir();
  const transcriptPath = path.join(tmp, 'transcript.jsonl');
  const step = {
    step_index: 0,
    type: 'SYSTEM_MESSAGE',
    content: '[Message] timestamp=2026-11-28T19:41:25Z sender=parent-uuid priority=MESSAGE_PRIORITY_HIGH content=### 1. Role & Objective\nTask'
  };
  fs.writeFileSync(transcriptPath, JSON.stringify(step) + '\n', 'utf8');

  const statePath = path.join(tmp, 'state.json');
  process.env.ANTIGRAVITY_CHAIN_STATE_PATH = statePath;
  try {
    const isSub = isKnownSubagent({ conversationId: 'detected-sub-1', transcriptPath });
    assert.equal(isSub, true);
    const state = readChainState(statePath);
    assert.ok(state.subagentConversations['detected-sub-1']);
    assert.equal(state.conversations['detected-sub-1'], undefined);
  } finally {
    delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('AC-02: evaluatePreInvocation uses systemMessage and deduplicates across unchanged turns', () => {
  const tmp = makeTempDir();
  const statePath = path.join(tmp, 'state.json');
  const transcriptPath = path.join(tmp, 'transcript.jsonl');
  fs.writeFileSync(transcriptPath, '{"type":"USER_INPUT","content":"do work"}\n', 'utf8');
  process.env.ANTIGRAVITY_CHAIN_STATE_PATH = statePath;
  try {
    const first = evaluatePreInvocation({ conversationId: 'dedup-lead', lastUserInput: 'do work', transcriptPath });
    assert.ok(first.injectSteps?.[0]?.systemMessage?.systemMessage);
    assert.equal(first.injectSteps?.[0]?.ephemeralMessage, undefined);
    assert.deepEqual(evaluatePreInvocation({ conversationId: 'dedup-lead', lastUserInput: 'do work', transcriptPath }), {});
    recordToolCall({ toolName: 'read_file', payload: { conversationId: 'dedup-lead', lastUserInput: 'do work' }, filePath: statePath });
    const changed = evaluatePreInvocation({ conversationId: 'dedup-lead', lastUserInput: 'do work', transcriptPath });
    assert.match(changed.injectSteps?.[0]?.systemMessage?.systemMessage || '', /chainCalls=1/);
    assert.deepEqual(evaluatePreInvocation({ conversationId: 'dedup-lead', lastUserInput: 'do work', transcriptPath }), {});
  } finally {
    delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('AC-03: quote stripping handles escaped backslashes and real host approval step', () => {
  assert.equal(cleanPath('"C:\\\\Users\\\\dev\\\\SPEC-2026-003.md"'), 'C:/Users/dev/SPEC-2026-003.md');
  assert.equal(extractFileTarget({ tool_args: { Path: '"C:/path/SPEC-2026-001.md"' } }), 'C:/path/SPEC-2026-001.md');
  assert.equal(isSpecArtifactPath('"C:\\\\path\\\\SPEC-2026-001.md"'), true);
  assert.equal(NEGATION_RE.test('отмена'), true);
  assert.equal(NEGATION_RE.test('ok'), false);
  const helpers = { stepCalls: (s) => s.tool_calls || [], callName: (tc) => tc.name, callArgs: (tc) => tc.args, isStepType: (s, t) => s.type === t, stepText: (s) => s.content || '' };
  const denied = scanTranscriptLifecycle([
    { step: { tool_calls: [{ name: 'create_file', args: { Path: '"/workspace/SPEC-1.md"' } }] } },
    { step: { type: 'USER_INPUT', content: 'нет, отмена' } }
  ], helpers);
  assert.equal(denied.hasSpecApproval, false);
  const approved = scanTranscriptLifecycle([
    { step: { tool_calls: [{ name: 'write_file', args: { Path: '"C:\\\\brain\\\\SPEC-2026-003_fixes.md"' } }] } },
    { step: { type: 'USER_INPUT', content: 'The user has approved this document.' } }
  ], helpers);
  assert.equal(approved.hasSpecApproval, true);
});

test('AC-01: PostToolUse invoke_subagent extracts spawned ID from transcript and bypasses Lead gates without isSubagent flag', () => {
  const tmp = makeTempDir();
  const statePath = path.join(tmp, 'state.json');
  const parentTranscript = path.join(tmp, 'parent.jsonl');
  fs.writeFileSync(parentTranscript, JSON.stringify({
    step_index: 128,
    type: 'GENERIC',
    content: 'Created the following subagent:\n{\n  "conversationId":  "sub-real-999",\n  "logAbsoluteUri":  "file:///brain/sub-real-999/transcript.jsonl"\n}'
  }) + '\n', 'utf8');
  const post = spawnSync(process.execPath, [path.join(ROOT, 'hooks', 'harness-post-tool.mjs')], {
    input: JSON.stringify({ conversationId: 'lead-parent-1', transcriptPath: parentTranscript, toolCall: { name: 'invoke_subagent', args: { Role: 'Worker' } }, result: 'OK' }),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: statePath, ANTIGRAVITY_WORKSPACE: tmp },
    encoding: 'utf8'
  });
  assert.equal(post.status, 0);
  assert.equal(resolveSubagentContext('sub-real-999', '', {}, readChainState(statePath)).isSubagent, true);
  const pre = spawnSync(process.execPath, [path.join(ROOT, 'hooks', 'validate-tool-call.mjs')], {
    input: JSON.stringify({ conversationId: 'sub-real-999', toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'src', 'app.mjs'), Content: 'export const ok = 1;\n' } } }),
    env: { ...process.env, ANTIGRAVITY_CHAIN_STATE_PATH: statePath, ANTIGRAVITY_WORKSPACE: tmp },
    encoding: 'utf8'
  });
  assert.equal(pre.status, 0);
  assert.equal(JSON.parse(pre.stdout).decision, 'allow');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('AC-04 & AC-05: hooks.json structure and gate-lifecycle research subagent bypass', () => {
  const hooks = JSON.parse(fs.readFileSync('C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks.json', 'utf8'));
  const postHooks = hooks.agi.PostToolUse.flatMap((p) => p.hooks.map((h) => h.command));
  assert.equal(postHooks.some((cmd) => cmd.includes('audit-restraint')), false);

  const preMatchers = hooks.agi.PreToolUse.map((p) => p.matcher);
  assert.ok(preMatchers.includes('read_file'));
  assert.ok(preMatchers.includes('view_file'));

  const researchPayload = { toolCall: { name: 'invoke_subagent', args: { TypeName: 'research', Role: 'Scout' } } };
  const res = evaluateMemoryAndLifecycleGate('invoke_subagent', researchPayload, {
    convId: 'lead-test',
    userInput: 'explore',
    convEntry: { memoryRead: true, gate0Passed: false },
    transcript: { hasMemoryRead: true, hasAskQuestion: false },
    workspace: process.cwd(),
    isSubagent: false
  });
  assert.equal(res.allowed, true);
});
