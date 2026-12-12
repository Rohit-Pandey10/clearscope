import { randomUUID } from 'node:crypto';

export class DraftModel {
  constructor(collection) {
    this.col = collection;
  }

  async save(payload, ownerId = null) {
    const id = randomUUID();
    await this.col.insertOne({
      _id: id,
      ownerId: typeof ownerId === 'string' && ownerId.trim() ? ownerId.trim() : null,
      payload,
      createdAt: new Date(),
    });
    return id;
  }

  async load(id) {
    if (typeof id !== 'string' || !id.trim()) return null;
    const d = await this.col.findOne({ _id: id.trim() });
    return d ? d.payload : null;
  }
}
