// Who may trigger a billed Claude call, and on whose key.
//
//   1. A request carrying the viewer's own Anthropic key (BYOK) uses that key. It costs
//      the site owner nothing, so it has no daily cap.
//   2. Otherwise, only names on WATCHBUD_ALLOWLIST (any capitalisation) may use the
//      owner's server key, and only within the daily caps below.
//   3. Everyone else gets rating-based picks.
//
// Caps are approximate: storage has no atomic increment, so simultaneous requests can let
// a few extra calls through. Also set a monthly spend limit in the Anthropic console,
// which is the hard backstop.
import { normName } from './users.js';

export const hasClaudeKey = () =>
  Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

export const allowlist = () =>
  new Set((process.env.WATCHBUD_ALLOWLIST || '').split(',').map(normName).filter(Boolean));

/** Names are stored lowercased, so "Afrin", "AFRIN" and " afrin " all match "afrin". */
export const isAllowlisted = (user) => allowlist().has(normName(user.name));

/** Whether this user's requests may use the server's key (ignoring today's caps). */
export const serverKeyEnabledFor = (user) => hasClaudeKey() && isAllowlisted(user);

export const validByokKey = (key) =>
  typeof key === 'string' && /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(key);

const num = (value, fallback) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const limits = () => ({
  perUser: num(process.env.WATCHBUD_DAILY_LIMIT, 10),
  site: num(process.env.WATCHBUD_GLOBAL_DAILY_LIMIT, 100),
});

const today = () => new Date().toISOString().slice(0, 10); // UTC day

/**
 * Spend one server-key recommendation. Updates user.usage in memory (the caller saves the
 * user document) and the site-wide counter in storage.
 */
async function takeServerQuota(store, user) {
  const { perUser, site } = limits();
  const day = today();
  if (user.usage?.date !== day) user.usage = { date: day, count: 0 };
  if (user.usage.count >= perUser) return false;

  const key = `usage/${day}`;
  const used = (await store.get(key))?.count ?? 0;
  if (used >= site) return false;

  user.usage.count += 1;
  await store.set(key, { count: used + 1 });
  return true;
}

/**
 * Decide how this request's picks are made.
 * Returns { claude: { source: 'byok' | 'server', apiKey? } } or { claude: null, reason }
 * where reason is 'no_access' (not allowlisted / no server key) or 'limit' (daily cap hit).
 */
export async function claudeAccess({ store, user, byokKey }) {
  if (byokKey) return { claude: { source: 'byok', apiKey: byokKey } };
  if (!serverKeyEnabledFor(user)) return { claude: null, reason: 'no_access' };
  if (!(await takeServerQuota(store, user))) return { claude: null, reason: 'limit' };
  return { claude: { source: 'server' } }; // the SDK reads the server's key from the environment
}
