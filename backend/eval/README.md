# Evaluation

`dataset.json` holds 20 labeled messages (14 English, 4 Hinglish, 1 prompt-injection, 1 rambling). Each lists which of the five baseline decisions the message *really states*. **This set is synthetic.** Before quoting results in the PDF, either swap in your own anonymized messages or describe it honestly ("20 hand-written inquiries modelled on real posts").

```bash
node eval/run.js                 # rule-based mode: offline, deterministic -> eval/report-rules.md
node eval/run.js --mode llm      # needs GROQ_API_KEY and/or GEMINI_API_KEY in .env
                                 # runs ClearScope + a plain-chatbot baseline + an LLM judge -> eval/report-llm.md
```

What is measured
- Confirmed items whose quote is not in the message (target 0; guaranteed by the verifier).
- Fields wrongly marked confirmed: the client never said it, ClearScope marked it covered (target 0).
- Stated decisions ClearScope failed to confirm (a recall cost, not a safety failure).
- Questions not linked to a quote or gap (target 0).
- LLM mode only: requirements the plain chatbot invented, per an LLM judge.

Caveats to be upfront about
- The judge is an LLM. Read `results-llm.json`, check the "invented" verdicts yourself, and correct any it got wrong before using a number.
- Gold labels were written by one person. Have a second teammate re-label a few and compare.
- Rule-mode numbers describe the offline fallback, not the Groq/Gemini path.
