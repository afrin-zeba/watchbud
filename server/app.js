import express from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import {
  clearSession, createLockout, hashPin, sessionUserId, setSession, validCredentials, verifyPin,
} from './auth.js';
import { claudeAccess, serverKeyEnabledFor, validByokKey } from './access.js';
import { addEntry, buildContext, describeEntry, listEntries } from './context.js';
import { DEMO_PROVIDERS } from './demo.js';
import { fetchRss, parseRatingsCsv, saveRatings, validUsername } from './letterboxd.js';
import { QUIZ, TAGS } from './quiz.js';
import { createRatings } from './ratings.js';
import { recommend, saveRequestContext } from './recommend.js';
import { sessionSecret } from './storage.js';
import { createTmdb, hasTmdbKey } from './tmdb.js';
import { createUser, loadUser, newUser, normName, publicUser, saveUser } from './users.js';

const fail = (status, message) => Object.assign(new Error(message), { status });

/**
 * The API as an Express app. `store` is any implementation of the storage interface
 * (see storage.js). Used by the local server (index.js) and the Netlify function.
 * Each handler changes the user's document in memory and saves it once.
 */
export async function createApp(store, { makeClient } = {}) {
  const app = express();
  const secret = await sessionSecret(store);
  const lockout = createLockout(store);
  const tmdb = createTmdb(store);
  const ratings = createRatings(store);
  const deps = { tmdb, ratings, makeClient };

  // API responses are per-user and always fresh: no ETags (which turn repeat GETs into 304s)
  // and nothing for a browser or CDN to cache.
  app.set('etag', false);
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Netlify buffers function request bodies up to 6 MB.
  app.use(express.json({ limit: '5mb' }));

  const auth = async (req, _res, next) => {
    const id = sessionUserId(req, secret);
    const doc = id && (await loadUser(store, id));
    if (!doc) throw fail(401, 'Please sign in');
    req.user = doc;
    next();
  };

  // `personalised`: whether this user's picks can use the owner's key. Anyone can still
  // get personalised picks by adding their own key in the browser.
  const status = (user) => ({ demo: !hasTmdbKey(), personalised: serverKeyEnabledFor(user) });
  const providerList = async () => (hasTmdbKey() ? tmdb.providers() : DEMO_PROVIDERS);

  // --- auth -------------------------------------------------------------
  // New accounts need the invite code when SIGNUP_CODE is set; signing in to an existing
  // account never does. Public, so the login screen knows whether to ask for a code.
  const inviteRequired = () => Boolean(process.env.SIGNUP_CODE?.trim());
  const sha = (v) => createHash('sha256').update(String(v)).digest();
  const inviteMatches = (code) => timingSafeEqual(sha(code ?? ''), sha(process.env.SIGNUP_CODE.trim()));
  const clientIp = (req) =>
    String(req.headers['x-nf-client-connection-ip'] || req.headers['x-forwarded-for'] || req.ip || 'unknown')
      .split(',')[0]
      .trim();

  app.get('/api/config', (_req, res) => res.json({ inviteRequired: inviteRequired() }));

  app.post('/api/login', async (req, res) => {
    const { name, pin } = req.body || {};
    if (!validCredentials(name, pin)) throw fail(400, 'Enter a name (2-30 characters) and a 4-digit PIN');
    const id = normName(name);
    if (await lockout.isLocked(id)) throw fail(429, 'Too many wrong PINs. Try again in 15 minutes.');

    let doc = await loadUser(store, id);
    let created = false;
    if (!doc) {
      if (inviteRequired()) {
        // Guessing the code is rate-limited per address, like guessing a PIN is per name.
        const guard = `invite:${clientIp(req)}`;
        if (await lockout.isLocked(guard)) throw fail(429, 'Too many wrong invite codes. Try again in 15 minutes.');
        if (!inviteMatches(String(req.body?.code ?? '').trim())) {
          await lockout.fail(guard);
          // 401, not 403: `netlify dev` treats a 403 from a function as a missing static file
          // and retries /api/login.html and friends, which would hide this message.
          throw fail(401, 'You need a valid invite code to create an account.');
        }
        await lockout.clear(guard);
      }
      doc = newUser(name, hashPin(pin));
      created = await createUser(store, doc);
      // Lost a race with another sign-up for the same name: treat as an existing user.
      if (!created) doc = await loadUser(store, id);
    }
    if (!created) {
      if (!verifyPin(pin, doc.pinHash)) {
        await lockout.fail(id);
        throw fail(401, 'That name is taken and the PIN does not match');
      }
      await lockout.clear(id);
    }
    setSession(req, res, doc.id, secret);
    res.json({ user: publicUser(doc), created, ...status(doc) });
  });

  app.post('/api/logout', (_req, res) => {
    clearSession(res);
    res.json({ ok: true });
  });

  app.get('/api/me', auth, (req, res) => res.json({ user: publicUser(req.user), ...status(req.user) }));

  // --- catalog ----------------------------------------------------------
  app.get('/api/providers', auth, async (_req, res) => res.json({ providers: await providerList() }));
  app.get('/api/quiz', auth, (_req, res) => res.json({ quiz: QUIZ, tags: TAGS }));

  app.put('/api/me/platforms', auth, async (req, res) => {
    const ids = req.body?.platforms;
    if (!Array.isArray(ids) || !ids.every(Number.isInteger)) throw fail(400, 'platforms must be a list of ids');
    const known = new Set((await providerList()).map((p) => p.id));
    req.user.platforms = [...new Set(ids)].filter((id) => known.has(id));
    await saveUser(store, req.user);
    res.json({ user: publicUser(req.user) });
  });

  // --- context ----------------------------------------------------------
  app.get('/api/me/context', auth, async (req, res) => {
    const user = req.user;
    const names = (await providerList()).filter((p) => user.platforms.includes(p.id)).map((p) => p.name);
    const entries = listEntries(user);
    res.json({
      text: buildContext(user, names),
      entries: entries.map((e) => ({ id: e.id, kind: e.kind, text: describeEntry(e), createdAt: e.createdAt })).reverse(),
      saved: entries.filter((e) => e.kind === 'feedback' && e.payload.action === 'save').map((e) => e.payload).reverse(),
      letterboxdCount: Object.keys(user.ratings).length,
    });
  });

  app.post('/api/context', auth, async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 500) : '';
    if (!text) throw fail(400, 'Nothing to save');
    addEntry(req.user, 'note', { text });
    await saveUser(store, req.user);
    res.json({ ok: true });
  });

  app.delete('/api/me/context/:id', auth, async (req, res) => {
    const id = Number(req.params.id);
    req.user.entries = req.user.entries.filter((e) => e.id !== id);
    await saveUser(store, req.user);
    res.json({ ok: true });
  });

  app.delete('/api/me/context', auth, async (req, res) => {
    req.user.entries = [];
    req.user.shown = {};
    await saveUser(store, req.user);
    res.json({ ok: true });
  });

  // --- letterboxd -------------------------------------------------------
  app.post('/api/letterboxd/username', auth, async (req, res) => {
    const username = String(req.body?.username || '').trim().replace(/^@/, '');
    if (!validUsername(username)) throw fail(400, 'Enter a valid Letterboxd username');
    const entries = await fetchRss(username);
    const total = saveRatings(req.user, entries, 'rss');
    req.user.letterboxdUsername = username;
    await saveUser(store, req.user);
    res.json({ imported: entries.length, total, username });
  });

  app.post('/api/letterboxd/upload', auth, async (req, res) => {
    const csv = req.body?.csv;
    if (typeof csv !== 'string' || !csv.trim()) throw fail(400, 'Upload ratings.csv from your Letterboxd export');
    const entries = parseRatingsCsv(csv);
    if (!entries.length) throw fail(400, 'No ratings found in that file');
    const total = saveRatings(req.user, entries, 'csv');
    await saveUser(store, req.user);
    res.json({ imported: entries.length, total });
  });

  app.delete('/api/letterboxd', auth, async (req, res) => {
    req.user.ratings = {};
    req.user.letterboxdUsername = null;
    await saveUser(store, req.user);
    res.json({ ok: true });
  });

  // --- recommendations --------------------------------------------------
  app.post('/api/recommend', auth, async (req, res) => {
    const body = req.body || {};
    const request = {
      mode: ['tags', 'quiz', 'surprise'].includes(body.mode) ? body.mode : 'surprise',
      tags: body.tags || {},
      answers: Array.isArray(body.answers)
        ? body.answers.slice(0, 10).map((a) => ({
            questionId: String(a.questionId),
            choice: a.choice ? String(a.choice) : null,
            text: a.text ? String(a.text).slice(0, 300) : '',
          }))
        : [],
    };
    // A reshuffle repeats the same request; don't log the same answers twice.
    if (!body.reshuffle) saveRequestContext(req.user, request);

    // The viewer's own Anthropic key, if they chose to add one. It lives in their browser,
    // arrives in a header (not the body), is used for this request only, and is never
    // stored or logged.
    const byokKey = req.headers['x-anthropic-key'];
    if (byokKey !== undefined && !validByokKey(byokKey)) {
      throw fail(400, 'That does not look like an Anthropic API key (it should start with sk-ant-).');
    }
    try {
      const access = await claudeAccess({ store, user: req.user, byokKey });
      res.json(await recommend({ ...deps, claude: access.claude, noClaudeReason: access.reason }, req.user, request));
    } finally {
      // Keep what the user told us even if no picks could be produced.
      await saveUser(store, req.user);
    }
  });

  app.post('/api/feedback', auth, async (req, res) => {
    const b = req.body || {};
    if (!['seen', 'not_for_me', 'save'].includes(b.action) || !Number.isInteger(b.tmdb_id)) {
      throw fail(400, 'Invalid feedback');
    }
    addEntry(req.user, 'feedback', {
      action: b.action,
      tmdb_id: b.tmdb_id,
      media_type: b.media_type === 'tv' ? 'tv' : 'movie',
      title: String(b.title || '').slice(0, 200),
      year: Number(b.year) || null,
      liked: typeof b.liked === 'boolean' ? b.liked : null,
    });
    await saveUser(store, req.user);
    res.json({ ok: true });
  });

  app.use('/api', (_req, _res, next) => next(fail(404, 'Not found')));

  return app;
}

export function errorHandler(err, _req, res, _next) {
  // Errors carrying response headers came from an upstream SDK call, not from our own
  // validation: report them as a bad gateway and keep their details out of the response.
  const upstream = Boolean(err.headers);
  const own = !upstream && err.status >= 400 && err.status < 600;
  const status = own ? err.status : upstream ? 502 : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: own ? err.message : 'Something went wrong. Please try again.' });
}
