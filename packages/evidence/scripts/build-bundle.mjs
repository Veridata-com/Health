#!/usr/bin/env node
/**
 * Builds the evidence bundle the engine runs on, one file per country:
 * factors, their levels, relative risks (from evidence.csv rows marked as
 * used in the model) and population shares per level (from the survey data
 * in packages/baseline/data/ehis).
 *
 * Every number keeps the id of the row or dataset it came from. Every
 * conversion between survey groups and risk levels is written in
 * MAPPING_NOTES and copied into the bundle, so the source sheets can show it.
 *
 * Countries without survey exposure data (UK, US) get no bundle yet.
 *
 * Usage: node packages/evidence/scripts/build-bundle.mjs
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const EHIS = join(ROOT, '..', 'baseline', 'data', 'ehis');
const ROAD = JSON.parse(readFileSync(join(ROOT, '..', 'baseline', 'data', 'road', 'road.json'), 'utf8')).countries;
const OUT = join(ROOT, 'bundles');

export const CAUSES = [
  'lungCancer', 'colorectalCancer', 'breastCancer', 'prostateCancer', 'pancreasCancer', 'upperAerodigestiveCancer',
  'liverCancer', 'stomachCancer', 'melanoma', 'otherCancer', 'ischaemicHeart', 'stroke', 'otherCirculatory', 'diabetes',
  'chronicRespiratory', 'pneumoniaInfluenza', 'dementia', 'liverDisease', 'kidneyDisease', 'transport', 'otherExternal', 'other',
];
const CANCERS = CAUSES.filter((c) => c.endsWith('Cancer') || c === 'melanoma');

/** Minimal CSV reader for the evidence sheet (quoted fields, commas inside quotes). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const rows = parseCsv(readFileSync(join(ROOT, 'evidence.csv'), 'utf8'));
const used = (r) => r.used_in_model === 'yes';

const risk = (r, scale = 1) => {
  const rr = Number(r.relative_risk) ** scale;
  const a = Number(r.interval_low) ** scale;
  const b = Number(r.interval_high) ** scale;
  return { rr, low: Math.min(a, b), high: Math.max(a, b), ciLevel: Number(r.ci_level), sourceId: r.id };
};
const sexOf = (r) => (r.sex === 'female' || r.sex === 'male' ? r.sex : undefined);

export const MAPPING_NOTES = {
  smoking:
    'Current = daily plus occasional smokers (EHIS hlth_ehis_sk1e). Former = former daily smokers (hlth_ehis_sk2e). Never = non-smokers minus former daily smokers. No published decay curve is in the evidence table yet, so former smokers carry the former-smoker risk from the first year.',
  bmi: 'EHIS BMI groups are split into the nine groups of the risk rows in proportion to the participants in each group in the source paper (Global BMI Mortality Collaboration 2016, Table 3, Europe).',
  physicalActivity:
    'EHIS minutes of leisure aerobic activity a week times 4 METs, the same leisure-time measure as the risk rows (Arem 2015). Each survey group is split over the paper groups it overlaps, in proportion to the participants in each paper group (Table 1).',
  alcohol:
    'EHIS drinking frequency: never = lifetime nondrinker, not in the last 12 months = former drinker, monthly or less = occasional, weekly = low volume, daily = half low and half medium volume. The survey has no amounts, so nobody is placed in the high groups.',
  carTravel:
    'Kilometres a week by car, as driver or passenger. Risk per passenger-kilometre from Eurostat road deaths (tran_sf_roadve) and car passenger-kilometres (road_pa_mov), 2022 and 2023. Countries without kilometre data use the pooled rate of those with it. Per-kilometre risk is the same at every age.',
  motorbike:
    'Kilometres a week on a motorcycle or moped. Risk per vehicle-kilometre from Eurostat road deaths (tran_sf_roadve) and motorcycle and moped vehicle-kilometres (road_tf_veh), 2022 and 2023. Countries without kilometre data use the pooled rate of those with it.',
  sleepDuration:
    'Hours of sleep a night, rounded to the nearest hour from 3 to 11. Population mix from the US National Health Interview Survey 2004-2006 (no European official source): under 6 hours as 5, 6 hours as 6, 7 to 8 hours split evenly over 7 and 8, 9 or more as 9.',
  fitness:
    'VO2max is turned into METs (1 MET = 3.5 ml/kg/min, Kodama 2009) and compared with the average for your age and sex. The average and its spread come from the HUNT 3 Fitness Study (Loe 2013, Table 2), healthy Norwegian adults, used for every country because no official survey measures fitness; it is interpolated between the middles of its 10-year age groups and kept flat below 25 and above 75. You keep the same distance from the average as you age. The risk per 1 MET (Kodama 2009) is applied on the log scale in 1 MET steps, up to 4 METs above or below the average. When you give a fitness value, exercise counts through fitness only, because exercise added little once fitness was known (Lee 2011).',
  fruitVeg:
    'Portions a day are converted at 80 g a portion: 0 portions as 0 g, 1 to 4 as 200 g, 5 or more as 440 g. The risk per 200 g a day is applied on the log scale from 0 g.',
};

function smokingFactor(ehis) {
  const s = rows.filter((r) => r.factor === 'smoking' && used(r));
  const risks = s.map((r) => ({ level: r.exposure_level, cause: r.cause, sex: sexOf(r), risk: risk(r) }));
  const cur = ehis.factors.hlth_ehis_sk1e;
  const former = ehis.factors.hlth_ehis_sk2e;
  const prevalence = cur.map((b, i) => {
    const current = (b.percents.SM_DAY + b.percents.SM_OCC) / 100;
    const formerShare = Math.min(former[i].percents.formerDaily / 100, b.percents.NSM / 100);
    const never = Math.max(0, b.percents.NSM / 100 - formerShare);
    return { ages: b.ages, sex: b.sex, shares: { never, former: formerShare, current }, sourceId: `ehis:sk1e+sk2e:${ehis.country}` };
  });
  return {
    id: 'smoking',
    chapter: 'substances',
    grade: 'A',
    levels: ['never', 'former', 'current'],
    risks,
    prevalence,
    decay: smokingDecay(),
    leverTarget: { level: 'never', sourceId: 'smk-pirie-all-stop29' },
  };
}

/**
 * How fast the excess risk of smoking falls after stopping, from Pirie 2013:
 * the share of the log excess risk left = ln(RR stopped) / ln(RR continuing),
 * at years since stopping = 62 (mean age during follow-up) minus mean stopping age.
 */
