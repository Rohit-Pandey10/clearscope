import { buildSystemPrompt, userPrompt, validateExtractionPayload } from './prompt.js';
import { UNIVERSAL_SLOTS } from '../lib/slots.js';

export async function postJson(url, headers, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.status = res.status;
      const ra = Number(res.headers?.get?.('retry-after'));
      if (Number.isFinite(ra) && ra > 0) err.retryAfter = ra;
      throw err;
    }
    return await res.json();
  } finally { clearTimeout(timer); }
}
// Models sometimes wrap JSON in markdown fences or add a sentence around it.
export function parseJson(raw) {
  let s = String(raw ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(s); } catch {
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a !== -1 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error('model did not return JSON');
  }
}

export async function groqExtract(text, { apiKey, model, timeoutMs, slots = UNIVERSAL_SLOTS }) {
  const systemPrompt = buildSystemPrompt(slots);
  const data = await postJson('https://api.groq.com/openai/v1/chat/completions', { Authorization: `Bearer ${apiKey}` }, {
    model, temperature: 0, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt(text) }],
  }, timeoutMs);
  return validateExtractionPayload(parseJson(data.choices?.[0]?.message?.content), slots);
}

export async function geminiExtract(text, { apiKey, model, timeoutMs, slots = UNIVERSAL_SLOTS }) {
  const systemPrompt = buildSystemPrompt(slots);
  const data = await postJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { 'x-goog-api-key': apiKey }, {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt(text) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  }, timeoutMs);
  return validateExtractionPayload(parseJson((data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('')), slots);
}
