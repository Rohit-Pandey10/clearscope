# ClearScope — Design System & UI Specification

**Direction:** Calm Request Clarity Workspace  
**Core Principle:** ClearScope turns vague client messages and project requests into clear decisions. Every requirement is traced back to the exact words that started it, presented in a calm, approachable dark workspace anyone on a team can read immediately.

---

## 1. Visual & Tone Principles

1. **Human-First Language:** Avoid developer jargon, numbered `01 //` terminal headers, and stats-heavy KPI walls. Use plain, direct labels (`Confirmed`, `Unclear`, `Missing`, `Questions to clarify`, `Original client message`).
2. **Evidence Over Vanity Metrics:** Show what was said, what is vague, and what is missing—paired with its source quote—instead of decorative gauges or synthetic deltas.
3. **Calm Dark Surfaces:** Soft charcoal-obsidian layers with subtle 1px hairlines (`#222831`) and generous breathing room.
4. **Restrained Semantic Signals:** Use quiet status dots and soft translucent text highlights so users can scan Confirmed (emerald), Unclear (amber), and Missing (coral) at a glance.

---

## 2. Color System

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#0B0E11` | Main page & app canvas |
| `--bg-surface` | `#12161B` | Workspace panels, cards, sidebar |
| `--bg-elevated` | `#181D24` | Inputs, nested finding cards, active rows |
| `--border-subtle` | `#222831` | 1px card & pane borders |
| `--border-strong` | `#303844` | Hover borders, secondary buttons, active inputs |
| `--text-primary` | `#F2F4F7` | Headings, client messages, primary labels |
| `--text-secondary` | `#9AA4B2` | Descriptions, questions, inactive nav |
| `--text-muted` | `#6B7584` | Timestamps, helper captions, source quotes |
| `--accent-primary` | `#6EC4B4` | Primary CTAs, brand mark, hero highlight, active indicators |
| `--accent-hover` | `#5DB5A4` | Hover state for primary mint CTAs |
| `--status-confirmed` | `#34D399` | Confirmed requirements, Analyzed status, System Online |
| `--status-unclear` | `#F59E0B` | Unclear wording, Pending review |
| `--status-missing` | `#F87171` | Missing details requiring follow-up |

---

## 3. Typography

- **Primary UI & Headings (`--font-sans`):** `Plus Jakarta Sans`, `Inter`, `-apple-system`, `sans-serif` (400, 500, 600, 700)
- **Subtle Code / Markdown Preview (`--font-mono`):** `JetBrains Mono`, `ui-monospace`, `monospace` (used only inside raw Markdown export previews)

---

## 4. Layout & Component Patterns

- **Gentle Radii:** `8px` for buttons, inputs, and status chips; `12px` for cards and workspace panes; `16px` for the hero workspace showcase.
- **Hero Showcase:** Full-width dark workspace window (`Inbox`, `Requests`, `Briefs`, `History` sidebar + clickable `Requests` list + detail pane with `Original client message` highlights, 3-column `Findings` cards, and `Questions to clarify`).
- **Workspace Split View:** Request queue & message input paired with live Confirmed / Unclear / Missing findings cards and plain-English clarification prompts.
