/** A full set of random quiz answers, for testing the app without the quiz. */
import { COUNTRIES } from '../data/registry';
import { initialValue, visibleQuestions } from '../quiz/definition';
import type { Answers, Question } from '../quiz/definition';

/** A normal draw, for spreading numbers around the usual answer. */
function normal(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());
}

/**
 * A plausible answer, not an extreme one: numbers spread around the quiz's
 * usual value, and choices lean on the first option (the most common one,
 * such as "never smoked" or "no motorbike"), so test profiles look like
 * real people.
 */
function pick(q: Question, a: Answers, rand: () => number): string | number {
  if (q.kind === 'choice') {
    if (q.id === 'country') return COUNTRIES[Math.floor(rand() * COUNTRIES.length)] as string;
    if (q.id === 'sex') return rand() < 0.5 ? 'female' : 'male';
    const i = rand() < 0.6 ? 0 : Math.floor(rand() * q.options.length);
    return q.options[i]?.value ?? '';
  }
  if (q.id === 'age') return 22 + Math.floor(rand() * 49);
  const usual = initialValue(q, a);
  const raw = usual > 0 ? usual * Math.exp(0.3 * normal(rand)) : Math.abs(normal(rand)) * (q.max - q.min) * 0.05;
  const snapped = Math.round(raw / q.step) * q.step;
  return Math.min(q.max, Math.max(q.min, snapped));
}

export function randomAnswers(rand: () => number = Math.random): Answers {
  const answers: Answers = {};
  // Question by question, so follow-ups appear as they would in the quiz.
  for (let guard = 0; guard < 200; guard++) {
    const next = visibleQuestions(answers).find((q) => answers[q.id] === undefined);
    if (!next) break;
    answers[next.id] = pick(next, answers, rand);
  }
  return answers;
}
