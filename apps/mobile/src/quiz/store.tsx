/**
 * Quiz answers for the whole app: loaded from the encrypted store at start,
 * saved after every change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { store } from '@/storage/db';
import type { Answer, Answers } from './definition';

interface QuizState {
  answers: Answers;
  loaded: boolean;
  setAnswer: (id: string, value: Answer) => void;
  reset: () => void;
  /** Forgets answers in memory only, after the store was wiped. */
  forget: () => void;
  /** Reads the answers again from the store, after a restore. */
  reload: () => Promise<void>;
}

const Ctx = createContext<QuizState | null>(null);

export function QuizProvider({ children }: { children: ReactNode }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    store
      .loadAnswers()
      .then((a) => a && setAnswers(a))
      .finally(() => setLoaded(true));
  }, []);

  const setAnswer = useCallback((id: string, value: Answer) => {
    setAnswers((prev) => {
      const next = { ...prev, [id]: value };
      store.saveAnswers(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setAnswers({});
    store.saveAnswers({});
  }, []);

  const forget = useCallback(() => setAnswers({}), []);

  const reload = useCallback(async () => {
    setAnswers((await store.loadAnswers()) ?? {});
  }, []);

  const value = useMemo(() => ({ answers, loaded, setAnswer, reset, forget, reload }), [answers, loaded, setAnswer, reset, forget, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useQuiz(): QuizState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useQuiz needs a QuizProvider');
  return v;
}
