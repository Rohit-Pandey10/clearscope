import { randomUUID } from 'node:crypto';

function sanitizePlainObject(value, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === 'string') return value.slice(0, 10000);
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => sanitizePlainObject(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      // Block MongoDB operator injection keys ($...) and prototype pollution keys
      if (!k || k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
        continue;
      }
      out[k] = sanitizePlainObject(v, depth + 1);
    }
    return out;
  }
  return null;
}

const ALLOWED_TYPES = new Set(['marketing', 'webapp', 'ecommerce', 'mobile']);

function sanitizeTypeList(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((t) => String(t || '').trim().toLowerCase()).filter((t) => ALLOWED_TYPES.has(t)))].slice(0, 4);
}

function sanitizeRepliesList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 50)
    .map((r) => sanitizePlainObject(r))
    .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.text === 'string');
}

export function sanitizeWorkspacePayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const requestTitle = typeof raw.requestTitle === 'string' ? raw.requestTitle.trim().slice(0, 200) : 'New request';
  const brief = typeof raw.brief === 'string' ? raw.brief.slice(0, 10000) : '';
  const analysisResult =
    raw.analysisResult && typeof raw.analysisResult === 'object' && !Array.isArray(raw.analysisResult)
      ? sanitizePlainObject(raw.analysisResult)
      : null;

  const questions = Array.isArray(raw.questions)
    ? raw.questions.slice(0, 50).map((q) => sanitizePlainObject(q)).filter(Boolean)
    : [];
  const gaps = Array.isArray(raw.gaps)
    ? raw.gaps.slice(0, 20).map((g) => sanitizePlainObject(g)).filter(Boolean)
    : [];
  const recommendations = Array.isArray(raw.recommendations)
    ? raw.recommendations.slice(0, 50).map((r) => sanitizePlainObject(r)).filter(Boolean)
    : [];
  const checklist = Array.isArray(raw.checklist)
    ? raw.checklist.slice(0, 100).map((c) => sanitizePlainObject(c)).filter(Boolean)
    : [];
  const briefValues =
    raw.briefValues && typeof raw.briefValues === 'object' && !Array.isArray(raw.briefValues)
      ? sanitizePlainObject(raw.briefValues)
      : {};

  const rawSelectedTypes = Array.isArray(raw.selectedTypes)
    ? raw.selectedTypes
    : Array.isArray(briefValues?._explodeSelectedTypesOverride)
      ? briefValues._explodeSelectedTypesOverride
      : null;
  const selectedTypes = Array.isArray(rawSelectedTypes) ? sanitizeTypeList(rawSelectedTypes) : null;
  const detectedTypes = sanitizeTypeList(
    Array.isArray(raw.detectedTypes) ? raw.detectedTypes : raw.analysisResult?.detectedTypes
  );
  const rawReplies = Array.isArray(raw.replies)
    ? raw.replies
    : Array.isArray(briefValues?._explodeReplies)
      ? briefValues._explodeReplies
      : [];
  const replies = sanitizeRepliesList(rawReplies);
  const rawCitations =
    raw.citations && typeof raw.citations === 'object' && !Array.isArray(raw.citations)
      ? raw.citations
      : briefValues?._explodeCitations && typeof briefValues._explodeCitations === 'object'
        ? briefValues._explodeCitations
        : {};
  const citations = sanitizePlainObject(rawCitations) || {};
  const rawClarityDiff =
    raw.clarityDiff && typeof raw.clarityDiff === 'object' && !Array.isArray(raw.clarityDiff)
      ? raw.clarityDiff
      : briefValues?._explodeClarityDiff && typeof briefValues._explodeClarityDiff === 'object'
        ? briefValues._explodeClarityDiff
        : null;
  const clarityDiff = rawClarityDiff ? sanitizePlainObject(rawClarityDiff) : null;

  return {
    requestTitle: requestTitle || 'New request',
    brief,
    analysisResult,
    questions,
    gaps,
    recommendations,
    checklist,
    briefValues,
    selectedTypes,
    detectedTypes,
    replies,
    citations,
    clarityDiff,
  };
}

export class WorkspaceModel {
  constructor(collection) {
    this.col = collection;
  }

  async getByUserId(userId) {
    if (typeof userId !== 'string' || !userId.trim()) return null;
    const doc = await this.col.findOne({ userId: userId.trim() });
    if (!doc) return null;
    return {
      id: doc._id,
      requestTitle: doc.requestTitle,
      brief: doc.brief,
      analysisResult: doc.analysisResult ?? null,
      questions: Array.isArray(doc.questions) ? doc.questions : [],
      gaps: Array.isArray(doc.gaps) ? doc.gaps : [],
      recommendations: Array.isArray(doc.recommendations) ? doc.recommendations : [],
      checklist: Array.isArray(doc.checklist) ? doc.checklist : [],
      briefValues: doc.briefValues || {},
      selectedTypes: Array.isArray(doc.selectedTypes)
        ? doc.selectedTypes
        : Array.isArray(doc.briefValues?._explodeSelectedTypesOverride)
          ? doc.briefValues._explodeSelectedTypesOverride
          : null,
      detectedTypes: Array.isArray(doc.detectedTypes)
        ? doc.detectedTypes
        : Array.isArray(doc.analysisResult?.detectedTypes)
          ? doc.analysisResult.detectedTypes
          : [],
      replies: Array.isArray(doc.replies)
        ? doc.replies
        : Array.isArray(doc.briefValues?._explodeReplies)
          ? doc.briefValues._explodeReplies
          : [],
      citations:
        doc.citations && typeof doc.citations === 'object'
          ? doc.citations
          : doc.briefValues?._explodeCitations || {},
      clarityDiff: doc.clarityDiff || doc.briefValues?._explodeClarityDiff || null,
      updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt || null,
    };
  }

  async saveForUser(userId, rawPayload) {
    if (typeof userId !== 'string' || !userId.trim()) {
      throw new Error('userId is required to save workspace.');
    }
    const clean = sanitizeWorkspacePayload(rawPayload);
    if (!clean) {
      throw new Error('Invalid workspace payload.');
    }
    const uid = userId.trim();
    const now = new Date();
    const existing = await this.col.findOne({ userId: uid });

    if (existing) {
      await this.col.updateOne(
        { _id: existing._id, userId: uid },
        { $set: { ...clean, updatedAt: now } }
      );
      return { id: existing._id, ...clean, updatedAt: now.toISOString() };
    }

    const doc = {
      _id: randomUUID(),
      userId: uid,
      ...clean,
      createdAt: now,
      updatedAt: now,
    };
    await this.col.insertOne(doc);
    return { id: doc._id, ...clean, updatedAt: now.toISOString() };
  }

  async clearForUser(userId) {
    if (typeof userId !== 'string' || !userId.trim()) return;
    await this.col.deleteOne({ userId: userId.trim() });
  }
}
