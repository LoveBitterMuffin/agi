# RAW-2026-005: Fitts-MacKenzie Law, Hick-Hyman Entropy, Gibson vs Norman & W3C WCAG 2.2 / ARIA

- **Date:** 2026-12-01
- **Type:** Verified Cognitive Ergonomics, Interaction Design & Accessibility Reference (Stage 5 Research)
- **Sources:**
  - Paul M. Fitts (1954): *The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement*, J. Exp. Psychol. 47(6)
  - I. Scott MacKenzie (1989/1992): *Fitts' Law as a Research and Design Tool in Human-Computer Interaction*, HCI 7(1); ISO 9241-9 / ISO 9241-411
  - W. E. Hick (1952) & Ray Hyman (1953): *On the Rate of Gain of Information* & *Stimulus Information as a Determinant of Reaction Time*
  - James J. Gibson (1977/1979): *The Ecological Approach to Visual Perception* & Don Norman (1988/2013): *The Design of Everyday Things* (Revised & Expanded)
  - W3C Web Content Accessibility Guidelines (WCAG) 2.2 (`2.5.8`, `2.5.5`, `2.4.11`, `2.4.12`) & W3C *Using ARIA* (First Rule of ARIA)

## 1. Fitts' Law (1954) & MacKenzie Shannon Formulation (1989/1992)

1. **Original Fitts Formulation vs. MacKenzie Shannon Formulation:**
   - **Original Fitts (1954):** Defines Index of Difficulty ($\text{ID}$, in bits) for target distance (amplitude) $D$ (or $A$) and target width $W$ along the movement axis:
     $$\text{ID}_{\text{Fitts}} = \log_2\left(\frac{2D}{W}\right)$$
     Problem: When $D < W/2$, $\text{ID}_{\text{Fitts}} < 0$ (physically nonsensical negative difficulty bits).
   - **MacKenzie Shannon Formulation (1989/1992):** Grounded directly in Shannon's Theorem 17 channel capacity ($C = B \log_2(S/N + 1)$):
     $$\text{ID} = \log_2\left(\frac{D}{W} + 1\right) \quad [\text{bits}]$$
     Guarantees $\text{ID} \ge 0$ for all $D \ge 0, W > 0$, eliminates negative IDs at short distances/large targets, and yields a tighter linear regression fit ($R^2$) across pointing devices.
2. **Movement Time & Throughput:**
   - **Linear Movement Time Model:**
     $$MT = a + b \cdot \text{ID} = a + b \cdot \log_2\left(\frac{D}{W} + 1\right)$$
     where $a$ is non-informational intercept (start/stop/device latency, s or ms) and $b = 1/\text{IP}$ is slope (s/bit; reciprocal of Index of Performance).
   - **Throughput ($TP$, ISO 9241-9 / 9241-411):** Combines speed and accuracy into a single device/UI efficiency metric in bits per second ($\text{bps}$):
     $$TP = \frac{\text{ID}}{MT} \quad (\text{or } TP = \frac{\text{ID}_e}{MT} \text{ using effective width } W_e = 4.133 \cdot SD_x)$$
3. **Design Consequences:** Increasing $W$ (within ergonomic bounds) or reducing travel distance $D$ (context menus, sticky toolbars, screen-edge/corner pinning where effective $W \to \infty$) lowers $\text{ID}$ and reduces pointing time and overshoot errors.

## 2. Hick–Hyman Law (1952/1953) & Information Entropy

1. **Equally Probable Alternatives (Hick, 1952):**
   - For $n$ equiprobable stimulus-response choices, choice reaction time $RT$ scales logarithmically:
     $$RT = a + b \cdot \log_2(n + 1)$$
     where $a$ is base sensory-motor latency, $b$ is information-processing rate slope ($\approx 150\text{ ms/bit}$ in classic tasks), and $+1$ accounts for uncertainty over whether to respond at all.
