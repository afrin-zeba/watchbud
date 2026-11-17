import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Button, Card, ErrorNote, Title } from '../components/ui.jsx';

const INVITE_KEY = 'watchbud_invite';

/** An invite link looks like /?invite=CODE. Take the code, then clear it from the address bar. */
function takeInviteFromLink() {
  let code = '';
  try {
    const params = new URLSearchParams(window.location.search);
    code = params.get('invite') || '';
    if (code) {
      params.delete('invite');
      const qs = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
      sessionStorage.setItem(INVITE_KEY, code);
    } else {
      code = sessionStorage.getItem(INVITE_KEY) || '';
    }
  } catch {
    // storage or history unavailable: the field can still be typed into
  }
  return code;
}

export default function LoginCard({ onLogin }) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [inviteRequired, setInviteRequired] = useState(false);
  const [code, setCode] = useState(() => takeInviteFromLink());
  const ready = name.trim().length >= 2 && /^\d{4}$/.test(pin);

  useEffect(() => {
    api.config().then((c) => setInviteRequired(c.inviteRequired)).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      onLogin(await api.login(name.trim(), pin, code.trim()));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const input =
    'w-full min-h-13 rounded-2xl border border-line bg-raised px-4 text-lg outline-none transition-colors placeholder:text-muted/60 focus:border-accent';

  return (
    <Card>
      <div className="mb-6 text-5xl" aria-hidden>🍿</div>
      <Title sub="Tell me who you are and I'll remember your taste. New here? Pick any name and a 4-digit PIN.">
        Stop scrolling. <span className="accent-text">Start watching.</span>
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
        {inviteRequired && (
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted">Invite code</span>
            <input
              className={input}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="From your invite link"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby="invite-help"
            />
            <span id="invite-help" className="mt-1.5 block text-xs text-muted">
              Only needed the first time, to create your account.
            </span>
          </label>
        )}
        <Button type="submit" disabled={!ready || busy} className="w-full">
          {busy ? 'One sec…' : "Let's go"}
        </Button>
      </form>
      <ErrorNote>{error}</ErrorNote>
    </Card>
  );
}
