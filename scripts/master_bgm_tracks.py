import json
import os
import subprocess
from pathlib import Path

SRC_DIR = Path(r"C:\Users\MyPC\.gemini\antigravity\brain\8d3f5202-b9c6-4de9-96b8-4a044c18c613\.user_uploaded")
OUT_DIR = Path(r"G:\kaigopass-ai\public\audio\bgm")
OUT_DIR.mkdir(parents=True, exist_ok=True)

MAPPING = [
    ("morning", "uploaded_media_1_1796798723733.mp3", "bgm_morning.mp3", "Tea at Dawn"),
    ("afternoon", "uploaded_media_2_1796798723733.mp3", "bgm_afternoon.mp3", "Sunlight on Cobblestones"),
    ("evening", "uploaded_media_3_1796798723733.mp3", "bgm_evening.mp3", "Persimmon Sky over Kyoto"),
    ("night", "uploaded_media_0_1796798723733.mp3", "bgm_night.mp3", "Lanterns at the Shrine"),
]

def probe_duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path)
    ], text=True).strip()
    return float(out)

for period, src_name, out_name, title in MAPPING:
    src = SRC_DIR / src_name
    out = OUT_DIR / out_name
    assert src.exists(), f"Missing {src}"
    # Pass 1: Trim leading/trailing silence (< -46 dB) into temp wav, measure exact trimmed duration,
    # apply gentle 0.35s fade-in + 1.8s smooth fade-out for effortless looping, normalize to -18 LUFS stereo 128k MP3
    tmp_trim = OUT_DIR / f"_tmp_{period}.wav"
    subprocess.check_call([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(src),
        "-af",
        "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-46dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.05:start_threshold=-46dB,areverse",
        str(tmp_trim)
    ])
    dur = probe_duration(tmp_trim)
    fade_out_start = max(1.0, dur - 1.6)
    subprocess.check_call([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(tmp_trim),
        "-af",
        f"loudnorm=I=-18:TP=-1.5:LRA=9,"
        f"afade=t=in:st=0:d=0.35,"
        f"afade=t=out:st={fade_out_start:.3f}:d=1.6",
        "-ar", "44100", "-ac", "2", "-b:a", "128k",
        "-metadata", f"title={title}",
        "-metadata", "artist=KaigoPass AI Kyoto Soundtrack",
        str(out)
    ])
    tmp_trim.unlink(missing_ok=True)
    size_kb = out.stat().st_size / 1024
    final_dur = probe_duration(out)
    print(f"OK {period:9s} -> {out_name:18s} | {final_dur:6.2f}s | {size_kb:7.1f} KB | {title}")

tracks_json = {
    "morning": "bgm_morning.mp3",
    "afternoon": "bgm_afternoon.mp3",
    "evening": "bgm_evening.mp3",
    "night": "bgm_night.mp3",
}
(OUT_DIR / "tracks.json").write_text(json.dumps(tracks_json, indent=2) + "\n", encoding="utf-8")
print("Wrote tracks.json:", tracks_json)
