/**
 * Holds the chosen language. Changing it re-renders the whole app, since
 * every screen reads text through t().
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { store } from '@/storage/db';
import { deviceLanguage, setLanguage } from './index';
import type { Language } from './index';

const Ctx = createContext<{ language: Language; choose: (l: Language) => void } | null>(null);

export function LanguageProvider({ children }: { children: (language: Language) => ReactNode }) {
  const [language, setState] = useState<Language>(deviceLanguage());
  useEffect(() => {
    store.getSetting('language').then((saved) => {
      if (saved === 'en' || saved === 'nl') {
        setLanguage(saved);
        setState(saved);
      }
    });
  }, []);
  const choose = useCallback((l: Language) => {
    setLanguage(l);
    setState(l);
    store.setSetting('language', l);
  }, []);
  return <Ctx.Provider value={{ language, choose }}>{children(language)}</Ctx.Provider>;
}

export function useLanguage() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLanguage needs a LanguageProvider');
  return v;
}
