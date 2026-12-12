/**
 * The full spectrum ring drawn to a PNG, for share cards. An image is
 * captured the same way on every platform, unlike a live GPU canvas.
 */
import { PaintStyle, Skia, StrokeCap } from '@shopify/react-native-skia';
import { chapterColors, chapterOrder } from '@/theme';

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
