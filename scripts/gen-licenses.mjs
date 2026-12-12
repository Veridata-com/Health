/**
 * Lists every open source package the mobile app ships, with its license,
 * for the Sources and licenses screen. Walks production dependencies only.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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
const list = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(OUT, JSON.stringify(list));
const byLicense = {};
for (const p of list) byLicense[p.license] = (byLicense[p.license] ?? 0) + 1;
console.log(`licenses: ${list.length} packages`, byLicense);
