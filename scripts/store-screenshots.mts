/**
 * App Store screenshots in the Nunio brand: six images, one idea each, on
 * alternating Night and Sand, a headline with one word on a tile, and Nunio
 * climbing from one image into the next so a swipe reads as one scene.
 *
 * 1. Captures the app screens from the web build (start it with
 *    `npx expo start --web` in apps/mobile first).
 * 2. Lays the six panels out as one long strip and cuts it into 1290 by
 *    2796 images (iPhone 6.9 inch) in store/screenshots.
 *
 * Run: node --experimental-strip-types scripts/store-screenshots.mts [url]
 * Needs Playwright with Chromium.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nunioSvg } from '../apps/mobile/src/brand/nunio.ts';
import type { NunioPose } from '../apps/mobile/src/brand/nunio.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const base = process.argv[2] ?? 'http://localhost:8081';
const out = join(root, 'store/screenshots');
const shots = join(out, 'app');
mkdirSync(shots, { recursive: true });

const tokens = JSON.parse(readFileSync(join(root, 'packages/design/tokens.json'), 'utf8'));
const B = Object.fromEntries(Object.entries(tokens.brand).map(([k, v]) => [k, (v as { hex: string }).hex])) as Record<string, string>;
const palette = { plates: tokens.chapters.map((c: { vivid: { hex: string } }) => c.vivid.hex), sand: B.sand, sandLip: B.sandLip, night: B.night, white: '#ffffff' };
const font = (file: string) => readFileSync(join(root, 'node_modules/@expo-google-fonts/fraunces', file)).toString('base64');

const W = 1290;
const H = 2796;

interface Panel {
  bg: 'night' | 'sand';
  /** Headline words; the one in [brackets] sits on a tile. */
  headline: string;
  shot: string;
}

const PANELS: Panel[] = [
  { bg: 'night', headline: 'How long will you [live?]', shot: 'first' },
  { bg: 'sand', headline: 'Every number has a [source]', shot: 'result' },
  { bg: 'night', headline: 'See what [adds] years', shot: 'improve' },
  { bg: 'sand', headline: 'Grow from Seed to [Deep roots]', shot: 'ranks' },
  { bg: 'night', headline: 'Two minutes a [day]', shot: 'checkin' },
  { bg: 'sand', headline: 'No AI. No account. Just [you.]', shot: 'privacy' },
];

/** Nunio's walk across the strip: x is from the strip's left edge, so some sit on a seam. */
const NUNIOS: { x: number; y: number; w: number; pose: NunioPose; flip?: boolean; rotate?: number }[] = [
  { x: 980, y: 2520, w: 620, pose: 'hello' },
  { x: W * 2, y: 2560, w: 700, pose: 'curious', rotate: -4 },
  { x: W * 3 - 300, y: 2600, w: 520, pose: 'proud' },
  { x: W * 4, y: 2540, w: 700, pose: 'hello', rotate: 3 },
  { x: W * 5 - 260, y: 2600, w: 560, pose: 'unhinged' },
  { x: W * 6 - 330, y: 2620, w: 480, pose: 'hiding' },
];

