# RAW-2026-002: Browser RenderingNG, WHATWG Event Loop, INP/LoAF & Layout Thrashing

- **Date:** 2026-12-01
- **Type:** Verified Specification & Engine Architecture Reference (Stage 2 Research)
- **Sources:**
  - Chromium Design Docs: *RenderingNG Architecture* (`chromium.org/blink/renderingng`)
  - WHATWG HTML Standard: *Event loops — Processing model / Update the rendering*
  - Google `web.dev`: *Interaction to Next Paint (INP)* & *Long Animation Frames API (LoAF)*
  - Paul Irish / Blink Performance Docs: *What forces layout / reflow*

## 1. Chromium RenderingNG 9-Stage Pipeline

RenderingNG decouples style/layout computation from compositing and GPU submission via immutable trees and property-tree transforms:

1. **DOM:** Parse HTML/SVG and apply script DOM mutations on the Renderer Main Thread.
2. **Style (`ComputedStyle`):** Match CSS selectors and cascade rules to produce `ComputedStyle` objects per `LayoutObject`.
3. **Layout (`LayoutNG`):** Compute exact box geometry and line breaks into an immutable `Fragment-tree` (enabling subtree caching and fragmentation).
4. **Pre-paint:** Walk the layout tree to build four decoupled **Property Trees** (`Transform`, `Clip`, `Effect`, `Scroll`) and invalidate changed paint regions.
5. **Paint:** Record `Display Lists` (drawing commands) grouped into `Paint Chunks` bound to property-tree nodes, without immediate pixel rasterization.
6. **Commit:** Copy `Property Trees` and `Paint Chunks` from the Main Thread to the **Compositor Thread** (`cc`) via an atomic synchronization commit.
7. **Layerize:** Squash/group `Paint Chunks` into compositor layers (`cc::LayerImpl`) driven by property-tree differences rather than ad-hoc layer explosion.
8. **Raster:** Divide layers into tiles and rasterize `Display Lists` via **Skia / OOP-Raster** (Out-of-Process GPU rasterization) on worker/GPU threads.
9. **Viz (Display Compositor):** Aggregate `Compositor Frames` across surfaces/OOPIFs and submit final GPU draw quads to the OS display compositor.

## 2. WHATWG HTML Event Loop Processing Model

A Window event loop iteration executes in strict phase order:

1. **Task Execution:** Dequeue and run one oldest runnable macrotask (e.g., input event handler, `setTimeout`, network callback) from a task queue.
2. **Microtask Checkpoint:** Drain the microtask queue recursively (`Promise.then`, `queueMicrotask`, `MutationObserver`) until empty; newly enqueued microtasks execute within the same checkpoint before yielding.
3. **Update the Rendering (when a VSync rendering opportunity occurs):**
   - Run `resize` and `scroll` event steps (plus media query / IntersectionObserver steps).
   - Execute `requestAnimationFrame` (`rAF`) callbacks in registration order.
   - **Post-`rAF` Microtask Checkpoint:** Perform a microtask checkpoint immediately after `rAF` callbacks **before** style recalculation and layout, so `Promise` continuations scheduled inside `rAF` run within the same frame before layout/paint.
   - **Style & Layout:** Recalculate `ComputedStyle` and execute `LayoutNG` for dirty subtrees.
   - **Paint & Composite:** Record display lists, commit to Compositor Thread, rasterize, and present the frame.

## 3. Interaction to Next Paint (INP) & Long Animation Frames (LoAF)

### 3.1 INP Latency Decomposition (`web.dev`)
INP measures the full latency of discrete user interactions (`click`, `keydown`, `pointerup`) until the next visual frame is painted:
$$\text{INP} = \text{Input Delay} + \text{Processing Duration} + \text{Presentation Delay}$$
- **Input Delay:** Time from OS hardware input timestamp until event handler execution begins (inflated by main-thread long tasks).
- **Processing Duration:** Wall-clock time executing all synchronous event handlers (`pointerdown`, `mousedown`, `pointerup`, `click`) plus their microtask checkpoints.
- **Presentation Delay:** Time from handler completion through `rAF`, style recalculation, layout, paint, commit, raster, and Viz presentation.
- **Core Web Vitals Thresholds (p75):**
  - **Good:** $\text{INP} \le 200\text{ ms}$
  - **Needs Improvement:** $200\text{ ms} < \text{INP} \le 500\text{ ms}$
  - **Poor:** $\text{INP} > 500\text{ ms}$

### 3.2 Long Animation Frames (LoAF) Attribution
- A Long Animation Frame (`PerformanceLongAnimationFrameTiming`) is recorded whenever a rendering frame's total duration exceeds **`50 ms`** (`duration > 50 ms`).
- Unlike `LongTasks`, LoAF spans task execution **plus** the subsequent rendering update (`rAF`, `styleAndLayoutStart`, paint/composite) and provides `scripts` attribution (source URL, invoker, execution time, forced style/layout duration) alongside `blockingDuration` and `firstUIEventTimestamp`.

## 4. Forced Synchronous Layout (FSL) & Compositor-Only Properties

### 4.1 Forced Synchronous Layout & Layout Thrashing
- Normally, Blink defers `Style` and `Layout` to the end of the frame's Update the Rendering step.
- Reading layout-dependent geometry immediately after invalidating the DOM/style forces Blink to synchronously flush `Style` + `LayoutNG` mid-script (**Forced Synchronous Layout / FSL**).
- Common geometric read triggers: `offsetWidth`, `offsetHeight`, `offsetTop`, `clientWidth`, `scrollTop`, `scrollHeight`, `getBoundingClientRect()`, `getComputedStyle(el)` on layout properties.
- **Layout Thrashing:** Interleaving DOM/style writes and geometric reads inside a loop causes $O(N)$ full or subtree synchronous layouts per frame, spiking Processing Duration and triggering LoAFs (`> 50 ms`).
- **Mitigation:** Batch all geometric reads first, then batch all DOM/style mutations (Read-Before-Write / `fastdom` pattern) or use `requestAnimationFrame` to defer writes.

### 4.2 Compositor-Only Properties & `will-change` Discipline
- Animating **`transform`** and **`opacity`** modifies only `Transform` and `Effect` nodes in `Property Trees` on the Compositor Thread, bypassing Main-Thread `Style`, `Layout`, and `Paint` stages entirely.
- Animating layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`) triggers `Layout` -> `Pre-paint` -> `Paint` -> `Commit` -> `Raster` every frame.
- **Anti-Pattern (`will-change` abuse):** Applying `will-change: transform` globally forces premature layer promotion, inflating GPU tile memory and layerization overhead. Reserve `will-change` strictly for verified bottleneck elements immediately prior to active interaction, and remove it after completion.
