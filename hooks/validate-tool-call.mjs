#!/usr/bin/env node

import process from 'node:process';
import { extractConvId, isMainModule, readStdinText, resolveWorkspaceRoot } from './fs-atomic.mjs';
import { checkSensitivePathAccess, evaluateCommand } from './command-guard.mjs';
import { evaluateMemoryAndLifecycleGate, extractFileTarget, getToolArgs, MUTATE_TOOLS } from './gate-lifecycle.mjs';
import { resolveTranscriptPath } from './memory-bootstrap.mjs';
import { evaluatePreSubagent, inspectTurnTranscript } from './quad-loop-guard.mjs';
import { getTurnTelemetryState, isKnownSubagent, readChainState, recordToolCall } from './tool-chain-state.mjs';

function firstString(...values) {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

export function extractCommand(payload) {
  const args = payload?.toolCall?.args ?? payload?.tool_args ?? payload?.toolArgs ?? payload?.arguments ?? {};
  return firstString(args.CommandLine, args.commandLine, args.command, args.cmd, payload?.command, payload?.cmd);
}

export function extractToolName(payload) {
  const name = payload?.toolCall?.name ?? payload?.tool_name ?? payload?.toolName ?? payload?.name ?? payload?.tool;
  if (typeof name === 'string' && name.trim()) return name.trim();
  return extractCommand(payload) ? 'run_command' : '';
}

export const handleToolChainBound = (toolName, payload = {}) => recordToolCall({ toolName, payload });
export { evaluateCommand };

function deny(reason) {
  console.log(JSON.stringify({ decision: 'deny', reason }));
  console.error(reason);
  return 0;
}

function allow() {
  console.log(JSON.stringify({ decision: 'allow' }));
  return 0;
}

function evaluatePayload(payload) {
  const command = extractCommand(payload);
  if (command) {
    const cmdEval = evaluateCommand(command);
    if (!cmdEval.allowed) return deny(`BLOCKED by AUC (${cmdEval.rule}): ${cmdEval.reason}.`);
  }
  const toolName = extractToolName(payload), bareTool = toolName.replace(/^default_api:/i, '').toLowerCase();
  if (bareTool === 'read_file' || bareTool === 'view_file' || MUTATE_TOOLS.has(bareTool)) {
    const sensHit = checkSensitivePathAccess(extractFileTarget(payload));
    if (sensHit) return deny(`BLOCKED by AUC (${sensHit.rule}): ${sensHit.reason}.`);
  }
  const convId = extractConvId(payload), userInput = typeof payload?.lastUserInput === 'string' ? payload.lastUserInput : '';
  const state = readChainState(), isSubagent = isKnownSubagent(payload, state), tPath = resolveTranscriptPath(payload);
  const transcript = tPath ? inspectTurnTranscript(tPath, userInput) : { available: false, turnAnchor: '' };
  const convEntry = getTurnTelemetryState({ conversationId: convId, lastUserInput: userInput, turnAnchor: transcript.turnAnchor });
  const lifecycle = evaluateMemoryAndLifecycleGate(toolName, payload, { convId, userInput, state, convEntry, transcript, workspace: resolveWorkspaceRoot(payload), isSubagent });
  if (!lifecycle.allowed) return deny(lifecycle.reason);
  const isSwarmAdd = bareTool === 'swarm' && String(getToolArgs(payload)?.action || '').toLowerCase() === 'add';
  if (bareTool === 'invoke_subagent' || isSwarmAdd) {
    const subGate = evaluatePreSubagent(payload);
    if (!subGate.allowed) return deny(subGate.reason);
  }
  if (!isSubagent && bareTool !== 'ask_question') {
    const chainResult = handleToolChainBound(toolName, payload);
    if (!chainResult.allowed) return deny(chainResult.message);
  }
  return allow();
}

async function main() {
  let raw = '';
  try {
    raw = await readStdinText();
  } catch (error) {
    return deny(`BLOCKED by AUC (payload-error): ${error.message}.`);
  }
  let payload = {};
  if (raw && raw.trim()) {
    try { payload = JSON.parse(raw); } catch {
      return deny('BLOCKED by AUC (invalid-json): Hook payload is not valid JSON.');
    }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return deny('BLOCKED by AUC (invalid-payload): Hook payload must be a JSON object.');
  }
  return evaluatePayload(payload);
}

if (isMainModule(import.meta.url)) {
  await main();
  process.exit(0);
}
