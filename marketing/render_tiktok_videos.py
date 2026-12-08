#!/usr/bin/env python3
r"""
KaigoPass AI — Faceless Vertical TikTok/Reels Quiz Video Renderer (1080x1920, 30fps)

Produces 3 ready-to-upload MP4 videos in G:\kaigopass-ai\marketing\videos\:
  1. tiktok_01_kaigo_dementia.mp4
  2. tiktok_02_kaigo_mobility.mp4
  3. tiktok_03_food_haccp.mp4

Pipeline:
  - Authentic Japanese Prometric reading via edge_tts (ja-JP-NanamiNeural)
  - Crisp Burmese hook, explanation & CTA via edge_tts (my-MM-NilarNeural)
  - HarfBuzz-shaped Myanmar Unicode (MM Khyay / MM Sanpya / MM Padauk WOFF2) +
    Japanese Kanji/Furigana (<ruby>) slides rendered at 1080x1920 via headless Chrome
  - 30fps PIL/Pillow compositor adding smooth transitions, animated Torii crimson
    (#E64860) countdown bar + numeric timer, Imperial gold (#EAB354) reveal glow,
    and continuous timeline hairline
  - Synthesized studio clock-tick, gold chime, and subtle midnight pad mixed cleanly
    and encoded via FFmpeg (H.264 yuv420p + AAC 192k, faststart)

Strictly ZERO emojis and ZERO faces.
"""

import asyncio
import base64
import math
import os
import shutil
import struct
import subprocess
import tempfile
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import List, Tuple

import edge_tts
from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
ROOT = Path(r"G:\kaigopass-ai")
FONTS_DIR = ROOT / "public" / "fonts"
ASSETS_DIR = ROOT / "marketing" / "assets"
OUT_DIR = ROOT / "marketing" / "videos"
FFMPEG_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffmpeg.exe")
CHROME_EXE = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")

W, H = 1080, 1920
FPS = 30
SAMPLE_RATE = 48000

# Brand Palette ("Kyoto Precision / Midnight Exam Desk")
BG_VOID = (7, 11, 20)
CRIMSON = (230, 72, 96)
CRIMSON_BRIGHT = (255, 110, 132)
GOLD = (234, 179, 84)
JADE = (34, 197, 155)
INK_WHITE = (242, 245, 250)
INK_MUTED = (147, 163, 188)

VOICE_JA = "ja-JP-NanamiNeural"
VOICE_MY = "my-MM-NilarNeural"


@dataclass
class QuizVideoSpec:
    filename: str
    sector_badge: str
    code_badge: str
    hook_kicker: str
    hook_my: str
    hook_sub_jp: str
    hook_vo_my: str
    question_ruby_html: str
    question_my: str
    question_vo_ja: str
    options: List[Tuple[str, str, str]]  # (letter, jp_html, my_short)
    correct_index: int
    reveal_badge_my: str
    explanation_my_card: str
    key_kanji_jp: str
    key_kanji_reading: str
    key_kanji_my: str
    explain_vo_my: str
    cta_vo_my: str


