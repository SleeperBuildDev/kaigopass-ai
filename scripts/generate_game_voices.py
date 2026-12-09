#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
Generate all 21 studio-voiced MP3 clips for KaigoPass AI 3D Kyoto Study Town
using Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`, ZERO edge-tts!).

Outputs lightweight 64kbps mono 24kHz MP3 files into:
  G:\kaigopass-ai\public\audio\voices\<clip_id>.mp3
"""
from __future__ import annotations

import base64
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import wave
from pathlib import Path
from typing import Any

from google import genai

ROOT = Path(r"G:\kaigopass-ai")
OUT_DIR = ROOT / "public" / "audio" / "voices"
ENV_FILE = Path(r"C:\Users\MyPC\tools\media_keys.env")
FFMPEG_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffmpeg.exe")
FFPROBE_EXE = Path(r"C:\Users\MyPC\tools\ffmpeg\bin\ffprobe.exe")

VOICE_MODEL = "gemini-3.8-flash-tts"
VOICE_CUTE_1 = "voice_76eu7qiv219r"

STYLE_MY_GUIDE = (
    "Native Burmese speaker. Warm, adorable, bright young Burmese girl speaking like a cheerful "
    "3D game guide welcoming a friend into a Japanese study village — crisp instant start with zero "
    "hesitation, smiling friendly intonation, clear natural Burmese pronunciation, zero robotic cadence."
)

STYLE_MY_CHEER = (
    "Native Burmese speaker. Joyful, light, encouraging young Burmese girl celebrating a quiz win "
    "or gently cheering up a friend — lively warm sparkle, clear natural Burmese speech, zero robotic cadence."
)

STYLE_MY_GUY = (
    "Native Burmese speaker. Warm, friendly, encouraging young Burmese man in his mid-20s speaking "
    "like a supportive older brother working in Japan — natural smiling conversational tone, crisp start."
)

STYLE_JA_SENSEI = (
    "Native Japanese female teacher speaking standard Tokyo Japanese. Warm, clear, encouraging sensei "
    "greeting a caregiving student — crisp gentle articulation, zero hesitation."
)

STYLE_JA_CHEF = (
    "Native Japanese male ramen chef speaking lively, warm, cheerful Tokyo Japanese — hearty welcoming "
    "kitchen energy, crisp immediate start."
)

STYLE_JA_STATION = (
    "Native Japanese male train station master speaking crisp, polite, reassuring Tokyo Japanese — "
    "clear professional hospitality cadence."
)

STYLE_JA_OBAA = (
    "Native Japanese elderly grandmother speaking soft, gentle, loving Tokyo Japanese — slow warm "
    "grandfatherly/grandmotherly smile in her voice."
)

# 21 Game Voice Clips: (id, voice_id, style, is_burmese, text)
CLIPS: list[tuple[str, str, str, bool, str]] = [
    # 1-4: Time-of-Day Joining Greetings (played when entering 3D Kyoto Town!)
    (
        "greet_morning",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "မင်္ဂလာနံနက်ခင်းပါရှင်! KaigoPass AI ဂျပန်လေ့ကျင့်ရေးမြို့လေးကနေ ကြိုဆိုပါတယ်နော်။",
    ),
    (
        "greet_afternoon",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "မင်္ဂလာပါရှင်! KaigoPass AI ဂျပန်မြို့လေးကနေ ကြိုဆိုပါတယ်။ အဆောက်အဦတစ်ခုထဲဝင်ပြီး စတင်လေ့ကျင့်လိုက်ရအောင်နော်!",
    ),
    (
        "greet_evening",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "မင်္ဂလာညနေခင်းပါရှင်! KaigoPass AI ဂျပန်မြို့လေးကနေ ကြိုဆိုပါတယ်။ ညနေခင်းလေးမှာ မေးခွန်းလေးတွေ အတူတူလေ့ကျင့်ကြရအောင်!",
    ),
    (
        "greet_night",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "မင်္ဂလာညချမ်းပါရှင်! ညဘက်မှာတောင် ကြိုးစားနေတာ အရမ်းတော်တာပဲ။ KaigoPass AI မြို့လေးကနေ ကြိုဆိုပါတယ်နော်!",
    ),
    # 5-9: Entering Each of the 5 Buildings
    (
        "enter_exam",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "စာမေးပွဲခန်းမမှ ကြိုဆိုပါတယ်ရှင်! အသုတ်တစ်ခုရွေးပြီး စတင်ဖြေဆိုလိုက်ရအောင်နော်!",
    ),
    (
        "enter_keigo",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "စကားပြောဒိုဂျိုမှ ကြိုဆိုပါတယ်ရှင်! ဂျပန် Keigo စကားပြောတွေကို အသံထွက်လေ့ကျင့်ကြရအောင်!",
    ),
    (
        "enter_vocab",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "ဝေါဟာရစာကြည့်တိုက်မှ ကြိုဆိုပါတယ်ရှင်! ကဒ်လေးတွေလှန်ပြီး ဝေါဟာရတွေ မှတ်သွားမယ်နော်!",
    ),
    (
        "enter_resume",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "အလုပ်လျှောက်လွှာရုံးမှ ကြိုဆိုပါတယ်ရှင်! ဂျပန်စံ ကိုယ်ရေးရာဇဝင် ဖန်တီးလိုက်ရအောင်!",
    ),
    (
        "enter_pro",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "Pro ဝင်ပေါက်မှ ကြိုဆိုပါတယ်ရှင်! အသုတ် ဆယ်သုတ်လုံးနဲ့ သင်ခန်းစာအားလုံးကို ဖွင့်လှစ်လိုက်ရအောင်!",
    ),
    # 10-14: Quiz Feedback & Celebration Voices
    (
        "fb_correct_1",
        VOICE_CUTE_1,
        STYLE_MY_CHEER,
        True,
        "ဟေး! မှန်ကန်ပါတယ်နော်၊ အရမ်းတော်တာပဲ!",
    ),
    (
        "fb_correct_2",
        VOICE_CUTE_1,
        STYLE_MY_CHEER,
        True,
        "အရမ်းမိုက်တယ်! ဆက်တိုက်မှန်နေပြီနော်!",
    ),
    (
        "fb_wrong",
        VOICE_CUTE_1,
        STYLE_MY_CHEER,
        True,
        "မစိုးရိမ်ပါနဲ့နော်၊ ရှင်းလင်းချက်လေးဖတ်ပြီး နောက်တစ်ခါ သေချာမှန်မှာပါ!",
    ),
    (
        "fb_batch_done",
        VOICE_CUTE_1,
        STYLE_MY_CHEER,
        True,
        "ဂုဏ်ယူပါတယ်ရှင်! ဒီအသုတ်တစ်ခုလုံးကို အောင်မြင်စွာ ပြီးဆုံးသွားပါပြီနော်!",
    ),
    (
        "fb_level_up",
        VOICE_CUTE_1,
        STYLE_MY_CHEER,
        True,
        "ဝိုး! Level တက်သွားပြီနော်! ဂျပန်အိပ်မက်ဆီ တစ်လှမ်းပိုနီးလာပြီ!",
    ),
    # 15-21: All 7 Talkable 3D Town NPCs (distinct cast voices!)
    (
        "npc_sensei_sato",
        "Kore",
        STYLE_JA_SENSEI,
        False,
        "介護試験へようこそ！一緒に合格を目指して頑張りましょうね。",
    ),
    (
        "npc_ko_aung",
        "Puck",
        STYLE_MY_GUY,
        True,
        "မင်္ဂလာပါ ညီလေးညီမလေးရေ! ကိုအောင်လည်း ဒီကနေပဲ စလေ့ကျင့်ပြီး အခု ဂျပန်မှာ ခိုင်းဂိုးအလုပ် ဝင်နေပြီဗျ!",
    ),
    (
        "npc_chef_takahashi",
        "Charon",
        STYLE_JA_CHEF,
        False,
        "いらっしゃいませ！美味しいラーメンとHACCPのコツ、しっかり教えるよ！",
    ),
    (
        "npc_ma_hnin",
        VOICE_CUTE_1,
        STYLE_MY_GUIDE,
        True,
        "ဟိုင်း! မနှင်းကတော့ ဝေါဟာရကဒ်လေးတွေကို တစ်နေ့ ဆယ်လုံးစီပဲ မှတ်သွားတာနော်!",
    ),
    (
        "npc_station_tanaka",
        "Orus",
        STYLE_JA_STATION,
        False,
        "東京ゲートへようこそ！日本へ出発する準備は万端ですか？",
    ),
    (
        "npc_obaa_yuki",
        "Leda",
        STYLE_JA_OBAA,
        False,
        "あら、こんにちは。今日も元気に日本語を勉強しているのね。",
    ),
    (
        "npc_mochi_shiba",
        VOICE_CUTE_1,
        STYLE_MY_CHEER,
        True,
        "ဝုတ်ဝုတ်! Mochi က ကံကောင်းခြင်းတွေ ပေးလိုက်ပြီနော်! စာမေးပွဲ သေချာအောင်မှာပါ!",
    ),
]


def load_api_key() -> str:
    for k in ("GEMINI_API_KEY", "GOOGLE_API_KEY"):
        v = os.environ.get(k, "").strip()
        if v:
            return v
    if ENV_FILE.exists():
        for raw in ENV_FILE.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'").strip()
            if k in ("GEMINI_API_KEY", "GOOGLE_API_KEY") and v:
                return v
    raise RuntimeError(f"Missing GEMINI_API_KEY in {ENV_FILE}")


def sanitize_my(text: str) -> str:
    t = text.replace("မယ့်", "မဲ့").replace("တယ့်", "တဲ့").replace("နယ့်", "နဲ့")
    return re.sub(r"\s+", " ", t).strip()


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


def render_one(api_key: str, spec: tuple[str, str, str, bool, str]) -> dict[str, Any]:
    clip_id, voice_id, style, is_my, text = spec
    clean = sanitize_my(text) if is_my else text.strip()
    sig = hashlib.sha256(f"{VOICE_MODEL}|{voice_id}|{style}|{clean}".encode("utf-8")).hexdigest()[:12]
    mp3_path = OUT_DIR / f"{clip_id}.mp3"
    sig_path = OUT_DIR / f".{clip_id}.sig"

    if mp3_path.exists() and sig_path.exists() and sig_path.read_text(encoding="utf-8").strip() == sig:
        return {"id": clip_id, "bytes": mp3_path.stat().st_size, "cached": True}

    client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
    last_err = None
    for attempt in range(1, 4):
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
                                "text": clean,
                                "annotations": [{"type": "speech_metadata", "style": style}],
                            }
                        ],
                    }
                ],
                response_format={"type": "audio"},
                generation_config={"speech_config": [{"voice": voice_id}]},
                timeout=90.0,
            )
            audio_bytes, mime = extract_audio_bytes(interaction)
            with tempfile.TemporaryDirectory() as td:
                raw_wav = Path(td) / "raw.wav"
                if audio_bytes[:4] == b"RIFF":
                    raw_wav.write_bytes(audio_bytes)
                elif "l16" in mime.lower() or "pcm" in mime.lower():
                    with wave.open(str(raw_wav), "wb") as wf:
                        wf.setnchannels(1)
                        wf.setsampwidth(2)
                        wf.setframerate(24000)
                        wf.writeframes(audio_bytes)
                else:
                    raw_wav.write_bytes(audio_bytes)

                # Trim leading/trailing silence cleanly + gentle warm clarity EQ + -16 LUFS game voice norm -> 64k MP3
                tmp_mp3 = Path(td) / f"{clip_id}.mp3"
                af = (
                    "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-38dB,"
                    "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-42dB,areverse,"
                    "highpass=f=90,equalizer=f=240:t=q:w=1.2:g=0.8,equalizer=f=6800:t=q:w=1.5:g=-1.8,"
                    "loudnorm=I=-16:TP=-1.5:LRA=11"
                )
                subprocess.run(
                    [
                        str(FFMPEG_EXE), "-y", "-v", "error",
                        "-i", str(raw_wav),
                        "-af", af,
                        "-c:a", "libmp3lame", "-b:a", "64k", "-ar", "24000", "-ac", "1",
                        str(tmp_mp3),
                    ],
                    check=True,
                )
                dur = float(
                    subprocess.check_output(
                        [str(FFPROBE_EXE), "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(tmp_mp3)],
                        text=True,
                    ).strip()
                )
                shutil.copy2(tmp_mp3, mp3_path)
                sig_path.write_text(sig, encoding="utf-8")
            elapsed = round(time.monotonic() - t0, 1)
            print(f"  OK {clip_id:20s} | voice={voice_id:16s} | dur={dur:4.2f}s | {mp3_path.stat().st_size:6d} B | {elapsed}s", flush=True)
            return {"id": clip_id, "bytes": mp3_path.stat().st_size, "dur": round(dur, 2), "cached": False}
        except Exception as exc:
            last_err = exc
            print(f"  RETRY {clip_id} attempt {attempt}: {exc}", flush=True)
            time.sleep(1.5 * attempt)
    raise RuntimeError(f"Failed {clip_id}: {last_err}")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    api_key = load_api_key()
    print(f"Generating {len(CLIPS)} studio game voice clips into {OUT_DIR}...", flush=True)
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futs = [pool.submit(render_one, api_key, spec) for spec in CLIPS]
        for fut in concurrent.futures.as_completed(futs):
            results.append(fut.result())

    # Remove helper .sig files from public folder so dist stays spotless
    for sigf in OUT_DIR.glob(".*.sig"):
        sigf.unlink(missing_ok=True)

    total_bytes = sum(r["bytes"] for r in results)
    print(f"\nALL {len(results)}/{len(CLIPS)} VOICE CLIPS READY! Total size: {total_bytes:,} bytes ({total_bytes/1024:.1f} KB)", flush=True)
    manifest = {r["id"]: r["bytes"] for r in sorted(results, key=lambda x: x["id"])}
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
