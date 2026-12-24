import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createLockout, hashPin, makeToken, readToken, validCredentials, verifyPin } from '../server/auth.js';
import { parseRatingsCsv, parseRss, validUsername } from '../server/letterboxd.js';
import { buildDiscoverQueries, filterCandidates, prefsFromQuiz, prefsFromTags, titleKey } from '../server/mapping.js';
import { basicPicker, validatePicks } from '../server/recommend.js';
import { frame } from '../client/src/framing.js';
import { requestLabels } from '../client/src/labels.js';
import { discPose, hits, project } from '../client/src/wheel.js';
import { QUIZ, TAGS } from '../server/quiz.js';
import { createTmdb } from '../server/tmdb.js';
import { createFileStorage, createMemoryStorage, sessionSecret } from '../server/storage.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('letterboxd parsing', () => {
  it('reads films from RSS and skips non-film items', () => {
    expect(parseRss(fixture('letterboxd.rss'))).toEqual([
      { title: 'Parasite', year: 2019, rating: 4.5, tmdb_id: 496243 },
      { title: 'Tom & Jerry', year: 2021, rating: null, tmdb_id: 587807 },
    ]);
  });

  it('reads ratings.csv including quoted commas and escaped quotes', () => {
    const rows = parseRatingsCsv(fixture('ratings.csv'));
    expect(rows.map((r) => [r.title, r.year, r.rating])).toEqual([
      ['Parasite', 2019, 4.5],
      ['Crouching Tiger, Hidden Dragon', 2000, 5],
      ['The "Burbs', 1989, 1.5],
      ['Unrated Film', 2010, null],
    ]);
  });

  it('rejects a CSV that is not a ratings export', () => {
    expect(() => parseRatingsCsv('foo,bar\n1,2\n')).toThrow(/ratings\.csv/);
  });

  it('validates usernames', () => {
    expect(validUsername('film_fan99')).toBe(true);
    expect(validUsername('../etc')).toBe(false);
    expect(validUsername('a/b')).toBe(false);
  });
});

describe('preference mapping', () => {
  it('maps preset quiz choices and leaves typed answers to the model', () => {
    const prefs = prefsFromQuiz([
      { questionId: 'mood', choice: 'edge' },
      { questionId: 'company', choice: 'family_kids' },
      { questionId: 'time', choice: 'short' },
      { questionId: 'language', choice: 'south' },
      { questionId: 'familiarity', choice: null, text: 'something weird' },
    ]);
    expect(prefs).toEqual({
      genres: ['thriller', 'action'],
      vibes: ['family', 'short'],
      type: 'movie',
      languages: ['ta', 'te', 'ml', 'kn'],
    });
  });

  it('builds provider- and region-scoped discover queries', () => {
    const queries = buildDiscoverQueries(prefsFromTags({ genres: ['sci-fi', 'bogus'], type: 'any', languages: ['hi'] }), [8, 119]);
    expect(queries.map((q) => q.type)).toEqual(['movie', 'movie', 'tv', 'tv']);
    expect(queries[0].params).toMatchObject({
      watch_region: 'IN',
      with_watch_providers: '8|119',
      with_genres: '878',
      with_original_language: 'hi',
      sort_by: 'popularity.desc',
    });
    expect(queries[2].params.with_genres).toBe('10765');
  });

  it('keeps family requests kid-safe and short requests short', () => {
    const [movie] = buildDiscoverQueries({ genres: [], vibes: ['family', 'short'], type: 'movie', languages: [] }, [8]);
    expect(movie.params.without_genres).toContain('27');
    expect(movie.params.with_genres).toBe('10751|16');
    expect(movie.params['with_runtime.lte']).toBe('95');
    expect(movie.params).toMatchObject({ certification_country: 'US', 'certification.lte': 'PG' });
  });
});

const cand = (id, type = 'movie', extra = {}) => ({
  tmdb_id: id, media_type: type, title: `T${id}`, year: 2020, genres: [], overview: 'An overview.', score: 7, ...extra,
});

