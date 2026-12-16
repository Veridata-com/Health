/**
 * The steps between the last quiz question and the result: the support page
 * when it applies, then the username for whoever has none yet, then the
 * computing screen.
 */
export type AfterQuiz = '/support' | '/username' | '/computing';

export function nextAfter(step: 'quiz' | 'support', o: { needsSupport: boolean; hasName: boolean }): AfterQuiz {
  if (step === 'quiz' && o.needsSupport) return '/support';
  return o.hasName ? '/computing' : '/username';
}
