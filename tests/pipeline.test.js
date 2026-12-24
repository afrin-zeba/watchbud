import Anthropic from '@anthropic-ai/sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashPin } from '../server/auth.js';
import { addEntry, buildContext } from '../server/context.js';
import { DEMO_TITLES } from '../server/demo.js';
import { createHandler } from '../server/lambda.js';
import { allowlist, claudeAccess, isAllowlisted } from '../server/access.js';
import { saveRatings } from '../server/letterboxd.js';
import { recommend, saveRequestContext } from '../server/recommend.js';
import { createMemoryStorage } from '../server/storage.js';
import { loadUser, newUser } from '../server/users.js';

// No TMDB key in tests, so the pipeline runs against the bundled sample catalog.
delete process.env.TMDB_API_KEY;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_AUTH_TOKEN;

const makeUser = (name, platforms) => Object.assign(newUser(name, 'x'), { platforms });
let user;
beforeEach(() => {
  user = makeUser('Tester', [8, 119]);
});

describe('recommend pipeline', () => {
  it('returns 6-8 picks, all on the user’s platforms, and never repeats them', async () => {
    const first = await recommend({}, user, { mode: 'surprise' });
    expect(first.picks.length).toBeGreaterThanOrEqual(6);
    expect(first.picks.length).toBeLessThanOrEqual(8);
    expect(first.fallbackReason).toBe('no_access');
    for (const p of first.picks) {
      expect(p.platforms.some((pl) => user.platforms.includes(pl.id))).toBe(true);
      expect(p.plot.length).toBeGreaterThan(20);
      expect(p.genres.length).toBeGreaterThan(0);
      expect(p.rating.value).toBeTypeOf('number');
    }
    expect(Object.keys(user.shown)).toHaveLength(first.picks.length);
    const second = await recommend({}, user, { mode: 'surprise' });
    const firstIds = new Set(first.picks.map((p) => p.tmdb_id));
    expect(second.picks.some((p) => firstIds.has(p.tmdb_id))).toBe(false);
  });

  it('discards picks the model invents and tops up from real candidates', async () => {
    let seenContext = '';
    const picker = async ({ context, candidates }) => {
      seenContext = context;
      return [
        { tmdb_id: 123456789, media_type: 'movie', plot: 'Invented film', why: 'nope' },
        { tmdb_id: candidates[0].tmdb_id, media_type: candidates[0].media_type, plot: 'Real one.', why: 'Because you said so.' },
      ];
    };
    addEntry(user, 'note', { text: 'I hate jump scares' });
    const { picks, engine } = await recommend({ picker }, user, { mode: 'surprise' });
    expect(engine).toBe('claude');
    expect(picks.length).toBe(6);
    expect(picks.every((p) => DEMO_TITLES.some((d) => d.tmdb_id === p.tmdb_id))).toBe(true);
    expect(picks[0].why).toBe('Because you said so.');
    expect(seenContext).toContain('I hate jump scares');
  });

  it('falls back to basic picks when the model call times out', async () => {
    const picker = async () => {
      throw new Anthropic.APIConnectionTimeoutError();
    };
    const result = await recommend({ picker }, user, { mode: 'surprise' });
    expect(result.engine).toBe('basic');
    expect(result.fallbackReason).toBe('timeout');
    expect(result.picks.length).toBeGreaterThanOrEqual(6);
  });

  it('prefers exact tag matches when there is no model to judge fit', async () => {
    const { picks } = await recommend({}, user, { mode: 'tags', tags: { genres: ['comedy'], type: 'any' } });
    const comedies = DEMO_TITLES.filter((d) => d.genres.includes('Comedy') && d.providers.some((p) => user.platforms.includes(p)));
    const want = Math.min(comedies.length, picks.length);
    expect(picks.slice(0, want).every((p) => p.genres.includes('Comedy'))).toBe(true);
  });

  it('excludes rejected titles and Letterboxd-rated films', async () => {
    const onPlatforms = DEMO_TITLES.filter((d) => d.media_type === 'movie' && d.providers.some((p) => user.platforms.includes(p)));
    const [rejected, rated] = onPlatforms;
    addEntry(user, 'feedback', { action: 'not_for_me', tmdb_id: rejected.tmdb_id, media_type: 'movie', title: rejected.title });
    saveRatings(user, [{ title: rated.title, year: rated.year, rating: 4, tmdb_id: null }], 'csv');

    const seen = new Set();
    for (let i = 0; i < 6; i++) {
      try {
        (await recommend({}, user, { mode: 'surprise' })).picks.forEach((p) => seen.add(p.tmdb_id));
      } catch (e) {
        expect(e.status).toBe(404); // catalog exhausted
        break;
      }
    }
    expect(seen.size).toBeGreaterThan(0);
    expect(seen.has(rejected.tmdb_id)).toBe(false);
    expect(seen.has(rated.tmdb_id)).toBe(false);
  });

  it('requires at least one platform', async () => {
    await expect(recommend({}, makeUser('Empty', []), { mode: 'surprise' })).rejects.toMatchObject({ status: 400 });
  });
});

