import { createHash } from 'node:crypto';
import { normalizeProjectTypes } from './slots.js';

export const INTRO_SAMPLE_PROMPTS = Object.freeze([
  'Build a modern trading website quickly.',
  'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.',
  'Need an online store that converts fast.',
]);

const CANONICAL_SAMPLE_BY_NORM = new Map(
  INTRO_SAMPLE_PROMPTS.map((p) => [p.replace(/\s+/g, ' ').trim(), p])
);

export function matchIntroSamplePrompt(rawText) {
  if (typeof rawText !== 'string') return null;
  const norm = rawText.replace(/\s+/g, ' ').trim();
  return CANONICAL_SAMPLE_BY_NORM.get(norm) || null;
}

export function buildSampleCacheKey({ text, projectTypes, customProjectType = '' } = {}) {
  const canonical = matchIntroSamplePrompt(text);
  if (!canonical) return null;
  if (typeof customProjectType === 'string' && customProjectType.trim()) {
    return null;
  }
  const hash = createHash('sha256').update(canonical).digest('hex').slice(0, 24);
  if (Array.isArray(projectTypes)) {
    const typesKey = normalizeProjectTypes(projectTypes).sort().join(',') || 'none';
    return `sample:v1:types:${typesKey}:${hash}`;
  }
  return `sample:v1:auto:${hash}`;
}
