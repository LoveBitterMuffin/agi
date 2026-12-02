import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  validateAskQuestion,
  evaluateMemoryAndLifecycleGate,
  isSpecArtifactPath,
  isCodeMutationPath
} from '../hooks/gate-lifecycle.mjs';

const suiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-gate-suite-'));
const origStatePath = process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
process.env.ANTIGRAVITY_CHAIN_STATE_PATH = path.join(suiteDir, 'lead_tool_chain.json');
test.after(() => {
  if (origStatePath !== undefined) process.env.ANTIGRAVITY_CHAIN_STATE_PATH = origStatePath;
  else delete process.env.ANTIGRAVITY_CHAIN_STATE_PATH;
  try { fs.rmSync(suiteDir, { recursive: true, force: true }); } catch {}
});

test('validateAskQuestion strictly checks options count, prefix, and anti-patterns', () => {
  assert.equal(validateAskQuestion({}).allowed, false);
  assert.equal(validateAskQuestion({ toolCall: { args: { questions: [] } } }).allowed, false);

  const selectAll = validateAskQuestion({
    toolCall: { args: { questions: [{ question: 'Select all that apply for stack', options: ['(Recommended) A', 'B'] }] } }
  });
  assert.equal(selectAll.allowed, false);
  assert.ok(selectAll.reason.includes('select all that apply'));

  const missingRec = validateAskQuestion({
    toolCall: { args: { questions: [{ question: 'Stack?', options: ['Option A', 'Option B'] }] } }
  });
  assert.equal(missingRec.allowed, false);
  assert.ok(missingRec.reason.includes('(Recommended)'));

  const otherOpt = validateAskQuestion({
    toolCall: { args: { questions: [{ question: 'Stack?', options: ['(Recommended) A', 'Other'] }] } }
  });
  assert.equal(otherOpt.allowed, false);
  assert.ok(otherOpt.reason.includes('omit "Other"'));

  const numberedOpt = validateAskQuestion({
    toolCall: { args: { questions: [{ question: 'Stack?', options: ['(Recommended) 1. A', '2. B'] }] } }
  });
  assert.equal(numberedOpt.allowed, false);
  assert.ok(numberedOpt.reason.includes('manual option numbering'));

  const valid = validateAskQuestion({
    toolCall: { args: { questions: [{ question: 'Stack?', options: ['(Recommended) PostgreSQL', 'SQLite', 'MongoDB'] }] } }
  });
  assert.equal(valid.allowed, true);
});

