import { resolveWorkspaceRoot, tryParseJson } from './fs-atomic.mjs';
import { getToolArgs, isSpecArtifactPath } from './gate-lifecycle.mjs';
import { cleanPath, isMemoryPath } from './memory-bootstrap.mjs';
import { buildTasteL0Brief, recordTasteSignal } from './taste-ledger.mjs';

const TASTE_UI_RE = /(?:дизайн|интерфейс|стил|цвет|типографик|шрифт|сетк|макет|лендинг|текст|копирайт|редактур|стать|креатив|\bui\b|\bux\b|design|layout|color|typography|copywrit|editorial|creative|branding)/iu;
const FACT_RESEARCH_RE = /(?:проверь|факт|правда\s+ли|изучи|литератур|исслед|науч|первоисточник|докаж|сравни|verify|fact|research|study|paper|literature|citation|proof|source)/iu;
const CODE_FEATURE_RE = /(?:сделай|создай|добавь|почини|реализуй|рефактор|фич|код|компонент|хук|скрипт|build|create|implement|fix|refactor|feature|component|hook|script)/iu;
const RL_CONTEXT_RE = /(?:rl-|оцените|taste|стил|эстетик|подач|score|вкус|ритм)/iu;
const POS_RL_RE = /(?:^|[^\d-])\+1(?!\d)|\breinforce\b|закрепить/iu;
const NEG_RL_RE = /(?:^|[^\d])-1(?!\d)|\bpenalize\b|отклонить/iu;
const PIVOT_RL_RE = /(?:^\s*0\s*$|[\[(]\s*0\s*[\])]|(?:^|\s)0(?=\s*[—:-])|\bpivot\b|скорректировать)/iu;
const UI_EDITORIAL_EXT_RE = /\.(?:tsx|jsx|css|scss|html|vue|svelte|md)$/i;

export function classifyUserIntent(userInput = '') {
  const text = typeof userInput === 'string' ? userInput : '';
  return {
    taste_ui: TASTE_UI_RE.test(text),
    fact_research: FACT_RESEARCH_RE.test(text),
    code_feature: CODE_FEATURE_RE.test(text)
  };
}

export function buildIntentDirective(intent = {}, payload = {}) {
  const tags = [];
  if (intent.taste_ui) tags.push('taste-rl-loop (read 098_taste_canon.md; close with 2-4 option RL ask_question)');
  if (intent.fact_research) tags.push('academic-fact-verify (verify >=2 primary sources; tag [VERIFIED|HYPOTHESIS|CONTESTED|REFUTED])');
  if (intent.code_feature) tags.push('Dual-Loop Gates (Gate 0 ask_question -> SPEC -> subagent verify)');
  if (tags.length === 0) return '';
  const header = `Active Protocols: ${tags.join(' | ')}.`;
  if (!intent.taste_ui) return header;
  const brief = buildTasteL0Brief({ workspace: resolveWorkspaceRoot(payload), maxLines: 5 });
  if (!brief) return header;
  const briefLines = brief.split(/\r?\n/).filter(Boolean).slice(0, 4);
  return [header, ...briefLines].join('\n');
}

function extractResultText(raw) {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      const parsed = tryParseJson(trimmed, null);
      if (parsed && typeof parsed === 'object') return extractResultText(parsed);
    }
    return raw;
  }
  if (!raw || typeof raw !== 'object') return '';
  if (Array.isArray(raw)) return raw.map(extractResultText).filter(Boolean).join(' ');
  return Object.entries(raw)
    .filter(([k]) => !/^(?:id|index|status|ok)$/i.test(k))
    .map(([, v]) => extractResultText(v))
    .filter(Boolean)
    .join(' ');
}

export function captureRlFromAskQuestion(payload = {}, convId = 'default') {
  const rawResult = payload?.result ?? payload?.toolResult;
  const resText = extractResultText(rawResult).trim();
  if (!resText) return { recorded: false };
  const argsText = JSON.stringify(getToolArgs(payload) || {});
  if (!RL_CONTEXT_RE.test(resText) && !RL_CONTEXT_RE.test(argsText)) return { recorded: false };
  let polarity = null;
  if (POS_RL_RE.test(resText)) polarity = 1;
  else if (NEG_RL_RE.test(resText)) polarity = -1;
  else if (PIVOT_RL_RE.test(resText)) polarity = 0;
  if (polarity === null) return { recorded: false };
  const pattern = resText.replace(/\s+/g, ' ').trim().slice(0, 120) || `ask_question RL (${convId})`;
  try {
    recordTasteSignal({
      domain: 'literary_craft',
      pattern,
      polarity,
      source: 'ask_question-auto',
      workspace: resolveWorkspaceRoot(payload)
    });
    return { recorded: true, polarity };
  } catch (err) {
    console.error(`Intent router RL capture warning: ${err.message}`);
    return { recorded: false };
  }
}

export function isUiOrEditorialFile(target) {
  const cleaned = cleanPath(target);
  if (!cleaned || isMemoryPath(cleaned) || isSpecArtifactPath(cleaned)) return false;
  return UI_EDITORIAL_EXT_RE.test(cleaned);
}

export function shouldEnforceRlStop({ telem = {}, transcript = {}, isSub = false } = {}) {
  return Boolean(
    !isSub &&
    transcript?.available &&
    transcript?.hasWork &&
    telem?.intentTasteUi &&
    telem?.uiTouched &&
    !telem?.rlPollCompleted &&
    (telem?.stopRlRetries || 0) < 1
  );
}
