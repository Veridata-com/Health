/**
 * Where the Plus entitlement comes from. For now it is a dev switch, the
 * `plusDev` setting. Purchases (RevenueCat) replace this one module: keep
 * the same three functions and nothing that calls usePlus changes.
 */
import { store } from '@/storage/db';

type Listener = (isPlus: boolean) => void;
const listeners = new Set<Listener>();

/** Whether the user has Plus now. */
export async function readEntitlement(): Promise<boolean> {
  return (await store.getSetting('plusDev')) === '1';
}

/** Calls back whenever the entitlement changes; returns the unsubscribe. */
export function subscribeEntitlement(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Dev builds only: turn Plus on or off to see both versions of the app. */
export async function setDevEntitlement(isPlus: boolean): Promise<void> {
  await store.setSetting('plusDev', isPlus ? '1' : '0');
  listeners.forEach((l) => l(isPlus));
}
