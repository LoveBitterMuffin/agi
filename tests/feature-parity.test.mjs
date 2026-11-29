import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIT_SCRIPT = path.join(ROOT, 'scripts', 'audit-features.ps1');

const EXPECTED_FEATURES = [
  'FEAT-01', 'FEAT-02', 'FEAT-03', 'FEAT-04',
  'FEAT-05', 'FEAT-06', 'FEAT-07', 'FEAT-08',
  'FEAT-09', 'FEAT-10', 'FEAT-11', 'FEAT-12'
];

function runAuditScript(args = []) {
  return spawnSync('powershell', [
    '-NoProfile',
    '-ExecutionPolicy', 'Bypass',
    '-File', AUDIT_SCRIPT,
    ...args
  ], {
    encoding: 'utf8',
    cwd: ROOT
  });
}

test('AC-01: audit-features.ps1 audits all 12 features with 100% PASS rate in JSON mode', () => {
  const res = runAuditScript(['-Json']);
  assert.equal(res.status, 0, `Script failed with status ${res.status}: ${res.stderr}`);

  const features = JSON.parse(res.stdout);
  assert.ok(Array.isArray(features), 'Expected JSON array output');
  assert.equal(features.length, 12, `Expected exactly 12 audited features, found ${features.length}`);

  for (const id of EXPECTED_FEATURES) {
    const item = features.find((f) => f.Id === id);
    assert.ok(item, `Missing feature: ${id}`);
    assert.equal(item.Status, 'PASS', `Feature ${id} failed: ${item.Evidence}`);
    assert.ok(typeof item.Name === 'string' && item.Name.length > 0, `Feature ${id} missing name`);
    assert.ok(typeof item.Evidence === 'string' && item.Evidence.length > 0, `Feature ${id} missing evidence`);
  }
});

test('AC-05: audit-features.ps1 formats human-readable ASCII table and exits 0', () => {
  const res = runAuditScript();
  assert.equal(res.status, 0, `Table audit failed with status ${res.status}: ${res.stderr}`);
  assert.match(res.stdout, /\+---------\+---------------------------------\+/);
  assert.match(res.stdout, /FEAT-01/);
  assert.match(res.stdout, /FEAT-12/);
  assert.match(res.stdout, /PASS/);
  assert.doesNotMatch(res.stdout, /FAIL/);
});
