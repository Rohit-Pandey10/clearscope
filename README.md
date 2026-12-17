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
2. **Vague-Word, Baseline & Constraint Guards:** Subjective terms (`modern`, `clean`, `fast`, `soon`) are flagged as unclear, 5 core project dimensions (`scope`, `timeline`, `content`, `acceptance`, `budget`) plus project-type slots are checked for coverage, and illogical values (negative budgets, past dates, vague deferrals) are blocked.
3. **Multi-Turn Client Reply Re-Scan:** Paste follow-up replies from clients to automatically resolve open items, measure clarity improvement, and link every confirmed detail back to its exact quoted source.
4. **Source-Traced Brief & Client-Ready Exports:** Answers update the Project Brief in real time — ready to copy, download as Markdown, export as PDF, or turn into a concise follow-up message.

---

## Key Features

- **Exploded Scope Workspace (`/`):** Paste any client message or pick a sample, explode it into overlap-free interactive phrase and requirement tiles, inspect clarity/vagueness in the focus panel, answer questions inline, and generate a structured brief.
- **Adaptive & Custom Project-Type Checklists:** Automatically detects project types (`Marketing Site`, `Web App`, `E-commerce`, `Mobile App`), supports multi-select overrides, and lets you enter a custom project type (`+ Custom`) to generate tailored LLM-suggested decision tiles.
- **Client Reply Re-Scan & Provenance Citations:** Paste client follow-up messages across multiple turns to promote newly answered slots, track clarity deltas, edit saved replies, and inspect verbatim quote provenance.
- **Export & Follow-Up Suite:** Copy the brief, download `.md`, export a print-ready PDF, or draft ready-to-send WhatsApp, Slack, and Email follow-ups listing only unresolved questions.
- **Idea History & Chat Workspace (`/history`):** Revisit past client requests, clarify open questions through an interactive chat thread, and switch seamlessly between chat and the exploded canvas.
- **Resilient Extractor Chain:** Runs **Groq → Gemini → deterministic rule-based fallback** (including mixed-language/Hinglish handling), so the app works reliably even offline or without LLM API keys.
- **Optional Google OAuth & Cloud Sync (`/auth`):** Works in local guest mode out of the box, with optional Google sign-in and MongoDB-backed workspace, idea history, and 30-day TTL draft persistence.

---

## Architecture & Tech Stack

| Layer | Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, GSAP, React Router | Interactive exploded scope canvas, focus inspector, reply re-scan & export modals, history chat |
| **Backend** | Node.js, Express, Helmet, `express-rate-limit`, `@upstash/ratelimit` | `/api/analyze` & `/api/rescan` pipelines, verbatim verifier, slot/constraint guards, auth, history & workspace API |
| **Extractors** | Groq, Gemini, Deterministic Rules | Requirement extraction, project-type classification, and custom-slot suggestion with automatic failover |
| **Persistence** | MongoDB (optional) | User accounts, idea history threads, workspace sync, and 30-day TTL draft snapshots |
| **Testing & Eval** | `node --test`, Vitest, custom eval harness | Unit, component, integration, adversarial, failover, and 20-message evaluation suite |

### Repository Structure

