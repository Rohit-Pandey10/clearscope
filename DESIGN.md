# ClearScope — Design System & UI Specification

**Direction:** Technical Spec Instrument  
**Core Principle:** ClearScope turns messy project briefs into engineering specifications. The interface feels like a precision drafting instrument: dry, architectural, and unambiguous.

---

## 1. Anti-AI-Slop Rules (Non-Negotiable)

1. **Zero Colored Status Badges:** Never use tinted green, orange, yellow, or red pill backgrounds for status labels or risk levels.
2. **No `rounded-full` Pills:** Ban pill-shaped buttons, tags, and chips across the entire app. Use sharp technical corners (`2px`–`4px`) everywhere.
3. **No Pulsing AI Indicators:** No animated dots in static chrome. Show plain monospaced status text (`STATUS: ANALYZING`) only while an API request is actively in flight.
4. **No Fake Window Chrome:** Never put decorative macOS traffic lights on playgrounds or preview cards.
5. **No Decorative Icon Clutter:** Avoid colored icon-in-box badges on card headers. Use numbered monospaced indices (`01 //`, `02 //`, `03 //`) to establish hierarchy.
6. **Single-Source Metadata:** Display version (`v1.0.4`) and repo link (`Rohit-Pandey10/clearscope`) once in quiet chrome, never repeated across hero eyebrows, headers, and dropdowns simultaneously.

---

## 2. Color System

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#0B0D10` | Main application background |
| `--bg-surface` | `#111418` | Cards, panels, sidebar |
| `--bg-elevated` | `#161A20` | Input fields, code/spec preview boxes |
| `--border-subtle` | `#22262E` | Primary 1px structural hairlines & dividers |
| `--border-strong` | `#323844` | Active inputs, hover borders, secondary buttons |
| `--text-primary` | `#F3F4F6` | Headings, primary copy, active nav items |
| `--text-secondary` | `#9CA3AF` | Descriptions, questions, inactive nav items |
| `--text-muted` | `#6B7280` | Monospaced metadata, indices, resolved states |
| `--accent-primary` | `#F97316` | Primary CTAs, active sidebar rail, progress bar |
| `--accent-hover` | `#EA580C` | Hover state for primary CTAs |

**Color Discipline:** If an element is not a primary action, active sidebar rail, or the progress bar, it stays monochrome slate/white.

---

## 3. Typography

Locked to **2 font families** and **3 weights (400, 500, 600)** — no `font-bold` (700) or `font-extrabold` (800) inside dashboard views:

- **UI & Prose (`--font-sans`):** `IBM Plex Sans` (400, 500, 600)
- **Metadata, Indices & Specs (`--font-mono`):** `IBM Plex Mono` (400, 500)

---

## 4. Component Patterns

- **Numbered Section Panels:** `rounded-[4px]`, `1px` border (`#22262E`), `bg-[#111418]`, ruled header bar (`01 // PROJECT BRIEF`, `12px` uppercase mono).
- **Sample Presets:** Inline slash-separated text strip (`Samples: ClearScope / One-liner / Landing page / Hinglish`).
- **Clarifying Questions:** Stacked inside `02 // CLARIFYING QUESTIONS & REQUIREMENTS DIALOGUE`, separated by `1px` rules (`divide-y divide-[#22262E]`), with plain uppercase mono status top-right (`RESOLVED: ADDED TO AUTH SCOPE`).
- **Ambiguity & Gap Summary:** 3-column monospaced ruled key-value ledger (`[RATE LIMITING] | MED RISK | - Add Redis caching`).
- **Scope Clarity Metrics:** Crisp `32px` tabular figure (`88%`), no decorative rings, followed by 3 compact mono key-value lines (`METRIC`, `DELTA`, `STATUS`).