function smokingDecay() {
  const FOLLOW_UP_AGE = 62;
  const STOP_AGE = { stop22: 22, stop29: 29, stop39: 39, stop49: 49 };
  const curve = (prefix) => {
    const cont = rows.find((r) => r.id === `smk-pirie-${prefix}-continuing`);
    const points = [{ years: 0, remaining: 1 }];
    for (const [key, age] of Object.entries(STOP_AGE).reverse()) {
      const r = rows.find((x) => x.id === `smk-pirie-${prefix}-${key}`);
      if (!r) continue;
      points.push({ years: FOLLOW_UP_AGE - age, remaining: Math.max(0, Math.log(Number(r.relative_risk)) / Math.log(Number(cont.relative_risk))) });
    }
    return points;
  };
  return { fromLevel: 'current', points: curve('all'), byCause: { lungCancer: curve('lung') }, sourceId: 'smk-pirie-all-stop39' };
}

const BMI_LEVELS = ['15.0-<18.5', '18.5-<20.0', '20.0-<22.5', '22.5-<25.0', '25.0-<27.5', '27.5-<30.0', '30.0-<35.0', '35.0-<40.0', '40.0-<60.0'];
/** Participants per group in the source paper (Table 3, Europe), used to split survey groups. */
const BMI_PARTICIPANTS = [13398, 42584, 199369, 306566, 249929, 153147, 127536, 32749, 10322];
const BMI_SURVEY = { 'BMI_LT18P5': [0], 'BMI18P5-24': [1, 2, 3], 'BMI25-29': [4, 5], 'BMI_GE30': [6, 7, 8] };