VIDEOS: List[QuizVideoSpec] = [
    QuizVideoSpec(
        filename="tiktok_01_kaigo_dementia.mp4",
        sector_badge="KAIGO SKILLS",
        code_badge="KS-03 // DEMENTIA CARE",
        hook_kicker="PROMETRIC SSW EXAM TRAP",
        hook_my="ခိုင်းဂိုးစာမေးပွဲဖြေသူ ၁၀ ယောက်မှာ<br><span class='gold'>၈ ယောက် မှားတတ်တဲ့</span> မေးခွန်း",
        hook_sub_jp="介護技能評価試験 — 認知症ケア",
        hook_vo_my="ခိုင်းဂိုးစာမေးပွဲဖြေသူ ၁၀ ယောက်မှာ ၈ ယောက် မှားတတ်တဲ့ မေးခွန်းပါ။",
        question_ruby_html=(
            "<ruby>認知症<rt>にんちしょう</rt></ruby>のある<ruby>利用者<rt>りようしゃ</rt></ruby>が"
            "<ruby>夕方<rt>ゆうがた</rt></ruby>になると「<ruby>家<rt>いえ</rt></ruby>に<ruby>帰<rt>かえ</rt></ruby>ります」"
            "と<ruby>言<rt>い</rt></ruby>って<ruby>落<rt>お</rt></ruby>ち<ruby>着<rt>つ</rt></ruby>かなくなった。"
            "<ruby>最<rt>もっと</rt></ruby>も<ruby>適切<rt>てきせつ</rt></ruby>な<ruby>対応<rt>たいおう</rt></ruby>はどれですか。"
        ),
        question_my="မှတ်ဉာဏ်ချို့ယွင်းရောဂါရှိသူ ညနေခင်းတွင် 「အိမ်ပြန်မယ်」 ဟုပြောကာ စိတ်မငြိမ်ဖြစ်လာပါက အသင့်လျော်ဆုံးတုံ့ပြန်မှုမှာ —",
        question_vo_ja="認知症のある利用者が夕方になると、家に帰りますと言って落ち着かなくなった。最も適切な対応はどれですか。",
        options=[
            (
                "A",
                "「おうちが恋しいのですね」と気持ちを受け止め、お茶などで安心感を与える。",
                "ခံစားချက်ကို နားလည်လက်ခံပေးပြီး လက်ဖက်ရည်နွေးတိုက်ကာ စိတ်အေးချမ်းမှုပေးသည်။",
            ),
            (
                "B",
                "「ここは施設なので帰れません」と強い口調で事実を説明する。",
                "「ဒီနေရာက ဂေဟာမို့ ပြန်မရဘူး」 ဟု လေသံမာမာဖြင့် ငြင်းဆိုရှင်းပြသည်။",
            ),
            (
                "C",
                "外へ出ないよう、黙って出入口の鍵を閉めて自室に閉じ込める。",
                "အပြင်မထွက်စေရန် ဘာမှမပြောဘဲ တံခါးသော့ခတ်၍ အခန်းထဲ ပိတ်ထားသည်။",
            ),
            (
                "D",
                "「そんなことを言わないで」と注意し、話題を無視して離れる。",
                "「အဲဒီလို မပြောပါနဲ့」 ဟု သတိပေးပြီး လျစ်လျူရှု၍ ထွက်သွားသည်။",
            ),
        ],
        correct_index=0,
        reveal_badge_my="အဖြေမှန် — A (受容・共感)",
        explanation_my_card=(
            "မှတ်ဉာဏ်ချို့ယွင်းသူ၏ ခံစားချက်ကို ငြင်းပယ်ခြင်းမပြုဘဲ နားလည်လက်ခံ (受容) ပြီး "
            "စိတ်အေးချမ်းရာသို့ ညင်သာစွာ အာရုံပြောင်းပေးရမည်။ သော့ခတ်ခြင်းသည် တရားမဝင် 身体拘束 ဖြစ်သည်။"
        ),
        key_kanji_jp="帰宅願望 ・ 受容",
        key_kanji_reading="きたくがんぼう ・ じゅよう",
        key_kanji_my="အိမ်ပြန်လိုစိတ် ・ ခံစားချက်ကို လက်ခံနားလည်ပေးခြင်း",
        explain_vo_my="အဖြေမှန်က A ပါ။ ခံစားချက်ကို နားလည်လက်ခံပြီး စိတ်အေးချမ်းအောင် အာရုံပြောင်းပေးရပါမယ်။",
        cta_vo_my="Bio Link မှာ အခမဲ့ စမ်းဖြေပါ။",
    ),
    QuizVideoSpec(
        filename="tiktok_02_kaigo_mobility.mp4",
        sector_badge="KAIGO SKILLS",
        code_badge="KS-02 // BODY MECHANICS",
        hook_kicker="PROMETRIC SSW MUST-KNOW",
        hook_my="ခါးနာကာကွယ်တဲ့ Body Mechanics —<br><span class='gold'>ဒီ ၁ ချက်မသိရင်</span> စာမေးပွဲမှာ မှားမယ်",
        hook_sub_jp="介護技能評価試験 — ボディメカニクス",
        hook_vo_my="ခိုင်းဂိုး ခါးနာကာကွယ်ရေး Body Mechanics မေးခွန်းကို ဖြေကြည့်ပါ။",
        question_ruby_html=(
            "ボディメカニクスを<ruby>活用<rt>かつよう</rt></ruby>した"
            "<ruby>腰痛予防<rt>ようつうよぼう</rt></ruby>の<ruby>姿勢<rt>しせい</rt></ruby>として、"
            "<ruby>正<rt>ただ</rt></ruby>しいものを１つ<ruby>選<rt>えら</rt></ruby>びなさい。"
        ),
        question_my="Body Mechanics ကို အသုံးချ၍ ခါးနာခြင်းမှ ကာကွယ်သည့် ကိုယ်နေဟန်ထားအဖြစ် မှန်ကန်သောတစ်ခုမှာ —",
        question_vo_ja="ボディメカニクスを活用した腰痛予防の姿勢として、正しいものを１つ選びなさい。",
        options=[
            (
                "A",
                "両足を閉じて立ち、支持基底面を狭くする。",
                "ခြေထောက်နှစ်ဖက် စုရပ်၍ ထောက်ကန်ဧရိယာကို ကျဉ်းအောင်ထားသည်။",
            ),
            (
                "B",
                "膝を伸ばしたまま、腰を深く曲げて持ち上げる。",
                "ဒူးကို ဖြောင့်ထားလျက် ခါးကို နက်နက်ကုန်း၍ မတင်သည်။",
            ),
            (
                "C",
                "足を前後に広く開き、膝を曲げて重心を低くする。",
                "ခြေထောက်ကို ရှေ့နောက်ကျယ်ကျယ်ချဲပြီး ဒူးကွေး၍ ဆွဲငင်အားဗဟိုကို နိမ့်ထားသည်။",
            ),
            (
                "D",
                "利用者との距離を離して、腕の力だけで支える。",
                "စောင့်ရှောက်ခံရသူနှင့် ခပ်ဝေးဝေးနေပြီး လက်မောင်းအားသက်သက်ဖြင့် မသည်။",
            ),
        ],
        correct_index=2,
        reveal_badge_my="အဖြေမှန် — C (支持基底面 + 低重心)",
        explanation_my_card=(
            "ခြေထောက်ကို ရှေ့နောက်ချဲခြင်းဖြင့် ထောက်ကန်ဧရိယာ (支持基底面) ကို ကျယ်စေပြီး "
            "ဒူးကွေးကာ ဆွဲငင်အားဗဟို (重心) ကို နိမ့်ထားမှသာ ခါးရိုးပေါ် ဝန်အားမကျဘဲ ဘေးကင်းမည်။"
        ),
        key_kanji_jp="支持基底面 ・ 重心",
        key_kanji_reading="しじきていめん ・ じゅうしん",
        key_kanji_my="ထောက်ကန်ကြမ်းပြင်ဧရိယာ ・ ဆွဲငင်အားဗဟိုချက်",
        explain_vo_my="အဖြေမှန်က C ပါ။ ခြေထောက်ကျယ်ကျယ်ချဲပြီး ဒူးကွေးကာ ဆွဲငင်အားဗဟိုကို နိမ့်ထားရပါမယ်။",
        cta_vo_my="Bio Link မှာ အခမဲ့ စမ်းဖြေပါ။",
    ),
    QuizVideoSpec(
        filename="tiktok_03_food_haccp.mp4",
        sector_badge="FOOD SERVICE SSW",
        code_badge="FS-03 // HACCP HYGIENE",
        hook_kicker="FOOD SSW EXAM TRAP",
        hook_my="ဂျပန်စားသောက်ဆိုင် SSW စာမေးပွဲ<br><span class='gold'>အမေးအများဆုံး</span> အပူချိန်ထောင်ချောက်",
        hook_sub_jp="外食業特定技能1号 — HACCP 衛生管理",
        hook_vo_my="ဂျပန်စားသောက်ဆိုင် SSW အမေးအများဆုံး HACCP အပူချိန်မေးခွန်းပါ။",
        question_ruby_html=(
            "<ruby>食中毒菌<rt>しょくちゅうどくきん</rt></ruby>が<ruby>最<rt>もっと</rt></ruby>も"
            "<ruby>増<rt>ふ</rt></ruby>えやすい「<ruby>危険温度帯<rt>きけんおんどたい</rt></ruby>」は"
            "おおよそ<ruby>何度<rt>なんど</rt></ruby>から<ruby>何度<rt>なんど</rt></ruby>ですか。"
        ),
        question_my="အစာအဆိပ်သင့်ဘက်တီးရီးယားများ အပွားမြန်ဆုံး အန္တရာယ်အပူချိန်ဇုန် (危険温度帯) မှာ မည်မျှအတွင်းနည်း —",
        question_vo_ja="食中毒菌が最も増えやすい危険温度帯は、おおよそ何度から何度ですか。",
        options=[
            ("A", "マイナス18℃ から 0℃", "အနုတ် ၁၈ ဒီဂရီ မှ ၀ ဒီဂရီစင်တီဂရိတ်"),
            ("B", "0℃ から 10℃", "၀ ဒီဂရီ မှ ၁၀ ဒီဂရီစင်တီဂရိတ်"),
            ("C", "10℃ から 60℃", "၁၀ ဒီဂရီ မှ ၆၀ ဒီဂရီစင်တီဂရိတ်"),
            ("D", "75℃ から 100℃", "၇၅ ဒီဂရီ မှ ၁၀၀ ဒီဂရီစင်တီဂရိတ်"),
        ],
        correct_index=2,
        reveal_badge_my="အဖြေမှန် — C (10℃ 〜 60℃)",
        explanation_my_card=(
            "ဘက်တီးရီးယားများသည် 10℃ မှ 60℃ အတွင်း (အထူးသဖြင့် 30℃ - 40℃) အလွန်လျင်မြန်စွာ ပွားများသည်။ "
            "အအေးစာကို 10℃ အောက်နှင့် အပူစာကို 65℃ အထက်တွင် ထိန်းသိမ်းရမည်။"
        ),
        key_kanji_jp="危険温度帯 ・ 温度管理",
        key_kanji_reading="きけんおんどたい ・ おんどかんり",
        key_kanji_my="အန္တရာယ်အပူချိန်ဇုန် ・ အပူချိန်ထိန်းသိမ်းစီမံခြင်း",
        explain_vo_my="အဖြေမှန်က C ၁၀ မှ ၆၀ ဒီဂရီပါ။ အအေးစာ ၁၀ အောက်၊ အပူစာ ၆၅ အထက် ထိန်းရပါမယ်။",
        cta_vo_my="Bio Link မှာ အခမဲ့ စမ်းဖြေပါ။",
    ),
]


