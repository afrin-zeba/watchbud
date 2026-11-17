# watchbud 🍿

**Stop scrolling. Start watching.** watchbud ends the "what should we watch?" spiral. Tell it which streaming
platforms you have, give it a little signal about your mood or taste, and it hands you 3–4 movies or shows
you can press play on right now, each with a short plot, genres, a rating and a one-line reason it fits you.

It's a single-screen, card-based web app that works on a phone and a laptop. Availability data is for **India**
(Netflix, JioHotstar, Prime Video, Sony LIV, Zee5 and more).

---

## Contents

- [What it does](#what-it-does)
- [How to access it](#how-to-access-it)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Deploy your own on Netlify](#deploy-your-own-on-netlify)
- [Access control and costs](#access-control-and-costs)
- [Your data](#your-data)
- [Project structure](#project-structure)
- [API](#api)
- [Testing](#testing)
- [Limitations](#limitations)
- [Credits](#credits)

---

## What it does

| Feature | Details |
| --- | --- |
| **Only what you can watch** | You pick your platforms; every suggestion is confirmed available on them in India. |
| **Three ways to choose** | A 6-question quiz (tap an option or type your own answer), mix-and-match tags (genre, vibe, language, movie/show), or "surprise me". |
| **Taste-aware picks** | An AI model reads your profile and the real catalogue, then picks 3–4 titles and explains why each fits *you*. |
| **Letterboxd connection** | Link your username (recent activity) or upload your export (full history). Rated films are never suggested again, and your ratings shape the picks. |
| **Remembers you** | Quiz answers, tags, reactions and notes are saved to your profile and improve later picks. You can see, delete or wipe everything. |
| **React to picks** | *Save*, *Seen it* (liked it or not) or *Not for me*. Reactions feed future picks, and shown titles don't repeat. |
| **Smooth on any screen** | Card UI with animated transitions, swipeable on phones, a grid on laptops. |

---

## How to access it

**The hosted version is invite-only.** Creating an account needs an invite code, which is part of an invite link
from the person who runs it (`https://<site>/?invite=<code>`). Opening the link fills the code in for you. After
you've signed up once, you sign in with just your name and PIN.

**Want to try it without an invite?** Run your own copy. It starts in demo mode with no accounts, keys or setup
needed: see [Run it locally](#run-it-locally).

Using the hosted version:

1. Open your invite link.
2. Choose a name and a 4-digit PIN. This creates your profile. Use the same ones to sign in next time.
3. Pick the streaming platforms you have.
4. Choose how to decide: **Quick quiz**, **Pick tags** or **Surprise me**.
5. Pick one of the 3–4 cards and press play. Hit **Show me different ones** for a fresh set.

For personalised picks ("Why you" lines), some names are enabled by the owner. Everyone else gets picks ranked
by rating, or can add their own Anthropic key under **Profile → Personalised picks**. Details in
[Access control and costs](#access-control-and-costs).

---

## How it works

```
 You ──► Quiz / tags / surprise me
              │
              ▼
   TMDB: titles streaming on YOUR platforms in India that match the request
              │  (minus anything you've seen, rejected or rated on Letterboxd)
              ▼
   Claude: reads your profile + that candidate list, chooses 3–4, writes a plot and a "why you"
              │  (any pick not in the candidate list is thrown away, so it can't invent titles)
              ▼
   Cards: poster, genres, rating, plot, where to watch  ──►  your reactions go back into your profile
```

1. **Candidates come from real data.** TMDB is asked for movies and shows available on your platforms in India
   that match your tags or quiz answers. Presets map to filters (genre, language, runtime, family-safe and so on).
2. **The model only chooses.** It receives your profile and the candidate list and must pick from that list.
   Anything else it returns is rejected.
3. **Typed answers count.** Free-text quiz answers ("my sister who hates gore") go straight to the model.
4. **Graceful fallbacks.** If the model isn't available to a user, is slow or fails, they still get picks ranked
   by rating, with a note saying so.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS 4, Framer Motion |
| **Backend** | Node.js 22, Express 5 |
| **Hosting** | Netlify (static site + one Netlify Function) |
| **Storage** | Netlify Blobs in production; JSON files in `data/` locally |
| **AI** | Anthropic Claude via `@anthropic-ai/sdk` (default model `claude-opus-5-5`, low effort, structured output) |
| **Catalogue and availability** | [TMDB API](https://www.themoviedb.org/documentation/api) (region: India) |
| **IMDb ratings** | OMDb API (optional; otherwise TMDB scores, labelled as such) |
| **Taste import** | Letterboxd public RSS feed and data-export CSV/ZIP (`fflate` to unzip in the browser) |
| **Validation** | Zod |
| **Testing** | Vitest |

---

## Run it locally

You need **Node.js 22+**.

```bash
git clone <this-repo-url>
cd watchbud
npm install
npm run dev          # http://localhost:4321
```

That's it. With no `.env` the app runs in **demo mode**: a small made-up sample catalogue (clearly bannered in
the UI) and rating-based picks. Add keys to switch features on:

```bash
cp .env.example .env     # then fill in the keys you have
```

| You add | You get |
| --- | --- |
| `TMDB_API_KEY` | The real catalogue and live per-platform availability |
| `ANTHROPIC_API_KEY` + your name in `WATCHBUD_ALLOWLIST` | Personalised picks with "why you" lines |
| `OMDB_API_KEY` | True IMDb ratings on the cards |

To use it on your phone, join the same Wi-Fi and open `http://<your-computer-ip>:4321`.

To run the exact Netlify setup locally (the function plus a sandboxed Blobs store):

```bash
npm run dev:netlify      # http://localhost:8888
```

---

## Configuration

All configuration is through environment variables (`.env` locally, **Site configuration → Environment
variables** on Netlify). See [`.env.example`](.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `TMDB_API_KEY` | For real data | Free key from [themoviedb.org](https://www.themoviedb.org/settings/api). Without it: demo mode. |
| `ANTHROPIC_API_KEY` | For personalised picks | Your Anthropic key. Used **only** for names on the allowlist. |
| `WATCHBUD_ALLOWLIST` | With the key above | Comma-separated names allowed to use your key, any capitalisation (`name1,name2`). |
| `SIGNUP_CODE` | Recommended | When set, creating an account needs this code. Signing in never does. |
| `SESSION_SECRET` | Recommended | Long random string that signs login cookies. Generate with `openssl rand -hex 32`. |
| `OMDB_API_KEY` | No | Real IMDb ratings. |
| `WATCHBUD_MODEL` | No | Override the Claude model (default `claude-opus-5-5`). |
| `WATCHBUD_DAILY_LIMIT` | No | Server-key picks per allowlisted user per UTC day (default `10`; `0` switches the key off). |
| `WATCHBUD_GLOBAL_DAILY_LIMIT` | No | Server-key picks per day across everyone (default `100`). |
| `WATCHBUD_PICK_TIMEOUT_MS` | No | Time budget for the model call (default `40000`). |
| `PORT`, `DATA_DIR` | No | Local server only: port (default `4321`) and where profiles are stored (default `./data`). |

---

## Deploy your own on Netlify

1. Fork or push this repo to GitHub and create a Netlify site from it (**Add new project → Import from Git**).
   [`netlify.toml`](netlify.toml) already sets the build command, publish directory (`client/dist`) and the
   functions directory.
2. Add the environment variables above (mark the keys as **secret**, available to **Functions** and **Runtime**).
3. Make sure **Project configuration → General → Visitor access** is set to public, or visitors will be asked to
   sign in to Netlify.
4. Deploy. Netlify Blobs needs no extra account or setup.
5. Sign up first, using your own allowlisted name, then share `https://<your-site>.netlify.app/?invite=<code>`.

Good to know:

- **Time limit.** Netlify cuts synchronous functions off at 60 seconds. The model call gets a 40-second budget; past
  that, the user gets rating-based picks instead of an error.
- **Changing variables** only takes effect after a redeploy.
- **Set a monthly spend limit** in the Anthropic console as a hard backstop.

---

## Access control and costs

Personalised picks are billed Anthropic calls, so the app keeps them from landing on whoever hosts it:

| Who | Gets | Costs the host |
| --- | --- | --- |
| Names on `WATCHBUD_ALLOWLIST` | Personalised picks on the host's key, up to the daily caps | Capped |
| Anyone who adds **their own** Anthropic key | Personalised picks on their key (no cap) | Nothing |
| Everyone else | Picks ranked by TMDB rating, no AI | Nothing |

- **Invite-only sign-up.** With `SIGNUP_CODE` set, nobody can create an account without it. Change the code to
  close sign-ups; existing accounts keep working. Five wrong codes from one address locks it out for 15 minutes.
- **Bring your own key.** Under **Profile → Personalised picks** a user can paste their key. It stays in their
  browser, is sent only with their own pick requests, and is never stored or logged by the server.
- **Daily caps** apply even to allowlisted names. Counts are approximate (storage has no atomic increment), which
  is why the Anthropic console spend limit matters.
- **Claim allowlisted names early.** A name belongs to whoever signs up with it first, so the owner and invited
  friends should register right after deploying.

---

## Your data

- A profile is **one JSON document per user**: PIN hash, platforms, quiz answers, tags, reactions, notes, Letterboxd
  ratings and the titles already shown.
- PINs are stored hashed (scrypt). Five wrong PINs lock a name for 15 minutes. A 4-digit PIN suits friends and
  family, not a public launch.
- Profiles contain no email addresses. The AI call receives a text summary of your taste profile, never your PIN.
- **Profile → What I know about you** shows everything stored. Delete single entries, remove Letterboxd data, or
  **Forget everything**.
- There is no admin screen. To remove a user, delete their `users/<name>` entry in the Netlify Blobs store.

### Letterboxd

Letterboxd has no open API, so there are two routes (both in the profile drawer):

- **Username**: reads your public RSS feed, about your 50 most recent entries.
- **Upload**: the export ZIP (or `ratings.csv`) from Letterboxd → Settings → Data → Export. Full history.

---

## Project structure

```
server/               Express API
  app.js              routes and request handling
  recommend.js        candidates → Claude → validated picks
  tmdb.js             TMDB client (cache, retries, India availability)
  mapping.js          tags and quiz answers → TMDB filters
  access.js           allowlist, daily caps, bring-your-own-key rules
  context.js          builds the text profile sent to the model
  letterboxd.js       RSS and CSV import
  storage.js          storage interface + local JSON-file and in-memory versions
  storage-blobs.js    Netlify Blobs version (production)
  index.js            local server (Vite dev server or built client)
netlify/functions/    api.mjs: the same Express app as one Netlify Function
client/               React app (single screen: one card at a time)
  src/cards/          login, platforms, mode, tags, quiz, results
  src/components/     pick card, profile drawer, shared UI
tests/                Vitest unit and integration tests
```

Storage is a small key → JSON interface, so the same code runs on files, memory (tests) and Netlify Blobs. There
are no transactions: each request reads the user's document, changes it and writes it back once, so simultaneous
requests from the same user are last-write-wins.

---

## API

All routes are under `/api` and need the session cookie, except `config` and `login`.

| Method and path | Purpose |
| --- | --- |
| `GET /config` | Whether an invite code is required (public) |
| `POST /login` | Sign in, or create an account (needs the code if one is set) |
| `POST /logout`, `GET /me` | End the session, get the current user |
| `GET /providers`, `PUT /me/platforms` | List India streaming platforms, save yours |
| `GET /quiz` | Quiz questions and tag options |
| `POST /recommend` | Get 3–4 picks (`mode`: `quiz`, `tags` or `surprise`) |
| `POST /feedback` | Save, "seen it" or "not for me" on a pick |
| `GET /me/context`, `POST /context`, `DELETE /me/context[/:id]` | View, add to, or delete what's remembered |
| `POST /letterboxd/username`, `POST /letterboxd/upload`, `DELETE /letterboxd` | Import or remove Letterboxd ratings |

---

## Testing

```bash
npm test
```

45 tests cover the Letterboxd parsers, quiz-to-filter mapping, rejection of picks the model invents, the TMDB client
(retries, concurrency), per-user data separation, PIN and session security, invite codes, the allowlist (any
capitalisation), daily caps and bring-your-own-key handling. The AI is replaced by a fake client, so tests make no
network calls and cost nothing.

---

## Limitations

- **India only.** Availability is looked up for India. To change the region, edit `REGION` in
  [`server/tmdb.js`](server/tmdb.js).
- **Availability can lag.** TMDB's streaming data comes from JustWatch and can be a few days behind a catalogue
  change.
- **Family-friendly filtering** caps movies by US certification (PG and below). TMDB has no equivalent for TV, so
  series rely on genre filters.
- **No transactions or admin tools** (see above). Built for a small circle of users rather than a public launch.
- **Username sync** only sees a Letterboxd user's recent public entries. Upload the export for full history.

---

## Credits

- Movie and TV data from [TMDB](https://www.themoviedb.org/). *This product uses the TMDB API but is not endorsed or
  certified by TMDB.*
- Optional IMDb ratings via [OMDb](https://www.omdbapi.com/).
- Taste import from [Letterboxd](https://letterboxd.com/) (public RSS feed and your own data export). Not affiliated
  with Letterboxd.
- Picks written by [Claude](https://www.anthropic.com/) from Anthropic.