function bmiFactor(ehis, region) {
  const tag = region === 'Europe' ? 'eu' : 'na';
  const r = rows.filter((x) => x.factor === 'bmi' && x.id.startsWith(`bmi-${tag}`) && used(x));
  const risks = r.filter((x) => x.exposure_level !== '22.5-<25.0').map((x) => ({ level: x.exposure_level, cause: '*', risk: risk(x) }));
  const prevalence = ehis.factors.hlth_ehis_bm1e.map((b) => {
    const shares = Object.fromEntries(BMI_LEVELS.map((l) => [l, 0]));
    const total = Object.values(b.percents).reduce((s, v) => s + v, 0);
    for (const [cat, idx] of Object.entries(BMI_SURVEY)) {
      const n = idx.reduce((s, i) => s + BMI_PARTICIPANTS[i], 0);
      for (const i of idx) shares[BMI_LEVELS[i]] = (b.percents[cat] / total) * (BMI_PARTICIPANTS[i] / n);
    }
    return { ages: b.ages, sex: b.sex, shares, sourceId: `ehis:bm1e:${ehis.country}` };
  });
  return {
    id: 'bmi',
    chapter: 'you',
    grade: 'A',
    levels: BMI_LEVELS,
    cutpoints: [18.5, 20, 22.5, 25, 27.5, 30, 35, 40],
    risks,
    prevalence,
    leverTarget: { level: '22.5-<25.0', sourceId: `bmi-${tag}-4` },
  };
}

const PA_LEVELS = ['0', '6-<450', '450-<900', '900-<1350', '1350-<2400', '2400-<4500', '>=4500'];
/** Participants per group in the source paper (Arem 2015, Table 1), used to split survey groups. */
const PA_PARTICIPANTS = { '0': 52848, '6-<450': 172203, '450-<900': 170563, '900-<1350': 118169, '1350-<2400': 124446, '2400-<4500': 18831, '>=4500': 4077 };
/** Survey minute groups (at 4 METs) and the paper groups they overlap. */
const PA_SPLIT = {
  MN0: ['0'],
  'MN1-149': ['6-<450', '450-<900'],
  'MN150-299': ['450-<900', '900-<1350'],
  MN_GE300: ['900-<1350', '1350-<2400', '2400-<4500', '>=4500'],
};

function activityFactor(ehis) {
  const r = rows.filter((x) => x.factor === 'physicalActivity' && used(x) && x.cause !== 'None');
  const risks = r.map((x) => ({ level: x.exposure_level, cause: '*', sex: sexOf(x), risk: risk(x) }));
  const prevalence = ehis.factors.hlth_ehis_pe2e.map((b) => {
    const p = b.percents;
    const total = p.MN0 + p['MN1-149'] + p['MN150-299'] + p.MN_GE300;
    const shares = Object.fromEntries(PA_LEVELS.map((l) => [l, 0]));
    for (const [group, levels] of Object.entries(PA_SPLIT)) {
      const weight = levels.reduce((s, l) => s + PA_PARTICIPANTS[l], 0);
      for (const l of levels) shares[l] += (p[group] / total) * (PA_PARTICIPANTS[l] / weight);
    }
    return { ages: b.ages, sex: b.sex, shares, sourceId: `ehis:pe2e:${ehis.country}` };
  });
  return {
    id: 'physicalActivity',
    chapter: 'movement',
    grade: 'B',
    levels: PA_LEVELS,
    cutpoints: [6, 450, 900, 1350, 2400, 4500],
    risks,
    prevalence,
    leverTarget: { level: '450-<900', sourceId: 'pa-arem-f-2' },
    // Once fitness is known, exercise adds little (Lee 2011), so it counts through fitness only.
    mediation: [{ through: 'fitness', share: 1, sourceId: 'pa-fit-lee-m' }],
  };
}

const ALC_LEVELS = ['never', 'former', 'occasional', '1.3-<25', '25-<45', '45-<65', '>=65'];
/** Exposure text in the evidence table to level code. */
const ALC_CODE = {
  'former drinker': 'former',
  'occasional (<1.3 g/day)': 'occasional',
  'low volume (1.3 to <25 g/day)': '1.3-<25',
  'medium volume (25 to <45 g/day)': '25-<45',
  'high volume (45 to <65 g/day)': '45-<65',
  'higher volume (>=65 g/day)': '>=65',
};

/**
 * Alcohol from Zhao 2023 (all-cause, by sex, reference lifetime nondrinkers).
 * Survey frequencies map to levels: never = lifetime nondrinker, not in the
 * last 12 months = former, monthly or less = occasional, weekly = low volume,
 * daily = half low and half medium volume. The survey has no amounts, so
 * nobody is placed in the high groups and the population average is a little low.
 */
