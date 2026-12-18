import { MongoClient } from 'mongodb';
import { ensureSchemasAndIndexes } from './schemas.js';
import { UserModel } from './User.js';
import { SessionModel } from './Session.js';
import { WorkspaceModel } from './Workspace.js';
import { DraftModel } from './Draft.js';
import { IdeaHistoryModel } from './IdeaHistory.js';
import { SampleCacheModel } from './SampleCache.js';

// Minimal in-memory MongoCollection adapter used only when MONGODB_URI is not configured (e.g. unit tests / local preview)
class MemoryCollection {
  constructor() {
    this.docs = new Map();
  }

  _matches(doc, query = {}) {
    return Object.entries(query).every(([k, v]) => doc[k] === v);
  }

  async findOne(query = {}) {
    if (query._id && Object.keys(query).length === 1) {
      const found = this.docs.get(query._id);
      return found ? { ...found } : null;
    }
    for (const doc of this.docs.values()) {
      if (this._matches(doc, query)) return { ...doc };
    }
    return null;
  }

  async insertOne(doc) {
    this.docs.set(doc._id, { ...doc });
    return { insertedId: doc._id };
  }

  async updateOne(query, update) {
    const existing = await this.findOne(query);
    if (!existing) return { matchedCount: 0, modifiedCount: 0 };
    const next = { ...existing, ...(update?.$set || {}) };
    this.docs.set(existing._id, next);
    return { matchedCount: 1, modifiedCount: 1 };
  }

  async deleteOne(query) {
    const existing = await this.findOne(query);
    if (!existing) return { deletedCount: 0 };
    this.docs.delete(existing._id);
    return { deletedCount: 1 };
  }

  async deleteMany(query) {
    let count = 0;
    for (const [id, doc] of this.docs.entries()) {
      if (this._matches(doc, query)) {
        this.docs.delete(id);
        count += 1;
      }
    }
    return { deletedCount: count };
  }

  async countDocuments(query = {}) {
    let count = 0;
    for (const doc of this.docs.values()) {
      if (this._matches(doc, query)) count += 1;
    }
    return count;
  }

  find(query = {}) {
    const matched = [];
    for (const doc of this.docs.values()) {
      if (this._matches(doc, query)) matched.push({ ...doc });
    }
    let sortSpec = null;
    let limitNum = Infinity;
    const cursor = {
      sort(spec) {
        sortSpec = spec;
        return cursor;
      },
      limit(n) {
        limitNum = n;
        return cursor;
      },
      async toArray() {
        const list = [...matched];
        if (sortSpec) {
          const [[field, dir]] = Object.entries(sortSpec);
          list.sort((a, b) => {
            const av = a[field] instanceof Date ? a[field].getTime() : a[field];
            const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
            if (av === bv) return 0;
            return (av > bv ? 1 : -1) * (dir >= 0 ? 1 : -1);
          });
        }
        return list.slice(0, limitNum);
      },
    };
    return cursor;
  }
}

export function createMemoryModels({ adminEmails = '' } = {}) {
  const users = new UserModel(new MemoryCollection(), { adminEmails });
  const sessions = new SessionModel(new MemoryCollection());
  const workspaces = new WorkspaceModel(new MemoryCollection());
  const drafts = new DraftModel(new MemoryCollection());
  const history = new IdeaHistoryModel(new MemoryCollection());
  const sampleCache = new SampleCacheModel(new MemoryCollection());
  return {
    connected: false,
    mode: 'memory',
    users,
    sessions,
    workspaces,
    drafts,
    history,
    sampleCache,
    close: async () => {},
  };
}

export async function connectDatabase({ uri, dbName = 'clearscope', adminEmails = '' } = {}) {
  if (!uri) return null;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(dbName);
  await ensureSchemasAndIndexes(db);

  return {
    connected: true,
    mode: 'mongodb',
    db,
    users: new UserModel(db.collection('users'), { adminEmails }),
    sessions: new SessionModel(db.collection('sessions')),
    workspaces: new WorkspaceModel(db.collection('workspaces')),
    drafts: new DraftModel(db.collection('drafts')),
    history: new IdeaHistoryModel(db.collection('idea_history')),
    sampleCache: new SampleCacheModel(db.collection('sample_cache')),
    close: () => client.close(),
  };
}
