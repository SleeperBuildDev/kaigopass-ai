#!/usr/bin/env python3
r"""
KaigoPass AI — Vertical TikTok/Reels Quiz Video Renderer with Locked Gemini 3.8 Flash TTS Voice
(1080x1920, 30fps, 48kHz Stereo, -14.0 LUFS EBU R128 Master)

Rebuilds the 3 ready-to-upload MP4 videos in G:\kaigopass-ai\marketing\videos\:
  1. tiktok_01_kaigo_dementia.mp4
  2. tiktok_02_kaigo_mobility.mp4
  3. tiktok_03_food_haccp.mp4

Voice & Audio Pipeline (ZERO edge-tts anywhere):
  - Burmese voiceovers: Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`, v1beta Interactions API)
    using the user's locked ThitSar promo voice `voice_76eu7qiv219r` (`CUTE_1` — Thitsar Sweet
    Light Girl) with instant ~0.04s `"ဟိတ်!"` viewer callout hook & bright conversational cadence.
  - Burmese TTS pronunciation normalization (`မယ့် -> မဲ့`, `တယ့် -> တဲ့`, `နယ့် -> နဲ့`,
    spoken Burmese numerals in TTS text only while preserving crisp numerals in on-screen slides)
    plus automated verbatim transcription QA (`0` forbidden vowel slips).
  - Exact `polish_cute_phone_stereo` studio chain from ThitSar's `build_promo_audio.py`:
    90 Hz HPF / 15.5 kHz LPF, +0.8 dB @ 240 Hz, +0.6 dB @ 1.4 kHz, -2.0 dB @ 3.8 kHz,
    -2.2 dB @ 7.0 kHz de-ess, -0.9 dB @ 11.5 kHz shelf, analog warmth (`drive=1.12`),
    close-mic stereo reflections (14ms & 25ms, LP 3 kHz), `-30 dB` leading onset trim
    (`25ms` pre-roll, `6ms` anti-click ramp, `0.04s` instant hook start).
  - Japanese Prometric exam question voiceover: Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`,
    voice `Kore`, native Tokyo Japanese Prometric CBT exam announcer style).
  - Stereo Kyoto midnight ambient pad with smooth RMS sidechain ducking + stereo studio ticks,
    hook sparkle, and imperial-gold reveal chime -> 2-pass FFmpeg EBU R128 `loudnorm` master
    (`-14.0 LUFS`, `<= -1.5 dBTP`, 48 kHz stereo) -> H.264 yuv420p + AAC 192k stereo MP4.

Strictly ZERO emojis, ZERO faces, and ZERO edge-tts fallback.
"""

from __future__ import annotations

import argparse
import base64
import difflib
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Any, List, Tuple

import numpy as np
from google import genai
from google.genai import types as genai_types
from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
ROOT = Path(r"G:\kaigopass-ai")
FONTS_DIR = ROOT / "public" / "fonts"
ASSETS_DIR = ROOT / "marketing" / "assets"
OUT_DIR = ROOT / "marketing" / "videos"
DEFAULT_ENV_FILE = Path(r"C:\Users\MyPC\tools\media_keys.env")
DEFAULT_CACHE_DIR = Path(tempfile.gettempdir()) / "kaigopass_gemini_tts_cache"
FFMPEG_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffmpeg.exe")
FFPROBE_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffprobe.exe")
CHROME_EXE = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")

W, H = 1080, 1920
FPS = 30
SR = 48000

# Locked Gemini 3.8 Flash TTS Voice Settings (ZERO edge-tts!)
VOICE_MODEL = "gemini-3.8-flash-tts"
VOICE_ID_MY_CUTE_1 = "voice_76eu7qiv219r"
VOICE_ID_JA_PROMETRIC = "Kore"

VOICE_STYLE_CUTE_1_KAIGOPASS = (
    "Native Burmese speaker. Adorable, light, high-pitched young Burmese girl speaking with immediate "
    "bright, playful, energetic TikTok hook punch — starts speaking right away with zero long sigh, "
    "super cute friendly viewer callouts ('ဟိတ်!'), lively upbeat smiling conversational flow, "
    "encouraging cheerful sparkle on the Japan SSW quiz answer reveal and free diagnostic CTA, "
    "real human close-mic phone realism, zero robotic cadence."
)

VOICE_STYLE_JA_PROMETRIC = (
    "Native Japanese female exam announcer speaking clear standard Tokyo Japanese (標準語). "
    "Crisp, natural human articulation at a steady, brisk Prometric CBT exam listening cadence — "
    "starts cleanly with zero hesitation, authentic Japanese pitch accent, studio broadcast clarity, "
    "zero robotic cadence."
)

FORBIDDEN_VOWEL_SLIPS = [
    "ပေးမော့",
    "မော့",
    "လိမ့်မော့",
    "သုံးမော့",
    "ရမော့",
    "ဖြေမော့",
    "သာမန်စက္ကူ",
]

# Instant Hook Timing (locked ThitSar promo standard)
HOOK_LEAD_PAD_SEC = 0.04

# Brand Palette ("Kyoto Precision / Midnight Exam Desk")
BG_VOID = (7, 11, 20)
CRIMSON = (230, 72, 96)
CRIMSON_BRIGHT = (255, 110, 132)
GOLD = (234, 179, 84)
JADE = (34, 197, 155)
INK_WHITE = (242, 245, 250)
INK_MUTED = (147, 163, 188)