# ---------------------------------------------------------------------------
# Resource Encoding Helpers
# ---------------------------------------------------------------------------
def b64_file(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode("ascii")


def build_shared_css() -> str:
    f_khyay = b64_file(FONTS_DIR / "myanmarkhyay.woff2")
    f_sanpya = b64_file(FONTS_DIR / "myanmarsanpya.woff2")
    f_padauk_r = b64_file(FONTS_DIR / "padauk-regular.woff2")
    f_padauk_b = b64_file(FONTS_DIR / "padauk-bold.woff2")
    return f"""
    @font-face {{
      font-family: 'MM Khyay';
      src: url(data:font/woff2;base64,{f_khyay}) format('woff2');
      font-weight: 400 800;
    }}
    @font-face {{
      font-family: 'MM Sanpya';
      src: url(data:font/woff2;base64,{f_sanpya}) format('woff2');
      font-weight: 400 800;
    }}
    @font-face {{
      font-family: 'MM Padauk';
      src: url(data:font/woff2;base64,{f_padauk_r}) format('woff2');
      font-weight: 400;
    }}
    @font-face {{
      font-family: 'MM Padauk';
      src: url(data:font/woff2;base64,{f_padauk_b}) format('woff2');
      font-weight: 700;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
      width: 1080px;
      height: 1920px;
      overflow: hidden;
      background:
        radial-gradient(ellipse 85% 42% at 82% 6%, rgba(230, 72, 96, 0.22), transparent 62%),
        radial-gradient(ellipse 70% 38% at 14% 24%, rgba(34, 197, 155, 0.13), transparent 58%),
        radial-gradient(ellipse 85% 46% at 50% 94%, rgba(234, 179, 84, 0.14), transparent 64%),
        #070B14;
      color: #F2F5FA;
      font-family: 'MM Padauk', 'Yu Gothic', 'Meiryo', sans-serif;
      position: relative;
    }}
    .grid-overlay {{
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(148, 163, 184, 0.045) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148, 163, 184, 0.045) 1px, transparent 1px);
      background-size: 54px 54px;
      pointer-events: none;
    }}
    .stage {{
      position: relative;
      z-index: 2;
      width: 1080px;
      height: 1920px;
      padding: 138px 66px 210px 66px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }}
    .brand-top {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      margin-bottom: 24px;
    }}
    .brand-id {{
      display: flex;
      align-items: center;
      gap: 16px;
    }}
    .crest-sm {{
      width: 60px;
      height: 60px;
      border-radius: 16px;
      border: 1.5px solid rgba(230, 72, 96, 0.55);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
    }}
    .brand-title {{
      font-family: 'Segoe UI', 'Yu Gothic', sans-serif;
      font-size: 30px;
      font-weight: 800;
      color: #F2F5FA;
      letter-spacing: 0.4px;
    }}
    .brand-sub {{
      font-family: 'Segoe UI', sans-serif;
      font-size: 18px;
      font-weight: 600;
      color: #93A3BC;
      letter-spacing: 1.1px;
    }}
    .sector-pill {{
      font-family: 'Segoe UI', sans-serif;
      font-size: 20px;
      font-weight: 700;
      color: #EAB354;
      background: rgba(234, 179, 84, 0.12);
      border: 1.5px solid rgba(234, 179, 84, 0.42);
      padding: 10px 20px;
      border-radius: 999px;
      letter-spacing: 0.9px;
      white-space: nowrap;
    }}
    .my-display {{
      font-family: 'MM Khyay', 'MM Sanpya', 'MM Padauk', sans-serif;
      letter-spacing: 0 !important;
      line-height: 1.58;
    }}
    .my-heading {{
      font-family: 'MM Sanpya', 'MM Padauk', sans-serif;
      letter-spacing: 0 !important;
      line-height: 1.60;
    }}
    .my-body {{
      font-family: 'MM Padauk', sans-serif;
      letter-spacing: 0 !important;
      line-height: 1.68;
    }}
    .jp-text {{
      font-family: 'Yu Gothic', 'Meiryo', sans-serif;
      font-weight: 700;
      line-height: 1.72;
    }}
    ruby rt {{
      font-size: 0.46em;
      font-weight: 600;
      color: #EAB354;
      letter-spacing: 0.3px;
    }}
    .gold {{ color: #EAB354; }}
    .crimson {{ color: #E64860; }}
    .jade {{ color: #22C59B; }}
    .footer-bar {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 20px 26px;
      border-radius: 20px;
      background: rgba(14, 21, 37, 0.92);
      border: 1.5px solid rgba(148, 163, 184, 0.22);
      margin-top: 20px;
    }}
    .footer-left {{
      display: flex;
      align-items: center;
      gap: 14px;
    }}
    .footer-url {{
      font-family: 'Segoe UI', sans-serif;
      font-size: 22px;
      font-weight: 700;
      color: #F2F5FA;
    }}
    .footer-tag {{
      font-family: 'Segoe UI', sans-serif;
      font-size: 18px;
      font-weight: 700;
      color: #22C59B;
      background: rgba(34, 197, 155, 0.12);
      border: 1px solid rgba(34, 197, 155, 0.38);
      padding: 8px 16px;
      border-radius: 999px;
      white-space: nowrap;
    }}
    """


def render_html_to_png(html_content: str, out_png: Path, work_dir: Path) -> None:
    html_file = work_dir / f"{out_png.stem}.html"
    profile_dir = work_dir / f"profile_{out_png.stem}"
    html_file.write_text(html_content, encoding="utf-8")
    url = "file:///" + str(html_file).replace("\\", "/")
    cmd = [
        str(CHROME_EXE),
        "--headless=new",
        f"--user-data-dir={profile_dir}",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        "--window-size=1080,1920",
        "--virtual-time-budget=2500",
        f"--screenshot={out_png}",
        url,
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
    shutil.rmtree(profile_dir, ignore_errors=True)
    if not out_png.exists() or out_png.stat().st_size < 10_000:
        raise RuntimeError(f"Failed to render crisp slide PNG: {out_png}")


# ---------------------------------------------------------------------------
# Slide HTML Builders (Hook, Question, Reveal, CTA)
# ---------------------------------------------------------------------------
def build_hook_html(spec: QuizVideoSpec, css: str, crest_b64: str) -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>{css}
  .hook-wrap {{
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 34px;
  }}
  .kicker {{
    display: inline-flex;
    align-items: center;
    gap: 14px;
    align-self: flex-start;
    padding: 14px 28px;
    border-radius: 999px;
    background: rgba(230, 72, 96, 0.16);
    border: 2px solid #E64860;
    font-family: 'Segoe UI', sans-serif;
    font-size: 24px;
    font-weight: 800;
    color: #FF8093;
    letter-spacing: 1.8px;
  }}
  .kicker-dot {{
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #E64860;
    box-shadow: 0 0 18px #E64860;
  }}
  .hook-card {{
    background: linear-gradient(180deg, rgba(21, 31, 53, 0.88) 0%, rgba(14, 21, 37, 0.96) 100%);
    border: 2px solid rgba(230, 72, 96, 0.45);
    border-radius: 34px;
    padding: 58px 48px;
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.55);
    position: relative;
  }}
  .accent-bar {{
    width: 112px;
    height: 8px;
    border-radius: 999px;
    background: linear-gradient(90deg, #E64860, #EAB354);
    margin-bottom: 34px;
  }}
  .hook-title {{
    font-size: 62px;
    font-weight: 700;
    color: #F2F5FA;
    margin-bottom: 34px;
  }}
  .hook-sub {{
    font-size: 32px;
    color: #CBD5E1;
    padding-top: 26px;
    border-top: 1.5px solid rgba(148, 163, 184, 0.22);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }}
  .hook-code {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 22px;
    font-weight: 700;
    color: #22C59B;
    letter-spacing: 1px;
  }}
  .meta-row {{
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }}
  .meta-box {{
    background: rgba(14, 21, 37, 0.86);
    border: 1.5px solid rgba(148, 163, 184, 0.18);
    border-radius: 22px;
    padding: 24px 20px;
    text-align: center;
  }}
  .meta-val {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 32px;
    font-weight: 800;
    color: #EAB354;
    margin-bottom: 6px;
  }}
  .meta-lbl {{
    font-size: 22px;
    color: #93A3BC;
  }}
