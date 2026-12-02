---
chapter_id: CH-011
version: 1.0.0
status: active
updated: 2026-12-01
---
# 011: Domain Browser Rendering, Event Loop & INP Performance

## 1. RenderingNG Pipeline & Compositor Thread Isolation
- **9-Stage Execution Flow:** Keep main-thread work upstream of `Commit`: `DOM -> Style (ComputedStyle) -> Layout (LayoutNG Fragment-tree) -> Pre-paint (Property Trees) -> Paint (Display Lists / Paint Chunks) -> Commit -> Layerize -> Raster (Skia / OOP-Raster) -> Viz`.
- **Compositor-Only Motion Invariant:** Animate exclusively `transform` and `opacity` so updates mutate only `Transform` and `Effect` nodes in `Property Trees` on the Compositor Thread, bypassing Main-Thread `Style`, `Layout`, and `Paint`. Never animate layout geometry (`width`, `height`, `top`, `left`, `margin`).
- **Restrained `will-change`:** Never apply `will-change` globally; promote elements strictly for verified bottlenecks immediately before interaction and clear afterward to prevent GPU tile memory bloat.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-002_browser_rendering_eventloop_inp.md lines 11-23 and memory/raw/vault/RAW-2026-002_browser_rendering_eventloop_inp.md lines 64-67.

## 2. WHATWG Event Loop & Rendering Opportunity Invariants
- **Frame Lifecycle Order:** A rendering turn runs `Task -> Microtask Checkpoint (recursive drain) -> Update the Rendering (resize/scroll -> rAF -> post-rAF Microtask Checkpoint -> Style & Layout -> Paint/Composite)`.
- **Microtask & `rAF` Discipline:** Avoid unbounded recursive microtask chains that starve `Update the Rendering`, and account for the post-`rAF` microtask checkpoint executing before `Style & Layout` within the same frame.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-002_browser_rendering_eventloop_inp.md lines 25-36.

## 3. INP Latency Budget & LoAF Diagnostics
- **INP Budget (`<= 200 ms`):** Enforce $\text{INP} = \text{Input Delay} + \text{Processing Duration} + \text{Presentation Delay} \le 200\text{ ms}$ (`200–500 ms` needs improvement, `> 500 ms` poor). Break long main-thread tasks (`> 50 ms`) and defer non-critical post-interaction work after painting the next frame.
- **LoAF Attribution (`> 50 ms`):** Profile frames exceeding `50 ms` via Long Animation Frames (`PerformanceLongAnimationFrameTiming`) to isolate script invokers, `blockingDuration`, and forced style/layout overhead.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-002_browser_rendering_eventloop_inp.md lines 38-53.

## 4. Forced Synchronous Layout (FSL) Prevention
- **Batch Reads Before Writes:** Never interleave DOM/style writes with geometric reads (`offsetWidth`, `getBoundingClientRect()`, `scrollTop`, `getComputedStyle`) inside loops; group all reads first, then apply mutations (or defer writes to `rAF`) to prevent $O(N)$ Layout Thrashing.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-002_browser_rendering_eventloop_inp.md lines 55-63.
