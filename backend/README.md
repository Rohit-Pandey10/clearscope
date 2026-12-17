# ClearScope backend

Express API that turns a pasted client request into Confirmed / Unclear / Missing items, a draft brief,
a checklist and ranked client questions, without presenting an assumption as a client fact.

```bash
npm install
cp .env.example .env      # add GROQ_API_KEY and/or GEMINI_API_KEY (works without keys in rule-based mode)
npm run dev               # http://localhost:8080
npm test                  # full node --test suite, no network or keys needed
```

How the guarantees are enforced (plain code, no model):
1. `src/lib/verifier.js`: every model quote must exist verbatim in the message (case / whitespace / curly-quote
   normalization, whole words only, min 3 chars). Failures are removed.
2. `src/analyze.js` + `src/lib/baseline.js` + `src/lib/slots.js`: "confirmed" is downgraded to "unclear" if the quote
   is vague (`lexicon.js`) or fails slot plausibility guards across universal and project-type slots.
3. Missing = fixed universal + active project-type slots (`detectProjectType.js` + `slots.js`) with no confirmed item.
4. Every question is built by code from an unclear item or a missing slot, so none can be unlinked.
5. `src/rescan.js`: re-scans follow-up client replies (`POST /api/rescan`, max 4,000 chars) with verbatim quote offsets
   and clarity diffs. Rate limiting (`src/middleware/rateLimit.js`) uses separate 10/min + 100/day buckets per endpoint.

Provider chain: Groq -> Gemini -> rule-based fallback (`src/extractors/`). `API.md` is the frontend contract;
`fixtures/` has sample responses.
