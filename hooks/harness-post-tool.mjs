#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isMainModule, readStdinText, resolveWorkspaceRoot, tryParseJson, withStateLock, writeJsonAtomic } from './fs-atomic.mjs';
import { extractFileTarget, getToolArgs, isCodeMutationPath, isSpecArtifactPath } from './gate-lifecycle.mjs';
import { extractSpawnedIdsFromTranscript, isMemoryPath, isMemoryScriptCmd, resolveBrainTranscriptPath } from './memory-bootstrap.mjs';
import { isKnownSubagent, registerSubagent, updateConversationState } from './tool-chain-state.mjs';

const WRITE_TOOLS = new Set(['write_file', 'create_file', 'write_to_file']);
const EDIT_TOOLS = new Set(['edit_file', 'replace_file_content', 'multi_replace_file_content']);
const READ_TOOLS = new Set(['read_file', 'view_file']);

function extractConvId(payload) {
  const id = payload?.conversation_id ?? payload?.conversationId;
  return typeof id === 'string' && id ? id : 'default';
}

function extractSpawnedConvId(payload, convId = '') {
  const result = payload?.result ?? payload?.toolResult;
  if (result && typeof result === 'object') {
    const direct = result.conversationId ?? result.conversation_id ?? result.subagentConversationId ?? result.id;
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
  }
  const text = typeof result === 'string' ? result : JSON.stringify(result || '');
  const match = text.match(/conversationId["':=\s\\]+([a-zA-Z0-9_-]{8,})/i);
  if (match && match[1] !== convId) return match[1];
  const given = payload?.transcript_path || payload?.transcriptPath;
  const tPath = (given && fs.existsSync(given)) ? given : (convId && convId !== 'default' ? resolveBrainTranscriptPath(convId, payload?.appDataDir || '') : '');
  const ids = extractSpawnedIdsFromTranscript(tPath, convId);
  return ids[0] || '';
}

function resolveIncidentLogPath(workspace) {
  if (process.env.ANTIGRAVITY_INCIDENTS_PATH) return process.env.ANTIGRAVITY_INCIDENTS_PATH;
  const memDir = path.join(workspace, 'memory');
  return fs.existsSync(memDir) ? path.join(memDir, 'logs', 'harness_incidents.json') : path.join(workspace, 'scratch', 'logs', 'harness_incidents.json');
}

function appendIncident(workspace, command, exitCode, errorSlice) {
  const logPath = resolveIncidentLogPath(workspace);
  withStateLock(logPath, () => {
    const existing = fs.existsSync(logPath) ? tryParseJson(fs.readFileSync(logPath, 'utf8'), []) : [];
    const list = Array.isArray(existing) ? existing : [];
    list.push({ timestamp: new Date().toISOString(), command: command || 'unknown', exitCode: exitCode ?? 'error', errorSlice });
    writeJsonAtomic(logPath, list.slice(-50));
  });
}

function extractErrorText(payload) {
  try {
    const err = payload?.error ?? payload?.result?.error;
    if (typeof err === 'string' && err.trim()) return err;
    if (err && typeof err === 'object') return err.message || JSON.stringify(err);
    if (payload?.result?.stderr && typeof payload.result.stderr === 'string') return payload.result.stderr;
    if (payload?.result?.output && typeof payload.result.output === 'string') return payload.result.output;
    return typeof payload?.result === 'string' ? payload.result : '';
  } catch { return ''; }
}

function handleCommandResult(convId, workspace, payload, isFailure) {
  const args = getToolArgs(payload), cmd = args.CommandLine ?? args.commandLine ?? args.command ?? payload?.commandLine ?? '';
  if (isFailure) {
    const exitCode = payload?.result?.exit_code ?? payload?.result?.exitCode ?? payload?.exitCode;
    appendIncident(workspace, cmd, exitCode, extractErrorText(payload).slice(0, 500));
    return {};
  }
  if (isMemoryScriptCmd(cmd)) {
    const patch = {};
    if (/get-memory-brief/i.test(cmd)) patch.memoryRead = true;
    if (/audit-memory/i.test(cmd)) patch.memoryAudited = true;
    if (Object.keys(patch).length > 0) updateConversationState(convId, patch);
  }
  return {};
}

function trackPostToolState(tool, convId, workspace, payload, isFailure) {
  if (tool === 'run_command') return handleCommandResult(convId, workspace, payload, isFailure);
  if (isFailure) return {};
  if (tool === 'ask_question') {
    updateConversationState(convId, { gate0Passed: true });
  } else if (READ_TOOLS.has(tool) && isMemoryPath(extractFileTarget(payload))) {
    updateConversationState(convId, { memoryRead: true });
  } else if (WRITE_TOOLS.has(tool) || EDIT_TOOLS.has(tool)) {
    const target = extractFileTarget(payload);
    if (WRITE_TOOLS.has(tool) && isSpecArtifactPath(target)) updateConversationState(convId, { specDrafted: true });
    else if (isMemoryPath(target)) updateConversationState(convId, { memoryRead: true });
    else if (!isKnownSubagent(payload) && isCodeMutationPath(target)) updateConversationState(convId, { hasCodeMutation: true, memoryAudited: false });
  } else if (tool === 'invoke_subagent') {
    const spawned = extractSpawnedConvId(payload, convId);
    const args = getToolArgs(payload);
    if (spawned) registerSubagent(spawned, { role: args.Role || args.role || '', type: args.TypeName || args.typeName || '', parent: convId });
  }
  return {};
}

async function main() {
  const raw = await readStdinText();
  const payload = raw.trim() ? tryParseJson(raw, null, (e) => console.error(`PostTool JSON warning: ${e.message}`)) : null;
  if (!payload) { process.stdout.write('{}'); return 0; }
  const rawTool = payload?.toolCall?.name ?? payload?.tool_name ?? payload?.toolName ?? payload?.name ?? 'run_command';
  const tool = String(rawTool).replace(/^default_api:/i, '').toLowerCase();
  const exitCode = payload?.result?.exit_code ?? payload?.result?.exitCode ?? payload?.exitCode;
  const isFailure = (typeof exitCode === 'number' && exitCode !== 0) || Boolean(payload?.error ?? payload?.result?.error);
  const out = trackPostToolState(tool, extractConvId(payload), resolveWorkspaceRoot(payload), payload, isFailure);
  process.stdout.write(JSON.stringify(out));
  return 0;
}

if (isMainModule(import.meta.url)) process.exitCode = await main();
