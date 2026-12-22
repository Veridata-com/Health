// Builds the inbox for Vercel with the Build Output API: the page from Vite
// and one bundled Node function per API file, in .vercel/output.
import { build } from 'vite';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bundleAll, MAIL } from './functions.mjs';

const out = path.join(MAIL, '.vercel/output');
rmSync(out, { recursive: true, force: true });
await build({ configFile: path.join(MAIL, 'vite.config.ts'), logLevel: 'warn' });
mkdirSync(out, { recursive: true });
cpSync(path.join(MAIL, 'dist'), path.join(out, 'static'), { recursive: true });
await bundleAll(path.join(out, 'functions'), 'vercel');

const security = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'x-robots-tag': 'noindex, nofollow',
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy':
    "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src 'self' blob: data: about:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

writeFileSync(
  path.join(out, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/(.*)$', headers: security, continue: true },
        { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
        // Claude's connector: the token in the path is the password.
        { src: '^/mcp/([^/]+)/?$', dest: '/api/mcp?token=$1' },
        { handle: 'filesystem' },
        { src: '^/(.*)$', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
);
console.log('Built .vercel/output');