describe('candidate filtering and pick validation', () => {
  it('drops duplicates, shown ids, and Letterboxd-seen films', () => {
    const out = filterCandidates(
      [cand(1), cand(1), cand(2), cand(3), cand(4, 'movie', { title: 'Parasite', year: 2019 }), cand(3, 'tv'), cand(5, 'movie', { overview: '' })],
      { ids: new Set(['movie:2']), movieIds: new Set([3]), titles: new Set([titleKey('PARASITE', 2019)]) },
    );
    expect(out.map((c) => `${c.media_type}:${c.tmdb_id}`)).toEqual(['movie:1', 'tv:3']);
  });

  it('rejects picks that are not in the candidate list', () => {
    const candidates = [cand(1), cand(2), cand(3, 'tv')];
    const valid = validatePicks(
      [
        { tmdb_id: 1, media_type: 'movie', plot: 'P1', why: 'W1' },
        { tmdb_id: 999, media_type: 'movie', plot: 'invented', why: '' },
        { tmdb_id: 3, media_type: 'movie', plot: 'wrong type', why: '' },
        { tmdb_id: 1, media_type: 'movie', plot: 'dup', why: '' },
        { tmdb_id: 3, media_type: 'tv', plot: '', why: 'W3' },
      ],
      candidates,
    );
    expect(valid.map((v) => [v.candidate.tmdb_id, v.plot, v.why])).toEqual([
      [1, 'P1', 'W1'],
      [3, 'An overview.', 'W3'],
    ]);
  });

  it('basic picker returns at most eight of the best-scored', () => {
    const candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => cand(i, 'movie', { score: i }));
    const picks = basicPicker({ candidates }, () => 0);
    expect(picks.map((p) => p.tmdb_id)).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
  });
});

describe('auth', () => {
  it('hashes and verifies PINs', () => {
    const h = hashPin('1234');
    expect(h).not.toContain('1234');
    expect(verifyPin('1234', h)).toBe(true);
    expect(verifyPin('1235', h)).toBe(false);
  });

  it('rejects tampered or foreign session tokens', () => {
    const token = makeToken('a.b user', 'secret');
    expect(readToken(token, 'secret')).toBe('a.b user');
    const forged = `${Buffer.from('admin').toString('base64url')}.${token.split('.').slice(1).join('.')}`;
    expect(readToken(forged, 'secret')).toBe(null);
    expect(readToken(token, 'other')).toBe(null);
    expect(readToken('garbage', 'secret')).toBe(null);
  });

  it('validates credentials and locks out after repeated failures', async () => {
    expect(validCredentials('Afrin', '1234')).toBe(true);
    expect(validCredentials('A', '1234')).toBe(false);
    expect(validCredentials('Afrin', '12a4')).toBe(false);
    const store = createMemoryStorage();
    const lock = createLockout(store);
    for (let i = 0; i < 4; i++) await lock.fail('afrin');
    expect(await lock.isLocked('afrin')).toBe(false);
    await lock.fail('afrin');
    // Stored, so a different serverless instance sees the same lock.
    expect(await createLockout(store).isLocked('afrin')).toBe(true);
    await lock.clear('afrin');
    expect(await lock.isLocked('afrin')).toBe(false);
  });
});

describe.each([
  ['memory', () => ({ store: createMemoryStorage(), cleanup() {} })],
  ['file', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'watchbud-'));
    return { store: createFileStorage(dir), cleanup: () => rmSync(dir, { recursive: true, force: true }) };
  }],
])('%s storage', (_name, make) => {
  it('gets, sets, creates only once, and deletes', async () => {
    const { store, cleanup } = make();
    try {
      expect(await store.get('users/nobody')).toBe(null);
      expect(await store.setIfNew('users/a b/../c', { n: 1 })).toBe(true);
      expect(await store.setIfNew('users/a b/../c', { n: 2 })).toBe(false);
      expect(await store.get('users/a b/../c')).toEqual({ n: 1 });
      await store.set('users/a b/../c', { n: 3 });
      expect(await store.get('users/a b/../c')).toEqual({ n: 3 });
      await store.delete('users/a b/../c');
      expect(await store.get('users/a b/../c')).toBe(null);
      const secret = await sessionSecret(store);
      expect(secret).toHaveLength(64);
      expect(await sessionSecret(store)).toBe(secret);
    } finally {
      cleanup();
    }
  });
});

