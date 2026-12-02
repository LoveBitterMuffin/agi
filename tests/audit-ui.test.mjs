import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { auditUiContent, auditUiFiles } from '../scripts/audit-ui.mjs';
import { auditDomInBrowser, getDomAuditScriptSource } from '../scripts/dom-audit-snippet.mjs';

test('auditUiContent detects fake telemetry and toxic copy', () => {
  const samples = [
    '<span>System: Operational</span>',
    '<p>System: Ready</p>',
    '<div>AI Core: Ready</div>',
    '<span>Status: Online</span>',
    '<p>INITIALIZING...</p>',
    '<p>Loading magic</p>',
    '<p>Идёт магия</p>',
    '<p>Упс, что-то пошло не так</p>'
  ];
  for (const code of samples) {
    const res = auditUiContent(code, 'src/App.tsx');
    assert.ok(res.errors.some((e) => e.rule === 'ui-slop-copy'), `Expected ui-slop-copy for: ${code}`);
  }
});

test('auditUiContent checks a11y, CSS hazards, SVG hex, and dark patterns', () => {
  const badCss = '.btn:focus { outline: none; }';
  assert.ok(auditUiContent(badCss, 'src/styles.css').errors.some((e) => e.rule === 'a11y-outline-none'));

  const goodCss = '.btn:focus-visible { outline: 2px solid #000; } .btn:focus:not(:focus-visible) { outline: none; }';
  assert.equal(auditUiContent(goodCss, 'src/styles.css').errors.length, 0);

  const badDiv = '<div onClick={() => open()}>Open</div>';
  assert.ok(auditUiContent(badDiv, 'src/Card.tsx').errors.some((e) => e.rule === 'a11y-clickable-element'));

  const goodDiv = '<div role="button" tabIndex={0} onClick={() => open()}>Open</div>';
  assert.equal(auditUiContent(goodDiv, 'src/Card.tsx').errors.length, 0);

  const badImg = '<img src="/hero.png" alt="Hero" />';
  assert.ok(auditUiContent(badImg, 'src/Hero.jsx').warnings.some((w) => w.rule === 'cls-img-dimensions'));

  const goodImg = '<img src="/hero.png" alt="Hero" width={640} height={360} />';
  assert.equal(auditUiContent(goodImg, 'src/Hero.jsx').warnings.length, 0);

  const badSvg = '<svg viewBox="0 0 24 24"><path fill="#ff00aa" d="M0 0h24v24H0z"/></svg>';
  assert.ok(auditUiContent(badSvg, 'src/Icon.svelte').warnings.some((w) => w.rule === 'svg-hardcoded-hex'));

  const goodSvg = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M0 0h24v24H0z"/></svg>';
  assert.equal(auditUiContent(goodSvg, 'src/Icon.svelte').warnings.length, 0);

  const darkPattern = '<input type="checkbox" defaultChecked name="marketingConsent" />';
  assert.ok(auditUiContent(darkPattern, 'src/Form.tsx').errors.some((e) => e.rule === 'dark-pattern-prechecked'));

  const okCheckbox = '<input type="checkbox" defaultChecked name="rememberMe" />';
  assert.equal(auditUiContent(okCheckbox, 'src/Form.tsx').errors.length, 0);
});

test('auditUiContent detects RU locale typography and copy issues', () => {
  const badRu = JSON.stringify({
    hero: {
      title: 'Новый "быстрый" сервис.',
      subtitle: 'Сервис - ваш помощник',
      cta: 'Вы можете начать.',
      hint: 'Ваш профиль готов'
    }
  });
  const res = auditUiContent(badRu, 'locales/ru/common.json');
  const rules = new Set(res.warnings.map((w) => w.rule));
  assert.ok(rules.has('ru-straight-quotes'));
  assert.ok(rules.has('ru-spaced-hyphen'));
  assert.ok(rules.has('ru-parasitic-pronoun'));
  assert.ok(rules.has('ru-trailing-period'));

  const cleanRu = JSON.stringify({
    hero: {
      title: 'Быстрый «умный» сервис',
      subtitle: 'Сервис — надёжный помощник',
      cta: 'Начать работу'
    }
  });
  const cleanRes = auditUiContent(cleanRu, 'app.ru.json');
  assert.equal(cleanRes.errors.length, 0);
  assert.equal(cleanRes.warnings.length, 0);
});

