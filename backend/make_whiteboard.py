"""Draws the sample 'photo' of a handwritten shop whiteboard (synthetic prop; Qwen4 really has to read it)."""
import os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sample_assets", "whiteboard_delay.jpg")
FONTS = [r"C:\Windows\Fonts\Inkfree.ttf", r"C:\Windows\Fonts\segoepr.ttf", r"C:\Windows\Fonts\comic.ttf"]
font_path = next(p for p in FONTS if os.path.exists(p))
random.seed(7)
W, H = 1600, 1000
img = Image.new("RGB", (W, H), (236, 238, 234))
d = ImageDraw.Draw(img)
d.rectangle([18, 18, W - 18, H - 18], outline=(120, 124, 128), width=14)          # frame
for _ in range(60):                                                                 # old marker smudges
    x, y = random.randint(60, W - 60), random.randint(60, H - 60)
    d.ellipse([x, y, x + random.randint(40, 220), y + random.randint(6, 30)], fill=(228, 231, 228))
def write(text, xy, size, colour, angle=0.0):
    f = ImageFont.truetype(font_path, size)
    layer = Image.new("RGBA", (W, 260), (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((10, 30), text, font=f, fill=colour)
    layer = layer.rotate(angle, resample=Image.BICUBIC, expand=False)
    img.paste(layer, xy, layer)
write("TRAILHEAD - SUPPLIER BOARD", (70, 40), 64, (30, 60, 150, 255), 0.6)
d.line([80, 172, 1040, 160], fill=(30, 60, 150), width=5)
write("Shimano brake shipment", (90, 210), 96, (20, 20, 20, 255), -1.2)
write("delayed 5 days", (90, 350), 110, (190, 30, 30, 255), 1.0)
d.line([100, 505, 760, 492], fill=(190, 30, 30), width=7)
write("0 gravel builds available", (90, 520), 88, (20, 20, 20, 255), -0.8)
write("until Monday", (90, 650), 96, (20, 20, 20, 255), 0.9)
write("- call Reyes re: ETA", (760, 800), 54, (20, 110, 60, 255), -2.0)
img = img.rotate(-1.4, resample=Image.BICUBIC, expand=False, fillcolor=(70, 72, 76)).filter(ImageFilter.GaussianBlur(0.8))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
img.save(OUT, quality=82)
print("wrote", OUT, os.path.getsize(OUT), "bytes, font", os.path.basename(font_path))
