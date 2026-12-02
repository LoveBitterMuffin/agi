---
name: enterprise-ui
description: Production architecture for dashboards, enterprise data grids, multi-step product workflows, forms, modals/drawers, and design-system governance. Enforces 8+ state Harel Statecharts, i18n/RTL resilience, virtualization, focus recovery, anti-dark-pattern privacy, and DOM/a11y verification.
when_to_use: "When building dashboards, admin panels, data tables/grids, multi-step forms/wizards, modals/drawers, or design-system component libraries. Pair with design-spec for W3C DTCG + OKLCH token contracts; use frontend-design for marketing and landing pages."
allowed-tools: read_file, write_file, edit_file, run_command
version: 1.0.0
---

# Enterprise UI — Product Interfaces, Data Grids & Design System Governance

> Use this skill for **application UI** (dashboards, data grids, multi-step workflows, forms, modals/drawers, and reusable component libraries).
> Before writing components, define or read the project `DESIGN.md` using [design-spec](../design-spec/SKILL.md). For marketing, editorial, or landing surfaces, use [frontend-design](../frontend-design/SKILL.md).
> Normative foundations: [CH-010](../../memory/wiki/chapters/010_domain_design_colorimetry.md) (OKLCH/APCA) and [CH-018](../../memory/wiki/chapters/018_domain_web_design_disciplines.md) (9-Layer Design System Canon).

---

## 1. Harel Statechart Matrix (8+ Mandatory States)

Every interactive component and async view MUST explicitly model and render all applicable states using orthogonal statecharts (no implicit boolean soup like `isLoading && !isError && data`):

| State | Visual & Interactive Contract | Accessibility & Timing Invariant |
| :--- | :--- | :--- |
| `default` | Resting semantic tokens; clear affordance | Target size `>= 24x24 CSS px` (WCAG 2.2 `2.5.8` AA), `>= 44x44 CSS px` for touch (`2.5.5`) |
| `hover` | Subtle surface/border shift; guard with `@media (hover: hover)` | Never depend on hover alone for critical actions or tooltips |
| `active` | Tactile press feedback (`scale` / surface step, `<= 100ms`) | Distinct from `hover` and `focus-visible` |
| `focus-visible` | Explicit `2px` offset + `2px` high-contrast ring (`>= 3:1`) | Never suppress `:focus-visible`; works across light/dark surfaces |
| `disabled` | Muted contrast with legible intent or tooltip explanation | Prefer `aria-disabled="true"` (with `tabindex="-1"` when non-discoverable) so screen readers retain context |
| `loading` / `skeleton` | Structural skeleton matching final layout (`CLS = 0`) | `aria-busy="true"`; debounce spinner/skeleton onset by `150–300ms` to prevent flash on fast responses |
| `empty` | 3-part layout: domain context + why it is empty + primary CTA | Never render a blank table/container or generic "No data" stub |
| `error` | Inline border/icon cue + 3-step copy: `Fact -> Cause -> Recovery` | `aria-invalid="true"`, `aria-describedby` pointing to error ID; never rely on color alone |
| `success` | Deterministic confirmation (inline state or non-blocking toast) | Announce via `aria-live="polite"` without stealing focus from user workflow |

**Status Integrity Rule:** Never render pulsing status dots or fake telemetry (`System: Ready`, `AI Active`) unless backed by a live WebSocket/healthcheck stream (and respect WCAG `2.2.2` Pause/Stop/Hide).

---

## 2. i18n, RTL & Numeric Boundary Rules

1. **Text Expansion (`+35%`):** Design buttons, table headers, tabs, and nav items to absorb `+35%` string length (e.g., German/Russian localization) without horizontal overflow or awkward multi-line CTA wrapping.
2. **Logical CSS Only (RTL-Ready):** Use CSS logical properties exclusively (`margin-inline`, `padding-inline`, `inset-inline-start`, `inset-inline-end`, `border-start-start-radius`, `text-align: start`). Physical `left`/`right` offsets and directional margins are forbidden in shared components.
3. **Truncation vs. Wrapping:** Allow table titles/badges to wrap up to 2 lines (`line-clamp-2`) or truncate single-line cells with `text-overflow: ellipsis` paired with keyboard-accessible full-text disclosure. Never truncate primary validation errors or actionable button labels.
4. **Numeric Bounds & Alignment:**
   - Cap counter badges (`999+` or `99+`) so layout geometry never breaks.
   - Apply `font-variant-numeric: tabular-nums` to all KPIs, prices, timestamps, and grid columns.
   - Format numbers, currencies, and dates exclusively via `Intl.NumberFormat` / `Intl.DateTimeFormat`.

---

## 3. Enterprise Data Grids (`> 50` Rows)

1. **Mandatory Virtualization:** Any table or list exceeding `50` rendered rows MUST use DOM virtualization (e.g., TanStack Virtual / AG Grid) to keep DOM node count flat and INP `< 200ms`.
2. **Sticky Pinning:** Lock column headers (`position: sticky; inset-block-start: 0`) and primary identifier/selection columns (`inset-inline-start: 0`) with explicit surface background and shadow/border separation.
3. **Responsive Column Collapse:** On narrow viewports, retain primary identifier + primary status + row action trigger; collapse secondary columns into an accessible expandable row accordion (`aria-expanded`).
4. **Faceted Filters & Batch Actions:** Pair multi-facet filter chips (with instant clear-all) with a sticky batch action bar displaying an explicit selection count (e.g., `Selected: 14` / `Выбрано: 14`) and scoped destructive safeguards.
5. **Keyboard Grid Navigation:** Support `Arrow` keys (or standard roving `tabindex`) across interactive cells, `Space` for row selection, and persistent sort/filter URL state.

