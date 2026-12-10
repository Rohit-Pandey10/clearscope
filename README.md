# ClearScope

Split-screen scoping workspace that turns a raw client message into **Confirmed**, **Unclear**, and **Missing** items, a draft brief, a deliverables checklist, and ranked client questions — without presenting an assumption as a client fact.

## Structure

- `backend/` — Express API, verbatim quote verifier, deterministic baseline/vague-word guards, Groq → Gemini → rule-based extractor chain, optional MongoDB draft persistence, and evaluation harness (`API.md` documents the contract).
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
