// Zero-New-Voice Duolingo Lesson & Revision Engine (JLPT N5-N1)
// Expands all 5 JLPT levels (34 units) into 158 structured interactive Duolingo lessons:
//   - 4-lesson arcs per Unit (learn, write_read, listen_speak, unit_revision)
//   - Interleaved Golden Checkpoint Revisions after every 2 units (with earlier-unit callbacks)
//   - Final Timed Mock Exam node per level
//   - 4 Zero-New-Voice Interactive Drill step types (ear-match, reverse-recall, tap-match, trap-spotter)
//   - Adaptive Weak-Spot Re-Teach & Re-Test injection
//   - Gold Crown Hard Revision mode (audio-first, hideFurigana, bonus XP/Coins)
//
// Strict Guarantees:
//   - $0.00 cost / 0 new audio files: 100% of audioJa / audioMy / explainMy strings exist verbatim
//     in public/audio/jlpt/*_jp.json and *_my.json.
//   - Zero Kanji on N5 Units 1-4, N5 Checkpoint 1, and N5 Checkpoint 2.
//   - Zero Unicode emojis, zero legacy names, 100% NFC Burmese Unicode.

import type {
  BossQuizQuestion,
  FuriganaToken,
  GlossaryToken,
  GrammarExample,
  GrammarLessonCard,
  JlptLevel,
  JlptLevelCurriculum,
  JlptLevelProgress,
  JlptUnit,
  KanjiStrokeSpec,
  ListeningExercise,
  ReadingQuestion,
  SpeakingRoleplay,
  SpeakingTurn,
  WritingTask,
} from './jlptTypes';
import { JLPT_CURRICULA, JLPT_LEVEL_ORDER } from './jlptRegistry';
import { JLPT_KANJI_STROKE_LIST, getKanjiStrokeSpec } from './jlptKanjiStrokes';
import { getUnitPackId } from '../lib/jlptAudio';

// =============================================================================
// 1. COURSE NODE & LESSON STEP TYPES
// =============================================================================

export type DuolingoCourseNodeKind =
  | 'learn'
  | 'write_read'
  | 'listen_speak'
  | 'unit_revision'
  | 'checkpoint'
  | 'mock';

export interface DuolingoCourseNode {
  /** Stable unique node ID (e.g. 'n5-u1-learn', 'n5-cp-1', 'n5-mock') */
  id: string;
  level: JlptLevel;
  kind: DuolingoCourseNodeKind;
  /** 1-based position along the level's course path */
  orderIndex: number;
  /** Unit number (1..N) for unit lessons, latest covered unit for checkpoints, 0 for mock */
  unitNumber: number;
  /** Underlying JlptUnit.id for unit lessons / primary unit for checkpoints / '<lvl>-mock' for mock */
  unitId: string;
  /** Burmese chapter header title */
  chapterTitleMy: string;
  /** Short Burmese lesson label shown beneath the node */
  titleMy: string;
  /** Concise Burmese subtitle describing the lesson goal */
  subtitleMy: string;
  /** Short uppercase badge label (LEARN, WRITE+READ, LISTEN+SPEAK, REV+BOSS, CP 1, MOCK) */
  badgeText: string;
  /** 1..4 inside a unit; undefined on checkpoints and mock */
  lessonIndexInUnit?: 1 | 2 | 3 | 4;
  /** 1..4 on Golden Checkpoint Revision nodes */
  checkpointIndex?: number;
  /** Unit numbers whose content & audio sprites feed this lesson (primary units first) */
  sourceUnitNumbers: number[];
  /** Sprite pack IDs to preload before starting this node */
  packIds: string[];
  /** Free preview access (N5: U1 + U2 + CP1 = 9; N4-N1: U1 = 4 each) */
  isFreePreview: boolean;
  /** True on N5 Units 1-4 and N5 Checkpoints 1-2 (strict zero kanji) */
  isZeroKanji: boolean;
  /** Base XP and Coin rewards */
  xpReward: number;
  coinsReward: number;
  /** Gold Crown Hard Revision XP and Coin rewards */
  goldXpReward: number;
  goldCoinsReward: number;
}

export interface ReverseRecallOption {
  /** Exact Japanese surface string present in packId *_jp.json */
  surface: string;
  /** Reading / pronunciation hint (hidden when step.hideFurigana is true) */
  reading: string;
  /** Exact sprite pack ID containing surface JP clip */
  packId: string;
}

export interface TapMatchPair {
  id: string;
  /** Exact Japanese surface string present in packId *_jp.json */
  jp: string;
  /** Reading / pronunciation hint (hidden when step.hideFurigana is true) */
  reading: string;
  /** Exact Burmese meaning string present in packId *_my.json */
  my: string;
  /** Exact sprite pack ID containing both jp and my clips */
  packId: string;
  /** Stable weak-spot key for adaptive mistake tracking */
  weakSpotKey: string;
}

