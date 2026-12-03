#!/usr/bin/env node

import process from 'node:process';
import { isMainModule, readStdinText, tryParseJson } from './fs-atomic.mjs';
import { resolveTranscriptPath } from './memory-bootstrap.mjs';
import { readChainState, resetChainState } from './tool-chain-state.mjs';
import { inspectTurnTranscript } from './quad-loop-guard.mjs';

function rawConvId(payload) {
  const id = payload?.conversation_id ?? payload?.conversationId;
  return typeof id === 'string' ? id.trim() : '';
}

function hasPendingStopRetries(entry) {
  return Boolean(entry && (entry.stopTelemetryRetries > 0 || entry.stopGate3Retries > 0 || entry.stopRlRetries > 0));
}

function getResetDecision(payload, turnAnchor) {
  const convId = rawConvId(payload);
  if ('terminationReason' in payload) {
    if (!convId) return { shouldReset: false, resetTurn: false };
    const entry = readChainState().conversations?.[convId];
    if (hasPendingStopRetries(entry)) return { shouldReset: false, resetTurn: false };
    return { shouldReset: true, resetTurn: false };
  }
  const userInput = typeof payload?.lastUserInput === 'string' ? payload.lastUserInput : '';
  const entry = convId ? readChainState().conversations?.[convId] : null;
  const prevAnchor = entry?.lastTurnAnchor || '', prevInput = entry?.telemetryUserInput || entry?.lastUserInput || '';
  const anchorChanged = Boolean(turnAnchor && prevAnchor && turnAnchor !== prevAnchor);
  const textChanged = Boolean(userInput && prevInput && prevInput !== userInput);
  const inputChanged = anchorChanged || textChanged;

  if (payload?.invocationNum === 0) {
    return { shouldReset: true, resetTurn: inputChanged || !hasPendingStopRetries(entry) };
  }
  if (!convId || !userInput) return { shouldReset: false, resetTurn: false };
  if (!entry || inputChanged) return { shouldReset: true, resetTurn: inputChanged };
  return { shouldReset: false, resetTurn: false };
}

async function main() {
  let payload = {};
  try {
    const raw = await readStdinText();
    if (raw && raw.trim()) payload = tryParseJson(raw, {}, (e) => console.error(`Reset hook warning: ${e.message}`));
  } catch (err) {
    console.error(`Antigravity reset hook warning: ${err.message}`);
  }
  const userInput = typeof payload?.lastUserInput === 'string' ? payload.lastUserInput : '';
  const tPath = resolveTranscriptPath(payload);
  const transcript = tPath ? inspectTurnTranscript(tPath, userInput) : null;
  const turnAnchor = transcript?.turnAnchor || '';
  const { shouldReset, resetTurn } = getResetDecision(payload, turnAnchor);

  if (shouldReset) {
    resetChainState({ conversationId: rawConvId(payload) || 'default', lastUserInput: userInput, turnAnchor, resetTurn });
  }
  process.stdout.write('{}');
  return 0;
}

if (isMainModule(import.meta.url)) process.exitCode = await main();
