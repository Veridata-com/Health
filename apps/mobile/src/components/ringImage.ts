/**
 * The full spectrum ring drawn to a PNG, for share cards. An image is
 * captured the same way on every platform, unlike a live GPU canvas.
 */
import { PaintStyle, Skia, StrokeCap } from '@shopify/react-native-skia';
import { chapterColors, chapterOrder } from '@/theme';
import { ICON_GRID, SPRITES } from './iconPaths';
import type { IconName } from './iconPaths';
import { spriteLayers } from './pixel/layers';

const GAP_DEG = 6;

/** The ring in the chapter colors, or in one color when `mono` is given. */
export function ringImage(size: number, stroke: number, mono?: string): string | null {
  const surface = Skia.Surface.Make(size, size);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  const r = (size - stroke) / 2;
  const c = size / 2;
  const step = 360 / chapterOrder.length;
  const oval = { x: c - r, y: c - r, width: 2 * r, height: 2 * r };
  chapterOrder.forEach((id, i) => {
    const paint = Skia.Paint();
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Butt);
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(mono ?? chapterColors[id]));
    const path = Skia.PathBuilder.Make().addArc(oval, -90 + i * step + GAP_DEG / 2, step - GAP_DEG).build();
    canvas.drawPath(path, paint);
  });
  surface.flush();
  return `data:image/png;base64,${surface.makeImageSnapshot().encodeToBase64()}`;
}

/** One pixel icon drawn to a PNG, for share cards, which cannot capture a live canvas. */
export function iconImage(name: IconName, size: number, color: string): string | null {
  const surface = Skia.Surface.Make(size, size);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.scale(size / ICON_GRID, size / ICON_GRID);
  for (const l of spriteLayers(SPRITES[name], { '#': 'solid', '+': 'soft' })) {
    const path = Skia.Path.MakeFromSVGString(l.d);
    if (!path) continue;
    const paint = Skia.Paint();
    paint.setAntiAlias(false);
    paint.setColor(Skia.Color(color));
    if (l.color === 'soft') paint.setAlphaf(0.3);
    canvas.drawPath(path, paint);
  }
  surface.flush();
  return `data:image/png;base64,${surface.makeImageSnapshot().encodeToBase64()}`;
}
