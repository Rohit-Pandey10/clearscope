import { randomUUID } from 'node:crypto';

const VALID_ROLES = new Set(['user', 'assistant']);
const VALID_KINDS = new Set(['idea', 'analysis', 'question', 'answer', 'brief', 'followup', 'status']);

function sanitizePlainValue(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return null;
  if (typeof value === 'string') return value.slice(0, 6000);
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizePlainValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (
        !k ||
        k.startsWith('$') ||
        k.includes('.') ||
        k === '__proto__' ||
        k === 'constructor' ||
        k === 'prototype'
      ) {
        continue;
      }
      out[k] = sanitizePlainValue(v, depth + 1);
    }
    return out;
  }
  return null;
}

function sanitizeStringMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 40) break;
    if (
      !k ||
      k.length > 120 ||
      k.startsWith('$') ||
      k.includes('.') ||
      k === '__proto__' ||
      k === 'constructor' ||
      k === 'prototype'
    ) {
      continue;
    }
    if (typeof v === 'string' && v.trim()) {
      out[k] = v.trim().slice(0, 1000);
      count += 1;
    }
  }
  return out;
}

function sanitizeCounts(raw) {
  const safeInt = (val) => {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? Math.min(999, Math.floor(n)) : 0;
  };
  return {
    objects: safeInt(raw?.objects),
    vague: safeInt(raw?.vague),
    clear: safeInt(raw?.clear),
    missing: safeInt(raw?.missing),
  };
}

function sanitizeMessages(rawMessages) {
  if (!Array.isArray(rawMessages)) return [];
  const out = [];
  for (const m of rawMessages.slice(0, 120)) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
    const role = VALID_ROLES.has(m.role) ? m.role : null;
    const text = typeof m.text === 'string' ? m.text.trim().slice(0, 8000) : '';
    if (!role || !text) continue;
    const id =
      typeof m.id === 'string' && m.id.trim()
        ? m.id.trim().slice(0, 128)
        : `msg-${randomUUID().slice(0, 12)}`;
    const kind = VALID_KINDS.has(m.kind) ? m.kind : role === 'user' ? 'followup' : 'status';
    const createdAt =
      typeof m.createdAt === 'string' && !Number.isNaN(Date.parse(m.createdAt))
        ? m.createdAt
        : new Date().toISOString();
    const meta =
      m.meta && typeof m.meta === 'object' && !Array.isArray(m.meta)
        ? sanitizePlainValue(m.meta)
        : null;
    out.push({ id, role, kind, text, meta, createdAt });
  }
  return out;
}

function sanitizeTypeList(raw) {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(['marketing', 'webapp', 'ecommerce', 'mobile']);
  return [...new Set(raw.map((t) => String(t || '').trim().toLowerCase()).filter((t) => allowed.has(t)))].slice(0, 4);
}

function sanitizeRepliesList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 50)
    .map((r) => sanitizePlainValue(r))
    .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.text === 'string');
}

function sanitizeCitationsMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const sanitized = sanitizePlainValue(raw);
  return sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized) ? sanitized : {};
}

export function sanitizeIdeaPayload(raw, { partial = false } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const out = {};

  if (!partial || raw.title !== undefined) {
    const rawTitle = typeof raw.title === 'string' ? raw.title.trim() : '';
    const fallbackFromPrompt =
      typeof raw.promptText === 'string' ? raw.promptText.trim().slice(0, 80) : '';
    out.title = (rawTitle || fallbackFromPrompt || 'Untitled idea').slice(0, 160);
  }

  if (!partial || raw.promptText !== undefined) {
    const promptText = typeof raw.promptText === 'string' ? raw.promptText.trim().slice(0, 10000) : '';
    if (!promptText) return null;
    out.promptText = promptText;
  }

  if (!partial || raw.wordAnswers !== undefined) {
    out.wordAnswers = sanitizeStringMap(raw.wordAnswers);
  }

  if (!partial || raw.baselineAnswers !== undefined) {
    out.baselineAnswers = sanitizeStringMap(raw.baselineAnswers);
  }

  if (!partial || raw.selectedTypes !== undefined) {
    out.selectedTypes = Array.isArray(raw.selectedTypes) ? sanitizeTypeList(raw.selectedTypes) : null;
  }

  if (!partial || raw.detectedTypes !== undefined) {
    out.detectedTypes = sanitizeTypeList(raw.detectedTypes);
  }

  if (!partial || raw.customProjectType !== undefined) {
    out.customProjectType =
      typeof raw.customProjectType === 'string'
        ? raw.customProjectType.replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48)
        : '';
  }

  if (!partial || raw.rawApiData !== undefined) {
    out.rawApiData =
      raw.rawApiData && typeof raw.rawApiData === 'object' && !Array.isArray(raw.rawApiData)
        ? sanitizePlainValue(raw.rawApiData)
        : null;
  }

  if (!partial || raw.replies !== undefined) {
    out.replies = sanitizeRepliesList(raw.replies);
  }

  if (!partial || raw.citations !== undefined) {
    out.citations = sanitizeCitationsMap(raw.citations);
  }

  if (!partial || raw.clarityDiff !== undefined) {
    out.clarityDiff =
      raw.clarityDiff && typeof raw.clarityDiff === 'object' && !Array.isArray(raw.clarityDiff)
        ? sanitizePlainValue(raw.clarityDiff)
        : null;
  }

  if (!partial || raw.clarityScore !== undefined) {
    const score = Number(raw.clarityScore);
    out.clarityScore = Number.isFinite(score)
      ? Math.max(0, Math.min(100, Math.round(score)))
      : 0;
  }

  if (!partial || raw.counts !== undefined) {
    out.counts = sanitizeCounts(raw.counts);
  }

  if (!partial || raw.messages !== undefined) {
    out.messages = sanitizeMessages(raw.messages);
  }

  return out;
}

