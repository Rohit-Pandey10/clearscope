function resolveApiBase() {
  const configured = (import.meta.env?.VITE_API_URL ?? '').trim().replace(/\/$/, '');
  if (!configured) return '';
  if (typeof window !== 'undefined' && window.location?.origin) {
    try {
      const targetOrigin = new URL(configured, window.location.origin).origin;
      const currentHost = window.location.hostname;
      // In local dev or AI Studio previews (*.run.app), always use the same-origin Express backend
      // so HttpOnly OAuth session cookies and MongoDB APIs work without cross-origin CORS blocks.
      if (
        targetOrigin !== window.location.origin &&
        (currentHost === 'localhost' ||
          currentHost === '127.0.0.1' ||
          currentHost.endsWith('.run.app'))
      ) {
        return '';
      }
    } catch {
      return '';
    }
  }
  return configured;
}

const BASE = resolveApiBase();

async function request(path, options = {}) {
  const { timeoutMs = 15000, signal: callerSignal, ...restOptions } = options;
  const ctrl = new AbortController();
  let timedOut = false;
  const onCallerAbort = () => ctrl.abort(callerSignal?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) ctrl.abort(callerSignal.reason);
    else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }
  const timer = timeoutMs > 0
    ? setTimeout(() => {
        timedOut = true;
        ctrl.abort();
      }, timeoutMs)
    : null;

  let res;
  try {
    res = await fetch(BASE + path, {
      credentials: 'include',
      ...restOptions,
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...restOptions.headers },
    });
  } catch (e) {
    if (e.name === 'AbortError' && !timedOut) throw e;
    if (timedOut) {
      throw new Error('The ClearScope server took too long to respond. Please try again.');
    }
    throw new Error('Cannot reach the ClearScope server. Check your connection and try again.');
  } finally {
    if (timer) clearTimeout(timer);
    callerSignal?.removeEventListener?.('abort', onCallerAbort);
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok) {
    const code = typeof data?.error === 'string' ? data.error : (data?.error?.code || null);
    const retryAfterRaw =
      data?.retryAfter !== undefined && data?.retryAfter !== null
        ? Number(data.retryAfter)
        : Number(res.headers?.get?.('Retry-After'));
    const retryAfter = Number.isFinite(retryAfterRaw) && retryAfterRaw > 0 ? Math.ceil(retryAfterRaw) : null;
    const isRateLimited = res.status === 429 || code === 'rate_limited';
    const message = isRateLimited
      ? (data?.error?.message ||
        `Too many requests. Please try again in ${retryAfter ?? 60} ${(retryAfter ?? 60) === 1 ? 'second' : 'seconds'}.`)
      : (data?.error?.message ?? (typeof data?.message === 'string' ? data.message : null) ?? `The server answered with an error (${res.status}).`);
    const err = new Error(message);
    err.status = res.status;
    err.code = code;
    err.retryAfter = retryAfter;
    err.data = data;
    throw err;
  }
  return data;
}

export const analyze = (text, signalOrOptions) => {
  const isOptionsObj =
    signalOrOptions &&
    typeof signalOrOptions === 'object' &&
    !('aborted' in signalOrOptions);
  const signal = isOptionsObj ? signalOrOptions.signal : signalOrOptions;
  const projectTypes =
    isOptionsObj && Array.isArray(signalOrOptions.projectTypes)
      ? signalOrOptions.projectTypes
      : undefined;
  const customProjectType =
    isOptionsObj && typeof signalOrOptions.customProjectType === 'string' && signalOrOptions.customProjectType.trim()
      ? signalOrOptions.customProjectType.trim()
      : undefined;
  const payload = {
    text,
    ...(projectTypes !== undefined ? { projectTypes } : {}),
    ...(customProjectType !== undefined ? { customProjectType } : {}),
  };
  return request('/api/analyze', { method: 'POST', body: JSON.stringify(payload), signal });
};
export const rescanReply = (payload, signal) =>
  request('/api/rescan', { method: 'POST', body: JSON.stringify(payload), signal });
export const health = () => request('/api/health').catch(() => ({ ok: false, drafts: false, mongodb: false, googleAuth: false }));
export const saveDraft = (payload) => request('/api/drafts', { method: 'POST', body: JSON.stringify({ payload }) });
export const loadDraft = (id) => request(`/api/drafts/${encodeURIComponent(id)}`);

// Authentication & Authorization (Google Login + MongoDB)
export const getAuthMe = () =>
  request('/api/auth/me').catch(() => ({
    authenticated: false,
    user: null,
    storageMode: 'local',
    mongodbConnected: false,
    googleConfigured: false,
    callbackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/callback`,
    roles: null,
  }));
export const getGoogleAuthUrl = () => request('/api/auth/url');
export const logoutAuth = () => request('/api/auth/logout', { method: 'POST' });

// Authenticated Cloud Workspace (MongoDB)
export const getCloudWorkspace = () => request('/api/workspace');
export const saveCloudWorkspace = (workspace) =>
  request('/api/workspace', { method: 'PUT', body: JSON.stringify({ workspace }) });
export const deleteCloudWorkspace = () => request('/api/workspace', { method: 'DELETE' });

// Authenticated User Idea History (MongoDB)
export const getIdeaHistory = () => request('/api/history');
export const getIdeaById = (id) => request(`/api/history/${encodeURIComponent(id)}`);
export const createIdeaHistory = (idea) =>
  request('/api/history', { method: 'POST', body: JSON.stringify({ idea }) });
export const updateIdeaHistory = (id, idea) =>
  request(`/api/history/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ idea }),
  });
export const deleteIdeaHistory = (id) =>
  request(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });

// Admin RBAC Management
export const getAdminUsers = () => request('/api/admin/users');
export const updateAdminUserRole = (userId, role) =>
  request(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });

