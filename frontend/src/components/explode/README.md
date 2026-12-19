# ClearScope — "The Exploded Prompt" (`/`)

Unified responsive prompt explorer (`/` with full-page scrollable layout on mobile, landscape phones, and tablets `< 900px` wide or `< 600px` tall, and an interactive spatial canvas on desktop `>= 900×600`). Reuses `frontend/src/lib/landingAnalyzer.js`, `frontend/src/lib/slots.js`, and `frontend/src/lib/rescanLocal.js` for dynamic word extraction, `VAGUE`/`CLEAR` + category classification, adaptive universal + project-type checklist tracking, multi-turn client-reply re-scanning, Hinglish support, printable PDF briefs, and one-click follow-up drafts.

## 1. State Machine

Defined in `frontend/src/components/explode/explodeConfig.js` (`EXPLODE_STATES`):

```text
idle
  └─(Analyse)──────────► exploding ──► exploded ◄───┐
                            ▲             │         │
  ┌─(Dock click)────────────│─────────────┤         │
  │                         │             ▼         │
reassembling ──► idle       │      (Click / Enter)  │
                            │             │         │
                            │          zooming      │
                            │             │         │
                            │             ▼         │
                            │       focused(id)     │
                            │       │   ▲   │       │
                            │ (Prev/Next)   │(Zoom out / Esc)
                            │               ▼       │
                            │          zoomingOut ──┘
                            │             │
                            │    (Generate brief)
                            │             ▼
                            │         collapsing
                            │             │
                            └─(Back)── brief
```

- **Input locking:** `isExplodeTransitioning(phase)` blocks all click and keyboard transition triggers during `exploding`, `zooming`, `zoomingOut`, `collapsing`, and `reassembling` so animations can never double-trigger.
- **Hover** is purely cosmetic inside `exploded`: scales the hovered part (`1.08`), tightens its corner brackets, dims other parts to `35%`, draws an SVG leader line to a smart-placed callout card, and updates the bottom-left HUD telemetry readout.
- **Keyboard & Backdrop:** `Tab` navigates parts, `Enter` zooms in, `Esc` or clicking/tapping blank space outside the Focus panel (or desktop Brief modal) returns to the exploded view, `ArrowLeft` / `ArrowRight` hops neighbors while focused, and `Ctrl/Cmd + Enter` triggers `Analyse` from the start bar.
- **`prefers-reduced-motion`:** skips part flights and camera zoom sweeps, cross-fades cleanly between states, and disables idle floating drift.

## 2. Timing & Easing Constants

All animation timings live at the top of `frontend/src/components/explode/explodeConfig.js`:

| Constant | Value | Role |
| :--- | :--- | :--- |
| `EXPLODE_TIME` | `1.1s` | Prompt bar breaks apart into floating parts (`back.out(1.25)`) |
| `STAGGER_TIME` | `0.042s` | Per-part stagger wave during explode |
| `LINE_DRAW_TIME` | `0.65s` | SVG `stroke-dashoffset` draw-in for dashed arcs & dock tethers |
| `ZOOM_TIME` | `0.8s` | Single-stage camera zoom into clicked part (`power3.inOut`) |
| `ZOOM_OUT_TIME` | `0.72s` | Camera zoom-out back to full exploded canvas (`power3.inOut`) |
| `COLLAPSE_TIME` | `0.78s` | All parts collapse inward into the Project Brief card (`power3.inOut`) |
| `REASSEMBLE_TIME` | `0.72s` | Dock click pulls parts back into the centered prompt bar |

## 3. Exploded Layout Computation (`explodeLayout.js`)

1. **Dynamic Layout & Word Cap (`MAX_WORD_PARTS = 6` + active baseline/domain slots):** Extracts up to 6 word parts from the live prompt (prioritizing `VAGUE` terms first, restored to original reading order) plus active universal and selected project-type baseline slots (`Scope`, `Timeline`, `Content & assets`, `Definition of done`, `Budget`, and domain slots).
2. **Initial Technical Scatter:**
   - Word parts seed along a left-to-right alternating central arc so reading-order dashed arcs flow cleanly without tangled crossings.
   - Baseline parts seed along a balanced 5-point outer elliptical ring positioned clear of the 4 HUD corners.
3. **Overlap-Free Relaxation:**
   - Computes explicit rectangular HUD exclusion zones (top-left logo/terminal, top-right counters, right-edge vertical clarity gauge, bottom-left hover readout, bottom-right brief CTA, and bottom-center dock).
   - Runs 72 deterministic AABB separation + obstacle-push + playfield-clamping iterations with `24px × 22px` inter-part padding.
   - Recomputes automatically whenever part count or viewport dimensions change.
4. **60fps Idle Float:**
   - A single `requestAnimationFrame` loop updates only `transform: translate3d(dx, dy, 0)` (`3–6px` amplitude) on each part's inner drift wrapper and pauses automatically when `document.hidden` is true, when hovered, when focused, or under `prefers-reduced-motion`.