function alcoholFactor(ehis) {
  const r = rows.filter((x) => x.factor === 'alcohol' && used(x));
  const risks = r.map((x) => {
    const level = ALC_CODE[x.exposure_level];
    if (!level) throw new Error(`Unknown alcohol level ${x.exposure_level}`);
    return { level, cause: '*', sex: sexOf(x), risk: risk(x) };
  });
  const prevalence = ehis.factors.hlth_ehis_al1e.map((b) => {
    const p = b.percents;
    const total = p.DAY + p.WEEK + p.MTH + p.LT1M + p.NM12 + p.NVR;
    const shares = { never: p.NVR / total, former: p.NM12 / total, occasional: (p.MTH + p.LT1M) / total, '1.3-<25': (p.WEEK + p.DAY / 2) / total, '25-<45': p.DAY / 2 / total, '45-<65': 0, '>=65': 0 };
    return { ages: b.ages, sex: b.sex, shares, sourceId: `ehis:al1e:${ehis.country}` };
  });
  return {
    id: 'alcohol',
    chapter: 'substances',
    grade: 'B',
    levels: ALC_LEVELS,
    risks,
    prevalence,
    leverTarget: { level: '1.3-<25', fromLevels: ['25-<45', '45-<65', '>=65'], sourceId: 'alc-zhao-m-3' },
  };
}

const FV_LEVELS = { '0': 0, '1-4': 200, '>=5': 440 };
function fruitVegFactor(ehis) {
  const r = rows.filter((x) => x.factor === 'fruitVeg' && used(x));
  const risks = [];
  for (const x of r) {
    const causes = x.cause === 'allCancer' ? CANCERS : [x.cause];
    for (const [level, grams] of Object.entries(FV_LEVELS)) {
      if (grams === 0) continue;
      for (const cause of causes) risks.push({ level, cause, risk: risk(x, grams / 200) });
    }
  }
  const prevalence = ehis.factors.hlth_ehis_fv3e.map((b) => {
    const p = b.percents;
    const total = p['0'] + p['1-4'] + p.GE5;
    return { ages: b.ages, sex: b.sex, shares: { '0': p['0'] / total, '1-4': p['1-4'] / total, '>=5': p.GE5 / total }, sourceId: `ehis:fv3e:${ehis.country}` };
  });
  return {
    id: 'fruitVeg',
    chapter: 'food',
    grade: 'B',
    levels: Object.keys(FV_LEVELS),
    risks,
    prevalence,
    leverTarget: { level: '>=5', sourceId: 'fv-chd' },
  };
}

/**
 * Sleep duration: one level per hour from 3 to 11, relative to 7 hours
 * (Yin 2017, Table 2). No European official survey reports sleep duration,
 * so the population mix is the US National Health Interview Survey
 * 2004-2006, the same for every country, age and sex; the app labels it.
 */
const SLEEP_LEVELS = ['3', '4', '5', '6', '7', '8', '9', '10', '11'];
const SLEEP_MIX = { '3': 0, '4': 0, '5': 0.08, '6': 0.21, '7': 0.315, '8': 0.315, '9': 0.09, '10': 0, '11': 0 };
function sleepFactor(ehis) {
  const r = rows.filter((x) => x.factor === 'sleepDuration' && used(x) && x.relative_risk !== '');
  const risks = r
    .filter((x) => x.interval_low !== '')
    .map((x) => {
      const level = x.exposure_level.split(' ')[0];
      if (!SLEEP_LEVELS.includes(level)) throw new Error(`Unknown sleep level ${x.exposure_level}`);
      return { level, cause: '*', risk: risk(x) };
    });
  const total = Object.values(SLEEP_MIX).reduce((a, b) => a + b, 0);
  const shares = Object.fromEntries(Object.entries(SLEEP_MIX).map(([k, v]) => [k, v / total]));
  const prevalence = ehis.factors.hlth_ehis_sk1e.map((b) => ({ ages: b.ages, sex: b.sex, shares, sourceId: 'sleep-nhis-2004-2006' }));
  return {
    id: 'sleepDuration',
    chapter: 'sleep',
    grade: 'B',
    levels: SLEEP_LEVELS,
    cutpoints: [3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5],
    risks,
    prevalence,
    leverTarget: { level: '7', fromLevels: ['3', '4', '5', '6'], sourceId: 'sleep-yin-7' },
  };
}

