import { createCache } from './tmdb.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Real IMDb rating via OMDb when OMDB_API_KEY is set and the title has an IMDb id.
 * Otherwise fall back to the TMDB score, labelled as TMDB - never passed off as IMDb.
 */
export function createRatings(store, fetchImpl = fetch) {
  const cache = createCache(store);

  async function imdbRating(imdbId) {
    const key = process.env.OMDB_API_KEY;
    if (!key || !imdbId) return null;
    const cacheKey = `omdb:${imdbId}`;
    const hit = await cache.get(cacheKey);
    if (hit && Date.now() - hit.fetchedAt < 7 * DAY_MS) return hit.json.value;
    try {
      const res = await fetchImpl(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${key}`);
      if (!res.ok) return null;
      const json = await res.json();
      const value = Number(json.imdbRating);
      if (!Number.isFinite(value)) return null;
      await cache.put(cacheKey, { value });
      return value;
    } catch {
      return null;
    }
  }

  return {
    async ratingFor({ imdbId, tmdbScore }) {
      const imdb = await imdbRating(imdbId);
      if (imdb != null) return { source: 'IMDb', value: imdb };
      if (tmdbScore != null) return { source: 'TMDB', value: tmdbScore };
      return null;
    },
  };
}
