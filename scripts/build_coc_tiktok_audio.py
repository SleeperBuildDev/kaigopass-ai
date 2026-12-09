#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
KaigoPass AI — CoC-Style Vertical TikTok Script, Studio Voice & Cartoon SFX Producer

Generates the complete studio audio & frame-accurate timing pack for all 4 CoC-style
vertical TikTok videos:
  1. ep1_keigo_fail        (~20-22s) — Keigo Interview Fail -> Rewind -> Redemption
  2. ep2_book_avalanche    (~22-24s) — Textbook Avalanche -> Maya (မာရာ) 3D Kyoto Magic
  3. ep3_ramen_haccp       (~20-22s) — Chef Takahashi HACCP 10°C-60°C Kitchen Panic
  4. trailer_blender_coc   (~24-26s) — Flagship Blender 3D CoC Trailer

Strict Rules Enforced:
  - 100% Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`, v1beta Interactions API) — ZERO edge-tts!
  - Distinct Character Casting:
      * Aung           -> `Puck`
      * Sensei Sato    -> `Kore`
      * Chef Takahashi -> `Orus`
      * Maya (မာရာ)    -> `voice_76eu7qiv219r` (CUTE_1)
      * Narrator       -> `voice_76eu7qiv219r` (CUTE_1)
  - 100% NFC Unicode, ZERO Unicode emojis, Maya ALWAYS `မာရာ` (NEVER `မာယာ`).
  - Punchy CoC cartoon SFX (48 kHz stereo WAV + MP3) layering studio kits + phone-audible DSP.
  - Broadcast -14.0 LUFS / -1.5 dBTP stereo master mixes with smooth RMS-ducked Kyoto BGM
    plus dry voice+SFX stems and exact ffprobe-measured `scripts_and_timing.json`.

Outputs:
  - G:\kaigopass-ai\marketing\videos\coc_tiktoks\audio\sfx\*.{wav,mp3}
  - G:\kaigopass-ai\marketing\videos\coc_tiktoks\audio\voices\<video_id>\*.{wav,mp3}
  - G:\kaigopass-ai\marketing\videos\coc_tiktoks\audio\mixes\<video_id>_{master,voice_sfx}.{wav,mp3}
  - G:\kaigopass-ai\marketing\videos\coc_tiktoks\scripts_and_timing.json
"""

from __future__ import annotations

import argparse
import base64
import concurrent.futures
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
import unicodedata
import wave
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
from google import genai
from google.genai import types as genai_types
from scipy import signal

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
ROOT = Path(r"G:\kaigopass-ai")
OUT_BASE = ROOT / "marketing" / "videos" / "coc_tiktoks"
AUDIO_DIR = OUT_BASE / "audio"
SFX_DIR = AUDIO_DIR / "sfx"
VOICES_DIR = AUDIO_DIR / "voices"
MIXES_DIR = AUDIO_DIR / "mixes"
CACHE_DIR = AUDIO_DIR / "_tts_cache"
TIMING_JSON = OUT_BASE / "scripts_and_timing.json"
BGM_DIR = ROOT / "public" / "audio" / "bgm"

ENV_FILE = Path(r"C:\Users\MyPC\tools\media_keys.env")
FFMPEG_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffmpeg.exe")
FFPROBE_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffprobe.exe")

GADZHI_SFX_LIB = Path(
    r"C:\Users\MyPC\.gemini\config\plugins\gadzhi-talking-head\skills\gadzhi-talking-head"
    r"\assets\remotion-template\public\sfx\lib"
)
OPENMONTAGE_SFX_DIR = Path(
    r"C:\Users\MyPC\tools\OpenMontage\.agents\skills\hyperframes-media\assets\sfx"
)

SR = 48000
FPS = 30
VOICE_MODEL = "gemini-3.8-flash-tts"
VOICE_CUTE_1 = "voice_76eu7qiv219r"

FORBIDDEN_MAYA_SPELLING = "\u1019\u102c\u101a\u102c"  # မာယာ — NEVER allowed!
FORBIDDEN_VOWEL_SLIPS = [
    "ပေးမော့",
    "မော့",
    "လိမ့်မော့",
    "သုံးမော့",
    "ရမော့",
    "ဖြေမော့",
    "သာမန်စက္ကူ",
]

EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\U00002600-\U000027BF"
    "\U0000FE0F"
    "\U0000200D"
    "]",
    flags=re.UNICODE,
)

# ---------------------------------------------------------------------------
# Voice Cast & Acting Styles
# ---------------------------------------------------------------------------
CAST_VOICES: dict[str, str] = {
    "aung": "Puck",
    "sensei_sato": "Kore",
    "chef_takahashi": "Orus",
    "maya": VOICE_CUTE_1,
    "narrator": VOICE_CUTE_1,
}

STYLES: dict[str, str] = {
    "narrator_hook": (
        "Native Burmese speaker. Adorable, bright, energetic young Burmese girl narrating a fast-paced "
        "Clash-of-Clans style animated comedy TikTok — instant hook punch from syllable one, playful "
        "smiling comedic timing, super crisp conversational Yangon Burmese, zero hesitation, zero robotic cadence."
    ),
    "narrator_fast": (
        "Native Burmese speaker. Lively, cheerful, upbeat young Burmese girl host delivering a punchy "
        "TikTok game reveal and tip — brisk crisp rhythm, warm smile in voice, crystal clear Burmese "
        "pronunciation with natural English/Japanese game terms (KaigoPass AI, Keigo, Exam Hall), zero robotic cadence."
    ),
    "narrator_cta": (
        "Native Burmese speaker. Warm, joyful, encouraging young Burmese girl closing a viral game ad "
        "with bright celebratory sparkle — smooth clear pronunciation of KaigoPass AI, Bio Link, and "
        "Telegram KaigoPass MM, crisp energetic finish, zero robotic cadence."
    ),
    "maya_warm": (
        "Native Burmese speaker. Warm, charismatic, adorable young Burmese female author and co-founder "
        "appearing like a cheerful hero guide in a 3D Kyoto animated ad — crisp instant start, bright "
        "smiling intonation, pronouncing မာရာ cleanly as 'Ma-ra', natural reading of KaigoPass AI, zero robotic cadence."
    ),
    "aung_panic": (
        "Native Burmese speaker. Funny, expressive young Burmese man in his early 20s in a playful "
        "animated comedy game ad — dramatic slapstick cartoon panic and relatable comedic energy, "
        "crisp natural Yangon Burmese, immediate energetic onset, zero robotic cadence."
    ),
    "aung_proud": (
        "Native Burmese speaker. Cheerful, upbeat, enthusiastic young Burmese man in his early 20s "
        "celebrating a big game level-up triumph — bright smiling heroic energy, crisp natural Yangon Burmese, zero hesitation."
    ),
    "aung_ja_casual": (
        "Young male student speaking overly casual, cheeky Tokyo Japanese with playful misplaced confidence "
        "in a comedy cartoon interview — breezy casual tone ('Un! Okke da yo!'), crisp immediate start."
    ),
    "aung_ja_keigo": (
        "Energetic, polite young male student speaking crisp, proud, respectful standard Tokyo Japanese Keigo "
        "with confident interview poise ('Kashikomarimashita! Yoroshiku onegaishimasu!'), clear immediate start."
    ),
    "sensei_polite": (
        "Native Japanese female caregiver interviewer speaking warm, crisp, polite standard Tokyo Japanese "
        "at a brisk animated-ad cadence — clear refined articulation, immediate start, zero hesitation."
    ),
    "sensei_shocked": (
        "Native Japanese female teacher reacting with hilarious animated comedy shock and playful surprise "
        "in standard Tokyo Japanese ('Eh?! Sore wa tameguchi desu yo!'), lively expressive game-ad acting, immediate start."
    ),
    "sensei_cheer": (
        "Native Japanese female sensei beaming with warm delighted praise and celebratory excitement in "
        "standard Tokyo Japanese — crisp bright smiling voice, immediate start."
    ),
    "chef_panic": (
        "Native Japanese male ramen master chef shouting with passionate, hilarious cartoon kitchen urgency "
        "in lively Tokyo Japanese — booming expressive comedy energy, crisp immediate onset."
    ),
    "chef_proud": (
        "Native Japanese male ramen master chef celebrating warmly with hearty booming pride and a big smile "
        "in lively Tokyo Japanese — triumphant kitchen energy, immediate start."
    ),
}


@dataclass
class SfxCueSpec:
    sfx: str
    offset_s: float = 0.0  # Relative to beat start_s (can be negative for pre-beat punch!)
    gain_db: float = -3.0


@dataclass
class BeatSpec:
    beat_id: str
    speaker: str
    language: str  # "my" | "ja"
    style_key: str
    tts_text: str
    caption_my: str
    highlight_my: list[str]
    highlight_color: str  # "red" | "gold"
    scene_cue: str
    act: str = "main"
    caption_jp: str = ""
    pre_gap_s: float = 0.16  # Gap before this beat's voice starts
    sfx_cues: list[SfxCueSpec] = field(default_factory=list)
    pause_bgm_at_pre_gap: bool = False  # Record-scratch comedic BGM stop!


@dataclass
class EpisodeSpec:
    video_id: str
    title: str
    target_min_s: float
    target_max_s: float
    bgm_file: str
    bgm_offset_s: float
    outro_tail_s: float
    beats: list[BeatSpec]


# ---------------------------------------------------------------------------
# All 4 CoC-Style TikTok Scripts (100% NFC, ZERO Emojis, Maya = မာရာ)
# ---------------------------------------------------------------------------
EPISODES: list[EpisodeSpec] = [
    # =========================================================================
    # EP 1: Keigo Interview Fail -> Rewind -> Redemption (Target: 20-22s)
    # =========================================================================
    EpisodeSpec(
        video_id="ep1_keigo_fail",
        title="EP 1: Kyoto Keigo Interview Fail -> Rewind -> Redemption",
        target_min_s=20.0,
        target_max_s=22.0,
        bgm_file="bgm_morning.mp3",
        bgm_offset_s=8.0,
        outro_tail_s=0.65,
        beats=[
            BeatSpec(
                beat_id="ep1_b01_hook",
                speaker="narrator",
                language="my",
                style_key="narrator_hook",
                tts_text="ဂျပန် အင်တာဗျူးမှာ ဒီတစ်ခွန်းပြောမိရင် ပွဲပြီးပြီနော်!",
                caption_my="ဂျပန် အင်တာဗျူးမှာ ဒီတစ်ခွန်းပြောမိရင် ပွဲပြီးပြီ!",
                highlight_my=["ဒီတစ်ခွန်း", "ပွဲပြီးပြီ!"],
                highlight_color="red",
                scene_cue="interview_walk_in",
                act="act1_setup",
                pre_gap_s=0.04,
                sfx_cues=[SfxCueSpec("whoosh", 0.0, -3.5)],
            ),
            BeatSpec(
                beat_id="ep1_b02_sensei_ask",
                speaker="sensei_sato",
                language="ja",
                style_key="sensei_polite",
                tts_text="では、明日のシフトをお願いできますか？",
                caption_my="Sensei: မနက်ဖြန် အလုပ်ဆင်းပေးလို့ ရမလား?",
                caption_jp="明日のシフトをお願いできますか？",
                highlight_my=["မနက်ဖြန် အလုပ်ဆင်း"],
                highlight_color="gold",
                scene_cue="sensei_interview_prompt",
                act="act1_setup",
                pre_gap_s=0.14,
                sfx_cues=[SfxCueSpec("pop", -0.04, -5.0)],
            ),
            BeatSpec(
                beat_id="ep1_b03_aung_fail",
                speaker="aung",
                language="ja",
                style_key="aung_ja_casual",
                tts_text="うん！オッケーだよ！",
                caption_my="အောင်: အွန်း! အိုကေတယ်လေ!",
                caption_jp="うん！オッケーだよ！",
                highlight_my=["အွန်း!", "အိုကေတယ်လေ!"],
                highlight_color="red",
                scene_cue="aung_casual_fail",
                act="act2_fail",
                pre_gap_s=0.12,
                sfx_cues=[SfxCueSpec("boing", 0.02, -4.5)],
            ),
            BeatSpec(
                beat_id="ep1_b04_buzzer_faint",
                speaker="sensei_sato",
                language="ja",
                style_key="sensei_shocked",
                tts_text="えっ！？ タメ口ですよ！",
                caption_my="RED FAIL! ရိုင်းတဲ့စကား ဖြစ်သွားပြီ!",
                caption_jp="えっ！？ タメ口ですよ！",
                highlight_my=["RED FAIL!", "ရိုင်းတဲ့စကား"],
                highlight_color="red",
                scene_cue="red_buzzer_mochi_faint",
                act="act2_fail",
                pre_gap_s=0.40,
                sfx_cues=[
                    SfxCueSpec("buzzer", -0.36, -1.5),
                    SfxCueSpec("bonk", 0.15, -3.0),
                    SfxCueSpec("shiba_bark", 0.60, -4.5),
                ],
            ),
            BeatSpec(
                beat_id="ep1_b05_rewind",
                speaker="narrator",
                language="my",
                style_key="narrator_hook",
                tts_text="ဟိတ်၊ ခဏရပ်! နောက်ပြန်ရစ်ပြီး ပြန်စမယ်နော်!",
                caption_my="ခဏရပ်! နောက်ပြန်ရစ်ပြီး ပြန်စမယ်!",
                highlight_my=["ခဏရပ်!", "နောက်ပြန်ရစ်"],
                highlight_color="gold",
                scene_cue="record_scratch_rewind",
                act="act3_rewind_dojo",
                pre_gap_s=0.48,
                pause_bgm_at_pre_gap=True,
                sfx_cues=[
                    SfxCueSpec("record_scratch", -0.46, -1.5),
                    SfxCueSpec("rewind_whoosh", -0.06, -3.5),
                ],
            ),
            BeatSpec(
                beat_id="ep1_b06_app_keigo",
                speaker="narrator",
                language="my",
                style_key="narrator_fast",
                tts_text="KaigoPass AI Keigo ဒိုဂျိုမှာ လေ့ကျင့်လိုက်!",
                caption_my="KaigoPass AI Keigo ဒိုဂျိုမှာ အသံထွက် လေ့ကျင့်!",
                highlight_my=["KaigoPass AI", "Keigo ဒိုဂျို"],
                highlight_color="gold",
                scene_cue="app_reveal_keigo_dojo",
                act="act3_rewind_dojo",
                pre_gap_s=0.14,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.04, -4.0),
                    SfxCueSpec("ding", 1.25, -5.5),
                ],
            ),
            BeatSpec(
                beat_id="ep1_b07_aung_nail",
                speaker="aung",
                language="ja",
                style_key="aung_ja_keigo",
                tts_text="かしこまりました！よろしくお願いいたします！",
                caption_my="အောင်: ကာရှိကိုမာရိမာရှိတ! (100/100 PASS)",
                caption_jp="かしこまりました！よろしくお願いいたします！",
                highlight_my=["ကာရှိကိုမာရိမာရှိတ!", "100/100 PASS"],
                highlight_color="gold",
                scene_cue="aung_keigo_triumph",
                act="act4_redemption",
                pre_gap_s=0.14,
                sfx_cues=[SfxCueSpec("ding", 1.25, -2.5)],
            ),
            BeatSpec(
                beat_id="ep1_b08_levelup",
                speaker="sensei_sato",
                language="ja",
                style_key="sensei_cheer",
                tts_text="素晴らしい！合格ですよ！",
                caption_my="LEVEL UP! အင်တာဗျူး တစ်ခါတည်း အောင်ပြီ!",
                caption_jp="素晴らしい！合格ですよ！",
                highlight_my=["LEVEL UP!", "တစ်ခါတည်း အောင်ပြီ!"],
                highlight_color="gold",
                scene_cue="golden_sakura_levelup",
                act="act4_redemption",
                pre_gap_s=0.18,
                sfx_cues=[
                    SfxCueSpec("sparkle_levelup", -0.06, -1.5),
                    SfxCueSpec("shiba_bark", 0.72, -4.5),
                ],
            ),
            BeatSpec(
                beat_id="ep1_b09_cta",
                speaker="narrator",
                language="my",
                style_key="narrator_cta",
                tts_text="KaigoPass AI မှာ အခမဲ့ ဆော့လိုက်! Bio Link မှာ ဝင်နော်!",
                caption_my="KaigoPass AI အခမဲ့ ဆော့မယ်! Bio Link / t.me/kaigopassmm",
                highlight_my=["KaigoPass AI", "အခမဲ့", "t.me/kaigopassmm"],
                highlight_color="gold",
                scene_cue="cta_kyoto_card",
                act="act5_cta",
                pre_gap_s=0.16,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.05, -4.5),
                    SfxCueSpec("pop", 2.1, -5.5),
                ],
            ),
        ],
    ),
    # =========================================================================
    # EP 2: Textbook Avalanche -> Maya (မာရာ) Transforms into 3D Kyoto Town (Target: 22-24s)
    # =========================================================================
    EpisodeSpec(
        video_id="ep2_book_avalanche",
        title="EP 2: Textbook Avalanche -> Maya (မာရာ) 3D Kyoto Study Town",
        target_min_s=22.0,
        target_max_s=24.0,
        bgm_file="bgm_evening.mp3",
        bgm_offset_s=10.0,
        outro_tail_s=0.70,
        beats=[
            BeatSpec(
                beat_id="ep2_b01_hook",
                speaker="narrator",
                language="my",
                style_key="narrator_hook",
                tts_text="SSW စာအုပ်အထူကြီးတွေ ဖတ်ရတာ အိပ်ငိုက်နေပြီလား?",
                caption_my="SSW စာအုပ်အထူကြီးတွေ ဖတ်ရတာ အိပ်ငိုက်နေပြီလား?",
                highlight_my=["SSW စာအုပ်အထူကြီးတွေ", "အိပ်ငိုက်"],
                highlight_color="red",
                scene_cue="giant_pdf_tower",
                act="act1_avalanche",
                pre_gap_s=0.04,
                sfx_cues=[SfxCueSpec("whoosh", 0.0, -3.5)],
            ),
            BeatSpec(
                beat_id="ep2_b02_avalanche",
                speaker="aung",
                language="my",
                style_key="aung_panic",
                tts_text="အား! စာအုပ်တွေ ပိကုန်ပြီဗျ!",
                caption_my="အောင်: အား! PDF တွေ ပိကုန်ပြီ! ကယ်ကြပါဦး!",
                highlight_my=["အား!", "PDF တွေ ပိကုန်ပြီ!"],
                highlight_color="red",
                scene_cue="book_avalanche_bury",
                act="act1_avalanche",
                pre_gap_s=0.35,
                sfx_cues=[
                    SfxCueSpec("book_thud", -0.32, -1.0),
                    SfxCueSpec("bonk", 0.18, -2.5),
                    SfxCueSpec("shiba_bark", 1.05, -4.0),
                ],
            ),
            BeatSpec(
                beat_id="ep2_b03_maya_arrive",
                speaker="maya",
                language="my",
                style_key="maya_warm",
                tts_text="ဟိတ်၊ ကိုအောင်! မာရာပါရှင်။ စာအုပ်ပုံကြီးထဲ မနေနဲ့တော့နော်!",
                caption_my="မာရာ (Co-Founder): စာအုပ်ပုံကြီးထဲ မနေနဲ့တော့နော်!",
                highlight_my=["မာရာ", "စာအုပ်ပုံကြီး"],
                highlight_color="gold",
                scene_cue="maya_hero_entrance",
                act="act2_maya_magic",
                pre_gap_s=0.22,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.10, -3.5),
                    SfxCueSpec("ding", 0.35, -5.0),
                ],
            ),
            BeatSpec(
                beat_id="ep2_b04_notebook_tap",
                speaker="maya",
                language="my",
                style_key="maya_warm",
                tts_text="မာရာ့ မှတ်စုစာအုပ် တစ်ချက်တို့ရင် 3D ကျိုတိုမြို့ ဖြစ်ပြီ!",
                caption_my="မှတ်စုစာအုပ် တစ်ချက်တို့ — 3D ကျိုတိုမြို့လေး ဖြစ်သွားပြီ!",
                highlight_my=["တစ်ချက်တို့", "3D ကျိုတိုမြို့လေး"],
                highlight_color="gold",
                scene_cue="notebook_magic_transform",
                act="act2_maya_magic",
                pre_gap_s=0.20,
                sfx_cues=[
                    SfxCueSpec("boing", 0.10, -4.5),
                    SfxCueSpec("sparkle_levelup", 0.75, -1.5),
                ],
            ),
            BeatSpec(
                beat_id="ep2_b05_app_town",
                speaker="narrator",
                language="my",
                style_key="narrator_fast",
                tts_text="မေးခွန်း တစ်ထောင့်သုံးရာကျော်၊ ဆယ်သုတ်လုံး ဂိမ်းဆော့သလို ဖြေမယ်!",
                caption_my="မေးခွန်း 1,305+ နဲ့ 10 Batches ကို ဂိမ်းဆော့သလို ဖြေမယ်!",
                highlight_my=["1,305+", "10 Batches", "ဂိမ်းဆော့သလို"],
                highlight_color="gold",
                scene_cue="app_reveal_kyoto_batches",
                act="act3_app_reveal",
                pre_gap_s=0.20,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.05, -4.0),
                    SfxCueSpec("pop", 1.35, -5.0),
                    SfxCueSpec("ding", 2.35, -4.5),
                ],
            ),
            BeatSpec(
                beat_id="ep2_b06_aung_wow",
                speaker="aung",
                language="my",
                style_key="aung_proud",
                tts_text="ဝိုး! ဒီလိုဆို စာမေးပွဲ အောင်ပြီဗျ!",
                caption_my="အောင်: ဒီလိုသာဆို စာမေးပွဲ တစ်ခါတည်း အောင်ပြီဗျ!",
                highlight_my=["တစ်ခါတည်း အောင်ပြီဗျ!"],
                highlight_color="gold",
                scene_cue="sunset_celebration_jump",
                act="act4_celebration",
                pre_gap_s=0.20,
                sfx_cues=[
                    SfxCueSpec("boing", 0.02, -4.0),
                    SfxCueSpec("shiba_bark", 1.15, -4.0),
                ],
            ),
            BeatSpec(
                beat_id="ep2_b07_maya_cta",
                speaker="maya",
                language="my",
                style_key="maya_warm",
                tts_text="KaigoPass AI မှာ အခမဲ့ ကစားလိုက်ပါနော်! Bio Link မှာ ဝင်ဆော့ရှင်!",
                caption_my="KaigoPass AI အခမဲ့ ဆော့မယ်! Bio Link / t.me/kaigopassmm",
                highlight_my=["KaigoPass AI", "အခမဲ့", "t.me/kaigopassmm"],
                highlight_color="gold",
                scene_cue="cta_sunset_card",
                act="act5_cta",
                pre_gap_s=0.22,
                sfx_cues=[
                    SfxCueSpec("sparkle_levelup", -0.06, -3.0),
                    SfxCueSpec("pop", 2.3, -5.0),
                ],
            ),
        ],
    ),
    # =========================================================================
    # EP 3: Chef Takahashi HACCP 10°C-60°C Kitchen Panic (Target: 20-22s)
    # =========================================================================
    EpisodeSpec(
        video_id="ep3_ramen_haccp",
        title="EP 3: Chef Takahashi HACCP 10°C-60°C Ramen Panic",
        target_min_s=20.0,
        target_max_s=22.0,
        bgm_file="bgm_afternoon.mp3",
        bgm_offset_s=6.0,
        outro_tail_s=0.65,
        beats=[
            BeatSpec(
                beat_id="ep3_b01_hook",
                speaker="narrator",
                language="my",
                style_key="narrator_hook",
                tts_text="ဂျပန် စားသောက်ဆိုင် SSW မှာ ဒါမသိရင် ဆိုင်ပိတ်ရမယ်နော်!",
                caption_my="စားသောက်ဆိုင် SSW မှာ ဒါမသိရင် ဆိုင်ပိတ်ရမယ်!",
                highlight_my=["စားသောက်ဆိုင် SSW", "ဆိုင်ပိတ်ရမယ်!"],
                highlight_color="red",
                scene_cue="ramen_counter_steam",
                act="act1_setup",
                pre_gap_s=0.04,
                sfx_cues=[SfxCueSpec("whoosh", 0.0, -3.5)],
            ),
            BeatSpec(
                beat_id="ep3_b02_chef_caught",
                speaker="chef_takahashi",
                language="ja",
                style_key="chef_panic",
                tts_text="おい！ラーメンが危険温度帯だ！",
                caption_my="Chef: ဟေ့ အောင်! ရာမန် အန္တရာယ်အပူချိန်ဇုန် ထဲရောက်နေပြီ!",
                caption_jp="おい！ラーメンが危険温度帯だ！",
                highlight_my=["အန္တရာယ်အပူချိန်ဇုန်"],
                highlight_color="red",
                scene_cue="chef_red_alert",
                act="act2_panic",
                pre_gap_s=0.30,
                sfx_cues=[
                    SfxCueSpec("alarm_bell", -0.26, -2.0),
                    SfxCueSpec("buzzer", 1.15, -3.5),
                ],
            ),
            BeatSpec(
                beat_id="ep3_b03_chase",
                speaker="aung",
                language="my",
                style_key="aung_panic",
                tts_text="အား! ဆယ်ကနေ ခြောက်ဆယ်ဒီဂရီက ဘာလဲဗျ!",
                caption_my="အောင်: ဒုက္ခပဲ! 10°C-60°C က ဘာဖြစ်လို့လဲဗျ!",
                highlight_my=["ဒုက္ခပဲ!", "10°C-60°C"],
                highlight_color="red",
                scene_cue="kitchen_slapstick_chase",
                act="act2_panic",
                pre_gap_s=0.14,
                sfx_cues=[
                    SfxCueSpec("boing", 0.0, -4.0),
                    SfxCueSpec("bonk", 0.80, -3.0),
                    SfxCueSpec("shiba_bark", 1.35, -4.5),
                ],
            ),
            BeatSpec(
                beat_id="ep3_b04_haccp_tip",
                speaker="narrator",
                language="my",
                style_key="narrator_fast",
                tts_text="Exam Hall မှာ ကြည့်! ဆယ်ကနေ ခြောက်ဆယ် ဘက်တီးရီးယားဇုန်၊ အပူစာ ခြောက်ဆယ့်ငါးအထက်!",
                caption_my="HACCP: 10°C-60°C ဘက်တီးရီးယားဇုန်! အပူစာ 65°C+ ထိန်း!",
                highlight_my=["10°C-60°C", "65°C+ ထိန်း!"],
                highlight_color="gold",
                scene_cue="app_reveal_exam_haccp",
                act="act3_exam_tip",
                pre_gap_s=0.36,
                pause_bgm_at_pre_gap=True,
                sfx_cues=[
                    SfxCueSpec("record_scratch", -0.34, -2.5),
                    SfxCueSpec("ding", 0.05, -3.0),
                    SfxCueSpec("pop", 1.65, -5.0),
                ],
            ),
            BeatSpec(
                beat_id="ep3_b05_save_shop",
                speaker="chef_takahashi",
                language="ja",
                style_key="chef_proud",
                tts_text="よし、完璧だ！助かった！",
                caption_my="SAVED! LEVEL UP! ဆိုင်ကို ကယ်တင်လိုက်ပြီ!",
                caption_jp="よし、完璧だ！助かった！",
                highlight_my=["SAVED!", "LEVEL UP!"],
                highlight_color="gold",
                scene_cue="ramen_saved_levelup",
                act="act4_victory",
                pre_gap_s=0.16,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.10, -4.0),
                    SfxCueSpec("sparkle_levelup", 0.20, -1.5),
                ],
            ),
            BeatSpec(
                beat_id="ep3_b06_aung_flex",
                speaker="aung",
                language="my",
                style_key="aung_proud",
                tts_text="ခိုင်းဂိုးရော စားသောက်ဆိုင်ပါ အေးဆေးပဲဗျ!",
                caption_my="ခိုင်းဂိုးရော စားသောက်ဆိုင် SSW ပါ အေးဆေးပဲ!",
                highlight_my=["ခိုင်းဂိုး", "စားသောက်ဆိုင် SSW"],
                highlight_color="gold",
                scene_cue="aung_chef_victory",
                act="act4_victory",
                pre_gap_s=0.14,
                sfx_cues=[SfxCueSpec("boing", 0.04, -4.5)],
            ),
            BeatSpec(
                beat_id="ep3_b07_cta",
                speaker="narrator",
                language="my",
                style_key="narrator_cta",
                tts_text="KaigoPass AI မှာ အခမဲ့ ဝင်ဖြေလိုက်! Bio Link မှာ စောင့်နေမယ်နော်!",
                caption_my="KaigoPass AI အခမဲ့ ဝင်ဖြေမယ်! Bio Link / t.me/kaigopassmm",
                highlight_my=["KaigoPass AI", "အခမဲ့", "t.me/kaigopassmm"],
                highlight_color="gold",
                scene_cue="cta_ramen_card",
                act="act5_cta",
                pre_gap_s=0.16,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.05, -4.5),
                    SfxCueSpec("ding", 2.1, -4.5),
                ],
            ),
        ],
    ),
    # =========================================================================
    # FLAGSHIP BLENDER TRAILER: CoC-Style 3D Trailer (Target: 24-26s)
    # 4-Act Arc matched to @coc-blender-trailer:
    #   Act 1 (~0-5s):   Slapstick textbook hook + Mochi Shiba
    #   Act 2 (~5-12s):  Maya (မာရာ) Torii sakura magic + Sensei Sato Keigo triumph
    #   Act 3 (~12-20s): Floating 3D phone live KaigoPass AI gameplay cutaway
    #   Act 4 (~20-26s): Hero leap under Kyoto lanterns + bold KaigoPass AI CTA
    # =========================================================================
    EpisodeSpec(
        video_id="trailer_blender_coc",
        title="Flagship Blender 3D CoC-Style Trailer — KaigoPass AI",
        target_min_s=24.0,
        target_max_s=26.0,
        bgm_file="bgm_evening.mp3",
        bgm_offset_s=14.0,
        outro_tail_s=0.75,
        beats=[
            BeatSpec(
                beat_id="tr_b01_hook",
                speaker="narrator",
                language="my",
                style_key="narrator_hook",
                tts_text="SSW စာအုပ်ပုံကြီးထဲ ခေါင်းမူးနေပြီလား?",
                caption_my="ဂျပန် SSW စာအုပ်ပုံကြီးထဲ ခေါင်းမူးနေပြီလား?",
                highlight_my=["ဂျပန် SSW", "ခေါင်းမူးနေပြီလား?"],
                highlight_color="red",
                scene_cue="blender_book_tower_pushin",
                act="act1_slapstick_hook",
                pre_gap_s=0.04,
                sfx_cues=[
                    SfxCueSpec("whoosh", 0.0, -3.0),
                    SfxCueSpec("book_thud", 1.55, -1.5),
                ],
            ),
            BeatSpec(
                beat_id="tr_b02_aung_panic",
                speaker="aung",
                language="my",
                style_key="aung_panic",
                tts_text="အား! ခန်ဂျိရော Keigo ပါ မနိုင်တော့ဘူးဗျ!",
                caption_my="အောင်: ခန်ဂျိတွေရော Keigo တွေရော မနိုင်တော့ဘူးဗျ!",
                highlight_my=["ခန်ဂျိ", "Keigo", "မနိုင်တော့ဘူးဗျ!"],
                highlight_color="red",
                scene_cue="blender_aung_tumble_mochi",
                act="act1_slapstick_hook",
                pre_gap_s=0.20,
                sfx_cues=[
                    SfxCueSpec("bonk", 0.04, -2.0),
                    SfxCueSpec("shiba_bark", 1.20, -4.0),
                ],
            ),
            BeatSpec(
                beat_id="tr_b03_maya_magic",
                speaker="maya",
                language="my",
                style_key="maya_warm",
                tts_text="မာရာနဲ့ အတူတူ 3D ကျိုတိုမြို့လေးမှာ ဂိမ်းဆော့ လေ့ကျင့်မယ်ရှင်!",
                caption_my="မာရာ: ကျိုတို 3D မြို့လေးမှာ ဂိမ်းဆော့သလို လေ့ကျင့်မယ်!",
                highlight_my=["မာရာ", "ကျိုတို 3D မြို့လေး", "ဂိမ်းဆော့သလို"],
                highlight_color="gold",
                scene_cue="blender_torii_sakura_burst",
                act="act2_magic_transform",
                pre_gap_s=0.45,
                pause_bgm_at_pre_gap=True,
                sfx_cues=[
                    SfxCueSpec("record_scratch", -0.42, -2.5),
                    SfxCueSpec("sparkle_levelup", 0.12, -1.5),
                    SfxCueSpec("whoosh", 1.55, -3.5),
                ],
            ),
            BeatSpec(
                beat_id="tr_b04_sensei_keigo",
                speaker="sensei_sato",
                language="ja",
                style_key="sensei_cheer",
                tts_text="素晴らしい！準備は完璧ですよ！",
                caption_my="Sensei: အရမ်းတော်တယ်! ဂျပန်သွားဖို့ အသင့်ဖြစ်ပြီ!",
                caption_jp="素晴らしい！準備は完璧ですよ！",
                highlight_my=["အရမ်းတော်တယ်!", "ဂျပန်သွားဖို့ အသင့်"],
                highlight_color="gold",
                scene_cue="blender_sensei_lantern_cycle",
                act="act2_magic_transform",
                pre_gap_s=0.20,
                sfx_cues=[
                    SfxCueSpec("ding", 0.08, -3.0),
                    SfxCueSpec("whoosh", 1.65, -3.5),
                ],
            ),
            BeatSpec(
                beat_id="tr_b05_app_gameplay",
                speaker="narrator",
                language="my",
                style_key="narrator_fast",
                tts_text="KaigoPass AI မှာ မေးခွန်း တစ်ထောင့်သုံးရာကျော်နဲ့ ဆယ်သုတ်လုံး ပါတယ်နော်!",
                caption_my="KaigoPass AI: မေးခွန်း 1,305+၊ 10 Batches နဲ့ 3D Kyoto!",
                highlight_my=["KaigoPass AI", "1,305+", "10 Batches", "3D Kyoto!"],
                highlight_color="gold",
                scene_cue="blender_phone_town_exam",
                act="act3_app_reveal",
                pre_gap_s=0.22,
                sfx_cues=[
                    SfxCueSpec("pop", 0.08, -4.5),
                    SfxCueSpec("ding", 1.65, -4.5),
                ],
            ),
            BeatSpec(
                beat_id="tr_b06_app_keigo",
                speaker="narrator",
                language="my",
                style_key="narrator_fast",
                tts_text="AI Keigo ဒိုဂျိုက အသံထွက် စစ်ပေးလို့ အင်တာဗျူး အောင်ပြီ!",
                caption_my="AI Keigo ဒိုဂျိုမှာ အသံထွက် တိုက်ရိုက်စစ် — အင်တာဗျူး အောင်ပြီ!",
                highlight_my=["AI Keigo ဒိုဂျို", "အသံထွက် တိုက်ရိုက်စစ်"],
                highlight_color="gold",
                scene_cue="blender_phone_keigo_dojo",
                act="act3_app_reveal",
                pre_gap_s=0.18,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.04, -4.0),
                    SfxCueSpec("ding", 2.05, -2.5),
                ],
            ),
            BeatSpec(
                beat_id="tr_b07_hero_leap",
                speaker="aung",
                language="my",
                style_key="aung_proud",
                tts_text="ဂျပန်အိပ်မက်ဆီ အတူတူ သွားကြမယ်ဗျ!",
                caption_my="ဂျပန်အိပ်မက်ဆီ အတူတူ သွားကြမယ်!",
                highlight_my=["ဂျပန်အိပ်မက်ဆီ"],
                highlight_color="gold",
                scene_cue="blender_lantern_hero_leap",
                act="act4_hero_finale",
                pre_gap_s=0.22,
                sfx_cues=[
                    SfxCueSpec("boing", 0.0, -3.5),
                    SfxCueSpec("sparkle_levelup", 0.30, -1.5),
                    SfxCueSpec("shiba_bark", 1.15, -3.5),
                ],
            ),
            BeatSpec(
                beat_id="tr_b08_cta",
                speaker="narrator",
                language="my",
                style_key="narrator_cta",
                tts_text="KaigoPass AI ကို အခမဲ့ ကစားလိုက်တော့! Bio Link မှာ ဝင်ဆော့နော်!",
                caption_my="KaigoPass AI အခမဲ့ ဆော့မယ်! Bio Link / t.me/kaigopassmm",
                highlight_my=["KaigoPass AI", "အခမဲ့", "t.me/kaigopassmm"],
                highlight_color="gold",
                scene_cue="blender_title_cta_card",
                act="act4_hero_finale",
                pre_gap_s=0.18,
                sfx_cues=[
                    SfxCueSpec("whoosh", -0.05, -4.0),
                    SfxCueSpec("pop", 2.15, -4.5),
                ],
            ),
        ],
    ),
]


# ---------------------------------------------------------------------------
# Text Safety & Burmese Normalization Helpers
# ---------------------------------------------------------------------------
def assert_clean_nfc_text(text: str, label: str) -> str:
    nfc = unicodedata.normalize("NFC", text)
    if FORBIDDEN_MAYA_SPELLING in nfc:
        raise ValueError(f"FORBIDDEN SPELLING in {label}: Maya must ALWAYS be မာရာ, never မာယာ!")
    if EMOJI_RE.search(nfc):
        raise ValueError(f"FORBIDDEN EMOJI detected in {label}: {nfc!r}")
    return nfc


def sanitize_burmese_tts_text(text: str) -> str:
    t = assert_clean_nfc_text(text, "tts_text")
    t = t.replace("မယ့်", "မဲ့").replace("တယ့်", "တဲ့").replace("နယ့်", "နဲ့").replace("—", "၊ ")
    return re.sub(r"\s+", " ", t).strip()


def _norm_burmese(s: str) -> str:
    s = unicodedata.normalize("NFC", (s or "").lower())
    s = s.translate(str.maketrans("၀၁၂၃၄၅၆၇၈၉", "0123456789"))
    for a, b in (
        ("မည့်", "မယ့်"),
        ("မဲ့", "မယ့်"),
        ("တစ်ထောင့်သုံးရာ", "1300"),
        ("ခြောက်ဆယ့်ငါး", "65"),
        ("ခြောက်ဆယ်", "60"),
        ("ဆယ်", "10"),
        ("သရီးဒီ", "3d"),
        ("ဘိုင်အိုလင့်ခ်", "biolink"),
        ("ဘိုင်အိုလင့်", "biolink"),
        ("တယ်လီဂရမ်", "telegram"),
        ("ခိုင်းဂိုးပတ်စ်", "kaigopass"),
        ("ကေဂိုး", "keigo"),
        ("ခဲအိဂို", "keigo"),
        ("ဒိုဂျို", "dojo"),
        ("ပီဒီအက်ဖ်", "pdf"),
        ("အက်စ်အက်စ်ဒဗလျူ", "ssw"),
        ("အေအိုင်", "ai"),
        ("အမ်အမ်", "mm"),
        ("အိပ်ဇမ်ဟော", "examhall"),
    ):
        s = s.replace(a, b)
    return re.sub(r"[\s·•—–\-()\[\]\"'“”‘’။၊,:;+!?./%°℃]", "", s)


def split_caption_chunks(
    caption_my: str,
    highlight_my: list[str],
    highlight_color: str,
    start_s: float,
    end_s: float,
) -> list[dict[str, Any]]:
    """Split beats longer than 2.4s into 2 punchy TikTok kinetic caption chunks."""
    dur = max(0.2, end_s - start_s)
    text = assert_clean_nfc_text(caption_my, "caption_my").strip()

    parts: list[str] = [text]
    if dur > 2.45 and len(text) > 26:
        # Prefer natural punctuation breaks (! / — / ၊ / ? / / )
        for sep in (" — ", "! ", "၊ ", "? ", " / "):
            if sep in text:
                idx = text.find(sep)
                left = text[: idx + (0 if sep in (" — ", " / ") else 1)].strip()
                right = text[idx + len(sep) :].strip()
                if len(left) >= 8 and len(right) >= 8:
                    parts = [left, right]
                    break
        if len(parts) == 1 and " " in text:
            words = text.split(" ")
            mid = len(text) // 2
            best_i = 1
            best_diff = 9999
            acc = 0
            for i in range(1, len(words)):
                acc += len(words[i - 1]) + 1
                if abs(acc - mid) < best_diff:
                    best_diff = abs(acc - mid)
                    best_i = i
            left = " ".join(words[:best_i]).strip()
            right = " ".join(words[best_i:]).strip()
            if len(left) >= 8 and len(right) >= 8:
                parts = [left, right]

    total_chars = sum(max(1, len(p)) for p in parts)
    chunks: list[dict[str, Any]] = []
    cur = start_s
    for idx, p in enumerate(parts):
        frac = max(1, len(p)) / total_chars
        nxt = end_s if idx == len(parts) - 1 else round(cur + dur * frac, 3)
        sub_hi = [h for h in highlight_my if h in p]
        chunks.append(
            {
                "start_s": round(cur, 3),
                "end_s": round(nxt, 3),
                "start_frame": int(round(cur * FPS)),
                "end_frame": int(round(nxt * FPS)),
                "caption_my": p,
                "highlight_my": sub_hi,
                "highlight_words": sub_hi,
                "highlight_color": highlight_color,
            }
        )
        cur = nxt
    return chunks


# ---------------------------------------------------------------------------
# Audio I/O & FFmpeg / FFprobe Utilities
# ---------------------------------------------------------------------------
def load_api_key() -> str:
    for var in ("GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = (os.environ.get(var) or "").strip()
        if val:
            return val
    if ENV_FILE.exists():
        for raw in ENV_FILE.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            if line.lower().startswith("export "):
                line = line[7:].strip()
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'").strip()
            if k in ("GEMINI_API_KEY", "GOOGLE_API_KEY") and v:
                return v
    raise RuntimeError(f"Missing GEMINI_API_KEY in environment or {ENV_FILE}")


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            str(FFPROBE_EXE),
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def load_audio_48k_stereo(path: Path) -> np.ndarray:
    cmd = [str(FFMPEG_EXE), "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(SR), "-f", "s16le", "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return arr.reshape(-1, 2)


def write_wav_pcm16_stereo(path: Path, audio: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if audio.ndim == 1:
        audio = np.stack([audio, audio], axis=1)
    clipped = np.clip(audio, -0.999, 0.999)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def wav_to_mp3(wav_path: Path, mp3_path: Path, bitrate: str = "192k") -> None:
    mp3_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            str(FFMPEG_EXE),
            "-y",
            "-v",
            "error",
            "-i",
            str(wav_path),
            "-c:a",
            "libmp3lame",
            "-b:a",
            bitrate,
            "-ar",
            str(SR),
            "-ac",
            "2",
            str(mp3_path),
        ],
        check=True,
    )


def loudnorm_two_pass(src_wav: Path, dst_wav: Path, target_i: float = -14.0, target_tp: float = -1.5, target_lra: float = 7.0) -> dict[str, float]:
    """Broadcast 2-pass EBU R128 loudness normalization via FFmpeg loudnorm."""
    pass1 = subprocess.run(
        [
            str(FFMPEG_EXE),
            "-v",
            "info",
            "-i",
            str(src_wav),
            "-af",
            f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    stderr = pass1.stderr
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", stderr, flags=re.DOTALL)
    if not m:
        raise RuntimeError(f"Failed to parse loudnorm pass1 JSON:\n{stderr[-500:]}")
    stats = json.loads(m.group(0))
    af = (
        f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:linear=true:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}"
    )
    pass2 = subprocess.run(
        [
            str(FFMPEG_EXE),
            "-y",
            "-v",
            "info",
            "-i",
            str(src_wav),
            "-af",
            f"{af},aresample={SR}",
            "-c:a",
            "pcm_s16le",
            "-ar",
            str(SR),
            "-ac",
            "2",
            str(dst_wav),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    # Measure exact final loudness
    meas = subprocess.run(
        [
            str(FFMPEG_EXE),
            "-v",
            "info",
            "-i",
            str(dst_wav),
            "-af",
            f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    m2 = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", meas.stderr, flags=re.DOTALL)
    out_stats = json.loads(m2.group(0)) if m2 else stats
    return {
        "lufs": round(float(out_stats["input_i"]), 2),
        "true_peak_dbtp": round(float(out_stats["input_tp"]), 2),
        "lra": round(float(out_stats["input_lra"]), 2),
    }


# ---------------------------------------------------------------------------
# Studio Vocal DSP Chains (from ThitSar / KaigoPass Studio Pipeline)
# ---------------------------------------------------------------------------
def fft_band_filter(sig: np.ndarray, low_hz: float | None = None, high_hz: float | None = None, order: float = 2.0) -> np.ndarray:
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
        return np.fft.irfft(np.fft.rfft(sig, n=nfft) * resp, n=nfft)[:n]
    out = np.empty_like(sig)
    for ch in range(sig.shape[1]):
        out[:, ch] = np.fft.irfft(np.fft.rfft(sig[:, ch], n=nfft) * resp, n=nfft)[:n]
    return out


def apply_eq_bands(sig: np.ndarray, bands: list[tuple[str, float, float, float]]) -> np.ndarray:
    n = sig.shape[0]
    if n == 0 or not bands:
        return sig
    nfft = 1 << (n - 1).bit_length()
    freqs = np.fft.rfftfreq(nfft, 1.0 / SR)
    log_f = np.log2(np.maximum(freqs, 15.0))
    total_db = np.zeros_like(freqs)
    for kind, f0, gain_db, width in bands:
        log_f0 = math.log2(max(15.0, f0))
        if kind == "bell":
            total_db += gain_db * np.exp(-0.5 * ((log_f - log_f0) / max(0.15, width)) ** 2)
        elif kind == "low_shelf":
            total_db += gain_db / (1.0 + np.exp((log_f - log_f0) / max(0.15, width)))
        elif kind == "high_shelf":
            total_db += gain_db / (1.0 + np.exp(-(log_f - log_f0) / max(0.15, width)))
    resp = np.power(10.0, total_db / 20.0)
    resp[0] = 1.0
    if sig.ndim == 1:
        return np.fft.irfft(np.fft.rfft(sig, n=nfft) * resp, n=nfft)[:n]
    out = np.empty_like(sig)
    for ch in range(sig.shape[1]):
        out[:, ch] = np.fft.irfft(np.fft.rfft(sig[:, ch], n=nfft) * resp, n=nfft)[:n]
    return out


def analog_warmth_saturate(sig: np.ndarray, drive: float = 1.12) -> np.ndarray:
    if drive <= 1.0:
        return sig
    return np.tanh(sig * drive) / math.tanh(drive)


def polish_voice_by_speaker(audio: np.ndarray, speaker: str) -> np.ndarray:
    x = audio.astype(np.float64)
    if speaker in ("narrator", "maya"):
        # Exact ThitSar CUTE_1 studio chain
        v = fft_band_filter(x, low_hz=90.0, high_hz=15500.0, order=2.0)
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
        drive = 1.12
    elif speaker == "aung":
        v = fft_band_filter(x, low_hz=85.0, high_hz=15500.0, order=2.0)
        v = apply_eq_bands(
            v,
            [
                ("bell", 210.0, +1.0, 0.85),
                ("bell", 2400.0, +1.1, 0.75),
                ("bell", 6500.0, -1.8, 0.55),
                ("high_shelf", 11500.0, -0.7, 0.55),
            ],
        )
        drive = 1.10
    elif speaker == "chef_takahashi":
        v = fft_band_filter(x, low_hz=80.0, high_hz=15000.0, order=2.0)
        v = apply_eq_bands(
            v,
            [
                ("bell", 180.0, +1.4, 0.85),
                ("bell", 2200.0, +1.2, 0.70),
                ("bell", 6500.0, -1.6, 0.55),
            ],
        )
        drive = 1.14
    else:  # sensei_sato
        v = fft_band_filter(x, low_hz=85.0, high_hz=15500.0, order=2.0)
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
        drive = 1.08

    peak = float(np.max(np.abs(v))) + 1e-9
    v_warm = analog_warmth_saturate(v / peak * 0.85, drive=drive) * (peak / 0.85)
    refl = np.zeros_like(v_warm)
    mono = 0.5 * (v_warm[:, 0] + v_warm[:, 1])
    for delay_s, amp, pan_l, pan_r in ((0.014, 0.038, 0.72, 0.68), (0.025, 0.022, 0.66, 0.74)):
        d = int(round(delay_s * SR))
        if d < len(v_warm):
            refl[d:, 0] += mono[:-d] * amp * pan_l
            refl[d:, 1] += mono[:-d] * amp * pan_r
    refl = fft_band_filter(refl, low_hz=200.0, high_hz=3000.0, order=2.0)
    return (v_warm + refl).astype(np.float32)


def trim_edge_silence(audio: np.ndarray, thresh_db: float = -32.0, keep_lead_ms: float = 20.0, keep_tail_ms: float = 110.0) -> np.ndarray:
    mono = np.mean(np.abs(audio), axis=1)
    win = int(SR * 0.015)
    env = np.convolve(mono, np.ones(win, dtype=np.float32) / win, mode="same")
    thr = 10.0 ** (thresh_db / 20.0)
    idx = np.where(env > thr)[0]
    if len(idx) == 0:
        return audio
    s0 = max(0, int(idx[0]) - int(SR * keep_lead_ms / 1000.0))
    s1 = min(len(audio), int(idx[-1]) + int(SR * keep_tail_ms / 1000.0))
    out = audio[s0:s1].copy()
    fi = min(len(out), int(SR * 0.006))
    if fi > 1:
        out[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
    fo = min(len(out), int(SR * 0.014))
    if fo > 1:
        out[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
    return out


def tighten_long_silences(audio: np.ndarray, thresh_db: float = -37.0, max_sil_sec: float = 0.22, keep_sil_sec: float = 0.14) -> np.ndarray:
    mono = np.mean(np.abs(audio), axis=1)
    win = int(SR * 0.020)
    env = np.convolve(mono, np.ones(win, dtype=np.float32) / win, mode="same")
    is_sil = env < (10.0 ** (thresh_db / 20.0))
    n = len(audio)
    max_sil = int(SR * max_sil_sec)
    keep_sil = int(SR * keep_sil_sec)
    xf = int(SR * 0.016)
    pieces: list[np.ndarray] = []
    i = 0
    while i < n:
        j = i
        if not is_sil[i]:
            while j < n and not is_sil[j]:
                j += 1
            pieces.append(audio[i:j])
        else:
            while j < n and is_sil[j]:
                j += 1
            if (j - i) <= max_sil:
                pieces.append(audio[i:j])
            else:
                ha = keep_sil // 2
                hb = keep_sil - ha
                a = audio[i : i + ha].copy()
                b = audio[j - hb : j].copy()
                if xf > 4 and len(a) >= xf and len(b) >= xf:
                    fo = (0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, xf, dtype=np.float32))))[:, None]
                    a[-xf:] = a[-xf:] * fo + b[:xf] * (1.0 - fo)
                    pieces.extend([a, b[xf:]])
                else:
                    pieces.extend([a, b])
        i = j
    return np.concatenate(pieces, axis=0) if pieces else audio


def normalize_rms(audio: np.ndarray, target_dbfs: float = -16.5, peak_ceil: float = 0.88) -> np.ndarray:
    rms = float(np.sqrt(np.mean(audio ** 2) + 1e-12))
    gain = min(3.5, (10.0 ** (target_dbfs / 20.0)) / max(rms, 1e-6))
    out = audio * gain
    peak = float(np.max(np.abs(out))) + 1e-9
    if peak > peak_ceil:
        out = out * (peak_ceil / peak)
    return out.astype(np.float32)


# ---------------------------------------------------------------------------
# Gemini 3.8 Flash TTS Generator + Automated Verbatim QA (ZERO edge-tts!)
# ---------------------------------------------------------------------------
def extract_audio_bytes(interaction: Any) -> tuple[bytes, str]:
    out_audio = getattr(interaction, "output_audio", None)
    if out_audio is not None and getattr(out_audio, "data", None):
        raw = out_audio.data
        mime = str(getattr(out_audio, "mime_type", None) or "audio/wav")
        return bytes(raw if isinstance(raw, (bytes, bytearray)) else base64.b64decode(raw)), mime
    for attr in ("steps", "outputs"):
        for item in getattr(interaction, attr, None) or []:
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
        return ffprobe_duration(dst)
    finally:
        for p in (tmp_raw, tmp_pcm):
            p.unlink(missing_ok=True)


def qa_transcribe_clip(client: genai.Client, wav_path: Path, ref_text: str, language: str) -> dict[str, Any]:
    wav_bytes = wav_path.read_bytes()
    if language == "my":
        prompt = (
            "Transcribe this Burmese audio strictly verbatim as spoken (including any mispronunciations "
            "or vowel slips exactly as heard). Output ONLY the plain Burmese/English transcript text."
        )
    else:
        prompt = (
            "Transcribe this Japanese audio strictly verbatim as spoken in natural Japanese. "
            "Output ONLY the plain Japanese transcript text."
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
            hyp = unicodedata.normalize("NFC", str(getattr(resp, "text", None) or "").strip())
            if hyp:
                break
        except Exception as exc:
            print(f"    [qa warn {qa_model}] {type(exc).__name__}: {str(exc)[:90]}", flush=True)
            continue
    if language == "my":
        ref_n = _norm_burmese(ref_text)
        hyp_n = _norm_burmese(hyp)
        slips = [bad for bad in FORBIDDEN_VOWEL_SLIPS if bad in hyp and bad not in ref_text]
    else:
        ref_n = re.sub(r"[\s。、！？!?]", "", ref_text)
        hyp_n = re.sub(r"[\s。、！？!?]", "", hyp)
        slips = []
    cer = round(1.0 - difflib.SequenceMatcher(None, ref_n, hyp_n, autojunk=False).ratio(), 4) if (ref_n and hyp_n) else 0.0
    len_ratio = round(len(hyp_n) / max(1, len(ref_n)), 3) if hyp_n else 1.0
    return {"transcript": hyp, "cer": cer, "len_ratio": len_ratio, "vowel_slips": slips}


def generate_beat_voice(api_key: str, ep_id: str, beat: BeatSpec, force: bool = False) -> dict[str, Any]:
    voice_id = CAST_VOICES[beat.speaker]
    style = STYLES[beat.style_key]
    clean_text = sanitize_burmese_tts_text(beat.tts_text) if beat.language == "my" else assert_clean_nfc_text(beat.tts_text, beat.beat_id)

    sig = hashlib.sha256(f"{VOICE_MODEL}|{voice_id}|{style}|{clean_text}".encode("utf-8")).hexdigest()[:12]
    raw_cache = CACHE_DIR / f"{beat.beat_id}_{sig}.wav"
    qa_cache = CACHE_DIR / f"{beat.beat_id}_{sig}.qa.json"

    out_dir = VOICES_DIR / ep_id
    out_dir.mkdir(parents=True, exist_ok=True)
    out_wav = out_dir / f"{beat.beat_id}.wav"
    out_mp3 = out_dir / f"{beat.beat_id}.mp3"

    if raw_cache.exists() and qa_cache.exists() and not force:
        qa_meta = json.loads(qa_cache.read_text(encoding="utf-8"))
        if not qa_meta.get("transcript"):
            client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
            qa_meta.update(qa_transcribe_clip(client, raw_cache, clean_text, beat.language))
            qa_cache.write_text(json.dumps(qa_meta, ensure_ascii=False, indent=2), encoding="utf-8")
        cached = True
    else:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
        max_takes = 3 if beat.language == "my" else 2
        best: dict[str, Any] | None = None
        best_wav: Path | None = None
        last_err: Exception | None = None

        with tempfile.TemporaryDirectory() as td:
            td_p = Path(td)
            for take in range(1, max_takes + 1):
                twav = td_p / f"take_{take}.wav"
                for retry in range(1, 4):
                    try:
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
                                            "annotations": [{"type": "speech_metadata", "style": style}],
                                        }
                                    ],
                                }
                            ],
                            response_format={"type": "audio"},
                            generation_config={"speech_config": [{"voice": voice_id}]},
                            timeout=120.0,
                        )
                        audio_bytes, mime = extract_audio_bytes(interaction)
                        raw_dur = write_pcm24k_wav(audio_bytes, mime, twav)
                        elapsed = round(time.monotonic() - t0, 2)
                        break
                    except Exception as exc:
                        last_err = exc
                        print(f"  [retry {beat.beat_id} t{take} r{retry}] {exc}", flush=True)
                        time.sleep(1.5 * retry)
                else:
                    raise RuntimeError(f"TTS failed for {beat.beat_id}: {last_err}")

                qa = qa_transcribe_clip(client, twav, clean_text, beat.language)
                qa.update({"raw_dur_s": round(raw_dur, 3), "take": take, "elapsed_s": elapsed})
                score = (len(qa["vowel_slips"]), 0 if 0.72 <= qa["len_ratio"] <= 1.32 else 1, qa["cer"])
                if best is None or score < best["_score"]:
                    best = dict(qa)
                    best["_score"] = score
                    best_wav = twav
                print(
                    f"  [tts {beat.beat_id:20s} t{take}] {beat.speaker:14s} ({voice_id:16s}) "
                    f"raw={raw_dur:4.2f}s CER={qa['cer']:.3f} slips={qa['vowel_slips']}",
                    flush=True,
                )
                if not qa["vowel_slips"] and qa["cer"] <= 0.18 and 0.76 <= qa["len_ratio"] <= 1.28:
                    break
                time.sleep(0.8)

            assert best is not None and best_wav is not None
            shutil.copy2(best_wav, raw_cache)
            best.pop("_score", None)
            best["sig"] = sig
            best["model"] = VOICE_MODEL
            best["voice_id"] = voice_id
            best["clean_tts_text"] = clean_text
            qa_cache.write_text(json.dumps(best, ensure_ascii=False, indent=2), encoding="utf-8")
            qa_meta = best
            cached = False

    # Always run studio polish + tight trim -> 48kHz stereo WAV & 192k MP3
    st = load_audio_48k_stereo(raw_cache)
    polished = polish_voice_by_speaker(st, beat.speaker)
    trimmed = trim_edge_silence(polished, thresh_db=-32.0, keep_lead_ms=18.0, keep_tail_ms=95.0)
    tight = tighten_long_silences(trimmed, thresh_db=-37.0, max_sil_sec=0.22, keep_sil_sec=0.14)
    leveled = normalize_rms(tight, target_dbfs=-16.0, peak_ceil=0.88)

    write_wav_pcm16_stereo(out_wav, leveled)
    wav_to_mp3(out_wav, out_mp3, bitrate="192k")
    dur_s = round(ffprobe_duration(out_wav), 3)

    if cached:
        print(f"  [cache {beat.beat_id:20s}] {beat.speaker:14s} dur={dur_s:4.2f}s CER={qa_meta.get('cer', 0):.3f}", flush=True)
    return {
        "beat_id": beat.beat_id,
        "wav_path": out_wav,
        "mp3_path": out_mp3,
        "duration_s": dur_s,
        "qa": qa_meta,
    }


# ---------------------------------------------------------------------------
# Punchy CoC-Style Cartoon SFX Engine (Studio Kits + Phone-Audible DSP)
# ---------------------------------------------------------------------------
def _s_norm(x: np.ndarray, peak: float = 0.84) -> np.ndarray:
    m = float(np.max(np.abs(x))) + 1e-12
    return (x / m * peak).astype(np.float32)


def _to_stereo(x: np.ndarray, pan: float = 0.0) -> np.ndarray:
    if x.ndim == 2:
        return x.astype(np.float32)
    a = (np.clip(pan, -1.0, 1.0) + 1.0) * np.pi / 4.0
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1).astype(np.float32) * math.sqrt(2.0)


def _mix_layers(layers: list[tuple[np.ndarray, float, float]]) -> np.ndarray:
    """layers = [(stereo_or_mono_arr, start_s, gain_linear), ...]"""
    max_len = 1
    parsed = []
    for arr, start_s, gain in layers:
        st = _to_stereo(arr)
        i0 = max(0, int(round(start_s * SR)))
        max_len = max(max_len, i0 + len(st))
        parsed.append((st, i0, gain))
    out = np.zeros((max_len, 2), dtype=np.float64)
    for st, i0, gain in parsed:
        out[i0 : i0 + len(st)] += st.astype(np.float64) * gain
    # Anti-click edges
    fi = min(len(out), int(SR * 0.003))
    fo = min(len(out), int(SR * 0.015))
    if fi > 1:
        out[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    if fo > 1:
        out[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return out.astype(np.float32)


def _try_load_sample(path: Path) -> np.ndarray | None:
    if path.exists():
        return load_audio_48k_stereo(path)
    return None


def _bp(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    sos = signal.butter(order, [max(20.0, lo), min(SR * 0.45, hi)], "bandpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def _lp(x: np.ndarray, hi: float, order: int = 2) -> np.ndarray:
    sos = signal.butter(order, min(SR * 0.45, hi), "lowpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def _hp(x: np.ndarray, lo: float, order: int = 2) -> np.ndarray:
    sos = signal.butter(order, max(20.0, lo), "highpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def _osc(freq: np.ndarray, shape: str = "sine") -> np.ndarray:
    ph = 2.0 * np.pi * np.cumsum(freq) / SR
    if shape == "sine":
        return np.sin(ph)
    if shape == "saw":
        p = (ph / (2.0 * np.pi)) % 1.0
        return 2.0 * p - 1.0
    if shape == "square":
        return np.tanh(3.5 * np.sin(ph))
    if shape == "tri":
        return 2.0 * np.abs(2.0 * ((ph / (2.0 * np.pi)) % 1.0) - 1.0) - 1.0
    raise ValueError(shape)


def _fade_trim(st: np.ndarray, max_sec: float) -> np.ndarray:
    n = min(len(st), int(round(max_sec * SR)))
    out = st[:n].copy()
    fo = min(len(out), int(SR * 0.03))
    if fo > 1:
        out[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return out


def build_sfx_library() -> dict[str, dict[str, Any]]:
    """Build all 12 crisp CoC-style cartoon SFX (9 core + 3 bonus) in 48kHz stereo WAV & MP3."""
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(20261209)
    specs: dict[str, np.ndarray] = {}

    # 1. WHOOSH — snappy stereo whip-pan swoop
    w_a = _try_load_sample(GADZHI_SFX_LIB / "whoosh.short" / "v01.wav")
    w_b = _try_load_sample(GADZHI_SFX_LIB / "swish.up" / "v01.wav")
    n = int(SR * 0.38)
    t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    env = np.sin(np.pi * (t / 0.38)) ** 1.4
    swoop = _bp(nz, 450.0, 4800.0) * env
    pan = np.linspace(-0.55, 0.55, n)
    ang = (pan + 1.0) * np.pi / 4.0
    synth_whoosh = np.stack([swoop * np.cos(ang), swoop * np.sin(ang)], axis=1)
    layers_w = [(synth_whoosh, 0.0, 0.45)]
    if w_a is not None:
        layers_w.append((_fade_trim(w_a, 0.42), 0.0, 0.85))
    if w_b is not None:
        layers_w.append((_fade_trim(w_b, 0.35), 0.02, 0.55))
    specs["whoosh"] = _s_norm(_mix_layers(layers_w), 0.82)

    # 2. BUZZER — unmistakable CoC / game-show RED WRONG BUZZER!
    n = int(SR * 0.56)
    t = np.arange(n) / SR
    f1 = np.full(n, 118.0) * (1.0 - 0.06 * (t / 0.56))
    f2 = np.full(n, 174.0) * (1.0 - 0.06 * (t / 0.56))
    f3 = np.full(n, 236.0)
    buzz = (
        0.48 * _osc(f1, "saw")
        + 0.40 * _osc(f2, "square")
        + 0.25 * _osc(f3, "saw")
        + 0.22 * _osc(np.full(n, 472.0), "square")
    )
    # Double-pulse comedic sting ("BZZ-BZZZ!")
    env_b = np.where(t < 0.14, 1.0, np.where(t < 0.18, 0.15, np.exp(-(t - 0.18) / 0.24)))
    env_b *= np.clip(t / 0.005, 0.0, 1.0)
    buzz_f = _bp(np.tanh(buzz * 1.8), 110.0, 4200.0) * env_b
    layers_bz = [(_to_stereo(buzz_f), 0.0, 0.90)]
    imp = _try_load_sample(GADZHI_SFX_LIB / "impact.punch" / "v01.wav")
    err = _try_load_sample(OPENMONTAGE_SFX_DIR / "error.mp3")
    if imp is not None:
        layers_bz.append((_fade_trim(imp, 0.25), 0.0, 0.45))
    if err is not None:
        layers_bz.append((_fade_trim(err, 0.45), 0.0, 0.35))
    specs["buzzer"] = _s_norm(_mix_layers(layers_bz), 0.86)

    # 3. RECORD_SCRATCH — classic DJ vinyl "WIKKA-ZRRRP!" freeze-frame scratch
    n = int(SR * 0.62)
    t = np.arange(n) / SR
    # Two rapid pitch-whip vinyl chirps + downward tape brake (clamp sin >= 0 to avoid warnings)
    s_a = np.maximum(0.0, np.sin(np.pi * np.clip(t / 0.14, 0.0, 1.0)))
    s_b = np.maximum(0.0, np.sin(np.pi * np.clip((t - 0.14) / 0.12, 0.0, 1.0)))
    f_scr = np.where(
        t < 0.14,
        420.0 + 1850.0 * (s_a ** 1.3),
        np.where(
            t < 0.26,
            360.0 + 1450.0 * (s_b ** 1.2),
            1500.0 * np.exp(-np.maximum(0.0, t - 0.26) / 0.11) + 120.0,
        ),
    )
    # Harmonic vinyl texture via FM + filtered noise crackle
    mod = 240.0 * np.sin(2.0 * np.pi * (f_scr * 0.31) * t)
    vinyl = _osc(f_scr + mod, "saw") * 0.65 + _bp(rng.standard_normal(n), 1400.0, 6200.0) * 0.42
    env_s = np.where(
        t < 0.14,
        s_a ** 0.5,
        np.where(t < 0.26, s_b ** 0.5, np.exp(-np.maximum(0.0, t - 0.26) / 0.16)),
    )
    scratch = _bp(np.tanh(vinyl * 1.5), 350.0, 6500.0) * env_s
    layers_sc = [(_to_stereo(scratch), 0.0, 0.90)]
    tstop = _try_load_sample(GADZHI_SFX_LIB / "tape.stop" / "v01.wav")
    if tstop is not None:
        layers_sc.append((_fade_trim(tstop, 0.45), 0.18, 0.50))
    specs["record_scratch"] = _s_norm(_mix_layers(layers_sc), 0.85)

    # 4. BONK — iconic hollow cartoon wooden coconut *BONK!*
    n = int(SR * 0.34)
    t = np.arange(n) / SR
    # Rapid downward-then-up hollow woody resonance + mallet transient
    f_bonk = 195.0 + 230.0 * np.exp(-t / 0.018) + 95.0 * np.sin(2.0 * np.pi * 6.5 * t) * np.exp(-t / 0.08)
    wood = (
        0.75 * _osc(f_bonk, "sine")
        + 0.38 * _osc(f_bonk * 2.76, "sine") * np.exp(-t / 0.045)
        + 0.22 * _osc(f_bonk * 4.2, "tri") * np.exp(-t / 0.020)
    )
    mallet = _bp(rng.standard_normal(n), 900.0, 3800.0) * np.exp(-t / 0.008) * 0.65
    bonk = (wood * np.exp(-t / 0.072) + mallet) * np.clip(t / 0.002, 0.0, 1.0)
    layers_bk = [(_to_stereo(np.tanh(bonk * 1.4)), 0.0, 0.92)]
    knock_s = _try_load_sample(GADZHI_SFX_LIB / "knock.dry" / "v01.wav")
    if knock_s is not None:
        layers_bk.append((_fade_trim(knock_s, 0.18), 0.0, 0.45))
    specs["bonk"] = _s_norm(_mix_layers(layers_bk), 0.86)

    # 5. BOING — springy rubbery CoC cartoon *BOING-oing-oing!*
    n = int(SR * 0.50)
    t = np.arange(n) / SR
    base_f = 165.0 + 360.0 * (1.0 - np.exp(-t / 0.11))
    wobble = 95.0 * np.sin(2.0 * np.pi * 17.5 * t) * np.exp(-t / 0.24)
    f_boing = np.maximum(90.0, base_f + wobble)
    boing_sig = (
        0.65 * _osc(f_boing, "sine")
        + 0.35 * _osc(f_boing * 2.0, "tri")
        + 0.18 * _osc(f_boing * 3.0, "sine") * np.exp(-t / 0.18)
    )
    env_bg = np.clip(t / 0.005, 0.0, 1.0) * np.exp(-t / 0.19)
    boing = _bp(np.tanh(boing_sig * 1.3), 130.0, 5200.0) * env_bg
    layers_bg = [(_to_stereo(boing), 0.0, 0.92)]
    bub = _try_load_sample(GADZHI_SFX_LIB / "pop.bubbly" / "v01.wav")
    if bub is not None:
        layers_bg.append((_fade_trim(bub, 0.22), 0.0, 0.38))
    specs["boing"] = _s_norm(_mix_layers(layers_bg), 0.85)

    # 6. DING — bright Japanese quiz/correct bell *DING-DONG!*
    n = int(SR * 0.62)
    t = np.arange(n) / SR
    def bell_note(freq: float, dur_n: int, tau: float) -> np.ndarray:
        tt = np.arange(dur_n) / SR
        s = (
            0.65 * np.sin(2.0 * np.pi * freq * tt) * np.exp(-tt / tau)
            + 0.32 * np.sin(2.0 * np.pi * freq * 2.0 * tt) * np.exp(-tt / (tau * 0.65))
            + 0.18 * np.sin(2.0 * np.pi * freq * 3.01 * tt) * np.exp(-tt / (tau * 0.35))
            + 0.10 * np.sin(2.0 * np.pi * freq * 4.5 * tt) * np.exp(-tt / 0.04)
        )
        return s * np.clip(tt / 0.003, 0.0, 1.0)

    b1 = bell_note(1046.5, n, 0.22)  # C6
    b2 = bell_note(1318.5, int(SR * 0.48), 0.28)  # E6
    layers_dg = [(_to_stereo(b1, -0.15), 0.0, 0.72), (_to_stereo(b2, 0.15), 0.11, 0.85)]
    dl = _try_load_sample(GADZHI_SFX_LIB / "ding.land" / "v01.wav")
    gl = _try_load_sample(GADZHI_SFX_LIB / "gleam.glass" / "v01.wav")
    if dl is not None:
        layers_dg.append((_fade_trim(dl, 0.55), 0.0, 0.45))
    if gl is not None:
        layers_dg.append((_fade_trim(gl, 0.45), 0.11, 0.35))
    specs["ding"] = _s_norm(_mix_layers(layers_dg), 0.84)

    # 7. SPARKLE_LEVELUP — CoC / JRPG Golden Sakura Level-Up Fanfare!
    notes = [523.25, 659.25, 783.99, 987.77, 1046.50, 1318.51, 1567.98]  # C5-E5-G5-B5-C6-E6-G6
    layers_lv: list[tuple[np.ndarray, float, float]] = []
    for idx, f0 in enumerate(notes):
        onset = idx * 0.068
        ln = int(SR * (0.55 if idx < len(notes) - 1 else 0.90))
        nt = bell_note(f0, ln, 0.24 if idx < len(notes) - 1 else 0.42)
        pan_v = -0.35 + 0.70 * (idx / (len(notes) - 1))
        layers_lv.append((_to_stereo(nt, pan_v), onset, 0.52 + 0.04 * idx))
    # Warm celebratory sub/brass chord glow underneath
    cn = int(SR * 1.15)
    ct = np.arange(cn) / SR
    chord = (
        np.sin(2.0 * np.pi * 261.63 * ct)
        + 0.7 * np.sin(2.0 * np.pi * 329.63 * ct)
        + 0.7 * np.sin(2.0 * np.pi * 392.00 * ct)
    ) * np.clip(ct / 0.08, 0.0, 1.0) * np.exp(-ct / 0.48)
    layers_lv.append((_to_stereo(chord * 0.22), 0.05, 1.0))
    spk = _try_load_sample(GADZHI_SFX_LIB / "sparkle" / "v01.wav")
    shm = _try_load_sample(GADZHI_SFX_LIB / "shimmer" / "v01.wav")
    if spk is not None:
        layers_lv.append((_fade_trim(spk, 1.0), 0.15, 0.70))
    if shm is not None:
        layers_lv.append((_fade_trim(shm, 1.1), 0.20, 0.55))
    specs["sparkle_levelup"] = _s_norm(_mix_layers(layers_lv), 0.85)

    # 8. SHIBA_BARK — adorable playful cartoon Shiba Inu "Arf! Arf!" double-yip
    def one_yip(dur_s: float, pitch_scale: float) -> np.ndarray:
        nn = int(SR * dur_s)
        tt = np.arange(nn) / SR
        u = tt / dur_s
        # Expressive canine pitch arch: rises quickly then drops ("wuf!")
        f0 = pitch_scale * (310.0 + 340.0 * np.sin(np.pi * np.clip(u * 1.35, 0.0, 1.0)) ** 0.85 - 95.0 * u)
        glottal = 0.65 * _osc(f0, "saw") + 0.35 * _osc(f0 * 1.01, "tri")
        # Canine vocal-tract double-formant resonant peaks (~820Hz + ~2100Hz)
        f_a = _bp(glottal, 620.0 * pitch_scale, 1180.0 * pitch_scale, order=2)
        f_b = _bp(glottal, 1750.0 * pitch_scale, 2850.0 * pitch_scale, order=2)
        breath = _bp(rng.standard_normal(nn), 1400.0, 4200.0) * np.exp(-tt / 0.035) * 0.28
        env_y = np.clip(tt / 0.012, 0.0, 1.0) * (np.sin(np.pi * u) ** 0.65) * np.exp(-tt / (dur_s * 0.62))
        return np.tanh((f_a * 1.4 + f_b * 0.9 + breath) * 1.6) * env_y

    y1 = one_yip(0.155, 1.00)
    y2 = one_yip(0.175, 1.12)
    specs["shiba_bark"] = _s_norm(
        _mix_layers([(_to_stereo(y1, -0.12), 0.0, 0.95), (_to_stereo(y2, 0.12), 0.19, 1.0)]),
        0.84,
    )

    # 9. ALARM_BELL — frantic cartoon kitchen HACCP fire-bell + urgent warning pulse!
    n = int(SR * 0.95)
    t = np.arange(n) / SR
    # Rapid mechanical bell hammer strikes at 15 Hz + metallic brass partials
    strikes = np.maximum(0.0, np.sin(2.0 * np.pi * 15.0 * t)) ** 0.45
    ring = (
        0.50 * np.sin(2.0 * np.pi * 1480.0 * t)
        + 0.38 * np.sin(2.0 * np.pi * 2260.0 * t)
        + 0.28 * np.sin(2.0 * np.pi * 3410.0 * t)
        + 0.22 * np.sin(2.0 * np.pi * 4680.0 * t)
    )
    # Urgent kitchen two-tone siren shimmer underneath (780Hz / 1040Hz)
    siren_f = np.where((t * 6.0).astype(int) % 2 == 0, 780.0, 1040.0)
    siren = 0.22 * _osc(siren_f, "square")
    env_al = np.clip(t / 0.01, 0.0, 1.0) * np.where(t < 0.78, 1.0, np.exp(-(t - 0.78) / 0.07))
    alarm = _bp((ring * (0.45 + 0.55 * strikes) + siren) * env_al, 450.0, 6200.0)
    specs["alarm_bell"] = _s_norm(_to_stereo(np.tanh(alarm * 1.3)), 0.82)

    # 10. BOOK_THUD — heavy slapstick textbook avalanche crash!
    n = int(SR * 0.72)
    t = np.arange(n) / SR
    th1 = _osc(135.0 * np.exp(-t / 0.045) + 45.0, "sine") * np.exp(-t / 0.12)
    paper = _bp(rng.standard_normal(n), 600.0, 5200.0) * np.exp(-t / 0.16) * 0.55
    layers_bt = [(_to_stereo(th1 * 0.7 + paper * 0.5), 0.0, 0.75)]
    boom = _try_load_sample(GADZHI_SFX_LIB / "impact.boom" / "v01.wav")
    slam = _try_load_sample(GADZHI_SFX_LIB / "door.slam" / "k01.wav")
    psld = _try_load_sample(GADZHI_SFX_LIB / "paper.slide" / "v01.wav")
    if boom is not None:
        layers_bt.append((_fade_trim(boom, 0.60), 0.0, 0.75))
    if slam is not None:
        layers_bt.append((_fade_trim(slam, 0.40), 0.14, 0.65))
    if psld is not None:
        layers_bt.append((_fade_trim(psld, 0.45), 0.08, 0.55))
    specs["book_thud"] = _s_norm(_mix_layers(layers_bt), 0.86)

    # 11. POP — crisp cartoon UI/caption pop
    pb = _try_load_sample(GADZHI_SFX_LIB / "pop.bright" / "v01.wav")
    n = int(SR * 0.14)
    t = np.arange(n) / SR
    pf = 240.0 + 620.0 * (1.0 - np.exp(-t / 0.018))
    psyn = _osc(pf, "sine") * np.exp(-t / 0.028) * np.clip(t / 0.002, 0.0, 1.0)
    layers_pp = [(_to_stereo(psyn), 0.0, 0.65)]
    if pb is not None:
        layers_pp.append((_fade_trim(pb, 0.18), 0.0, 0.85))
    specs["pop"] = _s_norm(_mix_layers(layers_pp), 0.80)

    # 12. REWIND_WHOOSH — rapid tape-rewind zip!
    n = int(SR * 0.42)
    t = np.arange(n) / SR
    rf = 350.0 * (2600.0 / 350.0) ** (t / 0.42)
    chatter = _osc(rf + 180.0 * np.sin(2.0 * np.pi * 42.0 * t), "saw") * 0.45
    air = _bp(rng.standard_normal(n), 800.0, 6000.0) * 0.55
    env_rw = np.sin(np.pi * (t / 0.42)) ** 0.7
    rw = _bp((chatter + air) * env_rw, 400.0, 6800.0)
    layers_rw = [(_to_stereo(rw), 0.0, 0.85)]
    swr = _try_load_sample(GADZHI_SFX_LIB / "swell.reverse" / "v01.wav")
    if swr is not None:
        layers_rw.append((_fade_trim(swr, 0.42), 0.0, 0.55))
    specs["rewind_whoosh"] = _s_norm(_mix_layers(layers_rw), 0.82)

    sfx_manifest: dict[str, dict[str, Any]] = {}
    for name, stereo in specs.items():
        wp = SFX_DIR / f"{name}.wav"
        mp = SFX_DIR / f"{name}.mp3"
        write_wav_pcm16_stereo(wp, stereo)
        wav_to_mp3(wp, mp, bitrate="192k")
        dur = round(ffprobe_duration(wp), 3)
        peak_db = round(float(20.0 * np.log10(max(float(np.max(np.abs(stereo))), 1e-6))), 2)
        sfx_manifest[name] = {
            "wav_path": str(wp),
            "mp3_path": str(mp),
            "duration_s": dur,
            "peak_dbfs": peak_db,
        }
        print(f"  [sfx {name:16s}] dur={dur:4.2f}s peak={peak_db:5.1f} dBFS", flush=True)
    return sfx_manifest


# ---------------------------------------------------------------------------
# Episode Timeline Sequencer & Broadcast Master Mixer
# ---------------------------------------------------------------------------
def mix_episode(
    ep: EpisodeSpec,
    beat_results: dict[str, dict[str, Any]],
    sfx_manifest: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    MIXES_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Calculate raw total duration with default gaps, then calibrate gaps cleanly
    #    inside [target_min_s, target_max_s] so every episode hits its sweet spot!
    raw_voice_sum = sum(beat_results[b.beat_id]["duration_s"] for b in ep.beats)
    raw_gap_sum = sum(b.pre_gap_s for b in ep.beats) + ep.outro_tail_s
    raw_total = raw_voice_sum + raw_gap_sum

    # Keep Beat 1 instant hook at 0.04s! Scale only gaps[1:] + outro_tail if needed.
    gaps = [b.pre_gap_s for b in ep.beats]
    outro_tail = ep.outro_tail_s
    if raw_total < ep.target_min_s:
        extra = (ep.target_min_s + 0.35) - raw_total
        # Distribute gently across beat gaps 1..N-1 + outro
        n_slots = max(1, len(ep.beats) - 1) + 1
        add_each = extra / n_slots
        for i in range(1, len(gaps)):
            gaps[i] = round(gaps[i] + add_each, 3)
        outro_tail = round(outro_tail + add_each, 3)
    elif raw_total > ep.target_max_s:
        over = raw_total - (ep.target_max_s - 0.15)
        # Compress non-SFX gaps slightly (never below 0.08s, never crush pre-beat SFX!)
        reducible = []
        for i in range(1, len(gaps)):
            min_g = 0.32 if ep.beats[i].pause_bgm_at_pre_gap else 0.08
            if any(c.offset_s < -0.15 for c in ep.beats[i].sfx_cues):
                min_g = max(min_g, abs(min(c.offset_s for c in ep.beats[i].sfx_cues)) + 0.02)
            reducible.append(max(0.0, gaps[i] - min_g))
        red_outro = max(0.0, outro_tail - 0.35)
        avail = sum(reducible) + red_outro
        if avail > 0.01:
            frac = min(1.0, over / avail)
            for i in range(1, len(gaps)):
                gaps[i] = round(gaps[i] - reducible[i - 1] * frac, 3)
            outro_tail = round(outro_tail - red_outro * frac, 3)

    # Build exact timeline
    cursor = 0.0
    timeline_beats: list[dict[str, Any]] = []
    bgm_mute_windows: list[tuple[float, float]] = []

    for idx, b in enumerate(ep.beats):
        gap = gaps[idx]
        if b.pause_bgm_at_pre_gap and gap > 0.15:
            bgm_mute_windows.append((max(0.0, cursor), cursor + gap + 0.08))
        start_s = round(cursor + gap, 3)
        dur_s = beat_results[b.beat_id]["duration_s"]
        end_s = round(start_s + dur_s, 3)

        resolved_sfx = []
        for cue in b.sfx_cues:
            if cue.sfx not in sfx_manifest:
                raise KeyError(f"Unknown SFX '{cue.sfx}' in {b.beat_id}")
            t_abs = round(max(0.0, start_s + cue.offset_s), 3)
            resolved_sfx.append(
                {
                    "sfx": cue.sfx,
                    "offset_s": round(cue.offset_s, 3),
                    "time_s": t_abs,
                    "frame": int(round(t_abs * FPS)),
                    "gain_db": cue.gain_db,
                    "wav_path": sfx_manifest[cue.sfx]["wav_path"],
                    "mp3_path": sfx_manifest[cue.sfx]["mp3_path"],
                    "duration_s": sfx_manifest[cue.sfx]["duration_s"],
                }
            )

        cap_my = assert_clean_nfc_text(b.caption_my, f"{b.beat_id}.caption_my")
        hi_my = [assert_clean_nfc_text(h, f"{b.beat_id}.highlight_my") for h in b.highlight_my]
        chunks = split_caption_chunks(cap_my, hi_my, b.highlight_color, start_s, end_s)

        timeline_beats.append(
            {
                "beat_id": b.beat_id,
                "index": idx,
                "act": b.act,
                "start_s": start_s,
                "end_s": end_s,
                "duration_s": dur_s,
                "start_frame": int(round(start_s * FPS)),
                "end_frame": int(round(end_s * FPS)),
                "speaker": b.speaker,
                "voice_id": CAST_VOICES[b.speaker],
                "language": b.language,
                "audio_path": str(beat_results[b.beat_id]["mp3_path"]),
                "audio_wav_path": str(beat_results[b.beat_id]["wav_path"]),
                "tts_text": assert_clean_nfc_text(b.tts_text, f"{b.beat_id}.tts_text"),
                "caption_my": cap_my,
                "caption_jp": assert_clean_nfc_text(b.caption_jp, f"{b.beat_id}.caption_jp") if b.caption_jp else "",
                "highlight_my": hi_my,
                "highlight_words": hi_my,
                "highlight_color": b.highlight_color,
                "caption_chunks": chunks,
                "scene_cue": b.scene_cue,
                "sfx_cues": resolved_sfx,
                "qa": beat_results[b.beat_id]["qa"],
            }
        )
        cursor = end_s

    total_s = round(cursor + outro_tail, 3)
    total_samples = int(round(total_s * SR))
    total_frames = int(round(total_s * FPS))

    # 2. Mix Voices + SFX at 48kHz Stereo
    voice_bus = np.zeros((total_samples, 2), dtype=np.float64)
    sfx_bus = np.zeros((total_samples, 2), dtype=np.float64)

    for tb in timeline_beats:
        v_arr = load_audio_48k_stereo(Path(tb["audio_wav_path"])).astype(np.float64)
        i0 = int(round(tb["start_s"] * SR))
        m = min(len(v_arr), total_samples - i0)
        if m > 0:
            voice_bus[i0 : i0 + m] += v_arr[:m] * 1.05

        for cue in tb["sfx_cues"]:
            s_arr = load_audio_48k_stereo(Path(cue["wav_path"])).astype(np.float64)
            gain = 10.0 ** (cue["gain_db"] / 20.0)
            s0 = int(round(cue["time_s"] * SR))
            sm = min(len(s_arr), total_samples - s0)
            if sm > 0:
                sfx_bus[s0 : s0 + sm] += s_arr[:sm] * gain * 0.52

    # Dry voice + SFX stem
    dry_mix = np.tanh((voice_bus + sfx_bus) * 0.92).astype(np.float32)
    voice_sfx_wav = MIXES_DIR / f"{ep.video_id}_voice_sfx.wav"
    write_wav_pcm16_stereo(voice_sfx_wav, dry_mix)

    # 3. Load Custom Kyoto BGM & apply smooth RMS sidechain ducking under voices!
    bgm_src = BGM_DIR / ep.bgm_file
    bgm_full = load_audio_48k_stereo(bgm_src).astype(np.float64)
    off = int(round(ep.bgm_offset_s * SR)) % max(1, len(bgm_full))
    if off + total_samples <= len(bgm_full):
        bgm_seg = bgm_full[off : off + total_samples].copy()
    else:
        bgm_seg = np.concatenate([bgm_full[off:], bgm_full], axis=0)[:total_samples].copy()

    # Smooth speech envelope for ducking (attack 35ms, release 260ms)
    v_mono = np.mean(np.abs(voice_bus), axis=1)
    win_att = int(SR * 0.040)
    env = np.convolve(v_mono, np.ones(win_att) / win_att, mode="same")
    # Smooth release envelope via low-pass filter
    sos_env = signal.butter(2, 3.2, "lowpass", fs=SR, output="sos")
    env_s = np.clip(signal.sosfilt(sos_env, env), 0.0, 1.0)
    duck_amt = np.clip((env_s - 0.010) / 0.055, 0.0, 1.0)
    # BGM sits at -16.5 dB during breaks/transitions, ducks cleanly down to -27.5 dB under speech!
    bgm_gain_db = -16.5 - 11.0 * duck_amt
    bgm_gain = 10.0 ** (bgm_gain_db / 20.0)

    # Comedic record-scratch BGM dip (instant mute during record scratch, crisp fade back!)
    for m0_s, m1_s in bgm_mute_windows:
        i0 = max(0, int(round(m0_s * SR)))
        i1 = min(total_samples, int(round(m1_s * SR)))
        fade = int(SR * 0.025)
        if i1 > i0 + 2 * fade:
            bgm_gain[i0 : i0 + fade] *= np.linspace(1.0, 0.04, fade)
            bgm_gain[i0 + fade : i1 - fade] *= 0.04
            bgm_gain[i1 - fade : i1] *= np.linspace(0.04, 1.0, fade)

    # Smooth BGM fade-in (0.18s) & warm outro fade-out (0.55s)
    fi = min(total_samples, int(SR * 0.18))
    fo = min(total_samples, int(SR * 0.55))
    bgm_gain[:fi] *= np.linspace(0.0, 1.0, fi)
    bgm_gain[-fo:] *= np.linspace(1.0, 0.0, fo)

    # Gentle BGM high-pass & vocal-pocket dip (1.2kHz-3.2kHz) so Burmese voices stay razor-clear
    bgm_eq = fft_band_filter(bgm_seg, low_hz=70.0, high_hz=13500.0, order=2.0)
    bgm_eq = apply_eq_bands(bgm_eq, [("bell", 2100.0, -2.8, 0.90)])
    bgm_ducked = bgm_eq * bgm_gain[:, None]

    # Combine master pre-loudnorm
    raw_master = voice_bus + sfx_bus + bgm_ducked
    # Soft safety ceiling before EBU R128 pass
    peak = float(np.max(np.abs(raw_master))) + 1e-9
    if peak > 0.92:
        raw_master = raw_master * (0.92 / peak)

    tmp_pre = MIXES_DIR / f".{ep.video_id}_pre.wav"
    master_wav = MIXES_DIR / f"{ep.video_id}_master.wav"
    master_mp3 = MIXES_DIR / f"{ep.video_id}_master.mp3"
    write_wav_pcm16_stereo(tmp_pre, raw_master.astype(np.float32))
    loud = loudnorm_two_pass(tmp_pre, master_wav, target_i=-14.0, target_tp=-1.5, target_lra=7.0)
    tmp_pre.unlink(missing_ok=True)
    wav_to_mp3(master_wav, master_mp3, bitrate="192k")

    final_dur = round(ffprobe_duration(master_wav), 3)
    final_frames = int(round(final_dur * FPS))

    # Build act summary ranges
    acts: list[dict[str, Any]] = []
    for tb in timeline_beats:
        if not acts or acts[-1]["act"] != tb["act"]:
            acts.append(
                {
                    "act": tb["act"],
                    "start_s": tb["start_s"],
                    "end_s": tb["end_s"],
                    "start_frame": tb["start_frame"],
                    "end_frame": tb["end_frame"],
                }
            )
        else:
            acts[-1]["end_s"] = tb["end_s"]
            acts[-1]["end_frame"] = tb["end_frame"]
    if acts:
        acts[0]["start_s"] = 0.0
        acts[0]["start_frame"] = 0
        acts[-1]["end_s"] = final_dur
        acts[-1]["end_frame"] = final_frames

    print(
        f"  [MIX {ep.video_id:20s}] dur={final_dur:5.2f}s ({final_frames:3d}f @ 30fps) | "
        f"target=[{ep.target_min_s:.0f}-{ep.target_max_s:.0f}s] | "
        f"LUFS={loud['lufs']:5.1f} | TP={loud['true_peak_dbtp']:5.1f} dBTP",
        flush=True,
    )

    return {
        "id": ep.video_id,
        "title": assert_clean_nfc_text(ep.title, f"{ep.video_id}.title"),
        "fps": FPS,
        "width": 1080,
        "height": 1920,
        "total_duration_s": final_dur,
        "total_frames": final_frames,
        "target_duration_range_s": [ep.target_min_s, ep.target_max_s],
        "bgm_source_path": str(bgm_src),
        "bgm_offset_s": ep.bgm_offset_s,
        "master_audio_wav": str(master_wav),
        "master_audio_mp3": str(master_mp3),
        "voice_sfx_only_wav": str(voice_sfx_wav),
        "loudness_lufs": loud["lufs"],
        "true_peak_dbtp": loud["true_peak_dbtp"],
        "lra_lu": loud["lra"],
        "cta_overlay": {
            "brand": "KaigoPass AI",
            "tagline_my": "အခမဲ့ ကစားလေ့ကျင့်မယ်",
            "cta_url": "t.me/kaigopassmm",
            "bio_cta_my": "Bio Link / t.me/kaigopassmm",
        },
        "acts": acts,
        "beats": timeline_beats,
    }


# ---------------------------------------------------------------------------
# Main Entrypoint
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="Build CoC-style TikTok studio voices, cartoon SFX, and timing JSON.")
    parser.add_argument("--force-tts", action="store_true", help="Regenerate TTS clips ignoring cache.")
    parser.add_argument("--only", type=str, default="", help="Comma-separated video_ids to build.")
    args = parser.parse_args()

    selected = [s.strip() for s in args.only.split(",") if s.strip()]
    eps = [e for e in EPISODES if not selected or e.video_id in selected]

    print("=" * 78, flush=True)
    print("KaigoPass AI — CoC-Style TikTok Studio Voice & Cartoon SFX Producer", flush=True)
    print(f"TTS Engine: {VOICE_MODEL} (ZERO edge-tts!) | Output: {OUT_BASE}", flush=True)
    print("=" * 78, flush=True)

    # 1. Pre-validate ALL script text (100% NFC, ZERO emojis, Maya = မာရာ)
    for ep in eps:
        assert_clean_nfc_text(ep.title, ep.video_id)
        for b in ep.beats:
            assert_clean_nfc_text(b.tts_text, f"{b.beat_id}.tts_text")
            assert_clean_nfc_text(b.caption_my, f"{b.beat_id}.caption_my")
            for h in b.highlight_my:
                assert_clean_nfc_text(h, f"{b.beat_id}.highlight_my")
    print("[1/4] Pre-flight text checks PASSED (100% NFC, 0 emojis, Maya = မာရာ only).", flush=True)

    # 2. Build CoC Cartoon SFX Library
    print("\n[2/4] Building CoC Cartoon SFX Library (48 kHz Stereo WAV + MP3)...", flush=True)
    sfx_manifest = build_sfx_library()

    # 3. Generate Studio Character Voices via Gemini 3.8 Flash TTS
    api_key = load_api_key()
    all_jobs: list[tuple[str, BeatSpec]] = [(ep.video_id, b) for ep in eps for b in ep.beats]
    print(f"\n[3/4] Generating {len(all_jobs)} studio character voice clips via {VOICE_MODEL}...", flush=True)
    beat_results: dict[str, dict[str, Any]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(generate_beat_voice, api_key, ep_id, b, args.force_tts): b.beat_id for ep_id, b in all_jobs}
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            beat_results[res["beat_id"]] = res

    # 4. Mix all episodes & write scripts_and_timing.json
    print("\n[4/4] Mixing Kyoto BGM + Studio Voices + Cartoon SFX (-14.0 LUFS Master)...", flush=True)
    videos_out: dict[str, Any] = {}
    for ep in eps:
        videos_out[ep.video_id] = mix_episode(ep, beat_results, sfx_manifest)

    payload = {
        "schema_version": "1.0",
        "generated_by": "G:\\kaigopass-ai\\scripts\\build_coc_tiktok_audio.py",
        "tts_model": VOICE_MODEL,
        "sample_rate_hz": SR,
        "fps": FPS,
        "voice_cast": {
            "aung": {"voice_id": CAST_VOICES["aung"], "role": "Burmese SSW student hero"},
            "sensei_sato": {"voice_id": CAST_VOICES["sensei_sato"], "role": "Japanese caregiver interview sensei"},
            "chef_takahashi": {"voice_id": CAST_VOICES["chef_takahashi"], "role": "Japanese ramen master chef"},
            "maya": {"voice_id": CAST_VOICES["maya"], "role": "Co-Founder Maya (မာရာ)"},
            "narrator": {"voice_id": CAST_VOICES["narrator"], "role": "Energetic warm Burmese TikTok narrator"},
        },
        "caption_style_guide": {
            "font_family_my": "Padauk Bold / Myanmar Khyay (from G:\\kaigopass-ai\\public\\fonts\\)",
            "letter_spacing": "0",
            "safe_bottom_px": 280,
            "safe_right_px": 140,
            "colors": {"base": "#FFFFFF", "red": "#FF3B5C", "gold": "#FFD24C"},
        },
        "sfx_library": sfx_manifest,
        "videos": videos_out,
    }

    # Final full-JSON Unicode/spelling/emoji gate before writing!
    raw_json = json.dumps(payload, ensure_ascii=False, indent=2)
    assert_clean_nfc_text(raw_json, "scripts_and_timing.json")
    if raw_json != unicodedata.normalize("NFC", raw_json):
        raise ValueError("scripts_and_timing.json is NOT 100% NFC Unicode!")

    OUT_BASE.mkdir(parents=True, exist_ok=True)
    TIMING_JSON.write_text(raw_json + "\n", encoding="utf-8")
    print("\n" + "=" * 78, flush=True)
    print(f"DONE! Wrote {TIMING_JSON} ({TIMING_JSON.stat().st_size:,} bytes)", flush=True)
    print("=" * 78, flush=True)


if __name__ == "__main__":
    main()