describe('user context', () => {
  it('compiles every signal from the user document', () => {
    saveRequestContext(user, {
      mode: 'quiz',
      answers: [
        { questionId: 'mood', choice: 'light' },
        { questionId: 'loved', choice: null, text: 'Loved Jaane Bhi Do Yaaro' },
        { questionId: 'loved', choice: 'skip' },
      ],
    });
    saveRequestContext(user, { mode: 'tags', tags: { genres: ['horror'], type: 'movie' } });
    addEntry(user, 'feedback', { action: 'seen', liked: false, tmdb_id: 1, media_type: 'movie', title: 'Dull Film', year: 2001 });
    saveRatings(user, [{ title: 'Parasite', year: 2019, rating: 4.5, tmdb_id: 496243 }], 'rss');
    saveRatings(user, [{ title: 'Parasite', year: 2019, rating: null, tmdb_id: null }], 'csv'); // upsert keeps rating + id

    const mine = buildContext(user, ['Netflix']);
    expect(mine).toContain('Streaming platforms: Netflix');
    expect(mine).toContain('Light & funny');
    expect(mine).toContain('Loved Jaane Bhi Do Yaaro');
    expect(mine).not.toContain("Can't think of one");
    expect(mine).toContain('horror');
    expect(mine).toContain("Already seen: Dull Film (2001) (didn't like it)");
    expect(mine).toContain('Parasite (2019) 4.5★');
    expect(Object.values(user.ratings)).toEqual([{ title: 'Parasite', year: 2019, tmdb_id: 496243, rating: 4.5, source: 'csv' }]);

    expect(buildContext(makeUser('Other', []), [])).toBe('Name: Other');
  });
});

