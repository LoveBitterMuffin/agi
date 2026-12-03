import { tokenizeSegment, unwrapShellWrappers } from './command-unwrap.mjs';

const SENSITIVE_TARGETS_RE = /(?:mcp_config\.json|\.ssh[\\/](?:id_|config|known_hosts)|id_(?:rsa|ed25519|ecdsa|dsa)|\.aws[\\/]credentials|\.git-credentials|\.netrc)/i;
const UNIX_CRITICAL_RE = /^(?:\/+\*?$|\/+(?:etc|usr|var|bin|sbin|home|lib|lib64|boot|root)(?:\/+\*?)?$|~(?:\/+\*?)?$|\$\{?HOME\}?(?:\/+\*?)?$)/i;
const WIN_CRITICAL_RE = /^(?:[A-Za-z]:[\\/]+\*?|[A-Za-z]:[\\/]+(?:Windows|Users)(?:[\\/]+\*?)?|%SystemRoot%(?:[\\/]+\*?)?|%USERPROFILE%(?:[\\/]+\*?)?|\$env:(?:SystemRoot|USERPROFILE)(?:[\\/]+\*?)?)$/i;
const INLINE_RUN_RE = /\b(?:node|nodejs)\s+[^\n]*?(?:-e|--eval|<<)|\bpython[0-9.]*\s+[^\n]*?(?:-c\b|<<)|\b(?:perl|ruby|bun)\s+[^\n]*?(?:-[eE]\b|\beval\b|<<)|\bphp\s+[^\n]*?(?:-r\b|<<)|\bdeno\s+[^\n]*?(?:\beval\b|<<)/i;
const INLINE_DEL_RE = /(?:rmSync|rmdirSync|promises\.rm|\brm\b|rimraf|shutil\.rmtree|os\.(?:remove|rmdir|unlink)|rmtree|remove_tree|FileUtils\.rm_r?f?|Deno\.remove|\bunlink\b)/i;
const INLINE_TGT_RE = /(?:[rR]?['"](?:[A-Za-z]:(?:\\\\|\\|\/)+(?:\*|Windows|Users)?|\/+(?:\*|etc|usr|var|bin|sbin|home)?|~(?!\w))['"]|process\.env\.(?:HOME|USERPROFILE|SystemRoot)|os\.environ|\bENV\[['"](?:HOME|USERPROFILE)|\$ENV\{HOME\}|expanduser\s*\(\s*['"]~|['"](?:\/|[A-Za-z]:[\\/]{0,2})['"]\s*\+|(?:path\.(?:join|resolve)|Path)\s*\(\s*['"](?:\/|[A-Za-z]:[\\/]{1,2})['"])/i;
const DOWNLOAD_EXEC_PATTERNS = [
  { re: /\b(?:irm|iwr|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]*?\|\s*(?:iex|Invoke-Expression)\b/i, reason: 'dangerous download-and-execute pipeline (irm|iex)' },
  { re: /\b(?:curl|wget|fetch)\b[^\n|]*?\|\s*(?:(?:\/[\w.-]+)*\/)?(?:ba?sh|sh|zsh|dash|ksh|python[0-9.]*|node|perl|ruby|php)\b/i, reason: 'dangerous download-and-execute pipeline (curl|sh)' },
  { re: /\b(?:iex|Invoke-Expression)\b[^\n]*?\b(?:DownloadString|DownloadFile|irm|iwr|Invoke-WebRequest|Invoke-RestMethod)\b/i, reason: 'dangerous Invoke-Expression download pattern' },
  { re: /\b(?:curl|wget)\b[^\n]*(?:-o|-O|--output)\b[^\n]*(?:&&|;|\n)[^\n]*(?:(?:\/[\w.-]+)*\/)?(?:ba?sh|sh|zsh|python[0-9.]*|node|perl|ruby|chmod\s+\+x|\.\/)/i, reason: 'two-step download-and-execute pattern' },
  { re: /\b(?:Invoke-WebRequest|iwr|Start-BitsTransfer)\b[^\n]*(?:-OutFile|-Destination)\b[^\n]*(?:&&|;|\n)[^\n]*(?:&|powershell|pwsh|cmd|iex|Invoke-Expression|Start-Process|\.\s)/i, reason: 'two-step Windows download-and-execute pattern' },
  { re: /\bcertutil(?:\.exe)?\b[^\n]*-urlcache\b/i, reason: 'certutil download-cache abuse' },
  { re: /\bStart-BitsTransfer\b[^\n]*(?:\||\b(?:iex|Invoke-Expression|Start-Process|powershell|pwsh)\b)/i, reason: 'Start-BitsTransfer execution pattern' }
];
const PREFIX_ARG_FLAGS = { sudo: new Set(['-u', '-g', '-p', '-c', '-h']), doas: new Set(['-u']), xargs: new Set(['-i', '-n', '-p', '-l', '-d']), nice: new Set(['-n']) };

function skipFlaggedArgs(tokens, start, flagsWithArg) {
  let i = start;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    const fl = tokens[i].toLowerCase();
    i++;
    if (flagsWithArg.has(fl) && i < tokens.length) i++;
  }
  return i;
}

function unwrapLaunchTokens(tokens) {
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i].toLowerCase();
    if (t === 'command' || t === 'nohup') { i++; continue; }
    if (t === 'env') {
      i++;
      while (i < tokens.length && (/^-[iu0vS]/.test(tokens[i]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]))) i++;
      continue;
    }
    if (PREFIX_ARG_FLAGS[t]) { i = skipFlaggedArgs(tokens, i + 1, PREFIX_ARG_FLAGS[t]); continue; }
    break;
  }
  return tokens.slice(i);
}

