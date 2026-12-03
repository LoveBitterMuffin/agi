import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');

function runPy(code) {
  return spawnSync('python', ['-B', '-c', code], {
    cwd: path.join(ROOT, 'scripts'),
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    encoding: 'utf8'
  });
}

test('fallback_frontmatter parses multiline lists, folded (>-), literal (|), and inline [a, b] with yaml blocked', () => {
  const py = [
    'import json, sys',
    "sys.modules['yaml'] = None",
    'from frontmatter_utils import fallback_frontmatter',
    'raw = """',
    'name: test-agent',
    'inline_tags: [alpha, "beta", \'gamma\']',
    'tools:',
    '  - read_file',
    '  - "edit_file"',
    '  - write_file',
    'summary: >-',
    '  First folded line',
    '  second folded line',
    'notes: |',
    '  Line one',
    '  Line two',
    '"""',
    'print(json.dumps(fallback_frontmatter(raw)))'
  ].join('\n');
  const res = runPy(py);
  assert.equal(res.status, 0, res.stderr);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.name, 'test-agent');
  assert.deepEqual(parsed.inline_tags, ['alpha', 'beta', 'gamma']);
  assert.deepEqual(parsed.tools, ['read_file', 'edit_file', 'write_file']);
  assert.equal(parsed.summary, 'First folded line second folded line');
  assert.equal(parsed.notes, 'Line one\nLine two');
});

test('validate_kit.parse_frontmatter uses fallback_frontmatter when PyYAML is unavailable', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-yaml-'));
  const mdPath = path.join(tmp, 'sample.md');
  fs.writeFileSync(mdPath, [
    '---',
    'name: demo-skill',
    'description: >-',
    '  Multi-line folded',
    '  description text',
    'skills:',
    '  - clean-code',
    '  - ponytail',
    '---',
    '# Body'
  ].join('\n'), 'utf8');

  const py = [
    'import json, sys',
    'from pathlib import Path',
    "sys.modules['yaml'] = None",
    'import validate_kit',
    'findings = []',
    `data = validate_kit.parse_frontmatter(Path(${JSON.stringify(mdPath)}), Path('sample.md'), findings)`,
    'print(json.dumps({"data": data, "findings": len(findings)}))'
  ].join('\n');
  try {
    const res = runPy(py);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.findings, 0);
    assert.equal(out.data.name, 'demo-skill');
    assert.equal(out.data.description, 'Multi-line folded description text');
    assert.deepEqual(out.data.skills, ['clean-code', 'ponytail']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
