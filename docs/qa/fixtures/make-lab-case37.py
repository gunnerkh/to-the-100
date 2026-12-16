"""Draws the design case 37 lab report (docs/design/health-numbers.md, section 13) as a plain PNG for simulator runs.

Run: python3 -I docs/qa/fixtures/make-lab-case37.py   (needs Pillow; writes lab-case37.png next to this file)
Made-up values only; no real person, clinic or name.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

LINES = [
    ("TEST LABORATORY - SAMPLE REPORT", 44),
    ("Not a real report. For app testing only.", 28),
    ("", 28),
    ("Date of test: 2026-11-12", 34),
    ("", 28),
    ("Blood pressure            128/82 mmHg", 34),
    ("HbA1c                     39 mmol/mol", 34),
    ("LDL cholesterol           3.1 mmol/L", 34),
]


def font(size: int):
    for path in ("/System/Library/Fonts/Menlo.ttc", "/System/Library/Fonts/Supplemental/Courier New.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


image = Image.new("RGB", (1200, 900), "white")
draw = ImageDraw.Draw(image)
y = 80
for text, size in LINES:
    draw.text((80, y), text, fill="black", font=font(size))
    y += int(size * 1.9)
out = Path(__file__).with_name("lab-case37.png")
image.save(out)
print(out)
