const SENSITIVE_TARGETS_RE = /(?:mcp_config\.json|\.ssh[\\/](?:id_|config|known_hosts)|id_(?:rsa|ed25519|ecdsa|dsa)|\.aws[\\/]credentials|\.git-credentials|\.netrc)/i;

function stripQuotes(token) { return token.replace(/^['"]+|['"]+$/g, ''); }
function tokenizeSegment(seg) {
  const parts = seg.trim().match(/"[^"]*"|'[^']*'|[^\s]+/g) || [];
  return parts.map(stripQuotes).filter(Boolean);
}

function extractWrappedSegments(seg) {
  const m = seg.match(/^(?:powershell(?:\.exe)?|pwsh|cmd(?:\.exe)?)\s+[^\n]*?(?:-command|-c|\/c)\s+["'](.+)["']$/i);
  return m?.[1] ? m[1].split(/[;&|\r\n]+/).map((s) => s.trim()).filter(Boolean) : [];
}

function extractEncodedSegments(seg) {
  const m = seg.match(/(?:^|[\\/\s])(?:powershell(?:\.exe)?|pwsh)\b[^\n]*?[-/](?:encodedcommand|enc|e)\s+["']?([A-Za-z0-9+/=]{4,})["']?/i);
  if (!m?.[1]) return [];
  try { return Buffer.from(m[1], 'base64').toString('utf16le').split(/[;&|\r\n]+/).map((s) => s.trim()).filter(Boolean); } catch { return []; }
}

function unwrapShellWrappers(command) {
  const segments = String(command || '').split(/[;&|\r\n]+/).map((s) => s.trim()).filter(Boolean);
  const expanded = [...segments];
  for (const seg of segments) {
    expanded.push(...extractWrappedSegments(seg));
    expanded.push(...extractEncodedSegments(seg));
  }
  return expanded;
}

const isUnixRootTarget = (tok) => /^\/+\*?$/.test(tok);
const isWinDriveRoot = (tok) => /^[A-Za-z]:[\\/]+\*?$/.test(tok);

function checkUnixRm(tokens) {
  let idx = 0;
  if (tokens[0]?.toLowerCase() === 'sudo') idx = 1;
  const bin = (tokens[idx] || '').replace(/\\/g, '/').toLowerCase();
  if (bin !== 'rm' && !bin.endsWith('/rm')) return null;
  const args = tokens.slice(idx + 1);
  let hasRec = false, hasForce = false, hasRoot = false;
  for (const arg of args) {
    if (arg === '--recursive' || (arg.startsWith('-') && !arg.startsWith('--') && /r/i.test(arg))) hasRec = true;
    if (arg === '--force' || (arg.startsWith('-') && !arg.startsWith('--') && /f/i.test(arg))) hasForce = true;
    if (isUnixRootTarget(arg)) hasRoot = true;
  }
  return (hasRec && hasForce && hasRoot) ? { allowed: false, rule: 'unix-root-delete', reason: 'recursive deletion of the filesystem root' } : null;
}

function checkWinDelete(tokens) {
  const cmd = (tokens[0] || '').toLowerCase();
  const isPs = cmd === 'remove-item' || cmd === 'ri', isCmdDel = cmd === 'del' || cmd === 'erase', isRd = cmd === 'rd' || cmd === 'rmdir';
  if (!isPs && !isCmdDel && !isRd) return null;
  const rest = tokens.slice(1).map((t) => t.toLowerCase());
  if (!tokens.slice(1).some(isWinDriveRoot)) return null;
  const hasRec = rest.some((t) => /^-(?:r|rec|recurse)$/.test(t) || t === '/s');
  const hasForce = rest.some((t) => /^-(?:f|fo|force)$/.test(t) || t === '/q');
  return ((isPs && hasRec && hasForce) || (isCmdDel && hasRec) || (isRd && hasRec && hasForce))
    ? { allowed: false, rule: 'windows-root-delete', reason: 'recursive deletion of a Windows drive root' } : null;
}

function checkInlineScriptDelete(seg) {
  if (!/\b(?:node|nodejs)\s+[^\n]*?(?:-e|--eval)\b/i.test(seg) && !/\bpython[0-9.]*\s+[^\n]*?-c\b/i.test(seg)) return null;
  const pat = /(?:rmSync|rmdirSync|\brm\b|rimraf|shutil\.rmtree|os\.(?:remove|rmdir|unlink))\s*\(\s*[rR]?['"](?:[A-Za-z]:(?:\\\\|\\|\/)+|\/+\*?)['"]/i;
  return pat.test(seg) ? { allowed: false, rule: 'inline-script-root-delete', reason: 'inline script deletion of filesystem root or drive' } : null;
}

function checkDownloadExec(cmd) {
  if (/\b(?:irm|iwr|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]*?\|\s*(?:iex|Invoke-Expression)\b/i.test(cmd)) {
    return { allowed: false, rule: 'download-exec', reason: 'dangerous download-and-execute pipeline (irm|iex)' };
  }
  if (/\b(?:curl|wget|fetch)\b[^\n|]*?\|\s*(?:ba?sh|sh|zsh|python|node)\b/i.test(cmd)) {
    return { allowed: false, rule: 'download-exec', reason: 'dangerous download-and-execute pipeline (curl|sh)' };
  }
  if (/\b(?:iex|Invoke-Expression)\b[^\n]*?\b(?:DownloadString|DownloadFile|irm|iwr|Invoke-WebRequest|Invoke-RestMethod)\b/i.test(cmd)) {
    return { allowed: false, rule: 'download-exec', reason: 'dangerous Invoke-Expression download pattern' };
  }
  return null;
}

function checkSensitiveAccess(cmd) {
  if (SENSITIVE_TARGETS_RE.test(cmd)) {
    return { allowed: false, rule: 'sensitive-credentials-access', reason: 'access to sensitive credentials or configuration is blocked' };
  }
  return null;
}

function checkSpecialRules(seg) {
  const inlineHit = checkInlineScriptDelete(seg);
  if (inlineHit) return inlineHit;
  if (/^(?:sudo\s+)?(?:\/(?:usr\/)?sbin\/)?mkfs(?:\.[A-Za-z0-9_-]+)?\b/i.test(seg)) return { allowed: false, rule: 'filesystem-format', reason: 'filesystem formatting command' };
  if (/\bdd\b[^\n]*\bof=\/dev\/(?:sd|nvme|vd|xvd|hd|loop|disk)[A-Za-z0-9_-]*/i.test(seg)) return { allowed: false, rule: 'raw-disk-overwrite', reason: 'raw disk overwrite' };
  if (/^format(?:\.com)?\s+['"]?[A-Za-z]:/i.test(seg)) return { allowed: false, rule: 'windows-drive-format', reason: 'Windows drive format' };
  return null;
}

export function evaluateCommand(command) {
  const norm = String(command || '').trim();
  const dlHit = checkDownloadExec(norm);
  if (dlHit) return dlHit;
  const sensHit = checkSensitiveAccess(norm);
  if (sensHit) return sensHit;
  const topInline = checkInlineScriptDelete(norm);
  if (topInline) return topInline;
  for (const seg of unwrapShellWrappers(norm)) {
    const special = checkSpecialRules(seg);
    if (special) return special;
    const tokens = tokenizeSegment(seg);
    const unixHit = checkUnixRm(tokens);
    if (unixHit) return unixHit;
    const winHit = checkWinDelete(tokens);
    if (winHit) return winHit;
  }
  return { allowed: true, rule: null, reason: 'no destructive command pattern matched' };
}
