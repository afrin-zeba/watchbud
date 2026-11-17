// Storage is a tiny key -> JSON document interface so the app runs the same on
// Netlify Blobs (production) and on local JSON files (dev) or memory (tests).
//
//   get(key)            -> object | null
//   set(key, value)     -> void                 (overwrite; last write wins)
//   setIfNew(key, value)-> boolean              (false if the key already existed)
//   delete(key)         -> void
//
// Keys used: users/<name>, locks/<name>, cache/<hash>, meta/session_secret
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function createMemoryStorage() {
  const docs = new Map();
  return {
    async get(key) {
      return docs.has(key) ? JSON.parse(docs.get(key)) : null;
    },
    async set(key, value) {
      docs.set(key, JSON.stringify(value));
    },
    async setIfNew(key, value) {
      if (docs.has(key)) return false;
      docs.set(key, JSON.stringify(value));
      return true;
    },
    async delete(key) {
      docs.delete(key);
    },
  };
}

/** One JSON file per key under `dir`. For local development only. */
export function createFileStorage(dir) {
  const file = (key) => `${path.join(dir, ...key.split('/').map(encodeURIComponent))}.json`;
  const write = async (key, value, flag) => {
    const target = file(key);
    await mkdir(path.dirname(target), { recursive: true });
    if (flag === 'wx') return writeFile(target, JSON.stringify(value), { flag });
    // Write then rename so a crash mid-write can't leave a half-written profile.
    const tmp = `${target}.${randomBytes(4).toString('hex')}.tmp`;
    await writeFile(tmp, JSON.stringify(value));
    await rename(tmp, target);
  };
  return {
    async get(key) {
      try {
        return JSON.parse(await readFile(file(key), 'utf8'));
      } catch (e) {
        if (e.code === 'ENOENT') return null;
        throw e;
      }
    },
    set: (key, value) => write(key, value),
    async setIfNew(key, value) {
      try {
        await write(key, value, 'wx');
        return true;
      } catch (e) {
        if (e.code === 'EEXIST') return false;
        throw e;
      }
    },
    delete: (key) => rm(file(key), { force: true }),
  };
}

/** Session signing secret: env var if set, otherwise generated once and kept in storage. */
export async function sessionSecret(store) {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  await store.setIfNew('meta/session_secret', { value: randomBytes(32).toString('hex') });
  return (await store.get('meta/session_secret')).value;
}
