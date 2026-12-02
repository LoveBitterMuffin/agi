---
chapter_id: CH-019
version: 1.0.0
status: active
updated: 2026-12-01
---
# 019: Domain Design Systems & Enterprise UI Disciplines

## 1. Layer 1 & Layer 2: 3-Tier W3C DTCG Tokens & 8-State Lifecycle
- **Enforce Acyclic 3-Tier W3C DTCG Tokens (`$type` / `$value`):** Separate `Global/Primitive -> Semantic/Alias -> Component` tokens validated via `ajv-cli` in CI. Mutate **only** the Semantic layer on theme switches (light, dark, high-contrast); apply `4px`/`8px` spatial rhythm, `rem` modular scales, native flow layout, 1:1 Figma-to-code props, and `Slots`/Compound composition over boolean prop bloat. Cross-link [CH-010](010_domain_design_colorimetry.md) for `OKLCH` ramps, internal `APCA Lc` checks, and `45–75ch` measure.
- **Mandate 8-State Completeness & Boundary Stress Tests:** Implement `default`, `hover` (`@media (hover: hover)`), `active`, `focus-visible` (non-removable `2px` offset + `2px` ring), `disabled` (`40%` opacity, `aria-disabled="true"`, `tabindex="-1"`), `loading/skeleton` (`aria-busy="true"`), `empty`, and `error` (`aria-invalid="true"`, `aria-describedby`). Model complex multi-state controls and **forms persistence** across steps/reloads via **Harel Statecharts** (`OR`/`AND` orthogonal regions, `H`/`H*` history) rather than boolean flag explosions—see [CH-012](012_domain_ui_formalisms_types_reactivity.md). Stress-test for `break-words` vs `truncate`+`title`, `+35%` German expansion, RTL CSS logical properties, and numeric bounds (`0`, `1`, `999+`).
- **Bound DS-Slop Ratio:** Reject components where $\text{Slop} \propto \text{Visual Shine} / (\text{State Depth} \times \text{Token Semantics} \times \text{a11y} \times \text{Engineering Viability})$ spikes due to shallow states or missing semantics.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 8-42.

## 2. Layer 3 & Layer 4: WCAG 2.2 AA, Focus Recovery, Telemetry & Copy
- **WCAG 2.2 AA, Focus Trap & DOM-Removal Focus Recovery:** Maintain `>= 4.5:1` text contrast and `>= 3:1` control borders / large text (`>= 24px` regular or `>= 18.66px` bold); enforce `>= 24×24 CSS px` (`2.5.8` AA) and aim for `44×44 CSS px` (`2.5.5` AAA) touch hitboxes. Pair native semantic HTML (`First Rule of ARIA`) with overlay **Focus Trap**, `Escape` trigger-focus return, and **DOM-removal focus recovery** (moving focus safely to an adjacent item or section heading when the active element is deleted). Ground pointing targets, choice sets, and `2.4.11` non-occlusion in [CH-014](014_domain_ux_cognitive_a11y.md).
- **Status Integrity & Microcopy Contracts:** Ban fake pulsing telemetry (`System: Ready`, `AI Active`) without live WebSocket/healthchecks (`2.2.2`), decorative non-interactive `Pro`/`AI` badges, raw hex/version stamps, and `Упс`/stack-trace errors. Enforce `[Infinitive Verb] + [Object]` CTAs (named destructive targets, consistent `Отмена`), 3-step errors (`Fact -> Cause -> Recovery`), 3-part empty states, RU Sentence case (`« »`, `—`, zero `Ваш`/`Вы`), and hardened Vale `regexp2` / JS RegExp (`no (?i)`, no stateful `/g` `.test()`) pre-commit linting. Cross-link [CH-017](017_domain_editorial_ux_writing.md) for NN/g scanning and Yifrah formulas.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 13-20; see memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 44-60.

## 3. Layer 5 & Layer 6: Motion, CLS=0 Media & Enterprise Data Grids
- **Compositor Motion, SVG Hygiene & `CLS = 0` Media:** Honor `@media (prefers-reduced-motion: reduce)` (`0ms` / instant opacity) using `motion.duration` and `motion.easing` tokens; normalize SVGs to `16`/`20`/`24` `viewBox` with `currentColor` + `svgo`; serve `AVIF`/`WebP` (`<= 150 KB` banners, `<= 30 KB` illustrations) with explicit `width`/`height` or `aspect-ratio` (`CLS = 0`).
- **Virtualize Enterprise Grids (`>50` Rows) & Protect INP/LoAF:** Require DOM virtualization above 50 rows, collapse secondary columns into row accordions on narrow viewports, lock `sticky` headers/ID columns, and pair faceted filters with explicit batch-count bars (`Выбрано: 14`). Cross-link [CH-011](011_domain_browser_rendering_inp.md) for RenderingNG compositor-only `transform`/`opacity`, FSL prevention, and `<= 200 ms` **INP / LoAF (`> 50 ms`)** budgets.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 62-71.

## 4. Layer 7, Layer 8 & Layer 9: Privacy, Analytics, CI/CD & Governance
- **Analytics & Anti-Dark-Pattern Privacy:** Bind tracking strictly via `data-testid`/`data-analytics-id` (`UIAnalyticsEvent` schema + Feature Flag Provider), never CSS classes. Enforce equal-prominence `Accept All` / `Reject All` consent controls, `checked: false` marketing defaults, typed entity-name confirmation for irreversible deletions, and public-session secret masking.
- **CI Gates & 3-Stage Governance:** Gate merges on Husky copy lint, `ajv-cli` DTCG validation, `jest-axe` / `@storybook/addon-a11y`, ESM tree-shaking, unmount cleanup, and 1:1 Figma/Code Component DoD. Promote core patterns only via **Rule of Three** (3 independent usages) + RFC, version with SemVer `2.0.0` (mandatory `MAJOR` codemods), and sunset deprecations over 3 cycles (`N` warn -> `N+1` EOL -> `N+2` remove).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-009_web_design_disciplines_clean.md lines 73-88.
