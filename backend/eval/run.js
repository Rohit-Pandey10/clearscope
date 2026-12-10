// Usage:
//   node eval/run.js                 rule-based mode: offline, no keys, deterministic
//   node eval/run.js --mode llm      needs GROQ_API_KEY and/or GEMINI_API_KEY (in .env or the shell).
//                                    Also runs the plain-chatbot baseline and an LLM judge.
import dotenv from 'dotenv';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze } from '../src/analyze.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import { makeExtractor } from '../src/extractors/index.js';
import { scoreCase, aggregate } from './metrics.js';
import { runBaseline, judge } from './baseline.js';
import { makeChats } from './chat.js';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../.env') });
dotenv.config({ path: resolve(here, '../../.env') });

const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'rules';
const data = JSON.parse(readFileSync(new URL('./dataset.json', import.meta.url), 'utf8'));
const env = process.env;

let extract; let chats = {};
if (mode === 'llm') {
  chats = makeChats(env);
  if (!Object.keys(chats).length) { console.error('Add GROQ_API_KEY and/or GEMINI_API_KEY to .env for --mode llm.'); process.exit(1); }
  extract = makeExtractor({ groqKey: env.GROQ_API_KEY, groqModel: env.GROQ_MODEL || 'llama-3.3-70b-versatile', geminiKey: env.GEMINI_API_KEY, geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash', timeoutMs: 30000 });
} else {
  extract = async (t) => ({ items: fallbackExtract(t), mode: 'fallback', provider: 'rules', model: null, warnings: [] });
}
const baselineChat = chats.groq ?? chats.gemini;
const judgeChat = chats.gemini && chats.gemini !== baselineChat ? chats.gemini : baselineChat; // prefer a different model as judge
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const rows = []; const detail = []; const base = [];
for (const c of data.cases) {
  const res = await analyze(c.text, { extract });
  const row = scoreCase(res, c.covered); rows.push(row);
  detail.push({ id: c.id, lang: c.lang, mode: res.meta.mode, provider: res.meta.provider, ...row, rejected: res.rejected.length });
  if (mode === 'llm') {
    try {
      const reqs = await runBaseline(c.text, baselineChat);
      const verdicts = await judge(c.text, reqs, judgeChat);
      base.push({ id: c.id, verdicts });
    } catch (e) { base.push({ id: c.id, error: e.message, verdicts: [] }); }
    await sleep(500);
  }
}

const agg = aggregate(rows);
const pct = (x) => `${(x * 100).toFixed(0)}%`;
const lines = [`# ClearScope evaluation (${mode} mode)`, '',
  `Dataset: ${data.cases.length} messages (${data.note})`, '',
  '## ClearScope', '',
  `- Fields checked: ${agg.fields} (${agg.messages} messages x 5 baseline decisions)`,
  `- Confirmed items whose quote is NOT in the message: **${agg.unsupportedQuotes}**`,
  `- Fields wrongly marked confirmed (client never said it): **${agg.falseConfirmedFields}** in ${agg.messagesWithFalseConfirmed} messages`,
  `- Real gaps flagged (missing or unclear): ${pct(agg.gapRecall)}`,
  `- Stated decisions we failed to confirm: ${agg.hardMisses} shown as missing, ${agg.softMisses} shown as unclear`,
  `- Questions not linked to a quote or gap: **${agg.orphanQuestions}** of ${agg.questions}`, ''];
if (mode === 'llm') {
  const all = base.flatMap((b) => b.verdicts);
  const n = (v) => all.filter((x) => x.verdict === v).length;
  lines.push('## Plain chatbot baseline (same model family, naive prompt)', '',
    `- Requirements produced: ${all.length}`, `- Supported by the message: ${n('supported')}`, `- Generic restatements: ${n('generic')}`,
    `- **Invented (not in the message): ${n('invented')}** (${all.length ? pct(n('invented') / all.length) : '0%'})`, `- Unjudged: ${n('unjudged')}`,
    `- Messages where the chatbot invented something: ${base.filter((b) => b.verdicts.some((v) => v.verdict === 'invented')).length} of ${base.length}`, '',
    'These verdicts come from an LLM judge. Read the invented ones in results.json yourself and correct any the judge got wrong before quoting a number.', '');
}
lines.push('## Per message', '', '| id | lang | false confirmed | stated but not confirmed | orphan questions |', '|---|---|---|---|---|',
  ...detail.map((d) => `| ${d.id} | ${d.lang} | ${d.falseConfirmed.join(', ') || '-'} | ${[...d.hardMiss.map((k) => `${k} (missing)`), ...d.softMiss.map((k) => `${k} (unclear)`)].join(', ') || '-'} | ${d.orphanQuestions} |`));
const out = new URL(`./report-${mode}.md`, import.meta.url);
writeFileSync(out, lines.join('\n') + '\n');
writeFileSync(new URL(`./results-${mode}.json`, import.meta.url), JSON.stringify({ aggregate: agg, detail, baseline: base }, null, 2));
console.log(lines.join('\n'));