</style></head>
<body>
  <div class="grid-overlay"></div>
  <div class="stage">
    <div class="brand-top">
      <div class="brand-id">
        <img class="crest-sm" src="data:image/png;base64,{crest_b64}" />
        <div>
          <div class="brand-title">KaigoPass AI</div>
          <div class="brand-sub">JAPAN SSW EXAM SIMULATOR</div>
        </div>
      </div>
      <div class="sector-pill">{spec.sector_badge}</div>
    </div>

    <div class="hook-wrap">
      <div class="kicker"><span class="kicker-dot"></span>{spec.hook_kicker}</div>
      <div class="hook-card">
        <div class="accent-bar"></div>
        <div class="my-display hook-title">{spec.hook_my}</div>
        <div class="hook-sub">
          <span class="jp-text">{spec.hook_sub_jp}</span>
        </div>
      </div>
      <div class="meta-row">
        <div class="meta-box">
          <div class="meta-val">JP Audio</div>
          <div class="my-body meta-lbl">ဂျပန်အသံထွက်</div>
        </div>
        <div class="meta-box">
          <div class="meta-val">5 Sec</div>
          <div class="my-body meta-lbl">စဉ်းစားချိန်</div>
        </div>
        <div class="meta-box">
          <div class="meta-val">MY Guide</div>
          <div class="my-body meta-lbl">မြန်မာရှင်းလင်းချက်</div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <div class="footer-left">
        <img class="crest-sm" style="width:42px;height:42px;border-radius:10px;" src="data:image/png;base64,{crest_b64}" />
        <div class="footer-url">sleeperbuilddev.github.io/kaigopass-ai</div>
      </div>
      <div class="footer-tag">FREE DIAGNOSTIC</div>
    </div>
  </div>
