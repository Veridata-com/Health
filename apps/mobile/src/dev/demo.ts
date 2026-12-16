/**
 * A demo profile for trying the app in the local browser: open the dev web
 * build with ?demo=5 to start as someone who finished the quiz and checked
 * in on the last 5 days (?demo=0 for a brand-new result). Add &plus=1 to
 * look as a Plus member, and &unlock=1 to see the moment the latest day of
 * the path opened. The demo is called Mila; &noname=1 leaves the username
 * unset. Only the dev build reads it; nothing is stored.
 */
import { initialValue, visibleQuestions } from '../quiz/definition';
import type { Answers } from '../quiz/definition';
import type { CheckIn } from '../tracking/habits';
import { CONSENT_VERSION } from '../storage/schema';
import type { ConsentRecord, SettingKey } from '../storage/types';

const PICKS: Record<string, string | number> = { sex: 'female', country: 'NL', smoking: 'never', age: 34, height: 170, weight: 72 };

export interface Demo {
  answers: Answers;
  consents: ConsentRecord[];
  settings: Partial<Record<SettingKey, string>>;
  checkIns: CheckIn[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The demo for a page address, or null when it asks for none. */
export function demoFrom(search: string, now = new Date()): Demo | null {
  const m = /[?&]demo=(\d+)/.exec(search);
  if (!m) return null;
  const days = Math.min(60, Number(m[1]));
  const answers: Answers = {};
  // Answer question by question, so follow-up questions appear as they would in the quiz.
  for (let guard = 0; guard < 200; guard++) {
    const next = visibleQuestions(answers).find((q) => answers[q.id] === undefined);
    if (!next) break;
    const pick = PICKS[next.id];
    answers[next.id] = pick ?? (next.kind === 'number' ? initialValue(next, answers) : (next.options[0]?.value ?? ''));
  }
  const at = new Date(now.getTime() - (days + 1) * 864e5).toISOString();
  const consents: ConsentRecord[] = [
    { kind: 'age18', version: CONSENT_VERSION, granted: true, at },
    { kind: 'healthProcessing', version: CONSENT_VERSION, granted: true, at },
  ];
  const checkIns: CheckIn[] = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(now.getTime() - i * 864e5);
    const day = key(d);
    const stamp = new Date(d.setHours(21, 0, 0, 0)).toISOString();
    checkIns.push({ day, habit: 'sleep', value: 7.5, at: stamp });
    checkIns.push({ day, habit: 'activity', value: 40, at: stamp });
    checkIns.push({ day, habit: 'fruitVeg', value: 5, at: stamp });
    checkIns.push({ day, habit: 'alcohol', value: 0, at: stamp });
  }
  const start = key(new Date(now.getTime() - days * 864e5));
  const settings: Partial<Record<SettingKey, string>> = { trackingStart: start, loopIntro: '1' };
  if (!/[?&]noname=1/.test(search)) settings.username = 'Mila';
  if (/[?&]plus=1/.test(search)) (settings as Record<string, string>).plusDev = '1';
  // Shown up to the day before, so the day the demo reached is celebrated as it opens.
  if (/[?&]unlock=1/.test(search)) settings.celebrated = JSON.stringify({ level: 1, streak: 0, badges: {}, journey: days });
  return { answers, consents, settings, checkIns };
}