/**
 * Fitness (VO2max), relative to the average for the person's age and sex,
 * in METs (1 MET = 3.5 ml/kg/min). The risk is Kodama 2009: 0.87 per 1 MET
 * higher, applied on the log scale from the lowest group, like fruit and
 * vegetables, so every level shares one draw of the slope. Groups are 1 MET
 * wide and stop at 4 METs either side of the average, so the model does not
 * stretch the slope to extremes. The person keeps the same distance from the
 * average as they age. No official survey measures fitness, so the average
 * and spread come from the HUNT 3 Fitness Study (Loe 2013, Table 2), the
 * same for every country; the app labels it.
 */
export const MET_ML = 3.5;
const FIT_CUTS = [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5];
const FIT_LEVELS = [`<${FIT_CUTS[0]}`, ...FIT_CUTS.slice(0, -1).map((c, i) => `${c}-<${FIT_CUTS[i + 1]}`), `>=${FIT_CUTS[FIT_CUTS.length - 1]}`];
/** Middle of each group in METs from the average; the open ends sit 0.5 MET past their bound. */
const FIT_MIDS = FIT_LEVELS.map((_, i) => (i === 0 ? FIT_CUTS[0] - 0.5 : i === FIT_LEVELS.length - 1 ? FIT_CUTS[FIT_CUTS.length - 1] + 0.5 : (FIT_CUTS[i - 1] + FIT_CUTS[i]) / 2));

/** HUNT 3 means and standard deviations by sex and age group, read from the evidence row notes. */
function huntNorms() {
  const row = rows.find((r) => r.id === 'fit-norm-hunt') ?? fail('Evidence row fit-norm-hunt is missing');
  const part = (label) => {
    const m = row.notes.match(new RegExp(`${label}: (.*?)\\. (?:Women|Used)`));
    if (!m) fail(`No ${label} values in fit-norm-hunt notes`);
    return [...m[1].matchAll(/(\d+)(?:-(\d+)|\+) ([\d.]+) \(([\d.]+)\)/g)].map((x) => ({
      mid: x[2] ? (Number(x[1]) + Number(x[2]) + 1) / 2 : Number(x[1]) + 5,
      mean: Number(x[3]),
      sd: Number(x[4]),
    }));
  };
  const out = { male: part('Men'), female: part('Women') };
  for (const s of ['male', 'female']) if (out[s].length !== 6) fail(`Expected 6 HUNT age groups for ${s}`);
  return out;
}

/** Mean and SD at one age: straight lines between group middles, flat past the first and last. */
function normAt(groups, age) {
  if (age <= groups[0].mid) return { mean: groups[0].mean, sd: groups[0].sd };
  const last = groups[groups.length - 1];
  if (age >= last.mid) return { mean: last.mean, sd: last.sd };
  const i = groups.findIndex((g) => g.mid > age);
  const a = groups[i - 1];
  const b = groups[i];
  const w = (age - a.mid) / (b.mid - a.mid);
  return { mean: a.mean + w * (b.mean - a.mean), sd: a.sd + w * (b.sd - a.sd) };
}

/** Average and spread for every age from 18 to 110, for the app to place a VO2max. */
export function fitnessNorms() {
  const groups = huntNorms();
  const round = (v) => Math.round(v * 100) / 100;
  const bySex = (s) => Array.from({ length: 93 }, (_, k) => {
    const n = normAt(groups[s], 18 + k);
    return { age: 18 + k, mean: round(n.mean), sd: round(n.sd) };
  });
  // Watch readings carry the error of exercise-based watch algorithms (Molina-Garcia 2022).
  const acc = parseCsv(readFileSync(join(ROOT, 'vo2max-accuracy.csv'), 'utf8')).find((r) => r.id === 'vo2-watch-exercise') ?? fail('No watch accuracy row');
  const watch = { sd: Number(acc.sd_ml_kg_min), bias: Number(acc.bias_ml_kg_min), sourceId: acc.id, link: acc.doi };
  return { sourceId: 'fit-norm-hunt', metMl: MET_ML, cuts: FIT_CUTS, watch, female: bySex('female'), male: bySex('male') };
}

const phi = (z) => {
  // Abramowitz and Stegun 7.1.26, error under 1.5e-7.
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
};

