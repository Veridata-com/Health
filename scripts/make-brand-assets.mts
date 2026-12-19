/**
 * Draws the brand pictures: the app icon (Nunio peeking over his shell, on
 * sun yellow), the Android adaptive icon layers, the splash image and the
 * favicon.
 *
 * Run: node --experimental-strip-types scripts/make-brand-assets.mts
 * Needs Playwright with Chromium (it renders the SVG to PNG).
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nunioSvg } from '../apps/mobile/src/brand/nunio.ts';
import { nunioIconSvg } from '../apps/mobile/src/brand/nunioIcon.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const tokens = JSON.parse(readFileSync(join(root, 'packages/design/tokens.json'), 'utf8'));
const out = join(root, 'apps/mobile/assets/images');
const night = tokens.brand.night.hex;
const palette = {
  plates: tokens.chapters.map((c: { vivid: { hex: string } }) => c.vivid.hex),
  sand: tokens.brand.sand.hex,
  sandLip: tokens.brand.sandLip.hex,
  night,
  white: '#ffffff',
};

const iconPalette = {
  sun: tokens.brand.sun.hex,
  shell: tokens.brand.shell.hex,
  plate: tokens.brand.shellPlate.hex,
  night,
  white: '#ffffff',
};
// Android shows the middle two thirds of an adaptive layer: draw the 100 grid
// there, with the shell running off the bottom edge.
const adaptive = { viewBox: '-25 -25 150 150', bleed: true };

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function shoot(name: string, svg: string, size: number, opts: { background?: string; inset?: number } = {}) {
  const inset = opts.inset ?? 0;
  await page.setViewportSize({ width: size, height: size });
  const bg = opts.background ?? 'transparent';
  await page.setContent(
    `<html><body style="margin:0;background:${bg}"><div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">` +
      svg.replace('<svg ', `<svg style="width:${size - 2 * inset}px;height:${size - 2 * inset}px" `) +
      `</div></body></html>`,
  );
  await page.screenshot({ path: join(out, `${name}.png`), omitBackground: !opts.background });
}

await shoot('icon', nunioIconSvg(iconPalette), 1024, { background: iconPalette.sun });
await shoot('android-icon-foreground', nunioIconSvg(iconPalette, { ...adaptive, background: false }), 1024);
await shoot('android-icon-background', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="${iconPalette.sun}"/></svg>`, 1024, { background: iconPalette.sun });
await shoot('android-icon-monochrome', nunioIconSvg(iconPalette, { ...adaptive, mono: '#ffffff' }), 1024);
await shoot('splash-icon', nunioSvg(palette, 'hello'), 512, { inset: 16 });
await shoot('favicon', nunioIconSvg(iconPalette), 48, { background: iconPalette.sun });
await browser.close();
console.log('Brand pictures written to', out);