test('evaluateMemoryAndLifecycleGate handles Gate 0, Gate 1 SPEC, and subagent isolation', () => {
  const ws = 'c:/repo';
  const baseCtx = {
    convId: 'c-gate',
    userInput: 'implement login',
    workspace: ws,
    convEntry: {
      memoryRead: true,
      gate0Passed: false,
      specApproved: false,
      gate0Denies: 0,
      gate1Denies: 0
    },
    transcript: { hasMemoryRead: true, hasAskQuestion: false },
    isSubagent: false
  };

  const codePayload = { toolCall: { name: 'write_file', args: { Path: 'c:/repo/src/auth.js', Content: 'export function login() {}' } } };

  // Gate 0 blocks code mutation
  const g0Res = evaluateMemoryAndLifecycleGate('write_file', codePayload, baseCtx);
  assert.equal(g0Res.allowed, false);
  assert.ok(g0Res.reason.includes('Gate 0 Required'));

  // Gate 0 exempts 1-line typo fix
  const typoPayload = {
    toolCall: { name: 'edit_file', args: { Path: 'c:/repo/src/auth.js', Target: 'const x = 1;', Replacement: 'const x = 2;' } }
  };
  const typoRes = evaluateMemoryAndLifecycleGate('edit_file', typoPayload, baseCtx);
  assert.equal(typoRes.allowed, true);

  // Read-only subagents allowed after Gate 0 or with research role
  const scoutPayload = { toolCall: { name: 'invoke_subagent', args: { TypeName: 'research', Role: 'Code Scout' } } };
  const scoutCtx = { ...baseCtx, convEntry: { ...baseCtx.convEntry, gate0Passed: true } };
  const scoutRes = evaluateMemoryAndLifecycleGate('invoke_subagent', scoutPayload, scoutCtx);
  assert.equal(scoutRes.allowed, true);

  // Gate 1: SPEC-*.md write must include RequestFeedback=true and AC matrix
  const badSpecPayload = {
    toolCall: { name: 'write_file', args: { Path: 'c:/repo/SPEC-2026-001.md', Content: '# Spec without matrix' } }
  };
  const badSpecRes = evaluateMemoryAndLifecycleGate('write_file', badSpecPayload, scoutCtx);
  assert.equal(badSpecRes.allowed, false);
  assert.ok(badSpecRes.reason.includes('Gate 1 SPEC Violation'));

  const goodSpecPayload = {
    toolCall: {
      name: 'write_file',
      args: {
        Path: 'c:/repo/SPEC-2026-001.md',
        ArtifactMetadata: { RequestFeedback: true, Summary: 'Spec', UserFacing: true },
        Content: '# Spec\n| AC-01 | Matrix | Test |'
      }
    }
  };
  const goodSpecRes = evaluateMemoryAndLifecycleGate('write_file', goodSpecPayload, scoutCtx);
  assert.equal(goodSpecRes.allowed, true);

  // Active subagents (isSubagent: true) are isolated from Lead gates
  const subagentCtx = { ...baseCtx, isSubagent: true };
  const subagentCodeRes = evaluateMemoryAndLifecycleGate('write_file', codePayload, subagentCtx);
  assert.equal(subagentCodeRes.allowed, true);

  // Micro-Modularity law denies >150 lines for new source code
  const approvedCtx = { ...scoutCtx, convEntry: { ...scoutCtx.convEntry, specApproved: true } };
  const bigCodePayload = {
    toolCall: { name: 'write_file', args: { Path: 'c:/repo/src/huge.js', Content: '// line\n'.repeat(160) } }
  };
  const bigRes = evaluateMemoryAndLifecycleGate('write_file', bigCodePayload, approvedCtx);
  assert.equal(bigRes.allowed, false);
  assert.ok(bigRes.reason.includes('Micro-Modularity Law Violation'));

  // Anti-slop rule denies synthetic telemetry / fake audit badges
  const slopPayload = {
    toolCall: { name: 'write_file', args: { Path: 'c:/repo/src/badge.js', Content: 'const status = "APCA AAA PASS";' } }
  };
  const slopRes = evaluateMemoryAndLifecycleGate('write_file', slopPayload, approvedCtx);
  assert.equal(slopRes.allowed, false);
  assert.ok(slopRes.reason.includes('Anti-Slop Violation'));

  // AC-04: IDE/SDK tools (create_file, write_to_file, replace_file_content) intercepted
  const ideWrite = evaluateMemoryAndLifecycleGate('create_file', { toolCall: { args: { filePath: 'c:/repo/src/sdk.js', content: 'export const a = 1;' } } }, baseCtx);
  assert.equal(ideWrite.allowed, false);
  assert.ok(ideWrite.reason.includes('Gate 0 Required'));

  const ideTypo = evaluateMemoryAndLifecycleGate('replace_file_content', { toolCall: { args: { filePath: 'c:/repo/src/sdk.js', target: 'let a = 1;', replacement: 'let a = 2;' } } }, baseCtx);
  assert.equal(ideTypo.allowed, true);

  // Small localized multi-line edit (<= 15 lines, <= 600 chars) is exempt from Gate 1 SPEC
  const smallMultiTarget = Array.from({ length: 10 }, (_, i) => `const a${i} = ${i};`).join('\n');
  const smallMultiRep = Array.from({ length: 10 }, (_, i) => `const a${i} = ${i + 1};`).join('\n');
  const smallEdit = evaluateMemoryAndLifecycleGate('edit_file', {
    toolCall: { args: { Path: 'c:/repo/src/sdk.js', Target: smallMultiTarget, Replacement: smallMultiRep } }
  }, scoutCtx);
  assert.equal(smallEdit.allowed, true);

  // Edit >= 16 lines still requires Gate 1 SPEC approval
  const largeMultiTarget = Array.from({ length: 16 }, (_, i) => `const b${i} = ${i};`).join('\n');
  const largeMultiRep = Array.from({ length: 16 }, (_, i) => `const b${i} = ${i + 1};`).join('\n');
  const largeEdit = evaluateMemoryAndLifecycleGate('edit_file', {
    toolCall: { args: { Path: 'c:/repo/src/sdk.js', Target: largeMultiTarget, Replacement: largeMultiRep } }
  }, scoutCtx);
  assert.equal(largeEdit.allowed, false);
  assert.ok(largeEdit.reason.includes('Gate 1 Required'));

  // Expanded R-41 slop patterns are blocked
  const wcagSlop = evaluateMemoryAndLifecycleGate('write_file', {
    toolCall: { args: { Path: 'c:/repo/src/badge2.js', Content: 'const tag = "WCAG 2.2 AAA PASS";' } }
  }, approvedCtx);
  assert.equal(wcagSlop.allowed, false);
  assert.ok(wcagSlop.reason.includes('Anti-Slop Violation'));

  const apcaLcSlop = evaluateMemoryAndLifecycleGate('edit_file', {
    toolCall: { args: { Path: 'c:/repo/src/badge2.js', Target: 'const lc = 0;', Replacement: 'const lc = "APCA Lc 94";' } }
  }, scoutCtx);
  assert.equal(apcaLcSlop.allowed, false);
  assert.ok(apcaLcSlop.reason.includes('Anti-Slop Violation'));

  for (const snippet of ['System: Operational', 'AI Core: Ready', 'Status: Online', 'INITIALIZING...']) {
    const uiSlop = evaluateMemoryAndLifecycleGate('write_file', {
      toolCall: { args: { Path: 'c:/repo/src/status.tsx', Content: `export const s = "${snippet}";` } }
    }, approvedCtx);
    assert.equal(uiSlop.allowed, false, `Expected block for: ${snippet}`);
    assert.ok(uiSlop.reason.includes('Anti-Slop Violation'));
  }

  const testAllowed = evaluateMemoryAndLifecycleGate('write_file', {
    toolCall: { args: { Path: 'c:/repo/tests/status.test.js', Content: 'export const s = "System: Operational";' } }
  }, approvedCtx);
  assert.equal(testAllowed.allowed, true);
});