```text
clearscope/
├── frontend/
│   ├── public/          # og-image.png, favicon.svg, robots.txt, sitemap.xml, llms.txt, llms-full.txt
│   ├── src/
│   │   ├── pages/       # ExplodeLandingPage (/), HistoryPage (/history), AuthPage (/auth)
│   │   ├── components/
│   │   │   ├── explode/ # Stage SVG, HUD overlay, focus panel, brief card, reply/follow-up modals, PDF view, layout engine
│   │   │   ├── history/ # Idea list sidebar and interactive clarification chat panel
│   │   │   └── ui/      # Brand logo and shared UI elements
│   │   ├── context/     # AuthContext, HistoryContext, ScopeContext
│   │   └── lib/         # Answer/constraint checks, adaptive slots, local rescan, follow-up composer, Markdown export
│   └── vite.config.js   # Vite dev proxy (/api, /auth/callback)
├── backend/
│   ├── src/
│   │   ├── app.js       # Express routes (/api/analyze, /api/rescan, /api/history, /api/workspace, /api/drafts, /api/auth/*)
│   │   ├── analyze.js   # Core verification, project-type detection, custom slots & brief pipeline
│   │   ├── rescan.js    # Multi-turn client reply verification & promotion pipeline
│   │   ├── extractors/  # Groq -> Gemini -> deterministic rule-based fallback chain
│   │   ├── lib/         # Verbatim verifier, adaptive slots, answer/constraint checks, vague-word lexicon, custom slot suggester
│   │   ├── middleware/  # Session/RBAC auth and Upstash/in-memory rate limiting
│   │   └── models/      # User, Session, Workspace, IdeaHistory, and Draft models
│   ├── eval/            # 20-message synthetic evaluation dataset & comparator
│   ├── fixtures/        # Golden API response fixtures
│   └── API.md           # v1 API contract
└── scripts/dev.mjs      # Concurrent frontend + backend dev runner
```

---

## Quick Start

```bash
npm install
cp .env.example .env    # optional: add GROQ_API_KEY / GEMINI_API_KEY / MONGODB_URI
npm run dev             # builds frontend and starts the app on http://localhost:3000
```

For hot-reloading frontend development alongside the API server:

```bash
# Terminal 1 (API on :8080)
PORT=8080 npm run dev:backend

# Terminal 2 (Vite dev server on http://localhost:5173, proxies /api to :8080)
npm run dev:frontend
```

> **Works out of the box:** No API keys or database are required to run locally — ClearScope automatically uses its deterministic rule-based extractor when `GROQ_API_KEY` and `GEMINI_API_KEY` are unset, and stores guest state in browser `localStorage` when `MONGODB_URI` is unset.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Build `frontend/dist` and start `backend` on `http://localhost:3000` (or `PORT`) |
| `npm run dev:backend` | Run `backend` in watch mode (`node --watch src/server.js`) |
| `npm run dev:frontend` | Run Vite dev server on `http://localhost:5173` (proxies `/api` and `/auth/callback` to `:8080`) |
| `npm run build` | Build production frontend bundle into `frontend/dist` |
| `npm start` | Start `backend` (serves `frontend/dist` automatically unless `SERVE_STATIC=false`) |
| `npm test` | Run all backend (`node --test`) and frontend (`node --test` + `vitest`) tests |
| `npm run test:backend` | Run backend tests only |
| `npm run test:frontend` | Run frontend unit & component tests only |
| `npm run eval` | Run offline rule-mode evaluation (`backend/eval/report-rules.md`) |
| `npm run eval:llm` | Run Groq/Gemini + plain-chatbot baseline evaluation (requires API key) |
| `npm run fixtures` | Regenerate `backend/fixtures/*.json` |

---

## API Overview

Full contract in [`backend/API.md`](backend/API.md). Key endpoints:

- `GET /api/health` — Returns `{ "ok": true, "drafts": <boolean>, "mongodb": <boolean>, "googleAuth": <boolean> }`.
- `POST /api/analyze` — Accepts `{ "text": "<client message>", "projectTypes"?: [...], "customProjectType"?: "..." }` (max 4,000 chars) and returns verified `items`, `baseline`, `detectedTypes`, optional custom slots, ranked `questions`, `brief`, `checklist`, `rejected`, and `meta`.
- `POST /api/rescan` — Accepts `{ "replyText": "<follow-up reply>", ... }` (max 4,000 chars) and returns verbatim-verified `promotions`, `partial`, `rejected`, and clarity `diff`.
- `GET/POST /api/history`, `GET/PATCH/DELETE /api/history/:id` — Authenticated idea history and chat thread persistence.
- `POST /api/drafts` & `GET /api/drafts/:id` — Optional 30-day TTL draft persistence (when `MONGODB_URI` is configured).
- `GET /api/auth/url`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET/PUT/DELETE /api/workspace` — Optional Google OAuth and cloud workspace sync.
