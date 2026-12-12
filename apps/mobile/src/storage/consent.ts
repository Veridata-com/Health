import { store } from './db';
import { CONSENT_VERSION } from './schema';

/** True when both the age check and health-processing consent stand for the current wording. */
export async function hasValidConsent(): Promise<boolean> {
  const [age, health] = await Promise.all([store.latestConsent('age18'), store.latestConsent('healthProcessing')]);
  return !!age?.granted && !!health?.granted && health.version === CONSENT_VERSION && age.version === CONSENT_VERSION;
}

/** Stores both answers with the time they were given. */
export async function giveConsent(at: Date): Promise<void> {
  const iso = at.toISOString();
  await store.recordConsent({ kind: 'age18', version: CONSENT_VERSION, granted: true, at: iso });
  await store.recordConsent({ kind: 'healthProcessing', version: CONSENT_VERSION, granted: true, at: iso });
}
