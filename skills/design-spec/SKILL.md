---
name: design-spec
description: How to author a DESIGN.md file — the machine-readable W3C DTCG 3-tier design-token + OKLCH + human-rationale format that must exist before any UI is built. Covers primitive/semantic/component tiers, OKLCH + APCA/WCAG contrast, typography, layout, motion, and canonical section order.
when_to_use: "BEFORE writing any UI code (web or mobile). Read when creating or updating a project's DESIGN.md, defining W3C DTCG + OKLCH design tokens, or when a UI task needs a design source-of-truth. Pair with frontend-design (marketing/editorial web), enterprise-ui (dashboards/grids/workflows), or mobile-design (mobile)."
allowed-tools: read_file, write_file, edit_file, run_command
version: 1.1.0
---

# DESIGN.md Specification

> A DESIGN.md is the **single source of truth** for a project's visual language. Create it BEFORE building UI.
> Two layers: machine-readable **design tokens** (YAML front matter) + human-readable **rationale** (markdown body).
> Tokens are normative; prose gives context. Prose may use descriptive names ("Midnight Forest Green") that map to systematic token names (`primary`).
>
> _Format adapted from the [DESIGN.md spec](https://github.com/google-labs-code/design.md) (Google Labs, Apache-2.0). A linter/exporter exists: `npx @google/design.md`._
>
> 📚 **Reference library:** [collection.md](collection.md) — 70+ real-world DESIGN.md files (Airbnb, Stripe, Linear, Vercel, Apple…) to study or adapt as a starting point.

---

## When to produce a DESIGN.md

This is a **hard gate** for UI work (see [06-taste-epistemic-protocol.md](../../rules/06-taste-epistemic-protocol.md), [CH-010](../../memory/wiki/chapters/010_domain_design_colorimetry.md), and [CH-018](../../memory/wiki/chapters/018_domain_web_design_disciplines.md)): before writing components, pages, or styles, a `DESIGN.md` must exist at the project root. If absent, create it first from the brief; if present, read it and conform.

The token block uses the **W3C Design Tokens Community Group (DTCG)** format (`$type` + `$value`) across an acyclic 3-tier hierarchy (`primitive` -> `semantic` -> `component`), converts cleanly to/from `tokens.json` (validated via `ajv-cli`), Figma variables, and Tailwind v4 `@theme` config — bridging design intent and code.

---

## 1. File structure

```
---
<YAML token front matter (W3C DTCG 3-tier)>
---

# Project Name (optional title)

## Overview
## Colors
## Typography
## Layout
## Motion
## Elevation & Depth
## Shapes
## Components
## Do's and Don'ts
```

Front matter MUST begin and end with a line containing exactly `---`. Sections use `##` headings, appear in the order above, and may be omitted if irrelevant. Domain-specific sections may be added.

---

## 2. Token schema (YAML front matter, W3C DTCG 3-Tier)

Structure tokens strictly as **`primitive` -> `semantic` -> `component`**. Theme switching (light/dark/brand) mutates **only** the `semantic` tier; `component` tokens never reference `primitive` directly when a `semantic` alias applies.

```yaml
version: 1.0.0
name: Daylight Prestige
description: ...          # optional

primitive:
  color:
    ink-950:   { $type: color, $value: "oklch(0.18 0.015 250)" }
    stone-50:  { $type: color, $value: "oklch(0.97 0.006 85)" }
    terracotta-600: { $type: color, $value: "oklch(0.54 0.16 32)" }
  typography:
    family-sans: { $type: fontFamily, $value: ["Public Sans", "system-ui", "sans-serif"] }
    scale-base:  { $type: dimension, $value: "1rem" }
  spacing:
    unit-1: { $type: dimension, $value: "0.25rem" } # 4px base grid
    unit-2: { $type: dimension, $value: "0.5rem" }  # 8px spatial step
    unit-4: { $type: dimension, $value: "1rem" }    # 16px
    unit-8: { $type: dimension, $value: "2rem" }    # 32px
  rounded:
    sm:   { $type: dimension, $value: "0.25rem" }
    md:   { $type: dimension, $value: "0.5rem" }
    full: { $type: dimension, $value: "9999px" }
  layout:
    breakpoint:
      sm: { $type: dimension, $value: "40rem" }     # 640px
      md: { $type: dimension, $value: "48rem" }     # 768px
      lg: { $type: dimension, $value: "64rem" }     # 1024px
      xl: { $type: dimension, $value: "80rem" }     # 1280px
    container:
      prose:   { $type: dimension, $value: "66ch" }  # 45-75ch measure lock
      content: { $type: dimension, $value: "80rem" }
  motion:
    duration:
      fast:   { $type: duration, $value: "120ms" }
      normal: { $type: duration, $value: "220ms" }
      slow:   { $type: duration, $value: "360ms" }
    easing:
      standard: { $type: cubicBezier, $value: [0.2, 0, 0, 1] }
      exit:     { $type: cubicBezier, $value: [0.4, 0, 1, 1] }

semantic:
  color:
    canvas:         { $type: color, $value: "{primitive.color.stone-50}" }
    text-primary:   { $type: color, $value: "{primitive.color.ink-950}" }
    action-primary: { $type: color, $value: "{primitive.color.terracotta-600}" }
  typography:
    display-xl:
      $type: typography
      $value:
        fontFamily: "{primitive.typography.family-sans}"
        fontSize: "3rem"       # modular rem scale (1.25 / 1.333 / 1.414)
        fontWeight: 600
        lineHeight: 1.1        # relative unitless multiplier
        letterSpacing: "-0.02em"
    body-md:
      $type: typography
      $value:
        fontFamily: "{primitive.typography.family-sans}"
        fontSize: "1rem"
        fontWeight: 400
        lineHeight: 1.6
  layout:
    gutter:        { $type: dimension, $value: "{primitive.spacing.unit-4}" }
    max-container: { $type: dimension, $value: "{primitive.layout.container.content}" }
  motion:
    reduced-motion-fallback: { $type: duration, $value: "0ms" } # @media (prefers-reduced-motion: reduce)

component:
  button-primary:
    backgroundColor: { $type: color, $value: "{semantic.color.action-primary}" }
    textColor:       { $type: color, $value: "{semantic.color.canvas}" }
    rounded:         { $type: dimension, $value: "{primitive.rounded.md}" }
    paddingInline:   { $type: dimension, $value: "{primitive.spacing.unit-4}" }
    paddingBlock:    { $type: dimension, $value: "{primitive.spacing.unit-2}" }
    transition:      { $type: duration, $value: "{primitive.motion.duration.fast}" }
```

---

## 3. Type system & Colorimetry Invariants

| `$type` | Format | Example |
|---|---|---|
| `color` | Perceptual `oklch(L C h)` (preferred) or hex fallback | `"oklch(0.54 0.16 32)"` |
| `dimension` | number + unit (`rem` for type/spacing/breakpoints, `ch` for prose measure, `px` for 1px hairlines) | `"1rem"`, `"66ch"`, `"-0.02em"` |
| `duration` | number + `ms` | `"180ms"`, `"0ms"` |
| `cubicBezier` | 4-number `[x1, y1, x2, y2]` array | `[0.2, 0, 0, 1]` |
| `fontFamily` | ordered array or string | `["Public Sans", "system-ui", "sans-serif"]` |
| `typography` | composite `$value` object | `fontFamily`, `fontSize` (`rem`), `fontWeight`, `lineHeight` (unitless relative), `letterSpacing` |
| Token Reference | `{tier.group.token}` (acyclic W3C alias) | `"{semantic.color.action-primary}"` |

- **OKLCH & Contrast Discipline:** Derive all color ramps in `OKLCH` ($L_{ok}, C, h$) rather than `HSL`/`sRGB`. Internally verify every text/surface pair using **APCA (`|Lc|`)** (`>= 90` fluent body prose, `>= 75` small UI labels, `>= 60` content text, `>= 45` display/non-text) with **WCAG 2.2 AA** fallback (`>= 4.5:1` normal text, `>= 3:1` UI borders & large text `>= 24px` regular / `>= 18.66px` bold). Keep contrast metrics strictly internal — never render `APCA` / `WCAG` badges in UI (Rule R-41).
- **Motion & Reduced Motion:** Every `motion` token pair (`duration` + `easing`) MUST define its `@media (prefers-reduced-motion: reduce)` degradation (`0ms` or instant opacity crossfade).
- **Typography & Measure:** Scale `fontSize` in `rem` using one harmonic ratio (`1.25`, `1.333`, `1.414`, or `1.618`), keep `lineHeight` unitless relative, and lock prose measure to `45–75ch`.
- **Component Variants:** Model interactive states explicitly (`button-primary-hover`, `button-primary-focus-visible`, `button-primary-disabled`, `button-primary-loading`).

---

## 4. Sections (canonical order)

| # | Section | Aliases | Purpose |
|---|---|---|---|
| 1 | Overview | Brand & Style | Brand personality, audience, emotional tone. Fallback context when a token isn't defined. |
| 2 | Colors | | `OKLCH` primitives, 60-30-10 semantic mapping, light/dark polarity notes. |
| 3 | Typography | | `rem` modular scale (9–15 roles), relative `lineHeight`, `45–75ch` measure. |
| 4 | Layout | Layout & Spacing | `4px`/`8px` grid, `breakpoint` & `container` tokens, RTL logical flow. |
| 5 | Motion | Motion & Timing | `duration` / `easing` curves, `@media (prefers-reduced-motion: reduce)` contract. |
| 6 | Elevation & Depth | Elevation | Shadows, OR borders, tonal `OKLCH` surface steps, contrast separation. |
| 7 | Shapes | | Corner radii, edge treatment, shape language. |
| 8 | Components | | Per-atom guidance & 8-state matrices (Buttons, Inputs, Grids, Modals). |
| 9 | Do's and Don'ts | | Guardrails during generation. |

---

## 5. Recommended semantic token names

- **Colors:** `canvas surface surface-elevated text-primary text-muted action-primary border-subtle danger success warning`
- **Typography:** `display-xl headline-lg headline-md body-lg body-md body-sm label-lg label-md label-sm`
- **Layout:** `breakpoint.sm/md/lg/xl container.prose/content gutter`
- **Motion:** `duration.fast/normal/slow easing.standard/exit reduced-motion-fallback`
- **Rounded:** `none sm md lg xl full`

---

## 6. Consumer behavior for unknown content

The spec is extensible. When encountering content it doesn't define:

| Scenario | Behavior |
|----------|----------|
| Unknown section heading (`## Iconography`) | Preserve; do not error |
| Unknown color/motion/layout token name | Accept if `$type` and `$value` are valid |
| Unknown typography token name | Accept as valid composite typography |
| Unknown spacing value | Accept; store as string if not a valid dimension |
| Unknown component property | Accept with warning |
| **Duplicate section heading** (two `## Colors`) | **Error; reject the file** |
| **Cyclic or tier-skipping token alias** | **Error; reject during `ajv-cli` / `audit-ui.mjs` check** |

---

## 7. Minimal example

```markdown
---
version: 1.0.0
name: Calm Scheduler
primitive:
  color:
    ink-950:  { $type: color, $value: "oklch(0.21 0.01 250)" }
    clay-600: { $type: color, $value: "oklch(0.52 0.16 30)" }
    limestone-50: { $type: color, $value: "oklch(0.96 0.008 85)" }
  spacing:
    sm: { $type: dimension, $value: "0.5rem" }
    md: { $type: dimension, $value: "1rem" }
    lg: { $type: dimension, $value: "2rem" }
  rounded:
    sm: { $type: dimension, $value: "0.25rem" }
    md: { $type: dimension, $value: "0.5rem" }
  layout:
    breakpoint:
      md: { $type: dimension, $value: "48rem" }
      lg: { $type: dimension, $value: "64rem" }
    container:
      prose: { $type: dimension, $value: "66ch" }
  motion:
    duration:
      fast: { $type: duration, $value: "150ms" }
    easing:
      standard: { $type: cubicBezier, $value: [0.2, 0, 0, 1] }
semantic:
  color:
    canvas:         { $type: color, $value: "{primitive.color.limestone-50}" }
    text-primary:   { $type: color, $value: "{primitive.color.ink-950}" }
    action-primary: { $type: color, $value: "{primitive.color.clay-600}" }
  typography:
    h1:      { $type: typography, $value: { fontFamily: "Public Sans", fontSize: "3rem", fontWeight: 600, lineHeight: 1.1 } }
    body-md: { $type: typography, $value: { fontFamily: "Public Sans", fontSize: "1rem", fontWeight: 400, lineHeight: 1.6 } }
component:
  button-primary:
    backgroundColor: { $type: color, $value: "{semantic.color.action-primary}" }
    textColor:       { $type: color, $value: "{semantic.color.canvas}" }
    rounded:         { $type: dimension, $value: "{primitive.rounded.md}" }
    padding:         { $type: dimension, $value: "{primitive.spacing.md}" }
    transition:      { $type: duration, $value: "{primitive.motion.duration.fast}" }
---

# Calm Scheduler

## Overview
A calm, professional interface for a healthcare scheduling platform.
Accessibility-first: high contrast, generous touch targets (`>= 44x44px` on touch).

## Colors
- **Text Primary (`oklch(0.21 0.01 250)`):** Deep ink for headlines and core text.
- **Action Primary (`oklch(0.52 0.16 30)`):** Sole driver for primary interaction.
- **Canvas (`oklch(0.96 0.008 85)`):** Warm limestone foundation.

## Do's and Don'ts
- Do use `semantic.color.action-primary` only for the single most important action per screen.
- Don't mix rounded and sharp corners in the same view.
- Do satisfy internal APCA (`|Lc| >= 75` UI / `>= 90` prose) and WCAG 2.2 AA (`4.5:1` / `3:1`).
- Do collapse animations to `0ms` under `@media (prefers-reduced-motion: reduce)`.
```

---

## Workflow

1. Read the brief and infer the design direction (see [frontend-design](../frontend-design/SKILL.md), [enterprise-ui](../enterprise-ui/SKILL.md), or [mobile-design](../mobile-design/SKILL.md)).
2. **ALWAYS read [collection.md](collection.md) first** — 70+ real-world DESIGN.md files. Find the 1–2 closest in vibe/industry to the brief, open their `DESIGN.md` on GitHub, and adapt their token structure to W3C DTCG + `OKLCH`.
3. **Write `DESIGN.md` at the project root** — 3-tier W3C DTCG YAML tokens first, then rationale prose.
4. Build UI strictly against `semantic` and `component` tokens. Descriptive names in prose must map to token names.
5. Keep `DESIGN.md` in sync when the visual language changes, and verify compliance via `scripts/audit-ui.mjs`.
