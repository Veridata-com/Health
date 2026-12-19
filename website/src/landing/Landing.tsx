import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { track } from '../shared/api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH } from '../shared/brand';
import { InstagramIcon, Footer } from '../shared/Chrome';
import { Nunio, Wordmark } from '../shared/Nunio';
import { CareSnippet, CausesSnippet, ChangeSnippet, Phone, QuestSnippet, QuizSnippet, ResultSnippet, ShareSnippet } from '../shared/Snippets';
import { WaitlistModal } from '../shared/Waitlist';

const goQuiz = (button: string) => {
  track('cta_click', { button });
  window.location.href = '/quiz';
};

function Arrow() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Adds .in to elements as they scroll into view, once. */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function Plates() {
  // Loose shell plates drifting in the sky, in the chapter colours.
  const plates: [string, string, string, number][] = [
    ['8%', '14%', '#ccc3ff', -20],
    ['86%', '10%', '#77dbff', 15],
    ['74%', '34%', '#56ecb5', 40],
    ['16%', '46%', '#ffb78b', -35],
    ['48%', '6%', '#e6cf3a', 10],
    ['92%', '52%', '#719def', -10],
  ];
  return (
    <div className="plates" aria-hidden>
      {plates.map(([l, t, c, r], i) => (
        <span key={i} style={{ left: l, top: t, background: c, transform: `rotate(${r}deg)`, animationDelay: `${i * 0.7}s` }} />
      ))}
    </div>
  );
}

function Scene() {
  return (
    <div className="scene" aria-hidden>
      <div className="sun" />
      <Plates />
      <div className="cloud c1" />
      <div className="cloud c2" />
      <div className="scene-phone p-result">
        <Phone scale={0.62}>
          <ResultSnippet />
        </Phone>
      </div>
      <div className="scene-phone p-quiz">
        <Phone scale={0.54}>
          <QuizSnippet />
        </Phone>
      </div>
      <div className="scene-card p-share">
        <ShareSnippet />
      </div>
      <div className="hill hill-back" />
      <div className="hill hill-front" />
      <div className="scene-nunio">
        <div className="bubble dark tail-down scene-bubble">
          Hi, I'm Nunio. I'm <em>190</em> years old.
        </div>
        <Nunio pose="hello" width="100%" />
      </div>
      <div className="grass">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ left: `${4 + i * 7}%`, animationDelay: `${(i % 5) * 0.3}s` }} />
        ))}
      </div>
    </div>
  );
}

interface Stop {
  color: string;
  tint: string;
  step: string;
  title: ReactNode;
  body: string;
  snippet: ReactNode;
  pose: 'curious' | 'hello' | 'gentle' | 'proud' | 'tired' | 'gift';
}

const STOPS: Stop[] = [
  {
    color: '#f5b230',
    tint: '#fff4dc',
    step: 'Step 1',
    title: (
      <>
        Take the quiz <em>with</em> Nunio
      </>
    ),
    body: 'About 18 questions on your body, sleep, movement, food, the road and what you drink or smoke. Three minutes, and Nunio keeps you company.',
    snippet: <QuizSnippet />,
    pose: 'curious',
  },
  {
    color: '#6113cb',
    tint: '#f1eaff',
    step: 'Step 2',
    title: (
      <>
        Get your <em>number</em>
      </>
    ),
    body: 'How long people with your habits live, with an honest range. Worked out from official life tables and large published studies. No AI guesswork.',
    snippet: <ResultSnippet />,
    pose: 'hello',
  },
  {
    color: '#e23744',
    tint: '#ffe8ea',
    step: 'Step 3',
    title: (
      <>
        See what could cut it <em>short</em>
      </>
    ),
    body: 'Your lifetime chance of each cause of death, from heart disease to traffic. Knowing it is the first step to moving it.',
    snippet: <CausesSnippet />,
    pose: 'gentle',
  },
  {
    color: '#12a77a',
    tint: '#e3f8f1',
    step: 'Step 4',
    title: (
      <>
        Find the change worth the <em>most</em> years
      </>
    ),
    body: 'Every habit ranked by the years it could add for someone like you, with the study behind it one tap away.',
    snippet: <ChangeSnippet />,
    pose: 'proud',
  },
  {
    color: '#1c6bff',
    tint: '#e8efff',
    step: 'In the app',
    title: (
      <>
        Care for Nunio, care for <em>you</em>
      </>
    ),
    body: 'Skip your habits and Nunio gets tired and hungry. Do them and you both stay bright. Small daily tasks, matched to your top change.',
    snippet: <CareSnippet />,
    pose: 'tired',
  },
  {
    color: '#eb7018',
    tint: '#fff0e3',
    step: 'In the app',
    title: (
      <>
        Quests, streaks and <em>leagues</em>
      </>
    ),
    body: 'Three quests a day, a streak to protect and weekly leagues against your own past weeks. Your number updates as your habits do.',
    snippet: <QuestSnippet />,
    pose: 'gift',
  },
];