---

## 4. Forms & Multi-Step Persistence

1. **Draft Persistence:** Multi-step workflows and complex forms MUST persist step state and unsaved drafts (URL step param + `sessionStorage`/server draft) and guard against accidental navigation loss when dirty.
2. **Validation Timing:** Validate fields `onBlur` (or after first submission attempt) and gate step progression `onSubmit`. Never fire aggressive error messages on every keystroke before the user finishes typing.
3. **Accessible Error Summaries:** Render a top-of-form `aria-live="assertive"` (or focused) validation summary listing failing fields as anchor links (`<a href="#field-id">`) that jump focus directly to the offending control.
4. **Copy Discipline:** Use `[Infinitive] + [Object]` CTAs (`Save Changes`, `Export CSV`), sentence case, and concrete error recovery paths.

---

## 5. Focus Trap & DOM-Removal Focus Recovery

1. **Modal & Drawer Focus Management (`role="dialog"`, `aria-modal="true"`):**
   - Trap `Tab` and `Shift+Tab` inside focusable descendants.
   - Close on `Escape` unless an explicit unsaved-changes confirmation intercepts.
   - Store `previousActiveElement = document.activeElement` before opening and restore focus to it on close.
2. **DOM-Removal Focus Recovery:** When a user triggers an action that removes the currently focused element from the DOM (deleting a table row, dismissing a chip, archiving a task), **deterministically transfer focus** in this order:
   1. Next sibling interactive item/row;
   2. Previous sibling interactive item/row (if last item removed);
   3. Parent container heading or empty-state primary CTA.
   Focus MUST never silently drop to `document.body`.

---

## 6. Media & Asset Discipline

1. **SVG Icons & Marks:** Normalize all UI icons to `16`, `20`, or `24` `viewBox` grids, stroke/fill bound to `currentColor`, and strip metadata/redundant paths with `svgo`. Never mix incompatible icon families in one surface.
2. **Raster Media (`CLS = 0`):** Serve `AVIF` or `WebP` (`<= 150 KB` banners, `<= 30 KB` spot illustrations) with explicit `width`/`height` attributes or CSS `aspect-ratio` containers. Ban decorative AI 3D/glass filler art that carries zero domain meaning.

---

## 7. Telemetry, Anti-Dark-Pattern Privacy & Design System Governance

1. **Analytics Contract (`UIAnalyticsEvent`):** Interactive primitives and key workflow transitions MUST expose explicit `data-testid` and `data-analytics-id` hooks routed through a typed `UIAnalyticsEvent` emitter (`eventName`, `surface`, `componentId`, `action`, `metadata`) and Feature Flag Provider boundary.
2. **Anti-Dark-Pattern Consent & Destructive Guardrails:**
   - Cookie/privacy banners MUST provide equal visual weight and click-depth for `Accept All` and `Reject All`, with all non-essential/marketing toggles defaulting to `checked: false`.
   - Irreversible deletions (workspaces, accounts, production keys) require typed entity-name confirmation (e.g., typing the workspace slug), never a single click.
   - Mask sensitive PII/tokens by default in shared or recorded sessions with explicit reveal toggles.
3. **Design System Governance:**
   - **Rule of Three:** A component or pattern must prove real reuse across `>= 3` independent product surfaces before promotion into the core design system.
   - **RFC Template:** New core components require a short RFC covering: `Problem & Reuse Proof`, `Slots/Compound API Contract`, `8-State & WCAG 2.2/APCA Matrix`, and `Token & Migration Impact`.
   - **SemVer & Codemods:** Follow SemVer `2.0.0`; every `MAJOR` breaking prop/token change MUST ship with an automated codemod (`jscodeshift` / AST script).
   - **3-Step Sunset Policy:** `Cycle N` (runtime deprecation warning + docs notice) -> `Cycle N+1` (EOL freeze, no new features) -> `Cycle N+2` (removal with migration codemod).

---

## 8. Verification & Tooling

Run automated checks before declaring any enterprise UI task complete:

1. **Static & Token Audit:** Run `node scripts/audit-ui.mjs` to verify W3C DTCG token references, `OKLCH` compliance, zero raw hex/physical RTL leaks, and component contract coverage.
2. **Live DOM & A11y Audit (`chrome-devtools-mcp`):** Execute `scripts/dom-audit-snippet.mjs` via `evaluate_script` in Chrome DevTools against the running app (desktop `1440px` + narrow `375px`, light + dark themes) to check contrast (`APCA |Lc|` internal + `WCAG 2.2 AA`), target sizes (`>= 24x24px`), `focus-visible` rings, missing `aria-*` bindings, and `CLS`.
3. **Component Test Suite:** Verify Storybook `axe-core` / `jest-axe` assertions, keyboard navigation, and statechart transitions across all 8+ states.
