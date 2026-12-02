# RAW-2026-009: 9-Layer Web Design & Design System Disciplines (Clean & Fact-Checked)

- **Date:** 2026-12-01
- **Type:** Verified Design System & Web Design Disciplines Reference (Compiled & Errata-Corrected)
- **Primary Source:** `C:\mcourses\Аспекты и дисциплины веб-дизайна.txt` (862 lines)
- **Normative Standards Cross-Checked:** W3C Design Tokens Community Group (DTCG) Format, W3C WCAG 2.2 (`1.4.3`, `1.4.11`, `2.2.2`, `2.5.5`, `2.5.8`), WAI-ARIA 1.2, Vale `regexp2` & ECMAScript `RegExp` specs.

## 1. Source Errata & Corrections Log

1. **W3C DTCG Token Keys (Source lines 375–424, 626–672):** Source JSON omitted `$` prefixes (`"type"` without `"$type"`, and omitted `"$value"`). W3C DTCG requires `"$type"` and `"$value"` (e.g. `{"$type": "color", "$value": "#2563EB"}` or alias `{"$value": "{color.primitive.blue.500}"}`).
2. **DS-Slop Heuristic Formula (Source line 108):** Flattened text broke the numerator/denominator layout. Corrected formula:
   $$\text{Slop} \propto \frac{\text{Visual Shine}}{\text{State Depth} \times \text{Token Semantics} \times \text{a11y} \times \text{Engineering Viability}}$$
3. **WCAG 2.2 Target Size & Contrast Thresholds (Source lines 54, 57, 486, 492, 687, 848):**
   - **Target Size:** WCAG 2.2 SC `2.5.8` (Level AA) minimum is **`24×24 CSS px`** (with spacing exception); **`44×44 CSS px`** is SC `2.5.5` (Level AAA).
   - **Large Text Contrast (`1.4.3` AA, 3:1):** Defined as **`>= 18pt (24px)` regular** OR **`>= 14pt (~18.66px)` bold** (not `18px bold` as stated in source line 486).
4. **Copy Linter & Vale RegEx Bugs (Source lines 271, 321–326, 547–552):**
   - Vale uses Go `regexp2`, so lookarounds (`(?<=...)`, `(?<!...)`, `(?=...)`) are valid in `.yml` rules.
   - JS `RegExp` does NOT support PCRE inline flags like `(?i)` (source line 271) — use the `/.../i` flag instead.
   - Calling `.test()` on `/g` regexes inside loops mutates `lastIndex`, causing alternating false negatives; omit `/g` for `.test()` or reset `lastIndex = 0`.
   - Source lines 323 and 549 omitted `$` in template interpolation (`${index + 1}`).

## 2. Layer 1 & Layer 2: 3-Tier W3C DTCG Tokens & 8-State Component Lifecycle

1. **3-Tier Token Hierarchy (Acyclic):**
   - **Tier 1 — Global / Primitive:** Raw immutable values (`color.primitive.blue.500`, `spacing.4`, `motion.duration.base`).
   - **Tier 2 — Semantic / Alias:** UI intent references (`color.semantic.action.primary.default` -> `{color.primitive.blue.500}`). **Sole layer mutated during theme switching** (light, dark, high-contrast); primitives and component tokens stay static.
   - **Tier 3 — Component-Specific:** Element bindings (`component.button.primary.bg` -> `{color.semantic.action.primary.default}`).
   - All token nodes use W3C DTCG `"$type"` and `"$value"`, validated via JSON Schema (`ajv-cli`) in CI.
   - **Spatial & Typographic Disciplines:** `4px`/`8px` spatial grid (`spacing.1`..`spacing.8`), zero ad-hoc fractional offsets; modular `rem` type scale + unitless relative `lineHeight`; native document flow (Auto Layout / Flexbox / Grid) over arbitrary absolute positioning; 1:1 Figma-to-code prop/variant parity; Composition (`Slots` / Compound Components) over boolean prop bloat.
