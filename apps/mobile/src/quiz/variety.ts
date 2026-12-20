/**
 * The diet variety check: does your diet probably cover the food groups the
 * 2015 Dutch dietary guidelines ask for (Kromhout 2016, the
 * diet-guide-nl-2015 row)? It is a check, not a number: it feeds no years,
 * because the food group studies in the evidence table overlap too much to
 * add up yet.
 *
 * What counts, per group, as the quiz asks it:
 * - fruit and veg: at least one portion a day (the fruitVeg question; how
 *   much is the estimate's job, this only asks if it is in your diet)
 * - whole grains on most days, nuts or seeds on most days, beans or lentils
 *   at least once a week
 * - fish at least once a week, and dairy on most days, for diets with them
 * - B12: vegans need a supplement or fortified foods; vegetarians get it from
 *   dairy and eggs or the same (Pawlak 2013)
 *
 * Pure, so the tests can import it.
 */
import type { Answers } from './definition';
import type { DietType, FoodGroup } from './diet';
import { DIET_TYPES, dietGroupsFor, multiValues } from './diet';

/** A group missing from the diet: a food group, or fruit and veg. */
export type DietGap = FoodGroup | 'fruitVeg';

export type VarietyVerdict = 'varied' | 'mostly' | 'narrow';

export interface Variety {
  diet: DietType;
  verdict: VarietyVerdict;
  /** What is missing, the most important first. */
  gaps: DietGap[];
  /** How many groups are covered, of how many checked. */
  covered: number;
  checked: number;
}

/** Most important first: B12 has no stand-in on a vegan diet, then the plant groups, then fish and dairy. */
const ORDER: DietGap[] = ['b12', 'fruitVeg', 'legumes', 'nuts', 'wholeGrains', 'fish', 'dairy'];

/** The groups checked for a diet; for vegetarians, B12 stands for "dairy or B12". */
function checkedFor(diet: DietType): DietGap[] {
  const groups = dietGroupsFor(diet).filter((g) => !(diet === 'vegetarian' && g === 'dairy'));
  return ['fruitVeg', ...groups];
}

/**
 * The check for these answers, or null until the diet questions are answered.
 * Groups proven since, such as a finished variety task, count as covered.
 */
export function dietVariety(a: Answers, alsoCovered: DietGap[] = []): Variety | null {
  const diet = DIET_TYPES.find((d) => d === a.dietType);
  if (!diet || a.dietFoods === undefined || a.dietFoods === 'unsure') return null;
  const ticked = new Set<string>([...multiValues(a.dietFoods), ...alsoCovered]);
  const has = (g: DietGap): boolean | null => {
    if (g === 'fruitVeg') {
      if (ticked.has('fruitVeg')) return true;
      // Skipped: leave it out of the check rather than guess.
      return a.fruitVeg === '0' ? false : a.fruitVeg === '1-4' || a.fruitVeg === '>=5' ? true : null;
    }
    if (g === 'b12' && diet === 'vegetarian') return ticked.has('b12') || ticked.has('dairy');
    return ticked.has(g);
  };
  const results = checkedFor(diet)
    .map((g) => [g, has(g)] as const)
    .filter((x): x is readonly [DietGap, boolean] => x[1] !== null);
  const gaps = results.filter(([, ok]) => !ok).map(([g]) => g).sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
  const verdict: VarietyVerdict = gaps.length === 0 ? 'varied' : gaps.length === 1 ? 'mostly' : 'narrow';
  return { diet, verdict, gaps, covered: results.length - gaps.length, checked: results.length };
}

/** The gaps a variety task can help with; fruit and veg has its own ladder. */
export function taskGaps(v: Variety | null): FoodGroup[] {
  return (v?.gaps ?? []).filter((g): g is FoodGroup => g !== 'fruitVeg');
}
