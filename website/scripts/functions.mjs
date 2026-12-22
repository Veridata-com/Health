// Bundles each file in endpoints/ (not api/, so Vercel does not build them itself) into one self-contained Node function.
import * as esbuild from 'esbuild';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { aliases, SITE } from './aliases.mjs';

export function apiEntries(dir = path.join(SITE, 'endpoints'), base = '') {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...apiEntries(full, `${base}${name}/`));
    else if (name.endsWith('.ts')) out.push({ file: full, route: `api/${base}${name.replace(/\.ts$/, '')}` });
  }
  return out;
}

export async function bundleFunction(file, outfile) {
  await esbuild.build({
    entryPoints: [file],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    alias: aliases,
    tsconfigRaw: '{}',
    minify: true,
    legalComments: 'none',
    logLevel: 'error',
    // Some bundled code calls require(); give ESM output a working one.
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
}

export async function bundleAll(outDir, layout) {
  for (const { file, route } of apiEntries()) {
    const target = layout === 'vercel' ? path.join(outDir, `${route}.func`) : path.join(outDir, route);
    mkdirSync(target, { recursive: true });
    await bundleFunction(file, path.join(target, 'index.mjs'));
    if (layout === 'vercel') {
      writeFileSync(
        path.join(target, '.vc-config.json'),
        JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30 }, null, 2),
      );
    }
  }
}
