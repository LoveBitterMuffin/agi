---
chapter_id: CH-010
version: 1.0.1
status: active
updated: 2026-12-01
---
# 010: Domain Design, Typography & Colorimetry Math

## 1. Perceptual Color Invariants (OKLab / OKLCH)
- **Mandate OKLab/OKLCH Over HSL/HSV:** Derive all tonal ramps, semantic surface steps, and palette interpolations in `OKLCH` ($L_{ok}, C, h$) rather than cylindrical `HSL` or raw `sRGB`, preventing hue shifts across blue-purple gradients and luminance collapse in midtones.
- **Canonical Conversion Pipeline:** Linearize `sRGB` via IEC 61966-2-1, project to cone responses with $M_1$, apply sign-preserving cube-root non-linearity, transform via $M_2$ into opponent $(L_{ok}, a_{ok}, b_{ok})$, and convert to $(C, h)$.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-010_design_colorimetry_math.md lines 11-33.

## 2. Polarity-Aware Contrast Invariants (APCA 0.98G-4g)
- **Replace Symmetric Ratios with Polarity-Aware `Lc`:** Evaluate text/surface contrast using `APCA 0.98G` (`2.4` TRC exponent, luminance weights `0.2126729 / 0.7151522 / 0.0721750`, near-black soft clamp below `0.022`) instead of symmetric WCAG 2.x ratios.
- **Polarity Asymmetry:** Enforce separate power exponents for dark-on-light (`0.56 / 0.57`) versus light-on-dark (`0.62 / 0.65`) along the signed `±108` `Lc` scale.
- **Internal Evaluation Thresholds:** Target `|Lc| >= 90` for fluent body prose, `>= 75` for small UI labels, `>= 60` for content text, and `>= 45` for display/non-text indicators. Keep `Lc` strictly internal—never render contrast scores as user-facing badges (Rule R-41).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-010_design_colorimetry_math.md lines 35-59.

## 3. Typographic Measure & Swiss Grid Invariants
- **Measure Bounds:** Constrain single-column prose blocks to `45–75` characters per line (`66` optimal center) via `max-width: 66ch` or container-bound column tracks.
- **Harmonic Modular Scale:** Generate all typographic sizes using $s_n = s_0 \cdot r^n$ with a single ratio per surface (`1.25`, `1.333`, `1.414`, or `1.618`).
- **Baseline & Column-Gutter Lock:** Snap vertical heights, margins, and row tracks to integer multiples of body leading ($k \cdot L_{\text{body}}$ aligned to the `8px` spatial grid), and solve horizontal structure via $W = N \cdot w_c + (N - 1) \cdot g$.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-010_design_colorimetry_math.md lines 61-75.
