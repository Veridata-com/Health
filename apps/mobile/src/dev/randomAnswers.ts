/** A full set of random quiz answers, for testing the app without the quiz. */
import { COUNTRIES } from '../data/registry';
import { visibleQuestions } from '../quiz/definition';
import type { Answers, Question } from '../quiz/definition';

function pick(q: Question, rand: () => number): string | number {
  if (q.kind === 'choice') {
    if (q.id === 'country') return COUNTRIES[Math.floor(rand() * COUNTRIES.length)] as string;
    return q.options[Math.floor(rand() * q.options.length)]?.value ?? '';
  }
  const min = q.id === 'age' ? 22 : q.min;
  const max = q.id === 'age' ? 70 : q.id === 'weight' ? 110 : q.max;
  const steps = Math.floor((max - min) / q.step);
  return min + Math.floor(rand() * (steps + 1)) * q.step;
}

export function randomAnswers(rand: () => number = Math.random): Answers {
  const answers: Answers = {};
  // Question by question, so follow-ups appear as they would in the quiz.
  for (let guard = 0; guard < 200; guard++) {
    const next = visibleQuestions(answers).find((q) => answers[q.id] === undefined);
    if (!next) break;
    answers[next.id] = pick(next, rand);
  }
  return answers;
}
