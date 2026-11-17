import { getByokKey } from './byok.js';

async function call(method, path, body, extraHeaders) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body || extraHeaders ? { ...(body ? { 'content-type': 'application/json' } : {}), ...extraHeaders } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response
  }
  if (!res.ok) {
    const err = new Error(data?.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  me: () => call('GET', '/me'),
  config: () => call('GET', '/config'),
  login: (name, pin, code) => call('POST', '/login', { name, pin, code }),
  logout: () => call('POST', '/logout'),
  providers: () => call('GET', '/providers'),
  quiz: () => call('GET', '/quiz'),
  setPlatforms: (platforms) => call('PUT', '/me/platforms', { platforms }),
  recommend: (request) => {
    const key = getByokKey();
    return call('POST', '/recommend', request, key ? { 'x-anthropic-key': key } : undefined);
  },
  feedback: (payload) => call('POST', '/feedback', payload),
  context: () => call('GET', '/me/context'),
  addNote: (text) => call('POST', '/context', { text }),
  deleteEntry: (id) => call('DELETE', `/me/context/${id}`),
  clearContext: () => call('DELETE', '/me/context'),
  letterboxdUsername: (username) => call('POST', '/letterboxd/username', { username }),
  letterboxdUpload: (csv) => call('POST', '/letterboxd/upload', { csv }),
  letterboxdClear: () => call('DELETE', '/letterboxd'),
};
