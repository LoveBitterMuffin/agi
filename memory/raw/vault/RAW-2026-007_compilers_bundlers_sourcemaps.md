# RAW-2026-007: ECMA-426 Source Maps (Base64 VLQ), ESM Tree-Shaking & Scope Hoisting, and OXC/Rolldown/SWC/esbuild Internals

- **Date:** 2026-12-01
- **Type:** Verified Frontend Compilers, Bundlers & Source Map Internals Reference (Stage 7 Research)
- **Sources:**
  - Ecma International ECMA-426: *Source Map Format Specification* (Base64 VLQ & Mappings Grammar)
  - ECMA-262 ES Modules Specification; Rollup / Webpack / esbuild Tree-Shaking, `sideEffects`, `/*#__PURE__*/`, & Scope Hoisting Documentation
  - OXC (`oxc_allocator` / `bumpalo`, `oxc_parser`), Rolldown, SWC, & esbuild Architecture Documentation

## 1. ECMA-426 Source Map v3 Base64 VLQ Specification

1. **Relative Delta Segment Encoding (`mappings`):**
   - Lines in generated output are separated by `;`; segments within a generated line are separated by `,`.
   - Each segment encodes 1, 4, or 5 signed integers via Base64 VLQ as relative deltas:
     1. Generated 0-based column (delta from previous segment's generated column on the same line; resets to `0` on each `;`).
     2. Source file index into `sources` (delta from previous segment's source index across the entire `mappings` string).
     3. Original 0-based line in the source file (delta from previous original line).
     4. Original 0-based column in the source file (delta from previous original column).
     5. Optional identifier index into `names` (delta from previous `names` index).
2. **6-Bit Base64 VLQ Sextet Bit Layout:**
   - Base64 characters (`A–Z` = `0–25`, `a–z` = `26–51`, `0–9` = `52–61`, `+` = `62`, `/` = `63`) encode 6 bits per character (`[C | D4 D3 D2 D1 | S/D0]`):
   - **MSB Continuation Bit (`0x20`, bit 5):** `1` indicates another sextet follows; `0` terminates the integer.
   - **Payload Bits (`0x1F`, bits 4..0):** Transmitted least-significant bits first (little-endian).
   - **LSB Sign Bit (`0x01`, bit 0, first sextet ONLY):** `0` = non-negative, `1` = negative. Consequently, the first sextet encodes `4` magnitude bits (`(sextet >> 1) & 0x0F`, range `0..15`), while every continuation sextet encodes `5` magnitude bits (`sextet & 0x1F`).
3. **Step-by-Step Encoding Example (`-23` -> `"vB"`):**
   - Sign bit `S = 1` (negative), magnitude `|-23| = 23` (`0b10111`).
   - Pack sign into LSB: `vlq = (23 << 1) | 1 = 47` (`0b101111`).
   - First 5-bit group: `47 & 0x1F = 15` (`0b01111`); remaining bits `47 >> 5 = 1` (`> 0`).
   - Because remaining `> 0`, set continuation bit `0x20`: `sextet_0 = 15 | 0x20 = 47` -> Base64(`47`) = `'v'`.
   - Next 5-bit group: `1 & 0x1F = 1`; remaining `1 >> 5 = 0` -> continuation bit `0`: `sextet_1 = 1` -> Base64(`1`) = `'B'`.
   - Encoded Base64 VLQ string for `-23`: `"vB"`.

## 2. ESM Static Tree-Shaking, Purity Hints & Scope Hoisting

1. **Static ESM Reachability vs. Dynamic CommonJS (`require()`):**
   - ES Modules (`import`/`export`) enforce top-level static syntax and immutable live bindings, allowing bundlers to construct a complete AST Module Dependency & Export Reachability Graph at parse time before executing any module code.
   - CommonJS `require(expr)` and mutable `module.exports` can compute specifiers at runtime, branch conditionally, or mutate properties dynamically, defeating reliable static dead-code elimination (DCE) without conservative bailouts.
2. **Purity Annotations (`sideEffects: false` & `/*#__PURE__*/`):**
   - `"sideEffects": false` (or explicit file globs) in `package.json` authorizes bundlers to prune entire unreferenced modules (such as unused barrel re-exports `export * from './x'`) without executing their top-level statements.
   - `/*#__PURE__*/` (or `/*@__PURE__*/`) placed immediately before a function call or `new` expression asserts that the call produces no observable side effects, allowing minifiers/bundlers to eliminate the call if its return value is unused.
3. **Scope Hoisting (Module Concatenation):**
   - Rather than wrapping each module in a runtime closure/IIFE and dispatching through a module registry (`__webpack_require__`), Scope Hoisting concatenates acyclic pure-ESM modules into a single flat lexical scope with collision-safe identifier renaming.
   - Eliminating per-module closure wrappers reduces bundle byte size and runtime call overhead while exposing cross-module constants and dead branches to single-scope DCE and inlining.

## 3. Native Compiler & Bundler Internals (OXC, SWC, Rolldown & esbuild)

1. **Arena Allocation (`bumpalo` / `oxc_allocator`):**
   - Traditional ASTs built from individual heap allocations (`Box<Node>`) suffer pointer-chasing cache misses and O(N) recursive destructor overhead.
   - OXC allocates AST nodes sequentially into contiguous memory chunks via a bump allocator (`bumpalo`), maximizing CPU L1/L2 cache locality during traversal and freeing the entire module AST in O(1) bulk chunk deallocation without per-node `Drop`.
2. **Zero-Copy String Slices (`&'a str`):**
   - Lexers and parsers borrow `&'a str` slices directly from the immutable source text buffer tied to the arena lifetime `'a`, avoiding per-token heap `String` allocations and UTF-8 re-copying.
3. **Parallel Multi-Core Execution (`rayon` / Goroutines):**
   - OXC, SWC, and Rolldown fan out module lexing, parsing, semantic analysis, and lowering across CPU cores using `rayon` work-stealing thread pools (mirroring esbuild's Go goroutine parallelism).
4. **Unified Rolldown + OXC Pipeline:**
   - Rolldown replaces the split Vite pipeline (esbuild for dev dependency pre-bundling vs. Rollup for production bundling) with a single Rust bundler built on OXC's parser, resolver, transformer, and minifier—preserving Rollup plugin compatibility while eliminating dev/prod semantic divergence.
