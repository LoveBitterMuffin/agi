---
name: figma-design
description: "High-craft, anti-slop design system and UI engineering for Figma via figma-console MCP. Enforces optical hierarchy, multi-tier Auto Layout, multi-layer ambient elevation, semantic token locking, and multimodal visual verification."
allowed-tools:
  - read_file
  - write_file
  - edit_file
  - run_command
  - call_mcp_tool
version: 1.0.0
---

# Figma Design System & Anti-Slop UI Engineering

Technical protocol for generating production-grade Figma design systems and UI layouts using `figma-console` MCP, eliminating generic AI design slop.

## 1. The Anti-Slop Manifesto for Figma
When generating UI in Figma, strictly eradicate these 5 pervasive AI anti-patterns:
1. **Harsh Single-Layer Drop Shadows:** Never use 1-layer opaque black shadows (`0 4px 6px rgba(0,0,0,0.3)`). Always use multi-layer diffuse ambient shadows.
2. **Centered Body Typography:** Never center multi-line copy. Left-align body text (or right-align for RTL). Centered text is strictly reserved for concise badges and <=2 line hero titles.
3. **Flat Un-Nested Canvas Structures:** Absolute positioning and un-nested frames are prohibited. All UI must be structured via nested, fully responsive Auto Layout frames.
4. **Arbitrary Fixed Sizing:** Never hardcode container widths/heights (e.g. `347px`). Use `FILL_CONTAINER` or `HUG_CONTENTS` adhering to an 8pt spatial grid.
5. **Generic Violet/Purple Gradient Slop:** Avoid defaulted purple/violet blobs. Choose intentional, contextual palettes grounded in specific aesthetic archetypes.

## 2. Taste Dials & Design Archetypes
Calibrate aesthetic direction before generating nodes:
```yaml
taste_dials:
  design_variance: 0.2  # 0.1 (Strict/Corporate) -> 0.9 (Experimental/Editorial)
  motion_intensity: 0.4 # Micro-transitions vs expressive kinetic flow
  visual_density: "balanced" # compact (4/8/12px) | balanced (8/16/24px) | spacious (16/24/32px)
```
- **Editorial Serif:** High-contrast display serifs (Instrument Serif, Playfair), warm ivory/zinc surfaces, expansive whitespace, literary elegance.
- **Linear Dark Precision:** 1px hairline zinc borders (`rgba(255,255,255,0.08)`), micro-details, dark slate `surface-0`, laser-focused optical hierarchy.
- **Neo-Brutalist:** High-contrast solid strokes (1.5-2px), bold grotesque typography, distinct drop offsets, tactile physical cards.
- **Swiss Modernism:** Rigorous grid alignments, clean grotesk type (Inter, Helvetica), asymmetric balance, purposeful primary accents.

## 3. 3-Tier Auto Layout & Frame Architecture
Construct all layouts using a 3-tier Auto Layout hierarchy:
```
[Tier 1: Section / Canvas Frame] (layoutMode: VERTICAL, layoutAlign: STRETCH, maxWidth: 1280/1440)
  │
  ├──► [Tier 2: Shell / Module Frame] (layoutMode: HORIZONTAL | VERTICAL, layoutAlign: STRETCH)
  │      │
  │      └──► [Tier 3: Content Flow / Atom Frame] (itemSpacing: 8-16px, layoutAlign: STRETCH)
  │             ├── Headline (textAutoResize: HEIGHT, layoutAlign: STRETCH)
  │             ├── Body Copy (textAutoResize: HEIGHT, layoutAlign: STRETCH)
  │             └── Action Row (layoutMode: HORIZONTAL, itemSpacing: 12px, HUG_CONTENTS)
```
- **Text Wrapping:** Every text node inside a card or column must have `textAutoResize = "HEIGHT"` and `layoutAlign = "STRETCH"` (`FILL_CONTAINER`).
- **Paddings & Spacing:** Use strict 8pt grid increments (`8, 16, 24, 32, 48, 64, 96px`).
- **Optical Balance:** Adjust padding visually when pairing icons with uppercase or title-case text (+1-2px vertical offset).