</body></html>"""


def build_question_html(spec: QuizVideoSpec, css: str, crest_b64: str, reveal: bool) -> str:
    options_html = []
    for idx, (letter, jp_text, my_text) in enumerate(spec.options):
        is_correct = idx == spec.correct_index
        if reveal:
            cls = "opt-card opt-correct" if is_correct else "opt-card opt-dim"
            badge_extra = '<span class="correct-tag">CORRECT</span>' if is_correct else ""
        else:
            cls = "opt-card"
            badge_extra = ""
        options_html.append(
            f"""
            <div class="{cls}">
              <div class="opt-letter">{letter}</div>
              <div class="opt-body">
                <div class="opt-top">
                  <div class="jp-text opt-jp">{jp_text}</div>
                  {badge_extra}
                </div>
                <div class="my-body opt-my">{my_text}</div>
              </div>
            </div>
            """
        )

    lower_section = ""
    if reveal:
        lower_section = f"""
        <div class="explain-card">
          <div class="explain-head">
            <span class="my-heading explain-badge">{spec.reveal_badge_my}</span>
            <span class="jp-text kanji-pill">{spec.key_kanji_jp} ({spec.key_kanji_reading})</span>
          </div>
          <div class="my-body explain-text">{spec.explanation_my_card}</div>
        </div>
        """
    else:
        # Reserve exact geometric slot at bottom of quiz card for PIL 30fps crimson countdown bar
        lower_section = """
        <div class="timer-slot">
          <div class="timer-header">
            <span class="my-heading timer-prompt">သင့်အဖြေကို ရွေးချယ်ပါ — A / B / C / D</span>
            <span class="timer-num-placeholder"></span>
          </div>
          <div class="timer-track-placeholder"></div>
        </div>
        """

    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>{css}
  .q-wrap {{
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: 20px;
  }}
  .q-card {{
    background: linear-gradient(180deg, rgba(21, 31, 53, 0.88) 0%, rgba(14, 21, 37, 0.96) 100%);
    border: 1.5px solid rgba(148, 163, 184, 0.24);
    border-left: 8px solid #E64860;
    border-radius: 26px;
    padding: 30px 32px;
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  }}
  .q-code {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 19px;
    font-weight: 800;
    color: #E64860;
    letter-spacing: 1.4px;
    margin-bottom: 12px;
  }}
  .q-jp {{
    font-size: 36px;
    color: #FFFFFF;
    margin-bottom: 14px;
  }}
  .q-my {{
    font-size: 25px;
    color: #CBD5E1;
    padding-top: 12px;
    border-top: 1px solid rgba(148, 163, 184, 0.18);
  }}
  .opts-list {{
    display: flex;
    flex-direction: column;
    gap: 20px;
  }}
  .opt-card {{
    display: flex;
    align-items: flex-start;
    gap: 20px;
    padding: 25px 26px;
    border-radius: 22px;
    background: rgba(14, 21, 37, 0.92);
    border: 1.5px solid rgba(148, 163, 184, 0.20);
  }}
  .opt-letter {{
    width: 56px;
    height: 56px;
    flex-shrink: 0;
    border-radius: 16px;
    background: #151F35;
    border: 1.5px solid rgba(148, 163, 184, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'Segoe UI', sans-serif;
    font-size: 28px;
    font-weight: 800;
    color: #F2F5FA;
    margin-top: 2px;
  }}
  .opt-body {{
    flex: 1;
    min-width: 0;
  }}
  .opt-top {{
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }}
  .opt-jp {{
    font-size: 27px;
    color: #F2F5FA;
    line-height: 1.44;
    margin-bottom: 6px;
  }}
  .opt-my {{
    font-size: 22px;
    color: #93A3BC;
    line-height: 1.52;
  }}
  .opt-correct {{
    background: linear-gradient(135deg, rgba(234, 179, 84, 0.22) 0%, rgba(21, 31, 53, 0.96) 100%);
    border: 3px solid #EAB354;
    box-shadow: 0 0 38px rgba(234, 179, 84, 0.34);
  }}
  .opt-correct .opt-letter {{
    background: #EAB354;
    color: #070B14;
    border-color: #FDE68A;
  }}
  .opt-correct .opt-jp {{
    color: #FEF3C7;
  }}
  .opt-correct .opt-my {{
    color: #F2F5FA;
  }}
  .opt-dim {{
    opacity: 0.32;
  }}
  .correct-tag {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 18px;
    font-weight: 800;
    color: #070B14;
    background: #EAB354;
    padding: 6px 14px;
    border-radius: 999px;
    letter-spacing: 1px;
    flex-shrink: 0;
  }}
  .timer-slot {{
    margin-top: auto;
    padding: 26px 28px 30px 28px;
    border-radius: 24px;
    background: rgba(14, 21, 37, 0.95);
    border: 1.5px solid rgba(230, 72, 96, 0.35);
    height: 158px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }}
  .timer-header {{
    display: flex;
    align-items: center;
    justify-content: space-between;
  }}
  .timer-prompt {{
    font-size: 26px;
    font-weight: 700;
    color: #F2F5FA;
  }}
  .timer-num-placeholder {{
    width: 120px;
    height: 44px;
  }}
  .timer-track-placeholder {{
    width: 100%;
    height: 28px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
  }}
  .explain-card {{
    margin-top: auto;
    padding: 24px 28px;
    border-radius: 24px;
    background: linear-gradient(180deg, rgba(234, 179, 84, 0.14) 0%, rgba(14, 21, 37, 0.96) 100%);
    border: 2px solid rgba(234, 179, 84, 0.65);
  }}
  .explain-head {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 12px;
  }}
  .explain-badge {{
    font-size: 26px;
    font-weight: 700;
    color: #EAB354;
  }}
  .kanji-pill {{
    font-size: 20px;
    color: #22C59B;
    background: rgba(34, 197, 155, 0.12);
    border: 1px solid rgba(34, 197, 155, 0.38);
    padding: 6px 14px;
    border-radius: 999px;
  }}
  .explain-text {{
    font-size: 24px;
    color: #F2F5FA;
    line-height: 1.66;
  }}
</style></head>
<body>
  <div class="grid-overlay"></div>
  <div class="stage">
    <div class="brand-top">
      <div class="brand-id">
        <img class="crest-sm" src="data:image/png;base64,{crest_b64}" />
        <div>
          <div class="brand-title">KaigoPass AI</div>
          <div class="brand-sub">JAPAN SSW CBT QUIZ</div>
        </div>
      </div>
      <div class="sector-pill">{spec.sector_badge}</div>
    </div>

    <div class="q-wrap">
      <div class="q-card">
        <div class="q-code">{spec.code_badge}</div>
        <div class="jp-text q-jp">{spec.question_ruby_html}</div>
        <div class="my-body q-my">{spec.question_my}</div>
      </div>

      <div class="opts-list">
        {"".join(options_html)}
      </div>

      {lower_section}
    </div>

    <div class="footer-bar">
      <div class="footer-left">
        <img class="crest-sm" style="width:42px;height:42px;border-radius:10px;" src="data:image/png;base64,{crest_b64}" />
        <div class="footer-url">sleeperbuilddev.github.io/kaigopass-ai</div>
      </div>
      <div class="footer-tag">PROMETRIC SIM</div>
    </div>
  </div>
</body></html>"""


