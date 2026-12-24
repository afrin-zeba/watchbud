import { strFromU8, unzipSync } from 'fflate';
import { motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { getByokKey, looksLikeKey, setByokKey } from '../byok.js';
import { Button, ErrorNote } from './ui.jsx';

/** Accepts ratings.csv directly, or the Letterboxd export ZIP (ratings.csv is pulled out). */
async function readRatingsCsv(file) {
  if (/\.zip$/i.test(file.name)) {
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => /(^|\/)ratings\.csv$/.test(f.name) && !/deleted|orphaned/.test(f.name),
    });
    const name = Object.keys(files).sort((a, b) => a.length - b.length)[0];
    if (!name) throw new Error('No ratings.csv found inside that ZIP');
    return strFromU8(files[name]);
  }
  return file.text();
}

/** `more` stays folded behind a small arrow beside the title. */
function Section({ title, more, children }) {
  const heading = <h3 className="text-xs uppercase text-muted">{title}</h3>;
  return (
    <section className="border-t border-line pb-5 pt-2">
      {more ? (
        <details className="group/more">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-muted hover:text-paper [&::-webkit-details-marker]:hidden">
            {heading}
            <span aria-hidden className="text-[10px] transition-transform group-open/more:rotate-180">▼</span>
          </summary>
          <div className="space-y-3 pb-4 text-xs leading-relaxed text-muted">{more}</div>
        </details>
      ) : (
        <div className="flex min-h-11 items-center">{heading}</div>
      )}
      {children}
    </section>
  );
}

const input =
  'min-h-12 min-w-0 flex-1 border border-line bg-raised px-4 outline-none placeholder:text-muted focus:border-paper';

