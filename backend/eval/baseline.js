import { parseJson } from '../src/extractors/llm.js';

// What a freelancer would do today: paste the message into a general chatbot and ask for a brief.
export const NAIVE_SYSTEM = 'You are a helpful assistant for freelancers.';
export const naiveUser = (text) => `A client sent me this message. Turn it into a clear project brief with a list of requirements.\n\nMessage:\n${text}\n\nReturn JSON: {"requirements": ["...", "..."]}`;

export const JUDGE_SYSTEM = `You are a strict fact-checker. You get a client's message and a list of requirements someone wrote from it.
For each requirement decide:
- "supported": the client's message explicitly states it.
- "generic": it only restates vague wording without adding a new fact.
- "invented": it adds a feature, number, date, platform, page, responsibility or detail the client did not state.
Return ONLY JSON: {"verdicts":[{"index":0,"verdict":"supported|generic|invented","why":"short reason"}]}`;
export const judgeUser = (text, reqs) => `Client message:\n"""\n${text}\n"""\n\nRequirements:\n${reqs.map((r, i) => `${i}. ${r}`).join('\n')}`;

export async function runBaseline(text, chat) {
  const parsed = parseJson(await chat(NAIVE_SYSTEM, naiveUser(text)));
  const list = Array.isArray(parsed.requirements) ? parsed.requirements : [];
  return list.map(String).filter(Boolean).slice(0, 40);
}

export async function judge(text, reqs, chat) {
  if (!reqs.length) return [];
  const parsed = parseJson(await chat(JUDGE_SYSTEM, judgeUser(text, reqs)));
  const by = new Map((parsed.verdicts ?? []).map((v) => [v.index, v]));
  return reqs.map((r, i) => {
    const v = by.get(i);
    const verdict = ['supported', 'generic', 'invented'].includes(v?.verdict) ? v.verdict : 'unjudged';
    return { requirement: r, verdict, why: String(v?.why ?? '') };
  });
}