// The same handler Netlify invokes, driven with Lambda-style events and in-memory storage.
describe('API through the function handler', () => {
  const store = createMemoryStorage();
  const handler = createHandler(store);
  const call = async (method, path, body, cookie) => {
    const res = await handler(
      {
        httpMethod: method,
        path,
        headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https', ...(cookie ? { cookie } : {}) },
        body: body ? JSON.stringify(body) : null,
        isBase64Encoded: false,
        queryStringParameters: {},
      },
      {},
    );
    const setCookie = res.headers?.['set-cookie'] || res.multiValueHeaders?.['set-cookie']?.[0];
    return { status: res.statusCode, json: JSON.parse(res.body), cookie: setCookie?.split(';')[0], rawCookie: setCookie };
  };

  it('signs up, keeps users separate, rejects a wrong PIN, and persists picks', async () => {
    const a = await call('POST', '/api/login', { name: 'Asha', pin: '1234' });
    expect(a.status).toBe(200);
    expect(a.json.created).toBe(true);
    expect(a.rawCookie).toMatch(/HttpOnly/);
    expect(a.rawCookie).toMatch(/Secure/);

    expect((await call('GET', '/api/me', null, a.cookie)).json.user.name).toBe('Asha');
    expect((await call('GET', '/api/me')).status).toBe(401);
    expect((await call('POST', '/api/login', { name: 'ASHA', pin: '9999' })).status).toBe(401);
    expect((await call('POST', '/api/login', { name: 'asha', pin: '1234' })).json.created).toBe(false);

    await call('PUT', '/api/me/platforms', { platforms: [8, 119, 424242] }, a.cookie);
    await call('POST', '/api/context', { text: 'No horror please' }, a.cookie);
    const rec = await call('POST', '/api/recommend', { mode: 'quiz', answers: [{ questionId: 'mood', choice: 'light' }] }, a.cookie);
    expect(rec.status).toBe(200);
    expect(rec.json.picks.length).toBeGreaterThanOrEqual(6);

    const b = await call('POST', '/api/login', { name: 'Bala', pin: '4321' });
    const bCtx = await call('GET', '/api/me/context', null, b.cookie);
    expect(bCtx.json.entries).toEqual([]);
    // No platforms yet: the error is ours, so its message reaches the client.
    const bRec = await call('POST', '/api/recommend', { mode: 'surprise' }, b.cookie);
    expect(bRec.status).toBe(400);
    expect(bRec.json.error).toMatch(/platform/);

    const doc = await loadUser(store, 'asha');
    expect(doc.platforms).toEqual([8, 119]);
    expect(doc.pinHash).not.toContain('1234');
    expect(doc.entries.map((e) => e.kind)).toEqual(['note', 'quiz_answer']);
    expect(Object.keys(doc.shown)).toHaveLength(rec.json.picks.length);
    expect((await call('GET', '/api/nope', null, a.cookie)).status).toBe(404);
  });

  it('never sends ETags and marks API responses uncacheable, so repeat GETs cannot become 304s', async () => {
    const a = await call('POST', '/api/login', { name: 'Cacheless', pin: '1234' });
    const res = await handler(
      {
        httpMethod: 'GET',
        path: '/api/quiz',
        headers: { cookie: a.cookie, 'if-none-match': 'W/"anything"' },
        body: null,
        queryStringParameters: {},
      },
      {},
    );
    expect(res.statusCode).toBe(200);
    expect(res.headers.etag).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('locks a name after five wrong PINs, even with the right PIN afterwards', async () => {
    await store.set('users/lockme', Object.assign(newUser('Lockme', hashPin('1111'))));
    for (let i = 0; i < 5; i++) {
      expect((await call('POST', '/api/login', { name: 'Lockme', pin: '0000' })).status).toBe(401);
    }
    expect((await call('POST', '/api/login', { name: 'Lockme', pin: '1111' })).status).toBe(429);
  });
});

// Who may spend whose Anthropic key. A fake client stands in for the Anthropic SDK:
// it answers from the candidate list in the prompt and records which key it was built with.
describe('Claude access: allowlist, caps and bring-your-own-key', () => {
  const ENV = ['ANTHROPIC_API_KEY', 'WATCHBUD_ALLOWLIST', 'WATCHBUD_DAILY_LIMIT', 'WATCHBUD_GLOBAL_DAILY_LIMIT'];
  const SERVER_KEY = 'sk-ant-SERVER-0000000000000000';
  const THEIR_KEY = 'sk-ant-theirOwnKey_1234567890abcdef';
  const ALL = [8, 119, 2336, 237, 232, 350];
  let saved;
  beforeEach(() => {
    saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
    process.env.ANTHROPIC_API_KEY = SERVER_KEY;
    process.env.WATCHBUD_ALLOWLIST = 'Afrin, ,FRIEND';
    process.env.WATCHBUD_DAILY_LIMIT = '2';
    process.env.WATCHBUD_GLOBAL_DAILY_LIMIT = '3';
  });
  afterEach(() => {
    for (const k of ENV) saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]);
  });

  function setup({ failWith } = {}) {
    const inner = createMemoryStorage();
    const writes = [];
    const store = {
      ...inner,
      set: (k, v) => (writes.push(JSON.stringify(v)), inner.set(k, v)),
      setIfNew: (k, v) => (writes.push(JSON.stringify(v)), inner.setIfNew(k, v)),
    };
    const clientsBuiltWith = [];
    const makeClient = (apiKey) => {
      clientsBuiltWith.push(apiKey);
      return {
        messages: {
          async parse(params) {
            if (failWith) throw failWith;
            const ids = [...params.messages[0].content.matchAll(/\[(movie|tv):(\d+)\]/g)].slice(0, 6);
            return {
              stop_reason: 'end_turn',
              parsed_output: {
                picks: ids.map(([, type, id]) => ({ tmdb_id: Number(id), media_type: type, plot: 'A plot.', why: 'For you.' })),
              },
            };
          },
        },
      };
    };
    const handler = createHandler(store, { makeClient });
    const call = async (method, path, body, cookie, extra = {}) => {
      const res = await handler(
        {
          httpMethod: method,
          path,
          headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...extra },
          body: body ? JSON.stringify(body) : null,
          queryStringParameters: {},
        },
        {},
      );
      const set = res.headers?.['set-cookie'] || res.multiValueHeaders?.['set-cookie']?.[0];
      return { status: res.statusCode, json: JSON.parse(res.body), raw: res.body, cookie: set?.split(';')[0] };
    };
    const signUp = async (name) => {
      const login = await call('POST', '/api/login', { name, pin: '1234' });
      await call('PUT', '/api/me/platforms', { platforms: ALL }, login.cookie);
      return { cookie: login.cookie, login };
    };
    const picks = (cookie, extra) => call('POST', '/api/recommend', { mode: 'surprise' }, cookie, extra);
    return { call, signUp, picks, clientsBuiltWith, writes };
  }

  it('matches allowlisted names in any capitalisation, and nothing looser', () => {
    expect(allowlist()).toEqual(new Set(['afrin', 'friend']));
    for (const name of ['afrin', 'Afrin', 'AFRIN', ' aFrIn ', 'Friend', 'fRIEND']) {
      expect(isAllowlisted({ name })).toBe(true);
    }
    for (const name of ['afri', 'afrinx', 'xafrin', 'a frin', 'frien']) expect(isAllowlisted({ name })).toBe(false);
  });

  it('lets allowlisted names use the server key whichever way they type their name', async () => {
    const t = setup();
    const { cookie, login } = await t.signUp('AFRIN');
    expect(login.json.personalised).toBe(true);
    const res = await t.picks(cookie);
    expect(res.json.engine).toBe('claude');
    expect(t.clientsBuiltWith).toEqual([undefined]); // the SDK reads the server key from the environment

    // Signing in later as "afrin" is the same account, with the same allowance.
    const again = await t.call('POST', '/api/login', { name: 'afrin', pin: '1234' });
    expect(again.json.created).toBe(false);
    expect((await t.picks(again.cookie)).json.engine).toBe('claude');
  });

  it('gives everyone else basic picks and never builds a client', async () => {
    const t = setup();
    const { cookie, login } = await t.signUp('Stranger');
    expect(login.json.personalised).toBe(false);
    const res = await t.picks(cookie);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ engine: 'basic', fallbackReason: 'no_access' });
    expect(t.clientsBuiltWith).toEqual([]);
  });

  it('caps each allowlisted user per day, then falls back instead of failing', async () => {
    const t = setup();
    const { cookie } = await t.signUp('Afrin');
    expect((await t.picks(cookie)).json.engine).toBe('claude');
    expect((await t.picks(cookie)).json.engine).toBe('claude');
    const third = await t.picks(cookie);
    expect(third.status).toBe(200);
    expect(third.json).toMatchObject({ engine: 'basic', fallbackReason: 'limit' });
    expect(t.clientsBuiltWith).toHaveLength(2);
  });

  it('caps total server-key use across all users', async () => {
    const t = setup();
    const afrin = await t.signUp('Afrin');
    const friend = await t.signUp('Friend');
    await t.picks(afrin.cookie);
    await t.picks(afrin.cookie);
    expect((await t.picks(friend.cookie)).json.engine).toBe('claude'); // 3rd site-wide call
    const over = await t.picks(friend.cookie); // friend is under their own cap of 2, but the site cap is spent
    expect(over.json).toMatchObject({ engine: 'basic', fallbackReason: 'limit' });
  });

  it('lets anyone use their own key, uncapped, without storing or echoing it', async () => {
    const t = setup();
    const { cookie } = await t.signUp('Stranger');
    for (let i = 0; i < 3; i++) {
      const res = await t.picks(cookie, { 'x-anthropic-key': THEIR_KEY });
      expect(res.json.engine).toBe('claude'); // more than the per-user cap of 2
      expect(res.raw).not.toContain(THEIR_KEY);
    }
    expect(t.clientsBuiltWith).toEqual([THEIR_KEY, THEIR_KEY, THEIR_KEY]);
    expect(t.writes.some((w) => w.includes(THEIR_KEY))).toBe(false);
    // Using their own key must not eat the owner's allowance.
    const afrin = await t.signUp('Afrin');
    expect((await t.picks(afrin.cookie)).json.engine).toBe('claude');
  });

  it('prefers a viewer’s own key even when they are allowlisted, sparing the server key', async () => {
    const t = setup();
    const { cookie } = await t.signUp('Afrin');
    for (let i = 0; i < 3; i++) expect((await t.picks(cookie, { 'x-anthropic-key': THEIR_KEY })).json.engine).toBe('claude');
    expect(t.clientsBuiltWith).toEqual([THEIR_KEY, THEIR_KEY, THEIR_KEY]);
    await t.call('DELETE', '/api/me/context', null, cookie); // three rounds use up the sample catalog
    expect((await t.picks(cookie)).json.engine).toBe('claude'); // server allowance still untouched
  });

  it('rejects a malformed key without echoing it', async () => {
    const t = setup();
    const { cookie } = await t.signUp('Stranger');
    const bad = 'not-a-key-but-secret-looking-123456';
    const res = await t.picks(cookie, { 'x-anthropic-key': bad });
    expect(res.status).toBe(400);
    expect(res.raw).not.toContain(bad);
  });

  it('falls back with a clear reason when Anthropic rejects the viewer’s key', async () => {
    const rejected = Anthropic.APIError.generate(401, { error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 'invalid x-api-key', new Headers());
    const t = setup({ failWith: rejected });
    const { cookie } = await t.signUp('Stranger');
    const res = await t.picks(cookie, { 'x-anthropic-key': THEIR_KEY });
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ engine: 'basic', fallbackReason: 'bad_key' });
    expect(res.json.picks.length).toBeGreaterThanOrEqual(6);
    expect(res.raw).not.toContain(THEIR_KEY);
  });

  it('does not blame the viewer when the owner’s own key is the one rejected', async () => {
    const rejected = Anthropic.APIError.generate(401, { error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 'invalid x-api-key', new Headers());
    const t = setup({ failWith: rejected });
    const { cookie } = await t.signUp('Afrin');
    const res = await t.picks(cookie);
    expect(res.json).toMatchObject({ engine: 'basic', fallbackReason: 'unavailable' });
  });

  it('claudeAccess: no server key or no allowlist means no access', async () => {
    const store = createMemoryStorage();
    const user = newUser('Afrin', 'x');
    delete process.env.ANTHROPIC_API_KEY;
    expect(await claudeAccess({ store, user })).toEqual({ claude: null, reason: 'no_access' });
    process.env.ANTHROPIC_API_KEY = SERVER_KEY;
    process.env.WATCHBUD_ALLOWLIST = '';
    expect(await claudeAccess({ store, user })).toEqual({ claude: null, reason: 'no_access' });
    process.env.WATCHBUD_ALLOWLIST = 'afrin';
    process.env.WATCHBUD_DAILY_LIMIT = '0'; // a limit of 0 switches the server key off
    expect(await claudeAccess({ store, user })).toEqual({ claude: null, reason: 'limit' });
  });
});

