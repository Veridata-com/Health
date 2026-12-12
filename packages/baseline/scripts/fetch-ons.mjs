#!/usr/bin/env node
/**
 * United Kingdom baseline.
 *
 *   Life table: ONS National life tables, UK (latest three-year period),
 *               Open Government Licence v3.0.
 *   Causes of death: Eurostat hlth_cd_aro for the UK, which ends in 2018,
 *               the last years the UK reported to Eurostat.
 *
 * Run with: NODE_USE_ENV_PROXY=1 node packages/baseline/scripts/fetch-ons.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { causeShares, toShares } from './fetch-eurostat.mjs';
import { extendKannisto } from './kannisto.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'ons');
const PAGE =
  'https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/datasets/nationallifetablesunitedkingdomreferencetables';

async function workbookUrl() {
  const html = await (await fetch(PAGE)).text();
  const m = html.match(/href="(\/file\?uri=[^"]*nationallifetablesunitedkingdomreferencetables\/current\/[^"]*\.xlsx)"/);
  if (!m) throw new Error('ONS life table link not found');
  return `https://www.ons.gov.uk${m[1]}`;
}

async function main() {
  const url = await workbookUrl();
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const sheet = wb.worksheets.find((ws) => /^\d{4}-\d{4}$/.test(ws.name));
  if (!sheet) throw new Error('No period sheet in the ONS workbook');
  const period = sheet.name;
  const header = [];
  let headerRow = 0;
  sheet.eachRow((row, n) => {
    if (!headerRow && row.getCell(1).value === 'age') {
      headerRow = n;
      row.eachCell({ includeEmpty: true }, (c, i) => (header[i] = c.value));
    }
  });
  const cols = { male: { age: 1, mx: 2, ex: 6 }, female: { age: 8, mx: 9, ex: 13 } };
  if (header[2] !== 'mx' || header[9] !== 'mx') throw new Error('Unexpected ONS column layout');
  mkdirSync(OUT, { recursive: true });
  const retrieved = new Date().toISOString().slice(0, 10);
  const endYear = Number(period.slice(5));
  for (const [sex, c] of Object.entries(cols)) {
    const mx = [];
    let e0;
    for (let n = headerRow + 1; n <= sheet.rowCount; n++) {
      const row = sheet.getRow(n);
      const age = row.getCell(c.age).value;
      if (typeof age !== 'number') continue;
      mx[age] = Number(row.getCell(c.mx).value);
      if (age === 0) e0 = Number(row.getCell(c.ex).value);
    }
    const lastAge = mx.length - 1;
    const full = extendKannisto(mx, lastAge + 1, 110, lastAge - 15);
    const cd = await causeShares('UK', sex === 'male' ? 'M' : 'F', 2018, 2015);
    const file = {
      country: 'UK',
      sex,
      lifeTable: {
        year: endYear,
        period,
        officialE0: e0,
        mx: full,
        sourceId: `ons:nltuk:${period}:${sex}`,
        url,
      },
      causeShares: {
        years: cd.years,
        bands: toShares(cd.bands),
        sourceId: `eurostat:hlth_cd_aro:UK:${sex === 'male' ? 'M' : 'F'}:${cd.years.join('+')}`,
        url: 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/hlth_cd_aro?geo=UK',
      },
      adaptations: [
        `Ages ${lastAge + 1} to 110: death rates extended with a Kannisto model fitted to ages ${lastAge - 15} to ${lastAge}.`,
        'Causes of death: ICD-10 groups merged into the app cause groups; the latest two years the UK reported to Eurostat.',
      ],
      license: 'Life table: Open Government Licence v3.0 (ONS). Causes: Eurostat, reuse with source credit.',
      retrieved,
    };
    writeFileSync(join(OUT, `UK-${sex}.json`), JSON.stringify(file, null, 1));
    console.log(`UK ${sex}: life table ${period}, e0 ${e0}, causes ${cd.years.join('+')}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
