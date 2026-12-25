/**
 * The landing page, at /about while the home page opens the quiz itself
 * (README, "The home page"). One quiet first screen: Nunio, one question, two
 * buttons. Below it, one idea per screen, each one moving in as you scroll.
 */
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { track } from '../shared/api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH } from '../shared/brand';
import { Footer, InstagramIcon, LanguageLink, SupportLink } from '../shared/Chrome';
import { href, S } from '../shared/i18n';
import { Nunio, Wordmark } from '../shared/Nunio';
import { CareSnippet, ChangeSnippet, Phone, QuestSnippet, QuizSnippet, ResultSnippet, ShareSnippet } from '../shared/Snippets';
import { WaitlistModal } from '../shared/Waitlist';
import { Check, Flame, Heart, Hourglass, PLATES, Plate, Sparkle } from './items';

const goQuiz = (button: string) => {
  track('cta_click', { button });
  window.location.href = href('/quiz');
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
      { rootMargin: '0px 0px -12% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/**
 * Sets --s on every [data-par] element: -1 when it sits a screen below the
 * middle of the window, 0 in the middle, 1 a screen above. Floating things
 * drift with it, so the page moves as you scroll.
 */
function useScrollDrift() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = [...document.querySelectorAll<HTMLElement>('[data-par]')];
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > 2 * vh) continue;
        const s = Math.max(-1.2, Math.min(1.2, (vh / 2 - (r.top + r.height / 2)) / vh));
        el.style.setProperty('--s', s.toFixed(3));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
}

/** The top bar only shows once the first screen has scrolled away. */
function useScrolledPast(fraction: number) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const on = () => setPast(window.scrollY > window.innerHeight * fraction);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [fraction]);
  return past;
}

/** A floating thing: bobs on its own and drifts with scroll by `d` px. */
function Float({ children, x, y, d = 60, r = 0, delay = 0, className = '' }: { children: ReactNode; x: string; y: string; d?: number; r?: number; delay?: number; className?: string }) {
  return (
    <div className={`float ${className}`} style={{ left: x, top: y, ['--d' as string]: d, ['--r' as string]: `${r}deg`, animationDelay: `${delay}s` } as CSSProperties} aria-hidden>
      {children}
    </div>
  );
}

/** Where the shell plates float in the app band: along the edges, clear of the words. */
const BAND_SPOTS: [string, string][] = [
  ['2%', '8%'],
  ['30%', '4%'],
  ['94%', '10%'],
  ['3%', '88%'],
  ['40%', '92%'],
  ['92%', '84%'],
  ['60%', '2%'],
  ['70%', '94%'],
  ['1%', '48%'],
];

