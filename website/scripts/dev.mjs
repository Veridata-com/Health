// Local preview: Vite for the pages and the real API functions, with rows
// kept in .data/ instead of Supabase and Stripe skipped (DEMO_UNLOCK).
import { createServer as createVite } from 'vite';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SITE } from './aliases.mjs';
import { apiEntries, bundleAll } from './functions.mjs';

process.env.LOCAL_STORE ??= path.join(SITE, '.data');
process.env.DEMO_UNLOCK ??= '1';
process.env.ADMIN_PASSWORD ??= 'nunio-local';
const port = Number(process.env.PORT ?? 3000);

const fnDir = path.join(SITE, '.dev/functions');
await bundleAll(fnDir, 'plain');
const handlers = {};
for (const { route } of apiEntries()) {
  const mod = await import(pathToFileURL(path.join(fnDir, route, 'index.mjs')).href + `?t=${Date.now()}`);
  handlers[`/${route}`] = mod.default;
}

const vite = await createVite({ configFile: path.join(SITE, 'vite.config.ts'), server: { middlewareMode: true }, appType: 'mpa' });
const pages = {
  '/quiz': '/quiz.html',
  '/trynunioadminlogin': '/admin.html',
  '/about': '/about.html',
  '/privacy': '/privacy.html',
  '/es': '/es/index.html',
  '/es/quiz': '/es/quiz.html',
  '/es/about': '/es/about.html',
  '/es/privacy': '/es/privacy.html',
};

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const fn = handlers[url.pathname];
    if (fn) return fn(req, res);
    const page = pages[url.pathname.replace(/\/$/, '')];
    if (page) req.url = page + url.search;
    vite.middlewares(req, res);
  })
  .listen(port, () => console.log(`Nunio site on http://localhost:${port}  (admin password: ${process.env.ADMIN_PASSWORD})`));
