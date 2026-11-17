// Local server: the same API as the Netlify function, backed by JSON files in ./data,
// plus the Vite dev server (or the built client with NODE_ENV=production).
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, errorHandler } from './app.js';
import { allowlist, hasClaudeKey } from './access.js';
import { createFileStorage } from './storage.js';
import { hasTmdbKey } from './tmdb.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  process.loadEnvFile(path.join(root, '.env'));
} catch {
  // no .env file: run in demo mode
}

const app = await createApp(createFileStorage(process.env.DATA_DIR || path.join(root, 'data')));

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(root, 'client', 'dist');
  if (!existsSync(dist)) throw new Error('client/dist missing - run "npm run build" first');
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: path.join(root, 'client'),
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}
app.use(errorHandler);

const port = Number(process.env.PORT) || 4321;
app.listen(port, () => {
  console.log(`watchbud running at http://localhost:${port}`);
  if (!hasTmdbKey()) console.log('  TMDB_API_KEY not set: showing sample catalog (demo mode)');
  if (!hasClaudeKey()) console.log('  ANTHROPIC_API_KEY not set: only users who add their own key get personalised picks');
  else if (!allowlist().size) console.log('  WATCHBUD_ALLOWLIST empty: nobody can use the server key; others need their own');
  else console.log(`  Server key enabled for: ${[...allowlist()].join(', ')}`);
  console.log(process.env.SIGNUP_CODE?.trim() ? '  Invite code required for new accounts' : '  SIGNUP_CODE not set: anyone can create an account');
});
