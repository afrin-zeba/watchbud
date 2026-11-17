// The viewer's own Anthropic key. It stays in this browser (localStorage), is sent only as a
// request header to our own /api/recommend, and is never stored on the server.
const KEY = 'watchbud_anthropic_key';

export const looksLikeKey = (k) => /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(k);

export function getByokKey() {
  try {
    const k = localStorage.getItem(KEY);
    return k && looksLikeKey(k) ? k : null;
  } catch {
    return null; // storage unavailable (private mode, blocked)
  }
}

export function setByokKey(key) {
  try {
    if (key) localStorage.setItem(KEY, key);
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
