import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { extractConvId, readFileRetry, tryParseJson, withStateLock, writeJsonAtomic } from './fs-atomic.mjs';
import { detectSubagentFromTranscript, extractSpawnedIdsFromTranscript, resolveBrainTranscriptPath } from './memory-bootstrap.mjs';

const SESSION_DEFAULTS = { memoryInitialized: false, memoryBriefInjected: false, memoryRead: false, gate0Passed: false, specDrafted: false, specApproved: false, hasCodeMutation: false, memoryAudited: false, lastInjectedMessage: '' };
const TURN_DEFAULTS = { telemetryUserInput: '', lastTurnAnchor: '', stopTelemetryRetries: 0, stopGate3Retries: 0, stopRlRetries: 0, subagentGateDenies: 0, subagentCardGateDenies: 0, memoryReadGateDenies: 0, gate0Denies: 0, gate1Denies: 0, lastDeniedPlannerOffset: null, fallbackRendered: false, telemetryInjectedTurn: '', intentTasteUi: false, intentFactResearch: false, uiTouched: false, rlPollCompleted: false, factsVerified: false, lastIntentSig: '' };

export const getChainStatePath = () => process.env.ANTIGRAVITY_CHAIN_STATE_PATH || path.join(process.env.USERPROFILE || process.env.HOME || '', '.gemini', 'antigravity', 'scratch', 'lead_tool_chain.json');
export function resolveMaxChainCalls() {
  const raw = process.env.ANTIGRAVITY_MAX_CHAIN_CALLS;
  if (!raw || raw.trim() === '') return Infinity;
  return raw.trim().toLowerCase() === 'unlimited' ? Infinity : (Number(raw) > 0 ? Math.floor(Number(raw)) : Infinity);
}
export function readChainState(filePath = getChainStatePath()) {
  const isUnlimited = !Number.isFinite(resolveMaxChainCalls()), empty = { unlimited: isUnlimited, conversations: {}, subagentConversations: {} };
  if (!fs.existsSync(filePath)) return empty;
  const parsed = tryParseJson(readFileRetry(filePath, 'utf8'), null, (e) => console.error(`State read warning: ${e.message}`));
  if (!parsed || typeof parsed !== 'object') return empty;
  const subConvs = parsed.subagentConversations && typeof parsed.subagentConversations === 'object' ? parsed.subagentConversations : {}, cleanConvs = {};
  for (const [k, v] of Object.entries(parsed.conversations && typeof parsed.conversations === 'object' ? parsed.conversations : {})) if (!subConvs[k]) cleanConvs[k] = v;
  return { unlimited: typeof parsed.unlimited === 'boolean' ? parsed.unlimited : isUnlimited, conversations: cleanConvs, subagentConversations: subConvs };
}
export function writeChainState(state, filePath = getChainStatePath()) {
  const max = resolveMaxChainCalls();
  writeJsonAtomic(filePath, { limit: Number.isFinite(max) ? max : null, unlimited: !Number.isFinite(max), updatedAt: new Date().toISOString(), subagentConversations: state.subagentConversations ?? {}, conversations: state.conversations ?? {} });
}
function isTurnChanged(entry, userInput, turnAnchor) {
  if (turnAnchor && entry.lastTurnAnchor) return turnAnchor !== entry.lastTurnAnchor;
  const prevInput = entry.telemetryUserInput || entry.lastUserInput || '';
  return Boolean(userInput && prevInput && prevInput !== userInput);
}
function buildConvEntry(prev = {}, { count, userInput = '', turnAnchor = '', resetTurn = false, resetSession = false, sessionPatch = {} } = {}) {
  const changed = isTurnChanged(prev, userInput, turnAnchor), baseSession = resetSession ? { ...SESSION_DEFAULTS } : { ...SESSION_DEFAULTS, ...prev };
  const turn = (resetTurn || changed)
    ? { ...TURN_DEFAULTS, telemetryUserInput: userInput, lastTurnAnchor: turnAnchor }
    : { ...TURN_DEFAULTS, ...prev, telemetryUserInput: userInput || prev.telemetryUserInput || prev.lastUserInput || '', lastTurnAnchor: turnAnchor || prev.lastTurnAnchor || '' };
  const merged = { ...baseSession, ...turn, ...sessionPatch }, denies = Math.max(merged.subagentGateDenies || 0, merged.subagentCardGateDenies || 0);
  return { ...merged, subagentGateDenies: denies, subagentCardGateDenies: denies, consecutiveCalls: count ?? (changed || resetTurn ? 0 : (prev.consecutiveCalls || 0)), lastUserInput: userInput || prev.lastUserInput || '', updatedAt: new Date().toISOString() };
}
function markSubagentInState(state, convId, meta = {}) {
  state.subagentConversations[convId] = { ...(state.subagentConversations[convId] || {}), ...meta, registeredAt: new Date().toISOString() };
  if (state.conversations[convId]) delete state.conversations[convId];
}
function skipIfSubagent(state, target, filePath) {
  const id = typeof target === 'string' ? target : extractConvId(target), had = Boolean(state.subagentConversations[id]);
  if (!had && !isKnownSubagent(target, state)) return false;
  if (!had && state.subagentConversations[id]) writeChainState(state, filePath);
  return true;
}
export function resolveSubagentContext(conversationId, appDataDir = '', payload = {}, state = null) {
  const convId = typeof conversationId === 'string' ? conversationId : '', active = state || readChainState();
  if (convId && active?.subagentConversations?.[convId]) return { isSubagent: true, source: 'registry' };
  if (convId && convId !== 'default') {
    if (detectSubagentFromTranscript(convId, { ...payload, appDataDir })) return { isSubagent: true, source: 'transcript' };
    const recent = Object.entries(active?.conversations || {}).filter(([pid]) => pid !== 'default' && pid !== convId)
      .sort((a, b) => String(b[1]?.updatedAt || '').localeCompare(String(a[1]?.updatedAt || ''))).slice(0, 3);
    for (const [parentId] of recent) {
      if (extractSpawnedIdsFromTranscript(resolveBrainTranscriptPath(parentId, appDataDir), parentId).includes(convId)) return { isSubagent: true, source: 'parent-transcript', parent: parentId };
    }
  }
  return { isSubagent: false, source: 'none' };
}
export function isKnownSubagent(payload = {}, state = null) {
  const p = typeof payload === 'string' ? { conversationId: payload } : (payload || {});
  if (p.isSubagent === true || p.parentConversationId || p.parent_conversation_id || p.invokedBy) return true;
  if (p.subagentType || p.subagent_type || p.agentType || (p.sender && p.sender !== 'user' && p.sender !== 'human')) return true;
  const convId = String(p.conversation_id ?? p.conversationId ?? '').trim();
  if (!convId || convId === 'default') return false;
  const res = resolveSubagentContext(convId, p.appDataDir || '', p, state);
  if (!res.isSubagent) return false;
  if (res.source !== 'registry') {
    const meta = { detected: res.source, ...(res.parent ? { parent: res.parent } : {}) };
    if (state) markSubagentInState(state, convId, meta); else registerSubagent(convId, meta);
  }
  return true;
}
export function registerSubagent(convIdOrPayload, meta = {}, filePath = getChainStatePath()) {
  const isObj = convIdOrPayload && typeof convIdOrPayload === 'object', convId = isObj ? extractConvId(convIdOrPayload) : convIdOrPayload;
  const tPath = (isObj ? (convIdOrPayload.transcriptPath || convIdOrPayload.transcript_path) : null) || meta?.parentTranscriptPath || meta?.transcriptPath || '';
  const extraIds = tPath ? extractSpawnedIdsFromTranscript(tPath, typeof convId === 'string' ? convId : '') : [];
  const targets = isObj ? extraIds : (typeof convId === 'string' && convId && convId !== 'default' ? [convId, ...extraIds] : extraIds);
  if (targets.length === 0) return;
  withStateLock(filePath, () => {
    const state = readChainState(filePath);
    for (const id of targets) markSubagentInState(state, id, meta);
    writeChainState(state, filePath);
  });
}
export function updateConversationState(convId = 'default', patch = {}, filePath = getChainStatePath()) {
  const id = convId || 'default';
  return withStateLock(filePath, () => {
    const state = readChainState(filePath);
    if (skipIfSubagent(state, id, filePath)) return null;
    const prev = state.conversations[id] || {};
    state.conversations[id] = buildConvEntry(prev, { sessionPatch: typeof patch === 'function' ? patch(buildConvEntry(prev, {})) : patch });
    writeChainState(state, filePath);
    return state.conversations[id];
  });
}
export function updateTelemetrySnapshot(convId = 'default', patch = {}, filePath = getChainStatePath()) {
  const id = convId || 'default';
  return withStateLock(filePath, () => {
    const state = readChainState(filePath);
    if (state.subagentConversations[id] || isKnownSubagent(id, state)) state.subagentConversations[id] = { ...(state.subagentConversations[id] || {}), ...patch };
    else state.conversations[id] = buildConvEntry(state.conversations[id] || {}, { sessionPatch: patch });
    writeChainState(state, filePath);
  });
}
export function resetChainState({ conversationId = '', lastUserInput = '', turnAnchor = '', resetTurn = false, resetSession = false, sessionPatch = {}, filePath = getChainStatePath() } = {}) {
  return withStateLock(filePath, () => {
    const state = readChainState(filePath), id = conversationId || 'default';
    if (!skipIfSubagent(state, id, filePath)) {
      state.conversations[id] = buildConvEntry(state.conversations[id], { count: 0, userInput: lastUserInput, turnAnchor, resetTurn, resetSession, sessionPatch });
      writeChainState(state, filePath);
    }
    return state;
  });
}
export function recordToolCall({ toolName = '', payload = {}, turnAnchor = '', filePath = getChainStatePath() } = {}) {
  const convId = extractConvId(payload), userInput = typeof payload?.lastUserInput === 'string' ? payload.lastUserInput : '';
  return withStateLock(filePath, () => {
    const state = readChainState(filePath);
    if (skipIfSubagent(state, payload, filePath)) return { allowed: true, count: 0 };
    const prev = state.conversations[convId] || {}, changed = isTurnChanged(prev, userInput, turnAnchor), bare = String(toolName).replace(/^default_api:/i, '').toLowerCase();
    const isExempt = bare === 'invoke_subagent' || bare === 'ask_question' || bare === 'swarm';
    const resetOrKeep = bare === 'invoke_subagent' ? 0 : (bare === 'ask_question' ? (prev.consecutiveCalls || 0) : (prev.consecutiveCalls || 0) + 1);
    const nextCount = changed ? 0 : resetOrKeep, maxCalls = resolveMaxChainCalls();
    if (Number.isFinite(maxCalls) && nextCount > maxCalls && !isExempt) return { allowed: false, exitCode: 2, count: nextCount, message: `VIOLATION (Rule 04 / Rule 05): Lead tool-chaining bound reached (${maxCalls} consecutive calls).` };
    state.conversations[convId] = buildConvEntry(prev, { count: nextCount, userInput, turnAnchor });
    writeChainState(state, filePath);
    return { allowed: true, count: nextCount };
  });
}
export const getTurnTelemetryState = ({ conversationId = 'default', lastUserInput = '', turnAnchor = '', filePath = getChainStatePath() } = {}) => buildConvEntry(readChainState(filePath).conversations[conversationId || 'default'], { userInput: lastUserInput, turnAnchor });
export function incrementTurnTelemetryCounter({ conversationId = 'default', lastUserInput = '', turnAnchor = '', field, filePath = getChainStatePath() } = {}) {
  const id = conversationId || 'default';
  return withStateLock(filePath, () => {
    const state = readChainState(filePath);
    if (skipIfSubagent(state, id, filePath)) return null;
    const entry = buildConvEntry(state.conversations[id], { userInput: lastUserInput, turnAnchor }), nextVal = (entry[field] || 0) + 1, syncSub = field === 'subagentGateDenies' || field === 'subagentCardGateDenies';
    state.conversations[id] = buildConvEntry(entry, { userInput: lastUserInput, turnAnchor, sessionPatch: syncSub ? { subagentGateDenies: nextVal, subagentCardGateDenies: nextVal } : { [field]: nextVal } });
    writeChainState(state, filePath);
    return state.conversations[id];
  });
}
export const markFallbackRendered = ({ conversationId = 'default', lastUserInput = '', turnAnchor = '', filePath = getChainStatePath() } = {}) => updateConversationState(conversationId, { fallbackRendered: true, telemetryUserInput: lastUserInput, lastTurnAnchor: turnAnchor }, filePath);
export const resetTurnTelemetry = ({ conversationId = '', lastUserInput = '', filePath = getChainStatePath() } = {}) => resetChainState({ conversationId: conversationId || 'default', lastUserInput, resetTurn: true, filePath });
