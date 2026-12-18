import { createHash } from 'node:crypto';
import { postJson, parseJson } from '../extractors/llm.js';
import { neutralize } from '../extractors/prompt.js';
import { ALL_SLOTS } from './slots.js';
import { createGroqKeyPool, resolveGroqKeys } from './groqKeys.js';

export const CUSTOM_SLOTS_TIMEOUT_MS = 6500;
export const MAX_CUSTOM_TYPE_LENGTH = 48;
export const MAX_CUSTOM_SLOTS = 4;
const MAX_CACHE_ENTRIES = 300;
const RESERVED_SLOT_IDS = new Set(ALL_SLOTS.map((s) => s.id));
const ALLOWED_BASELINE_AREAS = new Set(['scope', 'timeline', 'content', 'acceptance', 'budget']);

export const CUSTOM_SLOTS_SYSTEM_PROMPT =
  'You are a senior agency scoping architect. A client sent a project request and the user specified a custom project type that is not in the standard list. ' +
  'Suggest 3 to 4 concrete, high-value, domain-specific clarifying slots (NOT scope, timeline, content, acceptance, or budget — those are already tracked) ' +
  'that should appear as decision tiles in the exploded prompt view for this custom project type. ' +
  'Return ONLY strict JSON matching: ' +
  '{"slots":[{"id":"snake_case_id","label":"2-4 word title","shortLabel":"<=22 char tile label","question":"Concise polite clarifying question ending with ?","risk":2,"baselineArea":"scope|timeline|content|acceptance|budget","hints":["keyword1","keyword2"],"chips":["Concrete option 1","Concrete option 2","Concrete option 3"]}]}. ' +
  'Every chip must be a realistic, positive, non-vague answer option.';

const customSlotsCache = new Map();

export function sanitizeCustomProjectType(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CUSTOM_TYPE_LENGTH);
  const alnumCount = (cleaned.match(/[\p{L}\p{N}]/gu) || []).length;
  return alnumCount >= 2 ? cleaned : '';
}

function makeCacheKey(message, customType) {
  const norm = `${String(message ?? '').toLowerCase().replace(/\s+/g, ' ').trim()}::${customType.toLowerCase()}`;
  return createHash('sha256').update(norm).digest('hex');
}

export function clearCustomSlotsCache() {
  customSlotsCache.clear();
}

function slugifySlotId(raw, fallbackIdx) {
  const slug = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const base = slug ? (slug.startsWith('custom_') ? slug : `custom_${slug}`) : `custom_slot_${fallbackIdx + 1}`;
  return RESERVED_SLOT_IDS.has(base) ? `custom_${base}` : base;
}

/**
 * Deterministic domain-tailored fallback slots when LLM keys are absent or offline.
 */