function Hero({ onWaitlist }: { onWaitlist: () => void }) {
  return (
    <section className="hero" data-par>
      <a href={href('/')} className="hero-logo" aria-label={S.home}>
        <Wordmark size={34} />
      </a>
      <div className="hero-corner">
        <SupportLink where="hero" />
        <LanguageLink className="hero-lang" />
      </div>
      <div className="hero-inner">
        <div className="hero-art">
          <div className="hero-glow" aria-hidden />
          <Float x="2%" y="10%" d={-90} r={-14}>
            <Plate color={PLATES[0]} size={64} />
          </Float>
          <Float x="78%" y="4%" d={-140} r={12} delay={-1.2}>
            <Hourglass size={62} />
          </Float>
          <Float x="86%" y="52%" d={-70} r={-8} delay={-2.1}>
            <Heart size={56} />
          </Float>
          <Float x="-2%" y="60%" d={-120} r={10} delay={-0.6}>
            <Flame size={50} />
          </Float>
          <Float x="20%" y="-4%" d={-60} r={0} delay={-1.7}>
            <Sparkle size={30} />
          </Float>
          <Float x="62%" y="84%" d={-100} r={14} delay={-2.6}>
            <Plate color={PLATES[4]} size={48} />
          </Float>
          <Float x="14%" y="86%" d={-50} r={-6} delay={-3.1}>
            <Plate color={PLATES[6]} size={40} />
          </Float>
          <Float x="92%" y="26%" d={-40} delay={-0.9}>
            <Sparkle size={22} color="#77dbff" />
          </Float>
          <div className="hero-nunio">
            <Nunio pose="hello" width="100%" walk />
          </div>
        </div>
        <div className="hero-copy">
          <h1 className="hero-title">
            {S.landing.titleA}
            <span className="hl">{S.landing.titleYou}</span>
            {S.landing.titleB}
          </h1>
          <p className="hero-proof">{S.landing.proof}</p>
          <div className="hero-actions">
            <button className="btn btn-lg btn-block" onClick={() => goQuiz('hero_reveal')}>
              {S.landing.reveal}
            </button>
            <button className="btn btn-lg btn-block btn-ghost" onClick={onWaitlist}>
              {S.landing.waitlist}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Feature({ title, line, color, art, flip = false, children }: { title: ReactNode; line: string; color: string; art: ReactNode; flip?: boolean; children?: ReactNode }) {
  return (
    <section className={`feature ${flip ? 'flip' : ''}`} data-par>
      <div className="feature-copy" data-reveal>
        <h2 className="feature-title" style={{ color }}>
          {title}
        </h2>
        <p className="feature-line">{line}</p>
        {children}
      </div>
      <div className="feature-art" data-reveal>
        {art}
      </div>
    </section>
  );
}

export function Landing() {
  const [waitlist, setWaitlist] = useState<string | null>(null);
  const scrolled = useScrolledPast(0.75);
  useReveal();
  useScrollDrift();
  useEffect(() => {
    track('page_view', { page: 'landing' });
  }, []);
  const openWaitlist = (source: string) => {
    track('cta_click', { button: source });
    setWaitlist(source);
  };

  return (
    <>
      <header className={`topbar ${scrolled ? 'show' : ''}`}>
        <a href={href('/')} aria-label={S.home}>
          <Wordmark size={28} />
        </a>
        <div className="topbar-right">
          <SupportLink where="nav" />
          <button className="btn topbar-cta" onClick={() => goQuiz('nav')} tabIndex={scrolled ? 0 : -1}>
            {S.landing.takeQuiz}
          </button>
        </div>
      </header>

      <main>
        <Hero onWaitlist={() => openWaitlist('hero_waitlist')} />

        <Feature
          color="#6113cb"
          title={S.landing.f1Title}
          line={S.landing.f1Line}
          art={
            <div className="art">
              <Float x="4%" y="8%" d={50} r={-10}>
                <Sparkle size={34} />
              </Float>
              <Float x="80%" y="70%" d={90} r={8} delay={-1}>
                <Plate color={PLATES[2]} size={52} />
              </Float>
              <div className="art-phone">
                <Phone scale={0.74} tilt={-4}>
                  <QuizSnippet />
                </Phone>
              </div>
              <div className="art-nunio art-nunio-right">
                <Nunio pose="curious" width="100%" />
              </div>
            </div>
          }
        />

        <Feature
          flip
          color="#1c6bff"
          title={S.landing.f2Title}
          line={S.landing.f2Line}
          art={
            <div className="art">
              <Float x="78%" y="6%" d={110} r={10}>
                <Hourglass size={60} />
              </Float>
              <Float x="6%" y="66%" d={70} r={-12} delay={-1.6}>
                <Heart size={48} />
              </Float>
              <div className="art-phone">
                <Phone scale={0.74} tilt={4}>
                  <ResultSnippet />
                </Phone>
              </div>
              <div className="art-nunio art-nunio-left">
                <Nunio pose="proud" width="100%" />
              </div>
            </div>
          }
        >
          <button className="btn feature-cta" onClick={() => goQuiz('feature_number')}>
            {S.landing.f2Cta}
          </button>
        </Feature>

        <Feature
          color="#0b7f5c"
          title={S.landing.f3Title}
          line={S.landing.f3Line}
          art={
            <div className="art">
              <Float x="74%" y="12%" d={90} r={-8}>
                <Check size={58} />
              </Float>
              <Float x="8%" y="14%" d={60} r={12} delay={-2}>
                <Plate color={PLATES[5]} size={50} />
              </Float>
              <Float x="84%" y="78%" d={120} r={-4} delay={-0.8}>
                <Sparkle size={28} color="#56ecb5" />
              </Float>
              <div className="art-phone">
                <Phone scale={0.74} tilt={-3}>
                  <ChangeSnippet />
                </Phone>
              </div>
            </div>
          }
        />

        <section className="app-band" data-par>
          <div className="band-floats" aria-hidden>
            {PLATES.map((c, i) => (
              <Float key={c} x={BAND_SPOTS[i]![0]} y={BAND_SPOTS[i]![1]} d={80 + (i % 3) * 60} r={(i % 2 ? 1 : -1) * (6 + i * 2)} delay={-i * 0.7}>
                <Plate color={c} size={30 + (i % 3) * 14} />
              </Float>
            ))}
            <Float x="46%" y="3%" d={140} r={8} delay={-1.3}>
              <Flame size={44} />
            </Float>
          </div>
          <div className="band-inner">
            <div className="band-copy" data-reveal>
              <h2 className="feature-title" style={{ color: 'var(--night)' }}>
                {S.landing.bandTitle}
              </h2>
              <p className="feature-line">{S.landing.bandLine}</p>
              <ol className="when">
                <li className="now">
                  <span className="when-dot" />
                  <b>{S.landing.now}</b> {S.landing.theQuiz}
                </li>
                <li>
                  <span className="when-dot" />
                  <b>{LAUNCH}</b> {S.landing.theApp}
                </li>
              </ol>
              <button className="btn btn-lg btn-night band-cta" onClick={() => openWaitlist('band_waitlist')}>
                {S.landing.joinWaitlist}
              </button>
            </div>
            <div className="band-art" data-reveal>
              <div className="band-phone band-phone-back">
                <Phone scale={0.62} tilt={8}>
                  <QuestSnippet />
                </Phone>
              </div>
              <div className="band-phone band-phone-front">
                <Phone scale={0.74} tilt={-5}>
                  <CareSnippet />
                </Phone>
              </div>
            </div>
          </div>
        </section>

        <section className="night" data-par>
          <div className="stars" aria-hidden>
            {Array.from({ length: 36 }, (_, i) => (
              <span key={i} style={{ left: `${(i * 47) % 100}%`, top: `${(i * 31) % 100}%`, animationDelay: `${(i * 0.29) % 4}s` }} />
            ))}
          </div>
          <div className="night-inner" data-reveal>
            <div className="night-card">
              <Float x="-14%" y="8%" d={90} r={-10}>
                <Sparkle size={34} color="#ccc3ff" />
              </Float>
              <Float x="92%" y="70%" d={130} r={10} delay={-1}>
                <Heart size={40} />
              </Float>
              <ShareSnippet />
            </div>
            <h2 className="night-title">
              {S.landing.nightA}
              <span className="hl">190</span>
            </h2>
            <p className="night-line">{S.landing.nightLine}</p>
            <a className="btn btn-lg btn-insta" href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'night' })}>
              <InstagramIcon /> {S.landing.follow(INSTAGRAM_HANDLE)}
            </a>
          </div>
        </section>

        <section className="finale" data-par>
          <div className="finale-copy" data-reveal>
            <h2 className="finale-title">
              {S.landing.titleA}
              <span className="hl">{S.landing.titleYou}</span>
              {S.landing.titleB}
            </h2>
            <button className="btn btn-lg finale-cta" onClick={() => goQuiz('finale')}>
              {S.landing.reveal}
            </button>
          </div>
          <div className="finale-art" aria-hidden>
            <Float x="6%" y="8%" d={70} r={-12}>
              <Plate color={PLATES[8]} size={54} />
            </Float>
            <Float x="22%" y="40%" d={110} r={8} delay={-1}>
              <Heart size={44} />
            </Float>
            <Float x="74%" y="30%" d={90} r={-6} delay={-2}>
              <Flame size={46} />
            </Float>
            <Float x="88%" y="2%" d={60} r={14} delay={-0.5}>
              <Plate color={PLATES[3]} size={46} />
            </Float>
            <div className="finale-nunio">
              <Nunio pose="gift" width="100%" />
            </div>
            <svg className="finale-wave" viewBox="0 0 1440 160" preserveAspectRatio="none">
              <path d="M0 60 C240 10 420 10 600 70 S960 150 1140 90 S1380 30 1440 50 V160 H0 Z" />
            </svg>
          </div>
        </section>
      </main>
      <Footer />
      {waitlist ? <WaitlistModal source={waitlist} onClose={() => setWaitlist(null)} /> : null}
    </>
  );
}
