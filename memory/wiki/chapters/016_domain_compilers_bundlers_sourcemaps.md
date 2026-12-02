---
chapter_id: CH-016
version: 1.0.0
status: active
updated: 2026-12-01
---
# 016: Domain Compilers, Bundlers & Source Maps

## 1. ECMA-426 Source Map v3 Base64 VLQ Invariants
- **Encode Mappings as Relative Signed Deltas:** Each `;`-delimited generated line and `,`-delimited segment encodes 1, 4, or 5 Base64 VLQ relative deltas (`genCol`, `sourceIdx`, `origLine`, `origCol`, optional `nameIdx`), resetting `genCol` to `0` at every `;`.
- **Follow the 6-Bit VLQ Sextet Bit Contract:** Pack the sign into the LSB (`0x01`, `0`=non-negative, `1`=negative) on the **first** sextet only (leaving 4 magnitude bits in sextet 0 and 5 magnitude bits in continuation sextets), and set MSB (`0x20`) whenever additional little-endian sextets follow (e.g., `-23` -> `vlq = 47` -> `"vB"`).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-007_compilers_bundlers_sourcemaps.md lines 10-31.

## 2. ESM Static Tree-Shaking & Scope Hoisting
- **Publish Pure ESM Over Dynamic CommonJS:** Static `import`/`export` bindings enable parse-time AST export-reachability graphs prior to execution, whereas dynamic `require()` and mutable `module.exports` defeat reliable dead-code elimination.
- **Declare Explicit Purity Hints:** Set `"sideEffects": false` (or explicit globs) in `package.json` to prune unreferenced barrel re-exports, and annotate side-effect-free calls/constructors with `/*#__PURE__*/` so unused wrappers are dropped.
- **Concatenate Scopes via Scope Hoisting:** Flatten acyclic pure-ESM graphs into a single lexical scope with renamed bindings to eliminate per-module closure/IIFE wrappers and expose cross-module dead branches to single-scope DCE.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-007_compilers_bundlers_sourcemaps.md lines 33-43.

## 3. Native Compiler & Bundler Internals (OXC, SWC, Rolldown & esbuild)
- **Use Arena Allocation for AST Locality:** Allocate AST nodes sequentially via `bumpalo` (`oxc_allocator`) rather than scattered heap `Box<T>` nodes to maximize CPU L1/L2 cache locality and achieve O(1) bulk arena drop.
- **Borrow Zero-Copy Slices & Fan Out Across Cores:** Borrow `&'a str` slices directly from the immutable source buffer tied to the arena lifetime `'a`, and parallelize per-module lexing/parsing/lowering across CPU cores (`rayon` / goroutines).
- **Unify Dev/Prod Pipelines with Rolldown + OXC:** Prefer a single Rust/OXC-backed bundler (Rolldown) over split dev/prod toolchains (esbuild dev + Rollup prod) to eliminate dev/prod behavioral divergence while preserving Rollup plugin compatibility.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-007_compilers_bundlers_sourcemaps.md lines 45-55.
