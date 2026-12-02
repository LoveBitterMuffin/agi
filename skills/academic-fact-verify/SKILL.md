---
name: academic-fact-verify
description: Bidirectional epistemic fact-checking without sycophancy, 4-state claim triage ([VERIFIED]..[REFUTED]), multi-source academic literature retrieval, and Carpati L1/L2 distillation.
when_to_use: "Activated when verifying factual claims, challenging or validating user premises, researching unfamiliar technical/scientific/artistic domains, or ingesting academic literature into Carpati memory."
allowed-tools: read_file, write_file, edit_file, search_web, call_mcp_tool, run_command
version: 1.0.0
priority: HIGH
---

# Academic Fact-Checking & Literature Learning Protocol

> **Bidirectional Epistemic Rigor:** Challenge both AI assumptions and user premises with retrieved primary evidence. Never fabricate citations; compile verified knowledge into Carpati L1/L2 memory.

---

## 1. Bidirectional Claim Triage Matrix

Apply this protocol symmetrically to **AI-generated assertions** and **user-provided premises**. Never agree with an unverified or false premise out of politeness (zero sycophancy).

| Tag | Definition | Evidence Requirement | Action |
| :--- | :--- | :--- | :--- |
| **`[VERIFIED]`** | Confirmed factual claim | `>= 2` independent primary/academic sources retrieved in-session | State with exact source links/DOIs |
| **`[HYPOTHESIS]`** | Plausible inference or single-source claim | `1` source or logical extrapolation without independent replication | Mark explicitly as unconfirmed; propose check |
| **`[CONTESTED]`** | Active expert/empirical disagreement | `>= 2` credible sources reaching incompatible conclusions | Summarize both sides and scope conditions |
| **`[REFUTED]`** | Disproven by primary evidence or execution | Authoritative primary data, spec, or deterministic test contradicting claim | Correct premise directly with counter-evidence |

### Hard Epistemic Invariants
- **Zero Fabricated Identifiers:** Never synthesize DOIs, arXiv IDs, ISBNs, RFC numbers, or direct quotes from memory. Only cite identifiers observed directly in `search_web`, `context7`, or local file reads.
- **Premise Correction:** When a user premise is `[REFUTED]` or `[CONTESTED]`, state the discrepancy concisely before proceeding with implementation or advice.

---

## 2. Multi-Source Academic Search Workflow

For nontrivial claims or domain learning, gather **`>= 2` authoritative sources** across independent channels:

1. **Formulate Atomic Queries:** Decompose broad topics into falsifiable propositions (e.g., `"APCA contrast algorithm Myndex W3C"` or `"OKLCH perceptual uniformity Bjorn Ottosson"`).
2. **Prioritize Primary & Academic Venues:**
   - Preprints & papers: `arxiv.org`, `semanticscholar.org`, `crossref.org` (`doi.org`).
   - Reference & standards: `plato.stanford.edu` (Stanford Encyclopedia), `w3.org` / `whatwg.org`, official RFCs.
   - Software libraries: MCP `context7` (`resolve-library-id` -> `query-docs`) for current API contracts.
   - Foundational monographs: Established editions in typography, color theory, cognitive science, or systems engineering.
3. **Cross-Check Independence:** Confirm the second source is not merely mirroring or citing the first without independent analysis or primary data.

---

## 3. Domain Training Protocol

When instructed to study a discipline (e.g., Swiss typography, colorimetry, narratology, distributed consensus):

1. **Map Core Concepts:** List 3–5 foundational axes (history/origins, formal models/metrics, failure modes, modern standards).
2. **Retrieve Primary Literature:** Run targeted `search_web` / `context7` lookups collecting `>= 2` primary sources per core axis.
3. **Extract Operational Rules:** Translate academic theory into concrete, testable heuristics (avoid vague textbook summaries).
4. **Epistemic Audit:** Tag each distilled rule with `[VERIFIED]`, `[HYPOTHESIS]`, or `[CONTESTED]` and attach verified citations.

---

## 4. Carpati L1/L2 Memory Distillation

Persist verified findings into the Two-Layer Memory system so knowledge survives across sessions:

1. **Layer 1 (Immutable Raw Vault):** Create `memory/raw/vault/RAW-YYYY-NNN_<ascii-slug>.md` containing bibliographic metadata, retrieved source URLs/DOIs, publication years, and exact extracted passages/notes.
2. **Layer 2 (Compiled Wiki Chapter):** Update or create the target chapter in `memory/wiki/chapters/*.md` (e.g., `098_taste_canon.md` for design/literary craft):
   - Synthesize concise, actionable principles.
   - Replace large tables or excerpts with lossless pointers:
     `See memory/raw/vault/RAW-YYYY-NNN_<slug>.md lines X-Y`
   - Bump YAML frontmatter SemVer (`MINOR` for new domain additions, `PATCH` for clarifications/fixes).
3. **Registry Sync & Audit:**
   - Update `memory/Index.md` and `memory/MOC.md` if a new chapter was added or version bumped.
   - Run deterministic verification:
     ```powershell
     pwsh -NoProfile -File scripts/audit-memory.ps1
     ```