export type LessonStep =
  | {
      id: string;
      kind: 'teach-vocab';
      token: GlossaryToken;
      index: number;
      total: number;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'teach-grammar';
      card: GrammarLessonCard;
      index: number;
      total: number;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'kanji-stroke';
      spec: KanjiStrokeSpec;
      index: number;
      total: number;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isWeakSpotReview?: boolean;
    }
  | {
      id: string;
      kind: 'reading-passage';
      titleMy: string;
      docType: string;
      tokens: FuriganaToken[];
      fullTextJa: string;
      unitTextJa: string;
      translationMy: string;
      pageIdx: number;
      totalPages: number;
      packIds: string[];
      sourceUnitNumber?: number;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'reading-quiz';
      question: ReadingQuestion;
      passageJa: string;
      packIds: string[];
      optionSpeakableJa: boolean[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'listening-quiz';
      exercise: ListeningExercise;
      packIds: string[];
      optionSpeakableJa: boolean[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'writing';
      task: WritingTask;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isWeakSpotReview?: boolean;
    }
  | {
      id: string;
      kind: 'speaking';
      roleplay: SpeakingRoleplay;
      turn: SpeakingTurn;
      turnIndex: number;
      totalTurns: number;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isWeakSpotReview?: boolean;
    }
  | {
      id: string;
      kind: 'boss-quiz';
      question: BossQuizQuestion;
      packIds: string[];
      optionSpeakableJa: boolean[];
      sourceUnitNumber?: number;
      weakSpotKey?: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'ear-match';
      /** Compact Burmese instruction displayed above audio orb (UI label) */
      instructionMy: string;
      /** Exact JP audio string present in packIds *_jp.json (hidden before Check!) */
      audioJa: string;
      /** Exact JP string revealed after Check */
      revealJa: string;
      /** Reading / pronunciation aid revealed after Check (hidden in Gold mode) */
      reading: string;
      /** 4 shuffled Burmese meaning options (all from real unit vocab/examples) */
      optionsMy: string[];
      /** 0..3 index of the correct option in optionsMy */
      answerIdx: number;
      /** Exact MY audio string present in packIds *_my.json (auto-played on Check) */
      explainMy: string;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'reverse-recall';
      /** Burmese meaning shown & auto-played (100% present in packIds *_my.json) */
      promptMy: string;
      /** Exact MY audio string (equals promptMy) */
      audioMy: string;
      /** 4 shuffled Japanese choice tiles (each clickable to play option.surface) */
      options: ReverseRecallOption[];
      /** 0..3 index of the correct Japanese option */
      answerIdx: number;
      /** Exact MY explanation string played on Check (100% in packIds *_my.json) */
      explainMy: string;
      /** Correct Japanese text for feedback banner */
      correctJa: string;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'tap-match';
      titleMy: string;
      /** Canonical 4 pairs */
      pairs: TapMatchPair[];
      /** Pre-shuffled 4 Japanese items for left column */
      leftItems: TapMatchPair[];
      /** Pre-shuffled 4 Burmese items for right column (deranged relative to leftItems) */
      rightItems: TapMatchPair[];
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'trap-spotter';
      /** Grammar pattern heading */
      grammarPattern: string;
      /** Exact grammar[].l1_trap_warning_my (100% present in packIds *_my.json) */
      trapWarningMy: string;
      /** Exact MY audio string for Burmese teacher trap alert (equals trapWarningMy) */
      trapAudioMy: string;
      /** Exact JP question string (100% present in packIds *_jp.json) */
      questionJa: string;
      /** Exact MY question string (100% present in packIds *_my.json) */
      questionMy: string;
      /** 4 shuffled answer options */
      options: string[];
      /** Parallel flags indicating whether tapping options[i] hits a verified JP sprite */
      optionSpeakableJa: boolean[];
      /** 0..3 index of the correct option */
      answerIdx: number;
      /** Exact MY explanation string (100% present in packIds *_my.json) */
      explainMy: string;
      packIds: string[];
      sourceUnitNumber?: number;
      weakSpotKey: string;
      isReview?: boolean;
      isWeakSpotReview?: boolean;
      hideFurigana?: boolean;
    }
  | {
      id: string;
      kind: 'celebration';
      isGoldMode?: boolean;
    };

export interface BuildStepsOptions {
  weakSpotKeys?: string[];
  isGoldMode?: boolean;
}

export const LESSON_STEP_LABELS_MY: Record<
  LessonStep['kind'],
  { label: string; badge: string }
> = {
  'teach-vocab': { label: 'ဝေါဟာရသစ်', badge: 'VOCAB' },
  'teach-grammar': { label: 'သဒ္ဒါပုံစံ', badge: 'GRAMMAR' },
  'kanji-stroke': { label: 'အက္ခရာရေးဆွဲ', badge: 'STROKE' },
  'reading-passage': { label: 'စာဖတ်လေ့ကျင့်', badge: 'READING' },
  'reading-quiz': { label: 'စာဖတ်မေးခွန်း', badge: 'READ QUIZ' },
  'listening-quiz': { label: 'နားထောင်စစ်ဆေး', badge: 'LISTENING' },
  writing: { label: 'လုပ်ငန်းခွင်စာရေး', badge: 'WRITING' },
  speaking: { label: 'စကားပြောလေ့ကျင့်', badge: 'SPEAKING' },
  'boss-quiz': { label: 'အဆင့်စစ်မေးခွန်း', badge: 'BOSS QUIZ' },
  'ear-match': { label: 'အသံနားထောင်ရွေး', badge: 'EAR MATCH' },
  'reverse-recall': { label: 'မြန်မာ → ဂျပန်', badge: 'RECALL' },
  'tap-match': { label: 'တွဲဖက်လေ့ကျင့်', badge: 'TAP MATCH' },
  'trap-spotter': { label: 'အမှားရှောင်စစ်ဆေး', badge: 'TRAP CHECK' },
  celebration: { label: 'အောင်မြင်ပြီးစီး', badge: 'COMPLETE' },
};

// =============================================================================
// 2. PURE TEXT, SEEDED PRNG & AUDIO SAFETY UTILITIES
// =============================================================================

export function isKanaOnlyChar(ch: string): boolean {
  return /^[\u3040-\u309F\u30A0-\u30FF]$/.test((ch || '').trim());
}

export function isZeroKanjiUnit(level: JlptLevel, unitNumber: number): boolean {
  return level === 'N5' && unitNumber >= 1 && unitNumber <= 4;
}

function normStr(s: string): string {
  return String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

/**
 * Returns true ONLY when a quiz option contains actual Japanese kana/kanji
 * outside parenthetical Burmese/radical glosses — matching the exact sanitizer
 * used when building public/audio/jlpt/*_jp.json sprites (100% hit rate, 0 TTS fallbacks).
 */
export function isSpeakableJapaneseText(raw: string): boolean {
  const cleaned = normStr(raw)
    .replace(/[（(][^）)]*[）)]/g, ' ')
    .replace(/[\u1000-\u109F\uAA60-\uAA7F]/g, ' ')
    .replace(/[＼\\〜～]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(cleaned);
}

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createRng(seed: string): () => number {
  let a = hashSeed(seed) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  const rng = createRng(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function shuffleOptionsWithAnswer<T>(
  options: readonly T[],
  answerIdx: number,
  seed: string,
): { options: T[]; answerIdx: number } {
  const tagged = options.map((value, idx) => ({
    value,
    isCorrect: idx === answerIdx,
  }));
  const shuffled = seededShuffle(tagged, seed);
  const nextAnswerIdx = Math.max(
    0,
    shuffled.findIndex((item) => item.isCorrect),
  );
  return {
    options: shuffled.map((item) => item.value),
    answerIdx: nextAnswerIdx,
  };
}

function derangeRightItems(
  leftItems: TapMatchPair[],
  seed: string,
): TapMatchPair[] {
  if (leftItems.length <= 1) return [...leftItems];
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const candidate = seededShuffle(leftItems, `${seed}:try${attempt}`);
    const hasFixedPoint = candidate.some(
      (item, idx) => item.id === leftItems[idx].id,
    );
    if (!hasFixedPoint) return candidate;
  }
  // Deterministic cyclic shift guarantees a strict derangement
  return [...leftItems.slice(1), leftItems[0]];
}

function uniqueStrings(list: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

export function splitFuriganaTokensIntoPages(
  tokens: FuriganaToken[],
  maxChars = 155,
): FuriganaToken[][] {
  if (!tokens || tokens.length === 0) return [];
  const totalLen = tokens.reduce((acc, t) => acc + t.surface.length, 0);
  if (totalLen <= 190) return [tokens];

  const pages: FuriganaToken[][] = [];
  let cur: FuriganaToken[] = [];
  let curLen = 0;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    cur.push(tok);
    const newlineBreaks = (tok.surface.match(/\n/g) || []).length;
    curLen += tok.surface.length + newlineBreaks * 24;

    const endsBreak = /[。\n！？]/.test(tok.surface);
    const hasMore = i < tokens.length - 1;
    if (
      hasMore &&
      ((curLen >= maxChars && endsBreak) || curLen >= maxChars + 40)
    ) {
      pages.push(cur);
      cur = [];
      curLen = 0;
    }
  }
  if (cur.length > 0) {
    if (pages.length > 0 && curLen < 35) {
      pages[pages.length - 1] = [...pages[pages.length - 1], ...cur];
    } else {
      pages.push(cur);
    }
  }
  return pages;
}

export function resolveUnitKanjiSpecs(
  unit: JlptUnit,
  maxCount: number,
): KanjiStrokeSpec[] {
  const out: KanjiStrokeSpec[] = [];
  const seen = new Set<string>();
  const zeroKanji = isZeroKanjiUnit(unit.level, unit.unit_number);

  for (const ch of unit.kanji_chars || []) {
    if (seen.has(ch)) continue;
    if (zeroKanji && !isKanaOnlyChar(ch)) continue;
    const spec = getKanjiStrokeSpec(ch);
    if (spec) {
      out.push(spec);
      seen.add(ch);
      if (out.length >= maxCount) return out;
    }
  }

  if (out.length === 0) {
    const pool = zeroKanji
      ? JLPT_KANJI_STROKE_LIST.filter((k) => isKanaOnlyChar(k.char))
      : JLPT_KANJI_STROKE_LIST.filter((k) => k.level === unit.level);
    const fallback = pool.slice(0, maxCount);
    return fallback.length > 0 ? fallback : JLPT_KANJI_STROKE_LIST.slice(0, 1);
  }
  return out;
}

// =============================================================================
// 3. COURSE PATH EXPANSION (34 UNITS -> 158 DUOLINGO LESSONS)
// =============================================================================

export function buildDuolingoCourseNodes(
  curriculum: JlptLevelCurriculum,
): DuolingoCourseNode[] {
  const nodes: DuolingoCourseNode[] = [];
  const level = curriculum.level;
  const lvlLower = level.toLowerCase();
  let orderIndex = 1;

  for (const unit of curriculum.units) {
    const uNum = unit.unit_number;
    const unitPack = getUnitPackId(level, uNum);
    const zeroKanji = isZeroKanjiUnit(level, uNum);
    // Free Preview Rule:
    //   N5: Units 1 & 2 (8 lessons) + Checkpoint 1 (1 lesson) = 9 free preview lessons
    //   N4-N1: Unit 1 (4 lessons) = 4 free preview lessons
    const isUnitFree = level === 'N5' ? uNum <= 2 : uNum === 1;

    // Lesson 1 of Unit: Learn (Vocab + Grammar + Reverse Recall + Ear Match)
    nodes.push({
      id: `${unit.id}-learn`,
      level,
      kind: 'learn',
      orderIndex: orderIndex++,
      unitNumber: uNum,
      unitId: unit.id,
      chapterTitleMy: unit.title_my,
      titleMy: 'သင်ယူမယ်',
      subtitleMy: zeroKanji
        ? 'အက္ခရာ၊ ဝေါဟာရသစ်နှင့် ချက်ချင်းပြန်စစ်'
        : 'ဝေါဟာရသစ်၊ သဒ္ဒါနှင့် ချက်ချင်းပြန်စစ်',
      badgeText: 'LEARN',
      lessonIndexInUnit: 1,
      sourceUnitNumbers: [uNum],
      packIds: [unitPack],
      isFreePreview: isUnitFree,
      isZeroKanji: zeroKanji,
      xpReward: 40,
      coinsReward: 10,
      goldXpReward: 65,
      goldCoinsReward: 18,
    });

    // Lesson 2 of Unit: Write + Read (Stroke Canvas + Reading Passage + Reading Quiz + Writing)
    nodes.push({
      id: `${unit.id}-write-read`,
      level,
      kind: 'write_read',
      orderIndex: orderIndex++,
      unitNumber: uNum,
      unitId: unit.id,
      chapterTitleMy: unit.title_my,
      titleMy: 'ရေး + ဖတ်',
      subtitleMy: zeroKanji
        ? 'အက္ခရာလက်ရေး၊ စာဖတ်နှင့် စာတိုရေး'
        : 'ခန်ဂျိလက်ရေး၊ စာဖတ်နှင့် လုပ်ငန်းစာရေး',
      badgeText: 'WRITE+READ',
      lessonIndexInUnit: 2,
      sourceUnitNumbers: [uNum],
      packIds: [unitPack, 'kanji'],
      isFreePreview: isUnitFree,
      isZeroKanji: zeroKanji,
      xpReward: 45,
      coinsReward: 12,
      goldXpReward: 70,
      goldCoinsReward: 20,
    });

    // Lesson 3 of Unit: Listen + Speak (Multi-Speaker Dialogue + Ear Match + Speaking Turn)
    nodes.push({
      id: `${unit.id}-listen-speak`,
      level,
      kind: 'listen_speak',
      orderIndex: orderIndex++,
      unitNumber: uNum,
      unitId: unit.id,
      chapterTitleMy: unit.title_my,
      titleMy: 'နားထောင် + ပြော',
      subtitleMy: zeroKanji
        ? 'အသံနားထောင်နှင့် ဂျပန်စကားပြော'
        : 'အသံနားထောင်နှင့် လုပ်ငန်းခွင် စကားပြော',
      badgeText: 'LISTEN+SPEAK',
      lessonIndexInUnit: 3,
      sourceUnitNumbers: [uNum],
      packIds: [unitPack],
      isFreePreview: isUnitFree,
      isZeroKanji: zeroKanji,
      xpReward: 45,
      coinsReward: 12,
      goldXpReward: 70,
      goldCoinsReward: 20,
    });

    // Lesson 4 of Unit: Unit Revision + Boss (Tap-Match 4x4 + Trap-Spotter + Weak-Spot + Boss Quiz)
    nodes.push({
      id: `${unit.id}-revision`,
      level,
      kind: 'unit_revision',
      orderIndex: orderIndex++,
      unitNumber: uNum,
      unitId: unit.id,
      chapterTitleMy: unit.title_my,
      titleMy: 'ပြန်လှန် + Boss',
      subtitleMy: 'တွဲဖက်လေ့ကျင့်၊ အမှားရှောင်နှင့် Boss စစ်ဆေး',
      badgeText: 'REV+BOSS',
      lessonIndexInUnit: 4,
      sourceUnitNumbers: [uNum],
      packIds: [unitPack],
      isFreePreview: isUnitFree,
      isZeroKanji: zeroKanji,
      xpReward: 55,
      coinsReward: 15,
      goldXpReward: 85,
      goldCoinsReward: 24,
    });

    // Interleaved Golden Checkpoint Revision after every 2 units (u = 2, 4, 6, [8])
    if (uNum % 2 === 0) {
      const checkpointIndex = uNum / 2;
      const recentTwo = [uNum - 1, uNum];
      const earlierUnits: number[] = [];
      for (let prev = 1; prev <= uNum - 2; prev += 1) {
        earlierUnits.push(prev);
      }
      const sourceUnitNumbers = [...recentTwo, ...earlierUnits];
      const packIds = [
        ...sourceUnitNumbers.map((un) => getUnitPackId(level, un)),
        'kanji',
      ];
      const cpZeroKanji = level === 'N5' && uNum <= 4;
      const cpFree = level === 'N5' && checkpointIndex === 1;

      nodes.push({
        id: `${lvlLower}-cp-${checkpointIndex}`,
        level,
        kind: 'checkpoint',
        orderIndex: orderIndex++,
        unitNumber: uNum,
        unitId: unit.id,
        chapterTitleMy: `Unit ${uNum - 1}–${uNum} ရွှေရောင် ပြန်လှန်စစ်ဆေးချက်`,
        titleMy: `Checkpoint ${checkpointIndex} ပြန်လှန်`,
        subtitleMy:
          earlierUnits.length > 0
            ? `Unit ${uNum - 1}–${uNum} နှင့် ယခင် Unit များ ပေါင်းစပ်ပြန်လှန်`
            : `Unit ${uNum - 1}–${uNum} စုပေါင်း ပြန်လှန်လေ့ကျင့်`,
        badgeText: `CP ${checkpointIndex}`,
        checkpointIndex,
        sourceUnitNumbers,
        packIds,
        isFreePreview: cpFree,
        isZeroKanji: cpZeroKanji,
        xpReward: 75,
        coinsReward: 20,
        goldXpReward: 110,
        goldCoinsReward: 32,
      });
    }
  }

  // Final Timed Mock Exam Node at the bottom of the level
  nodes.push({
    id: `${lvlLower}-mock`,
    level,
    kind: 'mock',
    orderIndex: orderIndex++,
    unitNumber: 0,
    unitId: `${lvlLower}-mock`,
    chapterTitleMy: `JLPT ${level} စာမေးပွဲအစမ်း`,
    titleMy: `JLPT ${level} စာမေးပွဲအစမ်း`,
    subtitleMy: `အချိန်သတ်မှတ် စာမေးပွဲအစမ်း (${curriculum.timed_mock.length} မေးခွန်း)`,
    badgeText: 'MOCK',
    sourceUnitNumbers: curriculum.units.map((u) => u.unit_number),
    packIds: [getUnitPackId(level, 'mock')],
    isFreePreview: false,
    isZeroKanji: false,
    xpReward: 120,
    coinsReward: 30,
    goldXpReward: 150,
    goldCoinsReward: 40,
  });

  return nodes;
}

// =============================================================================
// 4. WEAK-SPOT KEY CONSTRUCTORS & DRILL BUILDERS (100% EXISTING AUDIO KEYS)
// =============================================================================

interface UnitVocabItem {
  unit: JlptUnit;
  packId: string;
  token: GlossaryToken;
  vocabIdx: number;
  weakSpotKey: string;
}

interface UnitGrammarExampleItem {
  unit: JlptUnit;
  packId: string;
  card: GrammarLessonCard;
  example: GrammarExample;
  exIdx: number;
  weakSpotKey: string;
}

interface UnitBossItem {
  unit: JlptUnit;
  packId: string;
  question: BossQuizQuestion;
  weakSpotKey: string;
}

export function makeVocabWeakSpotKey(unitId: string, surface: string): string {
  return `vocab:${unitId}:${normStr(surface)}`;
}

export function makeGrammarWeakSpotKey(unitId: string, cardId: string): string {
  return `grammar:${unitId}:${cardId}`;
}

export function makeGramExWeakSpotKey(
  unitId: string,
  cardId: string,
  exIdx: number,
): string {
  return `gramex:${unitId}:${cardId}:${exIdx}`;
}

export function makeBossWeakSpotKey(unitId: string, questionId: string): string {
  return `boss:${unitId}:${questionId}`;
}

export function makeReadQuizWeakSpotKey(
  unitId: string,
  questionId: string,
): string {
  return `readq:${unitId}:${questionId}`;
}

export function makeListeningWeakSpotKey(
  unitId: string,
  exerciseId: string,
): string {
  return `listen:${unitId}:${exerciseId}`;
}

function collectVocabPool(
  units: JlptUnit[],
  level: JlptLevel,
): UnitVocabItem[] {
  const out: UnitVocabItem[] = [];
  for (const unit of units) {
    const packId = getUnitPackId(level, unit.unit_number);
    (unit.vocab || []).forEach((token, vocabIdx) => {
      out.push({
        unit,
        packId,
        token,
        vocabIdx,
        weakSpotKey: makeVocabWeakSpotKey(unit.id, token.surface),
      });
    });
  }
  return out;
}

function collectGrammarExamplePool(
  units: JlptUnit[],
  level: JlptLevel,
): UnitGrammarExampleItem[] {
  const out: UnitGrammarExampleItem[] = [];
  for (const unit of units) {
    const packId = getUnitPackId(level, unit.unit_number);
    for (const card of unit.grammar || []) {
      (card.examples || []).forEach((example, exIdx) => {
        out.push({
          unit,
          packId,
          card,
          example,
          exIdx,
          weakSpotKey: makeGramExWeakSpotKey(unit.id, card.id, exIdx),
        });
      });
    }
  }
  return out;
}

function buildEarMatchFromVocab(
  id: string,
  target: UnitVocabItem,
  vocabPool: UnitVocabItem[],
  seed: string,
  opts?: { isWeakSpotReview?: boolean; hideFurigana?: boolean },
): Extract<LessonStep, { kind: 'ear-match' }> {
  const targetMyNorm = normStr(target.token.my);
  const targetSurfNorm = normStr(target.token.surface);

  const distractorPool = seededShuffle(
    vocabPool.filter(
      (item) =>
        normStr(item.token.my) !== targetMyNorm &&
        normStr(item.token.surface) !== targetSurfNorm,
    ),
    `${seed}:dist`,
  );

  const distractors: string[] = [];
  const distractorPackIds: string[] = [];
  const seenMy = new Set<string>([targetMyNorm]);
  for (const item of distractorPool) {
    const mNorm = normStr(item.token.my);
    if (seenMy.has(mNorm)) continue;
    seenMy.add(mNorm);
    distractors.push(item.token.my);
    distractorPackIds.push(item.packId);
    if (distractors.length >= 3) break;
  }

  const rawOptions = [target.token.my, ...distractors];
  const { options, answerIdx } = shuffleOptionsWithAnswer(
    rawOptions,
    0,
    `${seed}:opt`,
  );

  return {
    id,
    kind: 'ear-match',
    instructionMy: 'အသံကို နားထောင်ပြီး မှန်ကန်သော မြန်မာအဓိပ္ပာယ်ကို ရွေးပါ',
    audioJa: target.token.surface,
    revealJa: target.token.surface,
    reading: target.token.reading || target.token.pitch || '',
    optionsMy: options,
    answerIdx,
    explainMy: target.token.my,
    packIds: uniqueStrings([target.packId, ...distractorPackIds]),
    sourceUnitNumber: target.unit.unit_number,
    weakSpotKey: target.weakSpotKey,
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

function buildEarMatchFromExample(
  id: string,
  target: UnitGrammarExampleItem,
  examplePool: UnitGrammarExampleItem[],
  vocabPool: UnitVocabItem[],
  seed: string,
  opts?: { isWeakSpotReview?: boolean; hideFurigana?: boolean },
): Extract<LessonStep, { kind: 'ear-match' }> {
  const targetMyNorm = normStr(target.example.my);
  const targetJaNorm = normStr(target.example.ja);

  const distractors: string[] = [];
  const distractorPackIds: string[] = [];
  const seenMy = new Set<string>([targetMyNorm]);

  const shuffledExamples = seededShuffle(
    examplePool.filter(
      (item) =>
        normStr(item.example.my) !== targetMyNorm &&
        normStr(item.example.ja) !== targetJaNorm,
    ),
    `${seed}:exdist`,
  );
  for (const item of shuffledExamples) {
    const mNorm = normStr(item.example.my);
    if (seenMy.has(mNorm)) continue;
    seenMy.add(mNorm);
    distractors.push(item.example.my);
    distractorPackIds.push(item.packId);
    if (distractors.length >= 3) break;
  }

  if (distractors.length < 3) {
    const shuffledVocab = seededShuffle(vocabPool, `${seed}:vdist`);
    for (const item of shuffledVocab) {
      const mNorm = normStr(item.token.my);
      if (seenMy.has(mNorm)) continue;
      seenMy.add(mNorm);
      distractors.push(item.token.my);
      distractorPackIds.push(item.packId);
      if (distractors.length >= 3) break;
    }
  }

  const rawOptions = [target.example.my, ...distractors];
  const { options, answerIdx } = shuffleOptionsWithAnswer(
    rawOptions,
    0,
    `${seed}:opt`,
  );

  return {
    id,
    kind: 'ear-match',
    instructionMy: 'ဝါကျအသံကို နားထောင်ပြီး မှန်ကန်သော မြန်မာအဓိပ္ပာယ်ကို ရွေးပါ',
    audioJa: target.example.ja,
    revealJa: target.example.ja,
    reading: target.example.reading || '',
    optionsMy: options,
    answerIdx,
    explainMy: target.example.my,
    packIds: uniqueStrings([target.packId, ...distractorPackIds]),
    sourceUnitNumber: target.unit.unit_number,
    weakSpotKey: target.weakSpotKey,
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

function buildReverseRecallFromVocab(
  id: string,
  target: UnitVocabItem,
  vocabPool: UnitVocabItem[],
  seed: string,
  opts?: { isWeakSpotReview?: boolean; hideFurigana?: boolean },
): Extract<LessonStep, { kind: 'reverse-recall' }> {
  const targetSurfNorm = normStr(target.token.surface);
  const targetMyNorm = normStr(target.token.my);

  const distractorPool = seededShuffle(
    vocabPool.filter(
      (item) =>
        normStr(item.token.surface) !== targetSurfNorm &&
        normStr(item.token.my) !== targetMyNorm,
    ),
    `${seed}:dist`,
  );

  const picked: UnitVocabItem[] = [target];
  const seenSurf = new Set<string>([targetSurfNorm]);
  const seenMy = new Set<string>([targetMyNorm]);

  for (const item of distractorPool) {
    const sNorm = normStr(item.token.surface);
    const mNorm = normStr(item.token.my);
    if (seenSurf.has(sNorm) || seenMy.has(mNorm)) continue;
    seenSurf.add(sNorm);
    seenMy.add(mNorm);
    picked.push(item);
    if (picked.length >= 4) break;
  }

  const rawOptions: ReverseRecallOption[] = picked.map((item) => ({
    surface: item.token.surface,
    reading: item.token.reading || item.token.pitch || '',
    packId: item.packId,
  }));

  const { options, answerIdx } = shuffleOptionsWithAnswer(
    rawOptions,
    0,
    `${seed}:opt`,
  );

  const packIds = uniqueStrings([
    target.packId,
    ...options.map((o) => o.packId),
  ]);

  return {
    id,
    kind: 'reverse-recall',
    promptMy: target.token.my,
    audioMy: target.token.my,
    options,
    answerIdx,
    explainMy: target.token.my,
    correctJa: target.token.surface,
    packIds,
    sourceUnitNumber: target.unit.unit_number,
    weakSpotKey: target.weakSpotKey,
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

function buildTapMatchStep(
  id: string,
  chosenItems: UnitVocabItem[],
  seed: string,
  opts?: {
    titleMy?: string;
    isWeakSpotReview?: boolean;
    hideFurigana?: boolean;
  },
): Extract<LessonStep, { kind: 'tap-match' }> {
  const pairs: TapMatchPair[] = chosenItems.slice(0, 4).map((item, idx) => ({
    id: `${id}-p${idx}`,
    jp: item.token.surface,
    reading: item.token.reading || item.token.pitch || '',
    my: item.token.my,
    packId: item.packId,
    weakSpotKey: item.weakSpotKey,
  }));

  const leftItems = seededShuffle(pairs, `${seed}:left`);
  const rightItems = derangeRightItems(leftItems, `${seed}:right`);
  const packIds = uniqueStrings(pairs.map((p) => p.packId));

  return {
    id,
    kind: 'tap-match',
    titleMy:
      opts?.titleMy || 'ဂျပန်စာလုံးနှင့် မှန်ကန်သော မြန်မာအဓိပ္ပာယ် ၄ စုံကို တွဲပါ',
    pairs,
    leftItems,
    rightItems,
    packIds,
    sourceUnitNumber: chosenItems[0]?.unit.unit_number,
    weakSpotKey: pairs[0]?.weakSpotKey || `tap:${id}`,
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

function scoreGrammarBossAffinity(
  card: GrammarLessonCard,
  bq: BossQuizQuestion,
): number {
  let score = 0;
  if (bq.skill === 'grammar') score += 6;
  if (bq.options.every((opt) => isSpeakableJapaneseText(opt))) score += 3;

  const haystack = `${bq.q_ja} ${bq.explain_my} ${bq.options.join(' ')}`;
  const rawChunks = card.pattern
    .replace(/[（(][^）)]*[）)]/g, ' ')
    .split(/[・／/＋+〜～\s]+/)
    .map((c) => c.trim())
    .filter((c) => c.length >= 2);

  for (const chunk of rawChunks) {
    if (haystack.includes(chunk)) score += 5;
  }

  // Also reward trap warning token overlap with boss explanation / options
  const trapJpChunks =
    card.l1_trap_warning_my.match(
      /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]{2,}/g,
    ) || [];
  for (const chunk of trapJpChunks) {
    if (haystack.includes(chunk)) score += 4;
  }

  return score;
}

function buildTrapSpotterForUnit(
  id: string,
  unit: JlptUnit,
  level: JlptLevel,
  seed: string,
  opts?: {
    preferredGrammarId?: string;
    preferredBossId?: string;
    excludeBossIds?: Set<string>;
    isWeakSpotReview?: boolean;
    hideFurigana?: boolean;
  },
): {
  step: Extract<LessonStep, { kind: 'trap-spotter' }>;
  usedBossId: string;
} | null {
  const grammars = unit.grammar || [];
  const bosses = unit.boss_quiz || [];
  if (grammars.length === 0 || bosses.length === 0) return null;

  const candidateBosses = opts?.excludeBossIds
    ? bosses.filter((b) => !opts.excludeBossIds!.has(b.id))
    : bosses;
  const activeBosses = candidateBosses.length > 0 ? candidateBosses : bosses;

  let bestCard = grammars[0];
  let bestBoss = activeBosses[0];
  let bestScore = -1;

  for (const card of grammars) {
    if (opts?.preferredGrammarId && card.id !== opts.preferredGrammarId) {
      continue;
    }
    for (const bq of activeBosses) {
      if (opts?.preferredBossId && bq.id !== opts.preferredBossId) {
        continue;
      }
      const s = scoreGrammarBossAffinity(card, bq);
      if (s > bestScore) {
        bestScore = s;
        bestCard = card;
        bestBoss = bq;
      }
    }
  }

  const { options, answerIdx } = shuffleOptionsWithAnswer(
    bestBoss.options,
    bestBoss.answer_idx,
    `${seed}:trap`,
  );
  const packId = getUnitPackId(level, unit.unit_number);

  return {
    usedBossId: bestBoss.id,
    step: {
      id,
      kind: 'trap-spotter',
      grammarPattern: bestCard.pattern,
      trapWarningMy: bestCard.l1_trap_warning_my,
      trapAudioMy: bestCard.l1_trap_warning_my,
      questionJa: bestBoss.q_ja,
      questionMy: bestBoss.q_my,
      options,
      optionSpeakableJa: options.map((opt) => isSpeakableJapaneseText(opt)),
      answerIdx,
      explainMy: bestBoss.explain_my,
      packIds: [packId],
      sourceUnitNumber: unit.unit_number,
      weakSpotKey: makeBossWeakSpotKey(unit.id, bestBoss.id),
      isWeakSpotReview: opts?.isWeakSpotReview,
      hideFurigana: opts?.hideFurigana,
    },
  };
}

function buildShuffledBossQuizStep(
  id: string,
  unit: JlptUnit,
  question: BossQuizQuestion,
  level: JlptLevel,
  seed: string,
  opts?: { isWeakSpotReview?: boolean; hideFurigana?: boolean },
): Extract<LessonStep, { kind: 'boss-quiz' }> {
  const { options, answerIdx } = shuffleOptionsWithAnswer(
    question.options,
    question.answer_idx,
    `${seed}:boss`,
  );
  const packId = getUnitPackId(level, unit.unit_number);

  return {
    id,
    kind: 'boss-quiz',
    question: {
      ...question,
      options,
      answer_idx: answerIdx,
    },
    packIds: [packId],
    optionSpeakableJa: options.map((opt) => isSpeakableJapaneseText(opt)),
    sourceUnitNumber: unit.unit_number,
    weakSpotKey: makeBossWeakSpotKey(unit.id, question.id),
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

function buildShuffledReadingQuizStep(
  id: string,
  unit: JlptUnit,
  question: ReadingQuestion,
  level: JlptLevel,
  seed: string,
  opts?: { isWeakSpotReview?: boolean; hideFurigana?: boolean },
): Extract<LessonStep, { kind: 'reading-quiz' }> {
  const { options, answerIdx } = shuffleOptionsWithAnswer(
    question.options,
    question.answer_idx,
    `${seed}:rq`,
  );
  const packId = getUnitPackId(level, unit.unit_number);

  return {
    id,
    kind: 'reading-quiz',
    question: {
      ...question,
      options,
      answer_idx: answerIdx,
    },
    passageJa: unit.reading.text_ja,
    packIds: [packId],
    optionSpeakableJa: options.map((opt) => isSpeakableJapaneseText(opt)),
    sourceUnitNumber: unit.unit_number,
    weakSpotKey: makeReadQuizWeakSpotKey(unit.id, question.id),
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

function buildShuffledListeningStep(
  id: string,
  unit: JlptUnit,
  level: JlptLevel,
  seed: string,
  opts?: { isWeakSpotReview?: boolean; hideFurigana?: boolean },
): Extract<LessonStep, { kind: 'listening-quiz' }> {
  const { options, answerIdx } = shuffleOptionsWithAnswer(
    unit.listening.options,
    unit.listening.answer_idx,
    `${seed}:lq`,
  );
  const packId = getUnitPackId(level, unit.unit_number);

  return {
    id,
    kind: 'listening-quiz',
    exercise: {
      ...unit.listening,
      options,
      answer_idx: answerIdx,
    },
    packIds: [packId],
    optionSpeakableJa: options.map((opt) => isSpeakableJapaneseText(opt)),
    sourceUnitNumber: unit.unit_number,
    weakSpotKey: makeListeningWeakSpotKey(unit.id, unit.listening.id),
    isWeakSpotReview: opts?.isWeakSpotReview,
    hideFurigana: opts?.hideFurigana,
  };
}

// =============================================================================
// 5. ADAPTIVE WEAK-SPOT INJECTION (RE-TEACH + RE-TEST, MAX 2 CARDS)
// =============================================================================

function buildWeakSpotReviewSteps(
  node: DuolingoCourseNode,
  sourceUnits: JlptUnit[],
  vocabPool: UnitVocabItem[],
  examplePool: UnitGrammarExampleItem[],
  weakSpotKeys: string[],
  isGoldMode: boolean,
): {
  steps: LessonStep[];
  usedVocabSurfaces: Set<string>;
  usedBossIds: Set<string>;
} {
  const steps: LessonStep[] = [];
  const usedVocabSurfaces = new Set<string>();
  const usedBossIds = new Set<string>();

  if (!weakSpotKeys || weakSpotKeys.length === 0) {
    return { steps, usedVocabSurfaces, usedBossIds };
  }

  const unitById = new Map(sourceUnits.map((u) => [u.id, u]));
  const matchedEntries: Array<{ key: string; unit: JlptUnit }> = [];
  const seenKeys = new Set<string>();

  for (const rawKey of weakSpotKeys) {
    const key = normStr(rawKey);
    if (!key || seenKeys.has(key)) continue;
    const parts = key.split(':');
    if (parts.length < 3) continue;
    const unit = unitById.get(parts[1]);
    if (!unit) continue;
    seenKeys.add(key);
    matchedEntries.push({ key, unit });
    if (matchedEntries.length >= 2) break;
  }

  if (matchedEntries.length === 0) {
    return { steps, usedVocabSurfaces, usedBossIds };
  }

  const allowReTeach = !isGoldMode && matchedEntries.length === 1;

  matchedEntries.forEach(({ key, unit }, idx) => {
    const parts = key.split(':');
    const type = parts[0];
    const targetRef = parts.slice(2).join(':');
    const packId = getUnitPackId(node.level, unit.unit_number);
    const seed = `${node.id}:ws:${idx}:${key}`;

    if (type === 'vocab') {
      const match = vocabPool.find(
        (v) =>
          v.unit.id === unit.id &&
          normStr(v.token.surface) === normStr(targetRef),
      );
      if (!match) return;
      usedVocabSurfaces.add(normStr(match.token.surface));

      if (allowReTeach) {
        steps.push({
          id: `${node.id}-ws-teach-v-${idx}`,
          kind: 'teach-vocab',
          token: match.token,
          index: 1,
          total: 1,
          packIds: [packId],
          sourceUnitNumber: unit.unit_number,
          weakSpotKey: match.weakSpotKey,
          isWeakSpotReview: true,
        });
      }
      steps.push(
        buildReverseRecallFromVocab(
          `${node.id}-ws-rev-${idx}`,
          match,
          vocabPool,
          seed,
          { isWeakSpotReview: true, hideFurigana: isGoldMode },
        ),
      );
    } else if (type === 'gramex') {
      const exParts = targetRef.split(':');
      const cardId = exParts[0];
      const exIdx = Number(exParts[1] ?? 0);
      const match = examplePool.find(
        (e) =>
          e.unit.id === unit.id && e.card.id === cardId && e.exIdx === exIdx,
      );
      if (!match) return;

      if (allowReTeach) {
        steps.push({
          id: `${node.id}-ws-teach-g-${idx}`,
          kind: 'teach-grammar',
          card: match.card,
          index: 1,
          total: 1,
          packIds: [packId],
          sourceUnitNumber: unit.unit_number,
          weakSpotKey: makeGrammarWeakSpotKey(unit.id, match.card.id),
          isWeakSpotReview: true,
        });
      }
      steps.push(
        buildEarMatchFromExample(
          `${node.id}-ws-ear-${idx}`,
          match,
          examplePool,
          vocabPool,
          seed,
          { isWeakSpotReview: true, hideFurigana: isGoldMode },
        ),
      );
    } else if (type === 'grammar') {
      const card = (unit.grammar || []).find((g) => g.id === targetRef);
      if (!card) return;
      if (allowReTeach) {
        steps.push({
          id: `${node.id}-ws-teach-g-${idx}`,
          kind: 'teach-grammar',
          card,
          index: 1,
          total: 1,
          packIds: [packId],
          sourceUnitNumber: unit.unit_number,
          weakSpotKey: makeGrammarWeakSpotKey(unit.id, card.id),
          isWeakSpotReview: true,
        });
      }
      const trapBuilt = buildTrapSpotterForUnit(
        `${node.id}-ws-trap-${idx}`,
        unit,
        node.level,
        seed,
        {
          preferredGrammarId: card.id,
          excludeBossIds: usedBossIds,
          isWeakSpotReview: true,
          hideFurigana: isGoldMode,
        },
      );
      if (trapBuilt) {
        usedBossIds.add(trapBuilt.usedBossId);
        steps.push(trapBuilt.step);
      }
    } else if (type === 'boss') {
      const bq = (unit.boss_quiz || []).find((q) => q.id === targetRef);
      if (!bq) return;
      usedBossIds.add(bq.id);
      if (allowReTeach && unit.grammar[0]) {
        // Pick the best matching grammar card to briefly re-teach before re-testing
        let bestCard = unit.grammar[0];
        let bestScore = -1;
        for (const g of unit.grammar) {
          const s = scoreGrammarBossAffinity(g, bq);
          if (s > bestScore) {
            bestScore = s;
            bestCard = g;
          }
        }
        steps.push({
          id: `${node.id}-ws-teach-bg-${idx}`,
          kind: 'teach-grammar',
          card: bestCard,
          index: 1,
          total: 1,
          packIds: [packId],
          sourceUnitNumber: unit.unit_number,
          weakSpotKey: makeGrammarWeakSpotKey(unit.id, bestCard.id),
          isWeakSpotReview: true,
        });
      }
      steps.push(
        buildShuffledBossQuizStep(
          `${node.id}-ws-boss-${idx}`,
          unit,
          bq,
          node.level,
          seed,
          { isWeakSpotReview: true, hideFurigana: isGoldMode },
        ),
      );
    } else if (type === 'readq') {
      const rq = (unit.reading.questions || []).find((q) => q.id === targetRef);
      if (!rq) return;
      steps.push(
        buildShuffledReadingQuizStep(
          `${node.id}-ws-rq-${idx}`,
          unit,
          rq,
          node.level,
          seed,
          { isWeakSpotReview: true, hideFurigana: isGoldMode },
        ),
      );
    } else if (type === 'listen') {
      if (unit.listening.id !== targetRef) return;
      steps.push(
        buildShuffledListeningStep(
          `${node.id}-ws-lq-${idx}`,
          unit,
          node.level,
          seed,
          { isWeakSpotReview: true, hideFurigana: isGoldMode },
        ),
      );
    }
  });

  return {
    steps: steps.slice(0, 2),
    usedVocabSurfaces,
    usedBossIds,
  };
}

// =============================================================================
// 6. MAIN STEP BUILDER FOR ALL 158 COURSE NODES (NORMAL + GOLD CROWN MODE)
// =============================================================================

function selectDistinctTapMatchItems(
  primaryUnits: JlptUnit[],
  callbackUnits: JlptUnit[],
  level: JlptLevel,
  seed: string,
  excludeSurfaces?: Set<string>,
): UnitVocabItem[] {
  const primaryPool = seededShuffle(
    collectVocabPool(primaryUnits, level),
    `${seed}:prim`,
  );
  const callbackPool = seededShuffle(
    collectVocabPool(callbackUnits, level),
    `${seed}:cb`,
  );

  const picked: UnitVocabItem[] = [];
  const seenSurf = new Set<string>();
  const seenMy = new Set<string>();

  const tryTake = (pool: UnitVocabItem[], limit: number, skipExcluded: boolean) => {
    for (const item of pool) {
      if (picked.length >= limit) break;
      const sNorm = normStr(item.token.surface);
      const mNorm = normStr(item.token.my);
      if (seenSurf.has(sNorm) || seenMy.has(mNorm)) continue;
      if (skipExcluded && excludeSurfaces?.has(sNorm)) continue;
      seenSurf.add(sNorm);
      seenMy.add(mNorm);
      picked.push(item);
    }
  };

  if (callbackPool.length > 0) {
    // Cross-unit Checkpoint mix: 2 from recent units + 2 from earlier callback units
    tryTake(primaryPool, 2, true);
    tryTake(callbackPool, 4, true);
  } else if (primaryUnits.length >= 2) {
    // Checkpoint 1 (2 units): 2 from Unit 1 + 2 from Unit 2
    const u1Pool = seededShuffle(
      collectVocabPool([primaryUnits[0]], level),
      `${seed}:u1`,
    );
    const u2Pool = seededShuffle(
      collectVocabPool([primaryUnits[1]], level),
      `${seed}:u2`,
    );
    tryTake(u1Pool, 2, true);
    tryTake(u2Pool, 4, true);
  } else {
    tryTake(primaryPool, 4, true);
  }

  // Fallback fill if exclusion filtered too many items
  if (picked.length < 4) {
    tryTake(primaryPool, 4, false);
    tryTake(callbackPool, 4, false);
  }

  return picked.slice(0, 4);
}

function buildGoldRevisionSteps(
  curriculum: JlptLevelCurriculum,
  node: DuolingoCourseNode,
  sourceUnits: JlptUnit[],
  weakSpotKeys: string[],
): LessonStep[] {
  const level = curriculum.level;
  const seedBase = `${node.id}:gold:${weakSpotKeys.slice(0, 3).join(',')}`;
  const vocabPool = collectVocabPool(sourceUnits, level);
  const examplePool = collectGrammarExamplePool(sourceUnits, level);
  const primaryUnits = sourceUnits.slice(0, Math.min(2, sourceUnits.length));
  const callbackUnits = sourceUnits.slice(2);

  const steps: LessonStep[] = [];

  // 1. Adaptive Weak-Spot Active Re-Test (up to 2 active cards, hideFurigana: true)
  const ws = buildWeakSpotReviewSteps(
    node,
    sourceUnits,
    vocabPool,
    examplePool,
    weakSpotKeys,
    true,
  );
  steps.push(...ws.steps);
  const usedBossIds = new Set<string>(ws.usedBossIds);

  // 2. Ear-Only Hard Audio Match (2 cards, text hidden until Check + hideFurigana)
  const shuffledExamples = seededShuffle(examplePool, `${seedBase}:earEx`);
  const shuffledVocab = seededShuffle(vocabPool, `${seedBase}:earV`);
  if (shuffledExamples[0]) {
    steps.push(
      buildEarMatchFromExample(
        `${node.id}-gold-ear-0`,
        shuffledExamples[0],
        examplePool,
        vocabPool,
        `${seedBase}:ear0`,
        { hideFurigana: true },
      ),
    );
  }
  const secondEarVocab =
    shuffledVocab.find(
      (v) => !ws.usedVocabSurfaces.has(normStr(v.token.surface)),
    ) || shuffledVocab[0];
  if (secondEarVocab) {
    steps.push(
      buildEarMatchFromVocab(
        `${node.id}-gold-ear-1`,
        secondEarVocab,
        vocabPool,
        `${seedBase}:ear1`,
        { hideFurigana: true },
      ),
    );
  }

  // 3. Classic Duolingo 4x4 Tap-Match (hideFurigana: true)
  const tapItems = selectDistinctTapMatchItems(
    primaryUnits,
    callbackUnits,
    level,
    `${seedBase}:tap`,
  );
  if (tapItems.length === 4) {
    steps.push(
      buildTapMatchStep(`${node.id}-gold-tap`, tapItems, `${seedBase}:tap`, {
        titleMy: 'ရွှေသရဖူ စိန်ခေါ်မှု — ဂျပန်နှင့် မြန်မာ ၄ စုံ အမြန်တွဲပါ',
        hideFurigana: true,
      }),
    );
  }

  // 4. Reverse Recall (MY -> JP, hideFurigana: true)
  const recallTarget =
    shuffledVocab.find(
      (v) =>
        v !== secondEarVocab &&
        !ws.usedVocabSurfaces.has(normStr(v.token.surface)),
    ) || shuffledVocab[1] || shuffledVocab[0];
  if (recallTarget) {
    steps.push(
      buildReverseRecallFromVocab(
        `${node.id}-gold-rev-0`,
        recallTarget,
        vocabPool,
        `${seedBase}:rev0`,
        { hideFurigana: true },
      ),
    );
  }

  // 5. Trap-Spotter Hard Check
  const trapUnit = primaryUnits[0] || sourceUnits[0];
  if (trapUnit) {
    const trapBuilt = buildTrapSpotterForUnit(
      `${node.id}-gold-trap`,
      trapUnit,
      level,
      `${seedBase}:trap`,
      { excludeBossIds: usedBossIds, hideFurigana: true },
    );
    if (trapBuilt) {
      usedBossIds.add(trapBuilt.usedBossId);
      steps.push(trapBuilt.step);
    }
  }

  // 6. Shuffled Boss Quiz Challenge (2 questions, hideFurigana: true)
  const allBossItems: UnitBossItem[] = [];
  for (const unit of sourceUnits) {
    const packId = getUnitPackId(level, unit.unit_number);
    for (const q of unit.boss_quiz || []) {
      if (usedBossIds.has(q.id)) continue;
      allBossItems.push({
        unit,
        packId,
        question: q,
        weakSpotKey: makeBossWeakSpotKey(unit.id, q.id),
      });
    }
  }
  const pickedBosses = seededShuffle(allBossItems, `${seedBase}:boss`).slice(
    0,
    2,
  );
  pickedBosses.forEach((b, idx) => {
    steps.push(
      buildShuffledBossQuizStep(
        `${node.id}-gold-boss-${idx}`,
        b.unit,
        b.question,
        level,
        `${seedBase}:b${idx}`,
        { hideFurigana: true },
      ),
    );
  });

  steps.push({ id: `${node.id}-gold-celebration`, kind: 'celebration', isGoldMode: true });
  return steps;
}

export function buildStepsForCourseNode(
  curriculum: JlptLevelCurriculum,
  node: DuolingoCourseNode,
  opts?: BuildStepsOptions,
): LessonStep[] {
  const level = curriculum.level;
  const isGoldMode = Boolean(opts?.isGoldMode);
  const weakSpotKeys = opts?.weakSpotKeys || [];

  const unitByNum = new Map(curriculum.units.map((u) => [u.unit_number, u]));
  const sourceUnits: JlptUnit[] = node.sourceUnitNumbers
    .map((un) => unitByNum.get(un))
    .filter((u): u is JlptUnit => Boolean(u));

  const primaryUnit =
    sourceUnits[0] ||
    curriculum.units.find((u) => u.id === node.unitId) ||
    curriculum.units[0];

  if (!primaryUnit) {
    return [{ id: `${node.id}-celebration`, kind: 'celebration', isGoldMode }];
  }

  const effectiveSourceUnits =
    sourceUnits.length > 0 ? sourceUnits : [primaryUnit];

  // Gold Crown Hard Revision transforms ANY non-mock node into audio-first hard revision!
  if (isGoldMode && node.kind !== 'mock') {
    return buildGoldRevisionSteps(
      curriculum,
      node,
      effectiveSourceUnits,
      weakSpotKeys,
    );
  }

  const seedBase = `${node.id}:std:${weakSpotKeys.slice(0, 3).join(',')}`;
  const unitPack = getUnitPackId(level, primaryUnit.unit_number);
  const steps: LessonStep[] = [];

  // -------------------------------------------------------------------------
  // KIND 1: LEARN (Core Vocab/Kana + Contrastive Grammar + Reverse Recall + Ear Match)
  // -------------------------------------------------------------------------
  if (node.kind === 'learn') {
    const unitVocabPool = collectVocabPool([primaryUnit], level);
    const unitExamplePool = collectGrammarExamplePool([primaryUnit], level);

    // 1. Teach core Vocab / Kana (5 vowels/K-row on N5 U1-U2, 4 core words on all other units)
    const vocabTeachCount =
      level === 'N5' && primaryUnit.unit_number <= 2 ? 5 : 4;
    const teachVocabs = unitVocabPool.slice(0, vocabTeachCount);
    teachVocabs.forEach((item, idx) => {
      steps.push({
        id: `${node.id}-v-${idx}`,
        kind: 'teach-vocab',
        token: item.token,
        index: idx + 1,
        total: teachVocabs.length,
        packIds: [unitPack],
        sourceUnitNumber: primaryUnit.unit_number,
        weakSpotKey: item.weakSpotKey,
      });
    });

    // 2. Teach Contrastive Grammar (up to 2 core grammar cards)
    const grammars = (primaryUnit.grammar || []).slice(0, 2);
    grammars.forEach((card, idx) => {
      steps.push({
        id: `${node.id}-g-${card.id}`,
        kind: 'teach-grammar',
        card,
        index: idx + 1,
        total: grammars.length,
        packIds: [unitPack],
        sourceUnitNumber: primaryUnit.unit_number,
        weakSpotKey: makeGrammarWeakSpotKey(primaryUnit.id, card.id),
      });
    });

    // 3. Instant Reverse Recall (MY -> JP, 2 items from taught/unit vocab)
    const recallCandidates = seededShuffle(
      teachVocabs.length >= 2 ? teachVocabs : unitVocabPool,
      `${seedBase}:rev`,
    );
    const recallTargets = recallCandidates.slice(0, 2);
    recallTargets.forEach((target, idx) => {
      steps.push(
        buildReverseRecallFromVocab(
          `${node.id}-rev-${idx}`,
          target,
          unitVocabPool,
          `${seedBase}:rev${idx}`,
        ),
      );
    });

    // 4. Instant Ear-Only Listen Match (1 vocab item + 1 grammar example!)
    const usedRecallSurfaces = new Set(
      recallTargets.map((t) => normStr(t.token.surface)),
    );
    const earVocabTarget =
      seededShuffle(
        unitVocabPool.filter(
          (v) => !usedRecallSurfaces.has(normStr(v.token.surface)),
        ),
        `${seedBase}:earv`,
      )[0] || unitVocabPool[0];
    if (earVocabTarget) {
      steps.push(
        buildEarMatchFromVocab(
          `${node.id}-ear-v`,
          earVocabTarget,
          unitVocabPool,
          `${seedBase}:earv0`,
        ),
      );
    }

    const earExampleTarget =
      seededShuffle(unitExamplePool, `${seedBase}:earex`)[0];
    if (earExampleTarget) {
      steps.push(
        buildEarMatchFromExample(
          `${node.id}-ear-ex`,
          earExampleTarget,
          unitExamplePool,
          unitVocabPool,
          `${seedBase}:earex0`,
        ),
      );
    }

    steps.push({ id: `${node.id}-celebration`, kind: 'celebration' });
    return steps;
  }

  // -------------------------------------------------------------------------
  // KIND 2: WRITE + READ (1-2 Kana/Kanji Strokes + Reading Passage + Quizzes + Writing)
  // -------------------------------------------------------------------------
  if (node.kind === 'write_read') {
    const strokeSpecs = resolveUnitKanjiSpecs(primaryUnit, 2);
    strokeSpecs.forEach((spec, idx) => {
      steps.push({
        id: `${node.id}-k-${spec.char}-${idx}`,
        kind: 'kanji-stroke',
        spec,
        index: idx + 1,
        total: strokeSpecs.length,
        packIds: ['kanji', unitPack],
        sourceUnitNumber: primaryUnit.unit_number,
      });
    });

    const pages = splitFuriganaTokensIntoPages(
      primaryUnit.reading.text_furigana_html_safe,
    );
    pages.forEach((tokens, pageIdx) => {
      steps.push({
        id: `${node.id}-rp-${pageIdx}`,
        kind: 'reading-passage',
        titleMy: primaryUnit.reading.title_my,
        docType: primaryUnit.reading.doc_type,
        tokens,
        fullTextJa: tokens.map((t) => t.surface).join(''),
        unitTextJa: primaryUnit.reading.text_ja,
        translationMy: primaryUnit.reading.translation_my,
        pageIdx,
        totalPages: pages.length,
        packIds: [unitPack],
        sourceUnitNumber: primaryUnit.unit_number,
      });
    });

    (primaryUnit.reading.questions || []).forEach((q, idx) => {
      steps.push(
        buildShuffledReadingQuizStep(
          `${node.id}-rq-${q.id}`,
          primaryUnit,
          q,
          level,
          `${seedBase}:rq${idx}`,
        ),
      );
    });

    steps.push({
      id: `${node.id}-w-${primaryUnit.writing.id}`,
      kind: 'writing',
      task: primaryUnit.writing,
      packIds: [unitPack],
      sourceUnitNumber: primaryUnit.unit_number,
    });

    steps.push({ id: `${node.id}-celebration`, kind: 'celebration' });
    return steps;
  }

  // -------------------------------------------------------------------------
  // KIND 3: LISTEN + SPEAK (Multi-Speaker DIALOGUE + Ear-Only Match + Speaking Turn)
  // -------------------------------------------------------------------------
  if (node.kind === 'listen_speak') {
    const unitVocabPool = collectVocabPool([primaryUnit], level);
    const unitExamplePool = collectGrammarExamplePool([primaryUnit], level);

    // 1. Multi-Speaker Listening Dialogue
    steps.push(
      buildShuffledListeningStep(
        `${node.id}-l-${primaryUnit.listening.id}`,
        primaryUnit,
        level,
        `${seedBase}:lq`,
      ),
    );

    // 2. Ear-Only Audio Match (2 drills: 1 later vocab + 1 grammar example)
    const laterVocab =
      unitVocabPool.length > 4 ? unitVocabPool.slice(3) : unitVocabPool;
    const earVocab = seededShuffle(laterVocab, `${seedBase}:lsv`)[0];
    if (earVocab) {
      steps.push(
        buildEarMatchFromVocab(
          `${node.id}-ear-v`,
          earVocab,
          unitVocabPool,
          `${seedBase}:lsv0`,
        ),
      );
    }

    const earExList = seededShuffle(unitExamplePool, `${seedBase}:lsex`);
    const earEx = earExList[1] || earExList[0];
    if (earEx) {
      steps.push(
        buildEarMatchFromExample(
          `${node.id}-ear-ex`,
          earEx,
          unitExamplePool,
          unitVocabPool,
          `${seedBase}:lsex0`,
        ),
      );
    }

    // 3. Speaking / Employer Interview Turn (up to 2 turns)
    const turns = (primaryUnit.speaking.turns || []).slice(0, 2);
    turns.forEach((turn, idx) => {
      steps.push({
        id: `${node.id}-s-${idx}`,
        kind: 'speaking',
        roleplay: primaryUnit.speaking,
        turn,
        turnIndex: idx,
        totalTurns: turns.length,
        packIds: [unitPack],
        sourceUnitNumber: primaryUnit.unit_number,
      });
    });

    steps.push({ id: `${node.id}-celebration`, kind: 'celebration' });
    return steps;
  }

  // -------------------------------------------------------------------------
  // KIND 4: UNIT REVISION + BOSS (Weak-Spot + Tap-Match 4x4 + Trap-Spotter + Boss Quiz)
  // -------------------------------------------------------------------------
  if (node.kind === 'unit_revision') {
    const unitVocabPool = collectVocabPool([primaryUnit], level);
    const unitExamplePool = collectGrammarExamplePool([primaryUnit], level);

    // 1. Adaptive Weak-Spot Re-Lesson (0..2 cards prepended at start)
    const ws = buildWeakSpotReviewSteps(
      node,
      [primaryUnit],
      unitVocabPool,
      unitExamplePool,
      weakSpotKeys,
      false,
    );
    steps.push(...ws.steps);
    const usedBossIds = new Set<string>(ws.usedBossIds);

    // 2. Classic Duolingo 4x4 Tap-Match Pairs
    const tapItems = selectDistinctTapMatchItems(
      [primaryUnit],
      [],
      level,
      `${seedBase}:tap`,
    );
    if (tapItems.length === 4) {
      steps.push(
        buildTapMatchStep(`${node.id}-tap`, tapItems, `${seedBase}:tap`),
      );
    }

    // 3. Trap-Spotter Re-Lesson (L1 Trap Warning + matched 4-choice check)
    const trapBuilt = buildTrapSpotterForUnit(
      `${node.id}-trap`,
      primaryUnit,
      level,
      `${seedBase}:trap`,
      { excludeBossIds: usedBossIds },
    );
    if (trapBuilt) {
      usedBossIds.add(trapBuilt.usedBossId);
      steps.push(trapBuilt.step);
    }

    // 4. Rapid Reverse Recall on a fresh vocab item from this unit
    const tapSurfaces = new Set(tapItems.map((i) => normStr(i.token.surface)));
    const freshRecallTarget =
      seededShuffle(
        unitVocabPool.filter(
          (v) =>
            !tapSurfaces.has(normStr(v.token.surface)) &&
            !ws.usedVocabSurfaces.has(normStr(v.token.surface)),
        ),
        `${seedBase}:rev`,
      )[0] || unitVocabPool[unitVocabPool.length - 1];
    if (freshRecallTarget) {
      steps.push(
        buildReverseRecallFromVocab(
          `${node.id}-rev`,
          freshRecallTarget,
          unitVocabPool,
          `${seedBase}:rev0`,
        ),
      );
    }

    // 5. Remaining Unit Boss Quiz Questions (shuffled options)
    const remainingBosses = (primaryUnit.boss_quiz || []).filter(
      (q) => !usedBossIds.has(q.id),
    );
    const bossesToRun =
      remainingBosses.length > 0
        ? remainingBosses
        : (primaryUnit.boss_quiz || []).slice(0, 2);
    bossesToRun.forEach((bq, idx) => {
      steps.push(
        buildShuffledBossQuizStep(
          `${node.id}-boss-${bq.id}`,
          primaryUnit,
          bq,
          level,
          `${seedBase}:boss${idx}`,
        ),
      );
    });

    steps.push({ id: `${node.id}-celebration`, kind: 'celebration' });
    return steps;
  }

  // -------------------------------------------------------------------------
  // KIND 5: GOLDEN CHECKPOINT REVISION (Cross-Unit Spiral Mastery + Callbacks)
  // -------------------------------------------------------------------------
  if (node.kind === 'checkpoint') {
    const recentUnits = effectiveSourceUnits.slice(
      0,
      Math.min(2, effectiveSourceUnits.length),
    );
    const callbackUnits = effectiveSourceUnits.slice(2);
    const allVocabPool = collectVocabPool(effectiveSourceUnits, level);
    const allExamplePool = collectGrammarExamplePool(effectiveSourceUnits, level);

    // 1. Adaptive Weak-Spot Re-Lesson across ALL source units (0..2 cards)
    const ws = buildWeakSpotReviewSteps(
      node,
      effectiveSourceUnits,
      allVocabPool,
      allExamplePool,
      weakSpotKeys,
      false,
    );
    steps.push(...ws.steps);
    const usedBossIds = new Set<string>(ws.usedBossIds);

    // 2. Cross-Unit 4x4 Tap-Match Pairs (2 recent + 2 callback/partner unit)
    const tapItems = selectDistinctTapMatchItems(
      recentUnits,
      callbackUnits,
      level,
      `${seedBase}:cptap`,
    );
    if (tapItems.length === 4) {
      steps.push(
        buildTapMatchStep(`${node.id}-tap`, tapItems, `${seedBase}:cptap`, {
          titleMy: `Checkpoint ${node.checkpointIndex || 1} — ဂျပန်နှင့် မြန်မာ ၄ စုံ တွဲပါ`,
        }),
      );
    }

    // 3. Cross-Unit Ear-Only Audio Match (2 cards: 1 from recent units + 1 from partner/callback unit)
    const recentExamples = seededShuffle(
      collectGrammarExamplePool(recentUnits, level),
      `${seedBase}:cpear1`,
    );
    if (recentExamples[0]) {
      steps.push(
        buildEarMatchFromExample(
          `${node.id}-ear-0`,
          recentExamples[0],
          allExamplePool,
          allVocabPool,
          `${seedBase}:cpear0`,
        ),
      );
    }

    const secondEarUnits =
      callbackUnits.length > 0
        ? callbackUnits
        : recentUnits[1]
          ? [recentUnits[1]]
          : recentUnits;
    const secondEarVocabPool = seededShuffle(
      collectVocabPool(secondEarUnits, level),
      `${seedBase}:cpear2`,
    );
    const secondEarVocab =
      secondEarVocabPool.find(
        (v) => !ws.usedVocabSurfaces.has(normStr(v.token.surface)),
      ) || secondEarVocabPool[0];
    if (secondEarVocab) {
      steps.push(
        buildEarMatchFromVocab(
          `${node.id}-ear-1`,
          secondEarVocab,
          allVocabPool,
          `${seedBase}:cpear1b`,
        ),
      );
    }

    // 4. Cross-Unit Reverse Recall (2 cards: 1 from recent Unit A, 1 from recent Unit B / callback)
    const tapSurfSet = new Set(tapItems.map((t) => normStr(t.token.surface)));
    const recallUnitA = recentUnits[0];
    const recallUnitB = recentUnits[1] || callbackUnits[0] || recentUnits[0];

    [recallUnitA, recallUnitB].forEach((u, idx) => {
      if (!u) return;
      const uPool = seededShuffle(
        collectVocabPool([u], level),
        `${seedBase}:cprev${idx}`,
      );
      const target =
        uPool.find(
          (v) =>
            !tapSurfSet.has(normStr(v.token.surface)) &&
            !ws.usedVocabSurfaces.has(normStr(v.token.surface)),
        ) || uPool[0];
      if (target) {
        tapSurfSet.add(normStr(target.token.surface));
        steps.push(
          buildReverseRecallFromVocab(
            `${node.id}-rev-${idx}`,
            target,
            allVocabPool,
            `${seedBase}:cprev${idx}`,
          ),
        );
      }
    });

    // 5. Cross-Unit Trap-Spotter Checks (1 from recent Unit B + 1 from recent Unit A / callback)
    const trapUnits = [
      recentUnits[1] || recentUnits[0],
      callbackUnits[0] || recentUnits[0],
    ].filter((u): u is JlptUnit => Boolean(u));

    const uniqueTrapUnits: JlptUnit[] = [];
    for (const u of trapUnits) {
      if (!uniqueTrapUnits.some((x) => x.id === u.id)) {
        uniqueTrapUnits.push(u);
      }
    }

    uniqueTrapUnits.slice(0, 2).forEach((u, idx) => {
      const trapBuilt = buildTrapSpotterForUnit(
        `${node.id}-trap-${idx}`,
        u,
        level,
        `${seedBase}:cptrap${idx}`,
        { excludeBossIds: usedBossIds },
      );
      if (trapBuilt) {
        usedBossIds.add(trapBuilt.usedBossId);
        steps.push(trapBuilt.step);
      }
    });

    // 6. Cross-Unit Boss Quiz Finale (2 distinct boss questions across covered units)
    const bossCandidates: UnitBossItem[] = [];
    const bossUnitsOrder =
      callbackUnits.length > 0
        ? [recentUnits[0], callbackUnits[callbackUnits.length - 1], ...recentUnits.slice(1), ...callbackUnits]
        : effectiveSourceUnits;

    for (const u of bossUnitsOrder) {
      if (!u) continue;
      const packId = getUnitPackId(level, u.unit_number);
      const shuffledQs = seededShuffle(
        (u.boss_quiz || []).filter((q) => !usedBossIds.has(q.id)),
        `${seedBase}:cpb:${u.id}`,
      );
      if (shuffledQs[0] && !bossCandidates.some((c) => c.question.id === shuffledQs[0].id)) {
        bossCandidates.push({
          unit: u,
          packId,
          question: shuffledQs[0],
          weakSpotKey: makeBossWeakSpotKey(u.id, shuffledQs[0].id),
        });
      }
      if (bossCandidates.length >= 2) break;
    }

    bossCandidates.forEach((b, idx) => {
      steps.push(
        buildShuffledBossQuizStep(
          `${node.id}-boss-${idx}`,
          b.unit,
          b.question,
          level,
          `${seedBase}:cpboss${idx}`,
        ),
      );
    });

    steps.push({ id: `${node.id}-celebration`, kind: 'celebration' });
    return steps;
  }

  // -------------------------------------------------------------------------
  // KIND 6: MOCK FALLBACK (UI routes kind==='mock' to DuolingoMockExamPlayer)
  // -------------------------------------------------------------------------
  const mockUnits = effectiveSourceUnits.slice(0, 4);
  mockUnits.forEach((u, idx) => {
    const bq = u.boss_quiz[0];
    if (bq) {
      steps.push(
        buildShuffledBossQuizStep(
          `${node.id}-mock-b-${idx}`,
          u,
          bq,
          level,
          `${seedBase}:mb${idx}`,
        ),
      );
    }
  });
  steps.push({ id: `${node.id}-celebration`, kind: 'celebration' });
  return steps;
}

// =============================================================================
// 7. WEAK-SPOT, COMPLETION, GOLD CROWN & COURSE RECOMMENDATION HELPERS
// =============================================================================

const WEAK_SPOT_PREFIX = 'kp_jlpt_weak_spots_';
const COMPLETED_NODES_PREFIX = 'kp_jlpt_completed_nodes_';
const GOLD_NODES_PREFIX = 'kp_jlpt_gold_nodes_';
const MAX_WEAK_SPOTS_PER_LEVEL = 40;

function readStringListFromStorage(storageKey: string): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return uniqueStrings(
      parsed.filter((item): item is string => typeof item === 'string'),
    );
  } catch {
    return [];
  }
}

function writeStringListToStorage(storageKey: string, list: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {
    // ignore storage quota / private mode errors
  }
}

export function loadWeakSpots(level: JlptLevel): string[] {
  return readStringListFromStorage(`${WEAK_SPOT_PREFIX}${level}`);
}

export function recordWeakSpot(
  level: JlptLevel,
  key?: string | null,
): string[] {
  const cleanKey = normStr(key || '');
  const existing = loadWeakSpots(level);
  if (!cleanKey) return existing;
  const next = [cleanKey, ...existing.filter((k) => k !== cleanKey)].slice(
    0,
    MAX_WEAK_SPOTS_PER_LEVEL,
  );
  writeStringListToStorage(`${WEAK_SPOT_PREFIX}${level}`, next);
  return next;
}

export function clearWeakSpot(
  level: JlptLevel,
  key?: string | null,
): string[] {
  const cleanKey = normStr(key || '');
  const existing = loadWeakSpots(level);
  if (!cleanKey) return existing;
  const next = existing.filter((k) => k !== cleanKey);
  writeStringListToStorage(`${WEAK_SPOT_PREFIX}${level}`, next);
  return next;
}

export function loadCompletedNodeIds(level: JlptLevel): string[] {
  return readStringListFromStorage(`${COMPLETED_NODES_PREFIX}${level}`);
}

export function markNodeCompleted(
  level: JlptLevel,
  nodeId: string,
): string[] {
  const cleanId = normStr(nodeId);
  const existing = loadCompletedNodeIds(level);
  if (!cleanId) return existing;
  const next = uniqueStrings([...existing, cleanId]);
  writeStringListToStorage(`${COMPLETED_NODES_PREFIX}${level}`, next);
  return next;
}

export function loadGoldNodeIds(level: JlptLevel): string[] {
  return readStringListFromStorage(`${GOLD_NODES_PREFIX}${level}`);
}

export function markNodeGold(level: JlptLevel, nodeId: string): string[] {
  const cleanId = normStr(nodeId);
  const existing = loadGoldNodeIds(level);
  if (!cleanId) return existing;
  const next = uniqueStrings([...existing, cleanId]);
  writeStringListToStorage(`${GOLD_NODES_PREFIX}${level}`, next);
  return next;
}

/**
 * Merges v20 node IDs with legacy per-unit JlptLevelProgress so students upgrading
 * from v19 automatically keep credit for units/skills they already completed.
 */
export function deriveCompletedNodeIdsFromProgress(
  curriculum: JlptLevelCurriculum,
  progress?: JlptLevelProgress | null,
  storedCompletedIds?: Iterable<string>,
): Set<string> {
  const out = new Set<string>(storedCompletedIds || []);
  if (!progress) return out;

  const unitsMap = progress.units || {};
  for (const unit of curriculum.units) {
    const up = unitsMap[unit.id];
    if (!up) continue;
    if (up.completedAt) {
      out.add(`${unit.id}-learn`);
      out.add(`${unit.id}-write-read`);
      out.add(`${unit.id}-listen-speak`);
      out.add(`${unit.id}-revision`);
    } else {
      if (up.readingDone || up.writingDone) out.add(`${unit.id}-write-read`);
      if (up.listeningDone || up.speakingDone) out.add(`${unit.id}-listen-speak`);
      if (up.bossPassed) out.add(`${unit.id}-revision`);
    }
  }

  if (
    typeof progress.mockBestScore === 'number' &&
    progress.mockBestScore >= curriculum.pass_score
  ) {
    out.add(`${curriculum.level.toLowerCase()}-mock`);
  }

  // Also absorb optional cloud-persisted arrays if attached to progress payload
  const ext = progress as unknown as {
    completedNodeIds?: unknown;
  };
  if (Array.isArray(ext.completedNodeIds)) {
    for (const id of ext.completedNodeIds) {
      if (typeof id === 'string' && id) out.add(id);
    }
  }

  return out;
}

export function countCourseLessons(
  levelOrCurriculum?: JlptLevel | JlptLevelCurriculum,
): number {
  if (!levelOrCurriculum) {
    let total = 0;
    for (const lvl of JLPT_LEVEL_ORDER) {
      total += buildDuolingoCourseNodes(JLPT_CURRICULA[lvl]).length;
    }
    return total;
  }
  const curriculum =
    typeof levelOrCurriculum === 'string'
      ? JLPT_CURRICULA[levelOrCurriculum]
      : levelOrCurriculum;
  return buildDuolingoCourseNodes(curriculum).length;
}

export function countFreePreviewLessons(
  levelOrCurriculum: JlptLevel | JlptLevelCurriculum,
): number {
  const curriculum =
    typeof levelOrCurriculum === 'string'
      ? JLPT_CURRICULA[levelOrCurriculum]
      : levelOrCurriculum;
  return buildDuolingoCourseNodes(curriculum).filter((n) => n.isFreePreview)
    .length;
}

export const COURSE_LESSON_TOTALS: Record<JlptLevel | 'total', number> = {
  N5: countCourseLessons('N5'),
  N4: countCourseLessons('N4'),
  N3: countCourseLessons('N3'),
  N2: countCourseLessons('N2'),
  N1: countCourseLessons('N1'),
  total: countCourseLessons(),
};

export function getNextRecommendedNode(
  nodes: DuolingoCourseNode[],
  completedNodeIds: Iterable<string>,
  levelOwned: boolean,
): DuolingoCourseNode {
  const completed =
    completedNodeIds instanceof Set
      ? completedNodeIds
      : new Set(completedNodeIds);

  // 1. First uncompleted unlocked lesson along the path
  for (const node of nodes) {
    const unlocked = node.isFreePreview || levelOwned;
    if (unlocked && !completed.has(node.id)) {
      return node;
    }
  }

  // 2. If all free preview lessons are complete for a non-paying user, point to next locked lesson
  if (!levelOwned) {
    const firstLocked = nodes.find(
      (n) => !n.isFreePreview && n.kind !== 'mock',
    );
    if (firstLocked) return firstLocked;
  }

  // 3. Otherwise (all nodes mastered), return Mock or the first node
  const mockNode = nodes.find((n) => n.kind === 'mock');
  return mockNode || nodes[0];
}

export function findCourseNodeForSkill(
  nodes: DuolingoCourseNode[],
  skill: 'reading' | 'writing' | 'listening' | 'speaking',
  completedNodeIds: Iterable<string>,
  levelOwned: boolean,
): DuolingoCourseNode {
  const targetKind: DuolingoCourseNodeKind =
    skill === 'reading' || skill === 'writing' ? 'write_read' : 'listen_speak';
  const completed =
    completedNodeIds instanceof Set
      ? completedNodeIds
      : new Set(completedNodeIds);

  const firstUncompleted = nodes.find(
    (n) =>
      n.kind === targetKind &&
      (n.isFreePreview || levelOwned) &&
      !completed.has(n.id),
  );
  if (firstUncompleted) return firstUncompleted;

  const firstUnlocked = nodes.find(
    (n) => n.kind === targetKind && (n.isFreePreview || levelOwned),
  );
  return firstUnlocked || nodes[0];
}