2. **8-State Interactive Matrix:** Every interactive component must specify and implement:
   - `default` (base semantic token, `aria-disabled="false"`),
   - `hover` (brightness step via `@media (hover: hover)` only),
   - `active` (press feedback / inset or 2-step shift),
   - `focus-visible` (non-removable double outline: `2px` offset + `2px` solid focus ring, keyboard `Tab` triggered),
   - `disabled` (`40%` opacity / non-interactive, `pointer-events: none`, `aria-disabled="true"`, `tabindex="-1"`),
   - `loading` / `skeleton` (`aria-busy="true"`, debounced/locked re-submission; progress bar or skeleton for `> 2s` tasks),
   - `empty` (objective heading + 1-sentence value + primary CTA),
   - `error` (semantic border + inline recovery copy, `aria-invalid="true"`, `aria-describedby`, focus moved on submit error).
3. **Content, i18n/RTL & Boundary Stress Tests:**
   - Explicit overflow policy: `break-words` for multi-line cards/forms vs `truncate` (`ellipsis`) with native `title`/tooltip for fixed-height tabs/chips.
   - `+35%` text expansion resilience (German) and mirrored RTL support via CSS logical properties (`padding-inline-start`, `margin-inline-end`).
   - Numeric boundary formatting (`0`, `1`, `999+` / `1K+`, negatives, floating currencies).

## 3. Layer 3 & Layer 4: WCAG 2.2 Accessibility, Status Integrity & Microcopy

1. **WCAG 2.2 Level AA & WAI-ARIA Invariants:**
   - **Contrast (`1.4.3` / `1.4.11`):** `>= 4.5:1` for normal text/icons; `>= 3:1` for large text (`>= 24px` regular or `>= 18.66px` bold) and interactive input/control borders.
   - **Target Size:** Minimum `24×24 CSS px` (`2.5.8` AA); aim for `44×44 CSS px` (`2.5.5` AAA) on touch targets using padding or `::after` hitboxes.
   - **Keyboard & Semantics:** Native semantic HTML (`<button>`, `<input>`, `<nav>`) + WAI-ARIA (`role`, `aria-labelledby`, `aria-describedby`, `aria-expanded`, `aria-invalid`); `Tab`/`Shift+Tab`, Arrows inside `listbox`/`tablist`, `Enter`/`Space` activation, `Escape` closing overlays and restoring trigger focus.
   - **Color Independence:** Statuses and errors must pair color with text or iconography.
2. **Status Integrity & Anti-Deco-Bloat:**
   - **Zero Fake Telemetry:** Ban decorative pulsing dots and hollow status strings (`System: Ready`, `AI Engine: Ready`, `AI Active`) unless backed by a live WebSocket/SSE stream or real healthcheck answering *"What does this mean for the user?"*.
   - **Animation with Intent (`2.2.2`):** No infinite `pulse`/`blink` animations outside critical active states (e.g., active audio recording or connection loss).
   - **Occam's Razor for Microcopy & Badges:** Ban random hex codes (`#0x884F2`), unlinked version stamps, crosshairs, `INITIALIZING...`, and non-interactive `Pro`/`AI Powered` badges; if removing a badge/text causes zero comprehension loss or user error, delete it.
3. **UX Copywriting & Automated Copy Linting:**
   - **CTAs:** `[Infinitive Verb] + [Object]` (`1–3` words, `<= 20–25` chars); destructive buttons name the entity (`Удалить проект`, never bare `Удалить` or `ОК`); dialog cancel is consistently `Отмена`.
   - **Modals:** Question title (`Удалить проект «Альфа»?`) -> irreversible consequences body without fluff -> matching verb button closing the title.
   - **Errors (3-Step):** Fact (human language, no raw stack traces or `Упс`) -> Cause (known constraint) -> Recovery action. Inline validation sits directly below fields.
   - **Empty States (3-Part):** Objective absence heading -> 1-sentence value/condition -> direct CTA (or `Сбросить фильтры` for empty search).
   - **RU Typography & Linting:** Sentence case (no Title Case), no trailing periods in titles/buttons/single-line labels, `« »` guillemets, `—` em-dash with spaces, no `Ваш`/`Вы`. Enforce via Husky `lint-staged`, JS RegExp checks (avoiding `(?i)` and stateful `/g` `.test()`), Vale `regexp2` `.yml` rules, and Figma Typograf plugin.