## 4. Materiality, Elevation & Diffuse Shadows
Depth must feel natural, atmospheric, and physical.
- **Multi-Layer Shadow Recipe:**
  - *Layer 1 (Key Contact Light):* `x: 0, y: 1px, blur: 2px, spread: 0, color: rgba(15, 23, 42, 0.05)`
  - *Layer 2 (Ambient Occlusion):* `x: 0, y: 12px, blur: 24px, spread: -4px, color: rgba(15, 23, 42, 0.04)`
- **Hairline Borders:** 1px inside strokes with alpha: Light mode `rgba(0, 0, 0, 0.07)`, Dark mode `rgba(255, 255, 255, 0.08)`.
- **Surface Tiers:** `surface-0` (Canvas ground), `surface-1` (Module cards), `surface-2` (Hovered/elevated elements), `surface-3` (Overlays, modals).

## 5. Optical Typography & Scale
Select a geometric or humanistic scale (e.g. Major Third $1.25$ or Perfect Fourth $1.333$):
| Level | Size | Weight | Tracking (Letter-spacing) | Line-Height | Alignment |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display** | 48-64px | 600-700 | `-0.03em` to `-0.04em` | 1.1 - 1.15 | Left |
| **Heading 1** | 32-40px | 600 | `-0.02em` to `-0.025em` | 1.2 - 1.25 | Left |
| **Heading 2** | 24-28px | 600 | `-0.01em` | 1.3 | Left |
| **Body Large** | 16-18px | 400-500 | `0em` | 1.5 - 1.6 | Left |
| **Body Default**| 14-15px | 400 | `0em` | 1.5 | Left |
| **Overline / Tag**| 11-12px | 600-700 | `+0.06em` to `+0.08em` (UPPERCASE) | 1.2 | Left / Center |

## 6. Token Locking with Figma Variables
Bind all visual primitives to semantic Figma variables via `figma_batch_create_variables` or `figma_setup_design_tokens`:
```json
{
  "tokens": {
    "color": {
      "surface/canvas": { "value": "#0A0B0E", "type": "COLOR" },
      "surface/card": { "value": "#14161D", "type": "COLOR" },
      "surface/elevated": { "value": "#1E212B", "type": "COLOR" },
      "text/primary": { "value": "#F3F4F6", "type": "COLOR" },
      "text/secondary": { "value": "#9CA3AF", "type": "COLOR" },
      "border/subtle": { "value": "rgba(255,255,255,0.08)", "type": "COLOR" },
      "accent/brand": { "value": "#2563EB", "type": "COLOR" }
    },
    "spacing": {
      "space/xs": { "value": 4, "type": "FLOAT" },
      "space/sm": { "value": 8, "type": "FLOAT" },
      "space/md": { "value": 16, "type": "FLOAT" },
      "space/lg": { "value": 24, "type": "FLOAT" },
      "space/xl": { "value": 32, "type": "FLOAT" }
    }
  }
}
```

## 7. Multimodal Visual Verification Loop
Enforce automated machine verification via the 5-step loop:
```
[1. Generate] ────► [2. Capture Screenshot] ────► [3. Multimodal Analysis]
(figma_execute)      (figma_take_screenshot)       (Inspect optical hierarchy,
                                                    contrast, padding density)
                                                           │
[5. Final Proof] ◄─── [4. Automated Refine] ◄──────────────┘
(Verified Canvas)     (figma_set_layout, figma_set_fills)
```
1. **Scaffold:** Execute node creation and layout assembly via `figma_execute`.
2. **Capture:** Take a screenshot of the root canvas frame using `figma_take_screenshot`.
3. **Inspect:** Examine visual balance, typographic rhythm, optical padding, and border contrast.
4. **Refine:** Correct alignments, fix text clipping, or adjust surface lighting.
5. **Verify:** Confirm the layout meets Senior Art Director standards before delivering to user.