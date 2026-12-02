---
chapter_id: CH-013
version: 1.0.0
status: active
updated: 2026-12-01
---
# 013: Domain Graphics, Spatial Math, WebGPU/WGSL & SDF Raymarching

## 1. MVP Matrices & WebGL vs WebGPU NDC Z-Range
- **Enforce $[0, 1]$ NDC Depth in WebGPU Projections:** Multiply vertices in column-major order $v_{\text{clip}} = P \cdot V \cdot M \cdot v_{\text{local}}$ and construct WebGPU perspective matrices with $P_{33} = -\frac{f}{f-n},\ P_{34} = -\frac{fn}{f-n}$ ($z_{\text{ndc}} \in [0, 1]$), never reusing WebGL $[-1, 1]$ projections ($P_{33} = -\frac{f+n}{f-n},\ P_{34} = -\frac{2fn}{f-n}$) which clip the near frustum half.
- **Exploit $[0, 1]$ Depth for Reverse-Z Precision:** Map near $\mapsto 1$ and far $\mapsto 0$ in WebGPU depth buffers when rendering deep scenes to counteract floating-point precision collapse near the far plane.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-004_graphics_webgpu_sdf.md lines 11-24.

## 2. Unit Quaternions & SLERP Rotation Invariants
- **Store Orientations as Unit Quaternions ($S^3$), Not Euler Angles:** Represent 3D rotations as $q = \cos(\theta/2) + \sin(\theta/2)(u_x i + u_y j + u_z k)$ with sandwich product $v' = q v q^{-1}$ ($q^{-1} = q^*$) to guarantee gimbal lock immunity across $SO(3)$ double-cover ($q \equiv -q$) and preserve orthogonality via simple normalization.
- **Always Apply Hemisphere Check & Small-Angle NLERP Fallback in SLERP:** When interpolating $q_0 \to q_1$, negate $q_1$ if $q_0 \cdot q_1 < 0$ to enforce shortest-arc traversal ($\Omega \le \pi/2$), and fall back to normalized linear interpolation when $q_0 \cdot q_1 \to 1$ to prevent $\sin\Omega$ division-by-zero instability.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-004_graphics_webgpu_sdf.md lines 26-42.

## 3. Signed Distance Fields (Inigo Quilez) & Sphere Tracing
- **Use Exact Analytical Primitives & Polynomial `smin`:** Compute exact interior/exterior box distances via `sdBox` (`length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0)`) and $C^1$-smooth organic unions via quadratic polynomial `smin` ($h = \text{clamp}(0.5 + 0.5(b-a)/k, 0, 1)$, $\text{mix}(b,a,h) - k h(1-h)$).
- **Bound Sphere Tracing & Compute Normals with 4-Tap Tetrahedra:** Cap raymarching steps ($i < N_{\max}$), scale steps ($\alpha < 1$) on non-Lipschitz-1 domain warps, and evaluate surface normals with the 4-tap tetrahedral finite-difference kernel ($\sum_{i=1}^4 \mathbf{k}_i f(\mathbf{p} + \epsilon \mathbf{k}_i)$) instead of 6-tap central differences.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-004_graphics_webgpu_sdf.md lines 44-67.

## 4. WebGPU & WGSL Explicit Pipeline Architecture
- **Pre-Bake Immutable Pipelines & Frequency-Tiered `GPUBindGroup`s:** Encapsulate shaders, vertex layouts, and depth/blend states into immutable `GPURenderPipeline` / `GPUComputePipeline` objects and partition `GPUBindGroup` descriptors by update frequency (frame, material, instance) before recording `GPUCommandEncoder` command buffers.
- **Enforce Uniform Control Flow for `workgroupBarrier()`:** Partition `@compute @workgroup_size(x, y, z)` kernels around `var<workgroup>` shared memory and ensure every thread in the workgroup reaches `workgroupBarrier()` uniformly without divergent branching.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-004_graphics_webgpu_sdf.md lines 69-79.