async function capture() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3 });
  // The developer button is hidden only while a picture is taken.
  const snap = async (name: string) => {
    await page.waitForTimeout(2500);
    const tag = await page.addStyleTag({ content: '[aria-label="Developer menu"]{display:none!important}' });
    await page.screenshot({ path: join(shots, `${name}.png`) });
    await tag.evaluate((el: Element) => el.remove());
  };
  await page.goto(base, { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForTimeout(2800);
  await snap('first');
  await page.getByText('Find my number').first().click();
  await snap('privacy');
  await page.getByLabel('Developer menu').click();
  await page.getByText('Skip quiz: random answers').click();
  await page.waitForTimeout(6000);
  await page.getByText('See my results').click();
  await snap('result');
  // Moves inside the app without a reload, which would lose the answers on the web.
  const go = (path: string) =>
    page.evaluate((p: string) => {
      window.history.pushState({}, '', p);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
  // The changes that add the most years, further down the You tab.
  await page.getByText('Changes that add the most years').first().evaluate((el: Element) => el.scrollIntoView({ block: 'start' }));
  await page.mouse.wheel(0, -60);
  await snap('improve');
  await go('/checkin');
  await snap('checkin');
  await go('/ranks');
  await snap('ranks');
  await browser.close();
}

function headlineHtml(text: string, onNight: boolean): string {
  const ink = onNight ? '#ffffff' : B.night;
  const tileBg = onNight ? B.sand : B.night;
  const tileInk = onNight ? B.night : B.sand;
  return text.replace(/\[([^\]]+)\]/, (_m, w) => `<span class="tile" style="background:${tileBg};color:${tileInk}">${w}</span>`).replace(/^/, `<div class="h" style="color:${ink}">`) + '</div>';
}

async function compose() {
  const panels = PANELS.map((p, i) => {
    const onNight = p.bg === 'night';
    const bg = onNight ? B.night : B.sand;
    const img = readFileSync(join(shots, `${p.shot}.png`)).toString('base64');
    return (
      `<div class="panel" style="left:${i * W}px;background:${bg}">` +
      headlineHtml(p.headline, onNight) +
      `<div class="phone" style="border-color:${onNight ? '#2e3266' : B.night}"><img src="data:image/png;base64,${img}"/></div>` +
      `</div>`
    );
  });
  const nunios = NUNIOS.map((v) => {
    const svg = nunioSvg(palette, v.pose).replace('<svg ', `<svg style="width:${v.w}px;height:${(v.w * 200) / 280}px" `);
    return `<div class="nunio" style="left:${v.x - v.w / 2}px;top:${v.y - (v.w * 200) / 280 / 2}px;transform:rotate(${v.rotate ?? 0}deg)${v.flip ? ' scaleX(-1)' : ''}">${svg}</div>`;
  });
  const html = `<!DOCTYPE html><html><head><style>
    @font-face{font-family:Fraunces;font-weight:900;src:url(data:font/ttf;base64,${font('900Black/Fraunces_900Black.ttf')})}
    @font-face{font-family:Fraunces;font-weight:900;font-style:italic;src:url(data:font/ttf;base64,${font('900Black_Italic/Fraunces_900Black_Italic.ttf')})}
    body{margin:0;width:${W * PANELS.length}px;height:${H}px;position:relative;overflow:hidden}
    .panel{position:absolute;top:0;width:${W}px;height:${H}px}
    .h{position:absolute;left:110px;right:110px;top:190px;font:900 128px/1.08 Fraunces;letter-spacing:-2px}
    .tile{display:inline-block;font-style:italic;padding:0 34px 10px;border-radius:36px;transform:rotate(-2deg);margin-top:14px}
    .phone{position:absolute;left:175px;top:720px;width:940px;height:2038px;border:22px solid;border-radius:120px;overflow:hidden;background:#fff;box-shadow:0 40px 90px rgba(0,0,0,.28)}
    .phone img{width:100%;height:100%;object-fit:cover;object-position:top}
    .nunio{position:absolute;filter:drop-shadow(0 18px 24px rgba(0,0,0,.25))}
  </style></head><body>${panels.join('')}${nunios.join('')}</body></html>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.setViewportSize({ width: W * PANELS.length, height: H });
  await page.evaluate(() => document.fonts.ready);
  for (let i = 0; i < PANELS.length; i++) {
    await page.screenshot({ path: join(out, `${i + 1}-${PANELS[i]!.shot}.png`), clip: { x: i * W, y: 0, width: W, height: H } });
  }
  await browser.close();
}

if (!process.argv.includes('--compose-only')) await capture();
await compose();
console.log('Store screenshots written to', out);
