---
chapter_id: CH-098
version: 1.0.0
status: active
updated: 2026-12-01
---
# 098: Taste Canon & Epistemic Craft

## 1. Visual Proportions & Spatial Canon
- **Proportional Harmonies:** Anchor major layout splits and focal ratios to the **Golden Ratio (`1.618`)** or **Rule of Thirds** (`1/3 : 2/3`) to create deliberate visual tension instead of flat 50/50 symmetry.
- **8pt Spatial Grid:** Express spacing, padding, and component rhythm in multiples of `8px` (`4px` half-step only for tight micro-alignment).
- **Modular Typographic Scales:** Select one disciplined ratio per surface:
  - `1.25` (Major Third) — dense product interfaces and dashboards.
  - `1.333` (Perfect Fourth) — balanced editorial and documentation layouts.
  - `1.414` (Augmented Fourth) — expressive landing heroes and display typography.
- **Optical Alignment:** Prioritize perceived visual center over bounding-box math (offset asymmetric play/arrow glyphs, apply hanging punctuation, balance heavy headers with generous top/bottom air).

## 2. Color Harmony & Contrast Canon
- **60-30-10 Dominance:** Allocate ~60% to calm canvas/background neutrals, ~30% to secondary structural surfaces, and ~10% to high-intent focal accents.
- **OKLCH Perceptual Spacing:** Build tonal scales in `OKLCH` (`L` lightness, `C` chroma, `H` hue) so equal numeric steps produce uniform perceived contrast without desaturated midtones.
- **Internal APCA Evaluation:** Verify readability internally using `APCA` (`Lc`) thresholds (body text `Lc >= 60`, small UI labels `Lc >= 75`, large display `Lc >= 45`). Never print contrast scores as user-facing badges (Rule R-41).
- **Itten & Albers Principles:** Use Johannes Itten's seven contrasts (especially light-dark, cold-warm, and saturation contrast) for hierarchy, and honor Josef Albers' rule that surrounding context shifts perceived hue and luminance.

## 3. Literary & Editorial Canon (RU / EN)
- **Active Verbs Over Nominalizations:** Replace static noun chains (*«произвести оптимизацию»*, *"make a decision"*) with direct verbs (*«ускорить»*, *"decide"*).
- **Sentence Rhythm Variation:** Alternate short, sharp declarative beats with structured multi-clause explanations; avoid uniform 20-word monotone blocks.
- **Concrete Anchors:** Replace vague qualifiers (*«высокоэффективный»*, *"cutting-edge"*) with measurable behavior, specific artifacts, or sensory detail.
- **RU / EN Anti-Cliché Discipline:** Strip канцелярит (*«в рамках»*, *«на сегодняшний день»*, *«является ключевым»*) and English AI filler (*"delve"*, *"tapestry"*, *"testament"*, *"game-changer"*).

## 4. Epistemic Grounding & Literature Distillation
- **Bidirectional Verification:** Scrutinize both AI assertions and user premises; tag nontrivial claims `[VERIFIED]`, `[HYPOTHESIS]`, `[CONTESTED]`, or `[REFUTED]`.
- **Source Floor:** Require `>= 2` independent primary/academic sources for `[VERIFIED]` domain rules; distill raw excerpts into `memory/raw/vault/` with lossless line pointers.

## 5. RL Preference & Signal Log

| Signal ID | Date | Reward | Domain | Preference Rule / Anti-Pattern | Context |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TST-2026-000` | 2026-12-01 | `+1` | `canon` | Baseline visual proportions, OKLCH/APCA internal checks, RU/EN anti-slop voice active | Initial CH-098 canon bootstrap |
