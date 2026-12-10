import { postJson } from '../src/extractors/llm.js';

// Minimal text-in/text-out chat helpers for the evaluation only (the product never uses these).
export function makeChats(env) {
  const timeoutMs = Number(env.LLM_TIMEOUT_MS) || 30000;
  const chats = {};
  if (env.GROQ_API_KEY) chats.groq = async (system, user) => (await postJson('https://api.groq.com/openai/v1/chat/completions',
    { Authorization: `Bearer ${env.GROQ_API_KEY}` },
    { model: env.GROQ_MODEL || 'llama-3.3-70b-versatile', temperature: 0, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }, timeoutMs)).choices?.[0]?.message?.content;
  if (env.GEMINI_API_KEY) chats.gemini = async (system, user) => ((await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent`,
    { 'x-goog-api-key': env.GEMINI_API_KEY },
    { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json' } }, timeoutMs)).candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  return chats;
}
