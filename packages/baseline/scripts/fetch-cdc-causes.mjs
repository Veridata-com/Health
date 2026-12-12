#!/usr/bin/env node
/**
 * United States causes of death from CDC WONDER, "Underlying Cause of Death,
 * 2018-2024, Single Race" (database D158), national data only.
 *
 * CDC WONDER data use terms (accepted for Vitalic by the project owner on
 * 2026-12-12): data are for statistical reporting and analysis only; counts
 * under 10 are suppressed by WONDER and are never shown. This script counts
 * suppressed cells as zero, which slightly understates very small groups.
 *
 * Deaths are pulled per app cause group, by five-year age group and sex, for
 * the two latest years, then merged into the US life table file.
 * WONDER asks for at least 15 seconds between API requests.
 *
 * Needs curl. Run with: node packages/baseline/scripts/fetch-cdc-causes.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGE_BANDS } from './cause-groups.mjs';
import { toShares } from './fetch-eurostat.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, '..', 'data', 'cdc');
const URL = 'https://wonder.cdc.gov/controller/datarequest/D158';
const YEARS = ['2023', '2024'];
const CACHE = mkdtempSync(join(tmpdir(), 'wonder-cache-'));

const range = (letter, from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${letter}${String(from + i).padStart(2, '0')}`);

/** ICD-10 filters per app group, as WONDER code values (3-character codes or WONDER's own ranges). */
export const US_GROUPS = {
  total: null,
  lungCancer: ['C33', 'C34'],
  colorectalCancer: ['C18', 'C19', 'C20', 'C21'],
  breastCancer: ['C50'],
  prostateCancer: ['C61'],
  pancreasCancer: ['C25'],
  upperAerodigestiveCancer: [...range('C', 0, 15), 'C32'],
  liverCancer: ['C22'],
  stomachCancer: ['C16'],
  melanoma: ['C43'],
  neoplasms: ['C00-D48'],
  ischaemicHeart: ['I20-I25'],
  stroke: ['I60-I69'],
  circulatory: ['I00-I99'],
  diabetes: ['E10-E14'],
  chronicRespiratory: ['J40-J47'],
  pneumoniaInfluenza: ['J09-J18'],
  dementia: ['F01', 'F03', 'G30'],
  liverDisease: ['K70', 'K73', 'K74'],
  kidneyDisease: ['N00-N07', 'N10-N15', 'N17-N19', 'N20-N23', 'N25-N28'],
  transport: ['V01-V99', 'Y85'],
  external: ['V01-Y89'],
};

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function requestXml(codes) {
  const p = JSON.parse(readFileSync(join(HERE, 'wonder-d158-defaults.json'), 'utf8'));
  for (const k of ['V_D158.V1', 'V_D158.V2', 'V_D158.V9', 'V_D158.V10', 'V_D158.V25', 'V_D158.V27', 'V_D158.V30', 'V_D158.V31']) p[k] ??= [''];
  for (const k of ['M_1', 'M_2', 'M_3']) p[k] = [...new Set(p[k])];
  Object.assign(p, {
    B_1: ['D158.V51'],
    B_2: ['D158.V7'],
    O_age: ['D158.V51'],
    'F_D158.V1': YEARS,
    'F_D158.V2': codes ?? ['*All*'],
    O_show_suppressed: ['true'],
    O_javascript: ['on'],
    'action-Send': ['Send'],
    accept_datause_restrictions: ['true'],
  });
  const body = Object.entries(p)
    .map(([k, vs]) => `<parameter><name>${escape(k)}</name>${vs.map((v) => `<value>${escape(v)}</value>`).join('')}</parameter>`)
    .join('\n');
  return `<?xml version='1.0' encoding='utf-8'?>\n<request-parameters>\n${body}\n</request-parameters>`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Deaths by [sex][ageCode] for one filter. */
async function deaths(codes) {
  // Sent with curl: WONDER's edge refuses Node's built-in client.
  const dir = mkdtempSync(join(tmpdir(), 'wonder-'));
  const req = join(dir, 'request.xml');
  writeFileSync(req, requestXml(codes));
  const xml = execFileSync(
    'curl',
    ['-s', '-m', '300', '-X', 'POST', URL, '--data-urlencode', `request_xml@${req}`, '--data-urlencode', 'accept_datause_restrictions=true'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  const table = xml.slice(xml.indexOf('<data-table'), xml.indexOf('</data-table>'));
  writeFileSync(join(CACHE, `${codes ? codes.join('_').replace(/[^\w-]/g, '') : 'total'}.xml`), xml);
  if (!table) throw new Error(`No data table: ${xml.slice(0, 400)}`);
  const out = { female: {}, male: {} };
  let age = null;
  for (const row of table.split('<r>').slice(1)) {
    const ageCell = row.match(/<c l="([^"]*?) years?"(?: r="\d+")?\/>/);
    if (ageCell) age = ageCell[1] === '< 1' ? '1' : ageCell[1];
    const sex = row.match(/<c l="(Female|Male)"\/>\s*<c v="([^"]*)"/);
    if (age && sex) {
      const n = Number(sex[2].replace(/,/g, ''));
      out[sex[1].toLowerCase()][age] = Number.isFinite(n) ? n : 0;
    }
  }
  return out;
}

/** WONDER five-year codes summed into the Eurostat-style bands used for every country. */
function toBand(byAge, band) {
  const codes = [];
  if (band.ages.max === 0) codes.push('1');
  else if (band.ages.min === 1) codes.push('1-4');
  else if (band.ages.min >= 95) codes.push('95-99', '100+');
  else codes.push(`${band.ages.min}-${band.ages.max}`);
  return codes.reduce((s, c) => s + (byAge[c] ?? 0), 0);
}

async function main() {
  const raw = {};
  const ids = Object.keys(US_GROUPS);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (i > 0) await sleep(16000);
    raw[id] = await deaths(US_GROUPS[id]);
    console.log(`${id}: ${raw[id].female['50-54'] ?? 0} female deaths at 50 to 54`);
  }
  const direct = ['lungCancer', 'colorectalCancer', 'breastCancer', 'prostateCancer', 'pancreasCancer', 'upperAerodigestiveCancer', 'liverCancer', 'stomachCancer', 'melanoma', 'ischaemicHeart', 'stroke', 'diabetes', 'chronicRespiratory', 'pneumoniaInfluenza', 'dementia', 'liverDisease', 'kidneyDisease', 'transport'];
  const cancers = ['lungCancer', 'colorectalCancer', 'breastCancer', 'prostateCancer', 'pancreasCancer', 'upperAerodigestiveCancer', 'liverCancer', 'stomachCancer', 'melanoma'];
  for (const sex of ['female', 'male']) {
    const bands = AGE_BANDS.map((band) => {
      const n = (id) => toBand(raw[id][sex], band);
      const counts = Object.fromEntries(direct.map((id) => [id, n(id)]));
      counts.otherCancer = Math.max(0, n('neoplasms') - cancers.reduce((s, id) => s + counts[id], 0));
      counts.otherCirculatory = Math.max(0, n('circulatory') - counts.ischaemicHeart - counts.stroke);
      counts.otherExternal = Math.max(0, n('external') - counts.transport);
      const total = n('total');
      counts.other = Math.max(0, total - Object.values(counts).reduce((s, v) => s + v, 0));
      return { ages: band.ages, deaths: total, counts };
    });
    const file = join(DATA, `US-${sex}.json`);
    const lt = JSON.parse(readFileSync(join(DATA, `US-${sex}.lifetable.json`), 'utf8'));
    const merged = {
      ...lt,
      causeShares: {
        years: YEARS.map(Number),
        bands: toShares(bands),
        sourceId: `cdc-wonder:D158:${sex}:${YEARS.join('+')}`,
        url: URL,
      },
      adaptations: [
        ...lt.adaptations,
        'Causes of death: ICD-10 codes merged into the app cause groups; two recent years pooled.',
        'Cells WONDER suppresses (under 10 deaths) are counted as zero.',
      ],
      license: `${lt.license} Causes: CDC WONDER, used under its data use terms.`,
    };
    writeFileSync(file, JSON.stringify(merged, null, 1));
    console.log(`US ${sex}: cause shares written`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
