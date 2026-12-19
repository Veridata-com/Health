/**
 * Drops for the screens: the balance, the Peek offer and the two ways to
 * spend them, plus the Plus streak repair. Pass the retention state where
 * the screen already has it, so it is not worked out twice.
 */
import { now } from '@/dev/clock';
import { useCallback, useMemo } from 'react';
import {
  canBuyFreeze,
  canRepair,
  dropsBalance,
  dropsEarned,
  FREEZE_COST,
  isPeeked,
  peekOffer,
  peekSpend,
  repairAvailable,
} from '@/retention/drops';
import type { PeekOffer } from '@/retention/drops';
import type { RetentionState } from '@/retention/engine';
import { useTracking } from '@/tracking/TrackingProvider';
import { usePlus } from './usePlus';

export interface Drops {
  balance: number;
  offer: PeekOffer;
  canFreeze: boolean;
  /** Spends the Peek on a number; false when it is not on offer. */
  peek: (key: string) => boolean;
  peeked: (key: string) => boolean;
  buyFreeze: () => boolean;
  /** Plus: a repair is left this month. */
  repairLeft: boolean;
  canRepair: boolean;
  repair: () => boolean;
}

export function useDrops(state: RetentionState | null): Drops {
  const { spends, addSpend, today, repairs, addRepair, ticks } = useTracking();
  const { isPlus } = usePlus();
  const balance = useMemo(() => (state ? dropsBalance(dropsEarned(state, ticks.length), spends) : 0), [state, spends, ticks.length]);
  const offer = peekOffer({ isPlus, balance, spends, today });
  const canFreeze = !!state && canBuyFreeze(balance, state.freezes, state.maxFreezes);
  const repairable = !!state && canRepair(state, repairs, today, isPlus);

  const peek = useCallback(
    (key: string) => {
      if (offer !== 'available') return false;
      addSpend(peekSpend(key, today, now()));
      return true;
    },
    [offer, addSpend, today],
  );
  const peeked = useCallback((key: string) => isPeeked(spends, key, now()), [spends]);
  const buyFreeze = useCallback(() => {
    if (!canFreeze) return false;
    addSpend({ kind: 'freeze', day: today, cost: FREEZE_COST });
    return true;
  }, [canFreeze, addSpend, today]);
  const repair = useCallback(() => {
    if (!repairable || !state?.broken) return false;
    addRepair({ day: state.broken.day, at: today });
    return true;
  }, [repairable, state, addRepair, today]);

  return { balance, offer, canFreeze, peek, peeked, buyFreeze, repairLeft: repairAvailable(repairs, today, isPlus), canRepair: repairable, repair };
}
