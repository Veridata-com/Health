/**
 * Lists every open source package the mobile app ships, with its license,
 * for the Sources and licenses screen. Walks production dependencies only.
 * Usage: node scripts/gen-licenses.mjs <folder with the web export source maps>
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps/mobile/src/data/licenses.json');

function findPackage(name, fromDir) {
  let dir = fromDir;
  while (true) {
    const candidate = join(dir, 'node_modules', name, 'package.json');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

const seen = new Map();
function walk(pkgJsonPath) {
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.optionalDependencies };
  for (const name of Object.keys(deps ?? {})) {
    if (name.startsWith('@vitalic/')) continue;
    const found = findPackage(name, dirname(pkgJsonPath));
    if (!found) continue;
    const dep = JSON.parse(readFileSync(found, 'utf8'));
    const key = `${dep.name}@${dep.version}`;
    if (seen.has(key)) continue;
    const license = typeof dep.license === 'string' ? dep.license : dep.license?.type ?? (Array.isArray(dep.licenses) ? dep.licenses.map((l) => l.type).join(' OR ') : 'see package');
    seen.set(key, { name: dep.name, version: dep.version, license });
    walk(found);
  }
}

walk(join(ROOT, 'apps/mobile/package.json'));

/**
 * Keep only what ships: packages whose JavaScript is in the web bundle (from
 * its source maps, when a map folder is given) and packages with native code.
 */
const mapDir = process.argv[2];
const shipped = new Set();
if (mapDir) {
  for (const f of readdirSync(mapDir).filter((f) => f.endsWith('.map'))) {
    const map = JSON.parse(readFileSync(join(mapDir, f), 'utf8'));
    const sources = [...(map.sources ?? []), ...(map.sections ?? []).flatMap((sec) => sec.map?.sources ?? [])];
    for (const src of sources) {
      const m = src.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//g);
      const last = m?.[m.length - 1]?.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
      if (last) shipped.add(last[1]);
    }
  }
}
const hasNative = (name) => {
  const pj = findPackage(name, join(ROOT, 'apps/mobile'));
  if (!pj) return false;
  const dir = dirname(pj);
  return ['expo-module.config.json', 'android', 'ios', 'react-native.config.js'].some((x) => existsSync(join(dir, x)));
};
const list = [...seen.values()]
  .filter((p) => !mapDir || shipped.has(p.name) || hasNative(p.name))
  .sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(OUT, JSON.stringify(list));
const byLicense = {};
for (const p of list) byLicense[p.license] = (byLicense[p.license] ?? 0) + 1;
console.log(`licenses: ${list.length} packages`, byLicense);
