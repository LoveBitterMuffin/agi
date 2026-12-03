#!/usr/bin/env node
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { detectSourceDir } from './detectors.mjs';
import { createContext, runStage1, runStage2, runStage3, runStage4 } from './stages.mjs';

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const opts = { root: '.', fast: false, selfHeal: false, stage: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fast' || a === '-Fast') opts.fast = true;
    else if (a === '--self-heal' || a === '-SelfHeal') opts.selfHeal = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if ((a === '--root' || a === '-RootDir') && argv[i + 1]) opts.root = argv[++i];
    else if ((a === '--stage' || a === '-Stage') && argv[i + 1]) opts.stage = Number(argv[++i]);
    else if (a.startsWith('--root=')) opts.root = a.slice(7);
    else if (a.startsWith('--stage=')) opts.stage = Number(a.slice(8));
  }
  return opts;
}

export function runHarness(options = {}) {
  const root = path.resolve(options.root || '.');
  const srcDir = detectSourceDir(root);
  const ctx = createContext(root, PLUGIN_ROOT, options);
  console.log('==========================================');
  console.log('  AntiGravity 4-Stage Verification Harness');
  console.log(`  Mode: ${ctx.fast ? 'FAST' : 'FULL'} | SelfHeal: ${ctx.selfHeal} | Src: ${srcDir || 'auto'}`);
  console.log('==========================================');

  const stageMap = [
    [1, runStage1],
    [2, runStage2],
    [3, runStage3],
    [4, runStage4],
  ];
  const failed = [];
  for (const [id, fn] of stageMap) {
    if (options.stage && options.stage !== id) continue;
    failed.push(...fn(ctx));
  }

  console.log('\n==========================================');
  if (failed.length === 0) {
    console.log('[PASS] All 4 harness stages passed.');
    return 0;
  }
  console.error(`[FAIL] Harness failed in: ${failed.join(', ')}`);
  return 1;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: run-harness.mjs [--root <dir>] [--fast] [--self-heal] [--stage <1|2|3|4>]');
    return 0;
  }
  return runHarness(opts);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main());
