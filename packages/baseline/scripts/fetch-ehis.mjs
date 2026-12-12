#!/usr/bin/env node
/**
 * Population exposure shares from the European Health Interview Survey
 * (EHIS wave 3, 2019) on Eurostat, by country, sex and age band. These are
 * the p(f,k) shares in the average-person correction.
 *
 *   hlth_ehis_sk1e  smoking: daily, occasional, non-smoker
 *   hlth_ehis_sk2e  former daily smokers
 *   hlth_ehis_bm1e  BMI groups
 *   hlth_ehis_fv3e  daily fruit and vegetable portions
 *   hlth_ehis_pe2e  minutes of leisure aerobic activity a week
 *
 * Shares are written as published (percent of the age and sex group).
 * Mapping survey groups onto the risk levels of each factor happens when
 * the evidence bundle is built, and is listed in the evidence workbook.
 *
 * Run with: NODE_USE_ENV_PROXY=1 node packages/baseline/scripts/fetch-ehis.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EU_COUNTRIES } from './fetch-eurostat.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'ehis');
const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data';
export const EHIS_AGES = ['Y18-24', 'Y25-34', 'Y35-44', 'Y45-54', 'Y55-64', 'Y65-74', 'Y_GE75'];
const AGE_RANGES = {
  'Y18-24': { min: 18, max: 24 },
  'Y25-34': { min: 25, max: 34 },
  'Y35-44': { min: 35, max: 44 },
  'Y45-54': { min: 45, max: 54 },
  'Y55-64': { min: 55, max: 64 },
  'Y65-74': { min: 65, max: 74 },
  Y_GE75: { min: 75, max: 110 },
};

const DATASETS = [
  { id: 'hlth_ehis_sk1e', dim: 'smoking', cats: ['SM_DAY', 'SM_OCC', 'NSM'] },
  { id: 'hlth_ehis_sk2e', dim: null, cats: null },
  { id: 'hlth_ehis_bm1e', dim: 'bmi', cats: ['BMI_LT18P5', 'BMI18P5-24', 'BMI25-29', 'BMI_GE30'] },
  { id: 'hlth_ehis_fv3e', dim: 'n_portion', cats: ['0', '1-4', 'GE5'] },
  { id: 'hlth_ehis_pe2e', dim: 'duration', cats: ['MN0', 'MN1-149', 'MN150-299', 'MN_GE300'] },
  { id: 'hlth_ehis_al1e', dim: 'frequenc', cats: ['DAY', 'WEEK', 'MTH', 'LT1M', 'NM12', 'NVR'] },
];

async function getJson(url) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${res.status} for ${url}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

function reader(ds) {
  const ids = ds.id;
  const index = ids.map((id) => ds.dimension[id].category.index);
  return (codes) => {
    let flat = 0;
    for (let i = 0; i < ids.length; i++) {
      const pos = index[i][codes[ids[i]]];
      if (pos === undefined) return undefined;
      flat = flat * ds.size[i] + pos;
    }
    return ds.value[String(flat)];
  };
}

async function main() {
  // Optional: --datasets=a,b fetches only those and keeps the rest of each existing file.
  const args = process.argv.slice(2);
  const pick = args.find((a) => a.startsWith('--datasets='))?.slice(11).split(',');
  const only = args.filter((a) => !a.startsWith('--'));
  const geos = only.length ? only : EU_COUNTRIES;
  mkdirSync(OUT, { recursive: true });
  for (const geo of geos) {
    const file = join(OUT, `${geo}.json`);
    const previous = pick && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    const out = previous ?? { country: geo, year: 2019, sources: {}, factors: {}, retrieved: new Date().toISOString().slice(0, 10) };
    for (const d of DATASETS.filter((x) => !pick || pick.includes(x.id))) {
      const fetchGeo = async (g) => reader(await getJson(`${API}/${d.id}?format=JSON&geo=${g}&unit=PC&isced11=TOTAL&time=2019`));
      const read = await fetchGeo(geo);
      const readEu = await fetchGeo('EU27_2020');
      const bands = [];
      for (const sex of ['F', 'M']) {
        for (const age of EHIS_AGES) {
          const value = (r, g, a) => {
            const base = { freq: 'A', unit: 'PC', isced11: 'TOTAL', sex, age: a, geo: g, time: '2019' };
            const p = d.dim
              ? Object.fromEntries(d.cats.map((c) => [c, r({ ...base, [d.dim]: c }) ?? null]))
              : { formerDaily: r(base) ?? null };
            return Object.values(p).every((v) => typeof v === 'number') ? p : null;
          };
          // Fallbacks, in order, when a cell is not published: the wider 15 to 24 band,
          // all adults in the same country, then the EU27 figure for the same band.
          const tries = [
            [read, geo, age, null],
            ...(age === 'Y18-24' ? [[read, geo, 'Y15-24', `${geo} ages 15 to 24`]] : []),
            [read, geo, 'Y_GE18', `${geo} all adults`],
            [readEu, 'EU27_2020', age, 'EU27 same age band'],
            ...(age === 'Y18-24' ? [[readEu, 'EU27_2020', 'Y15-24', 'EU27 ages 15 to 24']] : []),
          ];
          let percents = null;
          let fallback = null;
          for (const [r, g, a, label] of tries) {
            percents = value(r, g, a);
            if (percents) {
              fallback = label;
              break;
            }
          }
          if (!percents) throw new Error(`No ${d.id} data for ${geo} ${sex} ${age}`);
          bands.push({ sex: sex === 'F' ? 'female' : 'male', ages: AGE_RANGES[age], percents, ...(fallback ? { fallback } : {}) });
        }
      }
      out.factors[d.id] = bands;
      out.sources[d.id] = `${API}/${d.id}?geo=${geo}&time=2019`;
    }
    writeFileSync(file, JSON.stringify(out, null, 1));
    const filled = Object.values(out.factors).flat().filter((b) => b.fallback).length;
    console.log(`${geo}: written${filled ? `, ${filled} bands filled from a wider group` : ''}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
