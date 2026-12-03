# Map of Content (MOC)

## Core Context & Logs
- [Index.md](Index.md) - Primary memory registry and SemVer chapter table
- [MEMORY.md](MEMORY.md) - L0 runtime memory entry index
- [project-conventions.md](project-conventions.md) - Git workflow, branding scope, security & test harness rules
- [tech-decisions.md](tech-decisions.md) - Architectural & SemVer technical decisions
- [feedback-history.md](feedback-history.md) - Durable corrective feedback history
- [user-preferences.md](user-preferences.md) - Durable user preferences
- [ActiveSprintLog.md](logs/ActiveSprintLog.md) - Current sprint state and constraints
- [CHANGELOG.md](logs/CHANGELOG.md) - Versioned milestone history
- [HarnessUpdateReport.md](logs/HarnessUpdateReport.md) - Historical harness synchronization report
- [RAW-2026-001_stress-test-audit.md](raw/vault/RAW-2026-001_stress-test-audit.md) - L1 baseline stress-test & documentation parity audit

## Wiki Chapters (L2)
- [000_overview.md](wiki/chapters/000_overview.md) - System overview and core contracts
- [010_domain_design_colorimetry.md](wiki/chapters/010_domain_design_colorimetry.md) - OKLab/OKLCH colorimetry, APCA 0.98G contrast, and Bringhurst/Müller-Brockmann grid math
- [011_domain_browser_rendering_inp.md](wiki/chapters/011_domain_browser_rendering_inp.md) - Chromium RenderingNG pipeline, WHATWG Event Loop, INP/LoAF latency model, and FSL prevention
- [012_domain_ui_formalisms_types_reactivity.md](wiki/chapters/012_domain_ui_formalisms_types_reactivity.md) - Harel Statecharts (OR/AND/H/H*), TypeScript variance & distributive types, and Push-Pull Signals DAG vs React Fiber Lanes
- [013_domain_graphics_webgpu_sdf.md](wiki/chapters/013_domain_graphics_webgpu_sdf.md) - WebGL [-1,1] vs WebGPU [0,1] NDC projection, Unit Quaternions & SLERP, Inigo Quilez SDFs (`sdBox`, `smin`, 4-tap normals), and WGSL explicit pipelines
- [014_domain_ux_cognitive_a11y.md](wiki/chapters/014_domain_ux_cognitive_a11y.md) - Fitts-MacKenzie Shannon pointing law, Hick-Hyman information entropy, Gibson affordances vs Norman signifiers, WCAG 2.2 (`2.5.8`/`2.5.5`/`2.4.11`) & First Rule of ARIA
- [015_domain_networks_browser_security.md](wiki/chapters/015_domain_networks_browser_security.md) - HTTP/2 vs HTTP/3 QUIC (RFC 9000/9114), TLS 1.3 (RFC 8446), CSP Level 3 `'strict-dynamic'` & Trusted Types, and OAuth 2.1 PKCE (`S256`) + BFF `HttpOnly` sessions
- [016_domain_compilers_bundlers_sourcemaps.md](wiki/chapters/016_domain_compilers_bundlers_sourcemaps.md) - ECMA-426 Source Map v3 Base64 VLQ deltas, ESM static tree-shaking (`sideEffects: false`, `/*#__PURE__*/`) & scope hoisting, and OXC/Rolldown `bumpalo` arena + zero-copy `&'a str` parallel internals
- [017_domain_editorial_ux_writing.md](wiki/chapters/017_domain_editorial_ux_writing.md) - NN/g eye-tracking scanning (F-shaped, Spotted, Layer-Cake, Inverted Pyramid), Kinneret Yifrah 3-step error/empty-state/CTA microcopy formulas, Orwell's 6 prose rules, Strunk's concision & anti-kantselyarit verb-driven syntax
- [018_domain_web_design_disciplines.md](wiki/chapters/018_domain_web_design_disciplines.md) - 9-layer web design & design system disciplines (W3C DTCG `$type`/`$value` 3-tier tokens, 8-state matrix, WCAG 2.2 AA norms, status/copy integrity, motion/CLS=0 media, >50-row grid virtualization, anti-dark-pattern privacy, CI/CD & Rule of Three governance)
- [019_domain_design_systems_enterprise.md](wiki/chapters/019_domain_design_systems_enterprise.md) - 9-layer Design System & Enterprise UI disciplines (W3C DTCG 3-tier tokens, Harel 8-state lifecycle & forms persistence, Focus Trap & DOM-removal focus recovery, INP/LoAF virtualization, anti-dark-pattern privacy & SemVer governance)
- [098_taste_canon.md](wiki/chapters/098_taste_canon.md) - Taste canon, aesthetic rules & RL signals
- [099_learnings.md](wiki/chapters/099_learnings.md) - Harness2 continuous learnings