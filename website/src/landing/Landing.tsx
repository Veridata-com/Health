/**
 * The landing page: Nunio's beach. A living scene first, two buttons, then a
 * trail of footprints down the sand through what Nunio does, ending on the
 * beach at night.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { track } from '../shared/api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH } from '../shared/brand';
import { Footer, InstagramIcon } from '../shared/Chrome';
import { Nunio, Wordmark } from '../shared/Nunio';
import { CareSnippet, CausesSnippet, ChangeSnippet, Phone, QuestSnippet, QuizSnippet, ResultSnippet, ShareSnippet } from '../shared/Snippets';
import { WaitlistModal } from '../shared/Waitlist';
import { BeachBall, Boat, Bubbles, Cloud, Footprints, Gull, Palm, Shell, Sparkles, Starfish, Sun, SwimRing, Wave } from './world';

const goQuiz = (button: string) => {
  track('cta_click', { button });
  window.location.href = '/quiz';
};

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
      { rootMargin: '0px 0px -10% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/** The scene leans a little toward the pointer, layer by layer. */
function useParallax(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', String(e.clientX / window.innerWidth - 0.5));
        el.style.setProperty('--my', String(e.clientY / window.innerHeight - 0.5));
      });
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, [ref]);
}

/** A winding trail drawn through the centre of every numbered stop. */
function useTrail() {
  const list = useRef<HTMLOListElement>(null);
  const [path, setPath] = useState({ d: '', w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const draw = () => {
      const box = el.getBoundingClientRect();
      const pts = [...el.querySelectorAll<HTMLElement>('.stop-node')].map((n) => {
        const r = n.getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top] as const;
      });
      if (!pts.length) return;
      const amp = box.width > 1000 ? 170 : 0;
      const [x0, y0] = pts[0]!;
      let d = `M${x0} 0 L${x0} ${y0}`;
      for (let i = 1; i < pts.length; i++) {
        const [xa, ya] = pts[i - 1]!;
        const [xb, yb] = pts[i]!;
        const dir = i % 2 ? 1 : -1;
        const dy = (yb - ya) / 3;
        d += ` C${xa + amp * dir} ${ya + dy} ${xb + amp * dir} ${yb - dy} ${xb} ${yb}`;
      }
      d += ` L${pts[pts.length - 1]![0]} ${box.height}`;
      setPath({ d, w: box.width, h: box.height });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { list, path };
}

/** Chunky title letters that bob one after another, like Nunio's own wordmark. */
function Bouncy({ text, start = 0, className = '' }: { text: string; start?: number; className?: string }) {
  return (
    <span className={`bouncy ${className}`} aria-hidden>
      {[...text].map((ch, i) => (
        <span key={i} className={ch === ' ' ? 'sp' : 'ch'} style={{ ['--i' as string]: start + i }}>
          {ch === ' ' ? '\u00a0' : ch}
        </span>
      ))}
    </span>
  );
}

function Arrow() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Beach({ onWaitlist }: { onWaitlist: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useParallax(ref);
  return (
    <section className="beach" ref={ref}>
      <div className="layer sky" aria-hidden>
        <Sun />
        <Cloud scale={1.1} style={{ top: '9%', animationDuration: '70s', animationDelay: '-20s' }} />
        <Cloud scale={0.7} style={{ top: '22%', animationDuration: '95s', animationDelay: '-60s' }} />
        <Cloud scale={0.9} style={{ top: '4%', animationDuration: '120s', animationDelay: '-5s' }} />
        <Cloud scale={0.55} style={{ top: '30%', animationDuration: '80s', animationDelay: '-45s' }} />
        <Gull style={{ top: '16%', animationDuration: '26s' }} />
        <Gull style={{ top: '24%', animationDuration: '34s', animationDelay: '-12s', scale: '0.7' }} />
        <Gull style={{ top: '11%', animationDuration: '40s', animationDelay: '-25s', scale: '0.55' }} />
      </div>

      <div className="layer sea" aria-hidden>
        <Wave color="#9fe3f0" amp={22} length={240} base={30} speed={26} className="w1" />
        <Sparkles />
        <Boat className="sea-boat" />
        <Wave color="#5fcde0" amp={30} length={360} base={40} speed={18} className="w2" />
        <SwimRing className="sea-ring" size={120} />
        <Wave color="#26b5cc" amp={36} length={480} base={50} speed={12} className="w3" />
      </div>

      <div className="layer floaters" aria-hidden>
        <div className="floater f-result">
          <Phone scale={0.56}>
            <ResultSnippet />
          </Phone>
        </div>
        <div className="floater f-quiz">
          <Phone scale={0.48}>
            <QuizSnippet />
          </Phone>
        </div>
        <div className="floater f-share">
          <ShareSnippet />
        </div>
        <div className="floater f-causes">
          <Phone scale={0.46}>
            <CausesSnippet />
          </Phone>
        </div>
      </div>

      <div className="layer sand" aria-hidden>
        <svg className="foam" viewBox="0 0 1440 80" preserveAspectRatio="none">
          <path d="M0 40 Q120 10 240 34 T480 30 T720 38 T960 26 T1200 36 T1440 30 V80 H0 Z" fill="#fff" opacity="0.9" />
        </svg>
        <div className="sand-body" />
        <Palm className="palm-left" />
        <Starfish className="sf1" size={58} />
        <Starfish className="sf2" size={40} color="#e6cf3a" />
        <Shell className="sh1" size={44} />
        <Shell className="sh2" size={36} color="#ffb78b" />
        <BeachBall className="beach-ball" size={92} />
      </div>

      <div className="layer walker" aria-hidden>
        <Footprints className="walker-prints" count={6} />
        <div className="walker-nunio">
          <div className="walker-bubble">Hi, I’m Nunio. I’m 190.</div>
          <Nunio pose="hello" width="100%" walk />
        </div>
      </div>

      <div className="beach-ui">
        <h1 className="title" aria-label="How long will you live?">
          <span className="t-line">
            <Bouncy text="How long" />
          </span>
          <span className="t-line">
            <Bouncy text="will " start={8} />
            <Bouncy text="you" start={13} className="t-you" />
            <Bouncy text=" live?" start={16} />
          </span>
        </h1>
        <div className="beach-actions">
          <button className="btn btn-lg beach-primary" onClick={() => goQuiz('hero_reveal')}>
            Reveal my life expectancy <Arrow />
          </button>
          <button className="btn beach-secondary" onClick={onWaitlist}>
            Sign up for app waitlist
          </button>
        </div>
        <p className="beach-note">App lands around {LAUNCH}</p>
      </div>

      <a className="scroll-cue" href="#trail" aria-label="See what Nunio does">
        <span />
      </a>
    </section>
  );
}

interface Stop {
  color: string;
  title: ReactNode;
  line: string;
  snippet: ReactNode;
  deco: ReactNode;
}

const STOPS: Stop[] = [
  { color: '#f5b230', title: <>Answer a few questions</>, line: 'Nunio walks you through it. Three minutes.', snippet: <QuizSnippet />, deco: <Shell size={48} /> },
  { color: '#6113cb', title: <>Get your number</>, line: 'How long people with your habits live.', snippet: <ResultSnippet />, deco: <Starfish size={52} /> },
  { color: '#e23744', title: <>See what could cut it short</>, line: 'Your most likely causes of death.', snippet: <CausesSnippet />, deco: <Shell size={44} color="#ffb78b" /> },
  { color: '#12a77a', title: <>Find your best change</>, line: 'The habit worth the most years for you.', snippet: <ChangeSnippet />, deco: <BeachBall size={56} /> },
  { color: '#1c6bff', title: <>Keep Nunio bright</>, line: 'Do your habits and he’s happy. Skip them and he gets sleepy.', snippet: <CareSnippet />, deco: <Starfish size={46} color="#e6cf3a" /> },
  { color: '#eb7018', title: <>Streaks, quests, leagues</>, line: 'A tiny game for every single day.', snippet: <QuestSnippet />, deco: <Shell size={40} color="#77dbff" /> },
];

function Trail({ onWaitlist }: { onWaitlist: (source: string) => void }) {
  const { list, path } = useTrail();
  return (
    <section className="trail" id="trail" aria-labelledby="trail-title">
      <h2 id="trail-title" className="title title-sm" data-reveal aria-label="Follow the footprints">
        <Bouncy text="Follow the " />
        <Bouncy text="footprints" start={11} className="t-you" />
      </h2>
      <div className="trail-decor" aria-hidden>
        <Starfish className="td td1" size={64} />
        <Shell className="td td2" size={50} color="#77dbff" />
        <BeachBall className="td td3" size={70} />
        <Starfish className="td td4" size={44} color="#ccc3ff" />
        <Shell className="td td5" size={42} />
        <SwimRing className="td td6" size={110} />
        <Starfish className="td td7" size={52} color="#e6cf3a" />
        <Shell className="td td8" size={56} color="#ffb78b" />
      </div>
      <ol className="stops" ref={list}>
        <svg className="trail-line" aria-hidden width={path.w} height={path.h} viewBox={`0 0 ${path.w || 1} ${path.h || 1}`}>
          <path d={path.d} className="trail-wet" />
          <path d={path.d} className="trail-steps" />
        </svg>
        {STOPS.map((s, i) => (
          <li key={i} className={`stop ${i % 2 ? 'flip' : ''}`} style={{ ['--c' as string]: s.color }} data-reveal>
            <div className="stop-node" aria-hidden>
              <span>{i + 1}</span>
            </div>
            <div className="stop-text">
              <h3>{s.title}</h3>
              <p>{s.line}</p>
              {i === 1 ? (
                <button className="btn stop-cta" onClick={() => goQuiz('roadmap_step2')}>
                  Try it now <Arrow />
                </button>
              ) : null}
            </div>
            <div className="stop-visual">
              <div className="stop-phone">
                <Phone scale={0.66} tilt={i % 2 ? -4 : 4}>
                  {s.snippet}
                </Phone>
              </div>
              <div className="stop-deco">{s.deco}</div>
            </div>
          </li>
        ))}
      </ol>

      <div className="harbour" data-reveal>
        <div className="harbour-sea" aria-hidden>
          <Wave color="#5fcde0" amp={26} length={288} base={40} speed={16} className="hw1" />
          <Wave color="#26b5cc" amp={30} length={360} base={56} speed={11} className="hw2" />
          <Wave color="#0f1124" amp={22} length={288} base={40} speed={22} className="hw3" />
        </div>
        <div className="harbour-boat" aria-hidden>
          <div className="boat-flag">The app · {LAUNCH}</div>
          <Boat />
        </div>
        <div className="harbour-now">
          <span className="now-dot" />
          You are here: the quiz is live
        </div>
      </div>

      <div className="night">
        <div className="stars" aria-hidden>
          {Array.from({ length: 40 }, (_, i) => (
            <span key={i} style={{ left: `${(i * 47) % 100}%`, top: `${(i * 31) % 70}%`, animationDelay: `${(i * 0.29) % 4}s`, scale: String(0.5 + ((i * 13) % 10) / 10) }} />
          ))}
        </div>
        <div className="moon" aria-hidden />
        <div className="night-sea" aria-hidden>
          <Wave color="#23264a" amp={22} length={288} base={30} speed={20} className="nw1" />
          <Wave color="#1b1d3a" amp={26} length={360} base={44} speed={14} className="nw2" />
        </div>
        <div className="night-ui" data-reveal>
          <div className="night-nunio">
            <Nunio pose="asleep" width="100%" />
          </div>
          <h2 className="title title-sm on-night-title" aria-label="See you at 190">
            <Bouncy text="See you at " />
            <Bouncy text="190" start={11} className="t-you" />
          </h2>
          <div className="night-actions">
            <button className="btn btn-lg" onClick={() => onWaitlist('roadmap_end')}>
              Join the app waitlist
            </button>
            <a className="btn btn-lg btn-insta" href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'roadmap_end' })}>
              <InstagramIcon /> {INSTAGRAM_HANDLE}
            </a>
          </div>
        </div>
        <Bubbles count={8} />
      </div>
    </section>
  );
}

export function Landing() {
  const [waitlist, setWaitlist] = useState<string | null>(null);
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
      <header className="nav nav-beach">
        <a href="/" aria-label="Nunio home" className="nav-logo">
          <Wordmark size={28} />
        </a>
        <nav className="nav-links">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener" aria-label="Nunio on Instagram" className="nav-insta" onClick={() => track('instagram_click', { button: 'nav' })}>
            <InstagramIcon />
          </a>
          <button className="btn nav-cta" onClick={() => goQuiz('nav')}>
            Take the quiz
          </button>
        </nav>
      </header>
      <main>
        <Beach onWaitlist={() => openWaitlist('hero_waitlist')} />
        <Trail onWaitlist={openWaitlist} />
      </main>
      <Footer />
      {waitlist ? <WaitlistModal source={waitlist} onClose={() => setWaitlist(null)} /> : null}
    </>
  );
}
