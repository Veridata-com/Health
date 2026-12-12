#!/usr/bin/env node
/**
 * Downloads baseline mortality data for every EU launch country from the
 * Eurostat dissemination API and writes one JSON file per country and sex.
 *
 *   Life table:      demo_mlifetable, indicator DEATHRATE (m(x)) and LIFEXP (e0)
 *   Causes of death: hlth_cd_aro, deaths by ICD-10 group, age band and sex
 *
 * Eurostat reuse terms: https://ec.europa.eu/eurostat/en/help/copyright-notice
 * Commercial reuse is allowed with source credit. Adaptations made here
 * (cause groups merged, ages 95 to 110 extended by a Kannisto fit) are listed
 * in each output file under "adaptations" so the source sheet can state them.
 *
 * Run with: NODE_USE_ENV_PROXY=1 node packages/baseline/scripts/fetch-eurostat.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAUSE_GROUPS, AGE_BANDS } from './cause-groups.mjs';
import { extendKannisto } from './kannisto.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'eurostat');
const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data';

export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'EL', 'HU', 'IE', 'IT', 'LV',
  'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
];
const SEXES = { female: 'F', male: 'M' };

async function getJson(url) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${res.status} for ${url}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

/** Read a JSON-stat 2.0 dataset into a lookup by category codes. */
function reader(ds) {
  const ids = ds.id;
  const sizes = ds.size;
  const index = ids.map((id) => ds.dimension[id].category.index);
  return (codes) => {
    let flat = 0;
    for (let i = 0; i < ids.length; i++) {
      const pos = index[i][codes[ids[i]]];
      if (pos === undefined) return undefined;
      flat = flat * sizes[i] + pos;
    }
    return ds.value[String(flat)];
  };
}

const lifeAges = () => ['Y_LT1', ...Array.from({ length: 94 }, (_, i) => `Y${i + 1}`), 'Y_GE95'];

async function lifeTable(geo, sex) {
  const ds = await getJson(`${API}/demo_mlifetable?format=JSON&geo=${geo}&sex=${sex}&indic_de=DEATHRATE&indic_de=LIFEXP&sinceTimePeriod=2019`);
  const read = reader(ds);
  const years = Object.keys(ds.dimension.time.category.index).sort().reverse();
  for (const year of years) {
    const mx = lifeAges().map((age) => read({ freq: 'A', unit: 'YR', indic_de: 'DEATHRATE', sex, age, geo, time: year }));
    const e0 = read({ freq: 'A', unit: 'YR', indic_de: 'LIFEXP', sex, age: 'Y_LT1', geo, time: year });
    if (mx.every((v) => typeof v === 'number') && typeof e0 === 'number') {
      return { year: Number(year), mx, e0 };
    }
  }
  throw new Error(`No complete life table for ${geo} ${sex}`);
}

export async function causeShares(geo, sex, preferYear, sinceYear = 2019) {
  const ds = await getJson(`${API}/hlth_cd_aro?format=JSON&geo=${geo}&sex=${sex}&resid=TOT_IN&unit=NR&sinceTimePeriod=${sinceYear}`);
  const read = reader(ds);
  const years = Object.keys(ds.dimension.time.category.index).sort().reverse();
  const complete = years.filter((time) =>
    typeof read({ freq: 'A', unit: 'NR', sex, age: 'TOTAL', icd10: 'TOTAL', resid: 'TOT_IN', geo, time }) === 'number',
  );
  // Two most recent complete years at or before the life table year, pooled to steady small counts.
  const used = complete.filter((y) => Number(y) <= preferYear).slice(0, 2);
  if (used.length === 0) throw new Error(`No complete cause-of-death year for ${geo} ${sex}`);
  // Cells Eurostat leaves empty in a published year are zero deaths.
  const count = (age, code) =>
    used.reduce((s, time) => s + (read({ freq: 'A', unit: 'NR', sex, age, icd10: code, resid: 'TOT_IN', geo, time }) ?? 0), 0);

  const bands = [];
  for (const band of AGE_BANDS) {
    const total = count(band.code, 'TOTAL');
    const shares = {};
    let assigned = 0;
    for (const group of CAUSE_GROUPS) {
      if (group.remainder) continue;
      const plus = group.codes.reduce((s, c) => s + count(band.code, c), 0);
      const minus = (group.minus ?? []).reduce((s, c) => s + count(band.code, c), 0);
      const n = Math.max(0, plus - minus);
      shares[group.id] = n;
      assigned += n;
    }
    const rest = CAUSE_GROUPS.find((g) => g.remainder);
    shares[rest.id] = Math.max(0, total - assigned);
    bands.push({ ages: band.ages, deaths: total, counts: shares });
  }
  return { years: used.map(Number), bands };
}

/** Bands with few deaths borrow the counts of their neighbours until they reach a minimum. */
export function toShares(bands, minDeaths = 50) {
  return bands.map((band, i) => {
    const counts = { ...band.counts };
    let total = band.deaths;
    for (let r = 1; total < minDeaths && (i - r >= 0 || i + r < bands.length); r++) {
      for (const j of [i - r, i + r]) {
        const other = bands[j];
        if (!other) continue;
        for (const [k, v] of Object.entries(other.counts)) counts[k] = (counts[k] ?? 0) + v;
        total += other.deaths;
      }
    }
    const sum = Object.values(counts).reduce((s, v) => s + v, 0);
    const shares = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, sum > 0 ? v / sum : 0]));
    return { ages: band.ages, shares, deaths: band.deaths };
  });
}

async function main() {
  const only = process.argv.slice(2);
  const geos = only.length ? only : EU_COUNTRIES;
  mkdirSync(OUT, { recursive: true });
  const retrieved = new Date().toISOString().slice(0, 10);
  for (const geo of geos) {
    for (const [sexName, sex] of Object.entries(SEXES)) {
      const lt = await lifeTable(geo, sex);
      const cd = await causeShares(geo, sex, lt.year);
      const mx = extendKannisto(lt.mx, 95, 110);
      const file = {
        country: geo,
        sex: sexName,
        lifeTable: {
          year: lt.year,
          officialE0: lt.e0,
          mx,
          sourceId: `eurostat:demo_mlifetable:${geo}:${sex}:${lt.year}`,
          url: `${API}/demo_mlifetable?geo=${geo}&sex=${sex}&time=${lt.year}`,
        },
        causeShares: {
          years: cd.years,
          bands: toShares(cd.bands),
          sourceId: `eurostat:hlth_cd_aro:${geo}:${sex}:${cd.years.join('+')}`,
          url: `${API}/hlth_cd_aro?geo=${geo}&sex=${sex}&resid=TOT_IN&unit=NR`,
        },
        adaptations: [
          'Ages 95 to 110: death rates extended with a Kannisto model fitted to ages 80 to 94 of the same table.',
          'Causes of death: ICD-10 groups merged into the app cause groups; two recent years pooled.',
          'Age bands with under 50 deaths borrow counts from neighbouring bands to steady the cause shares.',
        ],
        license: 'Eurostat, reuse authorised with source credit (ec.europa.eu/eurostat/en/help/copyright-notice)',
        retrieved,
      };
      writeFileSync(join(OUT, `${geo}-${sexName}.json`), JSON.stringify(file, null, 1));
      console.log(`${geo} ${sexName}: life table ${lt.year}, e0 ${lt.e0}, causes ${cd.years.join('+')}`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
