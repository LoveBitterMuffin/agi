import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

export function auditDomInBrowser() {
  const docEl = document.documentElement;
  const horizontalOverflow = docEl.scrollWidth > window.innerWidth;
  const clippedText = [];
  const smallTargets = [];
  const unlabelledControls = [];
  const unmeasuredImages = [];

  for (const el of document.querySelectorAll('p, span, a, button, h1, h2, h3, h4, label, li, td, th')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis' && !el.getAttribute('title')) {
      clippedText.push({ tag: el.tagName.toLowerCase(), text: (el.innerText || '').trim().slice(0, 60) });
    }
  }

  for (const el of document.querySelectorAll('a, button, input, select, textarea, [role="button"], [tabindex]')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.getAttribute('type') === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (rect.width < 24 || rect.height < 24) {
      smallTargets.push({ tag: el.tagName.toLowerCase(), severity: 'error', width: Math.round(rect.width), height: Math.round(rect.height) });
    } else if (rect.width < 44 || rect.height < 44) {
      smallTargets.push({ tag: el.tagName.toLowerCase(), severity: 'warning', width: Math.round(rect.width), height: Math.round(rect.height) });
    }

    const isBtn = el.tagName === 'BUTTON' || el.getAttribute('role') === 'button';
    const isField = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA';
    const hasAria = Boolean(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title'));
    if (isBtn && !(el.innerText || '').trim() && !hasAria) {
      unlabelledControls.push({ tag: el.tagName.toLowerCase(), id: el.id || null });
    } else if (isField) {
      const hasLabel = Boolean(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || Boolean(el.closest('label')) || Boolean(el.getAttribute('placeholder'));
      if (!hasLabel && !hasAria) unlabelledControls.push({ tag: el.tagName.toLowerCase(), id: el.id || null });
    }
  }

  for (const img of document.querySelectorAll('img')) {
    const cs = getComputedStyle(img);
    const hasAttrs = img.hasAttribute('width') && img.hasAttribute('height');
    const hasAspect = cs.aspectRatio && cs.aspectRatio !== 'auto';
    if (!img.complete || img.naturalWidth === 0 || (!hasAttrs && !hasAspect)) {
      unmeasuredImages.push({ src: img.getAttribute('src') || '', naturalWidth: img.naturalWidth, hasAttrs });
    }
  }

  const reducedMotionPreferred = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const animatedCount = Array.from(document.querySelectorAll('*')).filter((el) => {
    const cs = getComputedStyle(el);
    return (cs.animationName && cs.animationName !== 'none') || (cs.transitionDuration && cs.transitionDuration !== '0s');
  }).length;

  return {
    ok: !horizontalOverflow && clippedText.length === 0 && smallTargets.filter((t) => t.severity === 'error').length === 0 && unlabelledControls.length === 0,
    horizontalOverflow,
    clippedText,
    smallTargets,
    unlabelledControls,
    unmeasuredImages,
    reducedMotion: { preferred: reducedMotionPreferred, animatedCount }
  };
}

export function getDomAuditScriptSource() {
  return `(${auditDomInBrowser.toString()})()`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.includes('--print')) {
    process.stdout.write(getDomAuditScriptSource());
  }
  process.exitCode = 0;
}
