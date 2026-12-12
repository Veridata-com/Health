#!/usr/bin/env node
/**
 * United States life table from the NCHS report "United States Life Tables"
 * (National Vital Statistics Reports), Tables 2 (males) and 3 (females).
 * US federal government work, public domain.
 *
 * The report is a PDF; this script reads it with pdftotext (poppler-utils)
 * and converts q(x) to m(x) = -ln(1 - q(x)), the same relation the engine uses.
 *
 * Usage: NODE_USE_ENV_PROXY=1 node packages/baseline/scripts/fetch-cdc-lifetable.mjs <report pdf url>
 * Writes data/cdc/US-<sex>.lifetable.json. US cause shares come from a separate step.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extendKannisto } from './kannisto.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'cdc');

export function parseLifeTable(text, tableTitle) {
  const lines = text.split('\n');
  const qx = [];
  let e0;
  let inTable = false;
  for (const line of lines) {
    if (line.startsWith('Table ')) inTable = line.startsWith(tableTitle);
    if (!inTable) continue;
    const m = line.match(/^(\d+)(?:–\d+)?[ .]+\s+([01]\.\d{6})\s+[\d,]+\s+[\d,]+\s+[\d,]+\s+[\d,]+\s+(\d+\.\d)\s*$/);
    const open = line.match(/^(\d+) and older[ .]+\s+1\.000000/);
    if (m) {
      const age = Number(m[1]);
      qx[age] = Number(m[2]);
      if (age === 0) e0 = Number(m[3]);
    } else if (open) {
      qx[Number(open[1])] = 1;
    }
  }
  return { qx, e0 };
}

async function main() {
  const url = process.argv[2];
  if (!url) throw new Error('Pass the report PDF url');
  const dir = mkdtempSync(join(tmpdir(), 'nvsr-'));
  const pdf = join(dir, 'report.pdf');
  writeFileSync(pdf, Buffer.from(await (await fetch(url)).arrayBuffer()));
  const text = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const year = Number(text.match(/United States Life Tables, (\d{4})/)?.[1]);
  mkdirSync(OUT, { recursive: true });
  for (const [sex, title] of [['male', 'Table 2. Life table for males'], ['female', 'Table 3. Life table for females']]) {
    const { qx, e0 } = parseLifeTable(text, title);
    const closed = qx.slice(0, 100);
    if (closed.length !== 100 || closed.some((q) => typeof q !== 'number')) throw new Error(`Incomplete ${sex} table`);
    const mx = closed.map((q) => Number((-Math.log(1 - q)).toPrecision(6)));
    const file = {
      country: 'US',
      sex,
      lifeTable: {
        year,
        officialE0: e0,
        mx: extendKannisto(mx, 100, 110, 85),
        sourceId: `nchs:uslt:${year}:${sex}`,
        url,
      },
      adaptations: [
        'm(x) computed from the published q(x) as -ln(1 - q(x)).',
        'Ages 100 to 110: death rates extended with a Kannisto model fitted to ages 85 to 99.',
      ],
      license: 'US federal government work (NCHS), public domain.',
      retrieved: new Date().toISOString().slice(0, 10),
    };
    writeFileSync(join(OUT, `US-${sex}.lifetable.json`), JSON.stringify(file, null, 1));
    console.log(`US ${sex}: ${year}, e0 ${e0}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