## 4. Layer 5 & Layer 6: Motion, Media Hygiene & Enterprise Data Grids

1. **Motion & Media Discipline:**
   - **Reduced Motion:** Support `@media (prefers-reduced-motion: reduce)` on all animated components (zero out durations `0ms` or switch to instant opacity transitions). Use explicit `motion.duration` and `motion.easing` (`cubicBezier`) tokens.
   - **SVG Iconography:** Normalize to `16×16`, `20×20`, or `24×24` `viewBox`; tie `stroke-width` to size grid; inherit color exclusively via `currentColor` (zero hardcoded hex); strip editor bloat with `svgo` in CI.
   - **Raster & CLS Protection:** Use `AVIF`/`WebP` (`<= 150 KB` banners, `<= 30 KB` content illustrations); ban meaningless decorative 3D/AI visuals; require explicit `width`/`height` or CSS `aspect-ratio` on every image for `CLS = 0`.
2. **Enterprise Data Grids & Complex Data:**
   - **DOM Virtualization:** Mandatory for tables and lists exceeding **`50` rows**, rendering only the active viewport window.
   - **Responsive Column Priority & Sticky Anchors:** Collapse secondary columns into expandable row accordions on narrow viewports instead of breaking layout with full-page horizontal scroll; lock `sticky` table headers and primary identifier columns.
   - **Faceted Filtering & Batch Actions:** Distinguish *"Select all on page"* vs *"Select all N records"*; display a floating action bar stating explicit selection count (`Выбрано: 14`) with clear batch actions (`Экспортировать`, `Архивировать`, `Снять выделение`).

## 5. Layer 7, Layer 8 & Layer 9: Privacy, Analytics, CI/CD & Governance

1. **Analytics & Experimentation Contracts:**
   - Require explicit `data-testid` or `data-analytics-id` props on interactive components; forbid binding tracking to visual CSS classes.
   - Emit structured `UIAnalyticsEvent` payloads (`action`, `component`, `context`, `elementId`, `timestamp`) and isolate A/B variations behind a `Feature Flag Provider` wrapper.
2. **Trust, Privacy & Anti-Dark-Pattern Compliance:**
   - **Symmetric Consent Banners:** `Reject All` must match `Accept All` in visual weight, size, and 1-click accessibility; marketing/newsletter checkboxes default to `checked: false`.
   - **Destructive Action Safeguards:** Irreversible deletions or fund transfers require manual typed entity-name confirmation (e.g., typing `workspace-alpha`).
   - **Sensitive Data Masking:** Password, token, and card inputs provide visibility toggles and suppress public-session browser autocomplete caching.
3. **Engineering CI/CD & Component DoD:**
   - **Runtime Ecology:** Ensure ESM tree-shaking, minimize unnecessary re-renders, and clean up listeners/timers on unmount.
   - **CI Quality Gates:** Husky pre-commit copy lint + `ajv-cli` DTCG schema check + `@storybook/addon-a11y` / `jest-axe` automated accessibility suites + Component DoD sign-off (Figma Auto Layout/tokens/8 states/stress test/1:1 props + Code ARIA/keyboard/contrast/target size/reduced motion/tests).
4. **Governance & Evolution:**
   - **Rule of Three:** A pattern stays feature-local (`/features/X/components/`) until proven across **3 independent product scenarios**.
   - **RFC Gate:** Core additions require an RFC covering problem context, 3-usage evidence, Props/Slots API, state/a11y spec, and migration risk.
   - **Unified SemVer (`2.0.0`) & 3-Stage Sunset:** `PATCH` (fixes without API change), `MINOR` (backwards-compatible additions), `MAJOR` (breaking changes paired with mandatory automated **codemods**). Deprecation spans 3 cycles: `N` (`@deprecated` + dev warning), `N+1` (EOL date + team notice), `N+2` Major (removal).
