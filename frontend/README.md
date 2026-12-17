# ClearScope frontend

React 18 + Vite + Tailwind unified workspace (`/` Exploded Scope, `/history` Idea History & Chat, `/auth` Google OAuth). Supports adaptive project-type checklists, multi-turn client-reply re-scan with verbatim citations, print-ready PDF export, and one-click follow-up drafting.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to the backend on :8080
npm test         # node --test + Vitest suite
npm run build    # static files in dist/
```

Production: set `VITE_API_URL` to the deployed backend URL (see `.env.example`), build, deploy `dist/` (Vercel/Netlify).
On the backend set `CORS_ORIGIN` to the frontend's URL.

The API contract is in the backend's `API.md`. Offsets (`start`/`end`) index into `result.source`; the UI renders it as text, never HTML.
