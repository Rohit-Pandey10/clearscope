# ClearScope frontend

React 18 + Vite + Tailwind split-screen workspace. Left: the client's message, never rewritten, marked up with verified quotes. Right: draft brief, ranked client questions, deliverables checklist, and findings. Everything is editable and copyable.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to the backend on :8080
npm test         # helper tests + a simulated-browser run of the full flow
npm run build    # static files in dist/
```

Production: set `VITE_API_URL` to the deployed backend URL (see `.env.example`), build, deploy `dist/` (Vercel/Netlify).
On the backend set `CORS_ORIGIN` to the frontend's URL.

The API contract is in the backend's `API.md`. Offsets (`start`/`end`) index into `result.source`; the UI renders it as text, never HTML.
