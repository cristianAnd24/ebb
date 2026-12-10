"""Draws the app icons: a white drop, a third full, on Ebb's deep cyan.

    python tools/make_icons.py

Ebb's brand is #0e7490 (Projects/design.md, section 2.4), so the icon is too.
iOS masks the apple-touch-icon itself, so every icon is a full, opaque square
with no rounded corners. The maskable icon shrinks the motif into the central
safe zone (80% circle) that Android crops to.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent
TOP, BOTTOM = (21, 137, 166), (11, 98, 122)  # around #0e7490
LEVEL = (127, 196, 211)                       # the brand at 42% over white
SCALE = 4

# On a 512 grid: a drop is a circle with a point above it, the sides tangent to the circle.
CENTRE, R, TIP = (256, 300), 132, (256, 76)
WAVE_Y, WAVE_AMP = 318, 16


def gradient(size):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        t = y / (size - 1)
        c = tuple(round(a + (b - a) * t) for a, b in zip(TOP, BOTTOM))
        for x in range(size):
            px[x, y] = c
    return img


def drop_points(at, rad):
    cx, cy = CENTRE
    d = cy - TIP[1]
    theta = math.acos(R / d)              # angle from straight up to each tangent point
    a0, a1 = -math.pi / 2 + theta, 3 * math.pi / 2 - theta
    pts = [at(TIP)]
    steps = 120
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        pts.append(at((cx + R * math.cos(a), cy + R * math.sin(a))))
    return pts


def icon(size, motif=1.0):
    big = size * SCALE
    k = big / 512
    at = lambda p: ((256 + (p[0] - 256) * motif) * k, (256 + (p[1] - 256) * motif) * k)

    drop = Image.new("L", (big, big), 0)
    ImageDraw.Draw(drop).polygon(drop_points(at, None), fill=255)

    # the level: everything under a gentle wave, inside the drop
    wave = Image.new("L", (big, big), 0)
    pts = []
    for i in range(201):
        x = 100 + 312 * i / 200
        y = WAVE_Y + WAVE_AMP * math.sin((x - 100) / 312 * 2 * math.pi * 1.5)
        pts.append(at((x, y)))
    pts += [at((412, 470)), at((100, 470))]
    ImageDraw.Draw(wave).polygon(pts, fill=255)
    level = Image.composite(wave, Image.new("L", (big, big), 0), drop)

    img = gradient(big)
    img.paste((255, 255, 255), (0, 0), drop)
    img.paste(LEVEL, (0, 0), level)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    icon(180).save(OUT / "apple-touch-icon.png")
    icon(192).save(OUT / "icon-192.png")
    icon(512).save(OUT / "icon-512.png")
    icon(512, 0.8).save(OUT / "icon-512-maskable.png")
    print("icons written to", OUT)
