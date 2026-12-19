/**
 * The share card: the number, Nunio and the site address, drawn on a canvas
 * at story size so it downloads as a crisp PNG. It never shows answers.
 */
import { useState } from 'react';
import { track } from '../shared/api';
import { brand, nunioPalette, SITE_URL } from '../shared/brand';
import { nunioStill } from '../shared/Nunio';
import { ringSvg } from '@/brand/nunio';
import { ShareSnippet } from '../shared/Snippets';

const W = 1080;
const H = 1920;

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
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
  const ring = await loadSvg(ringSvg(nunioPalette));
  ctx.drawImage(ring, 96, 110, 64, 64);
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
  ctx.font = '800 50px "Nunito Variable", sans-serif';
  ctx.fillText(name ? `${name}’s habits point to about` : 'People with my habits live to about', W / 2, 1000);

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
  ctx.fillText('years', W / 2, 1430);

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
  ctx.font = '800 46px "Nunito Variable", sans-serif';
  ctx.fillText(`How long will you live? ${SITE_URL}`, W / 2, py + ph / 2 + 2);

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
      const file = new File([blob], 'my-nunio-number.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (window.matchMedia('(pointer: coarse)').matches && nav.canShare?.({ files: [file] })) {
        track('share_download', { method: 'share' });
        await navigator.share({ files: [file], text: `How long will you live? https://${SITE_URL}/?utm_source=share_card` }).catch(() => undefined);
      } else {
        track('share_download', { method: 'download' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'my-nunio-number.png';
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
        <p className="eyebrow">Share your number</p>
        <h2 id="share-title" className="display">
          Dare your friends to <em>beat</em> it
        </h2>
        <p className="share-sub">A card for your story. It shows your number, never your answers.</p>
        <label className="share-name">
          <span>Name on the card (optional)</span>
          <input className="field" value={name} maxLength={18} placeholder="Vito" onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn btn-lg btn-block" onClick={download} disabled={busy}>
          {busy ? 'Making your card…' : 'Download my share card'}
        </button>
      </div>
      <div className="share-preview">
        <ShareSnippet age={age} name={clean} />
      </div>
    </section>
  );
}
