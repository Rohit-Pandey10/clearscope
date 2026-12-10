export const MAX_CHARS = 5000;
export class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
// The returned string is what the UI must display and what all quote offsets refer to.
// The frontend must render it as TEXT (React does this by default), never as HTML.
export function sanitizeInput(raw) {
  if (typeof raw !== 'string') throw new ApiError(422, 'invalid_input', 'Send the client message as a string in "text".');
  const text = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!text) throw new ApiError(422, 'empty', 'Paste a client message first.');
  if (text.length > MAX_CHARS) throw new ApiError(422, 'too_long', `That message is ${text.length} characters. The limit is ${MAX_CHARS}.`);
  const letters = (text.match(/\p{L}/gu) || []).length;
  const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  if (words < 3 || letters < 10 || letters / text.length < 0.4)
    throw new ApiError(422, 'not_actionable', 'This does not look like a project request. Paste the client\u2019s actual message.');
  return text;
}
