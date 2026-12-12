const BASE = (import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '');

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(BASE + path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Cannot reach the ClearScope server. Check your connection and try again.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok) throw new Error(data?.error?.message ?? `The server answered with an error (${res.status}).`);
  return data;
}

export const analyze = (text, signal) => request('/api/analyze', { method: 'POST', body: JSON.stringify({ text }), signal });
export const health = () => request('/api/health').catch(() => ({ ok: false, drafts: false }));
export const saveDraft = (payload) => request('/api/drafts', { method: 'POST', body: JSON.stringify({ payload }) });
export const loadDraft = (id) => request(`/api/drafts/${encodeURIComponent(id)}`);
