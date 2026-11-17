// One JSON document per user - the "user context file". Everything watchbud knows
// about a person lives here: PIN hash, platforms, context entries, Letterboxd ratings
// and the titles already shown.

const MAX_ENTRIES = 1000;

export const normName = (name) => name.trim().toLowerCase();
const userKey = (id) => `users/${id}`;

export function newUser(name, pinHash) {
  return {
    id: normName(name),
    name: name.trim(),
    pinHash,
    platforms: [],
    letterboxdUsername: null,
    createdAt: new Date().toISOString(),
    nextEntryId: 1,
    entries: [], // { id, kind, payload, createdAt }
    ratings: {}, // titleKey -> { title, year, tmdb_id, rating, source }
    shown: {}, // "movie:123" -> { title, at }
    usage: { date: null, count: 0 }, // server-key recommendations used today (UTC)
  };
}

export const loadUser = (store, id) => store.get(userKey(id));

/** Returns false if a user with that name already exists. */
export const createUser = (store, doc) => store.setIfNew(userKey(doc.id), doc);

export async function saveUser(store, doc) {
  if (doc.entries.length > MAX_ENTRIES) doc.entries = doc.entries.slice(-MAX_ENTRIES);
  await store.set(userKey(doc.id), doc);
}

export function publicUser(doc) {
  return {
    id: doc.id,
    name: doc.name,
    platforms: doc.platforms,
    letterboxdUsername: doc.letterboxdUsername,
  };
}
