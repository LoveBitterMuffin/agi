#!/usr/bin/env node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { syncWorkspace } from '../scripts/sync-workspace-core.mjs';
import { PLUGIN_ROOT, isExplicitWorkspaceTarget, isMainModule, isProjectRoot, readStdinText, resolveWorkspaceRoot, samePath, tryParseJson } from './fs-atomic.mjs';
import { buildL0Brief, ensureCarpatiMemory } from './memory-bootstrap.mjs';
import { buildTasteL0Brief } from './taste-ledger.mjs';
import { resetChainState } from './tool-chain-state.mjs';

function isSafeWorkspace(workspace, hasExplicitWorkspace) {
  if (!workspace || !fs.existsSync(workspace)) return false;
  if (samePath(workspace, PLUGIN_ROOT) && process.env.ANTIGRAVITY_ALLOW_PLUGIN_SYNC !== '1') return false;
  if (samePath(workspace, path.parse(workspace).root) || samePath(workspace, os.homedir())) return false;
  return hasExplicitWorkspace || isProjectRoot(workspace);
}

function readPluginStats() {
  const pkgPath = path.join(PLUGIN_ROOT, 'plugin.json');
  const pkg = fs.existsSync(pkgPath) ? tryParseJson(fs.readFileSync(pkgPath, 'utf8'), {}) : {};
  const agentsDir = path.join(PLUGIN_ROOT, 'agents');
  const skillsDir = path.join(PLUGIN_ROOT, 'skills');
  const agentCount = fs.existsSync(agentsDir) ? fs.readdirSync(agentsDir).filter((f) => f.endsWith('.md')).length : 0;
  let skillCount = 0;
  if (fs.existsSync(skillsDir)) {
    for (const d of fs.readdirSync(skillsDir, { withFileTypes: true })) {
      if (d.isDirectory() && fs.existsSync(path.join(skillsDir, d.name, 'SKILL.md'))) skillCount++;
    }
  }
  return { version: pkg?.version || '1.0.1', agentCount, skillCount };
}

function buildSessionBanner(hasAgentsDir, brief) {
  const { version, agentCount, skillCount } = readPluginStats();
  const scriptsHint = hasAgentsDir ? '' : ` Scripts root: ${path.join(PLUGIN_ROOT, 'scripts')} (fallback when .agents/ is absent).`;
  const banner = `AUC v${version} active: Carpati L0/L1/L2 memory, Dual-Loop Gates 0-3, Ponytail 7-Rung Restraint, Harness² CI/CD, ${agentCount} SDLC agents, ${skillCount} skills loaded.${scriptsHint} Mandatory: print '### 🔄 Quad-Loop Execution Telemetry' before invoke_subagent and on stage completion.`;
  return brief ? `${banner}\n\n${brief}` : banner;
}

async function main() {
  const raw = await readStdinText().catch((err) => { console.error(`SessionStart stdin warning: ${err.message}`); return ''; });
  const payload = raw.trim() ? tryParseJson(raw, {}) : {};
  const workspace = resolveWorkspaceRoot(payload);
  const safe = isSafeWorkspace(workspace, isExplicitWorkspaceTarget(payload));
  const hasAgentsDir = safe && fs.existsSync(path.join(workspace, '.agents'));
  let memRes = { initialized: false };
  if (safe) {
    if (hasAgentsDir || process.env.AUC_SYNC_WORKSPACE === '1') {
      try { syncWorkspace(workspace); } catch (err) { console.error(`SessionStart sync warning: ${err.message}`); }
    }
    try { memRes = ensureCarpatiMemory(workspace); } catch (err) { console.error(`SessionStart memory init warning: ${err.message}`); }
  }
  const brief = safe ? buildL0Brief(workspace) : buildTasteL0Brief({ maxLines: 10 });
  const convId = typeof payload?.conversationId === 'string' && payload.conversationId.trim() ? payload.conversationId.trim() : 'default';
  resetChainState({
    conversationId: convId, resetTurn: true, resetSession: true,
    sessionPatch: { memoryInitialized: Boolean(safe && (memRes.initialized || fs.existsSync(path.join(workspace, 'memory')))), memoryBriefInjected: Boolean(safe && brief) }
  });
  process.stdout.write(JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: buildSessionBanner(hasAgentsDir, brief) } }] }));
  return 0;
}

if (isMainModule(import.meta.url)) process.exitCode = await main();