test('auditUiFiles and CLI --json / --strict work on disk files', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-ui-audit-'));
  try {
    const fileA = path.join(tmp, 'Bad.tsx');
    const fileB = path.join(tmp, 'app.ru.json');
    fs.writeFileSync(fileA, '<button className="outline-none">Go</button>', 'utf8');
    fs.writeFileSync(fileB, JSON.stringify({ button: 'Сохранить.' }), 'utf8');

    const res = auditUiFiles([fileA, fileB]);
    assert.equal(res.errors.length, 1);
    assert.equal(res.warnings.length, 1);

    const cliScript = path.resolve(import.meta.dirname, '..', 'scripts', 'audit-ui.mjs');
    const jsonRun = spawnSync(process.execPath, [cliScript, '--json', fileB], { encoding: 'utf8' });
    assert.equal(jsonRun.status, 0);
    const parsed = JSON.parse(jsonRun.stdout);
    assert.equal(parsed.warnings.length, 1);

    const strictRun = spawnSync(process.execPath, [cliScript, '--strict', fileB], { encoding: 'utf8' });
    assert.equal(strictRun.status, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('dom-audit-snippet exports self-contained browser audit function and valid IIFE source', () => {
  assert.equal(typeof auditDomInBrowser, 'function');
  const src = getDomAuditScriptSource();
  assert.equal(typeof src, 'string');
  assert.ok(src.startsWith('(') && src.endsWith('()'));
  assert.ok(src.includes('scrollWidth'));
  assert.ok(src.includes('prefers-reduced-motion'));
  assert.ok(src.includes('naturalWidth'));
  assert.doesNotThrow(() => new Function(`return ${src}`));
});

test('dom-audit-snippet CLI --print outputs valid IIFE and exits 0', () => {
  const cli = path.resolve(import.meta.dirname, '..', 'scripts', 'dom-audit-snippet.mjs');
  const res = spawnSync(process.execPath, [cli, '--print'], { encoding: 'utf8' });
  assert.equal(res.status, 0);
  const out = res.stdout.trim();
  assert.ok(out.startsWith('(') && out.endsWith('()'));
  assert.doesNotThrow(() => new Function(`return ${out}`));
});

test('audit-code.ps1 exits 1 on src/App.tsx with outline-none in non-Git and unborn-HEAD Git dirs', () => {
  const auditPs1 = path.resolve(import.meta.dirname, '..', 'scripts', 'audit-code.ps1');
  const psExe = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
  for (const useGit of [false, true]) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), useGit ? 'agy-ps-git-' : 'agy-ps-nogit-'));
    try {
      if (useGit) {
        const gitInit = spawnSync('git', ['init'], { cwd: tmp, encoding: 'utf8' });
        assert.equal(gitInit.status, 0, gitInit.stderr);
      }
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'src', 'App.tsx'), '<button className="outline-none">Save</button>\n', 'utf8');
      const run = spawnSync(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', auditPs1], { cwd: tmp, encoding: 'utf8' });
      assert.equal(run.status, 1, `Expected exit 1 (useGit=${useGit}):\n${run.stdout}\n${run.stderr}`);
      assert.match(run.stdout + run.stderr, /a11y-outline-none/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});

test('harness-post-tool audits written .tsx files and logs incidents on errors', () => {
  const hookPath = path.resolve(import.meta.dirname, '..', 'hooks', 'harness-post-tool.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-post-ui-'));
  try {
    fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
    const badTsx = path.join(tmp, 'src', 'Bad.tsx');
    const cleanTsx = path.join(tmp, 'src', 'Good.tsx');
    const statePath = path.join(tmp, 'chain.json');
    const incPath = path.join(tmp, 'incidents.json');
    fs.writeFileSync(badTsx, '<button className="outline-none">Go</button>\n', 'utf8');
    fs.writeFileSync(cleanTsx, '<button type="button">Go</button>\n', 'utf8');

    const env = { ...process.env, ANTIGRAVITY_WORKSPACE: tmp, ANTIGRAVITY_CHAIN_STATE_PATH: statePath, ANTIGRAVITY_INCIDENTS_PATH: incPath };
    const badRes = spawnSync(process.execPath, [hookPath], {
      input: JSON.stringify({ conversationId: 'conv-ui-bad', toolCall: { name: 'write_file', args: { Path: 'src/Bad.tsx' } } }),
      env,
      encoding: 'utf8'
    });
    assert.equal(badRes.status, 0);
    const badOut = JSON.parse(badRes.stdout);
    assert.ok(Array.isArray(badOut.injectSteps) && badOut.injectSteps.length === 1);
    assert.match(badOut.injectSteps[0].systemMessage.systemMessage, /\[a11y-outline-none\]/);
    const incidents = JSON.parse(fs.readFileSync(incPath, 'utf8'));
    assert.ok(incidents.some((i) => i.command === 'ui-audit:src/Bad.tsx' && i.exitCode === 1));

    const cleanRes = spawnSync(process.execPath, [hookPath], {
      input: JSON.stringify({ conversationId: 'conv-ui-good', toolCall: { name: 'write_file', args: { Path: cleanTsx } } }),
      env,
      encoding: 'utf8'
    });
    assert.equal(cleanRes.status, 0);
    assert.equal(cleanRes.stdout.trim(), '{}');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