def build_cta_html(spec: QuizVideoSpec, css: str, crest_b64: str) -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>{css}
  .cta-wrap {{
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 32px;
  }}
  .crest-lg {{
    width: 210px;
    height: 210px;
    border-radius: 46px;
    border: 3px solid rgba(230, 72, 96, 0.72);
    box-shadow: 0 0 80px rgba(230, 72, 96, 0.32), 0 24px 60px rgba(0,0,0,0.65);
  }}
  .cta-brand {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 62px;
    font-weight: 800;
    color: #FFFFFF;
    letter-spacing: 0.8px;
  }}
  .cta-sub {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 24px;
    font-weight: 700;
    color: #EAB354;
    letter-spacing: 2.2px;
    margin-top: -18px;
  }}
  .cta-card {{
    width: 100%;
    background: linear-gradient(180deg, rgba(21, 31, 53, 0.9) 0%, rgba(14, 21, 37, 0.96) 100%);
    border: 2px solid rgba(234, 179, 84, 0.45);
    border-radius: 32px;
    padding: 44px 40px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }}
  .cta-headline {{
    font-size: 46px;
    font-weight: 700;
    color: #F2F5FA;
  }}
  .cta-pills {{
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 14px;
  }}
  .pill {{
    font-family: 'Segoe UI', sans-serif;
    font-size: 22px;
    font-weight: 700;
    color: #22C59B;
    background: rgba(34, 197, 155, 0.12);
    border: 1.5px solid rgba(34, 197, 155, 0.4);
    padding: 12px 22px;
    border-radius: 999px;
  }}
  .url-box {{
    margin-top: 8px;
    padding: 24px 30px;
    border-radius: 22px;
    background: linear-gradient(90deg, #E64860 0%, #C9354D 100%);
    color: #FFFFFF;
    font-family: 'Segoe UI', sans-serif;
    font-size: 31px;
    font-weight: 800;
    letter-spacing: 0.3px;
    box-shadow: 0 14px 36px rgba(230, 72, 96, 0.42);
  }}
  .cta-note {{
    font-size: 27px;
    color: #CBD5E1;
  }}
</style></head>
<body>
  <div class="grid-overlay"></div>
  <div class="stage">
    <div class="brand-top">
      <div class="brand-id">
        <div class="brand-sub">JAPAN SSW EXAM & KEIGO DOJO</div>
      </div>
      <div class="sector-pill">FREE 15-MIN TEST</div>
    </div>

    <div class="cta-wrap">
      <img class="crest-lg" src="data:image/png;base64,{crest_b64}" />
      <div class="cta-brand">KaigoPass AI</div>
      <div class="cta-sub">KYOTO PRECISION EXAM PREP</div>
      <div class="cta-card">
        <div class="my-display cta-headline">၁၅ မိနစ် အခမဲ့ Prometric<br><span class="gold">Diagnostic စမ်းဖြေပါ</span></div>
        <div class="cta-pills">
          <span class="pill">120+ CBT Questions</span>
          <span class="pill">AI Keigo Dojo</span>
          <span class="pill">Offline PWA</span>
        </div>
        <div class="url-box">sleeperbuilddev.github.io/kaigopass-ai</div>
        <div class="my-body cta-note">Bio Link မှတစ်ဆင့် ဖုန်းဖြင့် ချက်ချင်းစမ်းဖြေနိုင်ပါသည်</div>
      </div>
    </div>

    <div class="footer-bar">
      <div class="footer-left">
        <div class="footer-url">Promo Code: KAIGO7FREE (7 Days Pro)</div>
      </div>
      <div class="footer-tag">ANDROID / IOS</div>
    </div>
  </div>
</body></html>"""


# ---------------------------------------------------------------------------
# Audio Synthesis (edge_tts + Pure Python Studio SFX + Mixer)
# ---------------------------------------------------------------------------
async def synth_tts_mp3(text: str, voice: str, rate: str, out_mp3: Path) -> None:
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    await comm.save(str(out_mp3))


def mp3_to_pcm_samples(mp3_path: Path, wav_path: Path) -> List[float]:
    subprocess.run(
        [
            str(FFMPEG_EXE),
            "-y",
            "-i",
            str(mp3_path),
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-af",
            "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-42dB,"
            "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-42dB,areverse",
            str(wav_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True,
    )
    with wave.open(str(wav_path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    count = len(raw) // 2
    ints = struct.unpack(f"<{count}h", raw)
    return [s / 32768.0 for s in ints]


def make_tick_sfx(accent: bool = False) -> List[float]:
    dur = 0.065
    n = int(SAMPLE_RATE * dur)
    f1 = 1560.0 if accent else 1180.0
    f2 = 3120.0 if accent else 2360.0
    amp = 0.38 if accent else 0.28
    out = []
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 58.0) * min(1.0, t / 0.002)
        val = (0.72 * math.sin(2 * math.pi * f1 * t) + 0.28 * math.sin(2 * math.pi * f2 * t)) * env * amp
        out.append(val)
    return out


def make_gold_chime_sfx() -> List[float]:
    dur = 0.72
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    # Two-note uplifting major fifth bell (E5 -> B5)
    notes = [(0.0, 659.25, 0.30), (0.09, 987.77, 0.34), (0.09, 1318.51, 0.14)]
    for start_s, freq, gain in notes:
        start_i = int(start_s * SAMPLE_RATE)
        for i in range(start_i, n):
            t = (i - start_i) / SAMPLE_RATE
            env = math.exp(-t * 5.2) * min(1.0, t / 0.006)
            out[i] += math.sin(2 * math.pi * freq * t) * env * gain
    return out


def make_ambient_pad(total_sec: float) -> List[float]:
    n = int(SAMPLE_RATE * total_sec)
    # Soft warm deep midnight chord (A2=110, E3=164.81, B3=246.94, C#4=277.18)
    freqs = [(110.0, 0.028), (164.81, 0.020), (246.94, 0.013), (277.18, 0.009)]
    fade_in = int(SAMPLE_RATE * 0.6)
    fade_out = int(SAMPLE_RATE * 1.0)
    out = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        lfo = 0.85 + 0.15 * math.sin(2 * math.pi * 0.22 * t)
        s = 0.0
        for f, g in freqs:
            s += math.sin(2 * math.pi * f * t) * g
        env = 1.0
        if i < fade_in:
            env = i / fade_in
        elif i > n - fade_out:
            env = max(0.0, (n - i) / fade_out)
        out[i] = s * lfo * env
    return out


def overlay_samples(dst: List[float], src: List[float], offset_sec: float, gain: float = 1.0) -> None:
    start = int(offset_sec * SAMPLE_RATE)
    end = min(len(dst), start + len(src))
    for i in range(max(0, start), end):
        dst[i] += src[i - start] * gain


def save_wav(samples: List[float], out_wav: Path) -> None:
    # Soft peak limiter so speech is bright and never clips
    peak = max((abs(x) for x in samples), default=1.0)
    scale = min(1.0, 0.92 / peak) if peak > 0.01 else 1.0
    pcm = bytearray()
    for x in samples:
        v = max(-1.0, min(1.0, x * scale))
        pcm += struct.pack("<h", int(v * 32767))
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(bytes(pcm))


# ---------------------------------------------------------------------------
# PIL 30fps Frame Compositor + FFmpeg Pipe
# ---------------------------------------------------------------------------
def load_latin_font(size: int) -> ImageFont.FreeTypeFont:
    for candidate in [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\YuGothB.ttc",
    ]:
        if os.path.exists(candidate):
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default()


def ease_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def draw_top_progress_hairline(img: Image.Image, frac: float) -> None:
    draw = ImageDraw.Draw(img)
    bar_w = int(W * max(0.0, min(1.0, frac)))
    draw.rectangle([0, 0, W, 10], fill=(18, 28, 48))
    if bar_w > 0:
        draw.rectangle([0, 0, bar_w, 10], fill=CRIMSON)
        glow_x0 = max(0, bar_w - 28)
        draw.rectangle([glow_x0, 0, bar_w, 10], fill=GOLD)


def draw_countdown_overlay(
    base_q: Image.Image,
    frac_remaining: float,
    seconds_left_int: int,
    pulse: float,
    font_num: ImageFont.FreeTypeFont,
    font_sec: ImageFont.FreeTypeFont,
) -> Image.Image:
    """Draws the animated Torii crimson (#E64860) countdown bar & glowing seconds badge."""
    frame = base_q.copy()
    draw = ImageDraw.Draw(frame)

    # Exact geometry matching .timer-slot inside .stage (padding 66px L/R, bottom footer 210 + ~102)
    # Inspecting slot geometry:
    # Stage bottom = 1920 - 210 = 1710; footer-bar (~86px) + margin-top (20px) = 106px -> q-wrap bottom = 1604
    # .timer-slot height = 158px -> y0 = 1446, y1 = 1604; x0 = 66, x1 = 1014
    slot_x0, slot_x1 = 66, 1014
    slot_y0, slot_y1 = 1446, 1604

    # Track coordinates inside .timer-slot (padding 28px L/R, bottom padding 30px, track height 28px)
    tx0 = slot_x0 + 28
    tx1 = slot_x1 - 28
    ty1 = slot_y1 - 30
    ty0 = ty1 - 28
    track_w = tx1 - tx0

    # Draw subtle pulsing crimson border around timer card on every tick beat
    if pulse > 0.05:
        c_mix = tuple(int(CRIMSON[i] * (0.55 + 0.45 * pulse)) for i in range(3))
        draw.rounded_rectangle([slot_x0, slot_y0, slot_x1, slot_y1], radius=24, outline=c_mix, width=4)

    # Track background
    draw.rounded_rectangle([tx0, ty0, tx1, ty1], radius=14, fill=(30, 41, 64))

    # Animated Torii crimson bar shrinking smoothly
    fill_w = int(track_w * max(0.0, min(1.0, frac_remaining)))
    if fill_w > 10:
        draw.rounded_rectangle([tx0, ty0, tx0 + fill_w, ty1], radius=14, fill=CRIMSON)
        # Bright specular highlight tip at right edge of shrinking bar
        tip_x0 = max(tx0, tx0 + fill_w - 26)
        draw.rounded_rectangle([tip_x0, ty0 + 3, tx0 + fill_w - 3, ty1 - 3], radius=10, fill=CRIMSON_BRIGHT)

    # Seconds badge on top-right of timer slot
    bx1 = slot_x1 - 28
    bx0 = bx1 - 126
    by0 = slot_y0 + 18
    by1 = by0 + 54
    pill_fill = CRIMSON if seconds_left_int <= 2 else (21, 31, 53)
    pill_outline = GOLD if seconds_left_int <= 2 else CRIMSON
    draw.rounded_rectangle([bx0, by0, bx1, by1], radius=16, fill=pill_fill, outline=pill_outline, width=3)

    label = f"{seconds_left_int}s"
    bbox = draw.textbbox((0, 0), label, font=font_num)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = bx0 + (bx1 - bx0 - tw) // 2 - bbox[0]
    ty = by0 + (by1 - by0 - th) // 2 - bbox[1]
    draw.text((tx, ty), label, font=font_num, fill=INK_WHITE)

    return frame


def draw_gold_reveal_flash(base_reveal: Image.Image, elapsed_reveal: float) -> Image.Image:
    """Adds a crisp 0.35s imperial-gold celebration sweep on the answer reveal."""
    if elapsed_reveal >= 0.40:
        return base_reveal.copy()
    frame = base_reveal.copy()
    intensity = 1.0 - ease_out_cubic(elapsed_reveal / 0.40)
    overlay = Image.new("RGBA", (W, H), (234, 179, 84, int(52 * intensity)))
    comp = Image.alpha_composite(frame.convert("RGBA"), overlay)
    return comp.convert("RGB")


async def render_single_video(spec: QuizVideoSpec, css: str, crest_b64: str) -> Path:
    print(f"\n=== Rendering {spec.filename} ===")
    work_dir = Path(tempfile.mkdtemp(prefix="kaigopass_vid_"))
    try:
        # 1. Synthesize authentic Japanese + Burmese voiceovers via edge_tts
        hook_mp3 = work_dir / "hook.mp3"
        q_mp3 = work_dir / "question.mp3"
        exp_mp3 = work_dir / "explain.mp3"
        cta_mp3 = work_dir / "cta.mp3"

        await asyncio.gather(
            synth_tts_mp3(spec.hook_vo_my, VOICE_MY, "+18%", hook_mp3),
            synth_tts_mp3(spec.question_vo_ja, VOICE_JA, "+12%", q_mp3),
            synth_tts_mp3(spec.explain_vo_my, VOICE_MY, "+18%", exp_mp3),
            synth_tts_mp3(spec.cta_vo_my, VOICE_MY, "+15%", cta_mp3),
        )

        s_hook = mp3_to_pcm_samples(hook_mp3, work_dir / "hook.wav")
        s_q = mp3_to_pcm_samples(q_mp3, work_dir / "question.wav")
        s_exp = mp3_to_pcm_samples(exp_mp3, work_dir / "explain.wav")
        s_cta = mp3_to_pcm_samples(cta_mp3, work_dir / "cta.wav")

        d_hook_vo = len(s_hook) / SAMPLE_RATE
        d_q_vo = len(s_q) / SAMPLE_RATE
        d_exp_vo = len(s_exp) / SAMPLE_RATE
        d_cta_vo = len(s_cta) / SAMPLE_RATE

        # Scene timeline (target ~18-24s crisp TikTok retention pacing)
        t_hook_start = 0.0
        t_hook_dur = max(2.2, d_hook_vo + 0.22)

        t_q_start = t_hook_start + t_hook_dur
        t_q_dur = max(3.6, d_q_vo + 0.28)

        t_cd_start = t_q_start + t_q_dur
        cd_steps = 5
        cd_step_sec = 0.72  # 5 snappy beats = 3.60s
        t_cd_dur = cd_steps * cd_step_sec

        t_rev_start = t_cd_start + t_cd_dur
        t_rev_dur = max(3.8, d_exp_vo + 0.42)

        t_cta_start = t_rev_start + t_rev_dur
        t_cta_dur = max(2.0, d_cta_vo + 0.35)

        total_dur = t_cta_start + t_cta_dur
        print(
            f"  Timeline: Hook={t_hook_dur:.2f}s | Q(JP)={t_q_dur:.2f}s | "
            f"Countdown={t_cd_dur:.2f}s | Reveal(MY)={t_rev_dur:.2f}s | "
            f"CTA={t_cta_dur:.2f}s => TOTAL={total_dur:.2f}s"
        )

        # 2. Mix master audio track (speech + ticks + gold chime + subtle ambient pad)
        mix = make_ambient_pad(total_dur + 0.25)
        overlay_samples(mix, s_hook, t_hook_start + 0.12, gain=1.0)
        overlay_samples(mix, s_q, t_q_start + 0.20, gain=1.0)

        tick_soft = make_tick_sfx(accent=False)
        tick_loud = make_tick_sfx(accent=True)
        for step in range(cd_steps):
            beat_t = t_cd_start + step * cd_step_sec
            overlay_samples(mix, tick_loud if step >= 3 else tick_soft, beat_t, gain=0.95)

        chime = make_gold_chime_sfx()
        overlay_samples(mix, chime, t_rev_start, gain=0.88)
        overlay_samples(mix, s_exp, t_rev_start + 0.28, gain=1.0)
        overlay_samples(mix, s_cta, t_cta_start + 0.16, gain=1.0)

        master_wav = work_dir / "master_audio.wav"
        save_wav(mix, master_wav)

        # 3. Render HarfBuzz-shaped 1080x1920 base slides via headless Chrome
        png_hook = work_dir / "slide_hook.png"
        png_q = work_dir / "slide_question.png"
        png_rev = work_dir / "slide_reveal.png"
        png_cta = work_dir / "slide_cta.png"

        render_html_to_png(build_hook_html(spec, css, crest_b64), png_hook, work_dir)
        render_html_to_png(build_question_html(spec, css, crest_b64, reveal=False), png_q, work_dir)
        render_html_to_png(build_question_html(spec, css, crest_b64, reveal=True), png_rev, work_dir)
        render_html_to_png(build_cta_html(spec, css, crest_b64), png_cta, work_dir)

        im_hook = Image.open(png_hook).convert("RGB")
        im_q = Image.open(png_q).convert("RGB")
        im_rev = Image.open(png_rev).convert("RGB")
        im_cta = Image.open(png_cta).convert("RGB")

        font_num = load_latin_font(34)
        font_sec = load_latin_font(22)

        # 4. Stream PIL-composited 30fps RGB frames directly into FFmpeg
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        out_mp4 = OUT_DIR / spec.filename
        total_frames = int(round(total_dur * FPS))

        ffmpeg_cmd = [
            str(FFMPEG_EXE),
            "-y",
            "-f",
            "rawvideo",
            "-vcodec",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{W}x{H}",
            "-r",
            str(FPS),
            "-i",
            "-",
            "-i",
            str(master_wav),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "19",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]

        proc = subprocess.Popen(
            ffmpeg_cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )

        xfade = 0.28
        for f_idx in range(total_frames):
            t = f_idx / FPS

            if t < t_q_start:
                # Scene 1: Hook
                frame = im_hook.copy()
                if t > t_q_start - xfade:
                    alpha = ease_out_cubic((t - (t_q_start - xfade)) / xfade)
                    q_ready = draw_countdown_overlay(im_q, 1.0, cd_steps, 0.0, font_num, font_sec)
                    frame = Image.blend(im_hook, q_ready, alpha)
            elif t < t_cd_start:
                # Scene 2: Japanese Question Reading (full crimson bar poised at 5s)
                frame = draw_countdown_overlay(im_q, 1.0, cd_steps, 0.0, font_num, font_sec)
            elif t < t_rev_start:
                # Scene 3: Animated Torii Crimson 5-beat Countdown
                elapsed = t - t_cd_start
                frac_rem = max(0.0, 1.0 - (elapsed / t_cd_dur))
                step_idx = min(cd_steps - 1, int(elapsed / cd_step_sec))
                sec_left = cd_steps - step_idx
                within_beat = (elapsed - step_idx * cd_step_sec) / cd_step_sec
                pulse = max(0.0, 1.0 - within_beat * 3.0)
                frame = draw_countdown_overlay(im_q, frac_rem, sec_left, pulse, font_num, font_sec)
            elif t < t_cta_start:
                # Scene 4: Imperial Gold Reveal + Burmese Explanation
                elapsed_rev = t - t_rev_start
                frame = draw_gold_reveal_flash(im_rev, elapsed_rev)
                if t > t_cta_start - xfade:
                    alpha = ease_out_cubic((t - (t_cta_start - xfade)) / xfade)
                    frame = Image.blend(frame, im_cta, alpha)
            else:
                # Scene 5: Brand CTA Card
                frame = im_cta.copy()

            # Persistent top crimson-to-gold video progress hairline
            draw_top_progress_hairline(frame, t / total_dur)
            assert proc.stdin is not None
            proc.stdin.write(frame.tobytes())

        assert proc.stdin is not None
        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"FFmpeg failed (rc={rc}):\n{stderr_out[-1200:]}")

        size_kb = out_mp4.stat().st_size / 1024.0
        print(f"  DONE -> {out_mp4} ({size_kb:.1f} KB)")
        return out_mp4
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


async def main() -> None:
    if not FFMPEG_EXE.exists():
        raise FileNotFoundError(f"FFmpeg missing at {FFMPEG_EXE}")
    if not CHROME_EXE.exists():
        raise FileNotFoundError(f"Chrome missing at {CHROME_EXE}")

    css = build_shared_css()
    crest_b64 = b64_file(ASSETS_DIR / "avatar-kaigopass.png")

    outputs = []
    for spec in VIDEOS:
        out = await render_single_video(spec, css, crest_b64)
        outputs.append(out)

    print("\nAll 3 KaigoPass AI vertical TikTok/Reels videos rendered successfully:")
    for p in outputs:
        print(f"  - {p} ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    asyncio.run(main())