test('IDE/CLI parity: TargetFile, TargetContent, ReplacementContent, CodeContent work across lifecycle gates', () => {
  const ctx = {
    convId: 'c-ide-parity',
    userInput: 'update ui',
    workspace: 'c:/repo',
    convEntry: { memoryRead: true, gate0Passed: true, specApproved: false, gate0Denies: 0, gate1Denies: 0 },
    transcript: { hasMemoryRead: true, hasAskQuestion: true },
    isSubagent: false
  };

  // Localized IDE edit (TargetFile + TargetContent + ReplacementContent) bypasses Gate 1
  const smallIde = evaluateMemoryAndLifecycleGate('replace_file_content', {
    toolCall: { args: { TargetFile: 'c:/repo/src/ui.tsx', TargetContent: 'const a = 1;', ReplacementContent: 'const a = 2;' } }
  }, ctx);
  assert.equal(smallIde.allowed, true);

  // Large IDE edit (>= 16 lines) requires Gate 1 SPEC approval
  const largeTarget = Array.from({ length: 16 }, (_, i) => `const x${i} = ${i};`).join('\n');
  const largeRep = Array.from({ length: 16 }, (_, i) => `const x${i} = ${i + 1};`).join('\n');
  const largeIde = evaluateMemoryAndLifecycleGate('replace_file_content', {
    toolCall: { args: { TargetFile: 'c:/repo/src/ui.tsx', TargetContent: largeTarget, ReplacementContent: largeRep } }
  }, ctx);
  assert.equal(largeIde.allowed, false);
  assert.ok(largeIde.reason.includes('Gate 1 Required'));

  // CodeContent enforces 150L and R-41 slop checks, and SPEC checkSpecWrite
  const approvedCtx = { ...ctx, convEntry: { ...ctx.convEntry, specApproved: true } };
  const hugeIde = evaluateMemoryAndLifecycleGate('write_to_file', {
    toolCall: { args: { TargetFile: 'c:/repo/src/huge.ts', CodeContent: '// x\n'.repeat(155) } }
  }, approvedCtx);
  assert.equal(hugeIde.allowed, false);
  assert.ok(hugeIde.reason.includes('Micro-Modularity Law Violation'));

  const specIde = evaluateMemoryAndLifecycleGate('write_to_file', {
    toolCall: { args: { TargetFile: 'c:/repo/SPEC-2026-099.md', ArtifactMetadata: { RequestFeedback: true }, CodeContent: '# Spec\n| AC-01 | Parity | Test |' } }
  }, ctx);
  assert.equal(specIde.allowed, true);
});
