import { MongoClient } from 'mongodb';
import { randomUUID } from 'node:crypto';

// Optional persistence. Drafts are only written when the user presses "save", and expire after 30 days.
export async function connectDrafts({ uri, dbName }) {
  if (!uri) return null;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const col = client.db(dbName).collection('drafts');
  await col.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
  return {
    async save(payload) { const id = randomUUID(); await col.insertOne({ _id: id, payload, createdAt: new Date() }); return id; },
    async load(id) { const d = await col.findOne({ _id: id }); return d ? d.payload : null; },
    close: () => client.close(),
  };
}
