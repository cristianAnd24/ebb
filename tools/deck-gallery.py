"""The deck pictures of one iteration as two images: every screen, and six for a single slide.

    python Ebb/tools/deck-gallery.py Ebb/deck/iteration-4 "Ebb, iteration 4"

Writes <folder>-all-screens.png and <folder>-highlights.png next to the folder.
"""
import pathlib, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
D = pathlib.Path(sys.argv[1])
FONT = "C:/Windows/Fonts/segoeui.ttf"; BOLD = "C:/Windows/Fonts/seguisb.ttf"
CAP = {"01-welcome":"Welcome","02-question":"One question a screen","03-water-pill":"Water pill and dose","04-fluid-limit":"Fluid limit",
"05-clip-setup":"Set up Ebb Clip","06-clip-found":"Pairing","07-clip-ready":"Clip ready","08-today":"Today",
"09-today-detail":"Tap a visit","10-today-dose-and-limit":"Dose response, limit","11-add-drink":"Add a drink","12-add-visit":"Add a visit",
"13-add-timed":"Timed, away from home","14-edit-clip-visit":"A clip visit: Not me","15-trends":"Trends, 7 days","16-trends-30-days":"Trends, 30 days",
"17-after-each-dose":"What each dose did","18-care-team":"Care team","19-report":"Report preview","20-settings":"Settings",
"21-clip":"The clip","22-today-dark":"Dark mode","23-trends-dark":"Trends, dark","24-first-day":"First day, no clip"}
def card(path, w):
    im = Image.open(path).convert("RGB"); h = round(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w-1, h-1], radius=round(w*0.11), fill=255)
    return im, m
def gallery(names, cols, w, out, title=None):
    gap, capH, pad = 36, 54, 60
    sample = Image.open(D / f"{names[0]}.png"); h = round(sample.height * w / sample.width)
    rows = (len(names) + cols - 1) // cols
    top = 110 if title else pad
    W = pad*2 + cols*w + (cols-1)*gap; H = top + rows*(h+capH) + (rows-1)*gap + pad
    bg = Image.new("RGB", (W, H), (242, 242, 247)); d = ImageDraw.Draw(bg)
    if title: d.text((pad, 34), title, font=ImageFont.truetype(BOLD, 40), fill=(24, 24, 27))
    f = ImageFont.truetype(FONT, 26)
    for i, n in enumerate(names):
        x = pad + (i % cols)*(w+gap); y = top + (i // cols)*(h+capH+gap)
        im, m = card(D / f"{n}.png", w)
        sh = Image.new("L", (w+40, h+40), 0); ImageDraw.Draw(sh).rounded_rectangle([20, 24, w+19, h+19], radius=round(w*0.11), fill=70)
        sh = sh.filter(ImageFilter.GaussianBlur(12)); bg.paste((200, 200, 208), (x-20, y-20), sh)
        bg.paste(im, (x, y), m)
        d.text((x + w/2, y + h + 14), CAP.get(n, n), font=f, fill=(95, 95, 104), anchor="mt")
    bg.save(out); print(out, bg.size)
allnames = sorted(p.stem for p in D.glob("*.png"))
title = sys.argv[2] if len(sys.argv) > 2 else f"Ebb, {D.name.replace('-', ' ')}"
gallery(allnames, 8, 360, D.parent / f"ebb-{D.name}-all-screens.png", f"{title}: every screen")
gallery(["01-welcome","07-clip-ready","08-today","12-add-visit","15-trends","19-report"], 6, 420, D.parent / f"ebb-{D.name}-highlights.png")
