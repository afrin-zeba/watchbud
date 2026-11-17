import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { BackLink, Button, Card, ErrorNote, Title } from '../components/ui.jsx';

const initials = (name) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export default function PlatformsCard({ user, onSaved, onBack }) {
  const [providers, setProviders] = useState(null);
  const [selected, setSelected] = useState(new Set(user.platforms));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .providers()
      .then((r) => setProviders(r.providers))
      .catch((e) => setError(e.message));
  }, []);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  async function save() {
    setBusy(true);
    setError('');
    try {
      const { user: updated } = await api.setPlatforms([...selected]);
      onSaved(updated);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Card>
      {onBack && <BackLink onClick={onBack} />}
      <Title kicker="Step 1" sub="I'll only suggest things you can actually press play on.">
        What do you have access to?
      </Title>

      {!providers && !error && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="shimmer aspect-square rounded-2xl" />
          ))}
        </div>
      )}

      {providers && (
        <div className="no-scrollbar -mx-1 grid max-h-[46vh] grid-cols-3 gap-3 overflow-y-auto p-1 sm:grid-cols-4">
          {providers.map((p) => {
            const on = selected.has(p.id);
            return (
              <motion.button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.id)}
                whileTap={{ scale: 0.93 }}
                className={`relative flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border p-2 text-center transition-colors ${
                  on ? 'border-accent bg-accent/10' : 'border-line bg-raised hover:border-muted'
                }`}
              >
                {p.logo ? (
                  <img src={p.logo} alt="" className="h-11 w-11 rounded-xl" loading="lazy" />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-line text-sm font-bold">
                    {initials(p.name)}
                  </span>
                )}
                <span className="line-clamp-2 text-xs leading-tight">{p.name}</span>
                {on && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="accent-gradient absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold text-ink"
                    aria-hidden
                  >
                    ✓
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      <ErrorNote>{error}</ErrorNote>
      <Button onClick={save} disabled={!selected.size || busy} className="mt-6 w-full">
        {selected.size ? `Continue with ${selected.size} platform${selected.size > 1 ? 's' : ''}` : 'Pick at least one'}
      </Button>
    </Card>
  );
}
