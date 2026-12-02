# RAW-2026-010: Design, Typography & Colorimetry Mathematical Foundations

- **Date:** 2026-12-01
- **Type:** Verified Academic & Specification Reference (Stage 1 Research)
- **Sources:**
  - Björn Ottosson (2020), *A perceptual color space for image processing* (OKLab / OKLCH)
  - Andrew Somers / Myndex (W3C / APCA 0.98G-4g), *Accessible Perceptual Contrast Algorithm*
  - Robert Bringhurst, *The Elements of Typographic Style*
  - Josef Müller-Brockmann, *Grid Systems in Graphic Design*

## 1. OKLab & OKLCH Perceptual Color Space (Ottosson, 2020)

OKLab maps D65 linear sRGB into a perceptually uniform $L, a, b$ opponent space so equal Euclidean steps correspond to uniform perceived lightness and hue transitions without the hue-shift artifacts of HSL or CIELAB blue-purple skew.

### 1.1 sRGB Linearization (IEC 61966-2-1)
For normalized sRGB channel $c \in \{R, G, B\} \subseteq [0, 1]$:
$$c_{\text{lin}} = \begin{cases} c / 12.92 & \text{if } c \le 0.04045 \\ \left(\frac{c + 0.055}{1.055}\right)^{2.4} & \text{if } c > 0.04045 \end{cases}$$

### 1.2 Linear sRGB to Cone Response ($M_1$)
$$\begin{pmatrix} l \\ m \\ s \end{pmatrix} = M_1 \begin{pmatrix} R_{\text{lin}} \\ G_{\text{lin}} \\ B_{\text{lin}} \end{pmatrix}, \quad M_1 = \begin{pmatrix} 0.4122214708 & 0.5363325363 & 0.0514459929 \\ 0.2119034982 & 0.6806995451 & 0.1073969566 \\ 0.0883024619 & 0.2817188376 & 0.6299787005 \end{pmatrix}$$

### 1.3 Cube-Root Cone Non-Linearity
Sign-preserving compression accommodates out-of-gamut linear coordinates:
$$l' = |l|^{1/3} \cdot \operatorname{sign}(l), \quad m' = |m|^{1/3} \cdot \operatorname{sign}(m), \quad s' = |s|^{1/3} \cdot \operatorname{sign}(s)$$

### 1.4 Compressed Cone Response to OKLab ($M_2$)
$$\begin{pmatrix} L_{ok} \\ a_{ok} \\ b_{ok} \end{pmatrix} = M_2 \begin{pmatrix} l' \\ m' \\ s' \end{pmatrix}, \quad M_2 = \begin{pmatrix} 0.2104542553 & 0.7936177850 & -0.0040720468 \\ 1.9779984951 & -2.4285922050 & 0.4505937099 \\ 0.0259040371 & 0.7827717662 & -0.8086757660 \end{pmatrix}$$

### 1.5 Cylindrical OKLCH Conversion
$$C = \sqrt{a_{ok}^2 + b_{ok}^2}, \quad h = \operatorname{atan2}(b_{ok}, a_{ok}) \cdot \frac{180}{\pi} \pmod{360^\circ}$$
- $L_{ok} \in [0, 1]$ represents perceptual lightness (0% black to 100% D65 white).
- $C \ge 0$ represents perceptual chroma (0 on the neutral gray axis).
- $h \in [0^\circ, 360^\circ)$ represents perceptual hue angle.

## 2. APCA 0.98G-4g Perceptual Contrast (Somers / Myndex)

APCA replaces symmetric WCAG 2.x luminance ratios with a polarity-sensitive perceptual contrast metric (`Lc`) tuned for spatial frequency and dark-adaptation effects.

### 2.1 sRGB Display Luminance & Near-Black Soft Clamp
1. Linearize each normalized sRGB channel $c \in [0, 1]$ with exponent `2.4`:
   $$Y = 0.2126729 \cdot R^{2.4} + 0.7151522 \cdot G^{2.4} + 0.0721750 \cdot B^{2.4}$$
2. Apply near-black flare soft clamp when $Y < 0.022$ (`blkThrs = 0.022`, `blkClmp = 1.414`):
   $$Y \leftarrow Y + (0.022 - Y)^{1.414} \quad \text{for } Y < 0.022$$

### 2.2 Polarity-Aware Power Exponents & `Lc` Scaling
Let $Y_{\text{bg}}$ be background luminance and $Y_{\text{txt}}$ be foreground text luminance (`scale = 1.14`, `loClip = 0.1`, `offset = 0.027`, `deltaYmin = 0.0005`):
- **Dark text on light background** ($Y_{\text{bg}} > Y_{\text{txt}}$, `normBG = 0.56`, `normTXT = 0.57`):
  $$S_{\text{apc}} = \left( Y_{\text{bg}}^{0.56} - Y_{\text{txt}}^{0.57} \right) \cdot 1.14$$
- **Light text on dark background** ($Y_{\text{bg}} < Y_{\text{txt}}$, `revBG = 0.62`, `revTXT = 0.65`):
  $$S_{\text{apc}} = \left( Y_{\text{bg}}^{0.62} - Y_{\text{txt}}^{0.65} \right) \cdot 1.14$$
- **Low-contrast clamp & `Lc` output** (nominal `±108` scale, signed `+` BoW / `-` WoB):
  - If $|Y_{\text{bg}} - Y_{\text{txt}}| < 0.0005$ or $|S_{\text{apc}}| < 0.1$, then $L_c = 0$.
  - Otherwise $L_c = 100 \cdot (S_{\text{apc}} - 0.027 \cdot \operatorname{sign}(S_{\text{apc}}))$.

### 2.3 Reference Readability Thresholds (`|Lc|`)
- `|Lc| >= 90`: Preferred fluent body text.
- `|Lc| >= 75`: Minimum small UI / body text.
- `|Lc| >= 60`: Minimum large/medium content text.
- `|Lc| >= 45`: Minimum display headlines and non-text UI indicators.

## 3. Typography & Swiss Grid Mathematics (Bringhurst, Müller-Brockmann)

### 3.1 Measure & Modular Typographic Scale (Bringhurst)
- **Optimal Measure (Line Length):** Constrain single-column prose to `45–75` characters per line; `66` characters is the empirical center for sustained reading comfort.
- **Modular Scale:** Generate font sizes recursively from base body size $s_0$ and ratio $r$:
  $$s_n = s_0 \cdot r^n, \quad n \in \mathbb{Z}$$
  Standard harmonic ratios: `1.25` (Major Third, dense UI), `1.333` (Perfect Fourth, editorial), `1.414` (Augmented Fourth, expressive), `1.618` (Golden Ratio, display/focal splits).

### 3.2 Baseline Rhythm & Swiss Column-Gutter Matrix (Müller-Brockmann)
- **Vertical Rhythm Lock:** Every block height, margin, and line-height snaps to integer multiples of body leading:
  $$H_k = k \cdot L_{\text{body}}, \quad k \in \mathbb{Z}^+$$
  Combined with an `8px` spatial unit (e.g., $s_0 = 16\text{px}$, $L_{\text{body}} = 24\text{px} = 3 \times 8\text{px}$).
- **Column + Gutter Matrix:** For container width $W$, column count $N$, column width $w_c$, and gutter $g$:
  $$W = N \cdot w_c + (N - 1) \cdot g$$
  Grid fields span $m \cdot L_{\text{body}}$ vertically with inter-row gaps of $1 \cdot L_{\text{body}}$ (or $g$), guaranteeing cross-column baseline alignment.
