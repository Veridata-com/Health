/**
 * The share card: the number, Nunio and the site address, drawn on a canvas
 * at story size so it downloads as a crisp PNG. It never shows answers.
 */
import { useState } from 'react';
import { track } from '../shared/api';
import { brand, SITE_URL } from '../shared/brand';
import { nunioStill } from '../shared/Nunio';
import { ShareSnippet } from '../shared/Snippets';
import { lang, S } from '../shared/i18n';

const W = 1080;
const H = 1920;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const loadSvg = (svg: string) => loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);

/** Writes one line of text, shrinking the font until it fits the width. */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, weight: number, size: number) {
  let s = size;
  ctx.font = `${weight} ${s}px "Nunito Variable", sans-serif`;
  while (s > 24 && ctx.measureText(text).width > maxWidth) {
    s -= 2;
    ctx.font = `${weight} ${s}px "Nunito Variable", sans-serif`;
  }
  ctx.fillText(text, x, y);
}

export async function drawCard(age: number, name: string): Promise<Blob> {
  await Promise.all([document.fonts.load('900 100px "Nunito Variable"'), document.fonts.load('800 100px "Baloo 2 Variable"'), document.fonts.load('800 40px "Nunito Variable"')]);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createRadialGradient(W / 2, H * 0.22, 40, W / 2, H * 0.4, H * 0.8);
  bg.addColorStop(0, '#fff3d6');
  bg.addColorStop(0.5, brand.paper);
  bg.addColorStop(1, '#efe3c8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Logo.
  const icon = await loadImage('/icon-192.png');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(96, 108, 64, 64, 15);
  ctx.clip();
  ctx.drawImage(icon, 96, 108, 64, 64);
  ctx.restore();
  ctx.fillStyle = brand.night;
  ctx.font = '800 64px "Baloo 2 Variable", "Nunito Variable", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('nunio', 182, 140);

  // Nunio.
  const nunio = await loadSvg(nunioStill('proud'));
  const nw = 760;
  ctx.drawImage(nunio, (W - nw) / 2, 330, nw, (nw * 200) / 280);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#4f5560';
  fitText(ctx, name ? S.share.cardNamed(name) : S.share.cardLabel, W / 2, 1000, W - 140, 800, 50);

  ctx.font = '900 380px "Nunito Variable", sans-serif';
  const num = String(age);
  const tilde = '~';
  const numW = ctx.measureText(num).width;
  ctx.font = '900 240px "Nunito Variable", sans-serif';
  const tW = ctx.measureText(tilde).width;
  const x0 = (W - numW - tW) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = brand.sand;
  ctx.fillText(tilde, x0, 1220);
  ctx.font = '900 380px "Nunito Variable", sans-serif';
  ctx.fillStyle = brand.night;
  ctx.fillText(num, x0 + tW, 1210);

  ctx.textAlign = 'center';
  ctx.fillStyle = brand.sandText;
  ctx.font = '900 64px "Nunito Variable", sans-serif';
  ctx.fillText(S.share.cardYears, W / 2, 1430);

  // Call to action pill.
  ctx.fillStyle = brand.night;
  const pw = 820;
  const ph = 120;
  const px = (W - pw) / 2;
  const py = 1610;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 60);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  fitText(ctx, `${S.share.cardCta} ${SITE_URL}`, W / 2, py + ph / 2 + 2, pw - 80, 800, 46);

  return new Promise((resolve) => c.toBlob((b) => resolve(b!), 'image/png'));
}

export function ShareSection({ age }: { age: number }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = name.trim().slice(0, 18);

  const download = async () => {
    setBusy(true);
    try {
      const blob = await drawCard(age, clean);
      const file = new File([blob], S.share.file, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (window.matchMedia('(pointer: coarse)').matches && nav.canShare?.({ files: [file] })) {
        track('share_download', { method: 'share' });
        await navigator.share({ files: [file], text: `${S.share.cardCta} https://${SITE_URL}${lang === 'es' ? '/es' : '/'}?utm_source=share_card` }).catch(() => undefined);
      } else {
        track('share_download', { method: 'download' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = S.share.file;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="share" aria-labelledby="share-title">
      <div className="share-copy">
        <p className="eyebrow">{S.share.eyebrow}</p>
        <h2 id="share-title" className="display">
          {S.share.titleA}
          <em>{S.share.beat}</em>
          {S.share.titleB}
        </h2>
        <p className="share-sub">{S.share.sub}</p>
        <label className="share-name">
          <span>{S.share.name}</span>
          <input className="field" value={name} maxLength={18} placeholder="Vito" onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn btn-lg btn-block" onClick={download} disabled={busy}>
          {busy ? S.share.making : S.share.download}
        </button>
      </div>
      <div className="share-preview">
        <ShareSnippet age={age} name={clean} />
      </div>
    </section>
  );
}
