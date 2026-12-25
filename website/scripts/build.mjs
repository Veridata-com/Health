// Builds the site for Vercel with the Build Output API: static pages from
// Vite and one bundled Node function per API file, in .vercel/output.
import { build } from 'vite';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SITE } from './aliases.mjs';
import { bundleAll } from './functions.mjs';

const out = path.join(SITE, '.vercel/output');
rmSync(out, { recursive: true, force: true });
await build({ configFile: path.join(SITE, 'vite.config.ts'), logLevel: 'warn' });
mkdirSync(out, { recursive: true });
cpSync(path.join(SITE, 'dist'), path.join(out, 'static'), { recursive: true });
await bundleAll(path.join(out, 'functions'), 'vercel');

const security = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

writeFileSync(
  path.join(out, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/(.*)$', headers: security, continue: true },
        { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
        { src: '^/trynunioadminlogin/?$', headers: { 'x-robots-tag': 'noindex, nofollow' }, dest: '/admin.html' },
        { src: '^/quiz/?$', dest: '/quiz.html' },
        { src: '^/about/?$', dest: '/about.html' },
        { src: '^/privacy/?$', dest: '/privacy.html' },
        { src: '^/es/?$', dest: '/es/index.html' },
        { src: '^/es/quiz/?$', dest: '/es/quiz.html' },
        { src: '^/es/about/?$', dest: '/es/about.html' },
        { src: '^/es/privacy/?$', dest: '/es/privacy.html' },
        { src: '^/(index\\.html)?$', dest: '/index.html' },
        { handle: 'filesystem' },
        { src: '^/(.*)$', status: 404, dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
);
console.log('Built .vercel/output');
