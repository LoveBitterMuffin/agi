import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SKIP_DIRS = new Set(['node_modules', '.venv', 'venv', '.git', '.worktrees', 'scratch', '__pycache__']);
const SRC_CANDIDATES = ['src', 'app', 'lib', 'packages', 'internal', 'hooks'];

function walkFiles(dir, matchFn, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, matchFn, out);
    else if (entry.isFile() && matchFn(entry.name, full)) out.push(full);
  }
  return out;
}

export function detectSourceDir(root) {
  return SRC_CANDIDATES.find((rel) => fs.existsSync(path.join(root, rel))) || '';
}

export function resolvePythonCmd() {
  for (const bin of process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python']) {
    if (spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0) return bin;
  }
  return 'python';
}

export function resolveShellRunner() {
  for (const bin of ['pwsh', ...(process.platform === 'win32' ? ['powershell.exe'] : [])]) {
    if (spawnSync(bin, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { stdio: 'ignore' }).status === 0) return bin;
  }
  return null;
}

function detectPythonTests(root, isFast) {
  const pyTests = path.join(root, 'tests');
  const hasPyConfig = fs.existsSync(path.join(root, 'pytest.ini')) || fs.existsSync(path.join(root, 'pyproject.toml'));
  if (hasPyConfig) {
    if (isFast && fs.existsSync(path.join(pyTests, 'test_fast.py'))) {
      return { cmd: 'python -B -m pytest -o dont_write_bytecode=True tests/test_fast.py', log: 'pytest_fast' };
    }
    return { cmd: 'python -B -m pytest -o dont_write_bytecode=True', log: 'pytest_full' };
  }
  if (fs.existsSync(pyTests) && fs.readdirSync(pyTests).some((f) => f.endsWith('.py'))) {
    return { cmd: 'python -B -m pytest -o dont_write_bytecode=True tests', log: 'pytest_tests' };
  }
  if (walkFiles(root, (n) => /^test_.*\.py$|_test\.py$/.test(n)).length > 0) {
    return { cmd: 'python -B -m pytest -o dont_write_bytecode=True', log: 'pytest_auto' };
  }
  return null;
}

function readPackageTestScript(root) {
  const pkgPath = path.join(root, 'package.json');
  if (!fs.existsSync(pkgPath)) return '';
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const script = pkg?.scripts?.test || '';
    return script && !/no test specified/i.test(script) ? script : '';
  } catch {
    return '';
  }
}

function detectNodeTests(root) {
  const cmds = [];
  const pkgTestCmd = readPackageTestScript(root);
  if (pkgTestCmd) cmds.push({ cmd: 'npm test', log: 'npm_test' });
  const mjsTests = walkFiles(root, (n) => n.endsWith('.test.mjs')).sort();
  if (mjsTests.length > 0 && !/^\s*node\s+--test\s*$/.test(pkgTestCmd)) {
    const rels = mjsTests.map((f) => {
      const rel = path.relative(root, f).replace(/\\/g, '/');
      return /\s/.test(rel) ? `"${rel}"` : rel;
    });
    cmds.push({ cmd: `node --test ${rels.join(' ')}`, log: 'node_test' });
  }
  return cmds;
}

export function detectTestCommands(root, isFast = false) {
  const cmds = [];
  const py = detectPythonTests(root, isFast);
  if (py) cmds.push(py);
  cmds.push(...detectNodeTests(root));
  if (fs.existsSync(path.join(root, 'Cargo.toml'))) cmds.push({ cmd: 'cargo test', log: 'cargo_test' });
  if (fs.existsSync(path.join(root, 'go.mod'))) cmds.push({ cmd: 'go test ./...', log: 'go_test' });
  return cmds;
}
