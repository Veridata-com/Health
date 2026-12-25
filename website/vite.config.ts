import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { transform } from 'esbuild';
import path from 'node:path';
import { aliases, SITE } from './scripts/aliases.mjs';

const REPO = path.resolve(SITE, '..');
const outside = (id: string) => id.startsWith(REPO) && !id.startsWith(SITE) && /\.tsx?$/.test(id.split('?')[0] ?? '');

/**
 * The app's TypeScript extends Expo's config, which the website does not
 * install, so code shared with the app is compiled here without it.
 */
const shared = {
  name: 'nunio-shared-ts',
  enforce: 'pre' as const,
  async transform(code: string, id: string) {
    if (!outside(id)) return null;
    const out = await transform(code, { loader: id.endsWith('x') ? 'tsx' : 'ts', format: 'esm', target: 'es2022', sourcefile: id, tsconfigRaw: '{}' });
    return { code: out.code, map: out.map || null };
  },
};

export default defineConfig({
  root: SITE,
  plugins: [shared, react()],
  esbuild: { exclude: [/\/apps\/mobile\//, /\/packages\//] },
  resolve: {
    alias: [
      // The browser only needs the country list, not the data loaders.
      { find: '@/data/registry', replacement: path.join(SITE, 'src/shared/countries.ts') },
      ...Object.entries(aliases).map(([find, replacement]) => ({ find, replacement })),
    ],
  },
  server: { fs: { allow: [path.resolve(SITE, '..')] } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: path.join(SITE, 'index.html'),
        quiz: path.join(SITE, 'quiz.html'),
        about: path.join(SITE, 'about.html'),
        admin: path.join(SITE, 'admin.html'),
        privacy: path.join(SITE, 'privacy.html'),
        'es/index': path.join(SITE, 'es/index.html'),
        'es/quiz': path.join(SITE, 'es/quiz.html'),
        'es/about': path.join(SITE, 'es/about.html'),
        'es/privacy': path.join(SITE, 'es/privacy.html'),
      },
    },
  },
});
