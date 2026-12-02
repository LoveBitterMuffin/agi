#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isMainModule, writeTextAtomic } from '../hooks/fs-atomic.mjs';
import { recordTasteSignal } from '../hooks/taste-ledger.mjs';

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (!tok.startsWith('--')) continue;
    const eq = tok.indexOf('=');
    if (eq > 2) {
      opts[tok.slice(2, eq)] = tok.slice(eq + 1);
    } else if (i + 1 < argv.length) {
      opts[tok.slice(2)] = argv[++i];
    }
  }
  return opts;
}

function bumpPatchSemVer(content) {
  return content.replace(
    /^(version:\s*["']?)(\d+)\.(\d+)\.(\d+)(["']?\s*)$/m,
    (_, pre, maj, min, pat, post) => `${pre}${maj}.${min}.${Number(pat) + 1}${post}`
  );
}

function updateTasteChapter(workspace, entry, polarity, note) {
  if (!workspace) return null;
  const chapterPath = path.join(path.resolve(workspace), 'memory', 'wiki', 'chapters', '098_taste_canon.md');
  if (!fs.existsSync(chapterPath)) return null;
  const raw = fs.readFileSync(chapterPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const sign = polarity > 0 ? '+1' : (polarity < 0 ? '-1' : '0');
  const notePart = note ? ` | note: ${note}` : '';
  const line = `- [${today}] \`${entry.id}\` (${entry.domain}, ${sign}, weight=${entry.weight}): ${entry.pattern}${notePart}`;
  const updated = `${bumpPatchSemVer(raw).trimEnd()}\n${line}\n`;
  writeTextAtomic(chapterPath, updated);
  return chapterPath;
}

function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const workspace = args.workspace || args['root-dir'] || process.env.ANTIGRAVITY_WORKSPACE || '';
  if (!args.domain || !args.pattern || args.polarity === undefined) {
    console.error('Usage: record-taste.mjs --domain <d> --pattern <p> --polarity <1|0|-1> [--note <n>] [--source <s>] [--workspace <dir>]');
    return 1;
  }
  const result = recordTasteSignal({
    id: args.id || '',
    domain: args.domain,
    pattern: args.pattern,
    polarity: args.polarity,
    note: args.note || '',
    source: args.source || 'user-feedback',
    workspace: workspace || undefined,
    ledgerPath: args.ledger || undefined
  });
  const chapterUpdated = updateTasteChapter(workspace, result.entry, Number(args.polarity), args.note || '');
  console.log(JSON.stringify({ ...result, ...(chapterUpdated ? { chapterUpdated } : {}) }));
  return 0;
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (err) {
    console.error(`record-taste error: ${err.message}`);
    process.exitCode = 1;
  }
}
