#!/usr/bin/env node
/**
 * Approximate baselines for countries without an official single-year life
 * table and cause-of-death data the app can fetch (Canada, Mexico, Brazil,
 * Argentina, India, China, Japan), and for "Other" (code XX).
 *
 * Life table: the age pattern of mortality is the geometric mean of every
 * official table the app ships (27 EU countries, the UK and the US). Its
 * level is moved with a Brass logit shift (beta = 1) until life expectancy at
 * birth matches the UN World Population Prospects 2024 estimate for 2023.
 *
 * Cause shares: the average of the EU countries' shares in each age band.
 *
 * Because the shape and the causes are borrowed, every run of the model
 * multiplies the whole table by a lognormal factor with spread logSd, so the
 * ranges are wider. For named countries the spread is set so the 80% range of
 * life expectancy at birth is about +-1.5 years. For "Other" it covers the
 * middle 80% of countries in the UN table (10th to 90th percentile).
 *
 *   node packages/baseline/scripts/build-approx.mjs
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const OUT = join(DATA, 'approx');
const WPP_URL = 'https://ourworldindata.org/grapher/life-expectancy?tab=table (UN World Population Prospects 2024, estimates for 2023)';
const WPP_ID = 'unwpp:2024:e0:2023';

/** UN WPP 2024, life expectancy at birth in 2023, via Our World in Data (retrieved 2026-12-16). */
export const WPP_E0 = {
  CA: { female: 84.83, male: 80.427 },
  MX: { female: 77.811, male: 72.243 },
  BR: { female: 78.983, male: 72.76 },
  AR: { female: 79.875, male: 74.805 },
  IN: { female: 73.598, male: 70.522 },
  CN: { female: 80.926, male: 75.201 },
  JP: { female: 87.741, male: 81.688 },
};

/**
 * Every country in the same UN table (2023), for "Other": the median sets the
 * level and the 10th and 90th percentiles set the spread.
 */
const WPP_ALL = {
  female: [67.536,81.446,77.696,86.107,67.144,80.294,79.875,79.454,85.737,84.319,77.134,78.187,81.987,76.373,78.615,79.065,84.329,76.495,62.208,74.965,71.145,80.903,71.698,78.983,77.555,79.213,63.222,65.697,73.187,65.944,84.83,79.209,59.29,57.014,83.084,80.926,80.452,68.932,67.461,83.42,64.132,81.688,80.52,83.668,82.641,64.038,83.855,68.51,74.545,76.975,69.436,80.139,73.809,76.264,65.661,70.656,83.043,66.953,70.726,69.362,84.665,86.088,79.99,71.052,67.534,79.107,83.756,67.943,84.331,72.439,78.359,74.877,61.897,66.362,73.944,68.3,75.501,80.189,84.506,73.598,73.268,79.628,74.055,84.478,84.59,85.746,73.994,87.741,80.192,78.394,65.92,68.17,80.118,81.846,75.249,71.25,80.472,79.734,60.007,63.444,70.416,85.321,80.675,83.836,65.377,70.562,79.37,82.819,61.9,85.259,69.334,70.484,78.18,77.811,71.119,75.535,88.504,76.43,80.31,77.6,66.544,70.164,71.337,64.003,71.837,83.739,81.286,83.77,77.418,62.129,54.743,75.744,79.57,84.849,81.882,70.163,71.798,71.502,82.557,69.085,76.953,80.123,72.819,82.354,85.118,85.243,83.368,79.555,79.037,69.886,76.023,76.304,74.315,73.662,87.1,73.728,81.156,70.754,80.042,76.515,63.502,86.236,81.581,84.337,71.982,61.388,69.599,87.158,60.627,86.312,80.593,69.626,76.835,85.101,85.833,74.412,83.607,73.976,69.775,80.861,62.923,76.405,76.683,79.149,79.855,72.839,70.698,71.116,80.198,84.204,83.208,81.849,81.92,75.401,73.927,76.501,79.264,73.546,71.388,68.673,65.013],
  male: [64.467,77.728,74.895,82.1,62.099,74.549,74.805,71.385,82.098,79.543,71.561,70.906,80.672,73.032,73.631,69.535,79.856,70.928,59.347,71.305,66.128,74.424,66.673,72.76,73.328,72.163,58.921,61.599,68.011,61.522,80.427,72.856,55.26,53.195,79.24,75.201,74.95,64.786,64.122,78.129,60.016,75.408,75.672,79.635,76.999,59.792,80.019,63.525,68.214,70.532,66.067,74.664,69.493,67.524,62.037,66.509,74.9,61.187,64.078,65.341,79.165,80.428,74.134,65.905,64.174,69.569,79.017,63.134,79.287,68.092,72.364,70.312,59.517,61.657,66.507,61.729,70.346,73.708,80.981,70.522,69.036,75.786,70.426,80.372,80.182,81.568,68.975,81.688,75.709,70.112,61.459,64.58,75.804,79.253,68.179,66.779,71.56,75.744,54.62,60.875,68.265,81.837,71.216,80.568,61.938,64.073,74.272,79.691,59.036,81.272,64.933,66.499,71.935,72.243,63.488,66.568,84.448,67.244,73.735,73.173,60.301,63.79,63.327,60.281,68.835,80.538,76.279,80.412,72.305,60.26,54.176,71.457,75.106,81.748,78.49,65.332,67.154,59.691,76.654,63.739,70.886,75.413,66.893,74.877,79.437,78.032,81.611,72.397,67.256,65.493,68.573,69.311,68.664,69.861,84.206,66.239,77.097,66.79,73.5,69.937,60.065,81.24,75.022,78.896,69.217,56.35,62.609,81.194,54.636,80.962,74.244,63.272,70.458,81.444,82.009,69.829,77.628,69.574,64.198,72.161,62.536,69.37,70.378,73.918,74.529,66.871,63.765,65.268,66.9,81.978,79.362,76.864,74.192,69.45,69.445,68.72,69.877,69.688,67.235,63.936,60.226],
};

