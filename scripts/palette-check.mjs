#!/usr/bin/env node
/**
 * Palette check, run in the build.
 *
 * 1. Every token's hex matches its OKLCH value (within one 8-bit step).
 * 2. Every text and data color reaches the minimum contrast on the base.
 * 3. Neighbouring chapter colors stay at least the minimum CIEDE2000 apart
 *    for normal vision and simulated protan, deutan and tritan vision
 *    (Machado, Oliveira and Fernandes 2009, severity 1.0).
 *
 * Exits with code 1 on any failure.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(join(root, 'packages/design/tokens.json'), 'utf8'));

// ---------- color math ----------
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearToSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

export function oklchToLinearRgb([L, C, h]) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (lin) => lin.every((c) => c >= -1e-6 && c <= 1 + 1e-6);
const clip = (lin) => lin.map((c) => Math.min(1, Math.max(0, c)));

function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
const deltaEOK = (linA, linB) => {
  const a = linearToOklab(linA), b = linearToOklab(linB);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};

/**
 * CSS Color 4 gamut mapping (binary search on OKLCH chroma with a clip
 * tolerance of one just noticeable difference, 0.02 in OKLab). Returns
 * linear sRGB inside the gamut.
 */
export function gamutMapToLinear([L, C, h]) {
  const JND = 0.02, EPS = 0.0001;
  const origin = oklchToLinearRgb([L, C, h]);
  if (inGamut(origin)) return origin;
  let clipped = clip(origin);
  if (deltaEOK(clipped, origin) < JND) return clipped;
  let min = 0, max = C, minInGamut = true;
  while (max - min > EPS) {
    const chroma = (min + max) / 2;
    const current = oklchToLinearRgb([L, chroma, h]);
    if (minInGamut && inGamut(current)) {
      min = chroma;
      continue;
    }
    clipped = clip(current);
    const E = deltaEOK(clipped, current);
    if (E < JND) {
      if (JND - E < EPS) return clipped;
      minInGamut = false;
      min = chroma;
    } else {
      max = chroma;
    }
  }
  return clipped;
}

export function oklchToHex(oklch) {
  return (
    '#' +
    gamutMapToLinear(oklch)
      .map((c) => Math.round(Math.min(1, Math.max(0, linearToSrgb(c))) * 255).toString(16).padStart(2, '0'))
      .join('')
  );
}

const luminance = (rgb) => {
  const [r, g, b] = rgb.map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(hexA, hexB) {
  const a = luminance(hexToRgb(hexA));
  const b = luminance(hexToRgb(hexB));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const CVD = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

function simulate(hex, type) {
  const lin = hexToRgb(hex).map(srgbToLinear);
  if (type === 'normal') return lin;
  return CVD[type].map((row) => Math.min(1, Math.max(0, row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])));
}

function linearToLab([r, g, b]) {
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const Z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIEDE2000 color difference (Sharma, Wu and Dalal 2005). */
export function deltaE2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const hp = (a, b) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1p = hp(a1p, b1), h2p = hp(a2p, b2);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hbp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
    else hbp = (h1p + h2p) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad) + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.2 * Math.cos((4 * hbp - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
}

// ---------- checks ----------
const failures = [];
const base = tokens.neutrals.base.hex;
const shareTokens = Object.entries(tokens.share ?? {}).map(([id, t]) => ({ id, ...t }));
const all = [...Object.entries(tokens.neutrals).map(([id, t]) => ({ id, ...t })), ...tokens.chapters];

// Share card themes: paper with ink text, and ink text on each chapter color for the vivid theme.
for (const t of shareTokens) {
  const fromOklch = oklchToHex(t.oklch);
  const a = hexToRgb(fromOklch), b = hexToRgb(t.hex);
  const off = Math.max(...a.map((v, i) => Math.abs(v - b[i]) * 255));
  if (off > 1) failures.push(`share.${t.id}: hex ${t.hex} does not match OKLCH ${t.oklch.join(' ')} (computes ${fromOklch})`);
}
if (tokens.share) {
  for (const id of ['ink', 'inkSecondary']) {
    const c = contrast(tokens.share[id].hex, tokens.share.paper.hex);
    if (c < tokens.rules.minTextContrast) failures.push(`share.${id}: contrast ${c.toFixed(2)} on paper is below ${tokens.rules.minTextContrast}`);
  }
  for (const ch of tokens.chapters) {
    // The vivid share theme prints ink on the bright chapter colors kept for share cards.
    const c = contrast(tokens.share.ink.hex, (ch.vivid ?? ch).hex);
    if (c < tokens.rules.minTextContrast) failures.push(`share.ink: contrast ${c.toFixed(2)} on ${ch.id} is below ${tokens.rules.minTextContrast}`);
  }
}

for (const t of all) {
  const fromOklch = oklchToHex(t.oklch);
  const a = hexToRgb(fromOklch), b = hexToRgb(t.hex);
  const off = Math.max(...a.map((v, i) => Math.abs(v - b[i]) * 255));
  if (off > 1) failures.push(`${t.id}: hex ${t.hex} does not match OKLCH ${t.oklch.join(' ')} (computes ${fromOklch})`);
}

// Jobs: the label on each fill is bold and at least 17 points, so 3:1 (WCAG large text);
// job text on white and on its own tint is normal text, so the full minimum.
for (const [id, j] of Object.entries(tokens.jobs ?? {})) {
  const onFill = contrast(j.on, j.fill);
  if (onFill < 3) failures.push(`jobs.${id}: label contrast ${onFill.toFixed(2)} on its fill is below 3`);
  for (const [name, bg] of [['base', base], ['tint', j.tint]]) {
    const c = contrast(j.text, bg);
    if (c < tokens.rules.minTextContrast) failures.push(`jobs.${id}: text contrast ${c.toFixed(2)} on ${name} is below ${tokens.rules.minTextContrast}`);
  }
}

const textLike = ['textPrimary', 'textSecondary', 'textTertiary', 'signalRed'];
for (const t of all) {
  if (!textLike.includes(t.id) && !tokens.chapters.includes(t)) continue;
  const c = contrast(t.hex, base);
  if (c < tokens.rules.minTextContrast) failures.push(`${t.id}: contrast ${c.toFixed(2)} on base is below ${tokens.rules.minTextContrast}`);
}

const report = [];
for (const vision of ['normal', 'protan', 'deutan', 'tritan']) {
  let worst = Infinity;
  for (let i = 1; i < tokens.chapters.length; i++) {
    const a = tokens.chapters[i - 1], b = tokens.chapters[i];
    const d = deltaE2000(linearToLab(simulate(a.hex, vision)), linearToLab(simulate(b.hex, vision)));
    worst = Math.min(worst, d);
    if (d < tokens.rules.minNeighbourDeltaE2000) {
      failures.push(`${a.id} / ${b.id}: ${vision} CIEDE2000 ${d.toFixed(1)} is below ${tokens.rules.minNeighbourDeltaE2000}`);
    }
  }
  report.push(`${vision}: closest neighbouring pair ${worst.toFixed(1)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const t of all) console.log(`${t.id.padEnd(14)} ${t.hex}  contrast ${contrast(t.hex, base).toFixed(1)}`);
  for (const line of report) console.log(line);
  if (failures.length) {
    console.error(`\nPalette check failed:\n${failures.map((f) => `  ${f}`).join('\n')}`);
    process.exit(1);
  }
  console.log('\nPalette check passed.');
}
