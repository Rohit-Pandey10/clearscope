import crypto from 'node:crypto';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken), 'utf8').digest('hex');
}

export class SessionModel {
  constructor(collection) {
    this.col = collection;
  }

  async create(userId, { userAgent = null } = {}) {
    if (typeof userId !== 'string' || !userId.trim()) {
      throw new Error('Cannot create session without a valid userId.');
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    await this.col.insertOne({
      _id: tokenHash,
      userId: userId.trim(),
      userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 512) : null,
      createdAt: now,
      expiresAt,
    });

    return { token: rawToken, expiresAt };
  }

  async findValid(rawToken) {
    if (typeof rawToken !== 'string' || rawToken.length < 32) return null;
    const tokenHash = hashSessionToken(rawToken);
    const doc = await this.col.findOne({ _id: tokenHash });
    if (!doc) return null;
    const exp = doc.expiresAt instanceof Date ? doc.expiresAt.getTime() : new Date(doc.expiresAt).getTime();
    if (exp <= Date.now()) {
      await this.col.deleteOne({ _id: tokenHash });
      return null;
    }
    return doc;
  }

  async revoke(rawToken) {
    if (typeof rawToken !== 'string' || rawToken.length < 32) return;
    const tokenHash = hashSessionToken(rawToken);
    await this.col.deleteOne({ _id: tokenHash });
  }

  async revokeAllForUser(userId) {
    if (typeof userId !== 'string' || !userId.trim()) return;
    await this.col.deleteMany({ userId: userId.trim() });
  }
}
