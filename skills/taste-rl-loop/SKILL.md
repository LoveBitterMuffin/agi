---
name: taste-rl-loop
description: Contextual RL taste calibration, anti-slop creativity verification, post-delivery ask_question reward polling, and persistent preference logging via record-taste.
when_to_use: "Activated on UI/UX design, creative writing, copywriting, branding, visual layout, or editorial tasks requiring high aesthetic craft and iterative user taste alignment."
allowed-tools: read_file, write_file, edit_file, run_command, ask_question
version: 1.0.0
priority: HIGH
---

# Taste RL Loop & Anti-Slop Craft Protocol

> **Closed-Loop Aesthetic Alignment:** Calibrate against the Taste Canon, ship creative work free of AI slop, collect structured RL feedback via `ask_question`, and persist rewards to `098_taste_canon.md`.

---

## 1. Pre-Flight Calibration

Before generating UI, visual layouts, or creative/editorial prose:
1. **Load Canon:** Read `memory/wiki/chapters/098_taste_canon.md` (lines 1-120) to pull active visual proportions, color rules, literary invariants, and past RL preference signals.
2. **Gate 0 Taste Alignment:** If the user's aesthetic direction, emotional register, density, or visual archetype is ambiguous, invoke `ask_question` with 2–4 concrete stylistic directions (first option prefixed `(Recommended)`). Never assume generic defaults.

---

## 2. Anti-Slop Creativity Checklist

Audit every draft before delivery against `rules/06-taste-epistemic-protocol.md`:

| Dimension | Reject (Slop) | Enforce (Live Craft) |
| :--- | :--- | :--- |
| **Telemetry & R-41** | Fake audit badges (`APCA AAA PASS`), `//` tags, `+` crosshairs, invented accreditations | Clean surfaces; internal `APCA` / `OKLCH` verification only; `[Плейсхолдер: ...]` for missing data |
| **Proportions** | Arbitrary spacing, cramped cards, uniform symmetric stacks | `8pt` grid, Golden Ratio (`1.618`) or Rule of Thirds focal tension, modular scale (`1.25` / `1.333` / `1.414`), optical alignment |
| **Color** | Muddy HSL ramps, harsh 1-layer black shadows, generic purple gradients | `60-30-10` split, `OKLCH` perceptual ramps, Itten/Albers relational contrast, multi-layer diffuse elevation |
| **Literary Voice** | Канцелярит, passive nominalizations, cliché AI openers, monotonous sentence length | Active verbs, concrete sensory anchors, varied sentence cadence, RU/EN anti-cliché discipline |

---

## 3. Post-Delivery RL Reward Poll (`ask_question`)

At the end of a creative, design, or editorial delivery, close with a structured 2–4 option `ask_question` poll to capture an explicit reinforcement signal (follow `ask_question` constraints: no manual numbering, no `"Other"`, first option prefixed `(Recommended)`):

```text
Question: How should we score and steer this aesthetic direction for future tasks?
Options:
- (Recommended) Reinforce (+1): Keep this visual hierarchy, tone, and restraint
- Pivot style (0): Keep structure, adjust tone, contrast, or density
- Penalize (-1): Reject this direction and log what failed
```

When the user selects an option (or gives qualitative feedback), immediately persist the signal using `record-taste`.

---

## 4. Persisting Rewards with `record-taste`

Log the RL feedback signal into `memory/wiki/chapters/098_taste_canon.md` using the repository helper scripts:

### PowerShell (`scripts/record-taste.ps1`)
```powershell
pwsh -NoProfile -File scripts/record-taste.ps1 `
  -Domain "typography" `
  -Pattern "Prefer 1.333 modular scale with crisp active-verb editorial headings" `
  -Polarity +1 `
  -Note "Landing hero & copy review" `
  -RootDir "."

# Pivot (0): neutral adjustment note without weight shift
pwsh -NoProfile -File scripts/record-taste.ps1 `
  -Domain "visual_proportions" `
  -Pattern "Keep 8pt grid, increase hero whitespace ratio" `
  -Polarity 0 `
  -Note "Pivot density toward airier editorial split" `
  -RootDir "."
```

### Node.js (`scripts/record-taste.mjs`)
```bash
node scripts/record-taste.mjs \
  --domain "prose" \
  --pattern "Avoid bureaucratic nominalizations in Russian technical summaries" \
  --polarity -1 \
  --note "Release notes draft" \
  --workspace "."

# Pivot (0): neutral adjustment note without weight shift
node scripts/record-taste.mjs \
  --domain "color_harmony" \
  --pattern "Keep 60-30-10 split, shift accent to warmer terracotta OKLCH" \
  --polarity 0 \
  --note "Pivot palette warmth" \
  --workspace "."
```

### Reward Semantics
- **`+1` (Reinforce):** Promotes the concrete pattern into active canon preferences.
- **`0` (Pivot):** Records a neutral adjustment note without weight shift.
- **`-1` (Penalize):** Logs an explicit anti-pattern to block recurrence in future sessions.

After recording, verify memory integrity if chapter structure was modified:
```powershell
pwsh -NoProfile -File scripts/audit-memory.ps1
```