function toPublicIdea(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    title: doc.title,
    promptText: doc.promptText,
    wordAnswers: doc.wordAnswers || {},
    baselineAnswers: doc.baselineAnswers || {},
    selectedTypes: Array.isArray(doc.selectedTypes) ? doc.selectedTypes : null,
    detectedTypes: Array.isArray(doc.detectedTypes) ? doc.detectedTypes : [],
    customProjectType: typeof doc.customProjectType === 'string' ? doc.customProjectType : '',
    rawApiData: doc.rawApiData && typeof doc.rawApiData === 'object' ? doc.rawApiData : null,
    replies: Array.isArray(doc.replies) ? doc.replies : [],
    citations: doc.citations || {},
    clarityDiff: doc.clarityDiff || null,
    clarityScore: typeof doc.clarityScore === 'number' ? doc.clarityScore : 0,
    counts: doc.counts || { objects: 0, vague: 0, clear: 0, missing: 0 },
    messages: Array.isArray(doc.messages) ? doc.messages : [],
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt || null,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt || null,
  };
}

export class IdeaHistoryModel {
  constructor(collection) {
    this.col = collection;
  }

  async listByUser(userId, { limit = 50 } = {}) {
    if (typeof userId !== 'string' || !userId.trim()) return [];
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const docs = await this.col
      .find({ userId: userId.trim() })
      .sort({ updatedAt: -1 })
      .limit(safeLimit)
      .toArray();
    return docs.map(toPublicIdea);
  }

  async getForUser(userId, ideaId) {
    if (typeof userId !== 'string' || !userId.trim()) return null;
    if (typeof ideaId !== 'string' || !ideaId.trim()) return null;
    const doc = await this.col.findOne({ _id: ideaId.trim(), userId: userId.trim() });
    return toPublicIdea(doc);
  }

  async createForUser(userId, rawPayload) {
    if (typeof userId !== 'string' || !userId.trim()) {
      throw new Error('userId is required.');
    }
    const clean = sanitizeIdeaPayload(rawPayload, { partial: false });
    if (!clean) {
      return null;
    }

    const uid = userId.trim();
    const now = new Date();
    const requestedId =
      typeof rawPayload.id === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(rawPayload.id.trim())
        ? rawPayload.id.trim()
        : null;

    // If caller passes an existing idea id belonging to this user, update it cleanly (idempotent upsert)
    if (requestedId) {
      const existing = await this.col.findOne({ _id: requestedId, userId: uid });
      if (existing) {
        await this.col.updateOne(
          { _id: requestedId, userId: uid },
          { $set: { ...clean, updatedAt: now } }
        );
        return toPublicIdea({ ...existing, ...clean, updatedAt: now });
      }
    }

    const doc = {
      _id: requestedId || randomUUID(),
      userId: uid,
      ...clean,
      createdAt: now,
      updatedAt: now,
    };
    await this.col.insertOne(doc);
    return toPublicIdea(doc);
  }

  async updateForUser(userId, ideaId, rawPatch) {
    if (typeof userId !== 'string' || !userId.trim()) return null;
    if (typeof ideaId !== 'string' || !ideaId.trim()) return null;
    const uid = userId.trim();
    const id = ideaId.trim();
    const existing = await this.col.findOne({ _id: id, userId: uid });
    if (!existing) return null;

    const clean = sanitizeIdeaPayload(rawPatch, { partial: true });
    if (!clean || Object.keys(clean).length === 0) return null;

    const now = new Date();
    await this.col.updateOne({ _id: id, userId: uid }, { $set: { ...clean, updatedAt: now } });
    return toPublicIdea({ ...existing, ...clean, updatedAt: now });
  }

  async deleteForUser(userId, ideaId) {
    if (typeof userId !== 'string' || !userId.trim()) return false;
    if (typeof ideaId !== 'string' || !ideaId.trim()) return false;
    const res = await this.col.deleteOne({ _id: ideaId.trim(), userId: userId.trim() });
    return Boolean(res?.deletedCount);
  }
}
