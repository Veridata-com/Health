/**
 * The quiz page: Nunio's welcome, the questions, the computing screen and
 * the result. Answers stay in this browser; the server sees them only to
 * work out the number and keeps none of them.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { initialValue } from '@/quiz/definition';
import type { NumberQuestion } from '@/quiz/definition';
import { track } from '../shared/api';
import { Nunio, Wordmark } from '../shared/Nunio';
import { LanguageLink } from '../shared/Chrome';
import { href, S } from '../shared/i18n';
import { appCountryFor } from '../shared/countries';
import { Computing } from './Computing';
import { CHAPTER_COLOR, CHAPTER_TINT, minutesLeft, NUNIO_LINES, t, webVisible } from './content';
import type { Answers } from './content';
import { ChoiceInput, CountryInput, DaysInput, NumberInput } from './inputs';
import type { Units } from './inputs';
import { Results } from './Results';
import { load, save, clearAll } from './storage';
import type { FreeResult } from './types';

type Phase = 'intro' | 'question' | 'computing' | 'result';

export function Quiz() {
  const stored = useMemo(load, []);
  const [answers, setAnswers] = useState<Answers>(stored.answers);
  const [index, setIndex] = useState(stored.index);
  const [phase, setPhase] = useState<Phase>(stored.result ? 'result' : stored.index > 0 ? 'question' : 'intro');
  const [result, setResult] = useState<FreeResult | null>(stored.result);
  const [units, setUnits] = useState<Units>(stored.units);
  const startedAt = useRef<number>(stored.startedAt ?? 0);
  const [geo, setGeo] = useState<string | null>(null);

  const questions = webVisible(answers);
  const q = questions[Math.min(index, questions.length - 1)]!;
  const value = answers[q.id];

  useEffect(() => {
    track('page_view', { page: stored.result ? 'results' : 'quiz' });
    fetch('/api/geo')
      .then((r) => (r.ok ? r.json() : null))
      .then((g: { country?: string } | null) => setGeo(g?.country ?? null))
      .catch(() => undefined);
  }, [stored.result]);

  useEffect(() => {
    save({ answers, index, result, units, startedAt: startedAt.current || null });
  }, [answers, index, result, units]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, phase]);

  // Number questions start at their default the first time they show.
  useEffect(() => {
    if (phase !== 'question' || q.kind !== 'number' || typeof answers[q.id] === 'number' || answers[q.id] === 'unsure') return;
    if (q.input === 'days') return;
    setAnswers((a) => ({ ...a, [q.id]: initialValue(q as NumberQuestion, a) }));
  }, [phase, q, answers]);

  // Preselect the visitor's country and units, which they can change.
  useEffect(() => {
    if (phase === 'question' && q.id === 'country' && answers.country === undefined) {
      const c = appCountryFor(geo);
      if (c) setAnswers((a) => ({ ...a, country: c }));
    }
  }, [phase, q.id, geo, answers.country]);

  const start = () => {
    startedAt.current = Date.now();
    track('quiz_start');
    setPhase('question');
    setIndex(0);
  };

  const set = (v: number | string) => {
    setAnswers((a) => {
      const next = { ...a, [q.id]: v };
      if (q.id === 'country' && !a.height) setUnits(v === 'US' ? 'imperial' : 'metric');
      return next;
    });
  };

  const answered = value !== undefined;
  const autoAdvance = q.kind === 'choice' || q.input === 'days';

  const next = (from = answers) => {
    const list = webVisible(from);
    const i = list.findIndex((x) => x.id === q.id);
    track('quiz_step', { index: i, question: q.id });
    if (i >= list.length - 1) {
      track('quiz_finish', { duration: Math.round((Date.now() - (startedAt.current || Date.now())) / 1000), questions: list.length });
      setPhase('computing');
      return;
    }
    setIndex(i + 1);
  };

  const pick = (v: number | string) => {
    const nextAnswers = { ...answers, [q.id]: v };
    set(v);
    if (autoAdvance) window.setTimeout(() => next(nextAnswers), 220);
  };

  const back = () => {
    if (index === 0) setPhase('intro');
    else setIndex(index - 1);
  };

  const restart = () => {
    clearAll();
    setAnswers({});
    setResult(null);
    setIndex(0);
    startedAt.current = 0;
    setPhase('intro');
  };

  if (phase === 'result' && result) return <Results result={result} answers={answers} onRestart={restart} />;
  if (phase === 'computing')
    return (
      <Computing
        answers={answers}
        onDone={(r) => {
          setResult(r);
          setPhase('result');
        }}
        onBack={() => setPhase('question')}
      />
    );

  if (phase === 'intro') {
    return (
      <div className="qz qz-intro">
        <header className="qz-top">
          <a href={href('/')} aria-label={S.home}>
            <Wordmark dark />
          </a>
          <LanguageLink className="qz-lang" />
        </header>
        <main className="intro">
          <div className="bubble dark tail-down intro-bubble">
            {S.quiz.introBubbleA}
            <em>190</em>
            {S.quiz.introBubbleB}
          </div>
          <Nunio pose="hello" width="min(300px, 70vw)" />
          <h1 className="display on-dark intro-title">
            {S.quiz.titleA}
            <em>{S.quiz.titleYou}</em>
            {S.quiz.titleB}
          </h1>
          <p className="intro-copy">{S.quiz.introCopy}</p>
          <button className="btn btn-lg btn-block intro-go" onClick={start}>
            {S.quiz.go}
          </button>
          <p className="intro-fine">{S.quiz.introFine}</p>
        </main>
      </div>
    );
  }

  const line = NUNIO_LINES[q.id];
  const chapter = q.chapter;
  const color = CHAPTER_COLOR[chapter] ?? '#6113cb';
  const inChapter = questions.filter((x) => x.chapter === chapter);
  const posInChapter = inChapter.findIndex((x) => x.id === q.id) + 1;
  const progress = (index + (answered ? 0.5 : 0)) / questions.length;

  return (
    <div className="qz" style={{ ['--c' as string]: color, ['--tint' as string]: CHAPTER_TINT[chapter] ?? '#f1eaff' }}>
      <header className="qz-bar">
        <button className="qz-back" onClick={back} aria-label={S.quiz.back}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="qz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + 1} aria-label={S.quiz.progress(index + 1, questions.length)}>
          <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
        <span className="qz-left">{minutesLeft(questions.length - index)}</span>
      </header>

      <main className="qz-main" key={q.id}>
        {line ? (
          <div className="qz-nunio">
            <Nunio pose={line.pose} width={128} />
            <div className="bubble tail-left qz-bubble">
              {line.fact ? <span className="qz-fact">{S.quiz.fact}</span> : null}
              {line.text}
            </div>
          </div>
        ) : null}

        <p className="qz-chip">
          {t(`quiz.chapters.${chapter}`)} {posInChapter}/{inChapter.length}
        </p>
        <h1 className="qz-title">{t(q.title)}</h1>
        {q.help ? <p className="qz-help">{t(q.help)}</p> : null}

        <div className="qz-input">
          {q.id === 'country' ? (
            <CountryInput value={typeof value === 'string' ? value : null} onChange={(v) => pick(v)} />
          ) : q.kind === 'choice' ? (
            <ChoiceInput q={q} value={typeof value === 'string' && value !== 'unsure' ? value : null} onChange={pick} />
          ) : q.input === 'days' ? (
            <DaysInput value={typeof value === 'number' ? value : null} onChange={pick} />
          ) : (
            <NumberInput q={q} value={typeof value === 'number' ? value : initialValue(q, answers)} onChange={set} units={units} setUnits={setUnits} />
          )}
        </div>
      </main>

      <footer className="qz-foot">
        {q.allowUnsure ? (
          <button
            className={`btn btn-ghost qz-unsure ${value === 'unsure' ? 'on' : ''}`}
            onClick={() => {
              const nextAnswers: Answers = { ...answers, [q.id]: 'unsure' };
              setAnswers(nextAnswers);
              next(nextAnswers);
            }}
          >
            {S.quiz.notSure}
          </button>
        ) : null}
        <button className="btn btn-lg qz-next" disabled={!answered} onClick={() => next()}>
          {index >= questions.length - 1 ? S.quiz.seeNumber : S.quiz.next}
        </button>
      </footer>
    </div>
  );
}
