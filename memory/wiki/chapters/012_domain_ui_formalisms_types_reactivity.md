---
chapter_id: CH-012
version: 1.0.0
status: active
updated: 2026-12-01
---
# 012: Domain UI Formalisms, TypeScript Variance & Reactivity Models

## 1. Harel Statecharts & Finite-State UI Invariants
- **Replace Boolean Flag Explosions with OR/AND Statecharts:** Model multi-mode UI flows (fetching, modals, wizards, media players) using hierarchical **OR-states** (mutual exclusion, factored parent exit transitions) and orthogonal **AND-states** ($N + M$ additive regions instead of $N \times M$ Cartesian states).
- **Broadcast & History Recovery:** Coordinate parallel orthogonal regions via synchronous step **broadcast events**, and preserve interrupted substate context using shallow ($H$) or deep ($H^*$) history pseudo-states across atomic step transitions $(C, E_{\text{in}}) \to (C', E_{\text{out}})$.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-003_statecharts_ts_reactivity.md lines 10-27.

## 2. TypeScript Type Theory & Variance Boundaries
- **Enforce Explicit Variance (`in` / `out`):** Annotate generic producers with covariance (`out T`, outputs/readonly), consumers with contravariance (`in T`, inputs under `--strictFunctionTypes`), and mutable bidirectional stores with invariance (`in out T`).
- **Avoid Method Bivariance Pitfalls:** Prefer function-property syntax (`handle: (x: T) => void`) over method syntax (`handle(x: T): void`) on public contracts where parameter widening would break type safety.
- **Control Conditional Distribution Deliberately:** Use naked `T extends U ? X : Y` when union distribution is desired, and wrap in a single-element tuple `[T] extends [U] ? X : Y` to suppress distribution for exact union checks (`IsNever<T>`, `Equals`).
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-003_statecharts_ts_reactivity.md lines 29-42.

## 3. Fine-Grained Push-Pull Signals DAG vs React Fiber Lanes
- **Glitch-Free Push-Pull Signal DAGs:** Propagate writes via lightweight monotonic version/generation dirty-marking (`Push`), then evaluate `Computed`/`Effect` nodes lazily in topological order (`Pull`) so diamond dependencies never observe intermediate inconsistent state and unchanged values short-circuit.
- **Interruptible Fiber Tree & Bitwise Lanes:** When building on React Concurrent rendering, isolate urgent interactions in `SyncLane` / `InputContinuousLane` and wrap expensive non-urgent tree transitions in `TransitionLane` (`startTransition`) so the doubly-linked `FiberNode` (`child`, `sibling`, `return`) work loop can yield between frames without blocking input.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-003_statecharts_ts_reactivity.md lines 44-58.
