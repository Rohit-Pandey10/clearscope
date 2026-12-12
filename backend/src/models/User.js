import { randomUUID } from 'node:crypto';
import { ROLES, VALID_ROLES, getPermissionsForRole } from './schemas.js';

function sanitizeString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeHttpsUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1024) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function parseAdminEmails(raw = '') {
  return new Set(
    String(raw || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function toPublicUser(doc) {
  if (!doc) return null;
  const role = VALID_ROLES.includes(doc.role) ? doc.role : ROLES.MEMBER;
  return {
    id: doc._id,
    email: doc.email,
    name: doc.name,
    picture: doc.picture || null,
    role,
    permissions: getPermissionsForRole(role),
    emailVerified: Boolean(doc.emailVerified),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt || null,
    lastLoginAt: doc.lastLoginAt instanceof Date ? doc.lastLoginAt.toISOString() : doc.lastLoginAt || null,
  };
}

export class UserModel {
  constructor(collection, { adminEmails = '' } = {}) {
    this.col = collection;
    this.adminEmails = adminEmails instanceof Set ? adminEmails : parseAdminEmails(adminEmails);
  }

  async findById(id) {
    if (typeof id !== 'string' || !id.trim()) return null;
    return this.col.findOne({ _id: id.trim() });
  }

  async findByGoogleId(googleId) {
    if (typeof googleId !== 'string' || !googleId.trim()) return null;
    return this.col.findOne({ googleId: googleId.trim() });
  }

  async findByEmail(email) {
    if (typeof email !== 'string' || !email.trim()) return null;
    return this.col.findOne({ email: email.trim().toLowerCase() });
  }

  async upsertFromGoogleProfile(profile) {
    const googleId = sanitizeString(profile?.sub || profile?.googleId, 128);
    const email = sanitizeString(profile?.email, 320).toLowerCase();
    const name = sanitizeString(profile?.name || email.split('@')[0] || 'Google User', 200);
    const picture = sanitizeHttpsUrl(profile?.picture);
    const emailVerified = Boolean(profile?.email_verified ?? profile?.emailVerified ?? true);

    if (!googleId || !email) {
      throw new Error('Google profile is missing required sub or email.');
    }

    const now = new Date();
    const existing = (await this.findByGoogleId(googleId)) || (await this.findByEmail(email));

    if (existing) {
      const promotedRole = this.adminEmails.has(email) ? ROLES.ADMIN : existing.role;
      const updated = {
        ...existing,
        googleId,
        email,
        name,
        picture,
        emailVerified,
        role: promotedRole,
        updatedAt: now,
        lastLoginAt: now,
      };
      await this.col.updateOne(
        { _id: existing._id },
        {
          $set: {
            googleId,
            email,
            name,
            picture,
            emailVerified,
            role: promotedRole,
            updatedAt: now,
            lastLoginAt: now,
          },
        }
      );
      return updated;
    }

    const existingCount = await this.col.countDocuments({});
    const initialRole =
      this.adminEmails.has(email) || existingCount === 0 ? ROLES.ADMIN : ROLES.MEMBER;

    const doc = {
      _id: randomUUID(),
      googleId,
      email,
      name,
      picture,
      role: initialRole,
      emailVerified,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };
    await this.col.insertOne(doc);
    return doc;
  }

  async listUsers({ limit = 50 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100));
    const docs = await this.col
      .find({})
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .toArray();
    return docs.map(toPublicUser);
  }

  async updateRole(userId, nextRole) {
    if (typeof userId !== 'string' || !userId.trim()) {
      return { error: 'invalid_user_id', user: null };
    }
    if (!VALID_ROLES.includes(nextRole)) {
      return { error: 'invalid_role', user: null };
    }
    const target = await this.findById(userId);
    if (!target) {
      return { error: 'not_found', user: null };
    }
    if (target.role === ROLES.ADMIN && nextRole !== ROLES.ADMIN) {
      const adminCount = await this.col.countDocuments({ role: ROLES.ADMIN });
      if (adminCount <= 1) {
        return { error: 'last_admin', user: null };
      }
    }
    const now = new Date();
    await this.col.updateOne(
      { _id: target._id },
      { $set: { role: nextRole, updatedAt: now } }
    );
    return { error: null, user: toPublicUser({ ...target, role: nextRole, updatedAt: now }) };
  }
}
