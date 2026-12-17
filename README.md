# ClearScope

**Turn vague client requests into clear decisions.**

**Live demo:** https://clearscope-eight.vercel.app

![ClearScope — Turn vague requests into clear decisions](frontend/public/og-image.png)

ClearScope analyses raw client messages (emails, Slack notes, WhatsApp briefs, or mixed-language requests) and separates **confirmed requirements**, **vague wording**, and **missing project details** — tracing every finding back to the exact verbatim words that started it, without presenting an assumption as a client fact.

---

## Why ClearScope?

Client requests often arrive like:
> *"We need a modern website with a clean dashboard and Stripe checkout by Friday."*

Standard AI summaries silently guess what *"modern"* or *"clean"* means and invent missing scope. ClearScope refuses to hallucinate:
1. **Verbatim Quote Verification:** Every extracted item is verified against the original message (`source.slice(start, end) === quote`). Unverified LLM claims are rejected before reaching the UI.
2. **Vague-Word & 5-Slot Baseline Guards:** Subjective terms (`modern`, `clean`, `fast`, `soon`) are flagged as unclear, and 5 core project dimensions (`scope`, `timeline`, `content`, `acceptance`, `budget`) are checked for coverage.
3. **Ranked Clarifying Questions:** Generates prioritized questions linked directly to each vague phrase or missing baseline slot.
4. **Source-Traced Brief & Checklist:** Answers update the project brief and deliverables checklist in real time, ready to copy or export as Markdown.

---

## Key Features

- **Exploded Scope Workspace (`/`):** Paste any client message or pick a sample, explode it into interactive phrase parts, inspect clarity/vagueness, answer questions inline, and generate a structured brief.
- **Resilient Extractor Chain:** Runs **Groq → Gemini → deterministic rule-based fallback**, so the app works reliably even offline or without LLM API keys.
- **Google OAuth & Cloud Workspace Sync (`/auth`):** Optional authentication and MongoDB-backed workspace & draft persistence (30-day TTL for drafts).
- **SEO & AI-Agent Ready:** Includes `1200×630` Open Graph & Twitter/X link preview cards, `SoftwareApplication` JSON-LD structured data, `sitemap.xml`, `robots.txt`, and machine-readable [`/llms.txt`](frontend/public/llms.txt) / [`/llms-full.txt`](frontend/public/llms-full.txt).

---

## Architecture & Tech Stack

| Layer | Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, GSAP, React Router | Interactive exploded scope workspace, inline quote highlighting, brief/checklist editor |
| **Backend** | Node.js, Express, Helmet, `express-rate-limit` | `/api/analyze` pipeline, verbatim verifier, baseline/vague guards, auth & workspace API |
| **Extractors** | Groq, Gemini, Deterministic Rules | Structured requirement extraction with automatic failover |
| **Persistence** | MongoDB (optional) | User accounts, workspace sync, and 30-day TTL draft snapshots |
| **Testing & Eval** | `node --test`, Vitest, custom eval harness | Unit, integration, adversarial, failover, and 20-message evaluation suite |

### Repository Structure

```text
clearscope/
├── frontend/
│   ├── public/          # og-image.png, favicon.svg, robots.txt, sitemap.xml, llms.txt, llms-full.txt
│   ├── src/
│   │   ├── pages/       # ExplodeLandingPage (/), AuthPage (/auth)
│   │   ├── components/  # Exploded stage SVG, HUD overlay, focus panel, brief card, particle wave
│   │   └── lib/         # Offset segmentation, Markdown export, analyzer helpers
│   └── vite.config.js   # Vite dev proxy (/api, /auth/callback) + build-time SEO origin injection
├── backend/
│   ├── src/
│   │   ├── app.js       # Express routes (/api/analyze, /api/health, /api/drafts, /api/auth/*, /api/workspace)
│   │   ├── analyze.js   # Core verification & brief-generation pipeline
│   │   ├── extractors/  # Groq -> Gemini -> rule-based fallback chain
│   │   └── lib/         # Verbatim quote verifier, 5-slot baseline guard, vague-word lexicon
│   ├── eval/            # 20-message synthetic evaluation dataset & comparator
│   ├── fixtures/        # Golden API response fixtures
│   └── API.md           # v1 API contract
├── scripts/dev.mjs      # Concurrent frontend + backend dev runner
└── vercel.json          # Multi-service Vercel deployment config
```

---

## Quick Start

```bash
npm install
cp .env.example .env    # optional: add GROQ_API_KEY / GEMINI_API_KEY / MONGODB_URI
npm run dev             # frontend on http://localhost:5173 (proxies /api) + backend on :8080
```

> **Works out of the box:** No API keys or database are required to run locally — ClearScope automatically uses its deterministic rule-based extractor when `GROQ_API_KEY` and `GEMINI_API_KEY` are unset.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run `backend` (`:8080`) and `frontend` (`:5173`) concurrently |
| `npm test` | Run all backend (`node --test`) and frontend (`node --test` + `vitest`) tests |
| `npm run build` | Build production bundle into `frontend/dist` |
| `npm start` | Start `backend` (serves `frontend/dist` automatically unless `SERVE_STATIC=false`) |
| `npm run eval` | Run offline rule-mode evaluation (`backend/eval/report-rules.md`) |
| `npm run eval:llm` | Run Groq/Gemini + plain-chatbot baseline evaluation (requires API key) |
| `npm run fixtures` | Regenerate `backend/fixtures/*.json` |

---

## API Overview

Full contract in [`backend/API.md`](backend/API.md). Key endpoints:

- `GET /api/health` — Returns `{ "ok": true, "drafts": <boolean> }`
- `POST /api/analyze` — Accepts `{ "text": "<client message>" }` (max 4,000 chars) and returns verified `items`, `baseline`, ranked `questions`, `brief`, `checklist`, `rejected`, and `meta`.
- `POST /api/rescan` — Accepts `{ "replyText": "<follow-up reply>", ... }` (max 4,000 chars) and returns verbatim-verified `promotions`, `partial`, `rejected`, and clarity `diff`.
- `POST /api/drafts` & `GET /api/drafts/:id` — Optional 30-day TTL draft persistence (when `MONGODB_URI` is configured).
- `GET /api/auth/url`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET/PUT/DELETE /api/workspace` — Optional Google OAuth and cloud workspace sync.

---

## Deploying on Vercel

### Option 1: Single Multi-Service Vercel Project (Recommended)
Import the repository root (`.`) into Vercel with **Application Preset: Services**. [`vercel.json`](vercel.json) routes `/api/*` and `/auth/callback` to `backend/src/vercel.js` and `/*` to `frontend`.

Optional environment variables in Vercel Project Settings:
- `GROQ_API_KEY` / `GEMINI_API_KEY` — enables LLM extraction (falls back to rules if omitted)
- `MONGODB_URI` — enables saved drafts and cloud workspace sync
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — enables Google OAuth sign-in
- `VITE_SITE_URL` — optional explicit canonical domain (automatically falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` during build)

### Option 2: Separate Frontend & Backend
Set Vercel's **Root Directory** to `frontend`, set `VITE_API_URL` to your backend URL, and configure `CORS_ORIGIN` on the backend.
