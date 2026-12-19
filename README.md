<div align="center">

# ClearScope

**Turn vague client requests into clear decisions.**

[![CI](https://img.shields.io/github/actions/workflow/status/Rohit-Pandey10/clearscope/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Rohit-Pandey10/clearscope/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square)](package.json)

[**Live Demo**](https://clearscope-eight.vercel.app) · [**Product PDF**](docs/ClearScope-Product-PDF.pdf) · [**Quick Start**](#quick-start) · [**API Reference**](backend/API.md) · [**Report an Issue**](https://github.com/Rohit-Pandey10/clearscope/issues)

<br />

![ClearScope — Turn vague requests into clear decisions](frontend/public/og-image.png)

</div>

ClearScope analyses raw client messages (emails, Slack notes, WhatsApp briefs, or mixed-language requests) and separates **confirmed requirements**, **vague wording**, and **missing project details** — tracing every finding back to the exact verbatim words that started it, without presenting an assumption as a client fact.

---

## Why ClearScope?

Client requests often arrive like:
> *"We need a modern website with a clean dashboard and Stripe checkout by Friday."*

Standard AI summaries silently guess what *"modern"* or *"clean"* means and invent missing scope. ClearScope refuses to hallucinate:

1. **Verbatim Quote Verification** — Every extracted item is verified against the original message (`source.slice(start, end) === quote`). Unverified LLM claims are rejected before reaching the UI.
2. **Vague-Word, Baseline & Constraint Guards** — Subjective terms (`modern`, `clean`, `fast`, `soon`) are flagged as unclear, 5 core project dimensions (`scope`, `timeline`, `content`, `acceptance`, `budget`) plus project-type slots are checked for coverage, and illogical values (negative budgets, past dates, vague deferrals) are blocked.
3. **Multi-Turn Client Reply Re-Scan** — Paste follow-up replies from clients to automatically resolve open items, measure clarity improvement, and link every confirmed detail back to its exact quoted source.
4. **Source-Traced Brief & Client-Ready Exports** — Answers update the Project Brief in real time — ready to copy, download as Markdown, export as PDF, or turn into a concise follow-up message.

---

## How It Works

![ClearScope — How It Works](public/assets/how-it-works.jpg)

---

## Key Features

- **Exploded Scope Workspace (`/`)** — Paste any client message or pick a sample, explode it into overlap-free interactive phrase and requirement tiles, inspect items in the focus panel, answer inline, and generate a structured brief.
- **Adaptive & Custom Project-Type Checklists** — Auto-detects project types (`Marketing Site`, `Web App`, `E-commerce`, `Mobile App`), supports multi-select overrides, and lets you add a custom project type (`+ Custom`) for tailored LLM-suggested decision tiles.
- **Client Reply Re-Scan & Provenance Citations** — Paste client follow-up messages across multiple turns to promote newly answered slots, track clarity deltas, edit saved replies, and inspect verbatim quote provenance.
- **Export & Follow-Up Suite** — Copy the brief, download `.md`, export a print-ready PDF, or draft ready-to-send WhatsApp, Slack, and Email follow-ups listing only unresolved questions.
- **Idea History & Chat Workspace (`/history`)** — Revisit past client requests, clarify open questions through an interactive chat thread, and switch seamlessly between chat and the exploded canvas.
- **Resilient Extractor Chain** — Runs **Groq → Gemini → deterministic rule-based fallback** (including mixed-language/Hinglish handling), so the app works reliably even offline or without LLM API keys.
- **Optional Google OAuth & Cloud Sync (`/auth`)** — Works in local guest mode out of the box, with optional Google sign-in and MongoDB-backed workspace, idea history, and 30-day TTL draft persistence.

---

## Quick Start

**Prerequisites:** [Node.js](https://nodejs.org/) `>= 18` *(tested cleanly on Node 22 & 24; `jsdom@^26.1.0` keeps `npm install` & `npm test` compatible with Node 18+)*

```bash
git clone https://github.com/Rohit-Pandey10/clearscope.git
cd clearscope
npm install
npm run dev             # builds frontend and starts the app on http://localhost:3000
```

For hot-reloading frontend development alongside the API server:

```bash
# Terminal 1 (API on :8080)
PORT=8080 npm run dev:backend

# Terminal 2 (Vite dev server on http://localhost:5173, proxies /api to :8080)
npm run dev:frontend
```

> **Works out of the box:** No API keys or database are required to run locally — ClearScope falls back to its deterministic rule-based extractor when LLM keys are unset, and stores guest state in browser `localStorage` when MongoDB is unset.

### Optional Environment Variables

Copy `.env.example` to `.env` if you want to enable optional integrations:

| Variable(s) | Unlocks |
| :--- | :--- |
| `GROQ_API_KEY`, `GEMINI_API_KEY` | LLM extraction, project-type classification & custom slot suggestions (auto-falls back to deterministic rules) |
| `MONGODB_URI`, `MONGODB_DB` | Cloud workspace sync, idea history persistence & 30-day TTL drafts |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL` | Google OAuth sign-in (`/auth`) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Distributed rate limiting (falls back to in-memory limiter locally) |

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

## Architecture & Tech Stack

| Layer | Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, GSAP, React Router | Interactive exploded scope canvas, focus inspector, reply re-scan & export modals, history chat |
| **Backend** | Node.js, Express, Helmet, `express-rate-limit`, `@upstash/ratelimit` | `/api/analyze` & `/api/rescan` pipelines, verbatim verifier, slot/constraint guards, auth, history & workspace API |
| **Extractors** | Groq, Gemini, Deterministic Rules | Requirement extraction, project-type classification, and custom-slot suggestion with automatic failover |
| **Persistence** | MongoDB (optional) | User accounts, idea history threads, workspace sync, and 30-day TTL draft snapshots |
| **Testing & Eval** | `node --test`, Vitest, custom eval harness | Unit, component, integration, adversarial, failover, and 20-message evaluation suite |

<details>
<summary><strong>Repository Structure</strong></summary>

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

</details>

---

## API Overview

Full contract in [`backend/API.md`](backend/API.md). Key endpoints:

- `GET /api/health` — Returns `{ "ok": true, "drafts": <boolean>, "mongodb": <boolean>, "googleAuth": <boolean> }`.
- `POST /api/analyze` — Accepts `{ "text": "<client message>", "projectTypes"?: [...], "customProjectType"?: "..." }` (max 4,000 chars) and returns verified `items`, `baseline`, `detectedTypes`, optional custom slots, ranked `questions`, `brief`, `checklist`, `rejected`, and `meta`.
- `POST /api/rescan` — Accepts `{ "replyText": "<follow-up reply>", ... }` (max 4,000 chars) and returns verbatim-verified `promotions`, `partial`, `rejected`, and clarity `diff`.
- `GET/POST /api/history`, `GET/PATCH/DELETE /api/history/:id` — Authenticated idea history and chat thread persistence.
- `POST /api/drafts` & `GET /api/drafts/:id` — Optional 30-day TTL draft persistence (when `MONGODB_URI` is configured).
- `GET /api/auth/url`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET/PUT/DELETE /api/workspace` — Optional Google OAuth and cloud workspace sync.

---

## Round 2 → Round 3 Improvements

1. **AI-Assisted Adaptive & Custom Project-Type Checklists**
   - Automatic server-side project-type classification (`Marketing Site`, `Web App`, `E-commerce`, `Mobile App`) with multi-select overrides and `Auto` reset.
   - `+ Custom` project-type support ([`suggestCustomSlots.js`](backend/src/lib/suggestCustomSlots.js)) generating tailored decision tiles with deterministic fallback and logical value constraints ([`answerCheck.js`](backend/src/lib/answerCheck.js)) that reject negative budgets, past dates, reversed ranges, and invalid counts.
2. **Multi-Turn Client Reply Re-Scan & Verbatim Provenance**
   - Dedicated [`POST /api/rescan`](backend/src/rescan.js) pipeline and [`ClientReplyModal`](frontend/src/components/explode/ClientReplyModal.jsx) to paste follow-up client replies across turns, promote resolved items, reject vague deferrals/negated sign-offs, and track before/after clarity deltas.
   - Clickable provenance citations ([`ReplyProvenanceModal`](frontend/src/components/explode/ReplyProvenanceModal.jsx)) highlighting exact `[start, end]` spans in the original reply, plus inline reply editing.
3. **Client-Ready Export & Follow-Up Suite**
   - Print-ready light-paper PDF brief ([`PrintableBrief`](frontend/src/components/explode/PrintableBrief.jsx)) with readiness gate (*Ready to quote* vs. *Needs clarification*), open blockers, verbatim reply appendix, and client sign-off footer.
   - One-click Follow-Up Composer ([`FollowUpComposerModal`](frontend/src/components/explode/FollowUpComposerModal.jsx)) formatting only unresolved ranked questions for **WhatsApp**, **Slack**, and **Email** (`mailto:` with length guard).
4. **Reliability, UX & Workspace Polish**
   - Multi-key Groq rotation pool ([`groqKeys.js`](backend/src/lib/groqKeys.js)) + MongoDB sample prompt caching ([`SampleCache.js`](backend/src/models/SampleCache.js)) + `15s` request timeout & double-apply guards.
   - Idea History & interactive clarification chat ([`/history`](frontend/src/pages/HistoryPage.jsx)), separate `10/min` + `100/day` Upstash/in-memory rate limiting ([`rateLimit.js`](backend/src/middleware/rateLimit.js)), wide scrollable overlap-free canvas ([`explodeLayout.js`](frontend/src/components/explode/explodeLayout.js), [`ExplodeCanvasScrollbar.jsx`](frontend/src/components/explode/ExplodeCanvasScrollbar.jsx)), on-screen Readiness Gate, portal tooltips, and responsive `<1280px` mobile flow.

---

## Testing & Evaluation

- **Backend Suite (`npm run test:backend`):** **96 passed** across 12 test files — Verbatim quote verification, adversarial prompt-injection/homoglyph/offset tests, multi-key Groq → Gemini → rules failover, DB sample cache, slot/constraint guards, multi-turn `rescan`, API validation & rate limiting (`400`/`422`/`429`), and Google OAuth/RBAC/MongoDB models.
- **Frontend Suite (`npm run test:frontend`):** **61 passed** (`25` `node --test` unit tests + `36` Vitest component/router tests across 6 files) — Local analyzer & Hinglish rules, overlap-free & wide-canvas layout geometry across desktop/tablet/mobile viewports, live card/brief answer sync, reply re-scan & provenance, custom project types & constraints, `422` validation surfacing, export/follow-up modals, and end-to-end router/UI flows.
- **Total Automated Coverage:** **157 / 157 passing** (0 failures).
- **Evaluation Harness (`npm run eval`):** Evaluated across a 20-message synthetic English + Hinglish benchmark (`100` baseline decisions) in [`backend/eval/report-rules.md`](backend/eval/report-rules.md) — **0** unverified quotes, **0** false confirmations, **100%** real gaps flagged, and **0 / 126** orphan questions.

---

## Privacy, Security, Accessibility & Disclosures

- **Privacy & Storage:** Works statelessly in local browser `localStorage` by default; server persistence is strictly opt-in via Google OAuth (`/auth`) or explicit draft saves (30-day TTL).
- **Security:** Pasted client messages and replies are treated as untrusted text (rendered strictly as text nodes, never raw HTML), bounded to 4,000 characters, protected by Helmet, Origin CSRF checks, RBAC isolation, and per-IP `10/min` + `100/day` rate limiting.
- **Accessibility & Human Control:** Status tags always pair explicit text labels (`CONFIRMED`, `UNCLEAR`, `MISSING`) with color, support full keyboard navigation (`Esc`, `←`/`→`, `Enter`) and `prefers-reduced-motion`, and ClearScope never sends messages to clients automatically.
- **External APIs & Disclosures:** Uses Groq and Google Gemini APIs (optional, with automatic deterministic fallback), MongoDB (optional), and open-source libraries listed in `package.json`. AI coding assistants were used during development for UI prototyping, refactoring, automated test authoring, and synthetic evaluation cases; all architecture, verification logic, and tests were reviewed and verified by the team.

---

## Product Roadmap

- **Near Term:** Persist LLM-extracted spans and custom project-type slots directly inside saved Idea History records so reopened threads retain full AI annotations; add shareable read-only client brief links (`/draft/:id`).
- **Mid Term:** Direct intake connectors (Gmail/Slack/WhatsApp message forwarding) and one-click export to Linear, Jira, and Notion task boards.
- **Long Term:** Team workspaces with shared project-type templates, historical clarity analytics across real anonymized client threads, and live LLM evaluation benchmarks alongside rule-mode regression gates.

---

## Contributing & License

Pull requests are welcome. Run `npm test` before opening a PR to verify both backend and frontend suites pass.

Distributed under the [MIT License](LICENSE).
