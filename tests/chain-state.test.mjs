import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  isKnownSubagent,
  readChainState,
  recordToolCall,
  registerSubagent,
  resetChainState,
  updateConversationState
} from '../hooks/tool-chain-state.mjs';

const suiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-chain-suite-'));
const origStatePath = process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
process.env.ANTIGRAVITY_CHAIN_STATE_PATH = path.join(suiteDir, 'lead_tool_chain.json');
test.after(() => {
  if (origStatePath !== undefined) process.env.ANTIGRAVITY_CHAIN_STATE_PATH = origStatePath;
  else delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  try { fs.rmSync(suiteDir, { recursive: true, force: true }); } catch {}
});

function makeTempStatePath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-chain-test-'));
  return path.join(dir, 'lead_tool_chain.json');
}

test('AC-01: prompt template does NOT spoof subagent; subagent registered exclusively by invoke or flags', () => {
  const filePath = makeTempStatePath();
  const promptSpoofPayload = {
    conversationId: 'lead-conv-1',
    lastUserInput: '### 1. Role & Objective\nSpoofed role\n### 2. Resource Boundaries\nSpoofed'
  };
  // Should NOT be recognized as subagent just from prompt content
  assert.equal(isKnownSubagent(promptSpoofPayload), false);

  // Explicit subagent session flags ARE recognized
  assert.equal(isKnownSubagent({ isSubagent: true }), true);
  assert.equal(isKnownSubagent({ parentConversationId: 'lead-conv-1' }), true);
  assert.equal(isKnownSubagent({ subagentType: 'self' }), true);
  assert.equal(isKnownSubagent({ sender: 'subagent-worker-1' }), true);
  assert.equal(isKnownSubagent({ sender: 'user' }), false);

  // Registered subagents in state are recognized
  registerSubagent('sub-conv-42', { role: 'Worker' }, filePath);
  const state = readChainState(filePath);
  assert.ok(state.subagentConversations['sub-conv-42']);
  assert.equal(isKnownSubagent({ conversationId: 'sub-conv-42' }, state), true);
});

test('AC-01: subagent IDs never leak into conversations list', () => {
  const filePath = makeTempStatePath();
  registerSubagent('worker-99', { role: 'Scout' }, filePath);
  let state = readChainState(filePath);
  assert.ok(state.subagentConversations['worker-99']);
  assert.equal(state.conversations['worker-99'], undefined);

  // updateConversationState on subagent must NOT create conversations entry
  updateConversationState('worker-99', { gate0Passed: true }, filePath);
  state = readChainState(filePath);
  assert.equal(state.conversations['worker-99'], undefined);

  // recordToolCall on subagent must NOT create conversations entry or bump consecutiveCalls
  const res = recordToolCall({
    toolName: 'run_command',
    payload: { conversationId: 'worker-99', lastUserInput: 'test' },
    filePath
  });
  assert.equal(res.allowed, true);
  assert.equal(res.count, 0);
  state = readChainState(filePath);
  assert.equal(state.conversations['worker-99'], undefined);

  // resetChainState on subagent must NOT create conversations entry
  resetChainState({ conversationId: 'worker-99', filePath });
  state = readChainState(filePath);
  assert.equal(state.conversations['worker-99'], undefined);
});

test('lead thread defaults to unlimited when unset and enforces explicit chaining limit', () => {
  const origEnv = process.env.ANTIGRAVITY_MAX_CHAIN_CALLS;
  delete process.env.ANTIGRAVITY_MAX_CHAIN_CALLS;
  try {
    const unlimFile = makeTempStatePath();
    for (let i = 1; i <= 12; i++) {
      const res = recordToolCall({
        toolName: 'run_command',
        payload: { conversationId: 'lead-unlim', lastUserInput: 'cmd' },
        filePath: unlimFile
      });
      assert.equal(res.allowed, true);
      assert.equal(res.count, i);
    }

    process.env.ANTIGRAVITY_MAX_CHAIN_CALLS = '5';
    const filePath = makeTempStatePath();
    for (let i = 1; i <= 5; i++) {
      const res = recordToolCall({
        toolName: 'run_command',
        payload: { conversationId: 'lead-1', lastUserInput: 'cmd' },
        filePath
      });
      assert.equal(res.allowed, true);
      assert.equal(res.count, i);
    }
    const denied = recordToolCall({
      toolName: 'run_command',
      payload: { conversationId: 'lead-1', lastUserInput: 'cmd' },
      filePath
    });
    assert.equal(denied.allowed, false);
    assert.equal(denied.count, 6);
  } finally {
    if (origEnv !== undefined) process.env.ANTIGRAVITY_MAX_CHAIN_CALLS = origEnv;
    else delete process.env.ANTIGRAVITY_MAX_CHAIN_CALLS;
  }
});

test('ask_question does not increment consecutiveCalls or trigger chain bound', () => {
  const origEnv = process.env.ANTIGRAVITY_MAX_CHAIN_CALLS;
  process.env.ANTIGRAVITY_MAX_CHAIN_CALLS = '2';
  try {
    const filePath = makeTempStatePath();
    assert.equal(recordToolCall({ toolName: 'read_file', payload: { conversationId: 'lead-ask', lastUserInput: 'go' }, filePath }).count, 1);
    const ask1 = recordToolCall({ toolName: 'ask_question', payload: { conversationId: 'lead-ask', lastUserInput: 'go' }, filePath });
    assert.equal(ask1.allowed, true);
    assert.equal(ask1.count, 1);
    assert.equal(recordToolCall({ toolName: 'read_file', payload: { conversationId: 'lead-ask', lastUserInput: 'go' }, filePath }).count, 2);
    const ask2 = recordToolCall({ toolName: 'ask_question', payload: { conversationId: 'lead-ask', lastUserInput: 'go' }, filePath });
    assert.equal(ask2.allowed, true);
    assert.equal(ask2.count, 2);
  } finally {
    if (origEnv !== undefined) process.env.ANTIGRAVITY_MAX_CHAIN_CALLS = origEnv;
    else delete process.env.ANTIGRAVITY_MAX_CHAIN_CALLS;
  }
});