const Z80 = 1.2816;
const MAX_AGE = 110;

/** Same life expectancy as the engine's tableLifeExpectancy. */
export function e0(mx, from = 0) {
  let s = 1;
  let e = 0;
  for (let x = from; x <= MAX_AGE; x++) {
    const q = x === MAX_AGE ? 1 : 1 - Math.exp(-mx[x]);
    const next = s * (1 - q);
    e += (s + next) / 2;
    s = next;
  }
  return from + e;
}

function quantile(values, p) {
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
}

function officialFiles(sex) {
  const out = [];
  for (const dir of ['eurostat', 'ons', 'cdc']) {
    for (const f of readdirSync(join(DATA, dir))) if (f.endsWith(`-${sex}.json`)) out.push(JSON.parse(readFileSync(join(DATA, dir, f), 'utf8')));
  }
  return out;
}

/** Geometric mean of m(x) over every official table. */
function standardMx(files) {
  return Array.from({ length: MAX_AGE + 1 }, (_, x) => Math.exp(files.reduce((a, f) => a + Math.log(f.lifeTable.mx[x]), 0) / files.length));
}

/** Brass logit shift: Y(x) = alpha + Ys(x), with Y = 0.5 ln((1 - l) / l). */
function brass(std, alpha) {
  const l = [1];
  for (let x = 0; x < MAX_AGE; x++) l.push(l[x] * Math.exp(-std[x]));
  const shifted = l.map((lx, x) => (x === 0 ? 1 : 1 / (1 + Math.exp(2 * (alpha + 0.5 * Math.log((1 - lx) / lx))))));
  const mx = [];
  for (let x = 0; x < MAX_AGE; x++) mx.push(-Math.log(shifted[x + 1] / shifted[x]));
  // The open age keeps the standard's ratio to the age before it.
  mx.push(mx[MAX_AGE - 1] * (std[MAX_AGE] / std[MAX_AGE - 1]));
  return mx;
}

function fit(std, target) {
  let lo = -3;
  let hi = 3;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (e0(brass(std, mid)) > target) lo = mid;
    else hi = mid;
  }
  return brass(std, (lo + hi) / 2);
}

/** The lognormal spread on m(x) that moves e0 by `years` at the 90th percentile. */
function spreadFor(mx, years) {
  const base = e0(mx);
  let lo = 0;
  let hi = 2;
  for (let i = 0; i < 60; i++) {
    const sd = (lo + hi) / 2;
    const down = e0(mx.map((m) => m * Math.exp(-Z80 * sd)));
    if (down - base < years) lo = sd;
    else hi = sd;
  }
  return Math.round(((lo + hi) / 2) * 1000) / 1000;
}

function pooledShares(files) {
  const eu = files.filter((f) => f.lifeTable.sourceId.startsWith('eurostat'));
  return eu[0].causeShares.bands.map((band, i) => {
    const shares = {};
    for (const id of Object.keys(band.shares)) shares[id] = eu.reduce((a, f) => a + f.causeShares.bands[i].shares[id], 0) / eu.length;
    return { ages: band.ages, shares };
  });
}

function main() {
  mkdirSync(OUT, { recursive: true });
  for (const sex of ['female', 'male']) {
    const files = officialFiles(sex);
    const std = standardMx(files);
    const bands = pooledShares(files);
    const targets = { ...Object.fromEntries(Object.entries(WPP_E0).map(([c, v]) => [c, v[sex]])), XX: quantile(WPP_ALL[sex], 0.5) };
    for (const [code, target] of Object.entries(targets)) {
      const mx = fit(std, target).map((m) => Number(m.toPrecision(6)));
      const other = code === 'XX';
      const years = other ? (quantile(WPP_ALL[sex], 0.9) - quantile(WPP_ALL[sex], 0.1)) / 2 : 1.5;
      const logSd = spreadFor(mx, years);
      const file = {
        country: code,
        sex,
        approximate: true,
        lifeTable: { year: 2023, officialE0: Math.round(target * 100) / 100, mx, sourceId: other ? `${WPP_ID}:median` : `${WPP_ID}:${code}`, url: WPP_URL, logSd },
        causeShares: { years: [], bands, sourceId: 'eurostat:hlth_cd_aro:EU-average', url: 'https://ec.europa.eu/eurostat/databrowser/view/hlth_cd_aro/default/table' },
        adaptations: [
          `Age pattern of death rates: geometric mean of the ${files.length} official tables in the app, moved with a Brass logit shift to the UN life expectancy.`,
          other
            ? 'Level: the median of all countries in the UN table; ranges cover the middle 80% of countries.'
            : 'Level: UN World Population Prospects 2024 estimate for 2023; ranges widened by about 1.5 years either way.',
          'Causes of death: average of the EU countries, as no comparable national split is available here.',
        ],
        license: 'UN World Population Prospects 2024 (CC BY 3.0 IGO), via Our World in Data. Causes: Eurostat, reuse with source credit.',
        retrieved: '2026-12-16',
      };
      writeFileSync(join(OUT, `${code}-${sex}.json`), JSON.stringify(file, null, 1));
      console.log(`${code} ${sex}: e0 ${e0(mx).toFixed(2)} (target ${target.toFixed(2)}), logSd ${logSd}`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
