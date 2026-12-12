#!/usr/bin/env python3
"""
Draws the app mark: the finished quiz progress ring, nine arcs in the
chapter colors from violet to peach, on the base color. Colors come from
packages/design/tokens.json so the icon always matches the palette.

Writes the app icon, Android adaptive icon layers, splash image and favicon
into apps/mobile/assets/images. Needs Pillow.
"""
import json
import pathlib

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOKENS = json.loads((ROOT / "packages/design/tokens.json").read_text())
OUT = ROOT / "apps/mobile/assets/images"
BASE = TOKENS["neutrals"]["base"]["hex"]
COLORS = [c["hex"] for c in TOKENS["chapters"]]
GAP_DEG = 6  # gap between neighbouring arcs
SCALE = 4  # supersampling for smooth edges


def ring(size, ring_frac, width_frac, background, mono=None):
    big = size * SCALE
    img = Image.new("RGBA", (big, big), background)
    draw = ImageDraw.Draw(img)
    radius = big * ring_frac / 2
    width = round(big * width_frac)
    box = [big / 2 - radius, big / 2 - radius, big / 2 + radius, big / 2 + radius]
    step = 360 / len(COLORS)
    for i, color in enumerate(COLORS):
        start = -90 + i * step + GAP_DEG / 2
        end = -90 + (i + 1) * step - GAP_DEG / 2
        draw.arc(box, start, end, fill=mono or color, width=width)
    return img.resize((size, size), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ring(1024, 0.62, 0.09, BASE).save(OUT / "icon.png")
    # Android adaptive icon: the system masks to the inner 66% of the foreground.
    ring(1024, 0.44, 0.065, (0, 0, 0, 0)).save(OUT / "android-icon-foreground.png")
    Image.new("RGBA", (1024, 1024), BASE).save(OUT / "android-icon-background.png")
    ring(1024, 0.44, 0.065, (0, 0, 0, 0), mono="#ffffff").save(OUT / "android-icon-monochrome.png")
    ring(512, 0.9, 0.12, (0, 0, 0, 0)).save(OUT / "splash-icon.png")
    ring(48, 0.8, 0.14, BASE).save(OUT / "favicon.png")


if __name__ == "__main__":
    main()
