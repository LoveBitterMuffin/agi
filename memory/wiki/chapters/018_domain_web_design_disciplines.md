---
chapter_id: CH-018
version: 1.0.0
status: active
updated: 2026-12-01
---
# 018: Domain Web Design & Design System Disciplines (9-Layer Canon)

## 1. Layer 1 & Layer 2: W3C DTCG 3-Tier Tokens & 8-State Component Lifecycle
- **Enforce W3C DTCG `$type` / `$value` & Acyclic 3-Tier Hierarchy:** Structure tokens strictly as `Global/Primitive -> Semantic/Alias -> Component`, validating JSON via `ajv-cli`. Mutate only the Semantic tier during theme switching; enforce a `4px`/`8px` spatial grid, `rem` modular type scales, native flow layout, 1:1 Figma-to-code props, and Slots/Compound composition.
- **Mandate the Full 8-State Matrix & Stress Tests:** Ship every interactive component with `default`, `hover` (`@media (hover: hover)`), `active`, `focus-visible` (2px offset + 2px ring), `disabled` (`aria-disabled="true"`, `tabindex="-1"`), `loading/skeleton` (`aria-busy="true"`), `empty`, and `error` (`aria-invalid="true"`, `aria-describedby`), stress-tested for `+35%` German expansion, RTL logical CSS properties, truncation vs wrapping, and numeric bounds (`999+`).
- **Evaluate DS-Slop Ratio:** Reject components where $\text{Slop} \propto \text{Visual Shine} / (\text{State Depth} \times \text{Token Semantics} \times \text{a11y} \times \text{Engineering Viability})$ spikes due to a weak denominator.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 10-42.

## 2. Layer 3 & Layer 4: WCAG 2.2 Norms, Status Integrity & Copy Linting
- **Meet Corrected WCAG 2.2 AA Invariants:** Maintain `>= 4.5:1` contrast for normal text and `>= 3:1` for UI borders and large text (`>= 18pt / 24px` regular or `>= 14pt / ~18.66px` bold); enforce `>= 24×24 CSS px` minimum target size (`2.5.8` AA, aiming for `44×44 CSS px` `2.5.5` AAA on touch), full keyboard nav (`Tab`, Arrows, `Enter`/`Space`, `Escape` focus return), and non-color error/status cues.
- **Enforce Status Integrity & Occam's Razor Copy:** Ban fake pulsing telemetry (`System: Ready`, `AI Active`) without live WebSocket/healthchecks (`2.2.2` Pause/Stop/Hide) and delete decorative badges whose removal causes zero comprehension loss. Use `[Infinitive] + [Object]` CTAs, 3-step errors (`Fact -> Cause -> Recovery`), 3-part empty states, and RU Sentence case (`« »`, `—`, zero `Ваш`/`Вы`).
- **Harden Automated Copy Linting:** Use Vale `regexp2` lookarounds in `.yml` rules, strip PCRE `(?i)` and stateful `/g` `.test()` loops from JS RegExp linters, and enforce via Husky `lint-staged`.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 13-20; see memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 44-60.

## 3. Layer 5 & Layer 6: Motion, Media Hygiene & Enterprise Data Grids
- **Enforce Reduced Motion, SVG Discipline & CLS=0 Media:** Honor `@media (prefers-reduced-motion: reduce)` (`0ms` or instant opacity); normalize SVGs to `16`/`20`/`24` `viewBox` with `currentColor` and `svgo`; serve `AVIF`/`WebP` (`<= 150 KB` banners, `<= 30 KB` illustrations) with explicit `width`/`height` or `aspect-ratio`; ban pointless AI 3D/glass deco-art.
- **Virtualize Enterprise Grids (`>50` Rows):** Require DOM virtualization above 50 rows, collapse secondary columns into row accordions on narrow screens, lock `sticky` headers and ID columns, and pair faceted filters with explicit-count batch action bars (`Выбрано: 14`).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 62-71.

## 4. Layer 7, Layer 8 & Layer 9: Privacy, Analytics, CI/CD & Governance
- **Standardize Telemetry & Anti-Dark-Pattern Privacy:** Require explicit `data-testid`/`data-analytics-id` (`UIAnalyticsEvent` contract + Feature Flag Provider); enforce equal-prominence `Accept All`/`Reject All` consent buttons (`checked: false` marketing defaults), typed entity-name confirmation for irreversible deletions, and public-session data masking.
- **Gate Releases via CI & 3-Stage Governance:** Enforce ESM tree-shaking, Storybook `axe-core` / `jest-axe` tests, and Component DoD; apply the **Rule of Three** + RFC before core promotion, SemVer `2.0.0` with mandatory `MAJOR` codemods, and a 3-cycle deprecation sunset (`N` warn -> `N+1` EOL -> `N+2` remove).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 73-88.
