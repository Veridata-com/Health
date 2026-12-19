/**
 * Where the Plus entitlement comes from. With a store (a RevenueCat key in
 * the build) it is the store's `plus` entitlement, cached in the
 * `plusCache` setting so an offline start still knows. Without one (dev
 * builds, the web) it is the `plusDev` dev switch. Nothing that calls
 * usePlus knows which.
 */
import { store } from '@/storage/db';
import { hasStore, onStoreChange, storeEntitlement } from './purchases';

type Listener = (isPlus: boolean) => void;
const listeners = new Set<Listener>();
let storeUnsubscribe: (() => void) | null = null;

function announce(isPlus: boolean): void {
  listeners.forEach((l) => l(isPlus));
}

async function remember(isPlus: boolean): Promise<void> {
  await store.setSetting('plusCache', isPlus ? '1' : '0');
}

/** Whether the user has Plus now. */
export async function readEntitlement(): Promise<boolean> {
  if (!hasStore()) return (await store.getSetting('plusDev')) === '1';
  const cached = (await store.getSetting('plusCache')) === '1';
  // Answer from the cache at once; the store's answer follows when it comes.
  storeEntitlement().then((live) => {
    if (live === null || live === cached) return;
    remember(live);
    announce(live);
  });
  return cached;
}

/** Calls back whenever the entitlement changes; returns the unsubscribe. */
export function subscribeEntitlement(listener: Listener): () => void {
  listeners.add(listener);
  if (hasStore() && !storeUnsubscribe) {
    storeUnsubscribe = onStoreChange((isPlus) => {
      remember(isPlus);
      announce(isPlus);
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** After a purchase or restore: record the store's answer and tell every screen. */
export async function setStoreEntitlement(isPlus: boolean): Promise<void> {
  await remember(isPlus);
  announce(isPlus);
}

/** Whether purchases go through a store in this build. */
export function storeReady(): boolean {
  return hasStore();
}

/** Dev builds without a store only: turn Plus on or off to see both versions of the app. */
export async function setDevEntitlement(isPlus: boolean): Promise<void> {
  if (hasStore()) return;
  await store.setSetting('plusDev', isPlus ? '1' : '0');
  announce(isPlus);
}