describe('tmdb client', () => {
  const page = { results: [{ id: 1, title: 'A', release_date: '2020-01-01', genre_ids: [28], overview: 'o', vote_average: 7 }] };
  const okRes = (body) => ({ ok: true, status: 200, headers: new Headers(), json: async () => body });

  it('retries dropped connections and 5xx, then succeeds', async () => {
    process.env.TMDB_API_KEY = 'k'.repeat(32);
    let calls = 0;
    const fetchImpl = async () => {
      calls++;
      if (calls === 1) throw new TypeError('fetch failed');
      if (calls === 2) return { ok: false, status: 503, headers: new Headers() };
      return okRes(page);
    };
    const tmdb = createTmdb(createMemoryStorage(), fetchImpl);
    const out = await tmdb.discover([{ type: 'movie', params: {}, pages: 1 }]);
    expect(calls).toBe(3);
    expect(out.map((c) => c.title)).toEqual(['A']);
    delete process.env.TMDB_API_KEY;
  });

  it('gives a clean error after repeated failures and never runs more than 4 requests at once', async () => {
    process.env.TMDB_API_KEY = 'k'.repeat(32);
    let active = 0;
    let peak = 0;
    const ok = async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return okRes(page);
    };
    const queries = Array.from({ length: 10 }, (_, i) => ({ type: 'movie', params: { n: i }, pages: 1 }));
    await createTmdb(createMemoryStorage(), ok).discover(queries);
    expect(peak).toBeLessThanOrEqual(4);

    const down = async () => {
      throw new TypeError('fetch failed');
    };
    await expect(createTmdb(createMemoryStorage(), down).discover([queries[0]])).rejects.toMatchObject({ status: 502 });
    delete process.env.TMDB_API_KEY;
  });

  it('lists a provider once even when it appears under several tiers', async () => {
    process.env.TMDB_API_KEY = 'k'.repeat(32);
    const hotstar = { provider_id: 2336, provider_name: 'JioHotstar', logo_path: '/h.png' };
    const detail = {
      genres: [{ name: 'Thriller' }],
      runtime: 120,
      external_ids: { imdb_id: 'tt1' },
      'watch/providers': { results: { IN: { flatrate: [hotstar], ads: [hotstar, { provider_id: 8, provider_name: 'Netflix' }] } } },
    };
    const fetchImpl = async () => okRes(detail);
    const d = await createTmdb(createMemoryStorage(), fetchImpl).details('movie', 1);
    expect(d.providers.map((p) => p.name)).toEqual(['JioHotstar', 'Netflix']);
    expect(d).toMatchObject({ director: null, cast: [] }); // no credits in the response
    delete process.env.TMDB_API_KEY;
  });

  it('reads the director for films, the creator for series, and the top four cast', async () => {
    process.env.TMDB_API_KEY = 'k'.repeat(32);
    const detail = {
      created_by: [{ name: 'Creator' }],
      credits: {
        crew: [{ job: 'Writer', name: 'Writer' }, { job: 'Director', name: 'Director' }],
        cast: ['A', 'B', 'C', 'D', 'E'].map((name) => ({ name })),
      },
    };
    const tmdb = createTmdb(createMemoryStorage(), async () => okRes(detail));
    expect(await tmdb.details('movie', 1)).toMatchObject({ director: 'Director', cast: ['A', 'B', 'C', 'D'] });
    expect((await tmdb.details('tv', 1)).director).toBe('Creator');
    delete process.env.TMDB_API_KEY;
  });

  it('lists artwork without lettering, posters before stills, and an English title logo if there is one', async () => {
    process.env.TMDB_API_KEY = 'k'.repeat(32);
    const image = (file_path, iso_639_1 = null, vote_count = 0) => ({ file_path, iso_639_1, vote_count, vote_average: 5 });
    const disc = async (images) =>
      (await createTmdb(createMemoryStorage(), async () => okRes({ images })).details('movie', 1, 'ta')).disc;
    const logos = [image('/ta.png', 'ta', 9), image('/en.svg', 'en', 9), image('/en.png', 'en')];
    const posters = [image('/lettered.jpg', 'en', 9), image('/plain.jpg'), image('/best.jpg', null, 3)];
    const url = 'https://image.tmdb.org/t/p';
    expect(await disc({ logos, posters, backdrops: [image('/still.jpg')] })).toEqual({
      art: [`${url}/w780/best.jpg`, `${url}/w780/plain.jpg`, `${url}/w1280/still.jpg`],
      logo: `${url}/w500/en.png`,
    });
    expect((await disc({ logos: logos.slice(0, 2), posters })).logo).toBe(`${url}/w500/ta.png`);
    expect(await disc(undefined)).toEqual({ art: [], logo: null });
    delete process.env.TMDB_API_KEY;
  });
});

