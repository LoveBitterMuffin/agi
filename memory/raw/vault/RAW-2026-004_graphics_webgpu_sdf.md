# RAW-2026-004: WebGL vs WebGPU Matrices, Unit Quaternions, Inigo Quilez SDFs & WGSL Pipelines

- **Date:** 2026-12-01
- **Type:** Verified 3D Graphics, Spatial Math & GPU Architecture Reference (Stage 4 Research)
- **Sources:**
  - W3C WebGPU & WGSL Specifications (NDC Coordinate System, `GPURenderPipeline`, `GPUComputePipeline`, `GPUBindGroup`, `workgroupBarrier`)
  - Khronos WebGL / OpenGL Projection Matrix Conventions & Real-Time Rendering
  - Ken Shoemake (1985): *Animating Rotation with Quaternion Curves*, SIGGRAPH '85
  - Inigo Quilez: *Distance Functions* (`sdBox`), *Smooth Minimum* (`smin`), *Sphere Tracing*, and *Normals for an SDF* (Tetrahedral 4-Tap Technique)

## 1. MVP Matrices & WebGL vs WebGPU NDC Z-Range

1. **MVP Transform Pipeline (Column-Vector Convention):**
   - Local vertex coordinates transform to homogeneous clip space via right-to-left matrix multiplication:
     $$v_{\text{clip}} = P \cdot V \cdot M \cdot v_{\text{local}}$$
     where $M$ maps local $\to$ world, $V$ maps world $\to$ view (camera space, typically right-handed looking down $-Z$), and $P$ maps view $\to$ clip space.
   - Normalized Device Coordinates (NDC) follow perspective division: $v_{\text{ndc}} = (x_{\text{clip}}/w_{\text{clip}},\, y_{\text{clip}}/w_{\text{clip}},\, z_{\text{clip}}/w_{\text{clip}})$ with $w_{\text{clip}} = -z_{\text{view}}$ for standard right-handed perspective projection ($0 < n < f$).
   - WGSL stores `mat4x4<f32>` in **column-major** order (`P * V * M * vec4<f32>(pos, 1.0)`).
2. **WebGL vs WebGPU NDC Depth Range (`z_ndc`):**
   - **WebGL / OpenGL NDC ($z \in [-1, 1]$):** Near plane $z_{\text{view}} = -n$ maps to $z_{\text{ndc}} = -1$; far plane $z_{\text{view}} = -f$ maps to $z_{\text{ndc}} = +1$:
     $$P_{33} = -\frac{f + n}{f - n}, \qquad P_{34} = -\frac{2fn}{f - n}$$
   - **WebGPU NDC ($z \in [0, 1]$):** Near plane $z_{\text{view}} = -n$ maps to $z_{\text{ndc}} = 0$; far plane $z_{\text{view}} = -f$ maps to $z_{\text{ndc}} = +1$ (matching Vulkan/Metal/D3D12 depth convention with $+Y$ up in WebGPU NDC):
     $$P_{33} = -\frac{f}{f - n}, \qquad P_{34} = -\frac{fn}{f - n}$$
   - **Precision Note:** Reusing a WebGL $[-1, 1]$ projection matrix in WebGPU clips the near half of the frustum ($z_{\text{ndc}} < 0$ is discarded). The $[0, 1]$ depth range also directly supports reverse-Z ($n \mapsto 1, f \mapsto 0$) for superior floating-point depth precision.

## 2. Unit Quaternions & Spherical Linear Interpolation (SLERP)

1. **Axis-Angle Representation & Rotation Sandwich:**
   - A unit quaternion representing rotation by angle $\theta$ around unit axis $\mathbf{u} = (u_x, u_y, u_z)$ ($\|\mathbf{u}\| = 1$) is:
     $$q = \cos\left(\frac{\theta}{2}\right) + \sin\left(\frac{\theta}{2}\right)(u_x i + u_y j + u_z k), \qquad \|q\| = 1 \in S^3$$
   - Rotating a 3D vector $\mathbf{v}$ embedded as a pure quaternion $v = (0, \mathbf{v})$ uses the sandwich product:
     $$v' = q v q^{-1}, \qquad q^{-1} = q^* = (w, -\mathbf{q}) \text{ (for unit } q\text{)}$$
2. **$SO(3)$ Double-Cover & Gimbal Lock Immunity:**
   - The unit 3-sphere $S^3$ forms a **2-to-1 double-cover** of the 3D rotation group $SO(3)$: antipodal quaternions $q$ and $-q$ produce identical sandwich rotations $q v q^* = (-q) v (-q)^*$.
   - Unlike 3-axis Euler angles, unit quaternions avoid coordinate singularities and **gimbal lock** (loss of a degree of freedom when pitch approaches $\pm 90^\circ$), and re-normalization ($q / \|q\|$) prevents matrix-drift shear.
