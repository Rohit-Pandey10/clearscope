# ClearScope Project Index

Workspace layout (npm workspaces monorepo):

## Root
- `DESIGN.md` — ClearScope visual & tone specification (`#0A0A0A` ground, `#131313` panels, `#F3EFE8` ink, `#FF6A1A` / `#FF4D2A` orange accent, tabular numbers, zero invented metrics).
- `package.json` — Workspace root (`backend`, `frontend`) and unified `dev`, `build`, `start`, `test`, `eval`, `fixtures` scripts.
- `vercel.json` & `.vercelignore` — Vercel multi-service config (`frontend` Vite service + `backend` Express service).
- `scripts/dev.mjs` — Runs backend and frontend dev servers concurrently with clean signal forwarding.
- `.env.example` — Unified environment template (loaded by `backend/src/server.js` and `backend/eval/run.js` from root `.env` or `backend/.env`).

## Backend (`backend/`)
- `src/bootstrap.js` — Shared Express app + extractor + MongoDB initializer used by both `src/server.js` and `src/vercel.js`.
- `src/vercel.js` — Vercel Express service entrypoint (`export default app`).
- `src/server.js` — Standalone server entrypoint; loads env and serves API + optional `frontend/dist`.
- `src/app.js` — Express app (`POST /api/analyze`, `POST /api/rescan`, `POST /api/drafts`, `GET /api/drafts/:id`, `GET /api/health`, `/api/auth/*`, `/api/workspace`, `/api/history/*`), Helmet, CORS, trust proxy, separate `10/min + 100/day` rate limiting, and optional static SPA fallback.
- `src/analyze.js` — Core pipeline (max 4,000 chars): sanitize input, AI-assisted project-type detection, extract items, verify quotes, apply baseline/domain/vague guards, build brief, checklist, and ranked questions.
- `src/rescan.js` — Multi-turn client-reply re-scan (`POST /api/rescan`) with verbatim offsets and before/after clarity diff.
- `src/middleware/rateLimit.js` — Upstash Redis + in-memory sliding-window rate limiter (`10/min`, `100/day`, unified `429` JSON `{ error: { code, message }, retryAfter }`).
- `src/models/` — MongoDB models & `$jsonSchema` definitions (`User.js`, `Session.js`, `Workspace.js`, `Draft.js`, `IdeaHistory.js`, `schemas.js`).
- `src/extractors/` — `index.js` (Groq → Gemini → rules failover), `llm.js`, `prompt.js`, `fallback.js`.
- `src/lib/` — `verifier.js`, `baseline.js`, `slots.js`, `detectProjectType.js`, `answerCheck.js`, `lexicon.js`, `normalize.js`, `sanitize.js` (`MAX_CHARS = 4000`, `400 too_long`).
- `eval/` — 20-message synthetic dataset (`dataset.json`), metrics, baseline chatbot comparator, and `run.js`.
- `fixtures/` — Sample API responses (`modern-website.json`, `real-estate.json`, `hinglish.json`).
- `test/` — `api.test.js`, `pipeline.test.js`, `verifier.test.js`, `failover.test.js`, `adversarial.test.js`, `eval.test.js`.
- `API.md` — v1 API contract.

## Frontend (`frontend/`)
- `vite.config.js` — Dev server on `:5173` proxying `/api` to `http://localhost:8080`, plus Vitest config.
- `tailwind.config.js`, `src/index.css`, `src/styles/explode.css`, & `src/styles/print.css` — Dark Technical Spec UI + light-paper PDF print stylesheet.
- `src/api.js` — Structured fetch wrappers for `/api/analyze`, `/api/rescan`, `/api/health`, `/api/drafts`, `/api/auth/*`, `/api/workspace`, `/api/history/*`.
- `src/pages/` — `ExplodeLandingPage.jsx` (`/`), `HistoryPage.jsx` (`/history`), `AuthPage.jsx` (`/auth`).
- `src/components/explode/` — `ExplodeStageSvg.jsx`, `ExplodeHudOverlay.jsx`, `ExplodeFocusPanel.jsx`, `ExplodeBriefCard.jsx`, `ExplodeTooltipPortal.jsx`, `ProjectTypeChips.jsx`, `ClientReplyModal.jsx`, `ReplyProvenanceModal.jsx`, `PrintableBrief.jsx`, `FollowUpComposerModal.jsx`.
- `src/lib/` — `slots.js`, `rescanLocal.js`, `followUpComposer.js`, `answerCheck.js`, `ideaHistory.js`, `landingAnalyzer.js`, `segments.js`, `export.js`.
- `src/App.test.jsx` — Multi-page router flow, live `/api/analyze` quote highlighting, Gap Radar recommendations, Deliverables, and unreachable-server error test.