function checkUnixRm(tokens) {
  const rest = unwrapLaunchTokens(tokens), bin = (rest[0] || '').replace(/\\/g, '/').toLowerCase();
  if (bin !== 'rm' && !bin.endsWith('/rm')) return null;
  let hasRec = false, hasCritical = false;
  for (const arg of rest.slice(1)) {
    if (arg === '--recursive' || (arg.startsWith('-') && !arg.startsWith('--') && /r/i.test(arg))) hasRec = true;
    if (UNIX_CRITICAL_RE.test(arg) || WIN_CRITICAL_RE.test(arg)) hasCritical = true;
  }
  return (hasRec && hasCritical) ? { allowed: false, rule: 'unix-root-delete', reason: 'recursive deletion of filesystem root or critical directory' } : null;
}

function checkWinDelete(tokens) {
  const rest = unwrapLaunchTokens(tokens), cmd = (rest[0] || '').replace(/\\/g, '/').toLowerCase();
  const isWinDel = ['remove-item', 'ri', 'microsoft.powershell.management/remove-item', 'del', 'erase', 'rd', 'rmdir'].includes(cmd);
  if (!isWinDel) return null;
  const args = rest.slice(1);
  if (!args.some((t) => WIN_CRITICAL_RE.test(t) || UNIX_CRITICAL_RE.test(t))) return null;
  const hasRec = args.some((t) => /^-(?:r|rec|recurse)(?::\$?true)?$/i.test(t) || /^\/s(?:\/|$)/i.test(t) || /^\/q\/s$/i.test(t));
  return hasRec ? { allowed: false, rule: 'windows-root-delete', reason: 'recursive deletion of a Windows drive root or critical directory' } : null;
}

function checkInlineScriptDelete(seg) {
  if (!INLINE_RUN_RE.test(seg) || !INLINE_DEL_RE.test(seg)) return null;
  return INLINE_TGT_RE.test(seg) ? { allowed: false, rule: 'inline-script-root-delete', reason: 'inline script deletion of filesystem root or critical path' } : null;
}

function checkDownloadExec(cmd) {
  for (const { re, reason } of DOWNLOAD_EXEC_PATTERNS) {
    if (re.test(cmd)) return { allowed: false, rule: 'download-exec', reason };
  }
  return null;
}

export function checkSensitivePathAccess(target) {
  if (target && SENSITIVE_TARGETS_RE.test(String(target))) {
    return { allowed: false, rule: 'sensitive-credentials-access', reason: 'access to sensitive credentials or configuration is blocked' };
  }
  return null;
}

function checkSpecialRules(seg) {
  if (/^(?:sudo\s+)?(?:\/(?:usr\/)?sbin\/)?mkfs(?:\.[A-Za-z0-9_-]+)?\b/i.test(seg)) return { allowed: false, rule: 'filesystem-format', reason: 'filesystem formatting command' };
  if (/\bdd\b[^\n]*\bof=\/dev\/(?:sd|nvme|vd|xvd|hd|loop|disk)[A-Za-z0-9_-]*/i.test(seg)) return { allowed: false, rule: 'raw-disk-overwrite', reason: 'raw disk overwrite' };
  if (/^format(?:\.com)?\s+['"]?[A-Za-z]:/i.test(seg)) return { allowed: false, rule: 'windows-drive-format', reason: 'Windows drive format' };
  return null;
}

export function evaluateCommand(command) {
  const norm = String(command || '').trim();
  for (const seg of unwrapShellWrappers(norm)) {
    const hit = checkDownloadExec(seg) || checkSensitivePathAccess(seg) || checkInlineScriptDelete(seg) || checkSpecialRules(seg);
    if (hit) return hit;
    const tokens = tokenizeSegment(seg);
    const tokHit = checkUnixRm(tokens) || checkWinDelete(tokens);
    if (tokHit) return tokHit;
  }
  return { allowed: true, rule: null, reason: 'no destructive command pattern matched' };
}
