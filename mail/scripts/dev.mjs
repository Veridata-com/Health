// Local preview: Vite for the page and the real API functions, with mail kept
// in .data/ instead of Supabase and sending only pretended (no Resend key).
import { createServer as createVite } from 'vite';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { apiEntries, bundleAll, MAIL } from './functions.mjs';

process.env.LOCAL_STORE ??= path.join(MAIL, '.data');
process.env.MAIL_PASSWORD ??= 'nunio-local';
process.env.INBOUND_SECRET ??= 'local-inbound';
process.env.MCP_TOKEN ??= 'local-mcp';
process.env.SALES_NOTIFY_TO ??= 'owner@example.com';
// The RFC 6238 test key, so local login codes work in any authenticator.
process.env.MAIL_TOTP_SECRET ??= 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const port = Number(process.env.PORT ?? 3100);

const fnDir = path.join(MAIL, '.dev/functions');
await bundleAll(fnDir, 'plain');
const handlers = {};
for (const { route } of apiEntries()) {
  const mod = await import(pathToFileURL(path.join(fnDir, route, 'index.mjs')).href + `?t=${Date.now()}`);
  handlers[`/${route}`] = mod.default;
}

const vite = await createVite({ configFile: path.join(MAIL, 'vite.config.ts'), server: { middlewareMode: true }, appType: 'spa' });

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const mcp = url.pathname.match(/^\/mcp\/([^/]+)\/?$/);
    if (mcp) {
      req.url = `/api/mcp?token=${mcp[1]}`;
      return handlers['/api/mcp'](req, res);
    }
    const fn = handlers[url.pathname];
    if (fn) return fn(req, res);
    vite.middlewares(req, res);
  })
  .listen(port, () => console.log(`Nunio inbox on http://localhost:${port}  (password: ${process.env.MAIL_PASSWORD}, code: node scripts/code.mjs)`));
