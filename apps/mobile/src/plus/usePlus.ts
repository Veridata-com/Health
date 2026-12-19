/**
 * Whether the user is a Plus member. Every screen asks this hook, never the
 * source, so the source can change without touching them.
 */
import { useEffect, useState } from 'react';
import { readEntitlement, subscribeEntitlement } from './entitlementSource';

export interface PlusState {
  isPlus: boolean;
  /** True until the first answer; treat the user as free meanwhile. */
  loading: boolean;
}

let known: boolean | null = null;

export function usePlus(): PlusState {
  const [isPlus, setIsPlus] = useState<boolean | null>(known);
  useEffect(() => {
    let live = true;
    const unsubscribe = subscribeEntitlement((next) => {
      known = next;
      setIsPlus(next);
    });
    readEntitlement().then((next) => {
      known = next;
      if (live) setIsPlus(next);
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, []);
  return { isPlus: isPlus === true, loading: isPlus === null };
}
