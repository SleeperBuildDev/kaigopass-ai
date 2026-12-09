#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
Smart Batched Tier-3 Open-World Voice Producer for KaigoPass AI.

Reads the single-source-of-truth catalog directly from:
  - G:\kaigopass-ai\src\openworld\worldTypes.ts
  - G:\kaigopass-ai\src\openworld\worldContent.ts

Generates ALL 148 studio-voiced open-world MP3 clips (24kHz mono 48kbps) via
batched character sessions on Gemini 3.8 Flash-Lite TTS (`gemini-3.8-flash-lite-tts`,
v1beta/interactions) with automatic fallback to `gemini-2.5-flash-preview-tts`
ONLY on HTTP 429 — ZERO edge-tts, ZERO hours-long sleeps, ZERO Town 0 edits!

Outputs:
  - G:\kaigopass-ai\public\audio\openworld\{town1..town5,events,gates}\*.mp3
  - G:\kaigopass-ai\public\audio\openworld\manifest.json

Cache & QA logs (kept outside public/ so dist/ stays spotless):
  - G:\kaigopass-ai\.cache\openworld_voices\**
"""

from __future__ import annotations

import argparse
import base64
import difflib
import hashlib
import itertools
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
import time
import unicodedata
import urllib.error
import urllib.request
import wave
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from google import genai
from google.genai import types as genai_types

# ---------------------------------------------------------------------------
# Paths, Models & Constants
# ---------------------------------------------------------------------------
ROOT = Path(r"G:\kaigopass-ai")
OUT_DIR = ROOT / "public" / "audio" / "openworld"
MANIFEST_PATH = OUT_DIR / "manifest.json"
CACHE_DIR = ROOT / ".cache" / "openworld_voices"
BATCH_CACHE_DIR = CACHE_DIR / "batches"
CLIP_META_PATH = CACHE_DIR / "clip_cache_meta.json"
STATS_PATH = CACHE_DIR / "run_stats.json"

ENV_FILE = Path(r"C:\Users\MyPC\tools\media_keys.env")
FFMPEG_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffmpeg.exe")
FFPROBE_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffprobe.exe")

PRIMARY_MODEL = "gemini-3.8-flash-lite-tts"
FALLBACK_MODEL = "gemini-2.5-flash-preview-tts"
INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
VOICE_CUTE_1 = "voice_76eu7qiv219r"

SR = 24000
MP3_BITRATE = "48k"

# Conservative pacing to stay cleanly inside Tier 1 RPM without 429 bursts
MIN_API_GAP_S = 6.4

# Estimated Gemini Flash-Lite TTS pricing (approximate per-character + output-audio-second cost)
EST_USD_PER_BATCH_CALL_LITE = 0.012
EST_USD_PER_BATCH_CALL_FALLBACK = 0.018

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
CJK_OR_KANA_RE = re.compile(r"[\u3040-\u30ff\u4e00-\u9fff]")

# Myanmar / Shiba NPCs who speak natural Yangon Burmese across greeting, tip & situation prompt.
# All other NPCs are Japanese locals/mentors who speak natural Tokyo Japanese!
MYANMAR_SPEAKING_NPCS: set[str] = {
    "t1_mochi_guide",
    "t4_manager_mochi",
    "t1_aung",
    "t1_uba",
    "t1_ma_su",
    "t1_ko_kyaw",
    "t2_dj_ko_min",
    "t3_dorm_ma_may",
    "t4_job_advisor",
    "t5_secret_hermit",
}

# Fallback prebuilt voices for gemini-2.5-flash-preview-tts (custom voice IDs map to prebuilt)
FALLBACK_VOICE_MAP: dict[str, str] = {
    VOICE_CUTE_1: "Aoede",
    "Kore": "Kore",
    "Leda": "Leda",
    "Zephyr": "Zephyr",
    "Puck": "Puck",
    "Fenrir": "Fenrir",
    "Charon": "Charon",
    "Orus": "Orus",
}

# Burmese praise openers rotated cleanly across the 28 situation praise clips
# (comma instead of exclamation prevents a big internal pause right after the opener)
PRAISE_OPENERS_MY: tuple[str, ...] = (
    "မှန်ကန်ပါတယ်ရှင်၊",
    "အရမ်းတော်တာပဲ၊",
    "တိကျမှန်ကန်ပါတယ်၊",
    "မိုက်တယ်နော်၊",
)

# Style directives per (voice_id, lang)
VOICE_STYLES: dict[tuple[str, str], str] = {
    (VOICE_CUTE_1, "my"): (
        "Native Burmese speaker. Warm, bright, cheerful young Burmese female game guide speaking "
        "crisp natural Yangon Burmese with friendly smiling energy and zero robotic cadence."
    ),
    ("Puck", "my"): (
        "Native Burmese speaker. Playful, confident, witty young Burmese male voice (Shiba mascot & "
        "lively friend) speaking crisp natural Yangon Burmese with punchy comic charm and zero robotic cadence."
    ),
    ("Fenrir", "my"): (
        "Native Burmese speaker. Warm, encouraging, energetic young Burmese man in his mid-20s speaking "
        "like a supportive older brother in Japan — natural Yangon Burmese, clear crisp articulation."
    ),
    ("Charon", "my"): (
        "Native Burmese speaker. Hearty, warm, trustworthy Burmese elder uncle / head chef with rich "
        "welcoming tone — clear natural Yangon Burmese pronunciation, zero robotic cadence."
    ),
    ("Kore", "my"): (
        "Native Burmese speaker. Poised, caring, authoritative Burmese female senior advisor / head nurse "
        "speaking clear reassuring Yangon Burmese with professional warmth."
    ),
    ("Orus", "my"): (
        "Native Burmese speaker. Crisp, firm, friendly security officer speaking clear authoritative "
        "Yangon Burmese with polite hospitality."
    ),
    ("Puck", "ja"): (
        "Native Japanese male speaker speaking standard Tokyo Japanese. Bright, friendly, energetic "
        "young Japanese man (shop clerk, mentor, care leader) — crisp natural articulation."
    ),
    ("Zephyr", "ja"): (
        "Native Japanese female speaker speaking standard Tokyo Japanese. Warm, bright, helpful young "
        "Japanese nurse, baker, and therapist — clear gentle articulation."
    ),
    ("Kore", "ja"): (
        "Native Japanese female speaker speaking standard Tokyo Japanese. Poised, warm, encouraging "
        "Japanese sensei / senior hostess / head nurse — refined crisp articulation."
    ),
    ("Leda", "ja"): (
        "Native Japanese elderly grandmother speaking soft, gentle, warm Tokyo Japanese — affectionate "
        "unhurried grandmotherly kindness."
    ),
    ("Charon", "ja"): (
        "Native Japanese male speaker speaking standard Tokyo Japanese. Hearty seasoned Japanese chef, "
        "doctor, and wise elder — warm resonant voice, clear natural delivery."
    ),
    ("Orus", "ja"): (
        "Native Japanese male speaker speaking standard Tokyo Japanese. Crisp, dignified Japanese bus "
        "driver, inspector, police officer, HR director, and exam grandmaster — clear formal delivery."
    ),
}

BATCH_PAUSE_INSTRUCTION = (
    " IMPORTANT BATCH RECORDING INSTRUCTION: The text contains {n} separate standalone game dialogue lines "
    "separated by blank lines. Read EVERY ONE of the {n} lines completely in exact order at a crisp, "
    "lively game-dialogue pace, with a VERY CLEAR, completely silent 2.0-second pause between each line. "
    "Keep internal pauses inside a single line very brief (under 0.3 seconds) so each line flows smoothly "
    "as one unified clip, then hold 2 full seconds of complete silence before starting the next line. "
    "Do NOT skip any line, do NOT announce numbers, and do NOT add any extra words."
)


@dataclass
class ClipSpec:
    clip_id: str
    priority: int  # 1 = towns/gates/events, 2 = FREE Town 1, 3 = PRO Towns 2-5
    town_id: str
    rel_path: str  # Relative to public/audio/openworld/
    lang: str  # "my" | "ja"
    voice_id: str
    speaker_label: str
    raw_text: str
    clean_text: str
    kind: str  # "town" | "gate" | "event" | "npc_greet" | "npc_tip" | "sit_prompt" | "sit_praise"


# ---------------------------------------------------------------------------
# Text Cleaning & Strict Zero-Emoji / NFC Verification
# ---------------------------------------------------------------------------
MY_KANJI_AND_TERM_MAP: list[tuple[str, str]] = [
    ("脱健着患", "ဒါ့ခန်းချာ့ခန်း"),
    ("脱健", "ဒါ့ခန်း"),
    ("着患", "ချာ့ခန်း"),
    ("整理・整頓・清掃・清潔・躾", "ဆဲရိ၊ ဆဲတွန်၊ ဆဲဆို၊ ဆဲခဲဆု၊ ရှိဆုခဲ"),
    ("「移乗」", "အိဂျိုး"),
    ("移乗", "အိဂျိုး"),
    ("排泄", "ဟိုင်းဆဲဆု"),
    ("入浴", "နယူးယိုခု"),
    ("食事", "ရှိုခုဂျိ"),
    ("休館日", "ကျူးခန်းဘိ"),
    ("開館時間", "ခိုင်းခန်းဂျိခန်း"),
    ("振替休館", "ဖူရိခါအဲ ကျူးခန်း"),
    ("定期券", "တဲခိခန်း"),
    ("乗り換え", "နိုရိခါအဲ"),
    ("くるみ", "ခုရုမိ"),
    ("次亜塩素酸ナトリウム", "ဆိုဒီယမ် ဟိုက်ပိုကလိုရိုက်"),
    ("介護日本語", "ခိုင်းဂိုး နိဟွန်းဂိုး"),
    ("（", "("),
    ("）", ")"),
    ("「", ""),
    ("」", ""),
    ("『", ""),
    ("』", ""),
    ("〜", " မှ "),
    ("℃", " ဒီဂရီ"),
    ("°C", " ဒီဂရီ"),
    (" = ", " ဆိုတာ "),
    ("—", "၊ "),
    ("–", " မှ "),
    ("Huss Huss", "ဟတ်စ် ဟတ်စ်"),
    ("SpO2", "S P O 2"),
    ("SSW 1", "S S W တစ်"),
    ("5R", "Five R"),
    ("5S", "Five S"),
    ("3F", "၃ ထပ်"),
    ("2F", "၂ ထပ်"),
    ("1F", "၁ ထပ်"),
    ("4F", "၄ ထပ်"),
    ("5F", "၅ ထပ်"),
    ("10-60 ဒီဂရီ", "၁၀ မှ ၆၀ ဒီဂရီ"),
    ("38-40 ဒီဂရီ", "၃၈ မှ ၄၀ ဒီဂရီ"),
    ("85-90 ဒီဂရီ", "၈၅ မှ ၉၀ ဒီဂရီ"),
    ("30-40 ဒီဂရီ", "၃၀ မှ ၄၀ ဒီဂရီ"),
    ("+120 XP", "XP တစ်ရာ့နှစ်ဆယ်"),
    ("+160 XP", "XP တစ်ရာ့ခြောက်ဆယ်"),
    ("1 Care 1 Handwash", "တစ်ကြိမ်စောင့်ရှောက် တစ်ကြိမ်လက်ဆေး"),
    ("မယ့်", "မဲ့"),
    ("တယ့်", "တဲ့"),
    ("နယ့်", "နဲ့"),
]


def assert_zero_emoji(text: str, label: str) -> str:
    nfc = unicodedata.normalize("NFC", text)
    if EMOJI_RE.search(nfc):
        raise ValueError(f"Forbidden Unicode emoji in {label}: {nfc!r}")
    return nfc


def strip_burmese_speaker_prefix(text: str) -> str:
    """Turn 'စားဖိုမှူး Takahashi: \"...\"' into direct first-person speech."""
    t = text.strip()
    m = re.match(r'^[^:：]{2,45}[:：]\s*["“](.+)["”]\s*$', t)
    if m:
        return m.group(1).strip()
    return t


def sanitize_my_tts(text: str, label: str) -> str:
    t = assert_zero_emoji(text, label)
    t = strip_burmese_speaker_prefix(t)
    for src, dst in MY_KANJI_AND_TERM_MAP:
        t = t.replace(src, dst)
    # Remove short Latin/English parenthetical glosses so Burmese flows smoothly
    t = re.sub(r"\([A-Za-z0-9\s/\-\.,&+]+\)", "", t)
    # Replace remaining slashes between Burmese words with natural comma
    t = t.replace("/", " နဲ့ ")
    # Remove quotes and ellipses that cause awkward long internal pauses in batched TTS
    t = t.replace('"', "").replace("“", "").replace("”", "").replace("...", "၊ ")
    # Convert hyphenated numeric ranges like 10-60 or 96-99
    t = re.sub(r"(\d+)\s*-\s*(\d+)", r"\1 မှ \2", t)
    t = re.sub(r"\s+", " ", t).strip()
    # Ensure ZERO CJK/Kana remains in Burmese TTS text
    if CJK_OR_KANA_RE.search(t):
        raise ValueError(f"Unmapped CJK/Kana in Burmese TTS ({label}): {t!r}")
    return t


def make_concise_praise_my(explanation_my: str, idx: int, label: str) -> str:
    """Create a snappy, crisp Burmese Sensei praise + core SSW takeaway (~3.5-5.0s, ~22-30 KB)."""
    clean = sanitize_my_tts(explanation_my, label)
    parts = [p.strip() for p in re.split(r"။\s*", clean) if p.strip()]
    first = parts[0] if parts else clean
    # If the first sentence itself is very long (>115 chars), split cleanly on natural Burmese clause separator
    if len(first) > 115:
        for sep in ("၊ ", " ဖြစ်ပြီး ", " ပြီး "):
            if sep in first:
                cand = first.split(sep)[0].strip()
                if len(cand) >= 42:
                    first = cand + ("ပါ" if not cand.endswith(("ပါ", "တယ်", "မယ်", "ဘူး", "!", "။")) else "")
                    break
    if first.startswith("ဂုဏ်ယူပါတယ်"):
        return f"{first}။" if not first.endswith(("!", "။")) else first
    opener = PRAISE_OPENERS_MY[idx % len(PRAISE_OPENERS_MY)]
    end = "" if first.endswith(("!", "။", "?")) else "။"
    return f"{opener} {first}{end}"


def sanitize_ja_tts(text: str, label: str) -> str:
    t = assert_zero_emoji(text, label)
    # Strip trailing parenthetical stage instructions like （温めてほしい、袋はいらない）
    t = re.sub(r"（[^）]{3,40}）\s*$", "", t)
    # Strip leading role label like 店員：「...」 or モチ部長：「...」
    m = re.match(r"^[^：「]{1,16}：「(.+)」\s*$", t)
    if m:
        t = m.group(1)
    # Clean noticeboard slash formatting
    t = t.replace("掲示板：", "").replace(" ／ ", "、").replace("／", "、").replace("——", "、")
    t = t.replace("「", "").replace("」", "").replace("…", "、")
    t = re.sub(r"\s+", " ", t).strip()
    return t


def infer_rel_path(clip_id: str, town_id: str) -> str:
    """Matches src/openworld/openWorldAudio.ts inferRelativeClipPath() 100%."""
    if clip_id.startsWith("ow_gate_") if hasattr(clip_id, "startsWith") else clip_id.startswith("ow_gate_"):
        return f"gates/{clip_id}.mp3"
    if clip_id.startswith("ow_evt_"):
        return f"events/{clip_id}.mp3"
    if clip_id.startswith("ow_town_"):
        m = re.search(r"town(\d)", clip_id)
        if m and m.group(1) != "0":
            return f"town{m.group(1)}/{clip_id}.mp3"
        return f"events/{clip_id}.mp3"
    m = re.search(r"_t([1-5])_", clip_id)
    if m:
        return f"town{m.group(1)}/{clip_id}.mp3"
    if town_id and town_id != "town0":
        return f"{town_id}/{clip_id}.mp3"
    return f"town1/{clip_id}.mp3"


def pick_voice(profile: str, lang: str) -> str:
    if lang == "my":
        mapping = {
            "shiba_boss": "Puck",
            "young_male": "Fenrir",
            "young_female": VOICE_CUTE_1,
            "sensei_female": "Kore",
            "elder_female": "Kore",
            "elder_male": "Charon",
            "chef_male": "Charon",
            "officer_male": "Orus",
        }
        return mapping.get(profile, VOICE_CUTE_1)
    mapping_ja = {
        "shiba_boss": "Puck",
        "young_male": "Puck",
        "young_female": "Zephyr",
        "sensei_female": "Kore",
        "elder_female": "Leda",
        "elder_male": "Charon",
        "chef_male": "Charon",
        "officer_male": "Orus",
    }
    return mapping_ja.get(profile, "Kore")


# ---------------------------------------------------------------------------
# Load Single-Source-of-Truth Catalog Directly from TypeScript via Node 26
# ---------------------------------------------------------------------------
def load_ts_catalog() -> dict[str, Any]:
    node_code = r"""