describe('invite code for new accounts', () => {
  let saved;
  beforeEach(() => {
    saved = process.env.SIGNUP_CODE;
    process.env.SIGNUP_CODE = 'open-sesame-42';
  });
  afterEach(() => {
    saved === undefined ? delete process.env.SIGNUP_CODE : (process.env.SIGNUP_CODE = saved);
  });

  const setup = () => {
    const store = createMemoryStorage();
    const handler = createHandler(store);
    const call = async (method, path, body, ip = '203.0.113.7') => {
      const res = await handler(
        {
          httpMethod: method,
          path,
          headers: { 'content-type': 'application/json', 'x-nf-client-connection-ip': ip },
          body: body ? JSON.stringify(body) : null,
          queryStringParameters: {},
        },
        {},
      );
      return { status: res.statusCode, json: JSON.parse(res.body), raw: res.body };
    };
    return { store, call };
  };

  it('tells the login screen whether a code is needed, without revealing it', async () => {
    const { call } = setup();
    const on = await call('GET', '/api/config');
    expect(on.json).toEqual({ inviteRequired: true });
    expect(on.raw).not.toContain('open-sesame-42');
    delete process.env.SIGNUP_CODE;
    expect((await call('GET', '/api/config')).json).toEqual({ inviteRequired: false });
  });

  it('refuses new accounts without the right code, and creates nothing', async () => {
    const { store, call } = setup();
    expect((await call('POST', '/api/login', { name: 'Newbie', pin: '1234' })).status).toBe(401);
    expect((await call('POST', '/api/login', { name: 'Newbie', pin: '1234', code: 'wrong' })).status).toBe(401);
    expect((await call('POST', '/api/login', { name: 'Newbie', pin: '1234', code: 'OPEN-SESAME-42' })).status).toBe(401); // case-sensitive
    expect(await loadUser(store, 'newbie')).toBe(null);
  });

  it('creates the account with the right code (whitespace ignored), then needs no code to sign in', async () => {
    const { call } = setup();
    const made = await call('POST', '/api/login', { name: 'Newbie', pin: '1234', code: '  open-sesame-42 ' });
    expect(made.status).toBe(200);
    expect(made.json.created).toBe(true);
    const back = await call('POST', '/api/login', { name: 'newbie', pin: '1234' });
    expect(back.status).toBe(200);
    expect(back.json.created).toBe(false);
    // A wrong PIN is still a wrong PIN, code or no code.
    expect((await call('POST', '/api/login', { name: 'newbie', pin: '9999', code: 'open-sesame-42' })).status).toBe(401);
  });

  it('keeps working for existing users after the code is changed', async () => {
    const { call } = setup();
    await call('POST', '/api/login', { name: 'Early', pin: '1234', code: 'open-sesame-42' });
    process.env.SIGNUP_CODE = 'rotated-code';
    expect((await call('POST', '/api/login', { name: 'Early', pin: '1234' })).status).toBe(200);
    expect((await call('POST', '/api/login', { name: 'Late', pin: '1234', code: 'open-sesame-42' })).status).toBe(401);
  });

  it('locks an address out after five wrong codes, even for the right code, but not other addresses', async () => {
    const { call } = setup();
    for (let i = 0; i < 5; i++) {
      expect((await call('POST', '/api/login', { name: `Guess${i}`, pin: '1234', code: `nope${i}` })).status).toBe(401);
    }
    const locked = await call('POST', '/api/login', { name: 'Guesser', pin: '1234', code: 'open-sesame-42' });
    expect(locked.status).toBe(429);
    const other = await call('POST', '/api/login', { name: 'Friend2', pin: '1234', code: 'open-sesame-42' }, '198.51.100.9');
    expect(other.status).toBe(200);
  });

  it('lets anyone sign up when no code is set', async () => {
    delete process.env.SIGNUP_CODE;
    const { call } = setup();
    expect((await call('POST', '/api/login', { name: 'Anyone', pin: '1234' })).status).toBe(200);
  });
});
