import { useState } from 'react';
import { api } from '../api.js';
import { Button, Card, ErrorNote, Title } from '../components/ui.jsx';

export default function LoginCard({ onLogin }) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = name.trim().length >= 2 && /^\d{4}$/.test(pin);

  async function submit(e) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      onLogin(await api.login(name.trim(), pin));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const input =
    'w-full min-h-13 border border-line bg-raised px-4 text-lg outline-none transition-colors placeholder:text-muted focus:border-paper';

  return (
    <Card>
      <Title sub="Tell me who you are and I'll remember your taste. New here? Pick any name and a 4-digit PIN.">
        Stop scrolling. <em>Start watching.</em>
      </Title>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Your name</span>
          <input
            className={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Afrin"
            maxLength={30}
            autoComplete="username"
            autoFocus
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">4-digit PIN</span>
          <input
            className={`${input} tracking-[0.6em]`}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            aria-describedby="pin-help"
          />
          <span id="pin-help" className="mt-1.5 block text-xs text-muted">
            Keeps your profile yours. Use the same PIN next time.
          </span>
        </label>
        <Button type="submit" disabled={!ready || busy} className="w-full">
          {busy ? 'One sec…' : "Let's go"}
        </Button>
      </form>
      <ErrorNote>{error}</ErrorNote>
    </Card>
  );
}
