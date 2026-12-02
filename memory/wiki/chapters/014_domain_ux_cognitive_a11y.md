---
chapter_id: CH-014
version: 1.0.0
status: active
updated: 2026-12-01
---
# 014: Domain Cognitive Ergonomics, Interaction Design & WCAG 2.2 Accessibility

## 1. Fitts–MacKenzie Law & Pointing Throughput
- **Model Pointing Difficulty with the MacKenzie Shannon Formulation:** Evaluate target acquisition difficulty as $\text{ID} = \log_2(D/W + 1)$ (never $\log_2(2D/W)$, which turns negative for $D < W/2$), movement time as $MT = a + b \cdot \text{ID}$, and device/UI efficiency via Throughput $TP = \text{ID}/MT$ ($\text{bps}$).
- **Minimize $\text{ID}$ on Primary & Edge Controls:** Enlarge primary action hitboxes ($W$) within ergonomic bounds, position frequent controls near pointer origin ($D \to 0$) or pin persistent bars to screen edges/corners ($W \to \infty$ along the approach vector).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-005_ux_cognitive_a11y.md lines 12-27.

## 2. Hick–Hyman Information Entropy & Choice Architecture
- **Bound Unfamiliar Choice Sets via Logarithmic & Entropic Cost:** Reaction time scales with alternatives as $RT = a + b \log_2(n + 1)$ for equiprobable options and $RT = a + b H$ where $H = \sum p_i \log_2(1/p_i)$ under unequal selection probabilities.
- **Surface High-Frequency Actions Without Over-Nesting:** Prioritize high-$p_i$ primary actions visually and apply progressive disclosure or semantic chunking to cap per-step entropy $H$, avoiding excessive menu depth that replaces cognitive search with Fitts navigation overhead ($MT$).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-005_ux_cognitive_a11y.md lines 29-40.

## 3. Gibson Affordances vs. Norman Signifiers
- **Pair Every Digital Affordance with an Explicit Signifier:** Ecological affordances (Gibson) exist independently of perception and can remain invisible on flat screens; always render explicit visual/interactive signifiers (Norman) — button elevation/borders, underlined links, directional chevrons, cursor states, and focus rings — to communicate where and how to act.
- **Eliminate Mystery-Meat Navigation:** Never hide interactive affordances behind unlabelled icons, hover-only triggers, or flat text indistinguishable from static copy.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-005_ux_cognitive_a11y.md lines 42-49.

## 4. W3C WCAG 2.2 & First Rule of ARIA
- **Enforce `2.5.8` ($24\times 24\text{ CSS px}$ AA) / `2.5.5` ($44\times 44\text{ CSS px}$ AAA) Target Sizing:** Size all interactive pointer controls to at least $24\times 24\text{ CSS px}$ (or preserve non-intersecting $24\text{ px}$ spacing circles) and target $44\times 44\text{ CSS px}$ for primary/touch controls.
- **Prevent Focus Occlusion (`2.4.11` AA / `2.4.12` AAA):** Guarantee sticky headers, footers, banners, and non-modal overlays never completely obscure (and ideally never partially cover) focused elements by setting `scroll-padding-top` / `scroll-padding-bottom` to sticky chrome dimensions.
- **Obey the First Rule of ARIA:** Use native semantic HTML (`<button>`, `<a href>`, `<input>`, `<select>`, `<dialog>`) for built-in keyboard handling and accessibility-tree semantics; apply `role`/`aria-*` only for custom composite widgets lacking native equivalents.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-005_ux_cognitive_a11y.md lines 51-61.
