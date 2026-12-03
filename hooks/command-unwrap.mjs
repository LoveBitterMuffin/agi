const LAUNCH_PREFIX_RE = /^(?:env(?:\s+[A-Za-z_][A-Za-z0-9_]*=[^\s]*)*|command|nohup|nice(?:\s+(?:-n\s*\d+|-\d+))?|timeout(?:\s+(?:-\S+|\d+[smhd]?))?|sudo(?:\s+(?:-[ugpCHh]\s+\S+|-[A-Za-z]+))*|doas(?:\s+-u\s+\S+)*)\s+/i;
const SHELL_BIN_RE = /^(?:["']?[^"'\s]*[\\/])?(?:(powershell|pwsh)(?:\.exe)?|(cmd)(?:\.exe)?|(ba?sh|sh|zsh|dash|ksh))["']?\s+(.+)$/i;
const ENC_RE = /(?:^|[\s\\/])(?:powershell(?:\.exe)?|pwsh(?:\.exe)?)\b[^\n]*?\s[-/](?:encodedcommand|enc|ec|en|e)(?:[:=]|\s+)["']?([A-Za-z0-9+/=]{4,})["']?/gi;

export function stripOuterQuotes(s) {
  const t = String(s || '').trim();
  if (t.length >= 2 && ((t[0] === '"' && t[t.length - 1] === '"') || (t[0] === "'" && t[t.length - 1] === "'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function isClosingWinDriveQuote(str, i) {
  return i >= 2 && str[i - 1] === '\\' && str[i - 2] === ':';
}

export function splitCommandSegments(cmd) {
  const s = String(cmd || ''), out = [];
  let cur = '', inS = false, inD = false, inBt = false, paren = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], prev = i > 0 ? s[i - 1] : '';
    if (!inD && !inBt && ch === "'") { inS = !inS; cur += ch; continue; }
    if (!inS && !inBt && ch === '"') {
      const escaped = prev === '\\' && !isClosingWinDriveQuote(s, i) && s.indexOf('"', i + 1) !== -1;
      if (!escaped) inD = !inD;
      cur += ch; continue;
    }
    if (!inS && !inD && ch === '`') { inBt = !inBt; cur += ch; continue; }
    if (!inS && !inBt && ch === '$' && s[i + 1] === '(') { paren++; cur += '$('; i++; continue; }
    if (!inS && !inBt && paren > 0 && ch === ')') { paren--; cur += ch; continue; }
    if (!inS && !inD && !inBt && paren === 0 && (ch === ';' || ch === '&' || ch === '|' || ch === '\r' || ch === '\n')) {
      if ((ch === '&' || ch === '|') && s[i + 1] === ch) i++;
      if (cur.trim()) out.push(cur.trim());
      cur = ''; continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function tokenizeSegment(seg) {
  const s = String(seg || '').trim(), out = [];
  let cur = '', inS = false, inD = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], prev = i > 0 ? s[i - 1] : '';
    if (!inD && ch === "'") { inS = !inS; continue; }
    if (!inS && ch === '"') {
      if (prev === '\\' && !isClosingWinDriveQuote(s, i) && s.indexOf('"', i + 1) !== -1) cur = cur.slice(0, -1) + ch;
      else inD = !inD;
      continue;
    }
    if (!inS && !inD && /\s/.test(ch)) { if (cur) { out.push(cur); cur = ''; } continue; }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

export function extractEncodedSegments(seg) {
  const out = [];
  for (const m of String(seg || '').matchAll(ENC_RE)) {
    try {
      const dec = Buffer.from(m[1], 'base64').toString('utf16le').replace(/\0+$/g, '').trim();
      if (dec) out.push(dec);
    } catch {}
  }
  return out;
}

export function extractSubshells(seg) {
  const s = String(seg || ''), out = [];
  let inS = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "'") { inS = !inS; continue; }
    if (inS) continue;
    if (s[i] === '$' && s[i + 1] === '(') {
      let d = 1, j = i + 2;
      for (; j < s.length && d > 0; j++) { if (s[j] === '(') d++; else if (s[j] === ')') d--; }
      if (d === 0) { const inner = s.slice(i + 2, j - 1).trim(); if (inner) out.push(inner); }
    } else if (s[i] === '`') {
      const end = s.indexOf('`', i + 1);
      if (end > i + 1) { const inner = s.slice(i + 1, end).trim(); if (inner) out.push(inner); i = end; }
    }
  }
  return out;
}

export function extractWrappedSegments(seg) {
  let s = String(seg || '').trim();
  for (let i = 0; i < 4; i++) {
    const next = s.replace(LAUNCH_PREFIX_RE, '').trim();
    if (next === s) break;
    s = next;
  }
  const m = s.match(SHELL_BIN_RE);
  if (!m) return [];
  const [, ps, cmdBin, shBin, rest] = m;
  let flagRe = null;
  if (ps) flagRe = /(?:^|\s)[-/](?:command|c|file|f)\s+([\s\S]+)$/i;
  else if (cmdBin) flagRe = /(?:^|\s)\/[ck]\s+([\s\S]+)$/i;
  else if (shBin) flagRe = /(?:^|\s)(?:-[a-z]*c[a-z]*|--command)\s+([\s\S]+)$/i;
  const fm = flagRe ? ` ${rest}`.match(flagRe) : null;
  if (!fm?.[1]) return [];
  const inner = stripOuterQuotes(fm[1]);
  return inner && inner !== s ? [inner] : [];
}

export function unwrapShellWrappers(command, maxDepth = 4) {
  const seen = new Set(), all = [];
  const queue = [{ text: String(command || '').trim(), depth: 0 }];
  while (queue.length > 0) {
    const { text, depth } = queue.shift();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    all.push(text);
    if (depth >= maxDepth) continue;
    for (const seg of splitCommandSegments(text)) {
      if (!seen.has(seg)) { seen.add(seg); all.push(seg); }
      const children = [...extractWrappedSegments(seg), ...extractEncodedSegments(seg), ...extractSubshells(seg)];
      for (const child of children) if (child && !seen.has(child)) queue.push({ text: child, depth: depth + 1 });
    }
  }
  return all;
}