import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('./') && !specifier.endsWith('.ts') && !specifier.endsWith('.js')) {
      return nextResolve(specifier + '.ts', context);
    }
    return nextResolve(specifier, context);
  }
});
const { TOWN_MAP } = await import('file:///G:/kaigopass-ai/src/openworld/worldTypes.ts');
const { WORLD_NPCS, SITUATION_QUESTS, PRO_BLOCKADES, POPUP_EVENTS } = await import('file:///G:/kaigopass-ai/src/openworld/worldContent.ts');
process.stdout.write(JSON.stringify({
  towns: Object.values(TOWN_MAP),
  gates: PRO_BLOCKADES,
  events: POPUP_EVENTS,
  npcs: WORLD_NPCS,
  quests: SITUATION_QUESTS,
}));
"""
    res = subprocess.run(
        ["node", "--input-type=module", "-e", node_code],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(res.stdout)


def build_clip_specs() -> list[ClipSpec]:
    data = load_ts_catalog()
    npc_by_id: dict[str, dict[str, Any]] = {n["id"]: n for n in data["npcs"]}
    clips: list[ClipSpec] = []

    # --- PRIORITY 1A: 6 Town Arrival Greetings (Burmese Guide) ---
    for t in data["towns"]:
        cid = t["arrivalClipId"]
        tid = t["id"]
        clips.append(
            ClipSpec(
                clip_id=cid,
                priority=1,
                town_id=tid,
                rel_path=infer_rel_path(cid, tid),
                lang="my",
                voice_id=VOICE_CUTE_1,
                speaker_label=f"guide_{tid}",
                raw_text=t["arrivalMy"],
                clean_text=sanitize_my_tts(t["arrivalMy"], cid),
                kind="town",
            )
        )

    # --- PRIORITY 1B: 4 Pro Blockade Guards (Burmese In-Character) ---
    for g in data["gates"]:
        cid = g["voiceClipId"]
        tid = g["targetTownId"]
        guard = npc_by_id[g["guardNpcId"]]
        vid = pick_voice(guard["voiceProfile"], "my")
        clips.append(
            ClipSpec(
                clip_id=cid,
                priority=1,
                town_id=tid,
                rel_path=infer_rel_path(cid, tid),
                lang="my",
                voice_id=vid,
                speaker_label=g["guardNpcId"],
                raw_text=g["reasonMy"],
                clean_text=sanitize_my_tts(g["reasonMy"], cid),
                kind="gate",
            )
        )

    # --- PRIORITY 1C: 6 Sudden Pop-Up World Event Intros (Burmese) ---
    for ev in data["events"]:
        cid = ev["voiceClipIntro"]
        tid = ev["townId"]
        eid = ev["id"]
        if "mochi" in eid:
            vid = "Puck"
        elif "ramen" in eid:
            vid = "Charon"
        else:
            vid = VOICE_CUTE_1
        clips.append(
            ClipSpec(
                clip_id=cid,
                priority=1,
                town_id=tid,
                rel_path=infer_rel_path(cid, tid),
                lang="my",
                voice_id=vid,
                speaker_label=eid,
                raw_text=ev["introMy"],
                clean_text=sanitize_my_tts(ev["introMy"], cid),
                kind="event",
            )
        )

    # --- PRIORITY 2 (Town 1 FREE) & PRIORITY 3 (Towns 2-5 PRO): 38 NPCs x 2 ---
    for n in data["npcs"]:
        nid = n["id"]
        tid = n["townId"]
        prio = 2 if tid == "town1" else 3
        lang = "my" if nid in MYANMAR_SPEAKING_NPCS else "ja"
        vid = pick_voice(n["voiceProfile"], lang)
        # Keep DJ Ko Min lively on Puck for Myanmar voice variety
        if nid == "t2_dj_ko_min":
            vid = "Puck"

        raw_g = n["greetingMy"] if lang == "my" else n["greetingJa"]
        raw_t = n["tipMy"] if lang == "my" else n["tipJa"]
        clean_g = sanitize_my_tts(raw_g, n["voiceClipGreeting"]) if lang == "my" else sanitize_ja_tts(raw_g, n["voiceClipGreeting"])
        clean_t = sanitize_my_tts(raw_t, n["voiceClipTip"]) if lang == "my" else sanitize_ja_tts(raw_t, n["voiceClipTip"])

        clips.append(
            ClipSpec(
                clip_id=n["voiceClipGreeting"],
                priority=prio,
                town_id=tid,
                rel_path=infer_rel_path(n["voiceClipGreeting"], tid),
                lang=lang,
                voice_id=vid,
                speaker_label=nid,
                raw_text=raw_g,
                clean_text=clean_g,
                kind="npc_greet",
            )
        )
        clips.append(
            ClipSpec(
                clip_id=n["voiceClipTip"],
                priority=prio,
                town_id=tid,
                rel_path=infer_rel_path(n["voiceClipTip"], tid),
                lang=lang,
                voice_id=vid,
                speaker_label=nid,
                raw_text=raw_t,
                clean_text=clean_t,
                kind="npc_tip",
            )
        )

    # --- PRIORITY 2 (Town 1 FREE) & PRIORITY 3 (Towns 2-5 PRO): 28 Situations x 2 ---
    for idx, q in enumerate(data["quests"]):
        tid = q["townId"]
        prio = 2 if tid == "town1" else 3
        npc = npc_by_id[q["npcId"]]
        lang = "my" if q["npcId"] in MYANMAR_SPEAKING_NPCS else "ja"
        vid = pick_voice(npc["voiceProfile"], lang)

        raw_q = q["situationPromptMy"] if lang == "my" else q["situationPromptJa"]
        clean_q = sanitize_my_tts(raw_q, q["voiceClipPrompt"]) if lang == "my" else sanitize_ja_tts(raw_q, q["voiceClipPrompt"])

        clips.append(
            ClipSpec(
                clip_id=q["voiceClipPrompt"],
                priority=prio,
                town_id=tid,
                rel_path=infer_rel_path(q["voiceClipPrompt"], tid),
                lang=lang,
                voice_id=vid,
                speaker_label=q["npcId"],
                raw_text=raw_q,
                clean_text=clean_q,
                kind="sit_prompt",
            )
        )
        # Situation Praise: warm Burmese Sensei celebratory takeaway (VOICE_CUTE_1)
        clean_ok = make_concise_praise_my(q["explanationMy"], idx, q["voiceClipPraise"])
        clips.append(
            ClipSpec(
                clip_id=q["voiceClipPraise"],
                priority=prio,
                town_id=tid,
                rel_path=infer_rel_path(q["voiceClipPraise"], tid),
                lang="my",
                voice_id=VOICE_CUTE_1,
                speaker_label="sensei_guide",
                raw_text=q["explanationMy"],
                clean_text=clean_ok,
                kind="sit_praise",
            )
        )

    # Verify uniqueness
    ids = [c.clip_id for c in clips]
    assert len(ids) == len(set(ids)), "Duplicate clip IDs detected!"
    return clips


# ---------------------------------------------------------------------------
# API Key, FFmpeg / Audio Utilities & Cache Helpers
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
    raise RuntimeError(f"Missing GEMINI_API_KEY in env or {ENV_FILE}")


def clip_signature(c: ClipSpec) -> str:
    style = VOICE_STYLES[(c.voice_id, c.lang)]
    payload = f"v1|{c.voice_id}|{c.lang}|{style}|{c.clean_text}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:14]


def load_clip_cache_meta() -> dict[str, Any]:
    if CLIP_META_PATH.exists():
        try:
            return json.loads(CLIP_META_PATH.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_clip_cache_meta(meta: dict[str, Any]) -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    CLIP_META_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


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


def decode_audio_bytes_to_wav24k(audio_bytes: bytes, mime_type: str, dst_wav: Path) -> float:
    dst_wav.parent.mkdir(parents=True, exist_ok=True)
    tmp_raw = dst_wav.with_suffix(".tmp_raw")
    tmp_pcm = dst_wav.with_suffix(".tmp_pcm.wav")
    try:
        mt = (mime_type or "").lower()
        if audio_bytes[:4] == b"RIFF":
            tmp_raw.write_bytes(audio_bytes)
        elif "l16" in mt or "pcm" in mt:
            # Parse rate= if present (default 24000)
            m_rate = re.search(r"rate=(\d+)", mt)
            rate = int(m_rate.group(1)) if m_rate else 24000
            with wave.open(str(tmp_raw), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(rate)
                wf.writeframes(audio_bytes)
        else:
            tmp_raw.write_bytes(audio_bytes)
        subprocess.run(
            [
                str(FFMPEG_EXE),
                "-y",
                "-v",
                "error",
                "-i",
                str(tmp_raw),
                "-c:a",
                "pcm_s16le",
                "-ar",
                str(SR),
                "-ac",
                "1",
                str(tmp_pcm),
            ],
            check=True,
        )
        shutil.move(str(tmp_pcm), str(dst_wav))
        return ffprobe_duration(dst_wav)
    finally:
        for p in (tmp_raw, tmp_pcm):
            p.unlink(missing_ok=True)


def read_wav24k_mono(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        assert wf.getnchannels() == 1 and wf.getsampwidth() == 2 and wf.getframerate() == SR
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def write_wav24k_mono(path: Path, samples: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(samples, -0.999, 0.999)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def encode_clip_mp3(seg_samples: np.ndarray, dst_mp3: Path, lang: str) -> tuple[float, int]:
    """Trim outer silence safely, apply crisp speech polish, encode 24kHz mono 48kbps MP3."""
    dst_mp3.parent.mkdir(parents=True, exist_ok=True)
    # Trim edges gently with numpy (preserving 35ms lead & 95ms tail so zero clipped starts/ends!)
    abs_s = np.abs(seg_samples)
    win = int(SR * 0.015)
    env = np.convolve(abs_s, np.ones(win, dtype=np.float32) / win, mode="same")
    thr = 10.0 ** (-35.0 / 20.0)
    active = np.where(env > thr)[0]
    if len(active) > 0:
        s0 = max(0, int(active[0]) - int(SR * 0.035))
        s1 = min(len(seg_samples), int(active[-1]) + int(SR * 0.095))
        trimmed = seg_samples[s0:s1].copy()
    else:
        trimmed = seg_samples.copy()

    # Smooth micro fades (8ms in, 18ms out) for click-free playback
    fi = min(len(trimmed), int(SR * 0.008))
    if fi > 1:
        trimmed[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    fo = min(len(trimmed), int(SR * 0.018))
    if fo > 1:
        trimmed[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)

    with tempfile.TemporaryDirectory() as td:
        twav = Path(td) / "clip.wav"
        tmp3 = Path(td) / "clip.mp3"
        write_wav24k_mono(twav, trimmed)
        # Clean vocal clarity EQ + EBU R128 game voice loudnorm (-16 LUFS) -> 24kHz mono 48kbps MP3
        af = (
            "highpass=f=85,"
            "equalizer=f=240:t=q:w=1.2:g=0.7,"
            "equalizer=f=6800:t=q:w=1.5:g=-1.8,"
            "loudnorm=I=-16:TP=-1.5:LRA=11"
        )
        subprocess.run(
            [
                str(FFMPEG_EXE),
                "-y",
                "-v",
                "error",
                "-i",
                str(twav),
                "-af",
                af,
                "-c:a",
                "libmp3lame",
                "-b:a",
                MP3_BITRATE,
                "-ar",
                str(SR),
                "-ac",
                "1",
                str(tmp3),
            ],
            check=True,
        )
        dur = round(ffprobe_duration(tmp3), 3)
        shutil.copy2(tmp3, dst_mp3)
    return dur, dst_mp3.stat().st_size


# ---------------------------------------------------------------------------
# Gemini TTS Caller (Primary: 3.8-flash-lite-tts, Fallback: 2.5-flash-preview-tts)
# ---------------------------------------------------------------------------
class TtsApiClient:
    def __init__(self, api_key: str, prefer_fallback: bool = False) -> None:
        self.api_key = api_key
        self.genai_client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
        self.use_fallback_only = prefer_fallback
        self.last_call_mono = 0.0
        self.calls_primary = 0
        self.calls_fallback = 0
        self.calls_asr = 0

    def _pace(self) -> None:
        if self.last_call_mono > 0:
            gap = time.monotonic() - self.last_call_mono
            if gap < MIN_API_GAP_S:
                time.sleep(MIN_API_GAP_S - gap)
        self.last_call_mono = time.monotonic()

    @staticmethod
    def _extract_audio_from_json(payload: dict[str, Any]) -> tuple[bytes, str]:
        out_audio = payload.get("output_audio") or payload.get("outputAudio")
        if isinstance(out_audio, dict) and out_audio.get("data"):
            mime = str(out_audio.get("mime_type") or out_audio.get("mimeType") or "audio/wav")
            return base64.b64decode(out_audio["data"]), mime
        for key in ("outputs", "steps"):
            for item in payload.get(key) or []:
                if not isinstance(item, dict):
                    continue
                blocks = item.get("content") if isinstance(item.get("content"), list) else [item]
                for blk in blocks:
                    if not isinstance(blk, dict):
                        continue
                    btype = str(blk.get("type") or "").lower()
                    mime = str(blk.get("mime_type") or blk.get("mimeType") or "")
                    data = blk.get("data")
                    if data and ("audio" in btype or "audio" in mime.lower()):
                        return base64.b64decode(data), (mime or "audio/wav")
        raise RuntimeError(f"No output_audio in {PRIMARY_MODEL} response; keys={list(payload.keys())}")

    def _call_primary(self, text: str, style: str, voice_id: str, timeout_s: float = 95.0) -> tuple[bytes, str]:
        self._pace()
        body = {
            "model": PRIMARY_MODEL,
            "input": [
                {
                    "type": "user_input",
                    "content": [
                        {
                            "type": "text",
                            "text": text,
                            "annotations": [{"type": "speech_metadata", "style": style}],
                        }
                    ],
                }
            ],
            "response_format": {"type": "audio"},
            "generation_config": {"speech_config": [{"voice": voice_id}]},
        }
        req = urllib.request.Request(
            INTERACTIONS_URL,
            data=json.dumps(body).encode("utf-8"),
            headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout_s) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            self.calls_primary += 1
            return self._extract_audio_from_json(payload)
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            retry_after = exc.headers.get("Retry-After", "") if exc.headers else ""
            if exc.code == 429:
                ra_sec = float(retry_after) if retry_after.replace(".", "", 1).isdigit() else 9999.0
                if ra_sec > 35.0 or "per day" in err_body.lower() or "rpd" in err_body.lower():
                    raise RuntimeError(f"PRIMARY_429_DAILY:{retry_after}:{err_body[:240]}") from exc
                raise RuntimeError(f"PRIMARY_429_RPM:{ra_sec:.1f}:{err_body[:200]}") from exc
            raise RuntimeError(f"PRIMARY_HTTP_{exc.code}:{err_body[:260]}") from exc

    def _call_fallback(self, text: str, style: str, voice_id: str) -> tuple[bytes, str]:
        self._pace()
        fb_voice = FALLBACK_VOICE_MAP.get(voice_id, "Kore")
        prompt = f"Voice direction (do NOT read aloud): {style}\n\nSpeak the following text verbatim:\n\n{text}"
        resp = self.genai_client.models.generate_content(
            model=FALLBACK_MODEL,
            contents=prompt,
            config=genai_types.GenerateContentConfig(
                response_modalities=["AUDIO"],
                speech_config=genai_types.SpeechConfig(
                    voice_config=genai_types.VoiceConfig(
                        prebuilt_voice_config=genai_types.PrebuiltVoiceConfig(voice_name=fb_voice)
                    )
                ),
            ),
        )
        self.calls_fallback += 1
        for cand in getattr(resp, "candidates", None) or []:
            content = getattr(cand, "content", None)
            for part in getattr(content, "parts", None) or []:
                inline = getattr(part, "inline_data", None)
                if inline is not None and getattr(inline, "data", None):
                    data = inline.data
                    mime = str(getattr(inline, "mime_type", None) or "audio/L16;rate=24000")
                    raw = bytes(data) if isinstance(data, (bytes, bytearray)) else base64.b64decode(data)
                    return raw, mime
        raise RuntimeError(f"No audio inline_data returned by {FALLBACK_MODEL}")

    def synthesize(self, text: str, style: str, voice_id: str) -> tuple[bytes, str, str]:
        """Returns (audio_bytes, mime_type, model_used). Automatic fallback ONLY on HTTP 429."""
        if not self.use_fallback_only:
            last_err: Exception | None = None
            for attempt in range(1, 3):
                try:
                    b, m = self._call_primary(text, style, voice_id)
                    return b, m, PRIMARY_MODEL
                except Exception as exc:
                    last_err = exc
                    msg = str(exc)
                    if "PRIMARY_429_DAILY:" in msg:
                        print(f"  [429] {PRIMARY_MODEL} hit daily quota -> switching to {FALLBACK_MODEL}!", flush=True)
                        self.use_fallback_only = True
                        break
                    if "PRIMARY_429_RPM:" in msg:
                        wait_s = min(20.0, float(msg.split(":")[1]) + 1.5)
                        print(f"  [429-RPM] brief sleep {wait_s:.1f}s (attempt {attempt})...", flush=True)
                        time.sleep(wait_s)
                        continue
                    print(f"  [primary retry {attempt}] {msg[:180]}", flush=True)
                    time.sleep(2.0 * attempt)
            if not self.use_fallback_only:
                # Non-429 error or repeated RPM 429 on primary
                if last_err and "PRIMARY_429" in str(last_err):
                    print(f"  [429] switching batch call to {FALLBACK_MODEL}...", flush=True)
                else:
                    raise RuntimeError(f"Primary TTS failed: {last_err}")

        # Fallback path: gemini-2.5-flash-preview-tts
        last_fb_err: Exception | None = None
        for attempt in range(1, 3):
            try:
                b, m = self._call_fallback(text, style, voice_id)
                return b, m, FALLBACK_MODEL
            except Exception as exc:
                last_fb_err = exc
                msg = str(exc)
                if "429" in msg and ("per day" in msg.lower() or "quota" in msg.lower()):
                    raise RuntimeError(f"FATAL BOTH TTS MODELS HIT DAILY 429: {msg[:260]}") from exc
                print(f"  [fallback retry {attempt}] {msg[:180]}", flush=True)
                time.sleep(3.0 * attempt)
        raise RuntimeError(f"Fallback TTS failed: {last_fb_err}")

    def asr_verify_clip(self, wav_or_mp3: Path, lang: str) -> str:
        """Fast ASR spot-check using Gemini 3.5 Flash / Flash-Lite."""
        raw = wav_or_mp3.read_bytes()
        mime = "audio/mpeg" if wav_or_mp3.suffix.lower() == ".mp3" else "audio/wav"
        lang_name = "Burmese" if lang == "my" else "Japanese"
        prompt = f"Transcribe this {lang_name} speech clip verbatim. Output ONLY the spoken text, nothing else."
        for m in ("gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3-flash-preview"):
            try:
                resp = self.genai_client.models.generate_content(
                    model=m,
                    contents=[genai_types.Part.from_bytes(data=raw, mime_type=mime), prompt],
                    config=genai_types.GenerateContentConfig(temperature=0.0),
                )
                self.calls_asr += 1
                txt = unicodedata.normalize("NFC", str(getattr(resp, "text", None) or "").strip())
                if txt:
                    return txt
            except Exception as exc:
                print(f"    [asr warn {m}] {str(exc)[:110]}", flush=True)
        return ""


# ---------------------------------------------------------------------------
# Deterministic Silence Detection & Safe Batch Splitting
# ---------------------------------------------------------------------------
def ffmpeg_silencedetect(wav_path: Path, noise_db: float = -34.0, min_dur_s: float = 0.30) -> list[tuple[float, float, float]]:
    """Run FFmpeg silencedetect and return [(start_s, end_s, dur_s), ...]."""
    proc = subprocess.run(
        [
            str(FFMPEG_EXE),
            "-v",
            "info",
            "-i",
            str(wav_path),
            "-af",
            f"silencedetect=noise={noise_db:.1f}dB:d={min_dur_s:.2f}",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    gaps: list[tuple[float, float, float]] = []
    cur_start: float | None = None
    for ln in proc.stderr.splitlines():
        m1 = re.search(r"silence_start:\s*([0-9.]+)", ln)
        if m1:
            cur_start = float(m1.group(1))
            continue
        m2 = re.search(r"silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)", ln)
        if m2 and cur_start is not None:
            gaps.append((cur_start, float(m2.group(1)), float(m2.group(2))))
            cur_start = None
    return gaps


def spoken_unit_weight(text: str, lang: str) -> float:
    """Approximate spoken syllable count for proportional duration sanity checks."""
    clean = re.sub(r"[\s။၊。、！？!?,.\-\"'()]", "", text)
    if lang == "ja":
        # Kanji average ~1.8 morae, kana ~1.0
        kanji = len(re.findall(r"[\u4e00-\u9fff]", clean))
        other = len(clean) - kanji
        return max(4.0, kanji * 1.8 + other * 1.0)
    # Burmese: count base consonants + Latin tokens (diacritics/marks don't add syllables)
    my_base = len(re.findall(r"[\u1000-\u102a\u103f\u1040-\u1049]", clean))
    lat_words = len(re.findall(r"[A-Za-z0-9]+", text))
    return max(4.0, my_base * 0.85 + lat_words * 1.6)


def estimate_clip_dur_s(clip: ClipSpec) -> float:
    """Calibrated spoken duration estimate (seconds) from real Gemini 3.8 Flash-Lite TTS runs."""
    w = spoken_unit_weight(clip.clean_text, clip.lang)
    if clip.lang == "my":
        # Calibrated from Town 0-5 outputs (~6.5s for ~43 units -> ~6.9 units/sec)
        return max(1.6, w / 7.0 + 0.30)
    # Japanese: ~12.5 morae/sec (~3.5-4.3s for typical 35-char JA line)
    return max(1.5, w / 12.5 + 0.30)


def try_split_batch_wav(
    wav_path: Path,
    batch: list[ClipSpec],
    verbose: bool = True,
) -> tuple[list[np.ndarray] | None, dict[str, Any]]:
    """
    Attempt deterministic, high-confidence split of a batched WAV into len(batch) segments.
    Returns (segments_or_None, diagnostics). Rejects any ambiguous or truncated split rather than
    silently producing clipped or merged audio!
    """
    samples = read_wav24k_mono(wav_path)
    total_dur = len(samples) / SR
    n = len(batch)
    if n == 1:
        return [samples], {"method": "single", "total_dur": round(total_dur, 3)}

    # Guard against TTS dropping/truncating lines in a batch
    est_speech = sum(estimate_clip_dur_s(c) for c in batch)
    if total_dur < est_speech * 0.62:
        diag = {
            "reason": f"truncated_batch(raw={total_dur:.2f}s<0.62*est={est_speech:.2f}s)",
            "total_dur": round(total_dur, 3),
            "est_speech": round(est_speech, 2),
        }
        if verbose:
            print(f"    [split REJECTED] {diag}", flush=True)
        return None, diag

    # Locate overall speech start & end so outer silences aren't mistaken for inter-line gaps
    abs_s = np.abs(samples)
    win = int(SR * 0.020)
    env = np.convolve(abs_s, np.ones(win, dtype=np.float32) / win, mode="same")
    act = np.where(env > 10.0 ** (-35.0 / 20.0))[0]
    if len(act) == 0:
        return None, {"reason": "empty_audio"}
    speech_start_s = act[0] / SR
    speech_end_s = act[-1] / SR

    best_diag: dict[str, Any] = {"reason": "no_clean_gaps", "total_dur": round(total_dur, 3)}
    weights = [spoken_unit_weight(c.clean_text, c.lang) for c in batch]

    for noise_db in (-34.0, -31.0, -37.0, -28.0):
        raw_gaps = ffmpeg_silencedetect(wav_path, noise_db=noise_db, min_dur_s=0.25)
        # Keep ONLY strictly internal gaps well inside [speech_start_s + 0.40, speech_end_s - 0.40]
        internal = [
            g for g in raw_gaps
            if g[0] > speech_start_s + 0.40 and g[1] < speech_end_s - 0.40 and g[2] >= 0.36
        ]
        if len(internal) < n - 1:
            best_diag = {
                "reason": f"too_few_gaps({len(internal)}<{n-1})@{noise_db}dB",
                "gaps": [(round(a, 2), round(b, 2), round(d, 2)) for a, b, d in internal],
            }
            continue

        # Limit combinatorial search to top 12 longest internal gaps (max C(12,4)=495 combos, <1ms!)
        top_cands = sorted(internal, key=lambda x: x[2], reverse=True)[:12]
        top_cands.sort(key=lambda x: x[0])

        best_combo: tuple[float, tuple[Any, ...], list[np.ndarray], list[float], float, float] | None = None
        for combo in itertools.combinations(top_cands, n - 1):
            min_g = min(g[2] for g in combo)
            if min_g < 0.50:
                continue
            cuts = [0] + [int(round(((g[0] + g[1]) * 0.5) * SR)) for g in combo] + [len(samples)]
            segs_c = [samples[cuts[i] : cuts[i + 1]] for i in range(n)]
            durs_c: list[float] = []
            ok = True
            for seg in segs_c:
                e = np.convolve(np.abs(seg), np.ones(win, dtype=np.float32) / win, mode="same")
                ia = np.where(e > 10.0 ** (-35.0 / 20.0))[0]
                if len(ia) == 0:
                    ok = False
                    break
                d = float((ia[-1] - ia[0]) / SR)
                if d < 0.85 or d > 20.0:
                    ok = False
                    break
                durs_c.append(d)
            if not ok:
                continue

            rates = [weights[i] / max(0.3, durs_c[i]) for i in range(n)]
            med_rate = float(np.median(rates))
            rel_devs = [max(r / med_rate, med_rate / max(0.01, r)) for r in rates]
            max_dev = max(rel_devs)
            mean_dev = float(np.mean(rel_devs))
            if max_dev > 1.52:
                continue

            # Prefer genuinely long silent boundaries + tight proportional duration alignment
            avg_g = float(np.mean([g[2] for g in combo]))
            score = (max_dev - 1.0) * 3.0 + (mean_dev - 1.0) * 2.0 - min(min_g, 1.8) * 1.6 - min(avg_g, 1.8) * 0.6
            if best_combo is None or score < best_combo[0]:
                best_combo = (score, combo, segs_c, durs_c, max_dev, min_g)

        if best_combo is None:
            best_diag = {
                "reason": f"no_proportional_combo@{noise_db}dB",
                "cands": [(round(a, 2), round(b, 2), round(d, 2)) for a, b, d in top_cands],
            }
            continue

        _, chosen, segs, seg_durs, max_dev, min_chosen_gap = best_combo
        chosen_set = set(chosen)
        other_gaps = [g[2] for g in top_cands if g not in chosen_set]
        next_gap = max(other_gaps) if other_gaps else 0.0
        sep_ratio = (min_chosen_gap / next_gap) if next_gap > 0.01 else 99.0

        # Reject if an unchosen internal gap is nearly as long as (or longer than) our split boundary!
        if next_gap >= min_chosen_gap * 0.96 and not (min_chosen_gap >= 1.15 and max_dev <= 1.20):
            best_diag = {
                "reason": f"uncertain_pause_vs_internal(min={min_chosen_gap:.2f}s,other={next_gap:.2f}s,dev={max_dev:.2f})@{noise_db}dB",
                "seg_durs": [round(d, 2) for d in seg_durs],
            }
            continue

        diag = {
            "noise_db": noise_db,
            "total_dur": round(total_dur, 3),
            "min_chosen_gap_s": round(min_chosen_gap, 3),
            "next_internal_gap_s": round(next_gap, 3),
            "sep_ratio": round(sep_ratio, 2),
            "seg_durs": [round(d, 2) for d in seg_durs],
            "max_rate_dev": round(max_dev, 2),
        }
        if verbose:
            print(
                f"    [split OK] n={n} @{noise_db:.0f}dB minGap={min_chosen_gap:.2f}s "
                f"otherGap={next_gap:.2f}s maxDev={max_dev:.2f} durs={diag['seg_durs']}",
                flush=True,
            )
        return segs, diag

    if verbose:
        print(f"    [split REJECTED] {best_diag}", flush=True)
    return None, best_diag


# ---------------------------------------------------------------------------
# Smart Duration-Budgeted Batch Builder & Recursive Executor
# ---------------------------------------------------------------------------
def build_batches(
    clips: list[ClipSpec],
    max_batch_size: int = 6,
    max_batch_dur_s: float = 21.5,
) -> list[list[ClipSpec]]:
    """
    Group pending clips by (voice_id, lang), ordered by priority (1 -> 2 -> 3),
    packing each batch cleanly within Gemini 3.8 Flash-Lite TTS's ~22-25s sweet spot
    so batches split 100% cleanly on the FIRST API call with zero truncation!
    """
    groups: dict[tuple[str, str], list[ClipSpec]] = {}
    for c in clips:
        groups.setdefault((c.voice_id, c.lang), []).append(c)

    batches: list[list[ClipSpec]] = []
    for key, items in groups.items():
        items.sort(key=lambda x: (x.priority, x.town_id, x.clip_id))
        cur: list[ClipSpec] = []
        cur_dur = 0.0
        for item in items:
            d = estimate_clip_dur_s(item)
            pause_add = 1.0 if cur else 0.0
            # Keep every batch <= max_batch_dur_s (calibrated safe ceiling for zero-skip generation!)
            if cur and (len(cur) >= max_batch_size or cur_dur + pause_add + d > max_batch_dur_s):
                batches.append(cur)
                cur = [item]
                cur_dur = d
            else:
                cur.append(item)
                cur_dur += pause_add + d
        if cur:
            batches.append(cur)

    # Sort batches so Priority 1 & Priority 2 (FREE Town 1) batches ALWAYS execute first!
    batches.sort(key=lambda b: (min(c.priority for c in b), sum(c.priority for c in b) / len(b), -len(b)))
    return batches


def process_batch_recursive(
    tts: TtsApiClient,
    batch: list[ClipSpec],
    cache_meta: dict[str, Any],
    batch_label: str,
    asr_verify_all: bool = False,
) -> list[dict[str, Any]]:
    """
    Generate a batch of clips in 1 API call; if silence splitting fails sanity checks,
    automatically subdivide cleanly (e.g. 6 -> 3+3 -> individual) without wasting already-cached clips!
    """
    n = len(batch)
    voice_id = batch[0].voice_id
    lang = batch[0].lang
    base_style = VOICE_STYLES[(voice_id, lang)]

    if n > 1:
        style = base_style + BATCH_PAUSE_INSTRUCTION.format(n=n)
        # Double blank lines clearly signal distinct paragraph utterances
        script_text = "\n\n\n".join(c.clean_text for c in batch)
    else:
        style = base_style
        script_text = batch[0].clean_text

    batch_sig = hashlib.sha256(
        f"v1|{voice_id}|{lang}|{style}|{script_text}".encode("utf-8")
    ).hexdigest()[:14]
    BATCH_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    raw_wav = BATCH_CACHE_DIR / f"batch_{n}_{voice_id}_{lang}_{batch_sig}.wav"

    print(
        f"\n[BATCH {batch_label}] n={n} voice={voice_id} lang={lang} prios={sorted(set(c.priority for c in batch))} "
        f"ids={[c.clip_id for c in batch]}",
        flush=True,
    )

    model_used = "cached_batch"
    if not raw_wav.exists():
        t0 = time.monotonic()
        audio_bytes, mime, model_used = tts.synthesize(script_text, style, voice_id)
        dur_raw = decode_audio_bytes_to_wav24k(audio_bytes, mime, raw_wav)
        print(
            f"  [TTS OK] model={model_used} raw_dur={dur_raw:.2f}s elapsed={time.monotonic()-t0:.1f}s "
            f"(calls: lite={tts.calls_primary}, fb={tts.calls_fallback})",
            flush=True,
        )
    else:
        print(f"  [BATCH WAV CACHE HIT] {raw_wav.name} ({ffprobe_duration(raw_wav):.2f}s)", flush=True)

    segs, diag = try_split_batch_wav(raw_wav, batch, verbose=True)
    if segs is None:
        if n == 1:
            raise RuntimeError(f"Single clip {batch[0].clip_id} produced unusable audio: {diag}")
        mid = n // 2
        print(f"  [FALLBACK SUBDIVIDE] Splitting {batch_label} ({n}) -> {mid} + {n - mid}", flush=True)
        left_res = process_batch_recursive(tts, batch[:mid], cache_meta, f"{batch_label}a", asr_verify_all=asr_verify_all)
        right_res = process_batch_recursive(tts, batch[mid:], cache_meta, f"{batch_label}b", asr_verify_all=asr_verify_all)
        return left_res + right_res

    results: list[dict[str, Any]] = []
    asr_failures: list[int] = []

    for idx, (clip, seg) in enumerate(zip(batch, segs)):
        dst_mp3 = OUT_DIR / clip.rel_path
        dur_s, size_b = encode_clip_mp3(seg, dst_mp3, clip.lang)
        sig = clip_signature(clip)
        asr_text = ""
        asr_sim = None
        if asr_verify_all:
            asr_text = tts.asr_verify_clip(dst_mp3, clip.lang)
            if asr_text:
                ref_n = re.sub(r"[\s။၊。、！？!?,.\-\"'()]", "", unicodedata.normalize("NFC", clip.clean_text).lower())
                hyp_n = re.sub(r"[\s။၊。、！？!?,.\-\"'()]", "", unicodedata.normalize("NFC", asr_text).lower())
                asr_sim = round(difflib.SequenceMatcher(None, ref_n, hyp_n, autojunk=False).ratio(), 3) if (ref_n and hyp_n) else 1.0
                print(
                    f"    [ASR {clip.clip_id:28s}] dur={dur_s:4.2f}s {size_b:6d}B sim={asr_sim:.3f} | hyp={asr_text[:70]}",
                    flush=True,
                )
                if asr_sim < 0.42:
                    asr_failures.append(idx)
            else:
                print(
                    f"    [ASR {clip.clip_id:28s}] dur={dur_s:4.2f}s {size_b:6d}B (ASR unavailable, keeping split)",
                    flush=True,
                )
        else:
            print(
                f"    [CLIP {clip.clip_id:28s}] -> {clip.rel_path:40s} dur={dur_s:4.2f}s {size_b:6d}B",
                flush=True,
            )

        rec = {
            "clip_id": clip.clip_id,
            "path": clip.rel_path,
            "townId": clip.town_id,
            "duration": dur_s,
            "bytes": size_b,
            "voice_id": clip.voice_id,
            "lang": clip.lang,
            "sig": sig,
            "model": model_used,
            "asr_sim": asr_sim,
            "asr_text": asr_text,
        }
        cache_meta[clip.clip_id] = rec
        results.append(rec)

    save_clip_cache_meta(cache_meta)

    if asr_verify_all and asr_failures and n > 1:
        print(f"  [ASR MISMATCH] Re-generating {len(asr_failures)} flagged clip(s) individually...", flush=True)
        for fi in asr_failures:
            c = batch[fi]
            fixed = process_batch_recursive(tts, [c], cache_meta, f"{batch_label}_fix{fi}", asr_verify_all=True)
            results[fi] = fixed[0]

    return results


# ---------------------------------------------------------------------------
# Manifest Writer & Cost/Size Reporter
# ---------------------------------------------------------------------------
def write_manifest_and_report(
    all_clips: list[ClipSpec],
    cache_meta: dict[str, Any],
    tts: TtsApiClient | None,
    quiet: bool = False,
) -> dict[str, Any]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest_clips: dict[str, Any] = {}
    folder_bytes: dict[str, int] = {}
    folder_counts: dict[str, int] = {}
    total_bytes = 0
    total_dur = 0.0

    for c in sorted(all_clips, key=lambda x: x.clip_id):
        mp3_path = OUT_DIR / c.rel_path
        if not mp3_path.exists():
            continue
        meta = cache_meta.get(c.clip_id, {})
        dur = float(meta.get("duration") or round(ffprobe_duration(mp3_path), 3))
        sz = mp3_path.stat().st_size
        manifest_clips[c.clip_id] = {
            "path": c.rel_path.replace("\\", "/"),
            "duration": round(dur, 3),
            "townId": c.town_id,
        }
        bucket = c.rel_path.split("/")[0]
        folder_bytes[bucket] = folder_bytes.get(bucket, 0) + sz
        folder_counts[bucket] = folder_counts.get(bucket, 0) + 1
        total_bytes += sz
        total_dur += dur

    manifest = {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "totalClips": len(manifest_clips),
        "clips": manifest_clips,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    calls_primary = tts.calls_primary if tts else 0
    calls_fallback = tts.calls_fallback if tts else 0
    calls_asr = tts.calls_asr if tts else 0
    est_usd = round(
        calls_primary * EST_USD_PER_BATCH_CALL_LITE
        + calls_fallback * EST_USD_PER_BATCH_CALL_FALLBACK
        + calls_asr * 0.0005,
        3,
    )

    # Accumulate historical run stats so reruns also know cumulative API calls
    prev_stats: dict[str, Any] = {}
    if STATS_PATH.exists():
        try:
            prev_stats = json.loads(STATS_PATH.read_text(encoding="utf-8"))
        except Exception:
            prev_stats = {}

    cum_primary = int(prev_stats.get("cumulative_calls_primary", 0)) + calls_primary
    cum_fallback = int(prev_stats.get("cumulative_calls_fallback", 0)) + calls_fallback
    cum_asr = int(prev_stats.get("cumulative_calls_asr", 0)) + calls_asr
    cum_usd = round(
        cum_primary * EST_USD_PER_BATCH_CALL_LITE
        + cum_fallback * EST_USD_PER_BATCH_CALL_FALLBACK
        + cum_asr * 0.0005,
        3,
    )

    report = {
        "total_expected": len(all_clips),
        "total_ready": len(manifest_clips),
        "total_bytes": total_bytes,
        "total_mb": round(total_bytes / (1024 * 1024), 3),
        "total_duration_s": round(total_dur, 1),
        "avg_kb_per_clip": round((total_bytes / max(1, len(manifest_clips))) / 1024.0, 1),
        "per_folder": {
            k: {
                "clips": folder_counts[k],
                "bytes": folder_bytes[k],
                "mb": round(folder_bytes[k] / (1024 * 1024), 3),
            }
            for k in sorted(folder_bytes)
        },
        "this_run_calls_primary": calls_primary,
        "this_run_calls_fallback": calls_fallback,
        "this_run_calls_asr": calls_asr,
        "this_run_est_usd": est_usd,
        "cumulative_calls_primary": cum_primary,
        "cumulative_calls_fallback": cum_fallback,
        "cumulative_calls_asr": cum_asr,
        "cumulative_est_usd": cum_usd,
    }
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    STATS_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if not quiet:
        print("\n" + "=" * 72, flush=True)
        print(f"OPEN-WORLD VOICE SUMMARY: {report['total_ready']}/{report['total_expected']} clips ready", flush=True)
        print(f"Total audio size: {report['total_mb']:.3f} MB ({report['avg_kb_per_clip']} KB/clip avg, {report['total_duration_s']}s speech)", flush=True)
        for k, info in report["per_folder"].items():
            print(f"  - {k:8s}: {info['clips']:3d} clips | {info['mb']:.3f} MB ({info['bytes']:,} B)", flush=True)
        print(
            f"API Calls (this run): primary={calls_primary}, fallback={calls_fallback}, asr={calls_asr} (~${est_usd:.3f})",
            flush=True,
        )
        print(
            f"API Calls (cumulative): primary={cum_primary}, fallback={cum_fallback}, asr={cum_asr} (~${cum_usd:.3f})",
            flush=True,
        )
        print(f"Manifest written: {MANIFEST_PATH}", flush=True)
        print("=" * 72, flush=True)
    return report


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="Smart Batched Tier-3 Open-World Voice Producer")
    parser.add_argument("--dry-run", action="store_true", help="Inspect all 148 sanitized texts and batch plan (0 API calls)")
    parser.add_argument("--test-batch", action="store_true", help="Calibrate on ONLY the first 6-clip Town Arrival batch + ASR verify")
    parser.add_argument("--max-priority", type=int, default=3, choices=[1, 2, 3], help="Generate up to priority level (1, 2, or 3)")
    parser.add_argument("--batch-size", type=int, default=6, help="Max clips per batched TTS API call (default: 6)")
    parser.add_argument("--max-batch-dur", type=float, default=32.0, help="Max estimated speech seconds per batch (default: 32.0)")
    parser.add_argument("--spot-check", type=int, default=12, help="Run ASR verification on N diverse generated clips after build")
    parser.add_argument("--prefer-fallback", action="store_true", help="Start directly on gemini-2.5-flash-preview-tts when primary daily quota is already exhausted")
    parser.add_argument("--force", action="store_true", help="Ignore clip cache and regenerate")
    args = parser.parse_args()

    all_clips = build_clip_specs()
    cache_meta = {} if args.force else load_clip_cache_meta()

    # Determine which clips still need generation
    pending: list[ClipSpec] = []
    cached_ok = 0
    for c in all_clips:
        if c.priority > args.max_priority:
            continue
        mp3_path = OUT_DIR / c.rel_path
        meta = cache_meta.get(c.clip_id, {})
        if (
            not args.force
            and mp3_path.exists()
            and mp3_path.stat().st_size > 2000
            and c.clip_id in cache_meta
        ):
            cached_ok += 1
        else:
            pending.append(c)

    if args.test_batch:
        # Calibration test: ONLY the 6 Town Arrival Greetings (1 batched API call + ASR!)
        test_clips = [c for c in all_clips if c.kind == "town"]
        print(f"=== CALIBRATION TEST BATCH ({len(test_clips)} clips, 1 API call + ASR check) ===", flush=True)
        for c in test_clips:
            print(f"  {c.clip_id:18s} | {c.voice_id:16s} | {c.clean_text}", flush=True)
        api_key = load_api_key()
        tts = TtsApiClient(api_key)
        process_batch_recursive(tts, test_clips, cache_meta, "CALIBRATION_TOWNS", asr_verify_all=True)
        write_manifest_and_report(all_clips, cache_meta, tts)
        return

    batches = build_batches(pending, max_batch_size=args.batch_size, max_batch_dur_s=args.max_batch_dur)
    print(
        f"Catalog: {len(all_clips)} total clips | cached_ok={cached_ok} | pending={len(pending)} -> {len(batches)} batched API calls",
        flush=True,
    )

    if args.dry_run:
        for i, b in enumerate(batches, 1):
            est_d = round(sum(estimate_clip_dur_s(c) for c in b) + max(0, len(b) - 1) * 1.0, 1)
            print(
                f"  Batch {i:02d}: n={len(b)} est={est_d:4.1f}s | voice={b[0].voice_id:16s} | lang={b[0].lang} | "
                f"prios={sorted(set(c.priority for c in b))} | ids={[c.clip_id for c in b]}",
                flush=True,
            )
        # Also print any suspiciously short/long clean_text lines
        shortest = min(all_clips, key=lambda c: len(c.clean_text))
        longest = max(all_clips, key=lambda c: len(c.clean_text))
        print(f"\nShortest clean_text ({shortest.clip_id}, {len(shortest.clean_text)} chars): {shortest.clean_text}", flush=True)
        print(f"Longest  clean_text ({longest.clip_id}, {len(longest.clean_text)} chars): {longest.clean_text}", flush=True)
        return

    api_key = load_api_key()
    tts = TtsApiClient(api_key, prefer_fallback=args.prefer_fallback)

    for bi, b in enumerate(batches, 1):
        process_batch_recursive(tts, b, cache_meta, f"{bi:02d}/{len(batches):02d}", asr_verify_all=False)
        # Keep manifest updated incrementally after every batch (without spamming stats)
        write_manifest_and_report(all_clips, cache_meta, tts=None, quiet=True)

    # Diverse post-build ASR spot-check across towns, languages, and clip types
    if args.spot_check > 0 and args.max_priority >= 1:
        ready = [c for c in all_clips if (OUT_DIR / c.rel_path).exists()]
        if ready:
            step = max(1, len(ready) // args.spot_check)
            sample = ready[::step][: args.spot_check]
            print(f"\n=== POST-BUILD ASR SPOT-CHECK ({len(sample)} clips) ===", flush=True)
            flagged: list[ClipSpec] = []
            for c in sample:
                mp3 = OUT_DIR / c.rel_path
                hyp = tts.asr_verify_clip(mp3, c.lang)
                ref_n = re.sub(r"[\s။၊。、！？!?,.\-\"'()]", "", unicodedata.normalize("NFC", c.clean_text).lower())
                hyp_n = re.sub(r"[\s။၊。、！？!?,.\-\"'()]", "", unicodedata.normalize("NFC", hyp).lower())
                sim = round(difflib.SequenceMatcher(None, ref_n, hyp_n, autojunk=False).ratio(), 3) if (ref_n and hyp_n) else 0.0
                print(
                    f"  [SPOT {c.clip_id:28s}] ({c.lang}/{c.voice_id:16s}) sim={sim:.3f} | ref={c.clean_text[:45]} | hyp={hyp[:45]}",
                    flush=True,
                )
                if sim < 0.45:
                    flagged.append(c)
            if flagged:
                print(f"  [SPOT RE-GEN] Re-generating {len(flagged)} low-similarity clips individually...", flush=True)
                for fc in flagged:
                    process_batch_recursive(tts, [fc], cache_meta, f"SPOTFIX_{fc.clip_id}", asr_verify_all=True)

    write_manifest_and_report(all_clips, cache_meta, tts)


if __name__ == "__main__":
    main()