function fitnessFactor(ehis) {
  const r = rows.find((x) => x.factor === 'fitness' && used(x) && x.cause === 'all') ?? fail('No per-MET fitness row in use');
  if (!r.exposure_level.startsWith('per 1 MET')) fail('The fitness row must be per 1 MET');
  const risks = FIT_LEVELS.map((level, i) => ({ level, cause: '*', risk: risk(r, FIT_MIDS[i] - FIT_MIDS[0]) })).slice(1);
  const norms = fitnessNorms();
  const prevalence = ehis.factors.hlth_ehis_sk1e.map((b) => {
    const shares = Object.fromEntries(FIT_LEVELS.map((l) => [l, 0]));
    const ages = [];
    for (let a = Math.max(18, b.ages.min); a <= Math.min(110, b.ages.max); a++) ages.push(a);
    for (const a of ages) {
      const sd = norms[b.sex].find((n) => n.age === a).sd / MET_ML;
      FIT_LEVELS.forEach((l, i) => {
        const lo = i === 0 ? 0 : phi(FIT_CUTS[i - 1] / sd);
        const hi = i === FIT_LEVELS.length - 1 ? 1 : phi(FIT_CUTS[i] / sd);
        shares[l] += (hi - lo) / ages.length;
      });
    }
    return { ages: b.ages, sex: b.sex, shares, sourceId: 'fit-norm-hunt' };
  });
  return {
    id: 'fitness',
    chapter: 'fitness',
    grade: 'B',
    levels: FIT_LEVELS,
    cutpoints: FIT_CUTS,
    risks,
    prevalence,
    leverTarget: { level: FIT_LEVELS[FIT_LEVELS.length - 1], shift: 1, sourceId: r.id },
  };
}

/**
 * Road travel: deaths per kilometre from Eurostat counts (2022 and 2023),
 * applied to transport deaths only. A level's risk is the country's road
 * death rate with the user's own kilometres in place of the average
 * person's: (all road deaths - deaths in that vehicle + rate x km) / all
 * road deaths. The average person sits at the level 'average' (risk 1), which
 * is also what "not sure" means. Ranges come from the Poisson error of the
 * death count behind the rate.
 */
const pooled = (deaths, km) => {
  let d = 0;
  let k = 0;
  let n = 0;
  for (const c of Object.values(ROAD)) {
    if (c[km] && c[deaths]) {
      d += c[deaths];
      k += c[km];
      n++;
    }
  }
  return { deaths: d, kmMillion: k, countries: n };
};
const POOLED = { car: pooled('killedCar', 'carPassengerKmMillion'), moto: pooled('killedMoto', 'motoVehicleKmMillion') };

/** All EU countries summed, for countries outside the EU road statistics. */
function euRoad() {
  const sum = (key) => Object.values(ROAD).reduce((a, c) => a + (c[key] ?? 0), 0);
  return { years: ROAD.NL.years, killedTotal: sum('killedTotal'), killedCar: sum('killedCar'), killedMoto: sum('killedMoto'), populationYears: sum('populationYears') };
}

export function roadStats(code) {
  const c = ROAD[code] ?? euRoad();
  const one = (deathsKey, kmKey, pool) => {
    const own = Boolean(c[kmKey]);
    const deaths = own ? c[deathsKey] : pool.deaths;
    const kmMillion = own ? c[kmKey] : pool.kmMillion;
    const perKm = deaths / (kmMillion * 1e6);
    const e = 1.96 / Math.sqrt(deaths);
    return { own, deaths, kmMillion, pooledCountries: pool.countries, perBillionKm: perKm * 1e9, low: perKm * 1e9 * Math.exp(-e), high: perKm * 1e9 * Math.exp(e), countryDeaths: c[deathsKey] };
  };
  return {
    years: c.years,
    killedTotal: c.killedTotal,
    populationYears: c.populationYears,
    car: one('killedCar', 'carPassengerKmMillion', POOLED.car),
    moto: one('killedMoto', 'motoVehicleKmMillion', POOLED.moto),
  };
}

const CAR_KM = { '0': 0, '1-<25': 12, '25-<75': 50, '75-<150': 110, '150-<250': 200, '250-<400': 325, '400-<600': 500, '>=600': 750 };
const MOTO_KM = { '0': 0, '1-<10': 5, '10-<25': 17, '25-<50': 37, '50-<100': 75, '100-<200': 150, '200-<400': 300, '>=400': 500 };

