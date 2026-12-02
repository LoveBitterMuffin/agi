import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const UI_EXT_RE = /\.(?:tsx|jsx|vue|svelte|html|css|scss)$/i;
const RU_LOCALE_RE = /(?:^|\/)locales\/ru\/[^/]+\.json$|\.ru\.json$/i;
const SLOP_COPY_RE = /(?:System:\s*(?:Operational|Ready)|AI\s*Core:\s*Ready|Status:\s*Online|INITIALIZING\.\.\.|Loading\s+magic|Идёт\s+магия|Упс,\s*что-то\s+пошло\s+не\s+так)/i;
const OUTLINE_NONE_RE = /(?:\boutline\s*:\s*none\b|\boutline-none\b)/i;
const DARK_CHECK_RE = /(?:defaultChecked\b|checked\s*=\s*\{?\s*true\s*\}?)/i;
const DARK_TOPIC_RE = /(?:marketing|newsletter|promo|consent|cookie)/i;
const PARASITIC_RU_RE = /(?<!\p{L})(?:ваш[а-яё]*|вы|вам|вас|вами)(?!\p{L})/iu;
const SHORT_UI_KEY_RE = /(?:^|\.)(?:title|cta|button|label)(?:$|\.|_)/i;

function lineAt(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function pushIssue(bucket, file, line, rule, message) {
  bucket.push({ file, line, rule, message });
}

function auditUiMarkup(content, filePath, errors, warnings) {
  const lines = content.split(/\r?\n/);
  const hasFocusVisible = /focus-visible/i.test(content);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    if (SLOP_COPY_RE.test(line)) {
      pushIssue(errors, filePath, lineNo, 'ui-slop-copy', 'Fake telemetry or toxic placeholder copy detected.');
    }
    if (!hasFocusVisible && OUTLINE_NONE_RE.test(line)) {
      pushIssue(errors, filePath, lineNo, 'a11y-outline-none', 'outline: none / outline-none used without focus-visible in file.');
    }
    if (DARK_CHECK_RE.test(line) && DARK_TOPIC_RE.test(line)) {
      pushIssue(errors, filePath, lineNo, 'dark-pattern-prechecked', 'Pre-checked marketing/consent input is a dark pattern.');
    }
  }

  for (const m of content.matchAll(/<(?:div|span)\b[^>]*\bonClick\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\brole\s*=/.test(tag) || !/\btabIndex\s*=/i.test(tag)) {
      pushIssue(errors, filePath, lineAt(content, m.index), 'a11y-clickable-element', 'Clickable <div>/<span> lacks role or tabIndex; prefer <button>.');
    }
  }

  for (const m of content.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\b(?:width|height|aspect-ratio)\b|aspect-\[/i.test(tag)) {
      pushIssue(warnings, filePath, lineAt(content, m.index), 'cls-img-dimensions', '<img> missing explicit width, height, or aspect-ratio.');
    }
  }

  for (const m of content.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)) {
    if (/#(?:[0-9a-f]{3,8})\b/i.test(m[0])) {
      pushIssue(warnings, filePath, lineAt(content, m.index), 'svg-hardcoded-hex', 'Hardcoded #hex color inside <svg>; prefer currentColor or CSS tokens.');
    }
  }
}

function walkJsonStrings(node, prefix, visitor) {
  if (typeof node === 'string') {
    visitor(prefix, node);
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => walkJsonStrings(item, `${prefix}[${idx}]`, visitor));
    return;
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      walkJsonStrings(v, prefix ? `${prefix}.${k}` : k, visitor);
    }
  }
}

function auditRuLocale(content, filePath, errors, warnings) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    pushIssue(errors, filePath, 1, 'locale-invalid-json', `Invalid JSON in locale file: ${err.message}`);
    return;
  }

  walkJsonStrings(parsed, '', (keyPath, rawVal) => {
    const val = rawVal.trim();
    if (/"/.test(val)) {
      pushIssue(warnings, filePath, 1, 'ru-straight-quotes', `Key "${keyPath}" uses straight quotes; use Russian chevrons «...».`);
    }
    if (/\s-\s/.test(val)) {
      pushIssue(warnings, filePath, 1, 'ru-spaced-hyphen', `Key "${keyPath}" uses spaced hyphen " - "; replace with em-dash "—".`);
    }
    if (PARASITIC_RU_RE.test(val)) {
      pushIssue(warnings, filePath, 1, 'ru-parasitic-pronoun', `Key "${keyPath}" contains parasitic "Ваш/Вы" pronoun.`);
    }
    if (SHORT_UI_KEY_RE.test(keyPath) && val.endsWith('.') && !val.endsWith('...') && val.length <= 80 && !/[.!?]\s+\S/.test(val)) {
      pushIssue(warnings, filePath, 1, 'ru-trailing-period', `Short UI key "${keyPath}" should not end with a trailing period.`);
    }
  });
}

export function auditUiContent(content, filePath = '') {
  const errors = [];
  const warnings = [];
  const norm = String(filePath).replace(/\\/g, '/');
  if (UI_EXT_RE.test(norm)) auditUiMarkup(String(content), filePath, errors, warnings);
  else if (RU_LOCALE_RE.test(norm)) auditRuLocale(String(content), filePath, errors, warnings);
  return { errors, warnings };
}

export function auditUiFiles(files = []) {
  const errors = [];
  const warnings = [];
  for (const file of files) {
    if (!file || !fs.existsSync(file)) continue;
    const res = auditUiContent(fs.readFileSync(file, 'utf8'), file);
    errors.push(...res.errors);
    warnings.push(...res.warnings);
  }
  return { errors, warnings };
}

function runCli() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const strict = args.includes('--strict');
  const files = args.filter((a) => !a.startsWith('--'));
  const result = auditUiFiles(files);

  if (asJson) {
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } else {
    for (const e of result.errors) process.stderr.write(`[ERROR] ${e.file}:${e.line} (${e.rule}) ${e.message}\n`);
    for (const w of result.warnings) process.stdout.write(`[WARN] ${w.file}:${w.line} (${w.rule}) ${w.message}\n`);
  }
  const hasFatal = result.errors.length > 0 || (strict && result.warnings.length > 0);
  process.exitCode = hasFatal ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runCli();
}
