/**
 * The things you hand Nunio in a care task, drawn as small SVGs on a 64 by
 * 64 grid in the brand's flat style: one dark outline, a fill and a shine.
 */
const INK = '#16182e';
const W = '#ffffff';

const wrap = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;

export const CARE_ITEMS = {
  apple: wrap(
    `<path d="M32 18c-6-5-20-4-21 11-1 14 9 25 16 25 2 0 3-1 5-1s3 1 5 1c7 0 17-11 16-25-1-15-15-16-21-11z" fill="#e8504a"/>` +
      `<path d="M32 18c0-5 2-9 6-11" fill="none"/><path d="M34 13c4-6 12-6 14-3-3 5-9 6-14 3z" fill="#3fae5a"/>` +
      `<path d="M19 28c0-5 3-8 7-8" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  carrot: wrap(
    `<path d="M14 52 44 22c4-4 10 2 6 6L20 58c-3 3-9-3-6-6z" fill="#f08a2c"/>` +
      `<path d="M46 20c0-6 3-11 8-12-1 6-3 10-8 12zm0 0c5-1 10 0 12 4-5 1-9 0-12-4z" fill="#3fae5a"/>` +
      `<path d="M27 37l5 5M34 30l4 4" fill="none"/>`,
  ),
  broccoli: wrap(
    `<path d="M28 38h8l3 18H25z" fill="#9bd16a"/>` +
      `<circle cx="22" cy="28" r="10" fill="#3fae5a"/><circle cx="42" cy="28" r="10" fill="#3fae5a"/><circle cx="32" cy="20" r="11" fill="#3fae5a"/>` +
      `<path d="M27 17c1-3 4-5 7-5" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  glass: wrap(
    `<path d="M16 10h32l-4 44H20z" fill="#e6f4ff"/><path d="M18 26h28l-2.6 28H20.6z" fill="#4aa8f0"/>` +
      `<path d="M24 32l1 14" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  bulb: wrap(
    `<path d="M32 8c-11 0-18 8-18 17 0 7 4 11 7 14 2 2 3 4 3 7h16c0-3 1-5 3-7 3-3 7-7 7-14 0-9-7-17-18-17z" fill="#f5b230"/>` +
      `<path d="M24 46h16v8H24z" fill="#c9cdd8"/><path d="M27 58h10" fill="none"/>` +
      `<path d="M22 24c0-5 4-8 8-9" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  puff: wrap(
    `<path d="M14 44c-6 0-8-9-2-12 0-8 9-11 14-6 3-7 15-7 17 1 8-2 13 7 8 13 1 5-4 8-8 6-3 4-10 4-13 0-4 3-12 3-16-2z" fill="#c9cdd8"/>` +
      `<path d="M22 32c1-3 4-4 7-3" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  step: wrap(
    `<ellipse cx="30" cy="38" rx="11" ry="15" fill="#f5b230"/>` +
      `<circle cx="22" cy="16" r="4" fill="#f5b230"/><circle cx="31" cy="13" r="4" fill="#f5b230"/><circle cx="40" cy="16" r="4" fill="#f5b230"/><circle cx="46" cy="23" r="3.5" fill="#f5b230"/>`,
  ),
  leaf: wrap(
    `<path d="M12 52C12 26 28 12 54 10c0 26-14 42-42 42z" fill="#3fae5a"/><path d="M14 50 40 24" fill="none"/>` +
      `<path d="M30 20c4-3 9-4 13-4" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  flower: wrap(
    `<path d="M32 40v18" fill="none"/><path d="M32 52c-6 0-10-3-11-8 6 0 10 3 11 8z" fill="#3fae5a"/>` +
      `<circle cx="32" cy="14" r="8" fill="#ff8fb8"/><circle cx="44" cy="24" r="8" fill="#ff8fb8"/><circle cx="20" cy="24" r="8" fill="#ff8fb8"/>` +
      `<circle cx="25" cy="37" r="8" fill="#ff8fb8"/><circle cx="39" cy="37" r="8" fill="#ff8fb8"/><circle cx="32" cy="27" r="7" fill="#f5b230"/>`,
  ),
  bean: wrap(
    `<path d="M20 14c10-6 26 0 28 12 1 6-4 8-9 9-6 1-8 5-10 11-3 8-16 8-18-4-2-11 1-23 9-28z" fill="#b8603a"/>` +
      `<path d="M32 30c3-2 6-2 8 0" fill="none"/>` +
      `<path d="M18 26c1-4 4-7 8-8" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  nut: wrap(
    `<path d="M32 8c-12 0-20 12-20 26 0 12 9 22 20 22s20-10 20-22C52 20 44 8 32 8z" fill="#d9a25f"/>` +
      `<path d="M32 12v40M22 22c4 4 4 20 0 26M42 22c-4 4-4 20 0 26" fill="none"/>` +
      `<path d="M18 30c0-6 2-10 6-13" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  grain: wrap(
    `<path d="M32 58V14" fill="none"/>` +
      `<path d="M32 16c-6-2-8-8-6-12 5 1 7 6 6 12zm0 0c6-2 8-8 6-12-5 1-7 6-6 12z" fill="#f5b230"/>` +
      `<path d="M32 28c-7-1-10-7-9-11 6 0 9 5 9 11zm0 0c7-1 10-7 9-11-6 0-9 5-9 11z" fill="#f5b230"/>` +
      `<path d="M32 40c-7-1-10-7-9-11 6 0 9 5 9 11zm0 0c7-1 10-7 9-11-6 0-9 5-9 11z" fill="#f5b230"/>`,
  ),
  fish: wrap(
    `<path d="M8 32c8-12 24-16 36-8l10-8v32l-10-8C32 48 16 44 8 32z" fill="#4aa8f0"/>` +
      `<circle cx="20" cy="30" r="2.5" fill="${INK}"/>` +
      `<path d="M26 22c4-2 8-2 12 0" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
  milk: wrap(
    `<path d="M22 6h20v8l6 10v34H16V24l6-10z" fill="#ffffff"/><path d="M16 32h32v18H16z" fill="#4aa8f0"/>` +
      `<path d="M22 14h20" fill="none"/>`,
  ),
  pill: wrap(
    `<path d="M14 40 36 18c6-6 16 4 10 10L24 50c-6 6-16-4-10-10z" fill="#ff8fb8"/>` +
      `<path d="M25 29l10 10" fill="none"/><path d="M25 29 14 40c-6 6 4 16 10 10l11-11z" fill="#ffffff"/>` +
      `<path d="M37 22c2-1 5-1 6 1" fill="none" stroke="${W}" stroke-width="3"/>`,
  ),
} as const;

export type CareItem = keyof typeof CARE_ITEMS;
