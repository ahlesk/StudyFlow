#!/usr/bin/env python3
"""Generate StudyFlow app icons (offline, PIL only) as a lime circle with a dark 'S'."""

import os

from PIL import Image, ImageDraw, ImageFont

ACCENT = (184, 245, 102, 255)   # #b8f566
DARK = (16, 21, 10, 255)        # near-black green tint
BG = (0, 0, 0, 0)                # transparent

SIZES = [16, 24, 32, 48, 64, 128, 256, 512]

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "icons")


def find_font(size):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for c in candidates:
        if os.path.isfile(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


def render(size):
    img = Image.new("RGBA", (size, size), BG)
    draw = ImageDraw.Draw(img)

    pad = max(1, round(size * 0.04))
    draw.ellipse([pad, pad, size - pad, size - pad], fill=ACCENT)

    font_size = round(size * 0.56)
    font = find_font(font_size)

    text = "S"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (size - tw) / 2 - bbox[0]
    y = (size - th) / 2 - bbox[1]
    draw.text((x, y), text, fill=DARK, font=font)

    return img


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    imgs = {}
    for s in SIZES:
        img = render(s)
        img.save(os.path.join(OUT_DIR, "{0}.png".format(s)))
        imgs[s] = img
    imgs[256].save(os.path.join(OUT_DIR, "studyflow.ico"),
                    sizes=[(s, s) for s in (16, 32, 48, 64, 128, 256)])
    print("Icons written to", OUT_DIR)


if __name__ == "__main__":
    main()