2. **Unequal Frequencies & Hyman Information Entropy (Hyman, 1953):**
   - When choices occur with unequal probabilities $p_i$ ($\sum_{i=1}^n p_i = 1$), reaction time tracks transmitted Shannon entropy $H$ (bits):
     $$H = \sum_{i=1}^n p_i \log_2\left(\frac{1}{p_i}\right) = -\sum_{i=1}^n p_i \log_2(p_i), \qquad RT = a + b \cdot H$$
   - Because $H \le \log_2(n)$ with equality only when all $p_i = 1/n$, surfacing high-frequency primary actions ($p_1 \gg p_k$) lowers entropy $H$ and speeds selection compared to flat, unweighted lists.
3. **Chunking & Boundary Conditions:**
   - Hick–Hyman governs *unfamiliar or unlearned* visual search / choice selection; progressive disclosure, categorized menu hierarchies, and clear visual weighting reduce active $H$ per decision step, whereas over-fragmenting frequent actions into deep trees trades search entropy for navigation depth ($MT$).

## 3. Gibson (1977) Affordances vs. Norman (1988/2013) Signifiers

1. **Gibson's Ecological Affordance (1977/1979):**
   - An **affordance** is a relational action possibility between an actor's capabilities and an object/environment's physical properties (e.g., a rigid flat surface affords sitting or support).
   - Crucial property: Affordances exist objectively **independent of perception** — an affordance can be hidden or invisible if the actor does not perceive it.
2. **Norman's Perceived Affordance & Signifier (1988/2013):**
   - In *The Design of Everyday Things* (2013 rev.), Don Norman separated **affordances** (what actions are possible) from **signifiers** (any mark, sound, label, cursor change, elevation, or visual cue that communicates *where* and *how* an action can occur).
   - **Flat-Screen Imperative:** Digital displays lack physical depth and tactile resistance; therefore, users rely primarily on **signifiers** (button borders/elevation, focus rings, underlined links, chevrons, microcopy, hover/active states). Ambiguous or absent signifiers ("mystery-meat navigation") hide real affordances and cause interaction failure.

## 4. W3C WCAG 2.2 & First Rule of ARIA

1. **Target Size — `2.5.8 Target Size (Minimum)` (Level AA) & `2.5.5 Target Size (Enhanced)` (Level AAA):**
   - **`2.5.8` (AA):** Interactive pointer targets must be at least **$24 \times 24\text{ CSS px}$**, OR if smaller, positioned so a $24\text{ CSS px}$ diameter circle centered on the target's bounding box does not intersect any other target or its $24\text{ px}$ circle (exceptions: inline text links, user-agent defaults, equivalent control $\ge 24\times 24$, or essential presentation).
   - **`2.5.5` (AAA):** Pointer targets must be at least **$44 \times 44\text{ CSS px}$** (touch/motor accessibility optimum).
2. **Focus Visibility & Occlusion — `2.4.11 Focus Not Obscured (Minimum)` (Level AA) & `2.4.12` (Level AAA):**
   - **`2.4.11` (AA):** When a UI component receives keyboard focus, the component is **not entirely hidden** by author-created content (sticky headers, sticky footers, cookie banners, non-modal drawers). Enforce via CSS `scroll-padding-top` / `scroll-padding-bottom` matching sticky chrome heights.
   - **`2.4.12` (AAA):** No part of the focused component is hidden by author-created content.
3. **First Rule of ARIA (W3C *Using ARIA*):**
   - *"If you can use a native HTML element or attribute with the semantics and behavior you require already built in, instead of re-purposing an element and adding an ARIA role, state or property to make it accessible, then do so."*
   - Native elements (`<button>`, `<a href>`, `<input>`, `<select>`, `<dialog>`) provide keyboard activation (`Enter`/`Space`), focusability (`tabindex`), and accessibility tree mapping natively; reserve `role="..."` and `aria-*` for custom composite widgets (tabs, comboboxes, treegrids) lacking native HTML equivalents.