export default function ProfileDrawer({ user, onClose, onUserChange, onEditPlatforms, onLogout }) {
  const [ctx, setCtx] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState(user.letterboxdUsername || '');
  const [note, setNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [hasKey, setHasKey] = useState(() => Boolean(getByokKey()));
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState(''); // shown beside the key field, since the drawer-wide error is off-screen down here
  const fileRef = useRef(null);

  const load = useCallback(() => api.context().then(setCtx).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function run(fn) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const syncUsername = (e) => {
    e.preventDefault();
    run(async () => {
      const r = await api.letterboxdUsername(username.trim());
      onUserChange({ ...user, letterboxdUsername: r.username });
      setNotice(`Synced ${r.imported} recent films from @${r.username}.`);
    });
  };

  const upload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    run(async () => {
      const r = await api.letterboxdUpload(await readRatingsCsv(file));
      setNotice(`Imported ${r.imported} ratings.`);
    });
  };

  const saveKey = (e) => {
    e.preventDefault();
    const k = keyInput.trim();
    setKeyError('');
    if (!looksLikeKey(k)) return setKeyError('That does not look like an Anthropic API key. It should start with sk-ant-.');
    if (!setByokKey(k)) return setKeyError('This browser blocked saving the key, so it cannot be kept.');
    setKeyInput('');
    setHasKey(true);
  };

  const removeKey = () => {
    setByokKey(null);
    setHasKey(false);
  };

  const addNote = (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    run(async () => {
      await api.addNote(note.trim());
      setNote('');
    });
  };

  return (
    <div className="absolute inset-0 z-40">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label="Your profile"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl"
      >
        <header className="flex items-center justify-between p-5">
          <div>
            <p className="text-xs uppercase text-muted">Profile</p>
            <h2 className="font-serif text-4xl">{user.name}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close profile" className="flex h-11 w-11 items-center justify-center border border-line bg-raised text-lg hover:border-muted">
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 pb-8">
          <ErrorNote>{error}</ErrorNote>
          {notice && <p className="mb-4 border border-line bg-raised px-4 py-3 text-sm ">{notice}</p>}

          <Section title="Streaming platforms">
            <div className="-mt-2 flex items-center justify-between gap-3">
              <p className="text-sm text-paper/85">{user.platforms.length} selected</p>
              <Button variant="ghost" onClick={onEditPlatforms} className="min-h-11 px-4 text-sm">
                Change
              </Button>
            </div>
          </Section>

          <Section
            title="Letterboxd"
            more={
              <>
                <p>
                  {ctx?.letterboxdCount
                    ? `${ctx.letterboxdCount} films imported. I skip what you’ve seen and learn from your ratings.`
                    : 'Share your ratings so I can learn your taste and skip what you’ve already seen.'}
                </p>
                <p>Username sync reads your public profile: about the 50 most recent entries. For everything, go to Letterboxd → Settings → Data → Export your data, then upload the ZIP or ratings.csv.</p>
                <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy} className="w-full">
                  Upload full history
                </Button>
                {ctx?.letterboxdCount > 0 && (
                  <button
                    type="button"
                    className="min-h-10 underline hover:text-paper"
                    onClick={() =>
                      run(async () => {
                        await api.letterboxdClear();
                        onUserChange({ ...user, letterboxdUsername: null });
                        setUsername('');
                      })
                    }
                  >
                    Remove Letterboxd data
                  </button>
                )}
              </>
            }
          >
            <form onSubmit={syncUsername} className="flex gap-2">
              <input className={input} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Letterboxd username" aria-label="Letterboxd username" autoCapitalize="none" autoCorrect="off" />
              <Button type="submit" disabled={busy || !username.trim()} className="shrink-0 px-4">
                Sync
              </Button>
            </form>
            <input ref={fileRef} type="file" accept=".csv,.zip" onChange={upload} className="hidden" />
          </Section>

          <Section
            title="Personalised picks"
            more={
              <>
                <p>
                  {hasKey
                    ? 'Using your own Anthropic key, so picks are matched to your taste.'
                    : 'Picks are ranked by rating unless you add your own Anthropic key, which matches them to your taste.'}
                </p>
                <p>
                  Your key stays in this browser only and is sent with each request to get your picks. watchbud never stores it. You pay Anthropic directly, a few cents per set of picks. Get one at console.anthropic.com.
                </p>
              </>
            }
          >
            {hasKey ? (
              <Button variant="ghost" onClick={removeKey} className="w-full text-sm">
                Remove my key from this browser
              </Button>
            ) : (
              <form onSubmit={saveKey} className="flex gap-2">
                <input
                  className={input}
                  type="password"
                  value={keyInput}
                  onChange={(e) => {
                    setKeyInput(e.target.value);
                    setKeyError('');
                  }}
                  placeholder="sk-ant-…"
                  aria-label="Your Anthropic API key"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
                <Button type="submit" disabled={!keyInput.trim()} className="shrink-0 px-4">
                  Save
                </Button>
              </form>
            )}
            {keyError && (
              <p role="alert" className="mt-2 border border-accent px-3 py-2 text-sm ">
                {keyError}
              </p>
            )}
          </Section>

          <Section title="Tell me something">
            <form onSubmit={addNote} className="flex gap-2">
              <input className={input} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. I can’t stand jump scares" aria-label="Tell watchbud about your taste" />
              <Button type="submit" disabled={busy || !note.trim()} className="shrink-0 px-4">
                Add
              </Button>
            </form>
          </Section>

          {ctx?.saved.length > 0 && (
            <Section title="Watchlist">
              <ul className="space-y-1.5 text-sm">
                {ctx.saved.map((s, i) => (
                  <li key={i} className="bg-raised px-3 py-2">
                    {s.title} {s.year && <span className="text-muted">({s.year})</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section
            title={`What I know about you${ctx ? ` (${ctx.entries.length})` : ''}`}
            more={
              <>
                {!ctx && <div className="shimmer h-20" />}
                {ctx && ctx.entries.length === 0 && <p className="text-sm text-muted">Nothing yet. Take the quiz or react to a pick and it shows up here.</p>}
                {ctx && ctx.entries.length > 0 && (
                  <ul className="space-y-1.5 text-paper">
                    {ctx.entries.map((e) => (
                      <li key={e.id} className="flex items-start gap-2 bg-raised px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1 break-words">{e.text}</span>
                        <button type="button" aria-label={`Forget: ${e.text}`} onClick={() => run(() => api.deleteEntry(e.id))} className="-mr-1 flex h-7 w-7 shrink-0 items-center justify-center text-muted hover:bg-line hover:text-paper">
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {ctx && ctx.entries.length > 0 && (
                  <div className="mt-3">
                    {confirmClear ? (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="flex-1 text-muted">Forget everything above? Can’t be undone.</span>
                        <button type="button" className="min-h-10 border border-accent px-3 " onClick={() => run(async () => { await api.clearContext(); setConfirmClear(false); })}>
                          Yes, forget
                        </button>
                        <button type="button" className="min-h-10 px-2 text-muted" onClick={() => setConfirmClear(false)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="min-h-10 text-xs text-muted underline hover:text-paper" onClick={() => setConfirmClear(true)}>
                        Forget everything
                      </button>
                    )}
                  </div>
                )}
              </>
            }
          />

          <Button variant="ghost" onClick={onLogout} className="mt-2 w-full">
            Log out
          </Button>
        </div>
      </motion.aside>
    </div>
  );
}