describe('results screen helpers', () => {
  it('places discs so that the one drawn under the pointer is the one clicked', () => {
    const view = { x: 500, y: 400, size: 200 };
    const [front, next] = [discPose(0), discPose(1)];
    expect(project(front, [0, 0], view)).toEqual([500, 400]);
    for (const disc of [front, next, discPose(1, { wide: false }), discPose(0, { flip: 1 })]) {
      expect(hits(disc, project(disc, [0.7, 0.7], view), view)).toBe(true);
      expect(hits(disc, project(disc, [0.75, 0.75], view), view)).toBe(false);
    }
    expect(hits(front, project(next, [0, 0], view), view)).toBe(false);
    expect(front.matrix[8]).toBeGreaterThan(0); // printed side towards the viewer
    expect(discPose(0, { flip: 1 }).matrix[8]).toBeLessThan(0);
    expect(discPose(1, { flat: true }).matrix).toEqual(front.matrix); // reduced motion never rolls
  });

  it('frames artwork so the hole, the title and the rim all miss the faces', () => {
    const poster = { width: 780, height: 1170 };
    const title = { width: 1.1, height: 0.3 };
    const face = [0.4, 0.42, 0.2, 0.14]; // dead centre, where the hole would be
    const best = frame(poster, [face], title);
    expect(best.cost).toBeLessThan(0.1);
    const y = best.y + (face[1] + face[3] / 2) * best.height;
    const x = best.x + (face[0] + face[2] / 2) * best.width;
    expect(Math.hypot(x, y)).toBeGreaterThan(0.25);
    for (const f of [best, frame(poster, [], title), frame({ width: 1280, height: 720 }, [face], title)]) {
      expect(f.x).toBeLessThanOrEqual(-1 + 1e-9); // always covers the whole disc
      expect(f.y).toBeLessThanOrEqual(-1 + 1e-9);
      expect(f.x + f.width).toBeGreaterThanOrEqual(1 - 1e-9);
      expect(f.y + f.height).toBeGreaterThanOrEqual(1 - 1e-9);
    }
    expect(frame(poster, [[0, 0, 1, 1]], title).cost).toBeGreaterThan(0.5); // nothing can save a face this big
  });

  it('labels what the viewer asked for', () => {
    const catalog = { quiz: QUIZ, tags: TAGS };
    const answers = [{ questionId: 'mood', choice: 'light' }, { questionId: 'company', choice: null, text: 'my sister' }, { questionId: 'loved', choice: 'skip' }];
    expect(requestLabels({ mode: 'quiz', answers }, catalog)).toEqual(['Light & funny', 'my sister']);
    const tags = { genres: ['crime'], vibes: ['hidden'], languages: ['ta'], type: 'tv' };
    expect(requestLabels({ mode: 'tags', tags }, catalog)).toEqual(['Show', 'crime', 'Hidden gem', 'Tamil']);
    expect(requestLabels({ mode: 'surprise' }, null)).toEqual(['Surprise me']);
    expect(requestLabels(null, null)).toEqual([]);
  });
});
