function sanitizePlain(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return null;
  if (typeof value === 'string') return value.slice(0, 10000);
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 150).map((item) => sanitizePlain(item, depth + 1));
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
      out[k] = sanitizePlain(v, depth + 1);
    }
    return out;
  }
  return null;
}

export class SampleCacheModel {
  constructor(collection) {
    this.col = collection;
  }

  async get(cacheKey) {
    if (typeof cacheKey !== 'string' || !cacheKey.trim()) return null;
    const doc = await this.col.findOne({ _id: cacheKey.trim() });
    if (!doc || !doc.result || typeof doc.result !== 'object') return null;
    return sanitizePlain(doc.result);
  }

  async set(cacheKey, promptText, rawResult) {
    if (typeof cacheKey !== 'string' || !cacheKey.trim()) return null;
    if (typeof promptText !== 'string' || !promptText.trim()) return null;
    if (!rawResult || typeof rawResult !== 'object' || Array.isArray(rawResult)) return null;

    const id = cacheKey.trim().slice(0, 160);
    const cleanPrompt = promptText.trim().slice(0, 4000);
    const cleanResult = sanitizePlain(rawResult);
    if (!cleanResult || typeof cleanResult !== 'object') return null;

    const now = new Date();
    const existing = await this.col.findOne({ _id: id });
    if (existing) {
      await this.col.updateOne(
        { _id: id },
        { $set: { promptText: cleanPrompt, result: cleanResult, updatedAt: now } }
      );
      return cleanResult;
    }

    try {
      await this.col.insertOne({
        _id: id,
        promptText: cleanPrompt,
        result: cleanResult,
        createdAt: now,
        updatedAt: now,
      });
    } catch {
      await this.col.updateOne(
        { _id: id },
        { $set: { promptText: cleanPrompt, result: cleanResult, updatedAt: now } }
      );
    }
    return cleanResult;
  }
}
