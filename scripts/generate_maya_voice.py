#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
Generate the studio-voiced Burmese greeting clip for Maya (မာရာ),
Co-Founder of KaigoPass AI, using Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`,
locked CUTE_1 `voice_76eu7qiv219r` — ZERO edge-tts!).

Outputs lightweight 64kbps mono 24kHz MP3 into:
  G:\kaigopass-ai\public\audio\voices\npc_maya_cofounder.mp3
and updates:
  G:\kaigopass-ai\public\audio\voices\manifest.json
"""
from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import unicodedata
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

CLIP_ID = "npc_maya_cofounder"
VOICE_STYLE = (
    "Native Burmese speaker. Warm, cheerful, charismatic young Burmese female author and co-founder "
    "welcoming a student into a cozy Kyoto 3D study town — crisp instant start with zero hesitation, "
    "smiling friendly intonation, clear natural Burmese pronunciation (pronouncing မာရာ cleanly as "
    "'Ma-ra' / 'Maya'), smooth natural reading of KaigoPass AI and writermaya.com, zero robotic cadence."
)
VOICE_TEXT = (
    "မင်္ဂလာပါရှင်၊ မာရာပါ။ KaigoPass AI ရဲ့ ပူးတွဲတည်ထောင်သူပါရှင်။ "
    "မာရာရဲ့ writermaya.com ဝက်ဘ်ဆိုက်ကိုလည်း လာလည်ချင်သလားရှင်။"
)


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
    t = unicodedata.normalize("NFC", text)
    t = t.replace("မယ့်", "မဲ့").replace("တယ့်", "တဲ့").replace("နယ့်", "နဲ့")
    if "\u1019\u102c\u101a\u102c" in t:
        raise ValueError("Forbidden spelling detected! Maya's Burmese name must be မာရာ.")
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


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    api_key = load_api_key()
    clean = sanitize_my(VOICE_TEXT)
    mp3_path = OUT_DIR / f"{CLIP_ID}.mp3"

    client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
    last_err: Exception | None = None

    print(f"Generating {CLIP_ID}.mp3 via {VOICE_MODEL} ({VOICE_CUTE_1})...", flush=True)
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
                                "annotations": [{"type": "speech_metadata", "style": VOICE_STYLE}],
                            }
                        ],
                    }
                ],
                response_format={"type": "audio"},
                generation_config={"speech_config": [{"voice": VOICE_CUTE_1}]},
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

                tmp_mp3 = Path(td) / f"{CLIP_ID}.mp3"
                af = (
                    "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-38dB,"
                    "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-42dB,areverse,"
                    "highpass=f=90,equalizer=f=240:t=q:w=1.2:g=0.8,equalizer=f=6800:t=q:w=1.5:g=-1.8,"
                    "loudnorm=I=-16:TP=-1.5:LRA=11"
                )
                subprocess.run(
                    [
                        str(FFMPEG_EXE),
                        "-y",
                        "-v",
                        "error",
                        "-i",
                        str(raw_wav),
                        "-af",
                        af,
                        "-c:a",
                        "libmp3lame",
                        "-b:a",
                        "64k",
                        "-ar",
                        "24000",
                        "-ac",
                        "1",
                        str(tmp_mp3),
                    ],
                    check=True,
                )
                dur = float(
                    subprocess.check_output(
                        [
                            str(FFPROBE_EXE),
                            "-v",
                            "error",
                            "-show_entries",
                            "format=duration",
                            "-of",
                            "default=noprint_wrappers=1:nokey=1",
                            str(tmp_mp3),
                        ],
                        text=True,
                    ).strip()
                )
                shutil.copy2(tmp_mp3, mp3_path)

            size_bytes = mp3_path.stat().st_size
            elapsed = round(time.monotonic() - t0, 1)
            print(
                f"OK {CLIP_ID} | voice={VOICE_CUTE_1} | dur={dur:.2f}s | {size_bytes} B | {elapsed}s",
                flush=True,
            )

            # Update manifest.json cleanly while preserving all existing voice entries
            manifest_path = OUT_DIR / "manifest.json"
            manifest: dict[str, int] = {}
            if manifest_path.exists():
                manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest[CLIP_ID] = size_bytes
            sorted_manifest = {k: manifest[k] for k in sorted(manifest.keys())}
            manifest_path.write_text(json.dumps(sorted_manifest, indent=2) + "\n", encoding="utf-8")
            print(f"Updated {manifest_path} ({len(sorted_manifest)} clips)", flush=True)
            return
        except Exception as exc:
            last_err = exc
            print(f"RETRY {CLIP_ID} attempt {attempt}: {exc}", flush=True)
            time.sleep(1.5 * attempt)

    raise RuntimeError(f"Failed to generate {CLIP_ID}: {last_err}")


if __name__ == "__main__":
    main()
