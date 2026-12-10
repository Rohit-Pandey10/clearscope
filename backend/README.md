# ClearScope backend

Express API that turns a pasted client request into Confirmed / Unclear / Missing items, a draft brief,
a checklist and ranked client questions, without presenting an assumption as a client fact.

```bash
npm install
cp .env.example .env      # add GROQ_API_KEY and/or GEMINI_API_KEY (works without keys in rule-based mode)
npm run dev               # http://localhost:8080
npm test                  # 23 tests, no network or keys needed
```

How the guarantees are enforced (plain code, no model):
1. `src/lib/verifier.js`: every model quote must exist verbatim in the message (case / whitespace / curly-quote
   normalization, whole words only, min 3 chars). Failures are removed.
2. `src/analyze.js` + `src/lib/baseline.js`: "confirmed" is downgraded to "unclear" if the quote is vague (lexicon)
   or does not look like its slot (no date for timeline, no amount for budget, ...).
3. Missing = fixed baseline fields with no confirmed item. The model never decides what is missing.
4. Every question is built by code from an unclear item or a missing field, so none can be unlinked.

Provider chain: Groq -> Gemini -> rule-based fallback (`src/extractors/`). `API.md` is the frontend contract;
`fixtures/` has sample responses.
