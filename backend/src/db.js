import { connectDatabase } from './models/index.js';

export { connectDatabase };

// Optional persistence. Drafts are only written when the user presses "save", and expire after 30 days.
export async function connectDrafts({ uri, dbName, adminEmails = '' }) {
  const dbModels = await connectDatabase({ uri, dbName, adminEmails });
  if (!dbModels) return null;
  return {
    save: (payload, ownerId = null) => dbModels.drafts.save(payload, ownerId),
    load: (id) => dbModels.drafts.load(id),
    close: () => dbModels.close(),
    models: dbModels,
  };
}

