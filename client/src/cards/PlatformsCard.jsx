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
            <div key={i} className="shimmer aspect-square" />
          ))}
        </div>
      )}

      {providers && (
        <div className="no-scrollbar -mx-1 grid max-h-[46vh] grid-cols-3 gap-3 overflow-y-auto p-1 sm:grid-cols-4">
          {providers.map((p) => {
            const on = selected.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.id)}
                className={`relative flex aspect-square flex-col items-center justify-center gap-2 border p-2 text-center transition-colors ${
                  on ? 'border-accent bg-raised' : 'border-line hover:border-paper'
                }`}
              >
                {p.logo ? (
                  <img src={p.logo} alt="" className="h-11 w-11" loading="lazy" />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center bg-line text-sm ">
                    {initials(p.name)}
                  </span>
                )}
                <span className="line-clamp-2 text-xs leading-tight">{p.name}</span>
                {on && (
                  <span className="absolute right-2 top-2 h-2 w-2 bg-accent" aria-hidden />
                )}
              </button>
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
