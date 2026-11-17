import { getStore } from '@netlify/blobs';

/**
 * Netlify Blobs implementation of the storage interface (see storage.js).
 * Strong consistency: every request does read-modify-write on the user's document,
 * so a read must see that user's previous write.
 */
export function createBlobStorage(name = 'watchbud') {
  // Looked up per call: in Lambda-compatible functions the Blobs context is set per invocation.
  const store = () => getStore({ name, consistency: 'strong' });
  return {
    get: (key) => store().get(key, { type: 'json' }),
    async set(key, value) {
      await store().setJSON(key, value);
    },
    async setIfNew(key, value) {
      const { modified } = await store().setJSON(key, value, { onlyIfNew: true });
      return modified;
    },
    delete: (key) => store().delete(key),
  };
}
