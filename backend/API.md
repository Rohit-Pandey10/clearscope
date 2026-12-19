# ClearScope API (v1)

Base URL (local): `http://localhost:8080`. All bodies are JSON. Errors always look like
`{ "error": { "code": "...", "message": "..." } }` and `message` is safe to show to the user.

## POST /api/analyze
Request: `{ "text": "<client message>", "projectTypes": ["marketing"|"webapp"|"ecommerce"|"mobile"], "customProjectType": "<optional custom type>" }` (max 4000 chars; `projectTypes` and `customProjectType` optional)

Response (see `fixtures/*.json` for complete real examples you can build the UI against):

```jsonc
{
  "version": 1,
  "source": "Build a modern website quickly.",   // RENDER THIS AS TEXT. All offsets refer to it.
  "items": [{
    "id": "i1",
    "label": "Deliverable: website",
    "category": "deliverable",     // deliverable|feature|constraint|date|responsibility|style|other
    "baseline": "scope",           // scope|timeline|content|acceptance|budget|none
    "status": "confirmed",         // confirmed | unclear   (Missing lives in `baseline`)
    "quote": "website",            // verified: exists verbatim in source
    "start": 17, "end": 24,        // source.slice(start, end) === quote  -> use for highlighting
    "reason": null,                // for unclear items: why it is unclear
    "vague": null                  // or { term, kind }
  }],
  "baseline": [{ "key": "scope", "label": "...", "status": "covered|unclear|missing", "itemIds": ["i1"] }],
  "detectedTypes": ["marketing"],  // AI-classified project types (empty when offline/ambiguous)
  "customSlots": [],               // optional LLM/fallback decision slots when customProjectType is supplied
  "questions": [{                  // already ranked, 1 = ask first
    "id": "q1", "text": "...", "priority": 1,
    "linkedTo": { "type": "unclear", "itemId": "i3" }   // or { "type": "missing", "key": "content" }
  }],
  "brief": {
    "sections": [{ "key": "scope", "label": "...", "status": "covered", "value": "website", "itemIds": ["i1"] }],
    // value is literally "To be confirmed" when nothing is confirmed
    "otherConfirmed": [{ "itemId": "i4", "text": "..." }]
  },
  "checklist": [{ "id": "c-i1", "text": "...", "kind": "deliverable", "itemId": "i1" },
                { "id": "c-content", "text": "Resolve with client: ...", "kind": "open", "key": "content" }],
  "rejected": [{ "label": "...", "quote": "...", "reason": "not_found" }],  // model quotes that failed verification
  "warnings": ["..."],             // show as a small banner
  "meta": { "mode": "llm|fallback", "provider": "groq|gemini|rules", "model": "...", "ms": 812, "sourceChars": 31 }
}
```

UI notes
- Tag mapping: `status: confirmed` -> CONFIRMED, `status: unclear` -> UNCLEAR, `baseline[].status === "missing"` -> MISSING.
- Clicking an item highlights `source.slice(start, end)`. Clicking a question highlights its `linkedTo` item (or the baseline row).
- Always show a text badge, never color alone.
- Brief, checklist and questions are starting points: make them editable client-side. Nothing is stored unless the user saves.

Error codes: `empty`, `not_actionable`, `invalid_input` (422), `too_long`, `bad_json` (400), `rate_limited` (429, `{ "error": { "code": "rate_limited", "message": "..." }, "retryAfter": <seconds> }`), `internal` (500).

## POST /api/rescan
Multi-turn client-reply re-scan. Request: `{ "replyText": "<client reply>", "turn": 1, "projectTypes": [...], "openSlots": [...], "openWords": [...] }` (max 4000 chars). Separate 10/min + 100/day rate-limit bucket from `/api/analyze`. Returns verified `promotions`, `partial`, `rejected`, `unverified`, and `diff` (`beforeClarity`, `afterClarity`, `delta`).

## GET/POST /api/history  /  GET/PATCH/DELETE /api/history/:id
Authenticated user idea history and clarification chat threads (requires session cookie + `workspace:read`/`workspace:write` permission + Origin CSRF check on writes).

## GET /api/auth/url  /  GET /api/auth/me  /  POST /api/auth/logout  /  GET/PUT/DELETE /api/workspace
Optional Google OAuth 2.0 sign-in (`/auth/callback`) and per-user cloud workspace sync backed by MongoDB.

## POST /api/drafts  /  GET /api/drafts/:id
Optional. `POST { "payload": { ... } }` -> `201 { "id" }`; `GET` -> `{ "payload" }`.
Returns `503 drafts_disabled` when no `MONGODB_URI` is set. Drafts expire after 30 days.

## GET /api/health
`{ "ok": true, "drafts": false, "mongodb": false, "googleAuth": false }`
