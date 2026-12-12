#!/usr/bin/env node
/**
 * Road travel risk per kilometre from Eurostat, by country, for the safety
 * chapter. Averages two years (2022 and 2023) to steady small counts.
 *
 *   tran_sf_roadve  persons killed in road accidents by type of vehicle
 *   road_pa_mov     passenger-kilometres by car
 *   road_tf_veh     vehicle-kilometres by motorcycles and mopeds
 *   demo_gind       population on 1 January
 *
 * Car occupants: killed car occupants per car passenger-kilometre.
 * Motorbike riders: killed motorcycle and moped users per motorcycle and
 * moped vehicle-kilometre. Countries that do not report the kilometres use
 * the pooled rate of the countries that do, and are marked as such.
 *
 * Run with: NODE_USE_ENV_PROXY=1 node packages/baseline/scripts/fetch-road.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EU_COUNTRIES } from './fetch-eurostat.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'road');
const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data';
const YEARS = ['2022', '2023'];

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
  return (codes) => {
    let flat = 0;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const index = ds.dimension[id].category.index;
      const pos = codes[id] === undefined ? 0 : index[codes[id]];
      if (pos === undefined) return null;
      flat = flat * ds.size[i] + pos;
    }
    const v = ds.value[String(flat)];
    return v === undefined ? null : v;
  };
}

const sum = (xs) => (xs.some((x) => x === null) ? null : xs.reduce((a, b) => a + b, 0));

async function main() {
  const q = `sinceTimePeriod=${YEARS[0]}&untilTimePeriod=${YEARS[YEARS.length - 1]}&lang=en`;
  const killed = reader(await getJson(`${API}/tran_sf_roadve?${q}&unit=NR`));
  const pkm = reader(await getJson(`${API}/road_pa_mov?${q}&unit=MIO_PKM`));
  const vkm = reader(await getJson(`${API}/road_tf_veh?${q}&unit=MIO_VKM&mot_nrg=TOTAL&regisveh=TERNAT_REG`));
  const pop = reader(await getJson(`${API}/demo_gind?${q}&indic_de=JAN`));

  const countries = {};
  for (const geo of EU_COUNTRIES) {
    const per = YEARS.map((time) => {
      const k = (vehicle) => killed({ vehicle, geo, time }) ?? 0;
      const moto = Math.max(k('MOTO_2WH'), k('MOTO_LE125') + k('MOTO_GT125') + k('MOTO_NSP')) + k('MOP');
      return {
        total: killed({ vehicle: 'TOTAL', geo, time }),
        car: killed({ vehicle: 'CAR', geo, time }),
        moto,
        carPkm: pkm({ vehicle: 'CAR', geo, time }),
        motoVkm: vkm({ vehicle: 'MOTO_MOP', geo, time }),
        population: pop({ geo, time }),
      };
    });
    countries[geo] = {
      years: YEARS,
      killedTotal: sum(per.map((p) => p.total)),
      killedCar: sum(per.map((p) => p.car)),
      killedMoto: sum(per.map((p) => p.moto)),
      carPassengerKmMillion: sum(per.map((p) => p.carPkm)),
      motoVehicleKmMillion: sum(per.map((p) => p.motoVkm)),
      populationYears: sum(per.map((p) => p.population)),
    };
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'road.json'), JSON.stringify({ source: ['tran_sf_roadve', 'road_pa_mov', 'road_tf_veh', 'demo_gind'], countries }, null, 1));
  for (const [geo, c] of Object.entries(countries)) console.log(geo, JSON.stringify(c));
}

main();
