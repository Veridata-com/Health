/**
 * The diet questions' pure parts: the diet types, the food groups asked of
 * each, and the tick-all answer format. No imports, so the tests and the
 * rank engine can use it.
 */
type Answer = number | string | 'unsure';

/** The answer for "none of these" on a tick-all question. */
export const NONE = 'none';

/** The food groups the variety check asks about. */
export type FoodGroup = 'wholeGrains' | 'nuts' | 'legumes' | 'fish' | 'dairy' | 'b12';
export type DietType = 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan';
export const DIET_TYPES: DietType[] = ['omnivore', 'pescatarian', 'vegetarian', 'vegan'];

/**
 * The groups asked about for a diet. Fish is left out for vegetarians and
 * vegans; dairy for vegans; B12 is asked of vegetarians and vegans, who get
 * little or none of it from food (Pawlak 2013).
 */
export function dietGroupsFor(type: Answer | undefined): FoodGroup[] {
  switch (type) {
    case 'vegan':
      return ['wholeGrains', 'nuts', 'legumes', 'b12'];
    case 'vegetarian':
      return ['wholeGrains', 'nuts', 'legumes', 'dairy', 'b12'];
    default:
      return ['wholeGrains', 'nuts', 'legumes', 'fish', 'dairy'];
  }
}

/** The values ticked on a tick-all answer; empty for none or no answer. */
export function multiValues(answer: Answer | undefined): string[] {
  if (typeof answer !== 'string' || answer === 'unsure' || answer === NONE || answer === '') return [];
  return answer.split(',');
}

/** Ticks one value on or off, keeping option order. None clears the rest, and the rest clear none. */
export function toggleMulti(answer: Answer | undefined, value: string, order: string[]): string {
  if (value === NONE) return NONE;
  const now = new Set(multiValues(answer));
  if (now.has(value)) now.delete(value);
  else now.add(value);
  const out = order.filter((v) => now.has(v));
  return out.length ? out.join(',') : '';
}