/** A winding path drawn through the centre of every numbered stop. */
function usePath() {
  const list = useRef<HTMLOListElement>(null);
  const [path, setPath] = useState({ d: '', w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const draw = () => {
      const box = el.getBoundingClientRect();
      const pts = [...el.querySelectorAll<HTMLElement>('.rm-node')].map((n) => {
        const r = n.getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top] as const;
      });
      if (!pts.length) return;
      const wide = box.width > 1000;
      const amp = wide ? 150 : 0;
      const [x0, y0] = pts[0]!;
      let d = `M${x0} ${Math.max(0, y0 - 120)} L${x0} ${y0}`;
      for (let i = 1; i < pts.length; i++) {
        const [xa, ya] = pts[i - 1]!;
        const [xb, yb] = pts[i]!;
        const dir = i % 2 ? 1 : -1;
        const dy = (yb - ya) / 3;
        d += ` C${xa + amp * dir} ${ya + dy} ${xb + amp * dir} ${yb - dy} ${xb} ${yb}`;
      }
      const [xl, yl] = pts[pts.length - 1]!;
      d += ` L${xl} ${box.height}`;
      setPath({ d, w: box.width, h: box.height });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { list, path };
}

function Roadmap({ onWaitlist }: { onWaitlist: (source: string) => void }) {
  const { list, path } = usePath();
  return (
    <section id="roadmap" className="roadmap" aria-labelledby="roadmap-title">
      <div className="rm-head" data-reveal>
        <p className="eyebrow">The road ahead</p>
        <h2 id="roadmap-title" className="display">
          Here's what <em>Nunio</em> does
        </h2>
        <p className="lead">From your first answer to your hundredth streak. Follow the path.</p>
      </div>

      <ol className="rm-path" ref={list}>
        <svg className="rm-line" aria-hidden width={path.w} height={path.h} viewBox={`0 0 ${path.w || 1} ${path.h || 1}`}>
          <path d={path.d} fill="none" />
        </svg>
        {STOPS.map((s, i) => (
          <li key={i} className={`rm-stop ${i % 2 ? 'flip' : ''}`} style={{ ['--c' as string]: s.color, ['--t' as string]: s.tint }} data-reveal>
            <div className="rm-node" aria-hidden>
              <span>{i + 1}</span>
            </div>
            <div className="rm-text">
              <p className="rm-step">{s.step}</p>
              <h3 className="display">{s.title}</h3>
              <p>{s.body}</p>
              {i === 1 ? (
                <button className="btn btn-lg rm-cta" onClick={() => goQuiz('roadmap_step2')}>
                  Reveal my life expectancy <Arrow />
                </button>
              ) : null}
            </div>
            <div className="rm-visual">
              <div className="rm-glow" />
              <Phone scale={0.72} tilt={i % 2 ? -3 : 3}>
                {s.snippet}
              </Phone>
              <div className="rm-nunio">
                <Nunio pose={s.pose} width="100%" />
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="timeline" data-reveal>
        <div className="tl-item now">
          <span className="tl-dot" />
          <p className="tl-when">December 2026 · You are here</p>
          <p className="tl-what">The web quiz is open. Find your number now.</p>
        </div>
        <div className="tl-item launch">
          <span className="tl-dot">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M6 21V4M6 4h11l-2.5 4L17 12H6" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </span>
          <p className="tl-when">Around {LAUNCH}</p>
          <p className="tl-what">
            The Nunio app arrives on the <strong>App Store</strong> and <strong>Google Play</strong>. Waitlist members hear first.
          </p>
        </div>
      </div>

      <div className="finale on-night" data-reveal>
        <div className="finale-nunio">
          <Nunio pose="proud" width="100%" />
        </div>
        <h2 className="display on-dark">
          See you at <em>190</em>
        </h2>
        <p className="finale-copy">Join the waitlist for launch day, and follow Nunio on Instagram for tortoise facts and the road to January.</p>
        <div className="finale-actions">
          <button className="btn btn-lg" onClick={() => onWaitlist('roadmap_end')}>
            Sign up for the app waitlist
          </button>
          <a className="btn btn-lg btn-ghost-dark" href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'roadmap_end' })}>
            <InstagramIcon /> Follow {INSTAGRAM_HANDLE}
          </a>
        </div>
        <button className="link-btn finale-quiz" onClick={() => goQuiz('roadmap_end')}>
          Or take the quiz first
        </button>
      </div>
    </section>
  );
}

export function Landing() {
  const [waitlist, setWaitlist] = useState<string | null>(null);
  const heroRef = useRef<HTMLElement>(null);
  useReveal();
  useEffect(() => {
    track('page_view', { page: 'landing' });
  }, []);
  const openWaitlist = (source: string) => {
    track('cta_click', { button: source });
    setWaitlist(source);
  };

  return (
    <>
      <header className="nav">
        <a href="/" aria-label="Nunio home">
          <Wordmark />
        </a>
        <nav className="nav-links">
          <a href="#roadmap">How it works</a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener" aria-label="Nunio on Instagram" onClick={() => track('instagram_click', { button: 'nav' })}>
            <InstagramIcon />
          </a>
          <button className="btn nav-cta" onClick={() => goQuiz('nav')}>
            Take the quiz
          </button>
        </nav>
      </header>

      <main>
        <section className="hero" ref={heroRef}>
          <div className="hero-copy">
            <p className="hero-pill">
              <span className="dot" /> Free 3 minute quiz · No AI
            </p>
            <h1 className="display hero-title">
              How long will <em>you</em> live?
            </h1>
            <p className="lead hero-lead">Answer a few questions about your habits with Nunio, a 190 year old tortoise. Get your life expectancy in three minutes.</p>
            <div className="hero-actions">
              <button className="btn btn-lg hero-primary" onClick={() => goQuiz('hero_reveal')}>
                Reveal my life expectancy <Arrow />
              </button>
              <button className="btn btn-ghost hero-secondary" onClick={() => openWaitlist('hero_waitlist')}>
                Sign up for app waitlist
              </button>
            </div>
            <p className="hero-note">
              The Nunio app launches around <strong>{LAUNCH}</strong>.
            </p>
          </div>
          <Scene />
        </section>

        <section className="trust" aria-label="Why trust the number">
          <div data-reveal>
            <strong>Published studies</strong>
            <span>Every risk comes from large peer-reviewed studies and official life tables.</span>
          </div>
          <div data-reveal>
            <strong>Not a guess, a range</strong>
            <span>You see the likely range too, not just one number.</span>
          </div>
          <div data-reveal>
            <strong>Answers never stored</strong>
            <span>Used once to work out your number, then thrown away.</span>
          </div>
        </section>

        <Roadmap onWaitlist={openWaitlist} />
      </main>
      <Footer />
      {waitlist ? <WaitlistModal source={waitlist} onClose={() => setWaitlist(null)} /> : null}
    </>
  );
}
