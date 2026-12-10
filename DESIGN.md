# ClearScope — Design System & UI Specification (`DESIGN.md`)

> Industrial Dark Charcoal & Safety Orange • Hackathon Build v1.0.4 • `clearscope-eight.vercel.app`

---

## 1. Visual Direction & Core Philosophy

- **Aesthetic:** Grounded, developer-first, high-contrast engineering console (Linear / Vercel / Raycast caliber). Zero purple/blue gradients, zero decorative floating shadows, zero AI slop.
- **Hierarchy:** Surfaces separate by 1px crisp borders (`#242A35`) and one-tone surface steps (`#0A0C10` canvas → `#14171E` panels → `#0A0C10` recessed code/input wells).
- **Color Discipline:** Safety Orange (`#FF5500`) is reserved strictly for primary actions, active navigation indicators, clarity/radar data, and high-priority risk cues. Semantic green (`#10B981`) and amber (`#D97706`) are used only for status pills and risk matrices—always paired with explicit text labels, never color alone.

---

## 2. Color Tokens

| Token | Purpose | Hex | Tailwind Class |
| :--- | :--- | :--- | :--- |
| Canvas / Background | App base canvas, sidebar | `#0A0C10` | `bg-[#0A0C10]` |
| Panel / Surface | Cards, modals, top controls | `#14171E` | `bg-[#14171E]` |
| Recessed Well | Textareas, code blocks, answered wells | `#0A0C10` | `bg-[#0A0C10]` |
| Border / Stroke | 1px subtle container borders | `#242A35` | `border-[#242A35]` |
| Border Hover | Hovered inputs & cards | `#373E4D` | `border-[#373E4D]` |
| Primary Accent | CTAs, active nav bar, chart stroke | `#FF5500` | `bg-[#FF5500]` / `text-[#FF5500]` |
| Primary Hover | Hover state on CTAs | `#E04B00` | `hover:bg-[#E04B00]` |
| Warning / Medium Risk | Medium risk, warning pills | `#D97706` | `text-[#D97706]` / `border-[#D97706]/30` |
| Success / Resolved | Completed items, verified states | `#10B981` | `text-[#10B981]` / `border-[#10B981]/20` |
| Text Primary | Body, titles, headings | `#F8FAFC` | `text-[#F8FAFC]` |
| Text Secondary | Muted labels, metadata | `#94A3B8` | `text-[#94A3B8]` |
| Text Disabled | Subdued captions, shortcuts | `#475569` | `text-[#475569]` |

---

## 3. Typography

- **Sans (`font-sans`):** `Inter`, `Geist`, system sans-serif (`400`, `500`, `600`, `700`) — loaded via Google Fonts in `frontend/index.html`.
- **Mono (`font-mono`):** `JetBrains Mono`, `Geist Mono`, monospace — strictly for Markdown specification previews, keyboard shortcut tags (`⌘K`), version tags, and technical identifiers.
- **Scale:**
  - Landing Hero H1: `text-4xl sm:text-5xl font-bold tracking-tight leading-tight`
  - Page H1: `text-2xl font-bold tracking-tight`
  - Section Heading: `text-sm font-semibold` / `text-base font-semibold`
  - Body / Inputs: `text-sm leading-relaxed`
  - Breadcrumbs / Metadata: `text-xs text-[#94A3B8]`

---

## 4. Layout & Navigation Architecture

- **Public Gateway (`/`):** Top navigation bar + Hero + 3-column Interactive Scoping Playground + 3-card Bento Features strip.
- **Workspace Shell (`/dashboard`, `/intake`, `/questions`, `/gap-radar`, `/deliverables`, `/integrations`, `/settings`):**
  - Fixed desktop sidebar (`w-64`, collapsible drawer on mobile `< lg`) with crosshair glyph `[·]` in `#FF5500`, active left border `border-l-2 border-[#FF5500]`, badge count on `Clarifying Questions`, and GitHub repo footer.
  - Persistent `TopBar` with `⌘K` search palette trigger, active project selector (`clearscope-eight.vercel.app`), live status pill (`Analyzing Scope` / `Scope Audited` / `Spec Finalized`), user avatar, and primary export/sync action.

---

## 5. Motion & Accessibility Rules

- Transitions stay under `220ms` using `ease-out` (no bounce, no `scale(0)` entrances).
- Respect `prefers-reduced-motion: reduce`.
- Every interactive control has a visible `:focus-visible` ring in `#FF5500`, explicit text labels alongside status colors, and clean empty/error/loading states.
