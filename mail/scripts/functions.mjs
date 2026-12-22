// Bundles each file in endpoints/ (served at /api/...) into one self-contained Node function.
import * as esbuild from 'esbuild';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAIL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function apiEntries() {
  return readdirSync(path.join(MAIL, 'endpoints'))
    .filter((name) => name.endsWith('.ts'))
    .map((name) => ({ file: path.join(MAIL, 'endpoints', name), route: `api/${name.replace(/\.ts$/, '')}` }));
}

export async function bundleAll(outDir, layout) {
  for (const { file, route } of apiEntries()) {
    const target = layout === 'vercel' ? path.join(outDir, `${route}.func`) : path.join(outDir, route);
    mkdirSync(target, { recursive: true });
    await esbuild.build({
      entryPoints: [file],
      outfile: path.join(target, 'index.mjs'),
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      loader: { '.md': 'text' },
      minify: true,
      legalComments: 'none',
      logLevel: 'error',
      banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
    });
    if (layout === 'vercel') {
      writeFileSync(
        path.join(target, '.vc-config.json'),
        JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }, null, 2),
      );
    }
  }
}