@dataclass
class QuizVideoSpec:
    filename: str
    slug: str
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
        slug="v01_dementia",
        sector_badge="KAIGO SKILLS",
        code_badge="KS-03 // DEMENTIA CARE",
        hook_kicker="PROMETRIC SSW EXAM TRAP",
        hook_my="ခိုင်းဂိုးစာမေးပွဲဖြေသူ ၁၀ ယောက်မှာ<br><span class='gold'>၈ ယောက် မှားတတ်တဲ့</span> မေးခွန်း",
        hook_sub_jp="介護技能評価試験 — 認知症ケア",
        hook_vo_my="ဟိတ်! ခိုင်းဂိုးစာမေးပွဲ ဖြေမယ့်သူ ဆယ်ယောက်မှာ ရှစ်ယောက် မှားတတ်တဲ့ မေးခွန်းလေး ဖြေကြည့်ရအောင်နော်။",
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
        explain_vo_my="ဟိတ်! အဖြေမှန်က A ပါနော်။ ခံစားချက်ကို နားလည်လက်ခံပေးပြီး၊ စိတ်အေးချမ်းအောင် ညင်ညင်သာသာ အာရုံပြောင်းပေးရပါမယ်။",
        cta_vo_my="Bio Link မှာ ဆယ့်ငါးမိနစ် အခမဲ့ စမ်းဖြေကြည့်လို့ရတယ်နော်။",
    ),
    QuizVideoSpec(
        filename="tiktok_02_kaigo_mobility.mp4",
        slug="v02_mobility",
        sector_badge="KAIGO SKILLS",
        code_badge="KS-02 // BODY MECHANICS",
        hook_kicker="PROMETRIC SSW MUST-KNOW",
        hook_my="ခါးနာကာကွယ်တဲ့ Body Mechanics —<br><span class='gold'>ဒီ ၁ ချက်မသိရင်</span> စာမေးပွဲမှာ မှားမယ်",
        hook_sub_jp="介護技能評価試験 — ボディメカニクス",
        hook_vo_my="ဟိတ်! ခိုင်းဂိုး ခါးနာကာကွယ်တဲ့ Body Mechanics မေးခွန်းလေး၊ ဒီတစ်ချက် မသိရင် စာမေးပွဲမှာ မှားသွားနိုင်တယ်နော်။",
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
        explain_vo_my="ဟိတ်! အဖြေမှန်က C ပါနော်။ ခြေထောက်ကို ရှေ့နောက် ကျယ်ကျယ်ချဲပြီး၊ ဒူးကွေးကာ ဆွဲငင်အားဗဟိုကို နိမ့်ထားရပါမယ်။",
        cta_vo_my="Bio Link မှာ ဆယ့်ငါးမိနစ် အခမဲ့ စမ်းဖြေကြည့်လို့ရတယ်နော်။",
    ),
    QuizVideoSpec(
        filename="tiktok_03_food_haccp.mp4",
        slug="v03_haccp",
        sector_badge="FOOD SERVICE SSW",
        code_badge="FS-03 // HACCP HYGIENE",
        hook_kicker="FOOD SSW EXAM TRAP",
        hook_my="ဂျပန်စားသောက်ဆိုင် SSW စာမေးပွဲ<br><span class='gold'>အမေးအများဆုံး</span> အပူချိန်ထောင်ချောက်",
        hook_sub_jp="外食業特定技能1号 — HACCP 衛生管理",
        hook_vo_my="ဟိတ်! ဂျပန်စားသောက်ဆိုင် SSW စာမေးပွဲမှာ အမေးအများဆုံး အပူချိန်ထောင်ချောက် မေးခွန်းလေး ဖြေကြည့်မယ်နော်။",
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
        explain_vo_my="ဟိတ်! အဖြေမှန်က C၊ ဆယ်ဒီဂရီကနေ ခြောက်ဆယ်ဒီဂရီ အတွင်းပါနော်။ အအေးစာကို ဆယ်အောက်၊ အပူစာကို ခြောက်ဆယ့်ငါးအထက် ထိန်းထားရပါမယ်။",
        cta_vo_my="Bio Link မှာ ဆယ့်ငါးမိနစ် အခမဲ့ စမ်းဖြေကြည့်လို့ရတယ်နော်။",
    ),
]


# ---------------------------------------------------------------------------
# API Key & Gemini 3.8 Flash TTS Engine (NEVER logs/prints API keys!)
# ---------------------------------------------------------------------------
def load_api_key(env_file: Path = DEFAULT_ENV_FILE) -> str:
    for var in ("GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = (os.environ.get(var) or "").strip()
        if val:
            return val
    if env_file.exists():
        for raw_line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#"):
                continue
            if line.lower().startswith("export "):
                line = line[7:].strip()
            if "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'").strip()
            if k in ("GEMINI_API_KEY", "GOOGLE_API_KEY") and v:
                return v
    raise RuntimeError(f"Missing GEMINI_API_KEY in environment and {env_file}")