export function buildFallbackCustomSlots(rawCustomType) {
  const customType = sanitizeCustomProjectType(rawCustomType);
  if (!customType) return [];
  const lower = customType.toLowerCase();
  const groupHeading = `${customType} specific`;

  let templates;
  if (/(extension|plugin|add-?on|chrome|firefox|vscode|figma)/i.test(lower)) {
    templates = [
      {
        id: 'custom_target_hosts',
        label: 'Target platforms & versions',
        shortLabel: 'Target browsers / hosts',
        question: `Which exact browsers, host apps, or versions must this ${customType} support?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['chrome', 'firefox', 'edge', 'safari', 'manifest v3', 'vscode', 'figma'],
        chips: ['Chrome + Edge (Manifest V3)', 'Chrome + Firefox', 'Single host app only'],
      },
      {
        id: 'custom_permissions_data',
        label: 'Permissions & data access',
        shortLabel: 'Permissions & data',
        question: `What host permissions, page access, or user data does this ${customType} require?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['permissions', 'tabs', 'storage', 'cookies', 'oauth', 'privacy'],
        chips: ['Active tab + local storage only', 'Specific domain permissions', 'OAuth + cloud sync'],
      },
      {
        id: 'custom_distribution',
        label: 'Publishing & distribution',
        shortLabel: 'Store publishing',
        question: `Will this ${customType} be published to a public store or distributed privately to your team?`,
        risk: 2,
        baselineArea: 'acceptance',
        hints: ['web store', 'marketplace', 'unlisted', 'private', 'enterprise', 'sideload'],
        chips: ['Public store listing', 'Unlisted / private link', 'Internal enterprise deploy'],
      },
    ];
  } else if (/(bot|agent|automation|workflow|scraper|cli|script)/i.test(lower)) {
    templates = [
      {
        id: 'custom_triggers_channels',
        label: 'Triggers & channels',
        shortLabel: 'Triggers & channels',
        question: `Where will this ${customType} run and what events or commands should trigger it?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['slack', 'discord', 'telegram', 'whatsapp', 'cron', 'webhook', 'slash command'],
        chips: ['Webhook / slash commands', 'Scheduled cron job', 'WhatsApp / Slack channel'],
      },
      {
        id: 'custom_external_apis',
        label: 'Connected APIs & auth',
        shortLabel: 'APIs & credentials',
        question: `Which external APIs, databases, or LLM keys will this ${customType} connect to (and who supplies them)?`,
        risk: 3,
        baselineArea: 'budget',
        hints: ['api', 'webhook', 'openai', 'gemini', 'database', 'oauth', 'token'],
        chips: ['Client supplies API keys', 'Connects to 1–2 REST APIs', 'Needs new database + API'],
      },
      {
        id: 'custom_hosting_monitoring',
        label: 'Hosting & error handling',
        shortLabel: 'Hosting & alerts',
        question: `Where should this ${customType} be hosted and how should failures or retries be alerted?`,
        risk: 2,
        baselineArea: 'acceptance',
        hints: ['vps', 'serverless', 'docker', 'aws', 'railway', 'logs', 'retry', 'alert'],
        chips: ['Serverless / cloud worker', 'Client VPS + Docker', 'Auto-retry + email/Slack alerts'],
      },
    ];
  } else if (/(api|backend|microservice|sdk|platform)/i.test(lower)) {
    templates = [
      {
        id: 'custom_endpoints_schema',
        label: 'Core endpoints & payloads',
        shortLabel: 'Endpoints & schema',
        question: `Which core endpoints, resources, or data models must this ${customType} expose in v1?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['rest', 'graphql', 'crud', 'endpoints', 'openapi', 'swagger', 'schema'],
        chips: ['REST CRUD + OpenAPI spec', 'GraphQL API', 'Webhook ingest + query API'],
      },
      {
        id: 'custom_auth_rate_limits',
        label: 'Auth & rate limits',
        shortLabel: 'Auth & security',
        question: `How will consumers authenticate (API keys, JWT, OAuth) and what rate-limit or tenant rules apply?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['api key', 'jwt', 'oauth', 'rate limit', 'multi-tenant', 'rbac'],
        chips: ['API keys + per-key rate limits', 'JWT / OAuth2 user auth', 'Internal service-to-service'],
      },
      {
        id: 'custom_infra_sla',
        label: 'Database & deployment target',
        shortLabel: 'DB & hosting',
        question: `Which database and cloud environment should this ${customType} deploy to?`,
        risk: 2,
        baselineArea: 'budget',
        hints: ['postgres', 'mongodb', 'redis', 'aws', 'gcp', 'docker', 'vercel', 'render'],
        chips: ['Postgres + managed cloud', 'MongoDB + Node container', 'Deploy to client AWS/GCP'],
      },
    ];
  } else if (/(game|3d|unity|unreal|vr|ar)/i.test(lower)) {
    templates = [
      {
        id: 'custom_target_devices',
        label: 'Target platforms & engine',
        shortLabel: 'Platforms & engine',
        question: `Which platforms (Web, iOS, Android, PC) and engine should this ${customType} target?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['web', 'webgl', 'three.js', 'unity', 'godot', 'ios', 'android', 'pc'],
        chips: ['WebGL / browser', 'Unity (iOS + Android)', 'PC / Steam build'],
      },
      {
        id: 'custom_gameplay_loop',
        label: 'Core loop & level count',
        shortLabel: 'Core loop & levels',
        question: `What is the core gameplay loop, and how many levels, modes, or characters are needed for v1?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['levels', 'multiplayer', 'single-player', 'leaderboard', 'modes', 'playable'],
        chips: ['Single-player · 5 levels', 'Endless mode + leaderboard', 'Playable prototype (1 level)'],
      },
      {
        id: 'custom_art_audio',
        label: 'Art, 3D models & audio',
        shortLabel: 'Art & audio assets',
        question: `Who is supplying the 2D/3D art, animations, and sound effects for this ${customType}?`,
        risk: 2,
        baselineArea: 'content',
        hints: ['3d models', 'sprites', 'animations', 'sfx', 'music', 'assets'],
        chips: ['Client supplies art & audio', 'Licensed asset pack + custom UI', 'Need custom art & SFX included'],
      },
    ];
  } else {
    templates = [
      {
        id: 'custom_core_workflow',
        label: `${customType} core workflow`,
        shortLabel: 'Core workflow',
        question: `What are the 2–3 must-have user flows or actions for this ${customType} in v1?`,
        risk: 3,
        baselineArea: 'scope',
        hints: ['workflow', 'flow', 'features', 'users', 'journey', 'mvp'],
        chips: ['Single core user flow', 'Admin + end-user flows', 'Interactive prototype first'],
      },
      {
        id: 'custom_integrations',
        label: 'Tools & integrations',
        shortLabel: 'Integrations',
        question: `Does this ${customType} need to connect with any existing tools, APIs, or data sources?`,
        risk: 2,
        baselineArea: 'scope',
        hints: ['api', 'integration', 'database', 'crm', 'webhook', 'sync', 'export'],
        chips: ['Standalone (no external APIs)', 'Connects to 1–2 existing APIs', 'Needs database + CSV/API export'],
      },
      {
        id: 'custom_deployment',
        label: 'Delivery & hosting target',
        shortLabel: 'Delivery & hosting',
        question: `How and where will this ${customType} be hosted, packaged, or handed off at launch?`,
        risk: 2,
        baselineArea: 'acceptance',
        hints: ['hosting', 'deploy', 'cloud', 'github', 'handoff', 'environment'],
        chips: ['Deploy to client cloud account', 'Managed cloud + GitHub repo', 'Source handoff + setup docs'],
      },
    ];
  }

  return templates.map((t) => ({
    ...t,
    key: t.id,
    group: 'custom',
    groupHeading,
    customType,
  }));
}

export function validateCustomSlotsOutput(raw, rawCustomType) {
  const customType = sanitizeCustomProjectType(rawCustomType);
  if (!customType) return [];
  const groupHeading = `${customType} specific`;

  try {
    const parsed = typeof raw === 'string' ? parseJson(raw) : raw;
    const list = Array.isArray(parsed?.slots) ? parsed.slots : Array.isArray(parsed) ? parsed : [];
    const seen = new Set();
    const out = [];

    for (let i = 0; i < list.length && out.length < MAX_CUSTOM_SLOTS; i += 1) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;
      const label = String(item.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 48);
      if (label.length < 3) continue;
      const shortLabel = String(item.shortLabel || label).replace(/\s+/g, ' ').trim().slice(0, 24);
      let question = String(item.question ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (question.length < 10) {
        question = `Could you clarify the requirements for ${label.toLowerCase()}?`;
      }
      if (!question.endsWith('?')) question = `${question.replace(/[.!]+$/, '')}?`;

      let id = slugifySlotId(item.id || label, i);
      while (seen.has(id) || RESERVED_SLOT_IDS.has(id)) {
        id = `${id}_${out.length + 1}`;
      }
      seen.add(id);

      const rawRisk = Number(item.risk);
      const risk = Number.isInteger(rawRisk) && rawRisk >= 1 && rawRisk <= 3 ? rawRisk : 2;
      const rawArea = String(item.baselineArea ?? 'scope').trim().toLowerCase();
      const baselineArea = ALLOWED_BASELINE_AREAS.has(rawArea) ? rawArea : 'scope';

      const hints = Array.isArray(item.hints)
        ? item.hints
            .map((h) => String(h ?? '').trim().toLowerCase())
            .filter((h) => h.length >= 2)
            .slice(0, 8)
        : label.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);

      const chips = Array.isArray(item.chips)
        ? item.chips
            .map((c) => String(c ?? '').replace(/\s+/g, ' ').trim().slice(0, 48))
            .filter((c) => c.length >= 2)
            .slice(0, 3)
        : [];

      out.push({
        id,
        key: id,
        label,
        shortLabel,
        question,
        group: 'custom',
        groupHeading,
        customType,
        risk,
        baselineArea,
        hints: hints.length ? hints : ['requirements'],
        chips: chips.length >= 2 ? chips : ['Standard v1 setup', 'Custom configuration', 'Not needed for v1'],
      });
    }

    return out.length >= 2 ? out : [];
  } catch {
    return [];
  }
}

function buildUserMessage(message, customType) {
  return (
    `<custom_project_type>${neutralize(customType)}</custom_project_type>\n` +
    `<client_message>\n${neutralize(String(message ?? '').trim())}\n</client_message>\n` +
    'Return ONLY JSON with 3 to 4 tailored decision slots.'
  );
}

async function suggestWithGroq(message, customType, { apiKey, model, timeoutMs }) {
  const data = await postJson(
    'https://api.groq.com/openai/v1/chat/completions',
    { Authorization: `Bearer ${apiKey}` },
    {
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: CUSTOM_SLOTS_SYSTEM_PROMPT },
        { role: 'user', content: buildUserMessage(message, customType) },
      ],
    },
    timeoutMs
  );
  return data.choices?.[0]?.message?.content ?? '';
}

async function suggestWithGemini(message, customType, { apiKey, model, timeoutMs }) {
  const data = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { 'x-goog-api-key': apiKey },
    {
      systemInstruction: { parts: [{ text: CUSTOM_SLOTS_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: buildUserMessage(message, customType) }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    },
    timeoutMs
  );
  return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
}

/**
 * Creates a server-side async LLM custom-slot suggester with Groq/Gemini failover
 * and deterministic fallback. Never throws to the caller.
 */
export function makeCustomSlotSuggester(cfg = {}) {
  const timeoutMs = Number(cfg.timeoutMs) || CUSTOM_SLOTS_TIMEOUT_MS;
  const groqKeys = resolveGroqKeys(cfg);
  const groqPool = createGroqKeyPool(groqKeys);
  const groqModel = cfg.groqModel || 'llama-3.3-70b-versatile';
  const geminiKey = cfg.geminiKey || '';
  const geminiModel = cfg.geminiModel || 'gemini-2.5-flash';
  const useCache = cfg.useCache !== false;

  return async function suggest(message, rawCustomType) {
    const customType = sanitizeCustomProjectType(rawCustomType);
    if (!customType) return [];

    const key = makeCacheKey(message, customType);
    if (useCache && customSlotsCache.has(key)) {
      return customSlotsCache.get(key).map((s) => ({ ...s, hints: [...s.hints], chips: [...s.chips] }));
    }

    const attempts = [];
    if (groqPool.size > 0) {
      attempts.push(() =>
        groqPool.run((apiKey) =>
          suggestWithGroq(message, customType, { apiKey, model: groqModel, timeoutMs })
        )
      );
    }
    if (geminiKey) {
      attempts.push(() => suggestWithGemini(message, customType, { apiKey: geminiKey, model: geminiModel, timeoutMs }));
    }

    for (const run of attempts) {
      try {
        const raw = await run();
        const validated = validateCustomSlotsOutput(raw, customType);
        if (validated.length >= 2) {
          if (useCache) {
            if (customSlotsCache.size >= MAX_CACHE_ENTRIES && !customSlotsCache.has(key)) {
              const oldest = customSlotsCache.keys().next().value;
              if (oldest !== undefined) customSlotsCache.delete(oldest);
            }
            customSlotsCache.set(key, validated);
          }
          return validated;
        }
      } catch {
        // Fall through to next provider or deterministic fallback
      }
    }

    return buildFallbackCustomSlots(customType);
  };
}

