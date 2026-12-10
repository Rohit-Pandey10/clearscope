# ClearScope Project Index

Workspace layout (npm workspaces monorepo):

## Root
- `DESIGN.md` — Calm Request Clarity Workspace (`#0B0E11` / `#12161B` obsidian surfaces, `#6EC4B4` mint accent, semantic Confirmed/Unclear/Missing signals).
- `package.json` — Workspace root (`backend`, `frontend`) and unified `dev`, `build`, `start`, `test`, `eval`, `fixtures` scripts.
- `vercel.json` & `.vercelignore` — Vercel multi-service config (`frontend` Vite service + `backend` Express service).
- `scripts/dev.mjs` — Runs backend and frontend dev servers concurrently with clean signal forwarding.
- `.env.example` — Unified environment template (loaded by `backend/src/server.js` and `backend/eval/run.js` from root `.env` or `backend/.env`).

## Backend (`backend/`)
- `src/bootstrap.js` — Shared Express app + extractor + MongoDB initializer used by both `src/server.js` and `src/vercel.js`.
- `src/vercel.js` — Vercel Express service entrypoint (`export default app`).
- `src/server.js` — Standalone server entrypoint; loads env and serves API + optional `frontend/dist`.
- `src/app.js` — Express app (`POST /api/analyze`, `POST /api/drafts`, `GET /api/drafts/:id`, `GET /api/health`), Helmet, CORS, rate limiting, and optional static SPA fallback.
- `src/analyze.js` — Core pipeline: sanitize input, extract items, verify quotes, apply baseline/vague guards, build brief, checklist, and ranked questions.
- `src/db.js` — Optional MongoDB draft persistence (30-day TTL index).
- `src/extractors/` — `index.js` (Groq → Gemini → rules failover), `llm.js`, `prompt.js`, `fallback.js`.
- `src/lib/` — `verifier.js` (verbatim substring + word-boundary + offset mapping), `baseline.js` (5 fixed slots & plausibility checks), `lexicon.js` (vague-word rules), `normalize.js`, `sanitize.js`.
- `eval/` — 20-message synthetic dataset (`dataset.json`), metrics, baseline chatbot comparator, and `run.js`.
- `fixtures/` — Sample API responses (`modern-website.json`, `real-estate.json`, `hinglish.json`).
- `test/` — `api.test.js`, `pipeline.test.js`, `verifier.test.js`, `failover.test.js`, `adversarial.test.js`, `eval.test.js`.
- `API.md` — v1 API contract.

## Frontend (`frontend/`)
- `vite.config.js` — Dev server on `:5173` proxying `/api` to `http://localhost:8080`, plus Vitest config.
- `tailwind.config.js` & `src/index.css` — Calm obsidian & mint tokens, `Plus Jakarta Sans` + `Inter` typography, inline quote mark styles.
- `src/api.js` — Structured fetch wrappers for `/api/analyze`, `/api/health`, `/api/drafts`.
- `src/context/ScopeContext.jsx` & `src/data/defaultScope.js` — Shared workspace state, live `/api/analyze` mapper, dynamic clarity/risk metrics, and `localStorage` persistence.
- `src/components/ui/` — Reusable UI primitives (`Button`, `Card`, `StatusBadge`, `Progress`, `Modal`, `ClarityRing`, `BrandLogo`).
- `src/components/layout/` — `AppLayout` (with `⌘K` command search and Export/Sync modal), `Sidebar`, `TopBar`.
- `src/pages/` — `LandingPage` (`/`), `DashboardPage` (`/dashboard`), `IntakePage` (`/intake`), `QuestionsPage` (`/questions`), `GapRadarPage` (`/gap-radar`), `DeliverablesPage` (`/deliverables`), `IntegrationsPage` (`/integrations`), `SettingsPage` (`/settings`).
- `src/lib/` — `segments.js` (offset-based text segmentation), `export.js` (clipboard export formatting), `utils.js` (`cn` helper), `lib.test.js`.
- `src/App.test.jsx` — Multi-page router flow, live `/api/analyze` quote highlighting, Gap Radar recommendations, Deliverables, and unreachable-server error test.