3. **SLERP & Shortest-Path Hemisphere Check:**
   - Given unit quaternions $q_0, q_1$ and interpolation factor $t \in [0, 1]$:
     1. Compute dot product $d = q_0 \cdot q_1$.
     2. **Hemisphere check:** If $d < 0$, negate $q_1 \leftarrow -q_1$ and $d \leftarrow -d$ so interpolation follows the shorter great-circle arc ($\Omega \le \pi/2$) on $S^3$.
     3. If $d > 1 - \epsilon$ (e.g., $\epsilon = 5\times 10^{-4}$), use normalized linear interpolation $\text{normalize}((1-t)q_0 + t q_1)$ to avoid division by $\sin\Omega \approx 0$.
     4. Otherwise, with $\Omega = \arccos(\text{clamp}(d, -1, 1))$:
        $$\text{slerp}(q_0, q_1, t) = \frac{\sin((1 - t)\Omega)}{\sin\Omega}\, q_0 + \frac{\sin(t\Omega)}{\sin\Omega}\, q_1$$

## 3. Signed Distance Fields (Inigo Quilez)

1. **Exact Box Primitive (`sdBox`):**
   - For point `p` and half-extents `b` centered at the origin:
     ```glsl
     float sdBox(vec3 p, vec3 b) {
         vec3 q = abs(p) - b;
         return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
     }
     ```
   - Computes exact Euclidean distance outside (`length(max(q, 0.0))`) and exact negative signed distance inside (`min(max(q.x, max(q.y, q.z)), 0.0)`).
2. **Polynomial Smooth Minimum (`smin`):**
   - Quadratic $C^1$-continuous smooth union of distances $a, b$ with blend radius $k > 0$:
     ```glsl
     float smin(float a, float b, float k) {
         float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
         return mix(b, a, h) - k * h * (1.0 - h);
     }
     ```
3. **Sphere Tracing Loop:**
   - Advance ray $\mathbf{p}(t) = \mathbf{o} + t\mathbf{d}$ ($\|\mathbf{d}\| = 1$) via $t \leftarrow t + d(\mathbf{p}(t))$ over bounded steps $i \in [0, N_{\max})$ until surface hit ($d < \epsilon_{\text{hit}}$) or miss ($t > t_{\max}$). Non-Lipschitz-1 deformations (e.g., aggressive twist/scale) require conservative step scaling ($t \leftarrow t + \alpha \cdot d$, $\alpha < 1$) to avoid surface overstepping.
4. **4-Tap Tetrahedral Normal Gradient:**
   - Evaluates the surface normal at $\mathbf{p}$ in **4 SDF samples** (vs. 6 for central differences) along vertices of a regular tetrahedron $\mathbf{k}_1=(1,-1,-1),\ \mathbf{k}_2=(-1,-1,1),\ \mathbf{k}_3=(-1,1,-1),\ \mathbf{k}_4=(1,1,1)$:
     $$\mathbf{n}(\mathbf{p}) = \text{normalize}\!\left(\sum_{i=1}^{4} \mathbf{k}_i \, f(\mathbf{p} + \epsilon \mathbf{k}_i)\right)$$

## 4. WebGPU & WGSL Explicit Pipeline Architecture

1. **Immutable Pipelines vs WebGL Mutable State Machine:**
   - WebGL relies on a global mutable context state where draw-time state mismatches trigger opaque driver shader recompilations.
   - WebGPU pre-compiles immutable `GPURenderPipeline` and `GPUComputePipeline` objects encapsulating WGSL `GPUShaderModule` entry points, vertex layouts, blend/depth-stencil state, and `GPUPipelineLayout`, ensuring predictable frame times.
2. **Descriptor Sets (`GPUBindGroup`) & Command Encoding:**
   - Resources are grouped explicitly by update frequency via `GPUBindGroupLayout` and `GPUBindGroup` (`@group(g) @binding(b)`), separating per-frame camera uniforms, per-material textures/samplers, and per-object/instance storage buffers.
   - `GPUCommandEncoder` records render (`GPURenderPassEncoder`) and compute (`GPUComputePassEncoder`) passes into immutable `GPUCommandBuffer` instances via `finish()`, submitted explicitly with `device.queue.submit([...])`.
3. **Compute Shaders & Workgroup Synchronization:**
   - WGSL compute entry points declare `@compute @workgroup_size(x, y, z)` to define thread-group dimensions dispatched via `dispatchWorkgroups(gx, gy, gz)`.
   - Threads within a workgroup share fast on-chip `var<workgroup>` memory; all invocations in the workgroup must reach `workgroupBarrier()` in **uniform control flow** before reading shared writes across threads (`storageBarrier()` synchronizes storage buffer visibility).
