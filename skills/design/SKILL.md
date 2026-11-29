---
name: design
description: "Autonomous multi-agent UI/UX design and frontend development workflow powered by UI-UX Pro Max and Figma Design System intelligence. Orchestrates sub_agent_color_stylist, sub_agent_ux_stylist, sub_agent_ui_stylist, and sub_agent_coder for React/Tailwind code or Figma canvas delivery."
allowed-tools:
  - invoke_subagent
  - send_message
  - manage_subagents
  - ask_question
  - write_file
  - read_file
  - run_command
  - call_mcp_tool
---

# /design: Autonomous UI/UX & Design System Multi-Agent Workflow

Multi-agent pipeline for designing and developing production-grade UI components, pages, and Figma canvases using **UI-UX Pro Max** and **Figma Design System** intelligence.

## Target Environment Selection
- **Target A: Web Code (React + Tailwind):** Component implementation, sandbox build, and Chrome DevTools verification (375px/1440px).
- **Target B: Figma Canvas (`figma-console` + `figma-design`):** Direct canvas generation, 3-tier Auto Layout, token locking, and multimodal screenshot loop.

```
User Directive (/design <prompt>)
               │
               ▼
   [Main Orchestrator Agent] ──► Calibrate Taste Dials & Design Read
               │
      ┌────────┴────────┐  (Step 1: Parallel Research & Domain Query)
      ▼                 ▼
[color_stylist]   [ux_stylist]
(Tokens, APCA)   (IA, Wireframes)
      │                 │
      └────────┬────────┘
               ▼           (Step 2: Synthesis & Design System)
        [ui_stylist]
       (Web: DESIGN_BRIEF.md with 8pt grid & fluid motion)
       (Figma: figma-design tokens, archetypes & 3-tier Auto Layout)
               │
      ┌────────┴────────┐  (Step 3: Implementation)
      ▼                 ▼
[Web: coder_agent]  [Figma: figma-console]
(React + Tailwind)   (figma_execute + Variables)
      │                 │
      ▼                 ▼  (Step 4: Autonomous QA Loop <= 3 tries)
[Chrome DevTools]   [Figma Multimodal Loop]
(DOM, 375/1440px)   (figma_take_screenshot + visual audit)
```

---

## 4-Step Execution Protocol

### Step 1: Brief, Taste Dials & Research
- Execute **Gate 0** with `ask_question` to determine target (Web vs Figma), scope, and archetype.
- Formulate **Design Read & Taste Dials**: `design_variance` (0.1-0.9), `motion_intensity` (0.0-1.0), `visual_density` (compact/balanced/spacious).
- Concurrently dispatch (`invoke_subagent` in a single turn):
  1. `sub_agent_color_stylist`: Brand psychology, semantic tokens, WCAG AA/AAA and APCA contrast.
  2. `sub_agent_ux_stylist`: Information architecture, user flows, and component state matrix.

### Step 2: Design Specification Generation
- Dispatch `sub_agent_ui_stylist` providing research outputs and calibrated taste dials:
  - **For Web Code:** Compiles `DESIGN_BRIEF.md` with 8pt spatial grid, fluid typography scale, border geometry, and cubic-bezier motion curves.
  - **For Figma:** Applies `figma-design` skill to specify 3-tier Auto Layout (Section -> Shell -> Content Flow), multi-layer diffuse shadows, and semantic variable schemas (`surface/*`, `text/*`, `border/*`).

### Step 3: Implementation & Validation
- **Web Pipeline (`sub_agent_coder`):**
  1. Implements React + TypeScript + Tailwind CSS code (<=150 lines/file, <=30 lines/function).
  2. Enforces UI-UX Pro Max Pre-Delivery Checklist (Lucide icons, cursor-pointer, 150-300ms transitions, focus rings).
  3. Validates via Chrome DevTools / `verify-ui.mjs` (375px mobile & 1440px desktop).
- **Figma Pipeline (`sub_agent_coder` or Figma Specialist):**
  1. Uses `figma-design` skill rules to execute canvas node generation via `figma_execute`.
  2. Sets up semantic token variables via `figma_batch_create_variables`.
  3. Enforces text wrapping (`textAutoResize: "HEIGHT"` + `STRETCH`), hairline borders, and key/ambient shadows.

### Step 4: Quality Control & Autonomous Loop
- **Web:** Self-corrects visual defects or contrast issues (max 3 tries), outputs interactive Generative UI prototype.
- **Figma:** Executes Multimodal Verification Loop (`figma_execute` -> `figma_take_screenshot` -> visual hierarchy audit -> refine).

---

## Output Protocol
1. **Web Output:**
   - Deploy artifact to `<appDataDir>\brain\<conversation-id>/prototype.html` (`<agent-embed>` preview).
   - Chat summary: Palette table, UX state logic, and clean modular React code.
2. **Figma Output:**
   - Link to Figma canvas node / frame.
   - Screenshot preview and design tokens variable table.
