---
name: "ClearScope Design System"
description: "Dark, precision developer-tool design system for ClearScope, built around a single traveling glass prompt tile on a #0A0A0A canvas with #F07030 orange accents."
---

## Overview

ClearScope is a developer-grade clarity tool that transforms vague client messages into traceable, structured project briefs. Its visual language draws from **Linear**, **Vercel**, and **Raycast**: a near-black `#0A0A0A` canvas, crisp `1px` `#2A2A2A` structural hairlines, high-contrast typography with tight-tracked sans-serif headlines, editorial serif italics for raw client quotes, and monospaced labels for motion specs and metadata. A single vibrant orange accent (`#F07030`) acts as the signal for ambiguity, active focus, and transformation.

## Colors

The palette is anchored on near-black `#0A0A0A` surfaces to eliminate halation while giving the traveling glass Prompt Tile (`#141414` at 85% opacity) clear separation. Orange (`#F07030`) is reserved exclusively for ambiguity signals, connector lines, active states, and primary CTAs, paired with `#0A0A0A` foreground text for crisp contrast.

```yaml
colors:
  primary: "#F07030"
  on-primary: "#0A0A0A"
  primary-container: "#360F00"
  on-primary-container: "#FFDBCD"
  surface: "#0A0A0A"
  on-surface: "#F5F5F5"
  surface-container: "#141414"
  on-surface-container: "#F5F5F5"
  surface-container-high: "#1C1C1C"
  on-surface-container-high: "#FFFFFF"
  surface-variant: "#1A1A1A"
  on-surface-variant: "#A1A1AA"
  outline: "#2A2A2A"
  outline-variant: "#1F1F1F"
  success: "#22C55E"
  on-success: "#052E16"
  success-container: "#0B2918"
  on-success-container: "#86EFAC"
  warning: "#F07030"
  on-warning: "#0A0A0A"
  error: "#EF4444"
  on-error: "#0A0A0A"
  error-container: "#2A1215"
  on-error-container: "#FCA5A5"
```

## Typography

A three-voice typographic system separates UI chrome, client voice, and technical metadata: **Inter** for tight-tracked headlines and crisp UI copy, **Crimson Pro** (italic) for authentic client quotes inside the Prompt Tile, and **Fragment Mono** for labels, motion specs, and step counters.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 64px
    fontWeight: 700
    lineHeight: 68px
    letterSpacing: -2.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -1.0px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -1.5px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.8px
  headline-md:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.75px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.4px
  quote-lg:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: -0.2px
  quote-md:
    fontFamily: "Crimson Pro"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: -0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Fragment Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-xs:
    fontFamily: "Fragment Mono"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

Desktop (`1440px`) uses a centered `1200px` max-width grid with generous vertical section rhythm (`120px`+ between story frames) and a dedicated right-edge vertical progress rail. Mobile (`390px`) collapses to a single-column layout with `16px` horizontal gutters, pinning the Prompt Tile as a compact top bar while questions and status tiles stack cleanly beneath it.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 32px
```

## Elevation & Depth

Depth is achieved through subtle tonal contrast (`#0A0A0A` canvas vs. `#141414` glass cards), `1px` `#2A2A2A` borders, backdrop blur (`16px`), and a soft ambient orange radial glow (`rgba(240, 112, 48, 0.14)`) that tracks behind the Prompt Tile. Unfocused background layers use subtle depth blur rather than heavy drop shadows.

## Shapes

The signature Prompt Tile uses a `20px` (`rounded-tile`) radius to feel tactile and distinct from standard `12px` (`rounded-md`) question bubbles and `8px` (`rounded`) status chips.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  tile: 20px
  full: 9999px
```

## Motion & Micro-interaction

Scroll-scrubbed choreography drives the entire narrative. Transitions use smooth cubic-bezier curves with a subtle overshoot (`cubic-bezier(0.22, 1.12, 0.36, 1)`) when the Prompt Tile docks into a new position. All motion respects `prefers-reduced-motion: reduce` by falling back to clean opacity crossfades.

```yaml
motion:
  tile-dock:
    duration: 650ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1.12, 0.36, 1)
  word-trace:
    duration: 400ms
    delay: 80ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  bubble-grow:
    duration: 450ms
    delay: 120ms
    timingFunction: cubic-bezier(0.22, 1.15, 0.36, 1)
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

Direct, architectural, and free of marketing fluff. Every label names the exact artifact or action (`Analyse`, `Copy Brief`, `Download .md`, `Share`). Sentence case is used for headings and questions; uppercase or monospace is reserved for step markers and motion specifications.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