function roadFactor(ehis, kind) {
  const stats = roadStats(ehis.country);
  const s = stats[kind];
  const perYear = (x) => x / stats.populationYears;
  const total = perYear(stats.killedTotal);
  const others = total - perYear(s.countryDeaths);
  const table = kind === 'car' ? CAR_KM : MOTO_KM;
  const rr = (perBillion, km) => (others + (perBillion / 1e9) * km * 52) / total;
  const sourceId = kind === 'car' ? 'road-car-eurostat' : 'road-moto-eurostat';
  const risks = Object.entries(table).map(([level, km]) => ({
    level,
    cause: 'transport',
    risk: { rr: rr(s.perBillionKm, km), low: rr(s.low, km), high: rr(s.high, km), ciLevel: 95, sourceId },
  }));
  const levels = [...Object.keys(table), 'average'];
  const cutpoints = Object.keys(table)
    .slice(1)
    .map((l) => Number(l.replace('>=', '').split('-')[0]));
  const prevalence = ehis.factors.hlth_ehis_sk1e.map((b) => ({ ages: b.ages, sex: b.sex, shares: { average: 1 }, sourceId }));
  return kind === 'car'
    ? { id: 'carTravel', chapter: 'safety', grade: 'C', levels, cutpoints, risks, prevalence }
    : {
        id: 'motorbike',
        chapter: 'safety',
        grade: 'B',
        levels,
        cutpoints,
        risks,
        prevalence,
        leverTarget: { level: '0', fromLevels: Object.keys(table).slice(1), sourceId },
      };
}

/** Survey age bands start at 18; the youngest band also covers ages 0 to 17 so every age has shares. */
function coverAllAges(factor) {
  for (const p of factor.prevalence) if (p.ages.min === 18) p.ages = { min: 0, max: p.ages.max };
  return factor;
}

/** Countries outside the EU survey: their bundles use the EU average habits and road rates. */
export const NON_EHIS = ['US', 'UK', 'CA', 'MX', 'BR', 'AR', 'IN', 'CN', 'JP', 'XX'];

const POOLED_NOTE =
  'This country is outside the European Health Interview Survey, so the population mix of every habit is the average of the EU countries, and road deaths use the EU totals. The mix only sets the average person the answers are compared with.';

/** The EU average of every survey table: each country counts once, band by band. */
function pooledEhis() {
  const all = readdirSync(EHIS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(EHIS, f), 'utf8')));
  const factors = {};
  for (const key of Object.keys(all[0].factors)) {
    factors[key] = all[0].factors[key].map((band, i) => {
      const percents = {};
      for (const k of Object.keys(band.percents)) {
        const vals = all.map((c) => c.factors[key][i]?.percents[k]).filter((v) => typeof v === 'number');
        percents[k] = vals.reduce((a, v) => a + v, 0) / vals.length;
      }
      return { ...band, percents };
    });
  }
  return { country: 'EU', year: all[0].year, sources: {}, factors };
}

export function buildCountry(code) {
  const pooled = NON_EHIS.includes(code);
  const ehis = pooled ? pooledEhis() : JSON.parse(readFileSync(join(EHIS, `${code}.json`), 'utf8'));
  const factors = [smokingFactor(ehis), bmiFactor(ehis, 'Europe'), activityFactor(ehis), fruitVegFactor(ehis), alcoholFactor(ehis), sleepFactor(ehis), roadFactor(ehis, 'car'), roadFactor(ehis, 'moto'), fitnessFactor(ehis)].map(coverAllAges);
  const body = { causes: CAUSES.map((id) => (id === 'otherExternal' ? { id, displayGroup: 'otherExternal' } : { id })), factors };
  const version = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 12);
  const mappingNotes = pooled ? { ...MAPPING_NOTES, population: POOLED_NOTE } : MAPPING_NOTES;
  return { version, country: code, mappingNotes, road: roadStats(code), ...body };
}

