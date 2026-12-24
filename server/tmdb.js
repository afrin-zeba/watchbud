import { createHash } from 'node:crypto';
import { toCandidate } from './mapping.js';

const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';
const DAY_MS = 24 * 60 * 60 * 1000;
export const REGION = 'IN';
const MAX_PARALLEL = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const hasTmdbKey = () => Boolean(process.env.TMDB_API_KEY);
/** Artwork without lettering, best first, plus the title logo. The browser picks whichever keeps faces clear of the hole. */
function discArt({ posters = [], backdrops = [], logos = [] } = {}) {
  const ranked = (list) => [...list].sort((a, b) => b.vote_count - a.vote_count || b.vote_average - a.vote_average);
  const plain = (list, size) => ranked(list.filter((i) => !i.iso_639_1)).slice(0, 4).map((i) => posterUrl(i.file_path, size));
  const pngs = ranked(logos.filter((l) => l.file_path.endsWith('.png')));
  const logo = pngs.find((l) => l.iso_639_1 === 'en') || pngs[0];
  return { art: [...plain(posters, 'w780'), ...plain(backdrops, 'w1280')], logo: posterUrl(logo?.file_path) };
}

export const posterUrl = (path, size = 'w500') => (path ? `${IMG}/${size}${path}` : null);

/** Shared response cache in storage: cache/<hash> -> { json, fetchedAt }. */
export function createCache(store) {
  const key = (k) => `cache/${createHash('sha1').update(k).digest('hex')}`;
  return {
    get: (k) => store.get(key(k)),
    put: (k, json) => store.set(key(k), { json, fetchedAt: Date.now() }),
  };
}

export function createTmdb(store, fetchImpl = fetch) {
  const cache = createCache(store);

  async function get(path, params = {}, ttl = DAY_MS) {
    const key = process.env.TMDB_API_KEY;
    if (!key) throw Object.assign(new Error('TMDB_API_KEY is not set'), { status: 503 });
    const qs = new URLSearchParams(params);
    const cacheKey = `${path}?${qs}`;
    const hit = await cache.get(cacheKey);
    if (hit && Date.now() - hit.fetchedAt < ttl) return hit.json;

    // TMDB issues two credentials: a short v3 key (query param) and a long v4 token (Bearer).
    const headers = { accept: 'application/json' };
    if (key.length > 60) headers.authorization = `Bearer ${key}`;
    else qs.set('api_key', key);

    let res;
    try {
      res = await fetchWithRetry(`${BASE}${path}?${qs}`, { headers });
    } catch {
      res = null; // network failure after retries
    }
    if (!res?.ok) {
      if (hit) return hit.json; // stale beats nothing
      throw Object.assign(new Error(`TMDB request failed (${res ? res.status : 'network error'})`), { status: 502 });
    }
    const json = await res.json();
    await cache.put(cacheKey, json);
    return json;
  }

  /** TMDB drops connections under bursts and rate-limits with 429: retry those, briefly. */
  async function fetchWithRetry(url, init, attempts = 3) {
    for (let i = 1; ; i++) {
      try {
        const res = await fetchImpl(url, init);
        if ((res.status === 429 || res.status >= 500) && i < attempts) {
          const wait = Number(res.headers.get('retry-after')) * 1000 || 0;
          await sleep(Math.min(wait || 300 * i, 2000));
          continue;
        }
        return res;
      } catch (err) {
        if (i >= attempts) throw err;
        await sleep(300 * i);
      }
    }
  }

  /** Streaming platforms available in the region, movie + TV merged, most prominent first. */
  async function providers() {
    const [movie, tv] = await Promise.all([
      get('/watch/providers/movie', { watch_region: REGION }, 7 * DAY_MS),
      get('/watch/providers/tv', { watch_region: REGION }, 7 * DAY_MS),
    ]);
    const byId = new Map();
    for (const p of [...movie.results, ...tv.results]) {
      const priority = p.display_priorities?.[REGION] ?? p.display_priority ?? 999;
      const prev = byId.get(p.provider_id);
      if (!prev || priority < prev.priority) {
        byId.set(p.provider_id, {
          id: p.provider_id,
          name: p.provider_name,
          logo: posterUrl(p.logo_path, 'w154'),
          priority,
        });
      }
    }
    return [...byId.values()]
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 30)
      .map(({ priority, ...p }) => p);
  }

  async function discover(queries) {
    const jobs = [];
    for (const q of queries) {
      for (let page = 1; page <= (q.pages || 1); page++) {
        jobs.push(() =>
          get(`/discover/${q.type}`, { ...q.params, page: String(page) }).then((r) =>
            (r.results || []).map((raw) => toCandidate(raw, q.type)),
          ),
        );
      }
    }
    // A few at a time: firing everything at once is what gets connections reset.
    const out = new Array(jobs.length);
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(MAX_PARALLEL, jobs.length) }, async () => {
        while (next < jobs.length) {
          const i = next++;
          out[i] = await jobs[i]();
        }
      }),
    );
    return out.flat();
  }

  /** Full details for a final pick: runtime, IMDb id, director (creator for series), cast, disc artwork, and where it streams in the region. */
  async function details(type, id, language) {
    const d = await get(`/${type}/${id}`, {
      append_to_response: 'external_ids,watch/providers,credits,images',
      include_image_language: [...new Set(['en', 'null', language || 'en'])].join(','),
    });
    const region = d['watch/providers']?.results?.[REGION] || {};
    // A provider can be listed under several tiers (subscription and ad-supported): show it once.
    const seen = new Set();
    const streams = [...(region.flatrate || []), ...(region.free || []), ...(region.ads || [])].filter(
      (p) => !seen.has(p.provider_id) && seen.add(p.provider_id),
    );
    return {
      imdb_id: d.imdb_id || d.external_ids?.imdb_id || null,
      runtime: d.runtime || d.episode_run_time?.[0] || null,
      seasons: d.number_of_seasons || null,
      director: (type === 'tv' ? d.created_by?.[0] : d.credits?.crew?.find((c) => c.job === 'Director'))?.name || null,
      cast: (d.credits?.cast || []).slice(0, 4).map((c) => c.name),
      disc: discArt(d.images),
      genres: (d.genres || []).map((g) => g.name),
      providers: streams.map((p) => ({
        id: p.provider_id,
        name: p.provider_name,
        logo: posterUrl(p.logo_path, 'w154'),
      })),
    };
  }

  return { get, providers, discover, details };
}
