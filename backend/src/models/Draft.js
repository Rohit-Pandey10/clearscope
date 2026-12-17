import { randomUUID } from 'node:crypto';

const ALLOWED_TYPES = new Set(['marketing', 'webapp', 'ecommerce', 'mobile']);

function sanitizePlainValue(value, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === 'string') return value.slice(0, 10000);
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => sanitizePlainValue(item, depth + 1));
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

function sanitizeTypeList(raw) {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw
        .map((t) => String(t || '').trim().toLowerCase())
        .filter((t) => ALLOWED_TYPES.has(t))
    ),
  ].slice(0, 4);
}

export function sanitizeDraftPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const clean = sanitizePlainValue(raw);
  if (!clean || typeof clean !== 'object' || Array.isArray(clean)) return null;

  if (raw.selectedTypes !== undefined) {
    clean.selectedTypes = Array.isArray(raw.selectedTypes)
      ? sanitizeTypeList(raw.selectedTypes)
      : null;
  }
  if (raw.detectedTypes !== undefined) {
    clean.detectedTypes = sanitizeTypeList(raw.detectedTypes);
  }
  if (raw.replies !== undefined) {
    clean.replies = Array.isArray(clean.replies)
      ? clean.replies
          .slice(0, 50)
          .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.text === 'string')
      : [];
  }
  if (raw.citations !== undefined) {
    clean.citations =
      clean.citations && typeof clean.citations === 'object' && !Array.isArray(clean.citations)
        ? clean.citations
        : {};
  }
  if (raw.clarityDiff !== undefined) {
    clean.clarityDiff =
      clean.clarityDiff && typeof clean.clarityDiff === 'object' && !Array.isArray(clean.clarityDiff)
        ? clean.clarityDiff
        : null;
  }
  return clean;
}

export class DraftModel {
  constructor(collection) {
    this.col = collection;
  }

  async save(payload, ownerId = null) {
    const clean = sanitizeDraftPayload(payload);
    if (!clean) {
      throw new Error('Invalid draft payload.');
    }
    const id = randomUUID();
    await this.col.insertOne({
      _id: id,
      ownerId: typeof ownerId === 'string' && ownerId.trim() ? ownerId.trim() : null,
      payload: clean,
      createdAt: new Date(),
    });
    return id;
  }

  async load(id) {
    if (typeof id !== 'string' || !id.trim()) return null;
    const d = await this.col.findOne({ _id: id.trim() });
    if (!d || !d.payload) return null;
    return sanitizeDraftPayload(d.payload);
  }
}
