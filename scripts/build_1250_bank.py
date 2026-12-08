# -*- coding: utf-8 -*-
"""
Compile all 5 sector question-bank modules into G:\kaigopass-ai\public\data\question-bank-full.json
structured into 9 progressive batches (batch 2..10) complementing Batch 1 (120 core TS questions)
for 10 full batches = 1,250+ unique, NFC-normalized, zero-emoji Japan SSW questions!
"""
import hashlib
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bank_modules import (
    kaigo_skills_p1,
    kaigo_skills_p2,
    kaigo_japanese_data,
    food_service_data,
    food_mfg_data,
    jft_hospitality_data,
)

ROOT = r"G:\kaigopass-ai"
OUT_JSON = os.path.join(ROOT, "public", "data", "question-bank-full.json")

# Broad Unicode emoji matcher (strict zero-emoji policy)
EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\U00002600-\U000027BF"
    "\U0001F1E6-\U0001F1FF"
    "\u200d\ufe0f"
    "]+",
    flags=re.UNICODE,
)


def clean_text(s: str) -> str:
    if not isinstance(s, str):
        return ""
    s = unicodedata.normalize("NFC", s)
    # Myanmar NFC order: \u103A (asat) + \u1037 (dot below) -> \u1037\u103A
    s = s.replace("\u103A\u1037", "\u1037\u103A")
    s = EMOJI_RE.sub("", s)
    return s.strip()


def load_core_questions_ja() -> set:
    existing = set()
    for fname in ("questionsKaigo.ts", "questionsSectors.ts"):
        path = os.path.join(ROOT, "src", "data", fname)
        with open(path, "r", encoding="utf-8") as f:
            txt = f.read()
        for m in re.finditer(r"question_ja:\s*'([^']+)'", txt):
            existing.add(clean_text(m.group(1)))
    return existing


def format_sector(raw_items: list, prefix: str, sector_name: str, seen_ja: set) -> list:
    cleaned = []
    for raw in raw_items:
        q_ja = clean_text(raw.get("question_ja", ""))
        if not q_ja or q_ja in seen_ja:
            continue
        corr = raw.get("correct")
        dists = raw.get("distractors", [])
        if not corr or len(dists) < 3:
            continue
        # Ensure 4 distinct JA option texts
        opts_raw = [
            (clean_text(corr[0]), clean_text(corr[1]), True),
            (clean_text(dists[0][0]), clean_text(dists[0][1]), False),
            (clean_text(dists[1][0]), clean_text(dists[1][1]), False),
            (clean_text(dists[2][0]), clean_text(dists[2][1]), False),
        ]
        if any(not o[0] or not o[1] for o in opts_raw):
            continue
        if len({o[0] for o in opts_raw}) < 4:
            continue

        seen_ja.add(q_ja)
        idx = len(cleaned)
        # Deterministic permutation ensuring balanced correctIndex across 0, 1, 2, 3
        h = int(hashlib.md5(q_ja.encode("utf-8")).hexdigest()[:8], 16)
        target_pos = (idx + h) % 4
        # Deterministic order of the 3 distractors
        d_list = opts_raw[1:]
        d_shift = (h >> 4) % 3
        d_list = d_list[d_shift:] + d_list[:d_shift]
        if (h >> 7) & 1:
            d_list = [d_list[0], d_list[2], d_list[1]]
        final_opts = list(d_list)
        final_opts.insert(target_pos, opts_raw[0])
        correct_index = target_pos

        # Assign evenly across Batches 2..10 (9 batches after Batch 1 core!)
        batch_num = 2 + (idx % 9)
        terms = []
        for kt in raw.get("key_terms", []):
            k = clean_text(kt.get("kanji", ""))
            r = clean_text(kt.get("reading", ""))
            m = clean_text(kt.get("my", ""))
            if k and m:
                terms.append({"kanji": k, "reading": r, "my": m})

        cleaned.append(
            {
                "id": f"EXP-{prefix}-{idx + 1:03d}",
                "sector": sector_name,
                "category": clean_text(raw.get("category", "General")),
                "batch": batch_num,
                "question_ja": q_ja,
                "reading_ja": clean_text(raw.get("reading_ja", "")),
                "question_my": clean_text(raw.get("question_my", "")),
                "options": [{"ja": o[0], "my": o[1]} for o in final_opts],
                "correctIndex": correct_index,
                "explanation_my": clean_text(raw.get("explanation_my", "")),
                "key_terms": terms[:4],
                "isFree": idx < 18,  # 18 free bonus questions per sector (90+ free expanded!)
            }
        )
    return cleaned


def main():
    seen_ja = load_core_questions_ja()
    print(f"Core TS questions indexed: {len(seen_ja)}")

    sectors = [
        ("KS", "kaigo_skills", kaigo_skills_p1.get_part1() + kaigo_skills_p2.get_part2()),
        ("KJ", "kaigo_japanese", kaigo_japanese_data.get_kaigo_japanese()),
        ("FS", "food_service", food_service_data.get_food_service()),
        ("FM", "food_mfg", food_mfg_data.get_food_mfg()),
        ("JH", "jft_hospitality", jft_hospitality_data.get_jft_hospitality()),
    ]

    all_expanded = []
    for prefix, sec_name, raw in sectors:
        formatted = format_sector(raw, prefix, sec_name, seen_ja)
        c_dist = [sum(1 for x in formatted if x["correctIndex"] == i) for i in range(4)]
        b_dist = [sum(1 for x in formatted if x["batch"] == b) for b in range(2, 11)]
        print(f"  {sec_name:16s}: {len(formatted):4d} new | correctIdx={c_dist} | batches(2..10)={b_dist}")
        all_expanded.extend(formatted)

    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(all_expanded, f, ensure_ascii=False, separators=(",", ":"))

    size_bytes = os.path.getsize(OUT_JSON)
    with open(OUT_JSON, "r", encoding="utf-8") as f:
        raw_out = f.read()
    emoji_hits = EMOJI_RE.findall(raw_out)
    non_nfc_hits = raw_out.count("\u103A\u1037")

    total_all = 120 + len(all_expanded)
    print(f"\nTOTAL EXPANDED: {len(all_expanded)} | TOTAL WITH CORE (Batch 1..10): {total_all}")
    print(f"FILE SIZE: {size_bytes:,} bytes ({size_bytes/1024:.1f} KB)")
    print(f"EMOJI HITS: {len(emoji_hits)} | NON-NFC MYANMAR HITS: {non_nfc_hits}")
    assert total_all >= 1200, f"Expected >=1200 total questions, got {total_all}"
    assert len(emoji_hits) == 0, f"Found emojis: {emoji_hits[:5]}"
    assert non_nfc_hits == 0, f"Found non-NFC Myanmar sequences: {non_nfc_hits}"
    print("VALIDATION PASSED 100%!")


if __name__ == "__main__":
    main()
