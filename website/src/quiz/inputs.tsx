/**
 * Answer inputs: a big number with a slider and steppers, day chips, choice
 * cards, two big tiles and a searchable country list.
 */
import { useMemo, useState } from 'react';
import type { ChoiceQuestion, NumberQuestion } from '@/quiz/definition';
import { COUNTRIES, flagOf } from '../shared/countries';
import { countryName, t } from './content';
import { LOCALE, num, S } from '../shared/i18n';

export type Units = 'metric' | 'imperial';

const CM_PER_IN = 2.54;
const LB_PER_KG = 2.20462;
const KM_PER_MI = 1.60934;

/** The number as shown, in the chosen units. */
export function display(q: NumberQuestion, value: number, units: Units): { big: string; unit: string } {
  if (units === 'imperial') {
    if (q.id === 'height') {
      const inches = Math.round(value / CM_PER_IN);
      return { big: `${Math.floor(inches / 12)}′${inches % 12}″`, unit: S.quiz.feetInches };
    }
    if (q.id === 'weight') return { big: String(Math.round(value * LB_PER_KG)), unit: S.quiz.pounds };
    if (q.id === 'carKm' || q.id === 'motoKm') return { big: String(Math.round(value / KM_PER_MI)), unit: S.quiz.milesWeek };
  }
  const big = q.step < 1 && !Number.isInteger(value) ? num(value, 1) : String(value);
  return { big, unit: t(q.unit) };
}

export const hasUnits = (id: string) => ['height', 'weight', 'carKm', 'motoKm'].includes(id);

export function NumberInput({ q, value, onChange, units, setUnits }: { q: NumberQuestion; value: number; onChange: (v: number) => void; units: Units; setUnits: (u: Units) => void }) {
  const clamp = (v: number) => Math.min(q.max, Math.max(q.min, Math.round(v / q.step) * q.step));
  const shown = display(q, value, units);
  const pct = ((value - q.min) / (q.max - q.min)) * 100;
  const bigStep = q.max - q.min > 200 ? q.step * 5 : q.step;
  return (
    <div className="num">
      <div className="num-row">
        <button className="num-step" onClick={() => onChange(clamp(value - bigStep))} aria-label={S.quiz.less} disabled={value <= q.min}>
          −
        </button>
        <output className="num-big tnum" aria-live="polite">
          {shown.big}
          <span>{shown.unit}</span>
        </output>
        <button className="num-step" onClick={() => onChange(clamp(value + bigStep))} aria-label={S.quiz.more} disabled={value >= q.max}>
          +
        </button>
      </div>
      <input
        className="slider"
        type="range"
        min={q.min}
        max={q.max}
        step={q.step}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        style={{ ['--p' as string]: `${pct}%` }}
        aria-label={t(q.title)}
        aria-valuetext={`${shown.big} ${shown.unit}`}
      />
      <div className="slider-ends tnum" aria-hidden>
        <span>{display(q, q.min, units).big}</span>
        <span>{display(q, q.max, units).big}</span>
      </div>
      {hasUnits(q.id) ? (
        <div className="units" role="group" aria-label={S.quiz.units}>
          <button className={units === 'metric' ? 'on' : ''} onClick={() => setUnits('metric')}>
            {q.id === 'height' ? 'cm' : q.id === 'weight' ? 'kg' : 'km'}
          </button>
          <button className={units === 'imperial' ? 'on' : ''} onClick={() => setUnits('imperial')}>
            {q.id === 'height' ? 'ft/in' : q.id === 'weight' ? 'lb' : S.quiz.miles}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function DaysInput({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  return (
    <div className="days" role="radiogroup">
      {Array.from({ length: 8 }, (_, d) => (
        <button key={d} role="radio" aria-checked={value === d} className={`day ${value === d ? 'on' : ''}`} onClick={() => onChange(d)}>
          <strong>{d}</strong>
          <span>{d === 0 ? S.quiz.dayNone : d === 1 ? S.quiz.dayOne : S.quiz.dayMany}</span>
        </button>
      ))}
    </div>
  );
}

export function ChoiceInput({ q, value, onChange }: { q: ChoiceQuestion; value: string | null; onChange: (v: string) => void }) {
  const grid = q.input === 'grid';
  return (
    <div className={grid ? 'tiles' : 'cards'} role="radiogroup">
      {q.options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} className={`choice ${value === o.value ? 'on' : ''}`} onClick={() => onChange(o.value)}>
          <span className="choice-radio" aria-hidden />
          <span>{t(o.label)}</span>
        </button>
      ))}
    </div>
  );
}

export function CountryInput({ value, onChange }: { value: string | null; onChange: (v: string) => void }) {
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const all = [...COUNTRIES].sort((a, b) => (a === 'XX' ? 1 : b === 'XX' ? -1 : countryName(a).localeCompare(countryName(b), LOCALE)));
    const plain = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const q = plain(query.trim());
    return q ? all.filter((c) => plain(countryName(c)).includes(q) || c === 'XX') : all;
  }, [query]);
  return (
    <div className="country">
      <input className="field" placeholder={S.quiz.search} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={S.quiz.search} />
      <div className="country-list" role="radiogroup">
        {list.map((c) => (
          <button key={c} role="radio" aria-checked={value === c} className={`country-item ${value === c ? 'on' : ''}`} onClick={() => onChange(c)}>
            <span className="flag" aria-hidden>
              {flagOf(c)}
            </span>
            {countryName(c)}
          </button>
        ))}
      </div>
    </div>
  );
}
