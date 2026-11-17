# watchbud 🍿

Stop scrolling, start watching. Tell watchbud which streaming platforms you have, give it a little
signal (tags, a 6-question quiz, or your Letterboxd history) and get 3–4 picks you can press play on.

## Run it

```bash
npm install
cp .env.example .env   # then add your keys
npm run dev            # http://localhost:4321
```

To use it on your phone, connect to the same Wi-Fi and open `http://<your-laptop-ip>:4321`.

### Keys

| Key | Needed for | Where |
| --- | --- | --- |
| `TMDB_API_KEY` | Real catalog and per-platform availability (India) | themoviedb.org → Settings → API |
| `ANTHROPIC_API_KEY` | Picks matched to your taste, with a "why you" line (allowlisted names only, see below) | console.anthropic.com |
| `WATCHBUD_ALLOWLIST` | Names allowed to use your Anthropic key, e.g. `afrin,friend` (any capitalisation) | you |
| `OMDB_API_KEY` (optional) | True IMDb ratings | omdbapi.com |

Without keys the app still runs:

- No TMDB key → **demo mode**: a small made-up sample catalog, with a banner saying so.
- No Anthropic key, or a name not on the allowlist → basic picks by rating, no personalisation.
- No OMDb key → cards show the TMDB score, labelled TMDB (never passed off as IMDb).

## How it works

1. **Login** – name + 4-digit PIN. A new name creates a profile. PINs are stored hashed; five wrong
   attempts lock the name for 15 minutes.
2. **Platforms** – pick what you subscribe to. Saved on your profile.
3. **Choose a mode** – quick quiz, tags, or "surprise me".
4. **Picks** – TMDB is asked for titles streaming on your platforms that match the request. Claude gets
   your context plus that candidate list and chooses 3–4. Picks outside the list are rejected, so it
   can't invent titles. Save, "seen it", or "not for me" on each card.

Everything you tell watchbud (quiz answers, tags, reactions, notes, Letterboxd ratings) is kept in one
JSON document per user - their context file - and compiled into a text profile that is sent with each
recommendation request. Open the profile drawer (top-right) to see it, delete single entries, or
forget everything.

### Keeping it invite-only

Set `SIGNUP_CODE` and nobody can create an account without it; signing in to an existing account never
needs it. Share an invite link of the form `https://your-site.netlify.app/?invite=THE-CODE`: the code fills
in automatically and is removed from the address bar. Generate one with
`openssl rand -base64 12 | tr -d '/+='`.

- Change the code to stop new sign-ups. Existing accounts keep working.
- Five wrong codes from one address locks that address out for 15 minutes.
- Someone who gets the link can still open the login page; they just can't create an account without the code.
- There is no admin screen. To remove a person, delete their `users/<name>` entry in the Netlify Blobs
  store (Netlify dashboard → Blobs → `watchbud`).
- This also protects allowlisted names: a stranger can't claim one before its owner signs up.

### Who pays for Claude

Personalised picks are a billed Anthropic call. Three rules keep that from landing on you:

1. **Your key is for the allowlist only.** Names in `WATCHBUD_ALLOWLIST` (matched ignoring capitalisation:
   `afrin`, `Afrin` and `AFRIN` are the same) may use `ANTHROPIC_API_KEY`. Everyone else gets rating-based picks.
2. **Caps even for the allowlist.** `WATCHBUD_DAILY_LIMIT` (default 10 per person per UTC day) and
   `WATCHBUD_GLOBAL_DAILY_LIMIT` (default 100 across everyone). Past a cap the app falls back to
   rating-based picks instead of failing. Counts are approximate (storage has no atomic increment), so
   also set a monthly spend limit in the Anthropic console as the hard backstop.
3. **Anyone can bring their own key** (Profile → Personalised picks). It is kept in that person's browser
   only, sent as a request header, used for that request, and never stored or logged by watchbud. It costs
   you nothing, so it has no cap. If Anthropic rejects it, the app falls back and says so.

Register the allowlisted accounts yourself right after deploying: a name only becomes yours once
someone has signed up with it, and a 4-digit PIN is guessable, so a stranger who claims an allowlisted name
first would get your capped allowance.

### Letterboxd

Letterboxd has no open API, so there are two routes, both in the profile drawer:

- **Username** – reads the public RSS feed: roughly your 50 most recent entries.
- **Upload** – the export ZIP (or `ratings.csv`) from Letterboxd → Settings → Data → Export. Full history.

Rated films are never recommended again, and your high/low ratings shape the picks.

## Layout

```
server/             Express API: TMDB / OMDb / Letterboxd / Claude, storage interface
  storage.js        local JSON-file and in-memory storage
  storage-blobs.js  Netlify Blobs storage (production)
  index.js          local server entry
netlify/functions/  api.mjs - the same Express app as one Netlify Function
client/             Vite + React + Tailwind + Framer Motion, single screen
tests/              vitest
```

Storage is a small key → JSON interface. Locally, documents are files under `data/`
(`data/users/<name>.json` is a user's whole profile). On Netlify they are blobs in a store named
`watchbud`. There are no transactions: each request reads the user's document, changes it and writes
it back once, so two simultaneous requests from the same user are last-write-wins.

## Test

```bash
npm test
```

## Deploy to Netlify

1. Push this folder to a Git repo and create a Netlify site from it. `netlify.toml` already sets the
   build command, publish directory (`client/dist`), functions directory and the `/api/*` rewrite.
2. In Site configuration → Environment variables add `TMDB_API_KEY`, `ANTHROPIC_API_KEY`,
   `WATCHBUD_ALLOWLIST`, `SIGNUP_CODE`, `SESSION_SECRET` (any long random string) and optionally `OMDB_API_KEY`.
   Mark the keys as secret.
3. Deploy. Netlify Blobs needs no setup or extra account.

To run the Netlify setup locally (function + a sandboxed Blobs store) instead of `npm run dev`:

```bash
npx netlify-cli dev
```

Things to know on Netlify:

- **Time limit.** Synchronous functions are cut off at 60 seconds. The model call gets a 40-second
  budget (`WATCHBUD_PICK_TIMEOUT_MS`); if it runs over, you get rating-based picks with a note instead
  of an error. If picks often fall back, set `WATCHBUD_MODEL` to a faster model.
- **Uploads.** Function request bodies are capped at 6 MB, far above any `ratings.csv`.
- **PIN.** A 4-digit PIN is fine for friends and family, not for a public launch.

Catalog data from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not
endorsed or certified by TMDB.
