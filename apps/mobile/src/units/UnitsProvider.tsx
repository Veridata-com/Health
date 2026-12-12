/** Holds the chosen units and saves the choice in settings. */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { store } from '@/storage/db';
import type { Units } from './index';

const Ctx = createContext<{ units: Units; chooseUnits: (u: Units) => void } | null>(null);

export function UnitsProvider({ children }: { children: ReactNode }) {
  const [units, setUnits] = useState<Units>('metric');
  useEffect(() => {
    store.getSetting('units').then((saved) => {
      if (saved === 'metric' || saved === 'imperial') setUnits(saved);
    });
  }, []);
  const chooseUnits = useCallback((u: Units) => {
    setUnits(u);
    store.setSetting('units', u);
  }, []);
  return <Ctx.Provider value={{ units, chooseUnits }}>{children}</Ctx.Provider>;
}

export function useUnits() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUnits needs a UnitsProvider');
  return v;
}
