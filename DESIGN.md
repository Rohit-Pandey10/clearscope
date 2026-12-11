# ClearScope — Design System & UI Specification

**Direction:** Calm Black & Orange Clarity Workspace  
**Core Principle:** ClearScope turns vague client messages into clear decisions. Every requirement is traced back to the exact words that started it, using warm off-white ink on near-black surfaces with orange (`#FF6A1A`) as the single focused accent.

---

## 1. Visual & Tone Principles

1. **Human-First Language:** Plain, direct sentences (`1 detail is clear, 2 are vague, and 3 haven't been mentioned yet`) instead of synthetic percentages or telemetry walls.
2. **Shape + Color Markers (No Green/Red Pills):**
   - **Stated clearly:** Plain solid underline (`#F3EFE8`).
   - **Vague wording:** Soft orange highlight (`rgba(255, 106, 26, 0.22)`) with wavy orange underline (`#FF6A1A`).
   - **Open / Missing:** Thin orange left bar (`border-l-2 border-[#FF6A1A]`) and plain text (`Not mentioned yet`).
3. **Reduced Clutter:** Show only real findings, editable questions, and editable brief sections—never invented metrics or mock integrations.

---

## 2. Color System

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-ground` | `#0A0A0A` | Main page & app canvas |
| `--bg-panel` | `#131313` | Workspace panels, cards, sidebar |
| `--bg-raised` | `#1C1C1C` | Inputs, nested cards, active rows |
| `--border-rule` | `#2B2B2B` | 1px card & pane borders |
| `--border-strong` | `#3D3D3D` | Hover borders, secondary buttons |
| `--text-ink` | `#F3EFE8` | Headings, client messages, primary labels |
| `--text-soft` | `#A39E96` | Descriptions, questions, inactive nav |
| `--text-muted` | `#757068` | Timestamps, helper captions, source quotes |
| `--accent` | `#FF6A1A` | Primary CTAs, brand mark, hero highlight, vague markers |
| `--accent-hover` | `#FF8240` | Hover state for primary orange CTAs |

---

## 3. Typography

- **UI & Headings (`--font-sans`):** `ui-sans-serif`, `system-ui`, `-apple-system`, `Segoe UI`, `Roboto`, `sans-serif`
- **Client Messages & Editorial Quotes (`--font-serif`):** `Charter`, `Iowan Old Style`, `Palatino Linotype`, `Georgia`, `serif`
- **Markdown Preview (`--font-mono`):** `ui-monospace`, `SFMono-Regular`, `Menlo`, `monospace`
