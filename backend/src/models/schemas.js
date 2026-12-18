// MongoDB JSON Schemas ($jsonSchema), RBAC definitions, and index specs for ClearScope.

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  MEMBER: 'member',
  VIEWER: 'viewer',
});

export const VALID_ROLES = Object.freeze([ROLES.ADMIN, ROLES.MEMBER, ROLES.VIEWER]);

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: Object.freeze([
    'workspace:read',
    'workspace:write',
    'drafts:create',
    'admin:users',
    'admin:roles',
  ]),
  [ROLES.MEMBER]: Object.freeze([
    'workspace:read',
    'workspace:write',
    'drafts:create',
  ]),
  [ROLES.VIEWER]: Object.freeze([
    'workspace:read',
  ]),
});

export function getPermissionsForRole(role) {
  return [...(ROLE_PERMISSIONS[role] || [])];
}

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  return Array.isArray(perms) ? perms.includes(permission) : false;
}

export const USER_JSON_SCHEMA = {
  bsonType: 'object',
  required: ['_id', 'googleId', 'email', 'name', 'role', 'createdAt', 'updatedAt'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'string', minLength: 1, maxLength: 128 },
    googleId: { bsonType: 'string', minLength: 1, maxLength: 128 },
    email: { bsonType: 'string', minLength: 3, maxLength: 320 },
    name: { bsonType: 'string', minLength: 1, maxLength: 200 },
    picture: { bsonType: ['string', 'null'], maxLength: 1024 },
    role: { enum: VALID_ROLES },
    emailVerified: { bsonType: 'bool' },
    createdAt: { bsonType: 'date' },
    updatedAt: { bsonType: 'date' },
    lastLoginAt: { bsonType: 'date' },
  },
};

export const SESSION_JSON_SCHEMA = {
  bsonType: 'object',
  required: ['_id', 'userId', 'createdAt', 'expiresAt'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'string', minLength: 32, maxLength: 128 },
    userId: { bsonType: 'string', minLength: 1, maxLength: 128 },
    userAgent: { bsonType: ['string', 'null'], maxLength: 512 },
    createdAt: { bsonType: 'date' },
    expiresAt: { bsonType: 'date' },
  },
};

export const WORKSPACE_JSON_SCHEMA = {
  bsonType: 'object',
  required: ['_id', 'userId', 'requestTitle', 'brief', 'updatedAt', 'createdAt'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'string', minLength: 1, maxLength: 128 },
    userId: { bsonType: 'string', minLength: 1, maxLength: 128 },
    requestTitle: { bsonType: 'string', maxLength: 200 },
    brief: { bsonType: 'string', maxLength: 10000 },
    analysisResult: { bsonType: ['object', 'null'] },
    questions: { bsonType: 'array', maxItems: 50 },
    gaps: { bsonType: 'array', maxItems: 20 },
    recommendations: { bsonType: 'array', maxItems: 50 },
    checklist: { bsonType: 'array', maxItems: 100 },
    briefValues: { bsonType: 'object' },
    selectedTypes: { bsonType: ['array', 'null'], maxItems: 10 },
    detectedTypes: { bsonType: 'array', maxItems: 10 },
    replies: { bsonType: 'array', maxItems: 50 },
    citations: { bsonType: 'object' },
    clarityDiff: { bsonType: ['object', 'null'] },
    createdAt: { bsonType: 'date' },
    updatedAt: { bsonType: 'date' },
  },
};

export const DRAFT_JSON_SCHEMA = {
  bsonType: 'object',
  required: ['_id', 'payload', 'createdAt'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'string', minLength: 1, maxLength: 128 },
    ownerId: { bsonType: ['string', 'null'], maxLength: 128 },
    payload: { bsonType: 'object' },
    createdAt: { bsonType: 'date' },
  },
};

export const IDEA_HISTORY_JSON_SCHEMA = {
  bsonType: 'object',
  required: ['_id', 'userId', 'title', 'promptText', 'messages', 'createdAt', 'updatedAt'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'string', minLength: 1, maxLength: 128 },
    userId: { bsonType: 'string', minLength: 1, maxLength: 128 },
    title: { bsonType: 'string', minLength: 1, maxLength: 160 },
    promptText: { bsonType: 'string', minLength: 1, maxLength: 10000 },
    wordAnswers: { bsonType: 'object' },
    baselineAnswers: { bsonType: 'object' },
    selectedTypes: { bsonType: ['array', 'null'], maxItems: 10 },
    detectedTypes: { bsonType: 'array', maxItems: 10 },
    replies: { bsonType: 'array', maxItems: 50 },
    citations: { bsonType: 'object' },
    clarityDiff: { bsonType: ['object', 'null'] },
    clarityScore: { bsonType: ['int', 'double', 'long'] },
    counts: { bsonType: 'object' },
    messages: { bsonType: 'array', maxItems: 120 },
    createdAt: { bsonType: 'date' },
    updatedAt: { bsonType: 'date' },
  },
};

export const SAMPLE_CACHE_JSON_SCHEMA = {
  bsonType: 'object',
  required: ['_id', 'promptText', 'result', 'createdAt', 'updatedAt'],
  additionalProperties: false,
  properties: {
    _id: { bsonType: 'string', minLength: 1, maxLength: 160 },
    promptText: { bsonType: 'string', minLength: 1, maxLength: 4000 },
    result: { bsonType: 'object' },
    createdAt: { bsonType: 'date' },
    updatedAt: { bsonType: 'date' },
  },
};

export const COLLECTION_SCHEMAS = Object.freeze({
  users: USER_JSON_SCHEMA,
  sessions: SESSION_JSON_SCHEMA,
  workspaces: WORKSPACE_JSON_SCHEMA,
  drafts: DRAFT_JSON_SCHEMA,
  idea_history: IDEA_HISTORY_JSON_SCHEMA,
  sample_cache: SAMPLE_CACHE_JSON_SCHEMA,
});

async function ensureCollectionValidator(db, name, schema) {
  const existing = await db.listCollections({ name }, { nameOnly: true }).toArray();
  const validator = { $jsonSchema: schema };
  if (existing.length === 0) {
    await db.createCollection(name, {
      validator,
      validationLevel: 'moderate',
      validationAction: 'error',
    });
  } else {
    try {
      await db.command({
        collMod: name,
        validator,
        validationLevel: 'moderate',
        validationAction: 'error',
      });
    } catch (err) {
      // Ignore collMod permission restrictions on managed tiers while still keeping indexes active.
      console.warn(`[ClearScope][db] Skipping collMod validator update for "${name}":`, err?.message || err);
    }
  }
}

export async function ensureSchemasAndIndexes(db) {
  for (const [name, schema] of Object.entries(COLLECTION_SCHEMAS)) {
    await ensureCollectionValidator(db, name, schema);
  }

  await db.collection('users').createIndex({ googleId: 1 }, { unique: true });
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ role: 1 });

  await db.collection('sessions').createIndex({ userId: 1 });
  await db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  await db.collection('workspaces').createIndex({ userId: 1 }, { unique: true });
  await db.collection('workspaces').createIndex({ updatedAt: -1 });

  await db.collection('drafts').createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

  await db.collection('idea_history').createIndex({ userId: 1, updatedAt: -1 });
  await db.collection('sample_cache').createIndex({ updatedAt: -1 });
}
