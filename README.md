# ClearScope

Split-screen scoping workspace that turns a raw client message into **Confirmed**, **Unclear**, and **Missing** items, a draft brief, a deliverables checklist, and ranked client questions — without presenting an assumption as a client fact.

**Live demo:** https://clearscope-eight.vercel.app

**Stack:** React 18, Vite, Tailwind CSS, GSAP, Express, MongoDB (optional), Groq / Gemini (with rule-based fallback)

## Structure

- `backend/` — Express API, verbatim quote verifier, deterministic baseline/vague-word guards, Groq → Gemini → rule-based extractor chain, optional MongoDB draft persistence, and evaluation harness ([backend/API.md](backend/API.md) documents the contract).
- `frontend/` — React 18 + Vite + Tailwind split-screen UI with inline quote highlighting, editable brief/checklist/questions, and one-click copy.

## Quick start

```bash
npm install
cp .env.example .env    # optional: add GROQ_API_KEY / GEMINI_API_KEY / MONGODB_URI
npm run dev             # frontend on :5173 (proxies /api) + backend on :8080
```

## Scripts

- `npm run dev` — run both `backend` (`:8080`) and `frontend` (`:5173`) together
- `npm test` — run all backend (`node --test`) and frontend (`node --test` + `vitest`) tests
- `npm run build` — build `frontend/dist`
- `npm start` — start `backend` (automatically serves `frontend/dist` if built unless `SERVE_STATIC=false`)
- `npm run eval` — run the offline rule-mode evaluation (`backend/eval/report-rules.md`)
- `npm run eval:llm` — run Groq/Gemini + plain-chatbot baseline evaluation (`GROQ_API_KEY` or `GEMINI_API_KEY` required)
- `npm run fixtures` — regenerate `backend/fixtures/*.json`

## Deploying on Vercel

### Option 1: Single multi-service Vercel project (recommended)
Import the repo root (`.`) into Vercel with **Application Preset: Services** — [vercel.json](vercel.json) configures both `frontend` (Vite) and `backend` (Express via `backend/src/vercel.js`) in one project, routing `/api/*` to `backend` and `/*` to `frontend`.

Add optional environment variables in Vercel Project Settings:
- `GROQ_API_KEY` / `GEMINI_API_KEY` (works in rule-based mode even without keys)
- `MONGODB_URI` (optional, enables saving/loading drafts)

### Option 2: Frontend-only on Vercel + separate backend
Set Vercel's **Root Directory** to `frontend` and set `VITE_API_URL` to your backend URL (with `CORS_ORIGIN` set on the backend).

## Scroll-Driven Landing Page (`/` — Dock & Timing Guide)

The landing route (`frontend/src/pages/LandingPage.jsx`) renders **one** real Prompt Tile (`TravelingTile.jsx`) on desktop (`>= 768px`) that travels across all 6 steps on a single GSAP + ScrollTrigger master timeline (`scrub: true`, `pin: true`):

- **How the dock system works:** Each story step renders an invisible placeholder `<div data-tile-dock="hero|trace|questions|baseline|brief|final">` inside the pinned stage (`DesktopLandingStage.jsx`). During `ScrollTrigger.refresh()` (`invalidateOnRefresh: true`), `measureDocks()` reads each dock's `getBoundingClientRect()` relative to the stage (`pinTop = 64px`) and calculates `{ x, y, scale }` relative to `TILE_BASE_WIDTH` (`580px`). The single fixed tile travels diagonally from Hero center up-left into Step 2 (`trace`) via GPU transforms (`translate3d` + `scale`) and `opacity`, while `measureConnectors()` computes exact SVG Bezier paths and absorb/spawn vectors from each word `<span>` inside the tile.
- **How to tweak step timing & pacing:** Edit `frontend/src/components/landing/scrollConfig.js`:
  - `STEP_SCROLL_PX` (default `760`): controls scroll distance (px) per step transition across all 6 units.
  - `STEP_ITEMS[i].targetTime`: sets the exact timeline timestamp (`0` to `6`) scrolled to when clicking the right-edge step rail or `Analyse`.
  - Per-step choreography in `DesktopLandingStage.jsx`: `0.0–1.3` Hero fade + diagonal tile lift/compress into Step 2; `1.15–1.85` word underlines + right boxes; `1.90–2.45` adaptive box absorb back into the tile along connector lines; `2.45–3.00` Step 3 vague-word question cards growing out of the tile; `3.05–4.00` Baseline fan-out & ring; `4.00–5.00` Project Brief; `5.00–6.00` Final CTA.
- **Mobile (`< 768px`) & Reduced Motion:** `MobileLandingView.jsx` uses a compact sticky top bar with a "Tap to expand" state and stacked question cards without side connectors. When `prefers-reduced-motion: reduce` is enabled, GSAP pinning/scrubbing is bypassed in favor of static stacked sections.
