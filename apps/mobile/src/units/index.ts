/**
 * Metric or imperial display. Answers are always stored in cm and kg, the
 * units the source studies use; only what the user sees and enters changes.
 */
export type Units = 'metric' | 'imperial';

export const CM_PER_INCH = 2.54;
export const KG_PER_POUND = 0.45359237;

export function cmToInches(cm: number): number {
  return Math.round(cm / CM_PER_INCH);
}
export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}
export function kgToPounds(kg: number): number {
  return Math.round(kg / KG_PER_POUND);
}
export function poundsToKg(lb: number): number {
  return lb * KG_PER_POUND;
}

/** Height in feet and inches, such as 5 ft 8 in. */
export function feetInches(inches: number): { feet: number; inches: number } {
  return { feet: Math.floor(inches / 12), inches: inches % 12 };
}

export const KM_PER_MILE = 1.609344;
export function kmToMiles(km: number): number {
  return Math.round(km / KM_PER_MILE);
}
export function milesToKm(miles: number): number {
  return miles * KM_PER_MILE;
}
