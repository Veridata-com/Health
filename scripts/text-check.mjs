#!/usr/bin/env node
/**
 * Text check, run in the build.
 *
 * Source files (ts, tsx, js, mjs, json, md under apps/ and packages/):
 *   no em dash, no TODO or FIXME, no lorem ipsum, no "coming soon".
 * String files (locales/*.json): also no banned phrases, no "placeholder",
 *   and every sentence under 15 words.
 *
 * Exits with code 1 on any failure.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.md']);
const SKIP_DIRS = new Set(['node_modules', '.git', '.expo', 'dist', 'build', 'ios', 'android', 'web-build']);
const SCAN_ROOTS = ['apps', 'packages', 'scripts'];

// Built from code points so this file does not trip its own check.
const EM_DASH = String.fromCharCode(0x2014);
const SOURCE_RULES = [
  { name: 'em dash', test: (line) => line.includes(EM_DASH) },
  { name: 'TODO', test: (line) => /\b(TODO|FIXME|XXX)\b/.test(line) },
  { name: 'lorem ipsum', test: (line) => /\blorem\b/i.test(line) },
  { name: 'coming soon', test: (line) => /coming soon/i.test(line) },
];

export const BANNED_PHRASES = [
  'unlock', 'journey', 'elevate', 'dive in', 'game-changer', 'game changer', 'empower', 'seamless',
  'supercharge', 'revolutionize', 'holistic', "let's", "in today's world",
  // Dutch counterparts of the same filler.
  'ontgrendel', 'reis naar', 'naadloos', 'holistisch', 'laten we', 'in de wereld van vandaag',
  // Spanish counterparts.
  'desbloque', 'tu viaje', 'sin fisuras', 'holístic', 'empoder', 'revolucion', 'sumérgete',
  'en el mundo actual', 'en el mundo de hoy', 'potencia tu', 'lleva tu', 'al siguiente nivel',
];
const MAX_WORDS = 15;

function walk(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (SOURCE_EXT.has(extname(name))) out.push(full);
  }
  return out;
}

function flatten(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.push([key, v]);
    else if (v && typeof v === 'object') flatten(v, key, out);
  }
  return out;
}

const failures = [];
const files = SCAN_ROOTS.flatMap((r) => walk(join(root, r), []));
const self = fileURLToPath(import.meta.url);

for (const file of files) {
  if (file === self) continue;
  const rel = relative(root, file);
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const rule of SOURCE_RULES) if (rule.test(line)) failures.push(`${rel}:${i + 1}: ${rule.name}`);
    });

  if (rel.split(sep).includes('locales') && extname(file) === '.json') {
    for (const [key, text] of flatten(JSON.parse(readFileSync(file, 'utf8')))) {
      const lower = text.toLowerCase();
      for (const phrase of BANNED_PHRASES) {
        const re = new RegExp(`(^|[^\\p{L}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu');
        if (re.test(lower)) failures.push(`${rel} ${key}: banned phrase "${phrase}"`);
      }
      if (/placeholder/i.test(text)) failures.push(`${rel} ${key}: placeholder text`);
      for (const sentence of text.split(/(?<=[.!?])\s+/)) {
        const words = sentence.trim().split(/\s+/).filter(Boolean).length;
        if (words > MAX_WORDS && !key.startsWith('legal.')) {
          failures.push(`${rel} ${key}: sentence has ${words} words (max ${MAX_WORDS})`);
        }
      }
    }
  }
}

// Every string exists in English, Dutch and Spanish.
const LANGS = ['en', 'nl', 'es'];
const localeDirs = [...new Set(files.filter((f) => f.split(sep).includes('locales')).map((f) => dirname(f)))];
for (const dir of localeDirs) {
  const read = (lang) => {
    try {
      return new Map(flatten(JSON.parse(readFileSync(join(dir, `${lang}.json`), 'utf8'))));
    } catch {
      return null;
    }
  };
  const tables = Object.fromEntries(LANGS.map((lang) => [lang, read(lang)]));
  const missing = LANGS.filter((lang) => !tables[lang]);
  if (missing.length) {
    failures.push(`${relative(root, dir)}: needs ${LANGS.map((l) => `${l}.json`).join(', ')}`);
    continue;
  }
  for (const lang of LANGS.slice(1)) {
    for (const k of tables.en.keys()) if (!tables[lang].has(k)) failures.push(`${relative(root, dir)}: "${k}" missing in ${lang}.json`);
    for (const k of tables[lang].keys()) if (!tables.en.has(k)) failures.push(`${relative(root, dir)}: "${k}" missing in en.json`);
  }
}

if (failures.length) {
  console.error(`Text check failed:\n${failures.map((f) => `  ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`Text check passed (${files.length} files).`);