/** Source sheet entries for the app: every evidence row, with what the sheet shows. */
/** Short citation for each source link, as the source sheet shows it. */
const CITATIONS = {
  'https://doi.org/10.1016/S0140-6736(16)30175-1': 'Global BMI Mortality Collaboration. Lancet, 2016',
  'https://doi.org/10.1136/bmj.i3857': 'Kyu et al. BMJ, 2016',
  'https://doi.org/10.1001/jamainternmed.2015.0533': 'Arem et al. JAMA Intern Med, 2015',
  'https://doi.org/10.1093/ije/dyw319': 'Aune et al. Int J Epidemiol, 2017',
  'https://doi.org/10.1016/S0140-6736(18)30134-X': 'Wood et al. Lancet, 2018',
  'https://doi.org/10.1056/NEJMsa1211128': 'Jha et al. N Engl J Med, 2013',
  'https://doi.org/10.1056/NEJMsa1211127': 'Thun et al. N Engl J Med, 2013',
  'https://doi.org/10.1001/jama.2009.681': 'Kodama et al. JAMA, 2009',
  'https://doi.org/10.1093/sleep/33.5.585': 'Cappuccio et al. Sleep, 2010',
  'https://doi.org/10.1001/jamanetworkopen.2023.6185': 'Zhao et al. JAMA Netw Open, 2023',
  'https://doi.org/10.3945/ajcn.117.153148': 'Schwingshackl et al. Am J Clin Nutr, 2017',
  'https://doi.org/10.1038/s41562-023-01617-6': 'Wang et al. Nat Hum Behav, 2023',
  'https://doi.org/10.1056/NEJMsa1407211': 'Carter et al. N Engl J Med, 2015',
  'https://doi.org/10.1016/S0140-6736(12)61720-6': 'Pirie et al. Lancet, 2013',
  'https://biobank.ctsu.ox.ac.uk/ukb/ukb/docs/ipaq_analysis.pdf': 'IPAQ scoring protocol, UK Biobank',
  'https://doi.org/10.1161/JAHA.117.005947': 'Yin et al. J Am Heart Assoc, 2017',
  'https://ec.europa.eu/eurostat/databrowser/view/tran_sf_roadve/default/table': 'Eurostat road deaths by vehicle and kilometres travelled, 2022 and 2023',
  'https://www.cdc.gov/nchs/data/hestat/sleep04-06/sleep04-06.htm': 'NCHS Health E-Stat, NHIS 2004-2006 (US official survey)',
  'https://doi.org/10.5694/mja2.51890': 'Banks et al. Med J Aust, 2023',
  'https://doi.org/10.1002/hsr2.71212': 'Alimoradi et al. Health Sci Rep, 2025',
  'https://doi.org/10.1097/01.MLR.0000093487.78664.3C': 'Kroenke et al. Med Care, 2003',
  'https://doi.org/10.1038/ejcn.2016.52': 'Kromhout et al. Eur J Clin Nutr, 2016 (Dutch dietary guidelines 2015)',
  'https://doi.org/10.1111/nure.12001': 'Pawlak et al. Nutr Rev, 2013',
  'https://doi.org/10.1002/14651858.CD015455': 'Cochrane Database Syst Rev, 2025 (GAD-7 and GAD-2)',
  'https://doi.org/10.1371/journal.pone.0064319': 'Loe et al. PLoS One, 2013 (HUNT 3 Fitness Study)',
  'https://doi.org/10.1136/bjsm.2009.066209': 'Lee et al. Br J Sports Med, 2011',
};

function fail(message) {
  throw new Error(message);
}

/** What a row does in the model, for rows that are not a plain relative risk. */
const ROLES = { 'yes: decay curve': 'decay', 'yes: mediation': 'mediation', 'yes: population mix': 'mix' };

function writeSources() {
  const sources = rows.map((r) => ({
    id: r.id,
    citation: CITATIONS[r.doi] ?? fail(`No citation for ${r.doi}`),
    factor: r.factor,
    exposure: r.exposure_level,
    sex: r.sex,
    cause: r.cause,
    rr: r.relative_risk === '' ? null : Number(r.relative_risk),
    low: r.interval_low === '' ? null : Number(r.interval_low),
    high: r.interval_high === '' ? null : Number(r.interval_high),
    ciLevel: r.ci_level === '' ? null : Number(r.ci_level),
    population: r.population,
    studyType: r.study_type,
    participants: r.participants,
    year: r.year === '' ? null : Number(r.year),
    link: r.doi,
    grade: r.grade,
    location: r.location_in_paper,
    notes: r.notes,
    usedInModel: r.used_in_model.startsWith('yes'),
    role: ROLES[r.used_in_model] ?? 'risk',
  }));
  writeFileSync(join(OUT, 'sources.json'), JSON.stringify(sources));
}

function main() {
  mkdirSync(OUT, { recursive: true });
  writeSources();
  writeFileSync(join(OUT, 'fitness-norms.json'), JSON.stringify(fitnessNorms()));
  const codes = [...readdirSync(EHIS).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')), ...NON_EHIS];
  for (const code of codes) {
    const bundle = buildCountry(code);
    writeFileSync(join(OUT, `${code}.json`), JSON.stringify(bundle));
    console.log(`${code}: ${bundle.factors.length} factors, version ${bundle.version}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
