/**
 * The first thing a visitor sees: what the quiz tells you, with its first
 * question already open. One tap on the button answers it and starts the quiz.
 */
import { useState } from 'react';
import { track } from '../shared/api';
import { SUPPORT_URL } from '../shared/brand';
import { LanguageLink } from '../shared/Chrome';
import { href, S } from '../shared/i18n';
import { Nunio, Wordmark } from '../shared/Nunio';
import { WEB_QUESTIONS } from './content';

/** Where the age slider starts. Most visitors come from TikTok, so younger than in the app. */
export const FIRST_AGE = 30;

const AGE = WEB_QUESTIONS.find((q) => q.id === 'age')!;
const [MIN, MAX] = AGE.kind === 'number' ? [AGE.min, AGE.max] : [18, 100];

export function FirstScreen({ age: initial, onStart }: { age: number; onStart: (age: number) => void }) {
  const [age, setAge] = useState(initial);
  const pct = ((age - MIN) / (MAX - MIN)) * 100;
  return (
    <div className="qz qz-intro">
      <header className="qz-top">
        <Wordmark dark />
        <LanguageLink className="qz-lang" />
      </header>
      <main className="first">
        <div className="first-nunio">
          <Nunio pose="hello" width={116} />
          <div className="bubble dark tail-left first-bubble">
            {S.quiz.firstBubbleA}
            <em>190</em>
            {S.quiz.firstBubbleB}
          </div>
        </div>
        <h1 className="display on-dark first-title">
          {S.quiz.titleA}
          <em>{S.quiz.titleYou}</em>
          {S.quiz.titleB}
        </h1>
        <p className="first-copy">
          {S.quiz.firstCopyA}
          <strong>{S.quiz.firstCopyB}</strong>
        </p>

        <div className="first-card">
          <div className="first-ages">
            <div>
              <p>{S.quiz.ageNow}</p>
              <output className="tnum">{age}</output>
            </div>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div>
              <p>{S.quiz.ageThen}</p>
              <span className="first-secret">??</span>
            </div>
          </div>
          <div className="first-slide">
            <button onClick={() => setAge(age - 1)} disabled={age <= MIN} aria-label={S.quiz.less}>
              −
            </button>
            <input className="slider" type="range" min={MIN} max={MAX} value={age} onChange={(e) => setAge(Number(e.target.value))} style={{ ['--p' as string]: `${pct}%` }} aria-label={S.quiz.ageSlide} />
            <button onClick={() => setAge(age + 1)} disabled={age >= MAX} aria-label={S.quiz.more}>
              +
            </button>
          </div>
        </div>

        <div className="first-go">
          <button className="btn btn-lg btn-block tnum" onClick={() => onStart(age)}>
            {S.quiz.go(age)}
          </button>
        </div>
        <p className="first-perks">{S.quiz.firstPerks}</p>

        <section className="first-more">
          <h2>{S.quiz.getTitle}</h2>
          <ul>
            {S.quiz.gets.map(([title, line]) => (
              <li key={title}>
                <strong>{title}</strong>
                {line}
              </li>
            ))}
          </ul>
          <p className="first-fine">
            {S.quiz.sources} {S.footer.copy} {S.quiz.introFine}
          </p>
          <nav className="first-links">
            <a href={href('/about')}>{S.quiz.about}</a>
            <a href={href('/privacy')}>{S.footer.privacy}</a>
            <a href={SUPPORT_URL} onClick={() => track('support_click', { button: 'first' })}>
              {S.footer.help}
            </a>
          </nav>
        </section>
      </main>
    </div>
  );
}
