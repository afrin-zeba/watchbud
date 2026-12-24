# watchbud 🍿

**Stop scrolling. Start watching.**

Tell watchbud which streaming platforms you have and what you're in the mood for, it recommends your next watch

**Live site: [watchbud.netlify.app](https://watchbud.netlify.app/)** (new accounts need an invite code)

**Jump to:** [Use it](#how-to-use-it) · [How it works](#how-it-works) · [Bring your own key](#bring-your-own-key-byok) ·
[Run it locally](#run-it-locally) · [Deploy](#deploy-your-own) · [Settings](#settings) · [Make it yours](#make-it-yours)

## Features

- **Only what you can watch.** Every pick is available on the platforms you chose.
- **Three ways to choose.** Take a six-question quiz, pick some tags, or say "surprise me".
- **Learns your taste.** Saves, reactions and notes shape later picks. You can see and delete what it remembers.
- **Letterboxd import.** Uses your ratings and skips films you've already rated..
- **Works without AI.** With no AI key, you still get picks, ranked by rating.

## How to use it

1. Open [watchbud.netlify.app](https://watchbud.netlify.app/).
2. Enter a name, a 4-digit PIN and your invite code. Next time you only need the name and PIN.
3. Pick your streaming platforms.
4. Choose **Quick quiz**, **Pick tags** or **Surprise me**.
5. Scroll through your discs, or use the ← and → keys. **Flip** shows the plot. **Save**, **Seen it** and **Not for me**
   improve your next picks.

No invite code? [Run your own copy](#run-it-locally). It needs no account and no keys to try.

## How it works

```
Your quiz answers, tags or "surprise me"
        ↓
TMDB finds titles on your platforms
        ↓
Titles you've rated, rejected or already been shown are removed
        ↓
Claude picks 6–8 and explains why each one suits you
        ↓
You react, and the next picks improve
```

- **No invented titles.** Claude can only choose from the TMDB list. Anything else it returns is thrown away.
- **Always an answer.** If Claude is slow, fails or isn't available to you, you get picks ranked by rating.

## Bring your own key (BYOK)

Each set of AI picks costs a small amount of money. BYOK lets people pay for their own with an
[Anthropic](https://www.anthropic.com/) API key, so sharing the app doesn't run up a bill for whoever hosts it.

| You are | You get | Who pays Anthropic |
| --- | --- | --- |
| Using your own key | Picks matched to your taste, no daily cap | You |
| On the host's allowlist | Picks matched to your taste, with a daily cap | The host |
| Anyone else | Picks ranked by rating | Nobody |

**Add your key**

1. Create a key at [console.anthropic.com](https://console.anthropic.com/), and set a spend limit there.
2. In watchbud, open **Profile → Personalised picks**.
3. Paste the key and press **Save**. You can remove it in the same place.

**Where your key goes**

- It is saved only in your browser, so you add it again on each device.
- It is sent to the watchbud server each time you ask for picks, and the server uses it to call Anthropic.
- The server never stores or logs it. It does pass through, though, so only add a key to a site whose host you trust.

The code is in [`client/src/byok.js`](client/src/byok.js) and [`server/access.js`](server/access.js).

## Run it locally

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/afrin-zeba/watchbud.git
cd watchbud
npm install
npm run dev
```

Open <http://localhost:4321>. With no keys, it runs in **demo mode** with a small sample catalogue.

To use real titles, copy the example settings and fill in the keys you have:

```bash
cp .env.example .env
```

| Add this | To get |
| --- | --- |
| `TMDB_API_KEY` ([free](https://www.themoviedb.org/settings/api)) | Real titles and streaming availability |
| `ANTHROPIC_API_KEY` and `WATCHBUD_ALLOWLIST` | AI picks on your key, for the names you list |
| `OMDB_API_KEY` ([free](https://www.omdbapi.com/apikey.aspx)) | IMDb ratings instead of TMDB scores |

Restart the app after changing `.env`. Never commit that file: it holds your keys, and Git already ignores it.

## Deploy your own

watchbud is set up for [Netlify](https://www.netlify.com/), including storage.

1. Fork this repo and import it as a new project in Netlify. [`netlify.toml`](netlify.toml) has the build settings.
2. Add your [settings](#settings) as environment variables. Mark the keys as secret.
3. Deploy, then sign up straight away with each name on your allowlist. A name belongs to whoever registers it first.
4. Invite people with `https://<your-site>.netlify.app/?invite=<your-code>`.


## Settings

| Setting | What it does |
| --- | --- |
| `TMDB_API_KEY` | Turns on the real catalogue |
| `ANTHROPIC_API_KEY` | The host's key, used only for names on the allowlist |
| `WATCHBUD_ALLOWLIST` | Names that may use the host's key, separated by commas |
| `WATCHBUD_DAILY_LIMIT` | AI picks per listed person per day on the host's key (default `10`) |
| `WATCHBUD_GLOBAL_DAILY_LIMIT` | AI picks per day for everyone together on the host's key (default `100`) |
| `SIGNUP_CODE` | Invite code for new accounts. If empty, anyone can sign up |
| `SESSION_SECRET` | Signs login cookies. Set a long random value: `openssl rand -hex 32` |
| `OMDB_API_KEY` | Turns on IMDb ratings |
| `WATCHBUD_MODEL` | Claude model to use (default `claude-opus-5-5`) |


**Built with** React, Vite, Tailwind CSS, Framer Motion, Express, and Netlify.

```
client/       the app you see: screens, TV, discs
server/       API: picks, sign-in, TMDB, Letterboxd, storage
netlify/      runs the same server on Netlify
tests/        automated tests
```

Before sharing a change, run:

```bash
npm test
npm run build
```

## Privacy and limits

- **What is stored:** your name, a scrambled (hashed) PIN, platforms, answers, reactions, notes, Letterboxd ratings and
  the titles you've been shown. No email address.
- **What the AI sees:** your profile name, platforms, a summary of your taste, and the list of titles. Never your PIN.
- **Profile → What I know about you** lets you remove single items or forget everything.
  Letterboxd data has its own remove button, under **Letterboxd** in the profile. There is no delete-account button; the
  host removes an account from storage.
- **Availability can be a few days old.** Check the platform if a title is missing.
- **Letterboxd by username** reads about your 50 latest entries. Upload your Letterboxd export for full history.

## License

[MIT](LICENSE). Reuse it freely and keep the copyright notice. The licence covers this code, not the movie data or artwork.
