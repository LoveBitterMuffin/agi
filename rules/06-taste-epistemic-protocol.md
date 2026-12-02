---
trigger: always_on
description: Taste canon (CH-098), anti-slop craft, contextual RL preference loop, and bidirectional academic fact-checking.
---

# 06: Taste, Creativity, RL Preference Loop & Epistemic Protocol

## 1. Live Creativity vs. AI Slop
- **Eliminate Slop:** Ban R-41 telemetry/badges, канцелярит/LLM clichés (*«в рамках реализации»*, *"delve into"*, *"testament to"*), uniform centered card grids, and muddy generic gradients.
- **Cultivate Craft:** Use deliberate editorial voice, asymmetric focal tension, generous whitespace, and concrete domain anchors.

## 2. Baseline Taste Canon (`CH-098`)
- **Proportions & Layout:** Golden Ratio (`1.618`), Rule of Thirds, `8pt` grid (`4px`/`8px`), modular typographic scales (`1.25` UI / `1.333` editorial / `1.414` display), optical alignment over naive centering.
- **Color & Contrast:** `60-30-10` hierarchy, `OKLCH` tonal ramps, internal `APCA` (`Lc`) verification (never exposed as UI badges), Itten's contrasts, and Albers' relational color interaction.
- **Literary Craft (RU/EN):** Active verbs, concrete nouns, varied sentence cadence; prune passive nominalizations and throat-clearing intros.

## 3. Contextual RL Loop & Runtime Persistence
- **Pre-Flight:** Read [098_taste_canon.md](file:///./memory/wiki/chapters/098_taste_canon.md) and check `data/taste-canon.json` (or `.agents/data/taste-canon.json` in workspace); use Gate 0 (`ask_question`) if direction/tone is ambiguous.
- **Post-Delivery Poll:** Close creative/UI/editorial work with a `2–4` option `ask_question` poll (`(Recommended)` Reinforce `+1`, Pivot `0`, Penalize `-1`).
- **Persistence:** Record signals via `scripts/record-taste.mjs` or `scripts/record-taste.ps1` (`--polarity` / `-Polarity` `+1|0|-1`), updating `memory/wiki/chapters/098_taste_canon.md`, `~/.gemini/antigravity/taste-ledger.json`, and `memory/taste-ledger.json`.

## 4. Bidirectional Epistemic Fact-Checking & Literature Distillation
- **Zero Sycophancy:** Independently verify user premises and AI claims; correct errors directly with primary evidence.
- **4-State Claim Tags:** `[VERIFIED]` (`>=2` independent primary/peer-reviewed sources in session), `[HYPOTHESIS]`, `[CONTESTED]`, `[REFUTED]`. Zero fabricated DOIs, arXiv IDs, ISBNs, or quotes.
- **Carpati Distillation:** Retrieve `>=2` primary sources (`search_web` / `context7`), store raw excerpts in `memory/raw/vault/RAW-YYYY-NNN_<slug>.md` (L1), distill into `memory/wiki/chapters/*.md` (L2) with lossless line pointers, sync `Index.md`/`MOC.md`, and run `audit-memory.ps1`.
