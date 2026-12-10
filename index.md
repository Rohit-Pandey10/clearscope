# ClearScope Project Index

Workspace layout (npm workspaces monorepo):

## Root
- `package.json` — Workspace root (`backend`, `frontend`) and unified `dev`, `build`, `start`, `test`, `eval`, `fixtures` scripts.
- `vercel.json` & `.vercelignore` — Full-stack Vercel config (`frontend/dist` + `/api/*` → `api/index.js`).
- `api/index.js` — Vercel Serverless Function entrypoint wrapping `backend/src/bootstrap.js`.
- `scripts/dev.mjs` — Runs backend and frontend dev servers concurrently with clean signal forwarding.
- `.env.example` — Unified environment template (loaded by `backend/src/server.js` and `backend/eval/run.js` from root `.env` or `backend/.env`).

## Backend (`backend/`)
- `src/bootstrap.js` — Shared Express app + extractor + MongoDB initializer used by both `src/server.js` and `api/index.js`.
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
- `vercel.json` — Optional standalone SPA rewrite config when deploying `frontend/` separately.
- `vite.config.js` — Dev server on `:5173` proxying `/api` to `http://localhost:8080`, plus Vitest config.
- `src/api.js` — Typed/structured fetch wrappers for `/api/analyze`, `/api/health`, `/api/drafts`.
- `src/App.jsx` — Split-screen workspace state, click-to-highlight sync, draft hydration, copy/save handlers.
- `src/components/` — `SourcePane.jsx`, `BriefPanel.jsx`, `QuestionsPanel.jsx`, `ChecklistPanel.jsx`, `FindingsPanel.jsx`, `Badge.jsx`, `AutoText.jsx`.
- `src/lib/` — `segments.js` (offset-based text segmentation), `export.js` (clipboard export formatting), `lib.test.js`.
- `src/App.test.jsx` — Full simulated-browser flow & unreachable-server error test.