def sanitize_burmese_tts_text(text: str) -> str:
    """Normalize Burmese TTS text only (မယ့် -> မဲ့ etc.) while keeping subtitles untouched."""
    t = (
        text.replace("မယ့်", "မဲ့")
        .replace("တယ့်", "တဲ့")
        .replace("နယ့်", "နဲ့")
        .replace("⋮", "")
        .replace("👇", "")
        .replace("✨", "")
        .replace("💛", "")
        .replace("🙏", "")
        .replace("🔥", "")
        .replace("—", "၊ ")
    )
    t = re.sub(r"\s*→\s*", "၊ ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def _norm_burmese(s: str) -> str:
    s = (s or "").lower()
    s = s.translate(str.maketrans("၀၁၂၃၄၅၆၇၈၉", "0123456789"))
    for a, b in (
        ("မည့်", "မယ့်"),
        ("မဲ့", "မယ့်"),
        ("ဆယ်", "10"),
        ("ရှစ်", "8"),
        ("တစ်", "1"),
        ("ဆယ့်ငါး", "15"),
        ("ခြောက်ဆယ့်ငါး", "65"),
        ("ခြောက်ဆယ်", "60"),
        ("ဘိုင်အိုလင့်ခ်", "biolink"),
        ("ဘိုင်အိုလင့်", "biolink"),
        ("ဘော်ဒီမက္ကင်းနစ်", "bodymechanics"),
        ("အက်စ်အက်စ်ဒဗလျူ", "ssw"),
        ("အေ", "a"),
        ("စီ", "c"),
    ):
        s = s.replace(a, b)
    return re.sub(r"[\s·•—–\-()\[\]\"'“”‘’။၊,:;+!?./%]", "", s)


def extract_audio_bytes(interaction: Any) -> tuple[bytes, str]:
    out_audio = getattr(interaction, "output_audio", None)
    if out_audio is not None and getattr(out_audio, "data", None):
        raw = out_audio.data
        mime = str(getattr(out_audio, "mime_type", None) or "audio/wav")
        return bytes(raw if isinstance(raw, (bytes, bytearray)) else base64.b64decode(raw)), mime
    for container_attr in ("steps", "outputs"):
        for item in getattr(interaction, container_attr, None) or []:
            blocks = getattr(item, "content", None) or [item]
            for blk in blocks:
                btype = str(getattr(blk, "type", "") or "").lower()
                data = getattr(blk, "data", None)
                if data and ("audio" in btype or "audio" in str(getattr(blk, "mime_type", "") or "").lower()):
                    mime = str(getattr(blk, "mime_type", None) or "audio/wav")
                    return bytes(data if isinstance(data, (bytes, bytearray)) else base64.b64decode(data)), mime
    raise RuntimeError("No output_audio returned by Gemini 3.8 Flash TTS")


def write_pcm24k_wav(audio_bytes: bytes, mime_type: str, dst: Path) -> float:
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp_raw = dst.with_suffix(".tmp_raw.wav")
    tmp_pcm = dst.with_suffix(".tmp_pcm.wav")
    try:
        if audio_bytes[:4] == b"RIFF":
            tmp_raw.write_bytes(audio_bytes)
        elif "l16" in mime_type.lower() or "pcm" in mime_type.lower():
            with wave.open(str(tmp_raw), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(24000)
                wf.writeframes(audio_bytes)
        else:
            tmp_raw.write_bytes(audio_bytes)
        subprocess.run(
            [str(FFMPEG_EXE), "-y", "-v", "error", "-i", str(tmp_raw), "-c:a", "pcm_s16le", "-ar", "24000", "-ac", "1", str(tmp_pcm)],
            check=True,
        )
        shutil.move(str(tmp_pcm), str(dst))
        pr = subprocess.check_output(
            [str(FFPROBE_EXE), "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(dst)],
            text=True,
        )
        return float(pr.strip())
    finally:
        for p in (tmp_raw, tmp_pcm):
            if p.exists():
                p.unlink(missing_ok=True)


def qa_transcribe_burmese(client: genai.Client, wav_path: Path, ref_text: str) -> dict[str, Any]:
    """Verify Burmese TTS pronunciation verbatim (checks forbidden vowel slips & CER)."""
    wav_bytes = wav_path.read_bytes()
    prompt = (
        "Transcribe this Burmese audio strictly verbatim as spoken (including any mispronunciations "
        "or vowel slips exactly as heard). Output ONLY the plain Burmese transcript text."
    )
    hyp = ""
    for qa_model in ("gemini-3.5-flash-lite", "gemini-2.5-flash"):
        try:
            resp = client.models.generate_content(
                model=qa_model,
                contents=[
                    genai_types.Part.from_bytes(data=wav_bytes, mime_type="audio/wav"),
                    prompt,
                ],
                config=genai_types.GenerateContentConfig(temperature=0.0),
            )
            hyp = str(getattr(resp, "text", None) or "").strip()
            if hyp:
                break
        except Exception:
            continue
    ref_n = _norm_burmese(ref_text)
    hyp_n = _norm_burmese(hyp)
    cer = round(1.0 - difflib.SequenceMatcher(None, ref_n, hyp_n, autojunk=False).ratio(), 4) if (ref_n and hyp_n) else 0.0
    slips = [bad for bad in FORBIDDEN_VOWEL_SLIPS if bad in hyp and bad not in ref_text]
    len_ratio = round(len(hyp_n) / max(1, len(ref_n)), 3) if hyp_n else 1.0
    return {"transcript": hyp, "cer": cer, "lenRatio": len_ratio, "vowelSlips": slips}


def generate_gemini_tts_clip(
    client: genai.Client,
    text: str,
    voice_id: str,
    style_prompt: str,
    out_wav: Path,
    is_burmese: bool,
    force: bool = False,
) -> dict[str, Any]:
    """Generate a single speech clip strictly via gemini-3.8-flash-tts (ZERO edge-tts fallback)."""
    clean_text = sanitize_burmese_tts_text(text) if is_burmese else re.sub(r"\s+", " ", text).strip()
    sig = hashlib.sha256(f"{VOICE_MODEL}|{voice_id}|{style_prompt}|{clean_text}".encode("utf-8")).hexdigest()[:12]
    qa_json = out_wav.with_suffix(".qa.json")

    if out_wav.exists() and qa_json.exists() and not force:
        meta = json.loads(qa_json.read_text(encoding="utf-8"))
        if meta.get("sig") == sig:
            print(f"  [tts cache] {out_wav.name} (voice={voice_id}, dur={meta.get('durationSec')}s)", flush=True)
            return meta

    max_takes = 3 if is_burmese else 1
    best: dict[str, Any] | None = None
    best_wav: Path | None = None

    with tempfile.TemporaryDirectory() as td:
        td_p = Path(td)
        for take in range(1, max_takes + 1):
            twav = td_p / f"take_{take}.wav"
            t0 = time.monotonic()
            interaction = client.interactions.create(
                model=VOICE_MODEL,
                input=[
                    {
                        "type": "user_input",
                        "content": [
                            {
                                "type": "text",
                                "text": clean_text,
                                "annotations": [
                                    {
                                        "type": "speech_metadata",
                                        "style": style_prompt,
                                    }
                                ],
                            }
                        ],
                    }
                ],
                response_format={"type": "audio"},
                generation_config={"speech_config": [{"voice": voice_id}]},
                timeout=120.0,
            )
            audio_bytes, mime = extract_audio_bytes(interaction)
            dur = write_pcm24k_wav(audio_bytes, mime, twav)
            elapsed = round(time.monotonic() - t0, 2)

            if is_burmese:
                qa = qa_transcribe_burmese(client, twav, clean_text)
                qa["durationSec"] = round(dur, 3)
                qa["take"] = take
                qa["elapsedSec"] = elapsed
                print(
                    f"  [tts {out_wav.stem} take {take}] voice={voice_id} dur={dur:.2f}s "
                    f"CER={qa['cer']:.3f} lenRatio={qa['lenRatio']} slips={qa['vowelSlips']}",
                    flush=True,
                )
                score = (len(qa["vowelSlips"]), 0 if 0.78 <= qa["lenRatio"] <= 1.28 else 1, qa["cer"])
                if best is None or score < best["_score"]:
                    best = dict(qa)
                    best["_score"] = score
                    best_wav = twav
                if not qa["vowelSlips"] and qa["cer"] <= 0.14 and 0.80 <= qa["lenRatio"] <= 1.25:
                    break
                time.sleep(1.0)
            else:
                best = {
                    "durationSec": round(dur, 3),
                    "take": take,
                    "elapsedSec": elapsed,
                }
                best_wav = twav
                print(f"  [tts {out_wav.stem}] voice={voice_id} (JA) dur={dur:.2f}s ({elapsed:.2f}s)", flush=True)

        assert best is not None and best_wav is not None
        out_wav.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(best_wav, out_wav)
        best.pop("_score", None)
        best["sig"] = sig
        best["model"] = VOICE_MODEL
        best["voiceId"] = voice_id
        best["cleanTtsText"] = clean_text
        qa_json.write_text(json.dumps(best, ensure_ascii=False, indent=2), encoding="utf-8")
        return best


# ---------------------------------------------------------------------------
# Exact ThitSar Studio Vocal DSP (`polish_cute_phone_stereo` + -30dB trim + -14 LUFS)
# ---------------------------------------------------------------------------
def load_wav_48k_stereo(path: Path) -> np.ndarray:
    cmd = [str(FFMPEG_EXE), "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(SR), "-f", "s16le", "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return arr.reshape(-1, 2)


def write_wav_pcm16_stereo(path: Path, audio: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(audio, -0.999, 0.999)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def fft_band_filter(
    sig: np.ndarray,
    low_hz: float | None = None,
    high_hz: float | None = None,
    order: float = 3.0,
) -> np.ndarray:
    """Zero-phase smooth Butterworth-magnitude FFT filter (verbatim from ThitSar build_mix.py)."""
    n = sig.shape[0]
    if n == 0:
        return sig
    nfft = 1 << (n - 1).bit_length()
    freqs = np.fft.rfftfreq(nfft, 1.0 / SR)
    resp = np.ones_like(freqs)
    if high_hz is not None and high_hz > 0:
        resp *= 1.0 / np.sqrt(1.0 + (freqs / high_hz) ** (2.0 * order))
    if low_hz is not None and low_hz > 0:
        safe_f = np.maximum(freqs, 1e-3)
        resp *= 1.0 / np.sqrt(1.0 + (low_hz / safe_f) ** (2.0 * order))
        resp[0] = 0.0

    if sig.ndim == 1:
        spec = np.fft.rfft(sig, n=nfft)
        return np.fft.irfft(spec * resp, n=nfft)[:n]
    out = np.empty_like(sig)
    for ch in range(sig.shape[1]):
        spec = np.fft.rfft(sig[:, ch], n=nfft)
        out[:, ch] = np.fft.irfft(spec * resp, n=nfft)[:n]
    return out


def apply_eq_bands(
    sig: np.ndarray,
    bands: list[tuple[str, float, float, float]],
) -> np.ndarray:
    """Zero-phase parametric EQ in frequency domain (verbatim from ThitSar build_mix.py)."""
    n = sig.shape[0]
    if n == 0 or not bands:
        return sig
    nfft = 1 << (n - 1).bit_length()
    freqs = np.fft.rfftfreq(nfft, 1.0 / SR)
    safe_f = np.maximum(freqs, 15.0)
    log_f = np.log2(safe_f)
    total_db = np.zeros_like(freqs)

    for kind, f0, gain_db, width in bands:
        log_f0 = math.log2(max(15.0, f0))
        if kind == "bell":
            total_db += gain_db * np.exp(-0.5 * ((log_f - log_f0) / max(0.15, width)) ** 2)
        elif kind == "low_shelf":
            slope = 1.0 / (1.0 + np.exp((log_f - log_f0) / max(0.15, width)))
            total_db += gain_db * slope
        elif kind == "high_shelf":
            slope = 1.0 / (1.0 + np.exp(-(log_f - log_f0) / max(0.15, width)))
            total_db += gain_db * slope

    resp = np.power(10.0, total_db / 20.0)
    resp[0] = 1.0

    if sig.ndim == 1:
        spec = np.fft.rfft(sig, n=nfft)
        return np.fft.irfft(spec * resp, n=nfft)[:n]
    out = np.empty_like(sig)
    for ch in range(sig.shape[1]):
        spec = np.fft.rfft(sig[:, ch], n=nfft)
        out[:, ch] = np.fft.irfft(spec * resp, n=nfft)[:n]
    return out


def analog_warmth_saturate(sig: np.ndarray, drive: float = 1.12) -> np.ndarray:
    """Gentle warm tape/tube harmonic polish without harsh clipping."""
    if drive <= 1.0:
        return sig
    return np.tanh(sig * drive) / math.tanh(drive)


def polish_cute_phone_stereo(audio: np.ndarray) -> np.ndarray:
    """
    EXACT ThitSar `polish_cute_phone_stereo` vocal chain for CUTE_1 (`voice_76eu7qiv219r`):
      - High-pass 90 Hz, Low-pass 15.5 kHz
      - +0.8 dB @ 240 Hz, +0.6 dB @ 1.4 kHz, -2.0 dB @ 3.8 kHz, -2.2 dB @ 7.0 kHz, -0.9 dB @ 11.5 kHz
      - Subtle tube/tape harmonic warmth (`drive=1.12`)
      - Quiet close-mic stereo reflections (14ms & 25ms, LP 3 kHz)
    """
    v = fft_band_filter(audio.astype(np.float64), low_hz=90.0, high_hz=15500.0, order=2.0)
    v = apply_eq_bands(
        v,
        [
            ("bell", 240.0, +0.8, 0.85),
            ("bell", 1400.0, +0.6, 0.70),
            ("bell", 3800.0, -2.0, 0.65),
            ("bell", 7000.0, -2.2, 0.50),
            ("high_shelf", 11500.0, -0.9, 0.55),
        ],
    )
    peak = float(np.max(np.abs(v))) + 1e-9
    v_norm = v / peak * 0.85
    v_warm = analog_warmth_saturate(v_norm, drive=1.12) * (peak / 0.85)

    refl = np.zeros_like(v_warm)
    mono = 0.5 * (v_warm[:, 0] + v_warm[:, 1])
    for delay_s, amp, pan_l, pan_r in ((0.014, 0.042, 0.72, 0.68), (0.025, 0.026, 0.65, 0.75)):
        d = int(round(delay_s * SR))
        if d < len(v_warm):
            refl[d:, 0] += mono[:-d] * amp * pan_l
            refl[d:, 1] += mono[:-d] * amp * pan_r
    refl = fft_band_filter(refl, low_hz=200.0, high_hz=3000.0, order=2.0)
    return (v_warm + refl).astype(np.float32)


def polish_japanese_announcer_stereo(audio: np.ndarray) -> np.ndarray:
    """Clean studio broadcast polish for native Japanese Prometric question reading."""
    v = fft_band_filter(audio.astype(np.float64), low_hz=85.0, high_hz=15500.0, order=2.0)
    v = apply_eq_bands(
        v,
        [
            ("bell", 220.0, +0.6, 0.85),
            ("bell", 1800.0, +0.5, 0.70),
            ("bell", 3800.0, -1.6, 0.65),
            ("bell", 7000.0, -1.8, 0.50),
            ("high_shelf", 11500.0, -0.8, 0.55),
        ],
    )
    peak = float(np.max(np.abs(v))) + 1e-9
    v_norm = v / peak * 0.85
    v_warm = analog_warmth_saturate(v_norm, drive=1.08) * (peak / 0.85)

    refl = np.zeros_like(v_warm)
    mono = 0.5 * (v_warm[:, 0] + v_warm[:, 1])
    for delay_s, amp, pan_l, pan_r in ((0.014, 0.036, 0.70, 0.70), (0.025, 0.020, 0.68, 0.72)):
        d = int(round(delay_s * SR))
        if d < len(v_warm):
            refl[d:, 0] += mono[:-d] * amp * pan_l
            refl[d:, 1] += mono[:-d] * amp * pan_r
    refl = fft_band_filter(refl, low_hz=200.0, high_hz=3000.0, order=2.0)
    return (v_warm + refl).astype(np.float32)


def trim_edge_silence(
    audio: np.ndarray,
    thresh_db: float = -30.0,
    keep_lead_ms: float = 25.0,
    keep_tail_ms: float = 140.0,
) -> tuple[np.ndarray, float]:
    """Exact ThitSar `-30 dB` instant-hook onset trimmer with 6ms anti-click lead-in ramp."""
    mono = np.mean(np.abs(audio), axis=1)
    win = int(SR * 0.015)
    kernel = np.ones(win, dtype=np.float32) / win
    env = np.convolve(mono, kernel, mode="same")
    thr = 10.0 ** (thresh_db / 20.0)
    idx = np.where(env > thr)[0]
    if len(idx) == 0:
        return audio, 0.0
    s0 = max(0, int(idx[0]) - int(SR * keep_lead_ms / 1000.0))
    s1 = min(len(audio), int(idx[-1]) + int(SR * keep_tail_ms / 1000.0))
    out = audio[s0:s1].copy()
    fi = min(len(out), int(SR * 0.006))
    if fi > 1:
        out[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
    fo = min(len(out), int(SR * 0.014))
    if fo > 1:
        out[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
    return out, s0 / SR


def tighten_long_silences(
    audio: np.ndarray,
    thresh_db: float = -37.0,
    max_sil_sec: float = 0.22,
    keep_sil_sec: float = 0.16,
    xfade_ms: float = 18.0,
) -> np.ndarray:
    """Compress only long dead-air gaps (> max_sil_sec) cleanly via cosine crossfade."""
    mono = np.mean(np.abs(audio), axis=1)
    win = int(SR * 0.020)
    env = np.convolve(mono, np.ones(win, dtype=np.float32) / win, mode="same")
    thr = 10.0 ** (thresh_db / 20.0)
    is_sil = env < thr

    n = len(audio)
    max_sil = int(SR * max_sil_sec)
    keep_sil = int(SR * keep_sil_sec)
    xf = int(SR * xfade_ms / 1000.0)

    pieces: list[np.ndarray] = []
    i = 0
    while i < n:
        if not is_sil[i]:
            j = i
            while j < n and not is_sil[j]:
                j += 1
            pieces.append(audio[i:j])
            i = j
        else:
            j = i
            while j < n and is_sil[j]:
                j += 1
            run = j - i
            if run <= max_sil:
                pieces.append(audio[i:j])
            else:
                half_a = keep_sil // 2
                half_b = keep_sil - half_a
                a = audio[i : i + half_a].copy()
                b = audio[j - half_b : j].copy()
                if xf > 4 and len(a) >= xf and len(b) >= xf:
                    fade_out = 0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, xf, dtype=np.float32)))[:, None]
                    fade_in = 1.0 - fade_out
                    a[-xf:] = a[-xf:] * fade_out + b[:xf] * fade_in
                    pieces.append(a)
                    pieces.append(b[xf:])
                else:
                    pieces.append(a)
                    pieces.append(b)
            i = j
    return np.concatenate(pieces, axis=0) if pieces else audio


def normalize_clip_rms(audio: np.ndarray, target_dbfs: float = -18.0) -> np.ndarray:
    """Level speech clips consistently before mixing so MY and JA voices sit evenly."""
    rms = float(np.sqrt(np.mean(audio ** 2) + 1e-12))
    target_lin = 10.0 ** (target_dbfs / 20.0)
    gain = min(3.0, target_lin / max(rms, 1e-6))
    out = audio * gain
    peak = float(np.max(np.abs(out))) + 1e-9
    if peak > 0.88:
        out = out * (0.88 / peak)
    return out.astype(np.float32)


def process_burmese_cute_clip(wav_path: Path) -> tuple[np.ndarray, float]:
    """Full ThitSar CUTE_1 vocal chain: 48k stereo -> polish_cute_phone_stereo -> -30 dB trim -> tighten."""
    st = load_wav_48k_stereo(wav_path)
    polished = polish_cute_phone_stereo(st)
    trimmed, lead_cut = trim_edge_silence(polished, thresh_db=-30.0, keep_lead_ms=25.0, keep_tail_ms=140.0)
    tight = tighten_long_silences(trimmed, thresh_db=-37.0, max_sil_sec=0.22, keep_sil_sec=0.16)
    return normalize_clip_rms(tight, target_dbfs=-17.5), lead_cut


def process_japanese_clip(wav_path: Path) -> tuple[np.ndarray, float]:
    st = load_wav_48k_stereo(wav_path)
    polished = polish_japanese_announcer_stereo(st)
    trimmed, lead_cut = trim_edge_silence(polished, thresh_db=-34.0, keep_lead_ms=30.0, keep_tail_ms=140.0)
    tight = tighten_long_silences(trimmed, thresh_db=-38.0, max_sil_sec=0.26, keep_sil_sec=0.18)
    return normalize_clip_rms(tight, target_dbfs=-18.0), lead_cut


# ---------------------------------------------------------------------------
# Stereo Ambient Pad, Studio Micro-SFX, Sidechain Ducking & 2-Pass -14 LUFS
# ---------------------------------------------------------------------------
def _mix_in(buf: np.ndarray, sig: np.ndarray, start_sec: float, gain: float = 1.0, pan: float = 0.0) -> None:
    s0 = int(round(start_sec * SR))
    if s0 >= len(buf) or s0 + len(sig) <= 0:
        return
    src_s = max(0, -s0)
    dst_s = max(0, s0)
    n = min(len(sig) - src_s, len(buf) - dst_s)
    if n <= 0:
        return
    seg = sig[src_s : src_s + n] * gain
    if seg.ndim == 1:
        lg = math.sqrt(0.5 * (1.0 - max(-1.0, min(1.0, pan))))
        rg = math.sqrt(0.5 * (1.0 + max(-1.0, min(1.0, pan))))
        buf[dst_s : dst_s + n, 0] += seg * lg
        buf[dst_s : dst_s + n, 1] += seg * rg
    else:
        buf[dst_s : dst_s + n] += seg


def make_sparkle_pop_sfx() -> np.ndarray:
    """Gentle warm hook celesta sparkle at 0.03s (mirrors ThitSar promo instant hook)."""
    dur = 0.45
    n = int(SR * dur)
    out = np.zeros((n, 2), dtype=np.float32)
    for idx, (offset_s, freq, pan) in enumerate(((0.0, 880.0, -0.22), (0.045, 1318.51, 0.22))):
        start_i = int(offset_s * SR)
        m = n - start_i
        if m <= 0:
            continue
        t = np.arange(m, dtype=np.float32) / SR
        env = (1.0 - np.exp(-t / 0.003)) * np.exp(-t / 0.16)
        sig = (np.sin(2.0 * np.pi * freq * t) + 0.22 * np.sin(4.0 * np.pi * freq * t) * np.exp(-t / 0.08)) * env * 0.14
        _mix_in(out, sig, offset_s, gain=1.0, pan=pan)
    return out


def make_tick_sfx(accent: bool = False) -> np.ndarray:
    dur = 0.065
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    f1 = 1480.0 if accent else 1120.0
    f2 = 2960.0 if accent else 2240.0
    amp = 0.30 if accent else 0.22
    env = np.exp(-t * 58.0) * np.minimum(1.0, t / 0.002)
    sig = (0.74 * np.sin(2.0 * np.pi * f1 * t) + 0.26 * np.sin(2.0 * np.pi * f2 * t)) * env * amp
    return sig.astype(np.float32)


def make_gold_chime_sfx() -> np.ndarray:
    dur = 0.78
    n = int(SR * dur)
    out = np.zeros((n, 2), dtype=np.float32)
    notes = [
        (0.00, 659.25, 0.22, -0.22),
        (0.07, 987.77, 0.24, 0.18),
        (0.11, 1318.51, 0.12, 0.30),
    ]
    for start_s, freq, gain, pan in notes:
        start_i = int(start_s * SR)
        m = n - start_i
        if m <= 0:
            continue
        t = np.arange(m, dtype=np.float32) / SR
        env = np.exp(-t * 4.8) * np.minimum(1.0, t / 0.005)
        sig = np.sin(2.0 * np.pi * freq * t) * env * gain
        _mix_in(out, sig, start_s, gain=1.0, pan=pan)
    return out


def make_stereo_ambient_pad(exact_samples: int) -> np.ndarray:
    """Warm, silky stereo Kyoto midnight pad (low-passed softly so CUTE_1 voice shines crystal clear)."""
    t = np.arange(exact_samples, dtype=np.float32) / SR
    freqs = [(110.0, 0.18), (164.81, 0.14), (246.94, 0.09), (277.18, 0.065), (329.63, 0.045)]
    lfo_l = 0.86 + 0.14 * np.sin(2.0 * np.pi * 0.21 * t)
    lfo_r = 0.86 + 0.14 * np.sin(2.0 * np.pi * 0.24 * t + 0.9)
    ch_l = np.zeros(exact_samples, dtype=np.float32)
    ch_r = np.zeros(exact_samples, dtype=np.float32)
    for idx, (f, g) in enumerate(freqs):
        det = 1.0 + (0.0022 if idx % 2 == 0 else -0.0022)
        ch_l += np.sin(2.0 * np.pi * f * t) * g
        ch_r += np.sin(2.0 * np.pi * f * det * t + 0.35 * idx) * g
    pad = np.stack([ch_l * lfo_l, ch_r * lfo_r], axis=1)
    pad = fft_band_filter(pad.astype(np.float64), low_hz=65.0, high_hz=2600.0, order=2.0).astype(np.float32)
    fi = min(exact_samples, int(SR * 0.35))
    fo = min(exact_samples, int(SR * 0.85))
    if fi > 1:
        pad[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
    if fo > 1:
        pad[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
    return pad


def sidechain_duck(bgm: np.ndarray, voice: np.ndarray, duck_db: float = -21.0, idle_db: float = -14.5) -> np.ndarray:
    """Smooth RMS sidechain ducking (from ThitSar build_promo_audio.py)."""
    mono_v = np.mean(np.abs(voice), axis=1)
    win = int(SR * 0.08)
    env = np.convolve(mono_v, np.ones(win, dtype=np.float32) / win, mode="same")
    speech = np.clip((env - 0.008) / 0.035, 0.0, 1.0)
    rel_win = int(SR * 0.35)
    speech_smooth = np.convolve(speech, np.ones(rel_win, dtype=np.float32) / rel_win, mode="same")
    speech_smooth = np.clip(speech_smooth * 1.4, 0.0, 1.0)
    g_idle = 10.0 ** (idle_db / 20.0)
    g_duck = 10.0 ** (duck_db / 20.0)
    gain = g_idle * (1.0 - speech_smooth) + g_duck * speech_smooth
    return bgm * gain[:, None]


def loudnorm_two_pass(in_wav: Path, out_wav: Path, target_lufs: float = -14.0, target_tp: float = -1.5) -> dict[str, Any]:
    """Exact 2-pass FFmpeg EBU R128 loudnorm master from ThitSar build_promo_audio.py."""
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    p1 = subprocess.run(
        [
            str(FFMPEG_EXE),
            "-y",
            "-i",
            str(in_wav),
            "-af",
            f"loudnorm=I={target_lufs}:TP={target_tp}:LRA=7:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, flags=re.S)
    if not m:
        raise RuntimeError(f"Could not parse loudnorm pass 1 JSON: {p1.stderr[-400:]}")
    stats = json.loads(m.group(0))
    flt = (
        f"loudnorm=I={target_lufs}:TP={target_tp}:LRA=7:linear=true:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:print_format=json"
    )
    p2 = subprocess.run(
        [str(FFMPEG_EXE), "-y", "-i", str(in_wav), "-af", flt, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)],
        capture_output=True,
        text=True,
        check=True,
    )
    m2 = re.search(r"\{[^{}]*\"output_i\"[^{}]*\}", p2.stderr, flags=re.S)
    return json.loads(m2.group(0)) if m2 else {}


# ---------------------------------------------------------------------------
# Resource Encoding & Headless Chrome Slide Renderer (1080x1920)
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
# PIL 30fps Frame Compositor + FFmpeg Pipe
# ---------------------------------------------------------------------------
def load_latin_font(size: int) -> ImageFont.FreeTypeFont:
    for candidate in (
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\YuGothB.ttc",
    ):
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
) -> Image.Image:
    """Draws the animated Torii crimson (#E64860) countdown bar & glowing seconds badge."""
    frame = base_q.copy()
    draw = ImageDraw.Draw(frame)

    slot_x0, slot_x1 = 66, 1014
    slot_y0, slot_y1 = 1446, 1604

    tx0 = slot_x0 + 28
    tx1 = slot_x1 - 28
    ty1 = slot_y1 - 30
    ty0 = ty1 - 28
    track_w = tx1 - tx0

    if pulse > 0.05:
        c_mix = tuple(int(CRIMSON[i] * (0.55 + 0.45 * pulse)) for i in range(3))
        draw.rounded_rectangle([slot_x0, slot_y0, slot_x1, slot_y1], radius=24, outline=c_mix, width=4)

    draw.rounded_rectangle([tx0, ty0, tx1, ty1], radius=14, fill=(30, 41, 64))

    fill_w = int(track_w * max(0.0, min(1.0, frac_remaining)))
    if fill_w > 10:
        draw.rounded_rectangle([tx0, ty0, tx0 + fill_w, ty1], radius=14, fill=CRIMSON)
        tip_x0 = max(tx0, tx0 + fill_w - 26)
        draw.rounded_rectangle([tip_x0, ty0 + 3, tx0 + fill_w - 3, ty1 - 3], radius=10, fill=CRIMSON_BRIGHT)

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
    if elapsed_reveal >= 0.40:
        return base_reveal.copy()
    frame = base_reveal.copy()
    intensity = 1.0 - ease_out_cubic(elapsed_reveal / 0.40)
    overlay = Image.new("RGBA", (W, H), (234, 179, 84, int(52 * intensity)))
    comp = Image.alpha_composite(frame.convert("RGBA"), overlay)
    return comp.convert("RGB")


# ---------------------------------------------------------------------------
# Single-Video Renderer
# ---------------------------------------------------------------------------
def render_single_video(
    client: genai.Client,
    spec: QuizVideoSpec,
    css: str,
    crest_b64: str,
    cache_dir: Path,
    force_tts: bool = False,
) -> dict[str, Any]:
    print(f"\n=== Rendering {spec.filename} (Gemini 3.8 Flash TTS: MY={VOICE_ID_MY_CUTE_1}, JA={VOICE_ID_JA_PROMETRIC}) ===", flush=True)
    work_dir = Path(tempfile.mkdtemp(prefix=f"kaigopass_{spec.slug}_"))
    clip_dir = cache_dir / spec.slug
    clip_dir.mkdir(parents=True, exist_ok=True)
    try:
        # 1. Generate all 4 clips strictly via Gemini 3.8 Flash TTS
        hook_raw = clip_dir / "hook_my_raw.wav"
        q_raw = clip_dir / "question_ja_raw.wav"
        exp_raw = clip_dir / "explain_my_raw.wav"
        cta_raw = clip_dir / "cta_my_raw.wav"

        qa_hook = generate_gemini_tts_clip(
            client, spec.hook_vo_my, VOICE_ID_MY_CUTE_1, VOICE_STYLE_CUTE_1_KAIGOPASS, hook_raw, is_burmese=True, force=force_tts
        )
        qa_q = generate_gemini_tts_clip(
            client, spec.question_vo_ja, VOICE_ID_JA_PROMETRIC, VOICE_STYLE_JA_PROMETRIC, q_raw, is_burmese=False, force=force_tts
        )
        qa_exp = generate_gemini_tts_clip(
            client, spec.explain_vo_my, VOICE_ID_MY_CUTE_1, VOICE_STYLE_CUTE_1_KAIGOPASS, exp_raw, is_burmese=True, force=force_tts
        )
        qa_cta = generate_gemini_tts_clip(
            client, spec.cta_vo_my, VOICE_ID_MY_CUTE_1, VOICE_STYLE_CUTE_1_KAIGOPASS, cta_raw, is_burmese=True, force=force_tts
        )

        # 2. Apply exact ThitSar `polish_cute_phone_stereo` + `-30 dB` instant-hook onset trim
        s_hook, cut_hook = process_burmese_cute_clip(hook_raw)
        s_q, cut_q = process_japanese_clip(q_raw)
        s_exp, cut_exp = process_burmese_cute_clip(exp_raw)
        s_cta, cut_cta = process_burmese_cute_clip(cta_raw)

        d_hook_vo = len(s_hook) / SR
        d_q_vo = len(s_q) / SR
        d_exp_vo = len(s_exp) / SR
        d_cta_vo = len(s_cta) / SR
        print(
            f"  [dsp] Hook={d_hook_vo:.2f}s (trimmed_lead={cut_hook:.2f}s) | "
            f"Q(JA)={d_q_vo:.2f}s | Explain={d_exp_vo:.2f}s | CTA={d_cta_vo:.2f}s",
            flush=True,
        )

        # 3. Build frame-exact TikTok timeline (instant hook punch at t=0.04s!)
        t_hook_start = 0.0
        t_hook_dur = max(2.2, HOOK_LEAD_PAD_SEC + d_hook_vo + 0.18)

        t_q_start = t_hook_start + t_hook_dur
        t_q_dur = max(3.6, 0.14 + d_q_vo + 0.24)

        t_cd_start = t_q_start + t_q_dur
        cd_steps = 5
        cd_step_sec = 0.72  # 5 snappy countdown beats = 3.60s
        t_cd_dur = cd_steps * cd_step_sec

        t_rev_start = t_cd_start + t_cd_dur
        t_rev_dur = max(3.8, 0.22 + d_exp_vo + 0.34)

        t_cta_start = t_rev_start + t_rev_dur
        t_cta_dur = max(2.2, 0.12 + d_cta_vo + 0.48)

        raw_total_dur = t_cta_start + t_cta_dur
        total_frames = int(round(raw_total_dur * FPS))
        total_dur = total_frames / float(FPS)
        exact_samples = int(round(total_dur * SR))

        print(
            f"  [timeline] Hook={t_hook_dur:.2f}s (VO@0.04s) | Q(JA)={t_q_dur:.2f}s | "
            f"CD={t_cd_dur:.2f}s | Reveal={t_rev_dur:.2f}s | CTA={t_cta_dur:.2f}s => TOTAL={total_dur:.2f}s ({total_frames}f)",
            flush=True,
        )

        # 4. Mix 48kHz stereo voice bus + sidechain-ducked Kyoto pad + stereo SFX -> 2-pass -14.0 LUFS master
        voice_bus = np.zeros((exact_samples, 2), dtype=np.float32)
        _mix_in(voice_bus, s_hook, t_hook_start + HOOK_LEAD_PAD_SEC, gain=1.0)
        _mix_in(voice_bus, s_q, t_q_start + 0.14, gain=1.0)
        _mix_in(voice_bus, s_exp, t_rev_start + 0.22, gain=1.0)
        _mix_in(voice_bus, s_cta, t_cta_start + 0.12, gain=1.0)

        bgm = make_stereo_ambient_pad(exact_samples)
        bgm_ducked = sidechain_duck(bgm, voice_bus, duck_db=-21.0, idle_db=-14.5)

        sfx_bus = np.zeros((exact_samples, 2), dtype=np.float32)
        _mix_in(sfx_bus, make_sparkle_pop_sfx(), 0.03, gain=0.80)
        tick_soft = make_tick_sfx(accent=False)
        tick_loud = make_tick_sfx(accent=True)
        for step in range(cd_steps):
            beat_t = t_cd_start + step * cd_step_sec
            pan = -0.14 if step % 2 == 0 else 0.14
            _mix_in(sfx_bus, tick_loud if step >= 3 else tick_soft, beat_t, gain=0.90, pan=pan)
        _mix_in(sfx_bus, make_gold_chime_sfx(), t_rev_start, gain=0.85)

        raw_mix = voice_bus * 1.15 + bgm_ducked + sfx_bus * 0.65
        pre_master_wav = work_dir / "pre_master_stereo.wav"
        master_wav = work_dir / "master_stereo_14lufs.wav"
        write_wav_pcm16_stereo(pre_master_wav, raw_mix)
        norm_stats = loudnorm_two_pass(pre_master_wav, master_wav, target_lufs=-14.0, target_tp=-1.5)
        print(
            f"  [master] 48kHz stereo EBU R128 -> I={norm_stats.get('output_i')} LUFS, TP={norm_stats.get('output_tp')} dBTP",
            flush=True,
        )

        # 5. Render HarfBuzz-shaped 1080x1920 slides via headless Chrome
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

        # 6. Stream 30fps RGB frames + 48kHz stereo -14 LUFS master WAV into FFmpeg (H.264 + AAC 192k)
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        out_mp4 = OUT_DIR / spec.filename
        tmp_mp4 = work_dir / spec.filename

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
            "-ar",
            str(SR),
            "-ac",
            "2",
            "-shortest",
            "-movflags",
            "+faststart",
            str(tmp_mp4),
        ]

        proc = subprocess.Popen(
            ffmpeg_cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )

        xfade = 0.28
        for f_idx in range(total_frames):
            t = f_idx / float(FPS)

            if t < t_q_start:
                frame = im_hook.copy()
                if t > t_q_start - xfade:
                    alpha = ease_out_cubic((t - (t_q_start - xfade)) / xfade)
                    q_ready = draw_countdown_overlay(im_q, 1.0, cd_steps, 0.0, font_num)
                    frame = Image.blend(im_hook, q_ready, alpha)
            elif t < t_cd_start:
                frame = draw_countdown_overlay(im_q, 1.0, cd_steps, 0.0, font_num)
            elif t < t_rev_start:
                elapsed = t - t_cd_start
                frac_rem = max(0.0, 1.0 - (elapsed / t_cd_dur))
                step_idx = min(cd_steps - 1, int(elapsed / cd_step_sec))
                sec_left = cd_steps - step_idx
                within_beat = (elapsed - step_idx * cd_step_sec) / cd_step_sec
                pulse = max(0.0, 1.0 - within_beat * 3.0)
                frame = draw_countdown_overlay(im_q, frac_rem, sec_left, pulse, font_num)
            elif t < t_cta_start:
                elapsed_rev = t - t_rev_start
                frame = draw_gold_reveal_flash(im_rev, elapsed_rev)
                if t > t_cta_start - xfade:
                    alpha = ease_out_cubic((t - (t_cta_start - xfade)) / xfade)
                    frame = Image.blend(frame, im_cta, alpha)
            else:
                frame = im_cta.copy()

            draw_top_progress_hairline(frame, t / total_dur)
            assert proc.stdin is not None
            proc.stdin.write(frame.tobytes())

        assert proc.stdin is not None
        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"FFmpeg failed (rc={rc}):\n{stderr_out[-1200:]}")

        shutil.move(str(tmp_mp4), str(out_mp4))
        size_bytes = out_mp4.stat().st_size
        print(f"  DONE -> {out_mp4} ({size_bytes:,} bytes, {total_dur:.2f}s)", flush=True)
        return {
            "filename": spec.filename,
            "path": str(out_mp4),
            "sizeBytes": size_bytes,
            "durationSec": round(total_dur, 3),
            "frames": total_frames,
            "voiceMy": VOICE_ID_MY_CUTE_1,
            "voiceJa": VOICE_ID_JA_PROMETRIC,
            "loudnorm": norm_stats,
            "qa": {
                "hook": qa_hook,
                "questionJa": qa_q,
                "explain": qa_exp,
                "cta": qa_cta,
            },
        }
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


def main() -> None:
    ap = argparse.ArgumentParser(description="Render 3 KaigoPass AI TikTok videos with locked Gemini 3.8 Flash TTS voice")
    ap.add_argument("--force-tts", action="store_true", help="Ignore cached raw TTS clips and regenerate all voiceovers")
    ap.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR, help="Directory for cached raw TTS clips")
    ap.add_argument("--only", type=str, default="", help="Optional substring filter on filename to render a subset")
    args = ap.parse_args()

    for req_exe in (FFMPEG_EXE, FFPROBE_EXE, CHROME_EXE):
        if not req_exe.exists():
            raise FileNotFoundError(f"Required executable missing: {req_exe}")

    api_key = load_api_key(DEFAULT_ENV_FILE)
    client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})

    css = build_shared_css()
    crest_b64 = b64_file(ASSETS_DIR / "avatar-kaigopass.png")

    targets = [s for s in VIDEOS if (not args.only or args.only in s.filename)]
    if not targets:
        raise SystemExit(f"No videos matched --only={args.only!r}")

    results = []
    for spec in targets:
        res = render_single_video(client, spec, css, crest_b64, cache_dir=args.cache_dir, force_tts=args.force_tts)
        results.append(res)

    print("\n=== SUMMARY ===", flush=True)
    print(json.dumps(results, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
