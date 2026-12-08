import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ART = Path(r"C:\Users\MyPC\.gemini\antigravity\brain\8d3f5202-b9c6-4de9-96b8-4a044c18c613")
ROOT = Path(r"G:\kaigopass-ai")

icon_src = ART / "brand_icon_v3_1796756583499.jpg"
hero_src = ART / "hero_banner_1796756508588.jpg"
cover_src = ART / "social_cover_1796756510390.jpg"

pub_icons = ROOT / "public" / "icons"
pub_assets = ROOT / "public" / "assets"
mkt_assets = ROOT / "marketing" / "assets"
for d in (pub_icons, pub_assets, mkt_assets):
    d.mkdir(parents=True, exist_ok=True)

# 1. Square Brand Icon -> PWA icons + Social Avatars
im_icon = Image.open(icon_src).convert("RGB")
w, h = im_icon.size
side = min(w, h)
im_sq = im_icon.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))

for sz, fname in [
    (32, "favicon-32.png"),
    (180, "apple-touch-icon.png"),
    (192, "icon-192.png"),
    (512, "icon-512.png"),
]:
    im_sq.resize((sz, sz), Image.LANCZOS).save(pub_icons / fname, "PNG", optimize=True)

# Admin PWA icon variant: subtle crisp brushed-gold outer frame so Founder distinguishes Admin vs Student app on phone
admin_base = im_sq.resize((512, 512), Image.LANCZOS).copy()
draw = ImageDraw.Draw(admin_base)
for b in range(18):
    draw.rectangle([b, b, 511 - b, 511 - b], outline=(234, 179, 84))
# Small crisp gold corner dot
draw.rectangle([380, 36, 476, 86], fill=(234, 179, 84))
try:
    f_adm = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 24)
except Exception:
    f_adm = ImageFont.load_default()
draw.text((394, 47), "ADM", fill=(7, 11, 20), font=f_adm)
admin_base.save(pub_icons / "admin-icon-512.png", "PNG", optimize=True)
admin_base.resize((192, 192), Image.LANCZOS).save(pub_icons / "admin-icon-192.png", "PNG", optimize=True)
admin_base.resize((180, 180), Image.LANCZOS).save(pub_icons / "admin-apple-touch-icon.png", "PNG", optimize=True)

# Social avatars (1080x1080)
im_sq.resize((1080, 1080), Image.LANCZOS).save(mkt_assets / "avatar-kaigopass.png", "PNG", optimize=True)

# 2. Hero & Social Cover optimized WebP/JPG for website
im_hero = Image.open(hero_src).convert("RGB")
im_hero.resize((1600, 900), Image.LANCZOS).save(pub_assets / "hero-banner.webp", "WEBP", quality=86)
im_hero.resize((1600, 900), Image.LANCZOS).save(pub_assets / "hero-banner.jpg", "JPEG", quality=86)

im_cover = Image.open(cover_src).convert("RGB")
im_cover.resize((1600, 900), Image.LANCZOS).save(pub_assets / "social-cover.webp", "WEBP", quality=86)

# 3. Facebook Cover (1640x924) with crisp clean editorial English typography (clean negative space, zero emojis!)
fb_cover = im_cover.resize((1640, 924), Image.LANCZOS).copy()
# Soft localized left gradient scrim for ultra-clean legibility
scrim = Image.new("RGBA", fb_cover.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(scrim)
for x in range(1050):
    alpha = int(195 * (1 - x / 1050) ** 1.35)
    sd.line([(x, 0), (x, 924)], fill=(7, 11, 20, alpha))
fb_rgba = Image.alpha_composite(fb_cover.convert("RGBA"), scrim)
fd = ImageDraw.Draw(fb_rgba)

# Place crisp mini emblem on top-left
emblem = im_sq.resize((112, 112), Image.LANCZOS).convert("RGBA")
fb_rgba.paste(emblem, (110, 190), emblem)

try:
    f_title = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 92)
    f_sub = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 40)
    f_tag = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 30)
except Exception:
    f_title = f_sub = f_tag = ImageFont.load_default()

fd.text((248, 196), "KaigoPass AI", fill=(242, 245, 250, 255), font=f_title)
fd.text((112, 348), "Japan SSW CBT Simulator & Keigo Interview Dojo", fill=(234, 179, 84, 255), font=f_sub)
fd.text((112, 420), "Nursing Care (Kaigo)  |  Food Service  |  Food Mfg  |  JFT-Basic", fill=(180, 196, 220, 255), font=f_tag)
# Thin crimson accent rule
fd.rectangle([112, 492, 340, 498], fill=(230, 72, 96, 255))
fd.text((112, 530), "Free 15-Minute Diagnostic  |  Burmese Explanations  |  Android & iOS App", fill=(242, 245, 250, 235), font=f_tag)
fd.text((112, 600), "sleeperbuilddev.github.io/kaigopass-ai", fill=(34, 197, 155, 255), font=f_tag)

fb_rgba.convert("RGB").save(mkt_assets / "fb-cover-kaigopass.png", "PNG", optimize=True)
print("ALL_ASSETS_GENERATED_OK")
