import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  GraduationCap,
  Lock,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  BookOpen,
  Headphones,
  Mic,
  ClipboardCheck,
  Clock,
  Sparkles,
  ChevronRight,
  RotateCcw,
  Play,
  Square,
  Loader2,
  ShieldAlert,
  Award,
  Layers,
  Eye,
  EyeOff,
  Crown,
  Keyboard,
  Trophy,
  Compass,
  Lightbulb,
  AlertTriangle,
  Star,
  PenTool,
  Shield,
  Repeat,
  Flame,
} from 'lucide-react';
import type {
  FuriganaToken,
  JlptLevel,
  JlptLevelCurriculum,
  JlptLevelProgress,
  JlptMistakeItem,
  JlptUnitProgress,
  KanjiStrokeSpec,
  ListeningExercise,
  PlacementQuestion,
  TimedMockQuestion,
} from '../data/jlptTypes';
import {
  JLPT_CURRICULA,
  JLPT_LEVEL_ORDER,
  JLPT_LEVEL_TO_TRACK,
  PLACEMENT_TEST_QUESTIONS,
  buildInitialFsrsDeck,
  evaluatePlacementTest,
  type PlacementEvaluationResult,
} from '../data/jlptRegistry';
import {
  LESSON_STEP_LABELS_MY,
  buildDuolingoCourseNodes,
  buildStepsForCourseNode,
  clearWeakSpot,
  deriveCompletedNodeIdsFromProgress,
  findCourseNodeForSkill,
  getNextRecommendedNode,
  isKanaOnlyChar,
  loadCompletedNodeIds,
  loadGoldNodeIds,
  loadWeakSpots,
  markNodeCompleted,
  markNodeGold,
  recordWeakSpot,
  type DuolingoCourseNode,
  type LessonStep,
  type TapMatchPair,
} from '../data/jlptLessonEngine';
import {
  API_BASE,
  fetchJlptProgress,
  gradeJlptWriting,
  hasTrackAccess,
  saveJlptProgress,
  sendSenseiChatTurn,
  type JlptWritingGradeResult,
  type SenseiChatHistoryItem,
  type SenseiChatTurnResult,
  type StudentProfile,
} from '../lib/api';
import {
  startKeigoVoiceSession,
  transcribeJapaneseAudio,
  type KeigoVoiceSession,
  type VoiceErrorInfo,
} from '../lib/speech';
import {
  audioKey,
  ensureJlptPackLoaded,
  getJlptAudioState,
  getUnitPackId,
  hasJapaneseText,
  isJlptClipLoaded,
  playJlptBurmese,
  playJlptJapanese,
  playJlptSequence,
  preloadJlptAudioPack,
  stopAllJlptAudio,
  subscribeJlptAudioState,
  unlockJlptAudio,
  type JlptAudioState,
} from '../lib/jlptAudio';
import {
  playClick,
  playCorrect,
  playLevelUp,
  playWrong,
  playXpSparkle,
} from '../lib/gameAudio';
import {
  JlptStrokeCanvas,
  type StrokeCanvasGradeSummary,
} from './JlptStrokeCanvas';

export type JlptAcademySkillTab =
  | 'overview'
  | 'reading'
  | 'writing'
  | 'listening'
  | 'speaking'
  | 'mock'
  | 'placement';

export interface JlptAcademyModalProps {
  isOpen: boolean;
  initialLevel?: JlptLevel;
  initialSkill?: JlptAcademySkillTab;
  initialNodeId?: string;
  student?: StudentProfile | null;
  onClose: () => void;
  onOpenUpgrade: (
    trackCode: 'jlpt_n5' | 'jlpt_n4' | 'jlpt_n3' | 'jlpt_n2' | 'jlpt_n1' | 'all_access',
  ) => void;
  onRewardEarned?: (xp: number, coins: number) => void;
}

type ModalScreen =
  | { kind: 'path' }
  | {
      kind: 'lesson';
      nodeId: string;
      isGoldMode: boolean;
      openedDirectly: boolean;
    }
  | { kind: 'mock'; openedDirectly: boolean }
  | { kind: 'placement'; openedDirectly: boolean };

interface StepFeedbackState {
  status: 'correct' | 'wrong';
  headlineMy: string;
  detailMy: string;
  burmeseAudioText?: string;
  secondaryJa?: string;
  scorePct?: number;
  allowRetryInPlace?: boolean;
}

const TEACHER_VOICE_STORAGE_KEY = 'kp_jlpt_teacher_voice';

function readTeacherVoicePref(): boolean {
  try {
    const raw = localStorage.getItem(TEACHER_VOICE_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

function writeTeacherVoicePref(on: boolean): void {
  try {
    localStorage.setItem(TEACHER_VOICE_STORAGE_KEY, on ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function useJlptAudioState(): JlptAudioState {
  const [audioState, setAudioState] = useState<JlptAudioState>(() =>
    getJlptAudioState(),
  );
  useEffect(() => {
    return subscribeJlptAudioState(setAudioState);
  }, []);
  return audioState;
}

const TeacherVoiceToggleButton: React.FC<{
  teacherVoiceOn: boolean;
  isSpeakingMy?: boolean;
  onToggle: () => void;
}> = ({ teacherVoiceOn, isSpeakingMy = false, onToggle }) => (
  <button
    type="button"
    data-testid="jlpt-teacher-voice-toggle"
    aria-pressed={teacherVoiceOn}
    aria-label={
      teacherVoiceOn
        ? 'Turn off Burmese teacher voice'
        : 'Turn on Burmese teacher voice'
    }
    onClick={onToggle}
    className={`h-8 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
      teacherVoiceOn
        ? isSpeakingMy
          ? 'bg-[#18382E] border-[#4CE0B3] text-[#8AF5D5] shadow-[0_0_14px_rgba(40,194,149,0.5)]'
          : 'bg-[#132A23] border-[#28C295]/70 text-[#6EE7C8] shadow-[0_0_10px_rgba(40,194,149,0.28)]'
        : 'bg-[#1B1E27] border-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC]'
    }`}
  >
    {teacherVoiceOn ? (
      <Volume2 className="w-3.5 h-3.5 text-[#28C295] shrink-0" strokeWidth={2.4} />
    ) : (
      <VolumeX className="w-3.5 h-3.5 text-[#6E6C67] shrink-0" strokeWidth={2.4} />
    )}
    <span className="font-my-heading leading-none">ဆရာမ</span>
  </button>
);

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const ZERO_BARS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const MOCK_DURATION_SEC = 15 * 60;

const SECTION_LABELS_MY: Record<'language' | 'reading' | 'listening', string> = {
  language: '文字・語彙・文法',
  reading: '読解 (Reading)',
  listening: '聴解 (Listening)',
};

// Iconic Duolingo sinusoidal S-curve horizontal offsets (px)
// Odd units weave right, even units weave left, Checkpoints & Mock anchor center
const ODD_UNIT_OFFSETS = [0, 52, 68, 30];
const EVEN_UNIT_OFFSETS = [-24, -64, -62, -20];
const PATH_STAGE_WIDTH = 340;
const PATH_CENTER_X = PATH_STAGE_WIDTH / 2;

interface LevelChapterTheme {
  stepNum: number;
  eyebrow: string;
  ladderTag: string;
  titleMy: string;
  subtitleMy: string;
  bannerGradient: string;
  bannerLipHex: string;
  bannerBorderHex: string;
  ctaStyle: 'gold' | 'jade';
  nodeFrom: string;
  nodeTo: string;
  nodeLip: string;
  nodeBorder: string;
  pathStroke: string;
  emblemJa: string;
}

const LEVEL_CHAPTER_THEMES: Record<JlptLevel, LevelChapterTheme> = {
  N5: {
    stepNum: 1,
    eyebrow: 'STEP 1 · 0% → N5',
    ladderTag: '0% အစ',
    titleMy: 'ဂျပန်စာ လုံးဝမသိသေးသူများအတွက် (0% → N5)',
    subtitleMy: 'အက္ခရာ あ い う え お မှစပြီး အဆင့်ဆင့် အလိုအလျောက်သင်ပေးမည်',
    bannerGradient: 'linear-gradient(135deg, #22B588 0%, #158462 100%)',
    bannerLipHex: '#0E5942',
    bannerBorderHex: 'rgba(123, 240, 204, 0.42)',
    ctaStyle: 'gold',
    nodeFrom: '#34D8A7',
    nodeTo: '#1FA57C',
    nodeLip: '#12694E',
    nodeBorder: '#8AF5D5',
    pathStroke: '#28C295',
    emblemJa: 'あ',
  },
  N4: {
    stepNum: 2,
    eyebrow: 'STEP 2 · N5 → N4',
    ladderTag: 'အခြေခံ',
    titleMy: 'နေ့စဉ်စကားပြောနှင့် SSW အခြေခံ (N4)',
    subtitleMy: 'လုပ်ငန်းခွင် ဝါကျတည်ဆောက်ပုံ၊ စာဖတ်နှင့် ယဉ်ကျေးစကားပြော အဆင့်မြှင့်',
    bannerGradient: 'linear-gradient(135deg, #1694B5 0%, #0E6A85 100%)',
    bannerLipHex: '#084457',
    bannerBorderHex: 'rgba(125, 211, 252, 0.4)',
    ctaStyle: 'gold',
    nodeFrom: '#38BDF8',
    nodeTo: '#0E87BA',
    nodeLip: '#09577A',
    nodeBorder: '#BAE6FD',
    pathStroke: '#38BDF8',
    emblemJa: '話',
  },
  N3: {
    stepNum: 3,
    eyebrow: 'STEP 3 · N4 → N3',
    ladderTag: 'အလယ်',
    titleMy: 'လုပ်ငန်းခွင် ကျွမ်းကျင်အဆင့် (N3)',
    subtitleMy: 'ဂျပန်အလုပ်ခွင် အစီရင်ခံစာ၊ စည်းကမ်းချက်နှင့် သဘာဝကျကျ စကားပြော',
    bannerGradient: 'linear-gradient(135deg, #D14E84 0%, #9E305F 100%)',
    bannerLipHex: '#661B3B',
    bannerBorderHex: 'rgba(249, 168, 212, 0.4)',
    ctaStyle: 'gold',
    nodeFrom: '#F472B6',
    nodeTo: '#C43D7A',
    nodeLip: '#82214D',
    nodeBorder: '#FBCFE8',
    pathStroke: '#F472B6',
    emblemJa: '働',
  },
  N2: {
    stepNum: 4,
    eyebrow: 'STEP 4 · N3 → N2',
    ladderTag: 'အဆင့်မြင့်',
    titleMy: 'စီးပွားရေးနှင့် ရုံးသုံးကျွမ်းကျင် (N2)',
    subtitleMy: 'Keigo ယဉ်ကျေးမှု၊ အစည်းအဝေးနှင့် စီးပွားရေးစာပေ အဆင့်မြင့်သင်ခန်းစာ',
    bannerGradient: 'linear-gradient(135deg, #7C5CE0 0%, #563AA8 100%)',
    bannerLipHex: '#362073',
    bannerBorderHex: 'rgba(196, 181, 253, 0.42)',
    ctaStyle: 'gold',
    nodeFrom: '#A78BFA',
    nodeTo: '#7451D6',
    nodeLip: '#4B2E9E',
    nodeBorder: '#DDD6FE',
    pathStroke: '#A78BFA',
    emblemJa: '敬',
  },
  N1: {
    stepNum: 5,
    eyebrow: 'STEP 5 · N2 → N1 EXPERT',
    ladderTag: 'Expert',
    titleMy: 'ဂျပန်စာ ကျွမ်းကျင်ပညာရှင် (N1 Expert)',
    subtitleMy: 'အဆင့်မြင့် ဥပဒေ・စီးပွားရေးစာပေ၊ အင်တာဗျူးနှင့် ကျွမ်းကျင်အဆင့် စာမေးပွဲ',
    bannerGradient: 'linear-gradient(135deg, #D69628 0%, #A16911 100%)',
    bannerLipHex: '#694207',
    bannerBorderHex: 'rgba(253, 230, 138, 0.45)',
    ctaStyle: 'jade',
    nodeFrom: '#F7C663',
    nodeTo: '#CF8D1E',
    nodeLip: '#8C5B0D',
    nodeBorder: '#FDE68A',
    pathStroke: '#F0B44C',
    emblemJa: '極',
  },
};

const KANA_SOUND_MAP: Record<string, string> = {
  あ: 'a (အ)',
  い: 'i (အီ)',
  う: 'u (အူ)',
  え: 'e (အဲ)',
  お: 'o (အို)',
  か: 'ka (ခ)',
  き: 'ki (ခိ)',
  く: 'ku (ခု)',
  け: 'ke (ခဲ)',
  こ: 'ko (ခို)',
  さ: 'sa (ဆ)',
  し: 'shi (ရှိ)',
  す: 'su (ဆု)',
  せ: 'se (ဆဲ)',
  そ: 'so (ဆို)',
  た: 'ta (တ)',
  ち: 'chi (ချိ)',
  つ: 'tsu (တ်စု)',
  て: 'te (တဲ)',
  と: 'to (တို)',
  な: 'na (န)',
  に: 'ni (နိ)',
  ぬ: 'nu (နု)',
  ね: 'ne (နဲ)',
  の: 'no (နို)',
  は: 'ha (ဟ)',
  ひ: 'hi (ဟိ)',
  ふ: 'fu (ဖု)',
  へ: 'he (ဟဲ)',
  ほ: 'ho (ဟို)',
  ま: 'ma (မ)',
  み: 'mi (မိ)',
  む: 'mu (မု)',
  め: 'me (မဲ)',
  も: 'mo (မို)',
  や: 'ya (ယ)',
  ゆ: 'yu (ယု)',
  よ: 'yo (ယို)',
  ら: 'ra (ရ)',
  り: 'ri (ရိ)',
  る: 'ru (ရု)',
  れ: 're (ရဲ)',
  ろ: 'ro (ရို)',
  わ: 'wa (ဝ)',
  を: 'o / wo (အို)',
  ん: 'n (အန်)',
  ア: 'a (အ)',
  イ: 'i (အီ)',
  ウ: 'u (အူ)',
  エ: 'e (အဲ)',
  オ: 'o (အို)',
  カ: 'ka (ခ)',
  キ: 'ki (ခိ)',
  ク: 'ku (ခု)',
  ケ: 'ke (ခဲ)',
  コ: 'ko (ခို)',
  ン: 'n (အန်)',
};

function getKanaSoundDisplay(spec: KanjiStrokeSpec): string {
  const mapped = KANA_SOUND_MAP[spec.char];
  if (mapped) return mapped;
  return conciseText(spec.meaning_my || spec.kunyomi || spec.onyomi || spec.char, 28);
}

type PersistedJlptLevelProgress = JlptLevelProgress & {
  completedNodeIds?: string[];
  goldNodeIds?: string[];
};

function createEmptyLevelProgress(level: JlptLevel): PersistedJlptLevelProgress {
  return {
    level,
    units: {},
    fsrsDeck: buildInitialFsrsDeck(level),
    mistakes: [],
    completedNodeIds: [],
    goldNodeIds: [],
    updatedAt: Date.now(),
  };
}

function hydrateLevelProgress(
  level: JlptLevel,
  raw?: Record<string, unknown> | null,
): PersistedJlptLevelProgress {
  const base = createEmptyLevelProgress(level);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<PersistedJlptLevelProgress>;
  const existingDeck =
    r.fsrsDeck && typeof r.fsrsDeck === 'object' ? r.fsrsDeck : {};
  const mergedDeck =
    Object.keys(existingDeck).length > 0 ? existingDeck : base.fsrsDeck;
  const completedNodeIds = Array.isArray(r.completedNodeIds)
    ? r.completedNodeIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];
  const goldNodeIds = Array.isArray(r.goldNodeIds)
    ? r.goldNodeIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];
  return {
    level,
    units: r.units && typeof r.units === 'object' ? r.units : {},
    mockBestScore:
      typeof r.mockBestScore === 'number' ? r.mockBestScore : undefined,
    mockSections: r.mockSections,
    fsrsDeck: mergedDeck,
    mistakes: Array.isArray(r.mistakes) ? r.mistakes : [],
    completedNodeIds,
    goldNodeIds,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

function readAllStoredCompletedNodes(): Record<JlptLevel, string[]> {
  return {
    N5: loadCompletedNodeIds('N5'),
    N4: loadCompletedNodeIds('N4'),
    N3: loadCompletedNodeIds('N3'),
    N2: loadCompletedNodeIds('N2'),
    N1: loadCompletedNodeIds('N1'),
  };
}

function readAllStoredGoldNodes(): Record<JlptLevel, string[]> {
  return {
    N5: loadGoldNodeIds('N5'),
    N4: loadGoldNodeIds('N4'),
    N3: loadGoldNodeIds('N3'),
    N2: loadGoldNodeIds('N2'),
    N1: loadGoldNodeIds('N1'),
  };
}

function mergeUniqueIds(...lists: Array<Iterable<string> | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    if (!list) continue;
    for (const id of list) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function speakJapaneseWithPitch(
  text: string,
  rate: number,
  pitch: number,
  onEnd?: () => void,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = Math.max(0.55, Math.min(1.4, rate));
    utter.pitch = Math.max(0.7, Math.min(1.3, pitch));
    const voices = window.speechSynthesis.getVoices();
    const jaVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
    const preferred =
      jaVoices.find((v) =>
        /google|kyoko|o-ren|haruka|nanami|ayumi|natural/i.test(v.name),
      ) || jaVoices[0];
    if (preferred) utter.voice = preferred;
    if (onEnd) {
      utter.onend = onEnd;
      utter.onerror = onEnd;
    }
    window.speechSynthesis.speak(utter);
  } catch {
    onEnd?.();
  }
}

function localGradeWritingFallback(
  text: string,
  requiredPatterns: string[],
  modelAnswerJa: string,
): JlptWritingGradeResult {
  const clean = text.trim();
  const jpChars =
    clean.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || [];
  if (jpChars.length < 4) {
    return {
      score: 18,
      passed: false,
      grammar_score: 18,
      naturalness_score: 18,
      politeness_score: 18,
      feedback_my:
        'ဂျပန်ဝါကျ တိုနေပါသည်။ အပေါ်က အကြံပြုစကားစုများနှိပ်၍ ဂျပန်ဝါကျပြည့်အောင် ရေးပါ။',
      feedback_en: 'Write a full Japanese sentence using the target patterns.',
      corrected_ja: modelAnswerJa,
      key_fix_my: `ထည့်သင့်သောပုံစံ - ${requiredPatterns.slice(0, 3).join(' / ')}`,
      graded_by: 'local-rubric',
    };
  }

  let patternHits = 0;
  for (const pat of requiredPatterns) {
    const core = pat.replace(/[〜～・（）()]/g, '').trim();
    if (core && clean.includes(core)) patternHits += 1;
  }
  const hasPolite =
    /(ます|ました|ません|です|でした|いたします|ございます|ください|よろしく|お願い)/.test(
      clean,
    );
  const patternRatio =
    requiredPatterns.length > 0 ? patternHits / requiredPatterns.length : 0.7;
  const lenRatio = Math.min(
    1,
    jpChars.length / Math.max(12, modelAnswerJa.length * 0.55),
  );
  const grammarScore = Math.round(48 + patternRatio * 40 + lenRatio * 10);
  const politenessScore = hasPolite
    ? Math.min(96, 76 + Math.round(patternRatio * 18))
    : 48;
  const naturalnessScore = Math.round(52 + lenRatio * 26 + patternRatio * 18);
  const total = Math.max(
    25,
    Math.min(
      98,
      Math.round(
        grammarScore * 0.4 + naturalnessScore * 0.3 + politenessScore * 0.3,
      ),
    ),
  );
  const passed = total >= 65;

  return {
    score: total,
    passed,
    grammar_score: Math.min(100, grammarScore),
    naturalness_score: Math.min(100, naturalnessScore),
    politeness_score: Math.min(100, politenessScore),
    feedback_my: passed
      ? 'ကောင်းမွန်စွာ ရေးသားနိုင်ပါသည်။ ဂျပန်လုပ်ငန်းခွင်သုံး စံပြအဖြေနှင့် နှိုင်းယှဉ်မှတ်သားပါ။'
      : 'သတ်မှတ်ထားသော သဒ္ဒါပုံစံနှင့် です・ます ယဉ်ကျေးအဆုံးသတ်ကို ဖြည့်စွက်ပါ။',
    feedback_en: passed
      ? 'Strong workplace Japanese composition.'
      : 'Add the required patterns and polite endings.',
    corrected_ja: modelAnswerJa,
    key_fix_my:
      patternHits < requiredPatterns.length
        ? `ထည့်သင့်သောပုံစံ - ${requiredPatterns.slice(0, 3).join(' / ')}`
        : 'အဓိကသဒ္ဒါပုံစံ ပါဝင်ပြီးဖြစ်ပါသည်။',
    graded_by: 'local-rubric',
  };
}

function localSenseiTurnFallback(
  userText: string,
  expectedMarkers: string[],
  modelReplyJa: string,
  kanaOnly = false,
): SenseiChatTurnResult {
  const clean = userText.trim();
  const jpCount = (
    clean.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || []
  ).length;
  if (jpCount < 3) {
    return {
      reply_ja: kanaOnly
        ? 'もう いちど、にほんご で はなして ください。'
        : 'もう一度、日本語でお答えいただけますか。',
      reply_reading: 'もういちど、にほんごでおこたえいただけますか。',
      reply_my: 'ကျေးဇူးပြု၍ ဂျပန်လို နောက်တစ်ကြိမ် ထပ်ဖြေပေးပါ။',
      coaching_my: 'မိုက်ခရိုဖုန်းဖြင့် ဂျပန်ဝါကျပြောပါ သို့မဟုတ် စာရိုက်ဖြေဆိုပါ။',
      score: 22,
      passed_turn: false,
      next_hint_my: `အကြံပြု - ${expectedMarkers.slice(0, 3).join(' / ')}`,
      graded_by: 'local-sensei',
    };
  }
  let hits = 0;
  for (const m of expectedMarkers) {
    if (m && clean.includes(m)) hits += 1;
  }
  const hasPolite =
    /(ます|ました|です|でした|いたします|ございます|ください|よろしく|お願い)/.test(
      clean,
    );
  const markerRatio =
    expectedMarkers.length > 0 ? hits / expectedMarkers.length : 0.7;
  const score = Math.max(
    40,
    Math.min(
      96,
      Math.round(
        46 + markerRatio * 32 + (hasPolite ? 14 : 0) + Math.min(8, jpCount / 3),
      ),
    ),
  );
  const passed = score >= 62;

  return {
    reply_ja: passed
      ? kanaOnly
        ? 'ありがとうございます。とても じょうず です。'
        : 'ありがとうございます。とても丁寧に伝わりました。'
      : modelReplyJa,
    reply_reading: '',
    reply_my: passed
      ? 'ကျေးဇူးတင်ပါတယ်။ အလွန်ယဉ်ကျေးပြီး ရှင်းလင်းပါတယ်။'
      : 'ပိုမိုယဉ်ကျေးသော စံပြအဖြေအတိုင်း ထပ်မံလေ့ကျင့်ကြည့်ပါ။',
    coaching_my: passed
      ? 'လုပ်ငန်းခွင်အခြေအနေနှင့် ကိုက်ညီပြီး ယဉ်ကျေးစွာ ပြန်ဖြေနိုင်ပါသည်။'
      : `ထည့်ပြောသင့်သော စကားစု - ${expectedMarkers.slice(0, 3).join(' / ')}`,
    score,
    passed_turn: passed,
    next_hint_my: '',
    graded_by: 'local-sensei',
  };
}

function formatClock(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function conciseText(text: string, maxChars: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  let end = Math.max(1, maxChars - 1);
  // Avoid cutting Myanmar combining vowel/medial/tone marks
  while (
    end > 1 &&
    /[\u102B-\u103F\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D]/.test(
      clean[end],
    )
  ) {
    end -= 1;
  }
  return `${clean.slice(0, end).trimEnd()}…`;
}

// =============================================================================
// MAIN DUOLINGO FULL-SCREEN JLPT ACADEMY MODAL
// =============================================================================

export const JlptAcademyModal: React.FC<JlptAcademyModalProps> = ({
  isOpen,
  initialLevel = 'N5',
  initialSkill = 'overview',
  initialNodeId,
  student,
  onClose,
  onOpenUpgrade,
  onRewardEarned,
}) => {
  const [activeLevel, setActiveLevel] = useState<JlptLevel>(initialLevel);
  const [screen, setScreen] = useState<ModalScreen>({ kind: 'path' });
  const [selectedCompletedNodeId, setSelectedCompletedNodeId] = useState<
    string | null
  >(null);
  const [teacherVoiceOn, setTeacherVoiceOn] = useState<boolean>(() =>
    readTeacherVoicePref(),
  );
  const pathScrollRef = useRef<HTMLElement | null>(null);

  const courseNodesByLevel = useMemo<Record<JlptLevel, DuolingoCourseNode[]>>(
    () => ({
      N5: buildDuolingoCourseNodes(JLPT_CURRICULA.N5),
      N4: buildDuolingoCourseNodes(JLPT_CURRICULA.N4),
      N3: buildDuolingoCourseNodes(JLPT_CURRICULA.N3),
      N2: buildDuolingoCourseNodes(JLPT_CURRICULA.N2),
      N1: buildDuolingoCourseNodes(JLPT_CURRICULA.N1),
    }),
    [],
  );

  const handleToggleTeacherVoice = useCallback(() => {
    playClick();
    setTeacherVoiceOn((prev) => {
      const next = !prev;
      writeTeacherVoicePref(next);
      if (next) {
        unlockJlptAudio();
      } else {
        stopAllJlptAudio();
      }
      return next;
    });
  }, []);

  const [progressByLevel, setProgressByLevel] = useState<
    Record<JlptLevel, PersistedJlptLevelProgress>
  >(() => ({
    N5: createEmptyLevelProgress('N5'),
    N4: createEmptyLevelProgress('N4'),
    N3: createEmptyLevelProgress('N3'),
    N2: createEmptyLevelProgress('N2'),
    N1: createEmptyLevelProgress('N1'),
  }));

  const [completedNodesByLevel, setCompletedNodesByLevel] = useState<
    Record<JlptLevel, string[]>
  >(() => readAllStoredCompletedNodes());

  const [goldNodesByLevel, setGoldNodesByLevel] = useState<
    Record<JlptLevel, string[]>
  >(() => readAllStoredGoldNodes());

  const progressRef = useRef(progressByLevel);
  progressRef.current = progressByLevel;
  const completedNodesRef = useRef(completedNodesByLevel);
  completedNodesRef.current = completedNodesByLevel;
  const goldNodesRef = useRef(goldNodesByLevel);
  goldNodesRef.current = goldNodesByLevel;
  const studentRef = useRef(student);
  studentRef.current = student;

  // Refresh localStorage completed/gold nodes & hydrate cloud progress whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setCompletedNodesByLevel(readAllStoredCompletedNodes());
    setGoldNodesByLevel(readAllStoredGoldNodes());
    setSelectedCompletedNodeId(null);

    let cancelled = false;
    void fetchJlptProgress(undefined, student?.phone).then((res) => {
      if (cancelled || !res.ok) return;
      const hydratedByLevel: Partial<
        Record<JlptLevel, PersistedJlptLevelProgress>
      > = {};
      for (const lvl of JLPT_LEVEL_ORDER) {
        if (res.progress[lvl]) {
          hydratedByLevel[lvl] = hydrateLevelProgress(lvl, res.progress[lvl]);
        }
      }
      setProgressByLevel((prev) => ({ ...prev, ...hydratedByLevel }));

      setCompletedNodesByLevel((prev) => {
        const next = { ...prev };
        for (const lvl of JLPT_LEVEL_ORDER) {
          const cloudIds = hydratedByLevel[lvl]?.completedNodeIds || [];
          if (cloudIds.length > 0) {
            const merged = mergeUniqueIds(prev[lvl], cloudIds);
            next[lvl] = merged;
            for (const id of cloudIds) markNodeCompleted(lvl, id);
          }
        }
        return next;
      });

      setGoldNodesByLevel((prev) => {
        const next = { ...prev };
        for (const lvl of JLPT_LEVEL_ORDER) {
          const cloudGold = hydratedByLevel[lvl]?.goldNodeIds || [];
          if (cloudGold.length > 0) {
            const merged = mergeUniqueIds(prev[lvl], cloudGold);
            next[lvl] = merged;
            for (const id of cloudGold) markNodeGold(lvl, id);
          }
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, student?.phone]);

  // Auto-Guided Entry whenever modal opens with initialLevel / initialSkill
  useEffect(() => {
    if (!isOpen) {
      stopAllJlptAudio();
      return;
    }
    setActiveLevel(initialLevel);
    setSelectedCompletedNodeId(null);
    const curr = JLPT_CURRICULA[initialLevel];
    const nodes = courseNodesByLevel[initialLevel];
    const owned = hasTrackAccess(
      studentRef.current,
      JLPT_LEVEL_TO_TRACK[initialLevel],
    );
    const lvlProg = progressRef.current[initialLevel];
    const storedCompleted = loadCompletedNodeIds(initialLevel);
    const completedSet = deriveCompletedNodeIdsFromProgress(
      curr,
      lvlProg,
      storedCompleted,
    );

    if (initialNodeId) {
      const exactNode = nodes.find((n) => n.id === initialNodeId) || nodes[0];
      if (exactNode) {
        void Promise.all(
          exactNode.packIds.map((p) => preloadJlptAudioPack(p)),
        );
        setScreen({
          kind: 'lesson',
          nodeId: exactNode.id,
          isGoldMode: false,
          openedDirectly: false,
        });
      } else {
        setScreen({ kind: 'path' });
      }
    } else if (
      initialSkill === 'reading' ||
      initialSkill === 'writing' ||
      initialSkill === 'listening' ||
      initialSkill === 'speaking'
    ) {
      const targetNode = findCourseNodeForSkill(
        nodes,
        initialSkill,
        completedSet,
        owned,
      );
      void Promise.all(
        targetNode.packIds.map((p) => preloadJlptAudioPack(p)),
      );
      setScreen({
        kind: 'lesson',
        nodeId: targetNode.id,
        isGoldMode: false,
        openedDirectly: true,
      });
    } else if (initialSkill === 'mock') {
      void preloadJlptAudioPack(getUnitPackId(initialLevel, 'mock'));
      setScreen({ kind: 'mock', openedDirectly: true });
    } else if (initialSkill === 'placement') {
      void preloadJlptAudioPack('placement');
      setScreen({ kind: 'placement', openedDirectly: true });
    } else {
      setScreen({ kind: 'path' });
    }
  }, [isOpen, initialLevel, initialSkill, initialNodeId, courseNodesByLevel]);

  // Escape key exits cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedCompletedNodeId) {
        setSelectedCompletedNodeId(null);
        return;
      }
      stopAllJlptAudio();
      if (screen.kind === 'path') {
        onClose();
      } else if (screen.openedDirectly) {
        onClose();
      } else {
        setScreen({ kind: 'path' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, screen, selectedCompletedNodeId]);

  const updateLevelProgress = useCallback(
    (
      level: JlptLevel,
      updater: (prev: PersistedJlptLevelProgress) => PersistedJlptLevelProgress,
    ) => {
      setProgressByLevel((prevAll) => {
        const current = prevAll[level] || createEmptyLevelProgress(level);
        const updated: PersistedJlptLevelProgress = {
          ...updater(current),
          level,
          updatedAt: Date.now(),
        };
        void saveJlptProgress(
          level,
          updated as unknown as Record<string, unknown>,
          student?.phone,
        );
        return { ...prevAll, [level]: updated };
      });
    },
    [student?.phone],
  );

  const updateUnitProgress = useCallback(
    (
      level: JlptLevel,
      unitId: string,
      updater: (prev: JlptUnitProgress) => JlptUnitProgress,
    ) => {
      updateLevelProgress(level, (lvlPrev) => {
        const uPrev = lvlPrev.units[unitId] || {};
        const uNext = updater(uPrev);
        if (
          uNext.readingDone &&
          uNext.writingDone &&
          uNext.listeningDone &&
          uNext.speakingDone &&
          !uNext.completedAt
        ) {
          uNext.completedAt = Date.now();
        }
        return {
          ...lvlPrev,
          units: {
            ...lvlPrev.units,
            [unitId]: uNext,
          },
        };
      });
    },
    [updateLevelProgress],
  );

  const addMistakes = useCallback(
    (level: JlptLevel, items: JlptMistakeItem[]) => {
      if (items.length === 0) return;
      updateLevelProgress(level, (prev) => {
        const byId = new Map((prev.mistakes || []).map((m) => [m.id, m]));
        for (const it of items) byId.set(it.id, it);
        return {
          ...prev,
          mistakes: Array.from(byId.values()).slice(-30),
        };
      });
    },
    [updateLevelProgress],
  );

  const recordCourseNodeOutcome = useCallback(
    (
      level: JlptLevel,
      node: DuolingoCourseNode,
      opts: {
        isGoldMode: boolean;
        accuracyPct: number;
        missed: JlptMistakeItem[];
      },
    ) => {
      const nextCompleted = markNodeCompleted(level, node.id);
      const nextGold = opts.isGoldMode
        ? markNodeGold(level, node.id)
        : loadGoldNodeIds(level);

      setCompletedNodesByLevel((prev) => ({
        ...prev,
        [level]: mergeUniqueIds(prev[level], nextCompleted),
      }));
      if (opts.isGoldMode) {
        setGoldNodesByLevel((prev) => ({
          ...prev,
          [level]: mergeUniqueIds(prev[level], nextGold),
        }));
      }

      const mergedCompletedForSave = mergeUniqueIds(
        completedNodesRef.current[level],
        nextCompleted,
      );
      const mergedGoldForSave = mergeUniqueIds(
        goldNodesRef.current[level],
        nextGold,
      );

      updateLevelProgress(level, (lvlPrev) => {
        const byId = new Map((lvlPrev.mistakes || []).map((m) => [m.id, m]));
        for (const it of opts.missed) byId.set(it.id, it);

        const nextUnits = { ...lvlPrev.units };
        if (node.kind !== 'checkpoint' && node.kind !== 'mock') {
          const uPrev = nextUnits[node.unitId] || {};
          const uNext: JlptUnitProgress = { ...uPrev };
          if (node.kind === 'write_read') {
            uNext.readingDone = true;
            uNext.readingScore = Math.max(
              uPrev.readingScore || 0,
              opts.accuracyPct,
            );
            uNext.writingDone = true;
            uNext.writingScore = Math.max(
              uPrev.writingScore || 0,
              opts.accuracyPct,
            );
          } else if (node.kind === 'listen_speak') {
            uNext.listeningDone = true;
            uNext.listeningScore = Math.max(
              uPrev.listeningScore || 0,
              opts.accuracyPct,
            );
            uNext.speakingDone = true;
            uNext.speakingScore = Math.max(
              uPrev.speakingScore || 0,
              opts.accuracyPct,
            );
          } else if (node.kind === 'unit_revision') {
            uNext.bossPassed = true;
            uNext.bossScore = Math.max(uPrev.bossScore || 0, opts.accuracyPct);
          }
          const unitDoneAll =
            mergedCompletedForSave.includes(`${node.unitId}-learn`) &&
            mergedCompletedForSave.includes(`${node.unitId}-write-read`) &&
            mergedCompletedForSave.includes(`${node.unitId}-listen-speak`) &&
            mergedCompletedForSave.includes(`${node.unitId}-revision`);
          if (unitDoneAll && !uNext.completedAt) {
            uNext.completedAt = Date.now();
          }
          nextUnits[node.unitId] = uNext;
        }

        return {
          ...lvlPrev,
          units: nextUnits,
          mistakes: Array.from(byId.values()).slice(-30),
          completedNodeIds: mergedCompletedForSave,
          goldNodeIds: mergedGoldForSave,
        };
      });
    },
    [updateLevelProgress],
  );

  if (!isOpen) return null;

  const curriculum = JLPT_CURRICULA[activeLevel];
  const courseNodes = courseNodesByLevel[activeLevel];
  const levelProgress = progressByLevel[activeLevel];
  const levelOwned = hasTrackAccess(student, JLPT_LEVEL_TO_TRACK[activeLevel]);
  const completedNodeSet = deriveCompletedNodeIdsFromProgress(
    curriculum,
    levelProgress,
    completedNodesByLevel[activeLevel],
  );
  const goldNodeSet = new Set(
    mergeUniqueIds(goldNodesByLevel[activeLevel], levelProgress.goldNodeIds),
  );

  const launchCourseNode = (
    node: DuolingoCourseNode,
    isGoldMode = false,
  ) => {
    unlockJlptAudio();
    playClick();
    setSelectedCompletedNodeId(null);

    if (node.kind === 'mock') {
      void Promise.all(node.packIds.map((p) => preloadJlptAudioPack(p)));
      setScreen({ kind: 'mock', openedDirectly: false });
      return;
    }

    const locked = !node.isFreePreview && !levelOwned;
    if (locked) {
      onOpenUpgrade(curriculum.track_code);
      return;
    }

    void Promise.all(node.packIds.map((p) => preloadJlptAudioPack(p)));
    setScreen({
      kind: 'lesson',
      nodeId: node.id,
      isGoldMode,
      openedDirectly: false,
    });
  };

  // ---------------------------------------------------------------------------
  // SCREEN A: FULL-SCREEN ZERO-SCROLL DUOLINGO LESSON PLAYER
  // ---------------------------------------------------------------------------
  if (screen.kind === 'lesson') {
    const currentNode =
      courseNodes.find((n) => n.id === screen.nodeId) || courseNodes[0];
    const currentIdx = courseNodes.findIndex((n) => n.id === currentNode.id);
    const nextNode =
      currentIdx >= 0 && currentIdx + 1 < courseNodes.length
        ? courseNodes[currentIdx + 1]
        : null;
    const nextNodeLocked = Boolean(
      nextNode &&
        nextNode.kind !== 'mock' &&
        !nextNode.isFreePreview &&
        !levelOwned,
    );

    return (
      <DuolingoLessonPlayer
        key={`${activeLevel}:${currentNode.id}:${screen.isGoldMode ? 'gold' : 'std'}`}
        level={activeLevel}
        curriculum={curriculum}
        node={currentNode}
        nextNode={nextNode}
        nextNodeLocked={nextNodeLocked}
        isGoldMode={screen.isGoldMode}
        studentPhone={student?.phone}
        unitProgress={levelProgress.units[currentNode.unitId]}
        teacherVoiceOn={teacherVoiceOn}
        onToggleTeacherVoice={handleToggleTeacherVoice}
        onExit={() => {
          stopAllJlptAudio();
          if (screen.openedDirectly) {
            onClose();
          } else {
            setScreen({ kind: 'path' });
          }
        }}
        onBackToPath={() => {
          stopAllJlptAudio();
          setScreen({ kind: 'path' });
        }}
        onLaunchNextNode={() => {
          unlockJlptAudio();
          stopAllJlptAudio();
          if (!nextNode) {
            void preloadJlptAudioPack(getUnitPackId(activeLevel, 'mock'));
            setScreen({ kind: 'mock', openedDirectly: false });
            return;
          }
          if (nextNode.kind === 'mock') {
            void Promise.all(
              nextNode.packIds.map((p) => preloadJlptAudioPack(p)),
            );
            setScreen({ kind: 'mock', openedDirectly: false });
            return;
          }
          if (nextNodeLocked) {
            onOpenUpgrade(curriculum.track_code);
            return;
          }
          void Promise.all(
            nextNode.packIds.map((p) => preloadJlptAudioPack(p)),
          );
          setScreen({
            kind: 'lesson',
            nodeId: nextNode.id,
            isGoldMode: false,
            openedDirectly: false,
          });
        }}
        onRecordKanjiPassed={(unitId, char) => {
          updateUnitProgress(activeLevel, unitId, (prev) => {
            const set = new Set(prev.kanjiPassed || []);
            set.add(char);
            return { ...prev, kanjiPassed: Array.from(set) };
          });
        }}
        onLessonComplete={({ node, isGoldMode, xp, coins, accuracyPct, missed }) => {
          recordCourseNodeOutcome(activeLevel, node, {
            isGoldMode,
            accuracyPct,
            missed,
          });
          onRewardEarned?.(xp, coins);
        }}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // SCREEN B: FULL-SCREEN ZERO-SCROLL TIMED MOCK EXAM PLAYER
  // ---------------------------------------------------------------------------
  if (screen.kind === 'mock') {
    return (
      <DuolingoMockExamPlayer
        key={`mock:${activeLevel}`}
        level={activeLevel}
        questions={curriculum.timed_mock}
        passScore={curriculum.pass_score}
        teacherVoiceOn={teacherVoiceOn}
        onToggleTeacherVoice={handleToggleTeacherVoice}
        onExit={() => {
          stopAllJlptAudio();
          if (screen.openedDirectly) {
            onClose();
          } else {
            setScreen({ kind: 'path' });
          }
        }}
        onBackToPath={() => {
          stopAllJlptAudio();
          setScreen({ kind: 'path' });
        }}
        onFinished={(totalScore, sections, passed, missed) => {
          if (missed.length > 0) addMistakes(activeLevel, missed);
          const mockNodeId = `${activeLevel.toLowerCase()}-mock`;
          const nextCompleted = passed
            ? markNodeCompleted(activeLevel, mockNodeId)
            : loadCompletedNodeIds(activeLevel);
          if (passed) {
            setCompletedNodesByLevel((prev) => ({
              ...prev,
              [activeLevel]: mergeUniqueIds(prev[activeLevel], nextCompleted),
            }));
          }
          updateLevelProgress(activeLevel, (prev) => ({
            ...prev,
            mockBestScore: Math.max(prev.mockBestScore || 0, totalScore),
            mockSections: sections,
            completedNodeIds: mergeUniqueIds(
              prev.completedNodeIds,
              nextCompleted,
            ),
          }));
          onRewardEarned?.(passed ? 120 : 45, passed ? 30 : 10);
        }}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // SCREEN C: FULL-SCREEN ZERO-SCROLL PLACEMENT TEST PLAYER
  // ---------------------------------------------------------------------------
  if (screen.kind === 'placement') {
    return (
      <DuolingoPlacementPlayer
        key="placement"
        teacherVoiceOn={teacherVoiceOn}
        onToggleTeacherVoice={handleToggleTeacherVoice}
        onExit={() => {
          stopAllJlptAudio();
          if (screen.openedDirectly) {
            onClose();
          } else {
            setScreen({ kind: 'path' });
          }
        }}
        onStartRecommendedLevel={(recommendedLevel) => {
          unlockJlptAudio();
          stopAllJlptAudio();
          setActiveLevel(recommendedLevel);
          const recNodes = courseNodesByLevel[recommendedLevel];
          const recOwned = hasTrackAccess(
            student,
            JLPT_LEVEL_TO_TRACK[recommendedLevel],
          );
          const recCompleted = deriveCompletedNodeIdsFromProgress(
            JLPT_CURRICULA[recommendedLevel],
            progressByLevel[recommendedLevel],
            completedNodesByLevel[recommendedLevel],
          );
          const firstNode = getNextRecommendedNode(
            recNodes,
            recCompleted,
            recOwned,
          );
          if (firstNode && firstNode.kind !== 'mock') {
            void Promise.all(
              firstNode.packIds.map((p) => preloadJlptAudioPack(p)),
            );
            setScreen({
              kind: 'lesson',
              nodeId: firstNode.id,
              isGoldMode: false,
              openedDirectly: false,
            });
          } else {
            setScreen({ kind: 'path' });
          }
        }}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // SCREEN D: EXPANDED 158-LESSON DUOLINGO S-CURVE COURSE PATH (N5 -> N1)
  // ---------------------------------------------------------------------------
  const totalLessonCount = courseNodes.length;
  const completedLessonCount = courseNodes.filter((n) =>
    completedNodeSet.has(n.id),
  ).length;
  const goldLessonCount = courseNodes.filter((n) =>
    goldNodeSet.has(n.id),
  ).length;
  const isFirstTimePlayer = completedLessonCount === 0;
  const activeNode = getNextRecommendedNode(
    courseNodes,
    completedNodeSet,
    levelOwned,
  );
  const activeNodeLocked =
    activeNode.kind !== 'mock' && !activeNode.isFreePreview && !levelOwned;
  const theme = LEVEL_CHAPTER_THEMES[activeLevel];

  interface PlacedUnitHeader {
    unitNumber: number;
    titleMy: string;
    completedInUnit: number;
    totalInUnit: number;
    isFree: boolean;
    isLocked: boolean;
    y: number;
  }
  interface PlacedCourseNode {
    node: DuolingoCourseNode;
    cx: number;
    cy: number;
    isDone: boolean;
    isGold: boolean;
    isLocked: boolean;
    isCurrent: boolean;
  }

  const unitHeaders: PlacedUnitHeader[] = [];
  const placedNodes: PlacedCourseNode[] = [];
  let cursorY = 12;

  for (let i = 0; i < courseNodes.length; i += 1) {
    const node = courseNodes[i];
    const isDone = completedNodeSet.has(node.id);
    const isGold = goldNodeSet.has(node.id);
    const isLocked =
      node.kind !== 'mock' && !node.isFreePreview && !levelOwned;
    const isCurrent = node.id === activeNode.id && !isLocked;

    if (node.lessonIndexInUnit === 1) {
      if (placedNodes.length > 0) {
        cursorY += 78;
      }
      const unitLessonNodes = courseNodes.filter(
        (n) => n.unitNumber === node.unitNumber && n.lessonIndexInUnit !== undefined,
      );
      const completedInUnit = unitLessonNodes.filter((n) =>
        completedNodeSet.has(n.id),
      ).length;
      unitHeaders.push({
        unitNumber: node.unitNumber,
        titleMy: node.chapterTitleMy,
        completedInUnit,
        totalInUnit: unitLessonNodes.length,
        isFree: node.isFreePreview,
        isLocked,
        y: cursorY,
      });
      cursorY += 46 + (isCurrent ? 92 : 70);
    } else if (node.kind === 'checkpoint') {
      cursorY += isCurrent ? 148 : 124;
    } else if (node.kind === 'mock') {
      cursorY += isCurrent ? 148 : 130;
    } else {
      cursorY += isCurrent ? 144 : 114;
    }

    let cx = PATH_CENTER_X;
    if (node.kind === 'checkpoint' || node.kind === 'mock') {
      cx = PATH_CENTER_X;
    } else if (node.unitNumber % 2 === 1) {
      cx = PATH_CENTER_X + ODD_UNIT_OFFSETS[(node.lessonIndexInUnit || 1) - 1];
    } else {
      cx = PATH_CENTER_X + EVEN_UNIT_OFFSETS[(node.lessonIndexInUnit || 1) - 1];
    }

    placedNodes.push({
      node,
      cx,
      cy: cursorY,
      isDone,
      isGold,
      isLocked,
      isCurrent,
    });
  }

  const lastPlacedY = placedNodes[placedNodes.length - 1]?.cy || 240;
  const pathTotalHeight = lastPlacedY + 180;
  const freePreviewCount = courseNodes.filter((n) => n.isFreePreview).length;

  const renderNodeIcon = (p: PlacedCourseNode) => {
    if (p.node.kind === 'mock') {
      return <Trophy className="w-7 h-7" strokeWidth={2.4} />;
    }
    if (p.isGold) {
      return <Crown className="w-7 h-7" strokeWidth={2.4} />;
    }
    if (p.isLocked) {
      return (
        <Lock
          className="w-6 h-6 text-[#F0B44C]/85"
          strokeWidth={2.3}
        />
      );
    }
    if (p.node.kind === 'checkpoint') {
      return p.isDone ? (
        <Crown className="w-7 h-7" strokeWidth={2.4} />
      ) : (
        <Shield className="w-7 h-7" strokeWidth={2.3} />
      );
    }
    if (p.isDone) {
      return <CheckCircle2 className="w-7 h-7" strokeWidth={2.5} />;
    }
    if (p.isCurrent) {
      return <Star className="w-7 h-7 fill-current" strokeWidth={2} />;
    }
    if (p.node.kind === 'write_read') {
      return (
        <PenTool
          className="w-6 h-6"
          style={{ color: theme.pathStroke }}
          strokeWidth={2.3}
        />
      );
    }
    if (p.node.kind === 'listen_speak') {
      return (
        <Headphones
          className="w-6 h-6"
          style={{ color: theme.pathStroke }}
          strokeWidth={2.3}
        />
      );
    }
    if (p.node.kind === 'unit_revision') {
      return (
        <Repeat
          className="w-6 h-6"
          style={{ color: theme.pathStroke }}
          strokeWidth={2.3}
        />
      );
    }
    return (
      <BookOpen
        className="w-6 h-6"
        style={{ color: theme.pathStroke }}
        strokeWidth={2.3}
      />
    );
  };

  return (
    <div
      data-testid="jlpt-path-view"
      className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#12141A] studio-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="JLPT Course Path"
    >
      {/* Slim Duolingo Path Top Bar: Exit + N5-N1 Pills + Quiet Test Button */}
      <header className="shrink-0 h-[52px] px-3 sm:px-6 border-b border-[#2E3342] bg-[#161923]/95 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playClick();
            stopAllJlptAudio();
            onClose();
          }}
          className="w-9 h-9 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer transition"
          aria-label="Close JLPT Academy"
        >
          <X className="w-4 h-4" strokeWidth={2.4} />
        </button>

        {/* Compact N5-N1 Level Switcher */}
        <nav
          aria-label="JLPT Levels"
          className="flex items-center gap-1 p-1 rounded-2xl bg-[#0D0F14] border border-[#2E3342]"
        >
          {JLPT_LEVEL_ORDER.map((lvl) => {
            const isSel = activeLevel === lvl;
            const owned = hasTrackAccess(student, JLPT_LEVEL_TO_TRACK[lvl]);
            const lvlTheme = LEVEL_CHAPTER_THEMES[lvl];
            return (
              <button
                key={lvl}
                type="button"
                data-testid={`jlpt-level-pill-${lvl}`}
                onClick={() => {
                  playClick();
                  setSelectedCompletedNodeId(null);
                  setActiveLevel(lvl);
                  pathScrollRef.current?.scrollTo({ top: 0 });
                }}
                style={
                  isSel
                    ? {
                        backgroundColor: lvlTheme.pathStroke,
                        color: '#081C15',
                      }
                    : undefined
                }
                className={`relative px-2.5 sm:px-3.5 h-8 rounded-xl text-xs font-extrabold font-latin transition cursor-pointer ${
                  isSel
                    ? 'shadow-sm'
                    : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
                }`}
              >
                {lvl}
                {owned && !isSel && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#28C295]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Corner Placement Test Link */}
        <button
          type="button"
          data-testid="jlpt-placement-link"
          onClick={() => {
            unlockJlptAudio();
            playClick();
            setSelectedCompletedNodeId(null);
            void preloadJlptAudioPack('placement');
            setScreen({ kind: 'placement', openedDirectly: false });
          }}
          className="px-2.5 h-9 rounded-xl bg-[#0D0F14] hover:bg-[#242836] border border-[#2E3342] text-[11px] font-semibold text-[#A1A6B4] hover:text-[#F0B44C] inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
        >
          <Compass className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
          <span className="font-my-heading hidden sm:inline">အဆင့်စစ်</span>
          <span className="font-latin sm:hidden">Test</span>
        </button>
      </header>

      {/* 5-Step Zero-to-N1 Journey Strip (0% N5 -> N4 -> N3 -> N2 -> N1 Expert) */}
      <div
        data-testid="jlpt-journey-strip"
        className="shrink-0 bg-[#0D0F14]/95 border-b border-[#2E3342]/80 px-2.5 sm:px-5 py-1.5"
      >
        <div className="max-w-[460px] mx-auto flex items-center justify-between gap-1 overflow-hidden">
          <span className="font-latin text-[10px] font-extrabold text-[#28C295] px-1.5 py-0.5 rounded-md bg-[#132A23] border border-[#28C295]/35 shrink-0">
            0%
          </span>
          {JLPT_LEVEL_ORDER.map((lvl, i) => {
            const isSel = activeLevel === lvl;
            const lvlNodes = courseNodesByLevel[lvl];
            const lvlDoneSet = deriveCompletedNodeIdsFromProgress(
              JLPT_CURRICULA[lvl],
              progressByLevel[lvl],
              completedNodesByLevel[lvl],
            );
            const lvlDone =
              lvlNodes.length > 0 &&
              lvlNodes.every((n) => lvlDoneSet.has(n.id));
            const lvlTheme = LEVEL_CHAPTER_THEMES[lvl];
            return (
              <React.Fragment key={lvl}>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedCompletedNodeId(null);
                    setActiveLevel(lvl);
                    pathScrollRef.current?.scrollTo({ top: 0 });
                  }}
                  className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-extrabold font-latin transition cursor-pointer shrink-0 border ${
                    isSel
                      ? 'bg-[#1B1E27] text-[#F5F2EC] shadow-sm'
                      : lvlDone
                        ? 'bg-[#132A23] border-[#28C295]/40 text-[#28C295]'
                        : 'bg-transparent border-transparent text-[#6E6C67] hover:text-[#A1A6B4]'
                  }`}
                  style={
                    isSel
                      ? { borderColor: lvlTheme.pathStroke }
                      : undefined
                  }
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        isSel || lvlDone ? lvlTheme.pathStroke : '#3E455B',
                    }}
                  />
                  <span>{lvl}</span>
                </button>
                {i < JLPT_LEVEL_ORDER.length - 1 && (
                  <ChevronRight
                    className="w-3 h-3 text-[#3E455B] shrink-0"
                    strokeWidth={2.4}
                  />
                )}
              </React.Fragment>
            );
          })}
          <span className="font-latin text-[10px] font-extrabold text-[#F0B44C] px-1.5 py-0.5 rounded-md bg-[#2A200E] border border-[#F0B44C]/35 shrink-0">
            Expert
          </span>
        </div>
      </div>

      {/* Scrollable Duolingo Chapter Banner + Winding S-Curve Path */}
      <main
        ref={pathScrollRef}
        onClick={() => {
          if (selectedCompletedNodeId) setSelectedCompletedNodeId(null);
        }}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar px-3 sm:px-4 pt-3.5 pb-12"
      >
        <div className="max-w-[440px] mx-auto flex flex-col items-center">
          {/* Colorful Duolingo Chapter Header Banner (3D Bottom Lip) */}
          <section
            data-testid="jlpt-chapter-banner"
            className="w-full relative mb-3"
          >
            <div
              className="rounded-[24px] p-4 sm:p-5 shadow-2xl border border-b-[5px] relative overflow-hidden"
              style={{
                background: theme.bannerGradient,
                borderColor: theme.bannerBorderHex,
                borderBottomColor: theme.bannerLipHex,
              }}
            >
              {/* Subtle top sheen highlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-0 h-px bg-[#F5F2EC]/30"
              />

              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0A1310]/35 border border-[#F5F2EC]/20">
                  <GraduationCap
                    className="w-3.5 h-3.5 text-[#F5F2EC] shrink-0"
                    strokeWidth={2.4}
                  />
                  <span className="font-latin text-[10px] font-extrabold text-[#F5F2EC] tracking-wide">
                    {theme.eyebrow}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    data-testid="jlpt-lesson-count-badge"
                    className="px-2.5 py-0.5 rounded-full bg-[#0A1310]/40 border border-[#F5F2EC]/25 font-my-heading text-[10px] font-extrabold text-[#F5F2EC] tabular-nums"
                  >
                    {completedLessonCount} / {totalLessonCount} သင်ခန်းစာ
                  </span>
                  {goldLessonCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#2A200E]/85 border border-[#F0B44C]/60 font-latin text-[10px] font-extrabold text-[#F7C766] inline-flex items-center gap-1 tabular-nums">
                      <Crown className="w-3 h-3" strokeWidth={2.4} />
                      <span>{goldLessonCount}</span>
                    </span>
                  )}
                  {!levelOwned && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClick();
                        onOpenUpgrade(curriculum.track_code);
                      }}
                      className="px-2 py-0.5 rounded-full bg-[#F0B44C] text-[#1F1504] text-[10px] font-extrabold font-latin hover:brightness-105 cursor-pointer transition shadow-sm"
                    >
                      PRO
                    </button>
                  )}
                </div>
              </div>

              <h1 className="font-my-heading text-[15px] sm:text-lg font-extrabold text-[#F5F2EC] leading-snug">
                {theme.titleMy}
              </h1>
              <p className="font-my-body text-[11px] sm:text-xs text-[#F5F2EC]/90 leading-snug mt-0.5">
                {theme.subtitleMy}
                {!levelOwned
                  ? ` · အခမဲ့ ${freePreviewCount} သင်ခန်းစာ`
                  : ''}
              </p>

              {/* Bright 3D-Pushed Duolingo START Button */}
              <button
                type="button"
                data-testid="jlpt-start-cta"
                onClick={(e) => {
                  e.stopPropagation();
                  launchCourseNode(activeNode, false);
                }}
                className={`mt-3 w-full min-h-[48px] px-4 rounded-2xl border-b-[5px] active:translate-y-[3px] active:border-b-[2px] text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer transition select-none shadow-lg ${
                  activeNodeLocked
                    ? 'bg-[#F0B44C] hover:bg-[#F7C364] text-[#1F1504] border-b-[#9E6A11]'
                    : theme.ctaStyle === 'jade'
                      ? 'bg-[#28C295] hover:bg-[#34D8A7] text-[#072018] border-b-[#12694E]'
                      : 'bg-[#F0B44C] hover:bg-[#F7C364] text-[#1F1504] border-b-[#9E6A11]'
                }`}
              >
                {activeNodeLocked ? (
                  <>
                    <Lock className="w-4 h-4 shrink-0" strokeWidth={2.5} />
                    <span className="font-my-heading">
                      Unit {activeNode.unitNumber} ဖွင့်လှစ်မယ် (PRO)
                    </span>
                  </>
                ) : isFirstTimePlayer ? (
                  <>
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span className="font-my-heading">စတင်မယ် (START)</span>
                  </>
                ) : activeNode.kind === 'checkpoint' ? (
                  <>
                    <Shield className="w-4 h-4 shrink-0" strokeWidth={2.5} />
                    <span className="font-my-heading">
                      Checkpoint {activeNode.checkpointIndex} ပြန်လှန်မယ်
                    </span>
                  </>
                ) : activeNode.kind === 'mock' ? (
                  <>
                    <Trophy className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                    <span className="font-my-heading">
                      JLPT {activeLevel} စာမေးပွဲအစမ်း စတင်မယ်
                    </span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span className="font-my-heading">
                      ဆက်လေ့လာမယ် (Unit {activeNode.unitNumber} ·{' '}
                      {activeNode.titleMy})
                    </span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* True Winding Duolingo S-Curve Node Path with Unit Headers & Golden Checkpoints */}
          <div
            data-testid="jlpt-scurve-path"
            data-total-lessons={totalLessonCount}
            className="relative mx-auto select-none"
            style={{
              width: `${PATH_STAGE_WIDTH}px`,
              height: `${pathTotalHeight}px`,
            }}
          >
            {/* SVG Curved S-Path Road Connecting Every Node Center */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
              viewBox={`0 0 ${PATH_STAGE_WIDTH} ${pathTotalHeight}`}
            >
              {placedNodes.slice(0, -1).map((p1, idx) => {
                const p2 = placedNodes[idx + 1];
                const midY = (p1.cy + p2.cy) / 2;
                const d = `M ${p1.cx} ${p1.cy} C ${p1.cx} ${midY}, ${p2.cx} ${midY}, ${p2.cx} ${p2.cy}`;
                const segCompleted = p1.isDone && p2.isDone;
                const segActive = p1.isDone || p1.isCurrent;
                const isCheckpointLink =
                  p1.node.kind === 'checkpoint' || p2.node.kind === 'checkpoint';
                return (
                  <g key={`${p1.node.id}-${p2.node.id}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke="#1B1F2C"
                      strokeWidth="18"
                      strokeLinecap="round"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#2A3044"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={
                        isCheckpointLink && segActive
                          ? '#F0B44C'
                          : segActive
                            ? theme.pathStroke
                            : '#404863'
                      }
                      strokeOpacity={
                        segCompleted ? 0.95 : segActive ? 0.75 : 0.6
                      }
                      strokeWidth={segCompleted ? '5.5' : '4.5'}
                      strokeDasharray={segCompleted ? undefined : '8 10'}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Decorative Side Medallion inside Unit 1 Right S-Bend */}
            {placedNodes[2] && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute flex flex-col items-center justify-center -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: '62px',
                  top: `${placedNodes[2].cy}px`,
                }}
              >
                <div
                  className="w-16 h-16 rounded-full bg-[#161923]/92 border-2 flex flex-col items-center justify-center shadow-lg"
                  style={{ borderColor: `${theme.pathStroke}55` }}
                >
                  <span
                    className="font-jp text-xl font-extrabold leading-none"
                    style={{ color: theme.pathStroke }}
                  >
                    {theme.emblemJa}
                  </span>
                  <span className="font-latin text-[9px] font-extrabold text-[#A1A6B4] mt-0.5">
                    {activeLevel}
                  </span>
                </div>
              </div>
            )}

            {/* Unit Chapter Divider Headers (UNIT 1 · ..., UNIT 2 · ...) */}
            {unitHeaders.map((hdr) => {
              const allUnitDone =
                hdr.totalInUnit > 0 && hdr.completedInUnit >= hdr.totalInUnit;
              return (
                <div
                  key={`unit-hdr-${hdr.unitNumber}`}
                  data-testid={`jlpt-unit-header-${hdr.unitNumber}`}
                  className="absolute inset-x-0 z-10 px-1"
                  style={{ top: `${hdr.y}px` }}
                >
                  <div
                    className={`h-[44px] rounded-2xl px-3 border flex items-center justify-between gap-2 shadow-lg ${
                      allUnitDone
                        ? 'bg-[#132A23]/95 border-[#28C295]/55'
                        : hdr.isLocked
                          ? 'bg-[#161923]/95 border-[#2E3342]/80'
                          : 'bg-[#1B1E27]/95 border-[#3A4259]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-lg font-latin text-[10px] font-extrabold shrink-0"
                        style={
                          allUnitDone
                            ? {
                                backgroundColor: '#28C295',
                                color: '#081C15',
                              }
                            : hdr.isLocked
                              ? {
                                  backgroundColor: '#242836',
                                  color: '#A1A6B4',
                                }
                              : {
                                  backgroundColor: `${theme.pathStroke}26`,
                                  color: theme.nodeBorder,
                                  border: `1px solid ${theme.pathStroke}55`,
                                }
                        }
                      >
                        UNIT {hdr.unitNumber}
                      </span>
                      <span
                        className={`font-my-heading text-[11px] font-bold truncate ${
                          hdr.isLocked ? 'text-[#A1A6B4]' : 'text-[#F5F2EC]'
                        }`}
                      >
                        {hdr.titleMy}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!levelOwned && hdr.isFree && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#F0B44C]/18 border border-[#F0B44C]/45 font-latin text-[9px] font-extrabold text-[#F0B44C]">
                          FREE
                        </span>
                      )}
                      {hdr.isLocked && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#242836] border border-[#F0B44C]/40 font-latin text-[9px] font-extrabold text-[#F0B44C]">
                          PRO
                        </span>
                      )}
                      <span className="font-latin text-[10px] font-extrabold text-[#A1A6B4] tabular-nums">
                        {hdr.completedInUnit}/{hdr.totalInUnit}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* 3D Chunky Circular Duolingo Lesson, Checkpoint & Mock Nodes */}
            {placedNodes.map((p) => {
              const { node, cx, cy, isDone, isGold, isLocked, isCurrent } = p;
              const isCheckpoint = node.kind === 'checkpoint';
              const isMock = node.kind === 'mock';
              const isPopoverOpen = selectedCompletedNodeId === node.id;
              const testId = isCheckpoint
                ? `jlpt-checkpoint-node-${node.checkpointIndex || 1}`
                : isMock
                  ? 'jlpt-mock-node'
                  : `jlpt-course-node-${node.id}`;
              const nodeDiameter = isMock
                ? 'w-[84px] h-[84px]'
                : isCheckpoint
                  ? 'w-[80px] h-[80px]'
                  : 'w-[72px] h-[72px]';
              const clampedPopoverLeft = Math.max(
                132,
                Math.min(PATH_STAGE_WIDTH - 132, cx),
              );

              const buttonStyle: React.CSSProperties | undefined = isMock
                ? undefined
                : isGold
                  ? {
                      background:
                        'linear-gradient(180deg, #F7C766 0%, #DF9B24 100%)',
                      borderColor: '#FFE8AD',
                      borderBottomColor: '#96610C',
                      color: '#1F1504',
                    }
                  : isDone
                    ? {
                        background:
                          'linear-gradient(180deg, #34D8A7 0%, #1CA37A 100%)',
                        borderColor: '#8AF5D5',
                        borderBottomColor: '#11634A',
                        color: '#072018',
                      }
                    : isCurrent
                      ? isCheckpoint
                        ? {
                            background:
                              'linear-gradient(180deg, #F7C766 0%, #D99426 100%)',
                            borderColor: '#FFE8AD',
                            borderBottomColor: '#8C5B0D',
                            color: '#1F1504',
                          }
                        : {
                            background: `linear-gradient(180deg, ${theme.nodeFrom} 0%, ${theme.nodeTo} 100%)`,
                            borderColor: theme.nodeBorder,
                            borderBottomColor: theme.nodeLip,
                            color: '#071E16',
                          }
                      : isCheckpoint && !isLocked
                        ? {
                            background:
                              'linear-gradient(180deg, #4B3612 0%, #2B1F0A 100%)',
                            borderColor: '#F0B44C',
                            borderBottomColor: '#7A510A',
                            color: '#F7C766',
                            boxShadow: '0 0 22px rgba(240, 180, 76, 0.32)',
                          }
                        : undefined;

              return (
                <React.Fragment key={node.id}>
                  <div
                    className="absolute"
                    style={{ left: `${cx}px`, top: `${cy}px` }}
                  >
                    {/* Subtle Flanking Golden Horizon Rules on Checkpoint Milestones */}
                    {isCheckpoint && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[316px] flex items-center justify-between"
                      >
                        <div className="h-[2px] w-[96px] bg-gradient-to-r from-transparent to-[#F0B44C]/55 rounded-full" />
                        <div className="h-[2px] w-[96px] bg-gradient-to-l from-transparent to-[#F0B44C]/55 rounded-full" />
                      </div>
                    )}

                    {/* Bouncing Floating START Speech Bubble Above Active Node */}
                    {isCurrent && (
                      <div
                        data-testid="jlpt-active-bubble"
                        className="pointer-events-none absolute bottom-[48px] left-1/2 -translate-x-1/2 z-20 animate-bounce"
                      >
                        <div
                          className="relative px-3 py-1 rounded-2xl bg-[#161923] border-2 shadow-xl whitespace-nowrap"
                          style={{
                            borderColor: isCheckpoint
                              ? '#F0B44C'
                              : theme.pathStroke,
                            boxShadow: isCheckpoint
                              ? '0 6px 20px rgba(240, 180, 76, 0.42)'
                              : `0 6px 20px ${theme.pathStroke}40`,
                          }}
                        >
                          <span
                            className="font-my-heading text-[11px] font-extrabold"
                            style={{
                              color: isCheckpoint
                                ? '#F7C766'
                                : theme.nodeBorder,
                            }}
                          >
                            {isFirstTimePlayer
                              ? 'စတင်မယ် · START'
                              : 'ဆက်မယ် · START'}
                          </span>
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#161923] border-r-2 border-b-2"
                            style={{
                              borderColor: isCheckpoint
                                ? '#F0B44C'
                                : theme.pathStroke,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Outer Halo Ring (Active, Gold Crown, Emerald Complete, or Golden Checkpoint) */}
                    {isCurrent && (
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94px] h-[94px] rounded-full border-[3.5px]"
                          style={{
                            borderColor: isCheckpoint
                              ? 'rgba(240, 180, 76, 0.55)'
                              : `${theme.pathStroke}55`,
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92px] h-[92px] rounded-full border-2 node-pulse-ring"
                          style={{
                            borderColor: isCheckpoint
                              ? '#F0B44C'
                              : theme.pathStroke,
                          }}
                        />
                      </>
                    )}
                    {isGold && !isCurrent && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90px] h-[90px] rounded-full border-[3px] border-[#F0B44C]/80 shadow-[0_0_24px_rgba(240,180,76,0.42)]"
                      />
                    )}
                    {isDone && !isGold && !isCurrent && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[86px] h-[86px] rounded-full border-[3px] border-[#28C295]/65 shadow-[0_0_18px_rgba(40,194,149,0.28)]"
                      />
                    )}
                    {isCheckpoint && !isDone && !isCurrent && !isLocked && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94px] h-[94px] rounded-full border-2 border-[#F0B44C]/45 shadow-[0_0_22px_rgba(240,180,76,0.25)]"
                      />
                    )}

                    {/* Chunky 3D Circular Duolingo Button */}
                    <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 z-10">
                      <button
                        type="button"
                        data-testid={testId}
                        data-node-id={node.id}
                        data-node-kind={node.kind}
                        data-unit-number={node.unitNumber}
                        data-lesson-index={node.lessonIndexInUnit || ''}
                        data-free-preview={node.isFreePreview ? 'true' : 'false'}
                        data-completed={isDone ? 'true' : 'false'}
                        data-gold={isGold ? 'true' : 'false'}
                        data-locked={isLocked ? 'true' : 'false'}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isMock) {
                            launchCourseNode(node, false);
                            return;
                          }
                          if (isLocked) {
                            playClick();
                            setSelectedCompletedNodeId(null);
                            onOpenUpgrade(curriculum.track_code);
                            return;
                          }
                          if (isDone) {
                            unlockJlptAudio();
                            playClick();
                            setSelectedCompletedNodeId((prev) =>
                              prev === node.id ? null : node.id,
                            );
                            return;
                          }
                          launchCourseNode(node, false);
                        }}
                        style={buttonStyle}
                        className={`relative ${nodeDiameter} rounded-full border-2 border-b-[6px] flex flex-col items-center justify-center transition-transform cursor-pointer select-none active:translate-y-[4px] active:border-b-[2px] shadow-xl ${
                          isMock
                            ? 'bg-gradient-to-b from-[#F7C766] to-[#D99426] text-[#1F1504] border-[#FFE6A6] border-b-[#8C5B0D] hover:brightness-105'
                            : buttonStyle
                              ? ''
                              : isLocked
                                ? 'bg-gradient-to-b from-[#202432] to-[#171A24] text-[#6E6C67] border-[#30364A] border-b-[#0A0C10] hover:border-[#F0B44C]/60'
                                : 'bg-gradient-to-b from-[#2B3144] to-[#202535] text-[#F5F2EC] border-[#454F6B] border-b-[#0C0F16] hover:border-[#28C295]'
                        }`}
                        aria-label={
                          isCheckpoint
                            ? `Checkpoint ${node.checkpointIndex}: ${node.titleMy}`
                            : isMock
                              ? `JLPT ${activeLevel} Timed Mock Exam`
                              : `Unit ${node.unitNumber} Lesson ${node.lessonIndexInUnit}: ${node.titleMy}`
                        }
                      >
                        {/* Tactile glossy top crescent */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-3.5 top-1.5 h-2.5 rounded-full bg-[#F5F2EC]/20"
                        />

                        {renderNodeIcon(p)}
                        <span className="font-latin text-[9px] font-extrabold mt-0.5 leading-none opacity-90">
                          {isMock
                            ? 'MOCK'
                            : isCheckpoint
                              ? `CP ${node.checkpointIndex}`
                              : `L${node.lessonIndexInUnit}`}
                        </span>
                      </button>

                      {/* Small Order / Step Badge */}
                      {!isMock && (
                        <span
                          className={`pointer-events-none absolute -top-1 -left-1.5 min-w-[22px] h-[22px] px-1 rounded-full flex items-center justify-center text-[10px] font-extrabold font-latin border-2 shadow-md ${
                            isGold
                              ? 'bg-[#F0B44C] text-[#1F1504] border-[#12141A]'
                              : isDone
                                ? 'bg-[#28C295] text-[#081C15] border-[#12141A]'
                                : isCurrent
                                  ? 'bg-[#F0B44C] text-[#1F1504] border-[#12141A]'
                                  : isCheckpoint
                                    ? 'bg-[#2A200E] text-[#F7C766] border-[#F0B44C]/70'
                                    : isLocked
                                      ? 'bg-[#1B1E27] text-[#A1A6B4] border-[#2E3342]'
                                      : 'bg-[#161923] text-[#F5F2EC] border-[#3E455B]'
                          }`}
                        >
                          {isCheckpoint
                            ? `C${node.checkpointIndex}`
                            : node.lessonIndexInUnit}
                        </span>
                      )}

                      {/* Status Pill: Gold Crown / Emerald Check / FREE / PRO */}
                      {isGold ? (
                        <span className="pointer-events-none absolute -bottom-0.5 -right-1 w-6 h-6 rounded-full bg-[#F0B44C] text-[#1F1504] border-2 border-[#12141A] flex items-center justify-center shadow">
                          <Crown className="w-3.5 h-3.5" strokeWidth={2.6} />
                        </span>
                      ) : isDone ? (
                        <span className="pointer-events-none absolute -bottom-0.5 -right-1 w-6 h-6 rounded-full bg-[#28C295] text-[#081C15] border-2 border-[#12141A] flex items-center justify-center shadow">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            strokeWidth={2.8}
                          />
                        </span>
                      ) : !isMock && node.isFreePreview && !levelOwned ? (
                        <span className="pointer-events-none absolute -top-1 -right-2 px-1.5 py-0.5 rounded-md bg-[#F0B44C] text-[#1F1504] text-[9px] font-extrabold font-latin shadow">
                          FREE
                        </span>
                      ) : isLocked ? (
                        <span className="pointer-events-none absolute -top-1 -right-2 px-1.5 py-0.5 rounded-md bg-[#1B1E27] border border-[#F0B44C]/55 text-[#F0B44C] text-[9px] font-extrabold font-latin shadow">
                          PRO
                        </span>
                      ) : null}
                    </div>

                    {/* Crisp Caption Label Directly Below Circular Node */}
                    <div
                      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-center z-10 ${
                        isMock
                          ? 'top-[48px] w-[196px]'
                          : isCheckpoint
                            ? 'top-[46px] w-[184px]'
                            : 'top-[41px] w-[136px]'
                      }`}
                    >
                      <div
                        className={`inline-block max-w-full px-2 py-0.5 rounded-lg bg-[#12141A]/90 border font-my-heading text-[11px] font-bold truncate ${
                          isMock
                            ? 'border-[#F0B44C]/50 text-[#F7C766]'
                            : isLocked
                              ? 'border-[#2E3342]/60 text-[#6E6C67]'
                              : isGold
                                ? 'border-[#F0B44C]/60 text-[#F7C766]'
                                : isCheckpoint
                                  ? 'border-[#F0B44C]/50 text-[#F7C766]'
                                  : isCurrent
                                    ? 'border-[#28C295]/55 text-[#F5F2EC]'
                                    : isDone
                                      ? 'border-[#28C295]/45 text-[#6EE7C8]'
                                      : 'border-[#2E3342] text-[#D7DBE6]'
                        }`}
                      >
                        {node.titleMy}
                      </div>
                      {isMock &&
                        typeof levelProgress.mockBestScore === 'number' && (
                          <div className="font-latin text-[11px] font-bold text-[#A1A6B4] mt-0.5">
                            Best: {levelProgress.mockBestScore}/180
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Floating Completed-Node Popover: Practice vs Gold Crown Hard Revision */}
                  {isPopoverOpen && (
                    <div
                      data-testid="jlpt-node-popover"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute z-30 -translate-x-1/2 w-[260px] rounded-2xl bg-[#161923] border-2 border-[#F0B44C]/65 p-3 shadow-[0_14px_38px_rgba(0,0,0,0.75)] space-y-2.5"
                      style={{
                        left: `${clampedPopoverLeft}px`,
                        top: `${cy + 48}px`,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-1 font-latin text-[10px] font-extrabold text-[#F0B44C]">
                            {isGold ? (
                              <>
                                <Crown className="w-3 h-3" strokeWidth={2.5} />
                                <span>GOLD CROWN MASTERED</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2
                                  className="w-3 h-3 text-[#28C295]"
                                  strokeWidth={2.5}
                                />
                                <span className="text-[#6EE7C8]">
                                  COMPLETED · {node.badgeText}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="font-my-heading text-xs font-extrabold text-[#F5F2EC] truncate mt-0.5">
                            {isCheckpoint
                              ? node.titleMy
                              : `Unit ${node.unitNumber} · ${node.titleMy}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCompletedNodeId(null)}
                          className="w-6 h-6 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
                          aria-label="Close revision options"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          data-testid="jlpt-practice-revision-btn"
                          onClick={() => launchCourseNode(node, false)}
                          className="btn-tactile btn-neutral w-full !min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-[#2E3342]"
                        >
                          <Repeat
                            className="w-3.5 h-3.5 text-[#28C295] shrink-0"
                            strokeWidth={2.4}
                          />
                          <span className="font-my-heading">
                            ပုံမှန် ပြန်ကျင့်မယ် (Practice)
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="jlpt-gold-revision-btn"
                          onClick={() => launchCourseNode(node, true)}
                          className="btn-tactile btn-gold w-full !min-h-[44px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5"
                        >
                          <Crown
                            className="w-4 h-4 shrink-0"
                            strokeWidth={2.5}
                          />
                          <span className="font-my-heading">
                            ရွှေသရဖူ Hard Revision (+{node.goldXpReward} XP)
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};

// =============================================================================
// FULL-SCREEN ZERO-SCROLL DUOLINGO LESSON ENGINE
// =============================================================================

const DuolingoLessonPlayer: React.FC<{
  level: JlptLevel;
  curriculum: JlptLevelCurriculum;
  node: DuolingoCourseNode;
  nextNode: DuolingoCourseNode | null;
  nextNodeLocked: boolean;
  isGoldMode: boolean;
  studentPhone?: string;
  unitProgress?: JlptUnitProgress;
  teacherVoiceOn: boolean;
  onToggleTeacherVoice: () => void;
  onExit: () => void;
  onBackToPath: () => void;
  onLaunchNextNode: () => void;
  onRecordKanjiPassed: (unitId: string, char: string) => void;
  onLessonComplete: (payload: {
    node: DuolingoCourseNode;
    isGoldMode: boolean;
    xp: number;
    coins: number;
    accuracyPct: number;
    missed: JlptMistakeItem[];
  }) => void;
}> = ({
  level,
  curriculum,
  node,
  nextNode,
  nextNodeLocked,
  isGoldMode,
  studentPhone,
  unitProgress,
  teacherVoiceOn,
  onToggleTeacherVoice,
  onExit,
  onBackToPath,
  onLaunchNextNode,
  onRecordKanjiPassed,
  onLessonComplete,
}) => {
  const nodePackIds = useMemo(() => node.packIds, [node.packIds]);
  const primaryPackId = useMemo(
    () =>
      nodePackIds[0] ||
      getUnitPackId(level, Math.max(1, node.unitNumber || 1)),
    [level, node.unitNumber, nodePackIds],
  );
  const audioState = useJlptAudioState();
  const teacherVoiceRef = useRef(teacherVoiceOn);
  teacherVoiceRef.current = teacherVoiceOn;
  const postCheckTimerRef = useRef<number | null>(null);
  const tapMismatchTimerRef = useRef<number | null>(null);

  // Multi-pack zero-lag preloading (especially for cross-unit Checkpoints!)
  useEffect(() => {
    void Promise.all(nodePackIds.map((p) => preloadJlptAudioPack(p)));
  }, [nodePackIds]);

  const [steps, setSteps] = useState<LessonStep[]>(() =>
    buildStepsForCourseNode(curriculum, node, {
      weakSpotKeys: loadWeakSpots(level),
      isGoldMode,
    }),
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [feedback, setFeedback] = useState<StepFeedbackState | null>(null);

  // Scoring & auto-requeue tracking
  const [checksTotal, setChecksTotal] = useState(0);
  const [checksPassed, setChecksPassed] = useState(0);
  const missedRef = useRef<JlptMistakeItem[]>([]);
  const requeuedIdsRef = useRef<Set<string>>(new Set());
  const completedAwardedRef = useRef(false);

  // Per-step interactive state
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [grammarNoteMode, setGrammarNoteMode] = useState<'bridge' | 'trap'>(
    'bridge',
  );

  // Tap-Match 4x4 state
  const [tapMatchedIds, setTapMatchedIds] = useState<string[]>([]);
  const [tapSelectedLeftId, setTapSelectedLeftId] = useState<string | null>(
    null,
  );
  const [tapSelectedRightId, setTapSelectedRightId] = useState<string | null>(
    null,
  );
  const [tapMismatchPair, setTapMismatchPair] = useState<{
    leftId: string;
    rightId: string;
  } | null>(null);
  const [tapMistakeCount, setTapMistakeCount] = useState(0);

  // Kanji stroke bridge state
  const [kanjiStrokeCount, setKanjiStrokeCount] = useState(0);
  const [kanjiGradeSignal, setKanjiGradeSignal] = useState(0);
  const [kanjiClearSignal, setKanjiClearSignal] = useState(0);

  // Reading passage state
  const [showFurigana, setShowFurigana] = useState(!isGoldMode);
  const [showPassageMy, setShowPassageMy] = useState(false);
  const [tappedToken, setTappedToken] = useState<FuriganaToken | null>(null);
  const [peekPassageOpen, setPeekPassageOpen] = useState(false);

  // Listening playback state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [activeWaveTick, setActiveWaveTick] = useState(0);
  const audioCancelRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  // Writing state
  const [writingText, setWritingText] = useState('');
  const [isGradingWriting, setIsGradingWriting] = useState(false);
  const writingTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = writingTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextH = Math.max(108, Math.min(220, el.scrollHeight + 6));
    el.style.height = `${nextH}px`;
  }, [writingText, stepIdx]);

  // Speaking state
  const [speakText, setSpeakText] = useState('');
  const [speakInterim, setSpeakInterim] = useState('');
  const [speakInputMode, setSpeakInputMode] = useState<'voice' | 'text'>(
    'voice',
  );
  const [voiceState, setVoiceState] = useState<
    'idle' | 'starting' | 'listening' | 'processing'
  >('idle');
  const [voiceBars, setVoiceBars] = useState<number[]>(ZERO_BARS);
  const [voiceErr, setVoiceErr] = useState<VoiceErrorInfo | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGradingSpeaking, setIsGradingSpeaking] = useState(false);
  const voiceSessionRef = useRef<KeigoVoiceSession | null>(null);
  const gotLiveTranscriptRef = useRef(false);
  const speakBaseRef = useRef('');

  const step = steps[Math.min(stepIdx, steps.length - 1)];
  const stepPackIds = useMemo(() => {
    const raw =
      'packIds' in step && Array.isArray(step.packIds) && step.packIds.length > 0
        ? [...step.packIds, ...nodePackIds]
        : [...nodePackIds];
    return Array.from(new Set(raw));
  }, [step, nodePackIds]);
  const stepPrimaryPackId = stepPackIds[0] || primaryPackId;

  const totalInteractiveSteps = Math.max(1, steps.length - 1);
  const displayStepNum = Math.min(stepIdx + 1, totalInteractiveSteps);
  const progressPct =
    step.kind === 'celebration'
      ? 100
      : Math.max(4, Math.round((stepIdx / totalInteractiveSteps) * 100));

  // Stop all active audio/mic/timers cleanly
  const stopAllMedia = useCallback(() => {
    audioCancelRef.current.cancelled = true;
    if (postCheckTimerRef.current !== null) {
      window.clearTimeout(postCheckTimerRef.current);
      postCheckTimerRef.current = null;
    }
    if (tapMismatchTimerRef.current !== null) {
      window.clearTimeout(tapMismatchTimerRef.current);
      tapMismatchTimerRef.current = null;
    }
    setIsPlayingAudio(false);
    stopAllJlptAudio();
    if (voiceSessionRef.current) {
      voiceSessionRef.current.abort();
      voiceSessionRef.current = null;
    }
    setVoiceState('idle');
    setVoiceBars(ZERO_BARS);
  }, []);

  const scheduleTeacherBurmese = useCallback(
    (text: string, customPacks?: string[], delayMs = 220) => {
      if (!teacherVoiceRef.current || !text) return;
      if (postCheckTimerRef.current !== null) {
        window.clearTimeout(postCheckTimerRef.current);
        postCheckTimerRef.current = null;
      }
      postCheckTimerRef.current = window.setTimeout(() => {
        postCheckTimerRef.current = null;
        if (!teacherVoiceRef.current) return;
        playJlptBurmese(text, { packIds: customPacks || stepPackIds });
      }, delayMs);
    },
    [stepPackIds],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllMedia();
    };
  }, [stopAllMedia]);

  // Animate soundwave bars gently while listening or ear-match audio is playing
  useEffect(() => {
    const earPlaying =
      step.kind === 'ear-match' &&
      audioState.isPlaying &&
      audioState.activeLang === 'jp';
    if (!isPlayingAudio && !earPlaying) return;
    const id = window.setInterval(() => {
      setActiveWaveTick((t) => (t + 1) % 100);
    }, 150);
    return () => window.clearInterval(id);
  }, [isPlayingAudio, step.kind, audioState.isPlaying, audioState.activeLang]);

  const playListeningDialogue = useCallback(
    (
      exercise: ListeningExercise,
      rate: number,
      targetPackId: string,
      opts?: { silentClick?: boolean },
    ) => {
      if (!opts?.silentClick) {
        unlockJlptAudio();
        playClick();
      }
      audioCancelRef.current.cancelled = true;
      const token = { cancelled: false };
      audioCancelRef.current = token;
      stopAllJlptAudio();
      setIsPlayingAudio(true);

      const dialogueKeyText = `DIALOGUE:${exercise.id}`;
      const run = async () => {
        await ensureJlptPackLoaded(targetPackId, 'jp');
        if (token.cancelled) return;

        if (isJlptClipLoaded('jp', dialogueKeyText, [targetPackId])) {
          playJlptJapanese(dialogueKeyText, {
            packIds: [targetPackId],
            rate,
            disableTtsFallback: true,
            onEnd: () => {
              if (!token.cancelled) setIsPlayingAudio(false);
            },
          });
          return;
        }

        const lines = exercise.speakers || [];
        if (lines.length === 0) {
          if (!token.cancelled) setIsPlayingAudio(false);
          return;
        }

        const playLine = (idx: number) => {
          if (token.cancelled || idx >= lines.length) {
            if (!token.cancelled) setIsPlayingAudio(false);
            return;
          }
          const line = lines[idx];
          if (isJlptClipLoaded('jp', line.line_ja, [targetPackId])) {
            playJlptJapanese(line.line_ja, {
              packIds: [targetPackId],
              rate,
              onEnd: () => {
                if (token.cancelled) return;
                window.setTimeout(() => playLine(idx + 1), 220);
              },
            });
          } else {
            const pitch = line.voice === 'male' ? 0.88 : 1.08;
            speakJapaneseWithPitch(line.line_ja, rate, pitch, () => {
              if (token.cancelled) return;
              window.setTimeout(() => playLine(idx + 1), 220);
            });
          }
        };
        playLine(0);
      };
      void run();
    },
    [],
  );

  // Reset per-step state & run Auto-Explaining Real Teacher Choreography on step enter
  useEffect(() => {
    stopAllMedia();
    setFeedback(null);
    setSelectedChoice(null);
    setGrammarNoteMode('bridge');
    setTapMatchedIds([]);
    setTapSelectedLeftId(null);
    setTapSelectedRightId(null);
    setTapMismatchPair(null);
    setTapMistakeCount(0);
    setKanjiStrokeCount(0);
    setKanjiGradeSignal(0);
    setKanjiClearSignal(0);
    setShowPassageMy(false);
    setTappedToken(null);
    setPeekPassageOpen(false);
    setWritingText('');
    setIsGradingWriting(false);
    setSpeakText('');
    setSpeakInterim('');
    setSpeakInputMode('voice');
    setVoiceErr(null);
    setIsTranscribing(false);
    setIsGradingSpeaking(false);

    if (step.kind === 'reading-passage') {
      setShowFurigana(!step.hideFurigana);
    }

    // Fire celebration completion reward exactly once
    if (step.kind === 'celebration' && !completedAwardedRef.current) {
      completedAwardedRef.current = true;
      playLevelUp();
      const accuracyPct =
        checksTotal > 0 ? Math.round((checksPassed / checksTotal) * 100) : 100;
      const xp = isGoldMode ? node.goldXpReward : node.xpReward;
      const coins = isGoldMode ? node.goldCoinsReward : node.coinsReward;
      onLessonComplete({
        node,
        isGoldMode,
        xp,
        coins,
        accuracyPct,
        missed: missedRef.current,
      });
      return;
    }

    // Ear-Match ALWAYS auto-plays Japanese clip on entry (pure ear training!)
    if (step.kind === 'ear-match') {
      playJlptJapanese(step.audioJa, {
        packIds: stepPackIds,
        rate: 1.0,
      });
      return;
    }

    // Auto-Explaining Teacher Choreography (when teacherVoiceOn is ON)
    if (!teacherVoiceRef.current) return;

    if (step.kind === 'teach-vocab') {
      playJlptSequence(
        [
          { lang: 'jp', text: step.token.surface, delayAfterMs: 260 },
          { lang: 'my', text: step.token.my },
        ],
        stepPackIds,
      );
    } else if (step.kind === 'teach-grammar') {
      playJlptSequence(
        [
          {
            lang: 'jp',
            text: step.card.examples[0]?.ja || step.card.pattern,
            delayAfterMs: 280,
          },
          { lang: 'my', text: step.card.meaning_my, delayAfterMs: 200 },
          { lang: 'my', text: step.card.burmese_bridge_my },
        ],
        stepPackIds,
      );
    } else if (step.kind === 'kanji-stroke') {
      playJlptSequence(
        [
          { lang: 'jp', text: step.spec.char, delayAfterMs: 250 },
          { lang: 'my', text: step.spec.mnemonic_my },
        ],
        Array.from(new Set(['kanji', ...stepPackIds])),
      );
    } else if (step.kind === 'listening-quiz') {
      playListeningDialogue(
        step.exercise,
        step.exercise.speed_hint || 1.0,
        stepPrimaryPackId,
        { silentClick: true },
      );
    } else if (step.kind === 'writing') {
      playJlptSequence(
        [
          { lang: 'my', text: step.task.scenario_my, delayAfterMs: 240 },
          { lang: 'jp', text: step.task.prompt_ja },
        ],
        stepPackIds,
      );
    } else if (step.kind === 'speaking') {
      playJlptSequence(
        [
          { lang: 'jp', text: step.turn.npc_ja, delayAfterMs: 260 },
          { lang: 'my', text: step.turn.goal_my },
        ],
        stepPackIds,
      );
    } else if (step.kind === 'reverse-recall') {
      playJlptBurmese(step.audioMy, { packIds: stepPackIds });
    } else if (step.kind === 'trap-spotter') {
      playJlptBurmese(step.trapAudioMy, { packIds: stepPackIds });
    }
  }, [stepIdx, step.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSpeakingMic = () => {
    unlockJlptAudio();
    playClick();
    stopAllJlptAudio();
    if (voiceState === 'listening' || voiceState === 'starting') {
      voiceSessionRef.current?.stop();
      return;
    }
    setVoiceErr(null);
    gotLiveTranscriptRef.current = false;
    speakBaseRef.current = speakText.trim();
    const session = startKeigoVoiceSession({
      onStateChange: (next) => {
        setVoiceState(next);
        if (next === 'idle') {
          voiceSessionRef.current = null;
          setSpeakInterim('');
        }
      },
      onTranscript: ({ finalText, interimText }) => {
        const cleanFinal = finalText.trim();
        const cleanInterim = interimText.trim();
        if (cleanFinal || cleanInterim) {
          gotLiveTranscriptRef.current = true;
          const base = speakBaseRef.current;
          if (cleanFinal) {
            setSpeakText(base ? `${base} ${cleanFinal}` : cleanFinal);
          }
          setSpeakInterim(cleanInterim);
        }
      },
      onLevels: (bars) => setVoiceBars(bars),
      onRecordedAudio: (blob) => {
        if (!gotLiveTranscriptRef.current) {
          setIsTranscribing(true);
          void transcribeJapaneseAudio(blob, API_BASE).then((tr) => {
            setIsTranscribing(false);
            if (tr.ok && tr.text) {
              const base = speakBaseRef.current;
              setSpeakText(base ? `${base} ${tr.text}` : tr.text);
              setVoiceErr(null);
            }
          });
        }
      },
      onError: (err) => setVoiceErr(err),
    });
    voiceSessionRef.current = session;
  };

  const requeueStepOnceBeforeCelebration = useCallback((failedStep: LessonStep) => {
    const baseId = failedStep.id.replace(/-retry$/, '');
    if (requeuedIdsRef.current.has(baseId)) return;
    requeuedIdsRef.current.add(baseId);
    setSteps((prev) => {
      const celIdx = prev.findIndex((s) => s.kind === 'celebration');
      const retryCopy = {
        ...failedStep,
        id: `${baseId}-retry`,
        isReview: true,
      } as LessonStep;
      if (celIdx < 0) return [...prev, retryCopy];
      return [...prev.slice(0, celIdx), retryCopy, ...prev.slice(celIdx)];
    });
  }, []);

  const handleAdvance = () => {
    playClick();
    stopAllMedia();
    if (stepIdx < steps.length - 1) {
      setStepIdx((i) => i + 1);
    }
  };

  const handleRetryInPlace = () => {
    playClick();
    setFeedback(null);
    if (step.kind === 'kanji-stroke') {
      setKanjiClearSignal((c) => c + 1);
    }
  };

  // Classic Duolingo 4x4 Tap-Match pair evaluator
  const evaluateTapMatchPair = (
    leftItem: TapMatchPair,
    rightItem: TapMatchPair,
    totalPairs: number,
    isWeakReview?: boolean,
    stepWeakKey?: string,
  ) => {
    if (tapMismatchTimerRef.current !== null) {
      window.clearTimeout(tapMismatchTimerRef.current);
      tapMismatchTimerRef.current = null;
    }

    if (leftItem.id === rightItem.id) {
      playCorrect(2);
      setTapSelectedLeftId(null);
      setTapSelectedRightId(null);
      setTapMismatchPair(null);

      if (tapMatchedIds.includes(leftItem.id)) return;
      const nextMatched = [...tapMatchedIds, leftItem.id];
      setTapMatchedIds(nextMatched);

      if (nextMatched.length >= totalPairs) {
        setChecksTotal((c) => c + 1);
        if (tapMistakeCount === 0) {
          setChecksPassed((c) => c + 1);
          if (isWeakReview && stepWeakKey) {
            clearWeakSpot(level, stepWeakKey);
          }
        }
        playXpSparkle();
        setFeedback({
          status: 'correct',
          headlineMy: 'တွဲဖက် ၄ ခုလုံး မှန်ကန်ပါတယ်!',
          detailMy:
            tapMistakeCount === 0
              ? 'အမှားမရှိဘဲ အားလုံး မှန်ကန်စွာ တွဲဖက်နိုင်ပါပြီ။'
              : `တွဲဖက်မှုအားလုံး ပြီးမြောက်ပါပြီ (ပြန်စမ်း ${tapMistakeCount} ကြိမ်)။`,
        });
      }
    } else {
      playWrong();
      recordWeakSpot(level, leftItem.weakSpotKey);
      recordWeakSpot(level, rightItem.weakSpotKey);
      setTapMistakeCount((c) => c + 1);
      setTapSelectedLeftId(null);
      setTapSelectedRightId(null);
      setTapMismatchPair({ leftId: leftItem.id, rightId: rightItem.id });
      tapMismatchTimerRef.current = window.setTimeout(() => {
        tapMismatchTimerRef.current = null;
        setTapMismatchPair(null);
      }, 450);
    }
  };

  const handleCheck = async () => {
    if (feedback) {
      handleAdvance();
      return;
    }

    // 1. Ear-Only Listen Match
    if (step.kind === 'ear-match') {
      if (selectedChoice === null) return;
      const isCorrect = selectedChoice === step.answerIdx;
      setChecksTotal((c) => c + 1);
      if (isCorrect) {
        setChecksPassed((c) => c + 1);
        playCorrect(2);
        if (step.isWeakSpotReview) {
          clearWeakSpot(level, step.weakSpotKey);
        }
      } else {
        playWrong();
        recordWeakSpot(level, step.weakSpotKey);
        missedRef.current.push({
          id: step.id,
          q_ja: step.revealJa,
          q_my: step.optionsMy[step.answerIdx] || step.instructionMy,
          explain_my: step.explainMy,
          addedAt: Date.now(),
        });
        requeueStepOnceBeforeCelebration(step);
      }

      const revealLine =
        !step.hideFurigana && step.reading && step.reading !== step.revealJa
          ? `${step.revealJa} (${step.reading})`
          : step.revealJa;

      setFeedback({
        status: isCorrect ? 'correct' : 'wrong',
        headlineMy: isCorrect
          ? 'မှန်ကန်ပါတယ်!'
          : `အဖြေမှန်: ${step.optionsMy[step.answerIdx] || ''}`,
        detailMy: step.explainMy,
        burmeseAudioText: step.explainMy,
        secondaryJa: revealLine,
      });
      scheduleTeacherBurmese(step.explainMy, stepPackIds, 220);
      return;
    }

    // 2. Reverse Recall (MY -> JP)
    if (step.kind === 'reverse-recall') {
      if (selectedChoice === null) return;
      const isCorrect = selectedChoice === step.answerIdx;
      setChecksTotal((c) => c + 1);
      if (isCorrect) {
        setChecksPassed((c) => c + 1);
        playCorrect(2);
        if (step.isWeakSpotReview) {
          clearWeakSpot(level, step.weakSpotKey);
        }
      } else {
        playWrong();
        recordWeakSpot(level, step.weakSpotKey);
        missedRef.current.push({
          id: step.id,
          q_ja: step.correctJa,
          q_my: step.promptMy,
          explain_my: step.explainMy,
          addedAt: Date.now(),
        });
        requeueStepOnceBeforeCelebration(step);
      }

      setFeedback({
        status: isCorrect ? 'correct' : 'wrong',
        headlineMy: isCorrect
          ? 'မှန်ကန်ပါတယ်!'
          : `အဖြေမှန်: ${step.correctJa}`,
        detailMy: step.explainMy,
        burmeseAudioText: step.explainMy,
        secondaryJa: step.correctJa,
      });
      scheduleTeacherBurmese(step.explainMy, stepPackIds, 220);
      return;
    }

    // 3. Trap-Spotter L1 Contrastive Check
    if (step.kind === 'trap-spotter') {
      if (selectedChoice === null) return;
      const isCorrect = selectedChoice === step.answerIdx;
      setChecksTotal((c) => c + 1);
      if (isCorrect) {
        setChecksPassed((c) => c + 1);
        playCorrect(2);
        if (step.isWeakSpotReview) {
          clearWeakSpot(level, step.weakSpotKey);
        }
      } else {
        playWrong();
        recordWeakSpot(level, step.weakSpotKey);
        missedRef.current.push({
          id: step.id,
          q_ja: step.questionJa,
          q_my: step.questionMy,
          explain_my: step.explainMy,
          addedAt: Date.now(),
        });
        requeueStepOnceBeforeCelebration(step);
      }

      setFeedback({
        status: isCorrect ? 'correct' : 'wrong',
        headlineMy: isCorrect
          ? 'အမှားထောင်ချောက် ကျော်ဖြတ်နိုင်ပါပြီ!'
          : `အဖြေမှန်: ${step.options[step.answerIdx] || ''}`,
        detailMy: step.explainMy,
        burmeseAudioText: step.explainMy,
      });
      scheduleTeacherBurmese(step.explainMy, stepPackIds, 220);
      return;
    }

    // 4. Multiple-choice steps (Reading Quiz, Listening Quiz, Boss Quiz)
    if (
      step.kind === 'reading-quiz' ||
      step.kind === 'listening-quiz' ||
      step.kind === 'boss-quiz'
    ) {
      if (selectedChoice === null) return;
      const answerIdx =
        step.kind === 'listening-quiz'
          ? step.exercise.answer_idx
          : step.question.answer_idx;
      const options =
        step.kind === 'listening-quiz'
          ? step.exercise.options
          : step.question.options;
      const explainMy =
        step.kind === 'listening-quiz'
          ? step.exercise.explain_my
          : step.question.explain_my;
      const isCorrect = selectedChoice === answerIdx;

      setChecksTotal((c) => c + 1);
      if (isCorrect) {
        setChecksPassed((c) => c + 1);
        playCorrect(2);
        if (step.isWeakSpotReview && step.weakSpotKey) {
          clearWeakSpot(level, step.weakSpotKey);
        }
      } else {
        playWrong();
        if (step.weakSpotKey) {
          recordWeakSpot(level, step.weakSpotKey);
        }
        const qJa =
          step.kind === 'listening-quiz'
            ? step.exercise.question_ja
            : step.question.q_ja;
        const qMy =
          step.kind === 'listening-quiz'
            ? step.exercise.question_my
            : step.question.q_my;
        missedRef.current.push({
          id: step.id,
          q_ja: qJa,
          q_my: qMy,
          explain_my: explainMy,
          addedAt: Date.now(),
        });
        requeueStepOnceBeforeCelebration(step);
      }

      const transcriptSnippet =
        step.kind === 'listening-quiz'
          ? step.exercise.speakers
              .map((s) => `${s.name}: ${s.line_ja}`)
              .join(' / ')
          : undefined;

      setFeedback({
        status: isCorrect ? 'correct' : 'wrong',
        headlineMy: isCorrect
          ? 'မှန်ကန်ပါတယ်!'
          : `အဖြေမှန်: ${options[answerIdx] || ''}`,
        detailMy: explainMy,
        burmeseAudioText: explainMy,
        secondaryJa: transcriptSnippet,
      });
      scheduleTeacherBurmese(explainMy, stepPackIds, 220);
      return;
    }

    // 5. Kanji Stroke Canvas step
    if (step.kind === 'kanji-stroke') {
      if (kanjiStrokeCount === 0) return;
      setKanjiGradeSignal((c) => c + 1);
      return;
    }

    // 6. Work-Writing step
    if (step.kind === 'writing') {
      const trimmed = writingText.trim();
      if (!trimmed || isGradingWriting) return;
      playClick();
      setIsGradingWriting(true);
      let result: JlptWritingGradeResult;
      try {
        const res = await gradeJlptWriting({
          level,
          task_type: step.task.task_type,
          prompt_my: step.task.scenario_my,
          prompt_ja: step.task.prompt_ja,
          model_answer_ja: step.task.model_answer_ja,
          required_patterns: step.task.required_patterns,
          user_text_ja: trimmed,
          phone: studentPhone,
        });
        if (res.ok && res.result) {
          result = res.result;
        } else {
          result = localGradeWritingFallback(
            trimmed,
            step.task.required_patterns,
            step.task.model_answer_ja,
          );
        }
      } catch {
        result = localGradeWritingFallback(
          trimmed,
          step.task.required_patterns,
          step.task.model_answer_ja,
        );
      }
      setIsGradingWriting(false);
      setChecksTotal((c) => c + 1);
      if (result.passed) {
        setChecksPassed((c) => c + 1);
        playCorrect(2);
      } else {
        playWrong();
      }
      setFeedback({
        status: result.passed ? 'correct' : 'wrong',
        headlineMy: result.passed
          ? `ကောင်းမွန်ပါတယ် (${result.score}%)`
          : `ပြန်လည်ပြင်ဆင်ကြည့်ပါ (${result.score}%)`,
        detailMy: result.key_fix_my || result.feedback_my,
        burmeseAudioText: step.task.model_my,
        secondaryJa: result.corrected_ja || step.task.model_answer_ja,
        scorePct: result.score,
        allowRetryInPlace: !result.passed,
      });
      if (teacherVoiceRef.current && step.task.model_answer_ja) {
        if (postCheckTimerRef.current !== null) {
          window.clearTimeout(postCheckTimerRef.current);
        }
        postCheckTimerRef.current = window.setTimeout(() => {
          postCheckTimerRef.current = null;
          if (!teacherVoiceRef.current) return;
          playJlptJapanese(step.task.model_answer_ja, { packIds: stepPackIds });
        }, 240);
      }
      return;
    }

    // 7. Speaking / 面接 Voice step
    if (step.kind === 'speaking') {
      const fullText = `${speakText} ${speakInterim}`.trim();
      if (!fullText || isGradingSpeaking) return;
      if (voiceSessionRef.current) {
        voiceSessionRef.current.stop();
      }
      playClick();
      setIsGradingSpeaking(true);

      const history: SenseiChatHistoryItem[] = [
        {
          role: 'npc',
          text_ja: step.turn.npc_ja,
          text_my: step.turn.npc_my,
        },
      ];

      let result: SenseiChatTurnResult;
      try {
        const res = await sendSenseiChatTurn({
          level,
          industry: step.roleplay.industry,
          scenario_title: step.roleplay.title_my,
          role_persona: `${step.roleplay.npc_name} (${step.roleplay.npc_role})`,
          history,
          user_text_ja: fullText,
          turn_index: step.turnIndex,
          expected_markers: step.turn.expected_markers,
          model_reply_ja: step.turn.model_reply_ja,
          phone: studentPhone,
        });
        if (res.ok && res.result) {
          result = res.result;
        } else {
          result = localSenseiTurnFallback(
            fullText,
            step.turn.expected_markers,
            step.turn.model_reply_ja,
            node.isZeroKanji,
          );
        }
      } catch {
        result = localSenseiTurnFallback(
          fullText,
          step.turn.expected_markers,
          step.turn.model_reply_ja,
          node.isZeroKanji,
        );
      }

      setIsGradingSpeaking(false);
      setChecksTotal((c) => c + 1);
      if (result.passed_turn) {
        setChecksPassed((c) => c + 1);
        playCorrect(2);
      } else {
        playWrong();
      }
      setFeedback({
        status: result.passed_turn ? 'correct' : 'wrong',
        headlineMy: result.passed_turn
          ? `ကောင်းမွန်စွာ ပြန်ဖြေနိုင်ပါတယ် (${result.score}%)`
          : `ထပ်မံပြောကြည့်ပါ (${result.score}%)`,
        detailMy: result.coaching_my || result.reply_my,
        burmeseAudioText: step.turn.model_reply_my,
        secondaryJa: result.reply_ja || step.turn.model_reply_ja,
        scorePct: result.score,
        allowRetryInPlace: !result.passed_turn,
      });
      if (teacherVoiceRef.current && step.turn.model_reply_ja) {
        if (postCheckTimerRef.current !== null) {
          window.clearTimeout(postCheckTimerRef.current);
        }
        postCheckTimerRef.current = window.setTimeout(() => {
          postCheckTimerRef.current = null;
          if (!teacherVoiceRef.current) return;
          playJlptJapanese(step.turn.model_reply_ja, { packIds: stepPackIds });
        }, 240);
      }
    }
  };

  const handleKanjiGradeSummary = useCallback(
    (summary: StrokeCanvasGradeSummary | null) => {
      if (!summary) {
        setFeedback(null);
        return;
      }
      setChecksTotal((c) => c + 1);
      if (summary.passed) {
        setChecksPassed((c) => c + 1);
        if (step.kind === 'kanji-stroke') {
          onRecordKanjiPassed(node.unitId, step.spec.char);
        }
      }
      const isKanaTarget =
        step.kind === 'kanji-stroke' &&
        (isKanaOnlyChar(step.spec.char) || node.isZeroKanji);
      setFeedback({
        status: summary.passed ? 'correct' : 'wrong',
        headlineMy: summary.passed
          ? isKanaTarget
            ? `အက္ခရာလက်ရေး အောင်မြင်ပါတယ် (${summary.score}%)`
            : `ခန်ဂျိလက်ရေး အောင်မြင်ပါတယ် (${summary.score}%)`
          : `ထပ်မံရေးဆွဲကြည့်ပါ (${summary.score}%)`,
        detailMy: summary.feedback_my,
        burmeseAudioText:
          step.kind === 'kanji-stroke' ? step.spec.mnemonic_my : undefined,
        scorePct: summary.score,
        allowRetryInPlace: !summary.passed,
      });
    },
    [node.isZeroKanji, node.unitId, onRecordKanjiPassed, step],
  );

  // Determine whether current step is passive (Continue immediately) or interactive (Check first)
  const isPassiveStep =
    step.kind === 'teach-vocab' ||
    step.kind === 'teach-grammar' ||
    step.kind === 'reading-passage' ||
    step.kind === 'celebration';

  const canSubmitCheck = (() => {
    if (
      step.kind === 'reading-quiz' ||
      step.kind === 'listening-quiz' ||
      step.kind === 'boss-quiz' ||
      step.kind === 'ear-match' ||
      step.kind === 'reverse-recall' ||
      step.kind === 'trap-spotter'
    ) {
      return selectedChoice !== null;
    }
    if (step.kind === 'kanji-stroke') return kanjiStrokeCount > 0;
    if (step.kind === 'writing')
      return writingText.trim().length > 0 && !isGradingWriting;
    if (step.kind === 'speaking') {
      return (
        `${speakText} ${speakInterim}`.trim().length > 0 &&
        !isGradingSpeaking &&
        !isTranscribing
      );
    }
    return false;
  })();

  const accuracyPct =
    checksTotal > 0 ? Math.round((checksPassed / checksTotal) * 100) : 100;
  const earnedXp = isGoldMode ? node.goldXpReward : node.xpReward;
  const earnedCoins = isGoldMode ? node.goldCoinsReward : node.coinsReward;
  const isKanaStrokeStep =
    step.kind === 'kanji-stroke' &&
    (isKanaOnlyChar(step.spec.char) || node.isZeroKanji);
  const stepLabelMy =
    step.kind === 'speaking' && (node.isZeroKanji || !step.roleplay.is_interview)
      ? 'စကားပြော'
      : LESSON_STEP_LABELS_MY[step.kind].label;
  const isWeakSpotStep =
    'isWeakSpotReview' in step && Boolean(step.isWeakSpotReview);

  return (
    <div
      data-testid="jlpt-lesson-fullscreen"
      data-node-id={node.id}
      data-node-kind={node.kind}
      data-gold-mode={isGoldMode ? 'true' : 'false'}
      data-audio-plays={audioState.playCount}
      data-audio-last-lang={audioState.lastLang || ''}
      data-audio-last-pack={audioState.lastPack || ''}
      data-audio-source={audioState.lastSource || ''}
      data-audio-speaking={audioState.isPlaying ? 'true' : 'false'}
      className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#12141A] studio-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`JLPT ${level} ${node.titleMy}`}
    >
      {/* ZONE 1: MINIMAL TOP BAR — Exit + Progress Bar + Teacher Voice Toggle + Step Counter */}
      <header className="h-12 sm:h-14 shrink-0 px-3 sm:px-6 flex items-center gap-2 sm:gap-3 max-w-[720px] w-full mx-auto">
        <button
          type="button"
          data-testid="jlpt-lesson-exit-btn"
          onClick={() => {
            playClick();
            stopAllMedia();
            onExit();
          }}
          className="w-9 h-9 rounded-full bg-[#1B1E27] hover:bg-[#242836] border border-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer transition"
          aria-label="Exit Lesson"
        >
          <X className="w-4 h-4" strokeWidth={2.5} />
        </button>

        {/* Thick Animated Duolingo Progress Bar */}
        <div
          data-testid="jlpt-lesson-progress"
          className="flex-1 min-w-[64px] h-3.5 rounded-full bg-[#242836] border border-[#2E3342] overflow-hidden p-0.5"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full progress-sheen transition-all duration-300 ease-out ${
              isGoldMode
                ? 'bg-gradient-to-r from-[#F0B44C] to-[#FDE68A]'
                : 'bg-gradient-to-r from-[#28C295] to-[#4CE0B3]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Compact Burmese Teacher Voice Toggle (Default ON) */}
        <TeacherVoiceToggleButton
          teacherVoiceOn={teacherVoiceOn}
          isSpeakingMy={audioState.isPlaying && audioState.activeLang === 'my'}
          onToggle={onToggleTeacherVoice}
        />

        {/* Tiny Step Counter Pill */}
        <div className="px-2 sm:px-2.5 py-1 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[11px] font-extrabold font-latin text-[#F5F2EC] shrink-0 tabular-nums">
          {step.kind === 'celebration'
            ? 'DONE'
            : `${displayStepNum} / ${totalInteractiveSteps}`}
        </div>
      </header>

      {/* ZONE 2: CENTERED SINGLE-FOCUS LEARNING STAGE (STRICT ZERO SCROLL) */}
      <main
        data-testid="jlpt-lesson-stage"
        className="flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden px-3.5 sm:px-4 py-1.5 sm:py-2"
      >
        {/* Subtle Single-Row Step Kind Tag + Weak-Spot / Gold Badge (Zero Extra Height!) */}
        {step.kind !== 'celebration' && (
          <div className="mb-1.5 flex items-center justify-center gap-1.5 shrink-0 max-w-full">
            {isKanaStrokeStep ? (
              <span
                data-testid="jlpt-step-kind"
                data-step-kind={step.kind}
                className="px-3 py-0.5 rounded-full bg-[#1B1E27] border border-[#F0B44C]/45 text-[11px] font-extrabold font-my-heading text-[#F0B44C]"
              >
                KANA · အက္ခရာရေးဆွဲ
              </span>
            ) : (
              <>
                <span
                  data-testid="jlpt-step-kind"
                  data-step-kind={step.kind}
                  className="px-2.5 py-0.5 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[10px] font-extrabold font-latin text-[#F0B44C] tracking-wider shrink-0"
                >
                  {LESSON_STEP_LABELS_MY[step.kind].badge}
                </span>
                <span className="font-my-heading text-xs font-semibold text-[#A1A6B4] shrink-0">
                  {stepLabelMy}
                </span>
              </>
            )}
            {isGoldMode && (
              <span
                data-testid="jlpt-gold-mode-badge"
                className="px-2 py-0.5 rounded-full bg-[#2A200E] border border-[#F0B44C]/55 text-[10px] font-extrabold font-latin text-[#F7C766] inline-flex items-center gap-1 shrink-0"
              >
                <Crown className="w-3 h-3" strokeWidth={2.4} />
                <span>GOLD</span>
              </span>
            )}
            {isWeakSpotStep && (
              <span
                data-testid="jlpt-weak-spot-badge"
                className="px-2 py-0.5 rounded-full bg-[#2A200E] border border-[#F0B44C]/55 text-[10px] font-bold font-my-heading text-[#F7C766] inline-flex items-center gap-1 shrink-0"
              >
                <Flame className="w-3 h-3 text-[#F0B44C]" strokeWidth={2.4} />
                <span>အားနည်းချက် ပြန်သင်</span>
              </span>
            )}
            {'isReview' in step && step.isReview && (
              <span className="px-2 py-0.5 rounded-full bg-[#E5534B]/20 border border-[#E5534B]/40 text-[10px] font-bold font-my-heading text-[#FF8F8C] shrink-0">
                ပြန်လေ့ကျင့်
              </span>
            )}
          </div>
        )}

        {/* ==================== STEP A1: TEACH VOCAB ==================== */}
        {step.kind === 'teach-vocab' && (() => {
          const isShortKana =
            step.token.surface.length <= 2 &&
            /^[\u3040-\u309F\u30A0-\u30FF]+$/.test(step.token.surface);
          const primaryReading = step.hideFurigana
            ? ''
            : step.token.reading || step.token.pitch || '';
          const showSecondaryPitch = Boolean(
            !step.hideFurigana &&
              step.token.pitch &&
              step.token.pitch !== primaryReading &&
              step.token.pitch !== step.token.surface,
          );
          const isSpeakingJp =
            audioState.isPlaying &&
            audioState.activeLang === 'jp' &&
            audioState.activeKey === audioKey(step.token.surface);
          const isSpeakingMy =
            audioState.isPlaying &&
            audioState.activeLang === 'my' &&
            audioState.activeKey === audioKey(step.token.my);
          return (
            <div className="w-full max-w-[480px] rounded-[26px] bg-[#1B1E27] border border-[#2E3342] p-5 sm:p-6 shadow-2xl flex flex-col items-center text-center gap-3">
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  data-testid="jlpt-vocab-surface-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(step.token.surface, {
                      packIds: stepPackIds,
                    });
                  }}
                  className={`font-jp font-extrabold leading-snug rounded-2xl px-3 py-0.5 cursor-pointer transition ${
                    isShortKana
                      ? 'text-5xl sm:text-6xl'
                      : 'text-3xl sm:text-4xl'
                  } ${
                    isSpeakingJp
                      ? 'text-[#7BF0CC] bg-[#28C295]/12 ring-1 ring-[#28C295]/50'
                      : 'text-[#F5F2EC] hover:text-[#7BF0CC]'
                  }`}
                  aria-label="Replay Japanese pronunciation"
                >
                  {step.token.surface}
                </button>

                {primaryReading && (
                  <div
                    data-testid="jlpt-vocab-pronunciation"
                    className="inline-flex items-center justify-center px-4 py-1.5 rounded-2xl bg-[#F0B44C]/14 border border-[#F0B44C]/45"
                  >
                    <span className="font-my-heading text-base sm:text-lg font-extrabold text-[#F0B44C] leading-snug">
                      {conciseText(primaryReading, 52)}
                    </span>
                  </div>
                )}
                {showSecondaryPitch && (
                  <div className="font-jp text-xs font-semibold text-[#7BF0CC] leading-snug">
                    {conciseText(step.token.pitch!, 36)}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(step.token.surface, {
                      packIds: stepPackIds,
                      rate: 1.0,
                    });
                  }}
                  className={`btn-tactile btn-neutral px-5 min-h-[44px] rounded-2xl text-xs font-bold inline-flex items-center gap-2 border transition ${
                    isSpeakingJp
                      ? 'border-[#4CE0B3] text-[#7BF0CC]'
                      : 'border-[#28C295]/40 text-[#28C295]'
                  }`}
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.3} />
                  <span className="font-my-heading">အသံနားထောင်</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(step.token.surface, {
                      packIds: stepPackIds,
                      rate: 0.72,
                    });
                  }}
                  className="px-3.5 min-h-[44px] rounded-2xl bg-[#0D0F14] hover:bg-[#242836] border border-[#2E3342] text-xs font-bold font-latin text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer transition"
                >
                  0.7x
                </button>
              </div>

              <button
                type="button"
                data-testid="jlpt-vocab-burmese-audio-btn"
                onClick={() => {
                  unlockJlptAudio();
                  playClick();
                  playJlptBurmese(step.token.my, { packIds: stepPackIds });
                }}
                className={`w-full rounded-2xl bg-[#0D0F14] border px-4 py-3 flex items-center justify-between gap-2.5 cursor-pointer transition ${
                  isSpeakingMy
                    ? 'border-[#28C295] ring-1 ring-[#28C295]/45'
                    : 'border-[#2E3342] hover:border-[#28C295]/50'
                }`}
                aria-label="Replay Burmese teacher explanation"
              >
                <div className="min-w-0 flex-1 space-y-1 text-center">
                  <div className="font-my-heading text-base sm:text-lg font-bold text-[#F5F2EC] leading-snug">
                    {conciseText(step.token.my, 72)}
                  </div>
                  <div className="font-latin text-xs text-[#A1A6B4] leading-snug">
                    {conciseText(step.token.en, 56)}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition ${
                    isSpeakingMy
                      ? 'bg-[#28C295] text-[#081C15]'
                      : 'bg-[#1B1E27] text-[#28C295]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                </span>
              </button>
            </div>
          );
        })()}

        {/* ==================== STEP A2: TEACH GRAMMAR ==================== */}
        {step.kind === 'teach-grammar' && (() => {
          const activeGrammarNoteMy =
            grammarNoteMode === 'bridge'
              ? step.card.burmese_bridge_my
              : step.card.l1_trap_warning_my;
          const isSpeakingGrammarNote =
            audioState.isPlaying &&
            audioState.activeLang === 'my' &&
            audioState.activeKey === audioKey(activeGrammarNoteMy);
          const grammarPrimaryJa =
            step.card.examples[0]?.ja || step.card.pattern;
          const isSpeakingGrammarJa =
            audioState.isPlaying &&
            audioState.activeLang === 'jp' &&
            audioState.activeKey === audioKey(grammarPrimaryJa);
          return (
            <div className="w-full max-w-[520px] rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-3.5 sm:p-5 shadow-2xl space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <h2 className="font-jp text-lg sm:text-xl font-extrabold text-[#F5F2EC] leading-snug">
                    {conciseText(step.card.pattern, 56)}
                  </h2>
                  {step.card.reading &&
                    step.card.reading !== step.card.pattern && (
                      <div
                        data-testid="jlpt-grammar-pronunciation"
                        className="font-my-body text-xs sm:text-sm font-bold text-[#F0B44C] leading-snug"
                      >
                        {conciseText(step.card.reading, 74)}
                      </div>
                    )}
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptBurmese(step.card.meaning_my, {
                        packIds: stepPackIds,
                      });
                    }}
                    className="text-left font-my-heading text-xs sm:text-sm font-bold text-[#28C295] hover:text-[#6EE7C8] leading-snug cursor-pointer transition"
                  >
                    {conciseText(step.card.meaning_my, 82)}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(grammarPrimaryJa, {
                      packIds: stepPackIds,
                    });
                  }}
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                    isSpeakingGrammarJa
                      ? 'bg-[#28C295] text-[#081C15]'
                      : 'bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C]'
                  }`}
                  aria-label="Play grammar example"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.3} />
                </button>
              </div>

              {/* Compact Single-Card Switch: Burmese Bridge vs Red L1 Trap (Zero Overflow!) */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0D0F14] border border-[#2E3342]">
                  <button
                    type="button"
                    data-testid="jlpt-grammar-tab-bridge"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      setGrammarNoteMode('bridge');
                      if (teacherVoiceOn) {
                        playJlptBurmese(step.card.burmese_bridge_my, {
                          packIds: stepPackIds,
                        });
                      }
                    }}
                    className={`h-8 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      grammarNoteMode === 'bridge'
                        ? 'bg-[#132A23] text-[#28C295] border border-[#28C295]/40'
                        : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                    <span className="font-my-heading truncate">မြန်မာရှင်းလင်းချက်</span>
                  </button>
                  <button
                    type="button"
                    data-testid="jlpt-grammar-tab-trap"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      setGrammarNoteMode('trap');
                      if (teacherVoiceOn) {
                        playJlptBurmese(step.card.l1_trap_warning_my, {
                          packIds: stepPackIds,
                        });
                      }
                    }}
                    className={`h-8 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      grammarNoteMode === 'trap'
                        ? 'bg-[#2D151B] text-[#FF8F8C] border border-[#E5534B]/45'
                        : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                    <span className="font-my-heading truncate">အမှားသတိပေးချက်</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="jlpt-grammar-burmese-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(activeGrammarNoteMy, {
                      packIds: stepPackIds,
                    });
                  }}
                  className={`w-full text-left rounded-2xl px-3.5 py-2 border text-xs font-my-body leading-relaxed flex items-start justify-between gap-2 cursor-pointer transition ${
                    grammarNoteMode === 'bridge'
                      ? isSpeakingGrammarNote
                        ? 'bg-[#132A23] border-[#4CE0B3] text-[#D7F5EA]'
                        : 'bg-[#132A23]/75 border-[#28C295]/30 text-[#D7F5EA] hover:border-[#28C295]/60'
                      : isSpeakingGrammarNote
                        ? 'bg-[#2D151B] border-[#FF8F8C] text-[#FFD6D4]'
                        : 'bg-[#2D151B]/80 border-[#E5534B]/35 text-[#FFD6D4] hover:border-[#E5534B]/65'
                  }`}
                  aria-label="Replay Burmese grammar note"
                >
                  <p className="min-w-0 flex-1">
                    {conciseText(activeGrammarNoteMy, 136)}
                  </p>
                  <span
                    aria-hidden="true"
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition ${
                      isSpeakingGrammarNote
                        ? 'bg-[#28C295] text-[#081C15]'
                        : grammarNoteMode === 'bridge'
                          ? 'bg-[#0D0F14]/70 text-[#28C295]'
                          : 'bg-[#0D0F14]/70 text-[#FF8F8C]'
                    }`}
                  >
                    <Volume2 className="w-3 h-3" strokeWidth={2.4} />
                  </span>
                </button>
              </div>

              {/* 1 Concise Workplace Example with Beginner Pronunciation */}
              {step.card.examples[0] && (
                <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] px-3.5 py-2 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          unlockJlptAudio();
                          playClick();
                          playJlptJapanese(step.card.examples[0].ja, {
                            packIds: stepPackIds,
                          });
                        }}
                        className="text-left font-jp text-sm font-bold text-[#F5F2EC] hover:text-[#7BF0CC] leading-snug cursor-pointer transition"
                      >
                        {conciseText(step.card.examples[0].ja, 64)}
                      </button>
                      {step.card.examples[0].reading &&
                        step.card.examples[0].reading !==
                          step.card.examples[0].ja && (
                          <div className="font-my-body text-[11px] font-semibold text-[#F0B44C] leading-snug">
                            {conciseText(step.card.examples[0].reading, 74)}
                          </div>
                        )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        unlockJlptAudio();
                        playClick();
                        playJlptJapanese(step.card.examples[0].ja, {
                          packIds: stepPackIds,
                        });
                      }}
                      className="w-7 h-7 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#28C295] flex items-center justify-center shrink-0 cursor-pointer transition"
                      aria-label="Play example sentence"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptBurmese(step.card.examples[0].my, {
                        packIds: stepPackIds,
                      });
                    }}
                    className="text-left font-my-body text-xs text-[#A1A6B4] hover:text-[#F5F2EC] leading-snug cursor-pointer transition"
                  >
                    {conciseText(step.card.examples[0].my, 76)}
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* ==================== STEP NEW-1: EAR-ONLY LISTEN MATCH ==================== */}
        {step.kind === 'ear-match' && (() => {
          const isSpeakingEarJa =
            audioState.isPlaying &&
            audioState.activeLang === 'jp' &&
            audioState.activeKey === audioKey(step.audioJa);
          return (
            <div className="w-full max-w-[500px] space-y-2.5">
              {/* Big Glowing Audio Orb Card (Japanese text HIDDEN until Check!) */}
              <div className="rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-4 py-3 shadow-xl flex flex-col items-center gap-2">
                <p className="font-my-heading text-xs font-bold text-[#F0B44C] text-center leading-snug">
                  {conciseText(step.instructionMy, 64)}
                </p>

                <div className="flex items-center justify-center gap-3">
                  <div className="relative w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] flex items-center justify-center overflow-hidden">
                    {isSpeakingEarJa && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-1 rounded-full border-2 border-[#28C295]/75 node-pulse-ring"
                      />
                    )}
                    <button
                      type="button"
                      data-testid="ear-match-play-btn"
                      onClick={() => {
                        unlockJlptAudio();
                        playClick();
                        playJlptJapanese(step.audioJa, {
                          packIds: stepPackIds,
                          rate: 1.0,
                        });
                      }}
                      className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#28C295] to-[#1D9E78] text-[#081C15] shadow-[0_5px_0_#11664C] flex items-center justify-center cursor-pointer transition active:translate-y-[2px]"
                      aria-label="Play Japanese ear-match audio"
                    >
                      <Volume2 className="w-7 h-7" strokeWidth={2.4} />
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="ear-match-slow-btn"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(step.audioJa, {
                        packIds: stepPackIds,
                        rate: 0.72,
                      });
                    }}
                    className="h-10 px-3.5 rounded-2xl bg-[#242836] hover:bg-[#2E3342] border border-[#F0B44C]/40 text-xs font-extrabold font-latin text-[#F0B44C] inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Headphones className="w-4 h-4" strokeWidth={2.2} />
                    <span>0.7x</span>
                  </button>
                </div>

                {/* Animated Soundwave / Post-Check Japanese Reveal */}
                {feedback ? (
                  <div
                    data-testid="ear-match-reveal"
                    className="px-3 py-1 rounded-xl bg-[#0D0F14] border border-[#28C295]/40 font-jp text-sm font-extrabold text-[#7BF0CC] text-center leading-snug"
                  >
                    {conciseText(step.revealJa, 44)}
                  </div>
                ) : (
                  <div
                    aria-hidden="true"
                    className="h-4 flex items-center justify-center gap-1"
                  >
                    {ZERO_BARS.map((_, i) => {
                      const h = isSpeakingEarJa
                        ? 24 +
                          (Math.sin(activeWaveTick * 0.7 + i * 0.9) + 1) * 38
                        : 18 + ((i * 7) % 18);
                      return (
                        <span
                          key={i}
                          className={`w-1 rounded-full transition-all duration-150 ${
                            isSpeakingEarJa ? 'bg-[#28C295]' : 'bg-[#2E3342]'
                          }`}
                          style={{ height: `${Math.round(h)}%` }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4 Crisp Burmese Meaning Choice Tiles (Compact Zero-Scroll Fit) */}
              <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
                {step.optionsMy.map((opt, idx) => {
                  const isSelected = selectedChoice === idx;
                  const isAnswer = idx === step.answerIdx;
                  let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                    'idle';
                  if (feedback) {
                    if (isAnswer) tileState = 'correct';
                    else if (isSelected) tileState = 'wrong';
                  } else if (isSelected) {
                    tileState = 'selected';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`ear-match-option-${idx}`}
                      disabled={Boolean(feedback)}
                      data-state={tileState === 'idle' ? undefined : tileState}
                      onClick={() => {
                        unlockJlptAudio();
                        playClick();
                        setSelectedChoice(idx);
                      }}
                      className="choice-tile !min-h-[44px] px-3 py-1.5 flex items-center gap-2.5 text-left"
                    >
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                          tileState === 'correct'
                            ? 'bg-[#28C295] text-[#081C15]'
                            : tileState === 'wrong'
                              ? 'bg-[#E5534B] text-[#F5F2EC]'
                              : tileState === 'selected'
                                ? 'bg-[#F0B44C] text-[#1F1504]'
                                : 'bg-[#242836] text-[#A1A6B4]'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="font-my-body text-xs sm:text-sm font-semibold text-[#F5F2EC] leading-snug">
                        {conciseText(opt, 60)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ==================== STEP NEW-2: REVERSE RECALL (MY -> JP) ==================== */}
        {step.kind === 'reverse-recall' && (() => {
          const isSpeakingPromptMy =
            audioState.isPlaying &&
            audioState.activeLang === 'my' &&
            audioState.activeKey === audioKey(step.audioMy);
          return (
            <div className="w-full max-w-[500px] space-y-2.5">
              {/* Burmese Meaning Prompt Card + Replay Speaker */}
              <div className="rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-4 py-3 shadow-xl flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-my-heading text-[11px] font-bold text-[#F0B44C]">
                    မြန်မာအဓိပ္ပာယ်အတွက် ဂျပန်စကားလုံး ရွေးပါ
                  </div>
                  <p className="font-my-heading text-base sm:text-lg font-extrabold text-[#F5F2EC] leading-snug">
                    {conciseText(step.promptMy, 72)}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="reverse-recall-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(step.audioMy, { packIds: stepPackIds });
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition border ${
                    isSpeakingPromptMy
                      ? 'bg-[#28C295] border-[#6EE7C8] text-[#081C15]'
                      : 'bg-[#132A23] hover:bg-[#193B30] border-[#28C295]/45 text-[#6EE7C8]'
                  }`}
                  aria-label="Replay Burmese prompt"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.4} />
                </button>
              </div>

              {/* 4 Crisp Japanese Choice Tiles — tapping IMMEDIATELY speaks JP option! */}
              <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
                {step.options.map((opt, idx) => {
                  const isSelected = selectedChoice === idx;
                  const isAnswer = idx === step.answerIdx;
                  let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                    'idle';
                  if (feedback) {
                    if (isAnswer) tileState = 'correct';
                    else if (isSelected) tileState = 'wrong';
                  } else if (isSelected) {
                    tileState = 'selected';
                  }
                  const showReading = Boolean(
                    !step.hideFurigana &&
                      opt.reading &&
                      opt.reading !== opt.surface,
                  );
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`reverse-recall-option-${idx}`}
                      disabled={Boolean(feedback)}
                      data-state={tileState === 'idle' ? undefined : tileState}
                      onClick={() => {
                        unlockJlptAudio();
                        playClick();
                        setSelectedChoice(idx);
                        playJlptJapanese(opt.surface, {
                          packIds: [opt.packId, ...stepPackIds],
                        });
                      }}
                      className="choice-tile !min-h-[46px] px-3 py-1.5 flex items-center gap-2.5 text-left"
                    >
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                          tileState === 'correct'
                            ? 'bg-[#28C295] text-[#081C15]'
                            : tileState === 'wrong'
                              ? 'bg-[#E5534B] text-[#F5F2EC]'
                              : tileState === 'selected'
                                ? 'bg-[#F0B44C] text-[#1F1504]'
                                : 'bg-[#242836] text-[#A1A6B4]'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC] leading-snug">
                          {conciseText(opt.surface, 36)}
                        </div>
                        {showReading && (
                          <div className="font-my-body text-[11px] font-semibold text-[#F0B44C]/90 leading-tight">
                            {conciseText(opt.reading, 40)}
                          </div>
                        )}
                      </div>
                      <Volume2
                        className="w-3.5 h-3.5 text-[#6E6C67] shrink-0"
                        strokeWidth={2.2}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ==================== STEP NEW-3: TAP-MATCH 4x4 PAIRS ==================== */}
        {step.kind === 'tap-match' && (
          <div className="w-full max-w-md space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <p className="font-my-heading text-xs sm:text-sm font-bold text-[#F5F2EC] leading-snug">
                {conciseText(step.titleMy, 44)}
              </p>
              <span
                data-testid="tap-match-counter"
                className="px-2.5 py-0.5 rounded-full bg-[#132A23] border border-[#28C295]/45 font-latin text-[11px] font-extrabold text-[#6EE7C8] shrink-0 tabular-nums"
              >
                {tapMatchedIds.length} / {step.pairs.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 w-full max-w-md">
              {/* Left Column: 4 Japanese Tiles */}
              <div className="flex flex-col gap-2">
                {step.leftItems.map((item, idx) => {
                  const isMatched = tapMatchedIds.includes(item.id);
                  const isSelected = tapSelectedLeftId === item.id;
                  const isMismatch = tapMismatchPair?.leftId === item.id;
                  const tileState = isMatched
                    ? 'correct'
                    : isMismatch
                      ? 'wrong'
                      : isSelected
                        ? 'selected'
                        : undefined;
                  const showReading = Boolean(
                    !step.hideFurigana &&
                      item.reading &&
                      item.reading !== item.jp,
                  );

                  return (
                    <button
                      key={`left-${item.id}`}
                      type="button"
                      data-testid={`tap-match-left-${idx}`}
                      data-pair-id={item.id}
                      data-match-state={
                        isMatched
                          ? 'matched'
                          : isMismatch
                            ? 'wrong'
                            : isSelected
                              ? 'selected'
                              : 'idle'
                      }
                      data-state={tileState}
                      disabled={isMatched || Boolean(feedback)}
                      onClick={() => {
                        unlockJlptAudio();
                        playJlptJapanese(item.jp, {
                          packIds: [item.packId, ...stepPackIds],
                        });
                        if (tapMismatchPair) setTapMismatchPair(null);
                        if (tapSelectedRightId) {
                          const rightMatch = step.rightItems.find(
                            (r) => r.id === tapSelectedRightId,
                          );
                          if (rightMatch) {
                            evaluateTapMatchPair(
                              item,
                              rightMatch,
                              step.pairs.length,
                              step.isWeakSpotReview,
                              step.weakSpotKey,
                            );
                            return;
                          }
                        }
                        playClick();
                        setTapSelectedLeftId((prev) =>
                          prev === item.id ? null : item.id,
                        );
                      }}
                      className={`choice-tile min-h-[64px] max-h-[76px] w-full px-2.5 py-1.5 flex flex-col items-center justify-center text-center transition ${
                        isMatched ? 'opacity-65' : ''
                      }`}
                    >
                      <span
                        className={`font-jp text-xs sm:text-sm font-extrabold leading-tight ${
                          isMatched ? 'text-[#6EE7C8]' : 'text-[#F5F2EC]'
                        }`}
                      >
                        {conciseText(item.jp, 18)}
                      </span>
                      {showReading && (
                        <span className="font-my-body text-[10px] font-semibold text-[#F0B44C]/90 leading-tight mt-0.5">
                          {conciseText(item.reading, 20)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Column: 4 Shuffled Burmese Tiles */}
              <div className="flex flex-col gap-2">
                {step.rightItems.map((item, idx) => {
                  const isMatched = tapMatchedIds.includes(item.id);
                  const isSelected = tapSelectedRightId === item.id;
                  const isMismatch = tapMismatchPair?.rightId === item.id;
                  const tileState = isMatched
                    ? 'correct'
                    : isMismatch
                      ? 'wrong'
                      : isSelected
                        ? 'selected'
                        : undefined;

                  return (
                    <button
                      key={`right-${item.id}`}
                      type="button"
                      data-testid={`tap-match-right-${idx}`}
                      data-pair-id={item.id}
                      data-match-state={
                        isMatched
                          ? 'matched'
                          : isMismatch
                            ? 'wrong'
                            : isSelected
                              ? 'selected'
                              : 'idle'
                      }
                      data-state={tileState}
                      disabled={isMatched || Boolean(feedback)}
                      onClick={() => {
                        unlockJlptAudio();
                        playJlptBurmese(item.my, {
                          packIds: [item.packId, ...stepPackIds],
                        });
                        if (tapMismatchPair) setTapMismatchPair(null);
                        if (tapSelectedLeftId) {
                          const leftMatch = step.leftItems.find(
                            (l) => l.id === tapSelectedLeftId,
                          );
                          if (leftMatch) {
                            evaluateTapMatchPair(
                              leftMatch,
                              item,
                              step.pairs.length,
                              step.isWeakSpotReview,
                              step.weakSpotKey,
                            );
                            return;
                          }
                        }
                        playClick();
                        setTapSelectedRightId((prev) =>
                          prev === item.id ? null : item.id,
                        );
                      }}
                      className={`choice-tile min-h-[64px] max-h-[76px] w-full px-2.5 py-1.5 flex items-center justify-center text-center transition ${
                        isMatched ? 'opacity-65' : ''
                      }`}
                    >
                      <span
                        className={`font-my-body text-[11px] sm:text-xs font-semibold leading-snug ${
                          isMatched ? 'text-[#6EE7C8]' : 'text-[#F5F2EC]'
                        }`}
                      >
                        {conciseText(item.my, 32)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP NEW-4: TRAP-SPOTTER L1 CALLOUT + QUIZ ==================== */}
        {step.kind === 'trap-spotter' && (() => {
          const isSpeakingTrapMy =
            audioState.isPlaying &&
            audioState.activeLang === 'my' &&
            audioState.activeKey === audioKey(step.trapAudioMy);
          return (
            <div className="w-full max-w-[520px] space-y-2">
              {/* Compact Red-Amber L1 Trap Callout Banner */}
              <div
                data-testid="trap-spotter-banner"
                className="rounded-2xl bg-[#2B1718] border border-[#E5534B]/55 px-3 py-2 flex items-start justify-between gap-2 shadow-lg"
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertTriangle
                    className="w-4 h-4 text-[#F0B44C] shrink-0 mt-0.5"
                    strokeWidth={2.4}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-latin text-[10px] font-extrabold text-[#F0B44C] tracking-wide">
                      L1 TRAP · {conciseText(step.grammarPattern, 32)}
                    </div>
                    <p className="font-my-body text-[11px] sm:text-xs text-[#FFD6D4] leading-snug">
                      {conciseText(step.trapWarningMy, 108)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="trap-spotter-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(step.trapAudioMy, {
                      packIds: stepPackIds,
                    });
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition border ${
                    isSpeakingTrapMy
                      ? 'bg-[#28C295] border-[#6EE7C8] text-[#081C15]'
                      : 'bg-[#1F0F11] hover:bg-[#3A171F] border-[#E5534B]/45 text-[#F0B44C]'
                  }`}
                  aria-label="Replay L1 trap Burmese alert"
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.4} />
                </button>
              </div>

              {/* Compact Question Box */}
              <div className="rounded-2xl bg-[#1B1E27] border border-[#2E3342] px-3.5 py-2.5 shadow-lg space-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-jp text-xs sm:text-sm font-bold text-[#F5F2EC] leading-snug">
                    {conciseText(step.questionJa, 86)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(step.questionJa, {
                        packIds: stepPackIds,
                      });
                    }}
                    className="w-7 h-7 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                    aria-label="Play trap question audio"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="font-my-body text-[11px] text-[#A1A6B4] leading-snug">
                  {conciseText(
                    step.questionMy || 'ဘယ်တစ်ခုက မှန်ကန်လဲ?',
                    68,
                  )}
                </p>
              </div>

              {/* 4 Compact Choice Tiles */}
              <div className="grid grid-cols-1 gap-1.5">
                {step.options.map((opt, idx) => {
                  const isSelected = selectedChoice === idx;
                  const isAnswer = idx === step.answerIdx;
                  let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                    'idle';
                  if (feedback) {
                    if (isAnswer) tileState = 'correct';
                    else if (isSelected) tileState = 'wrong';
                  } else if (isSelected) {
                    tileState = 'selected';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`trap-spotter-option-${idx}`}
                      disabled={Boolean(feedback)}
                      data-state={tileState === 'idle' ? undefined : tileState}
                      onClick={() => {
                        unlockJlptAudio();
                        playClick();
                        setSelectedChoice(idx);
                        if (step.optionSpeakableJa[idx]) {
                          playJlptJapanese(opt, { packIds: stepPackIds });
                        }
                      }}
                      className="choice-tile !min-h-[42px] px-3 py-1.5 flex items-center gap-2.5 text-left"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                          tileState === 'correct'
                            ? 'bg-[#28C295] text-[#081C15]'
                            : tileState === 'wrong'
                              ? 'bg-[#E5534B] text-[#F5F2EC]'
                              : tileState === 'selected'
                                ? 'bg-[#F0B44C] text-[#1F1504]'
                                : 'bg-[#242836] text-[#A1A6B4]'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="font-jp text-xs sm:text-sm font-semibold text-[#F5F2EC] leading-snug">
                        {conciseText(opt, 54)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ==================== STEP B: KANA / KANJI STROKE CANVAS ==================== */}
        {step.kind === 'kanji-stroke' && (
          <div className="w-full max-w-[440px] flex flex-col items-center gap-1.5">
            {isKanaStrokeStep && (
              <div
                data-testid="jlpt-kana-sound-banner"
                className="w-full rounded-2xl bg-[#1B1E27] border border-[#F0B44C]/45 px-3.5 py-1.5 flex items-center justify-between gap-2 shrink-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-jp text-2xl font-extrabold text-[#F5F2EC] leading-none shrink-0">
                    {step.spec.char}
                  </span>
                  <span className="text-xs font-bold text-[#6E6C67] shrink-0">
                    =
                  </span>
                  <span className="font-my-heading text-base sm:text-lg font-extrabold text-[#F0B44C] leading-snug">
                    {getKanaSoundDisplay(step.spec)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(step.spec.char, {
                      packIds: Array.from(new Set(['kanji', ...stepPackIds])),
                    });
                  }}
                  className="h-8 px-2.5 rounded-xl bg-[#242836] hover:bg-[#2E3342] border border-[#28C295]/35 text-[#28C295] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
                  aria-label="Speak kana sound"
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                  <span className="font-my-heading">အသံ</span>
                </button>
              </div>
            )}
            <JlptStrokeCanvas
              key={step.id}
              spec={step.spec}
              activePackId={
                step.packIds.find((p) => p !== 'kanji') || primaryPackId
              }
              compact
              hideGradeButton
              alreadyPassed={Boolean(
                unitProgress?.kanjiPassed?.includes(step.spec.char),
              )}
              gradeSignal={kanjiGradeSignal}
              clearSignal={kanjiClearSignal}
              onStrokeCountChange={(cnt) => setKanjiStrokeCount(cnt)}
              onGradeSummary={handleKanjiGradeSummary}
            />
          </div>
        )}

        {/* ==================== STEP C1: READING PASSAGE ==================== */}
        {step.kind === 'reading-passage' && (
          <div className="w-full max-w-[540px] rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 shadow-2xl space-y-3">
            {/* Compact Doc Header + Controls */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-latin text-[10px] font-bold text-[#28C295] truncate">
                    {step.docType}
                  </span>
                  {step.totalPages > 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#242836] text-[10px] font-bold font-latin text-[#F0B44C] shrink-0">
                      {step.pageIdx + 1}/{step.totalPages}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setShowFurigana((v) => !v);
                  }}
                  className={`h-8 px-2.5 rounded-xl text-[11px] font-bold font-jp inline-flex items-center gap-1 cursor-pointer transition ${
                    showFurigana
                      ? 'bg-[#242836] text-[#28C295] border border-[#28C295]/35'
                      : 'bg-[#0D0F14] text-[#A1A6B4] border border-[#2E3342]'
                  }`}
                >
                  {showFurigana ? (
                    <Eye className="w-3 h-3" />
                  ) : (
                    <EyeOff className="w-3 h-3" />
                  )}
                  <span>ふりがな</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    setShowPassageMy((v) => {
                      const next = !v;
                      if (next && teacherVoiceOn) {
                        playJlptBurmese(step.translationMy, {
                          packIds: stepPackIds,
                        });
                      } else if (!next) {
                        stopAllJlptAudio();
                      }
                      return next;
                    });
                  }}
                  className={`h-8 px-2.5 rounded-xl text-[11px] font-bold font-my-heading cursor-pointer transition border ${
                    showPassageMy
                      ? 'bg-[#F0B44C]/20 text-[#F0B44C] border-[#F0B44C]/45'
                      : 'bg-[#0D0F14] text-[#A1A6B4] border-[#2E3342]'
                  }`}
                >
                  {showPassageMy ? 'ဂျပန်စာ' : 'ဘာသာပြန်'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    if (showPassageMy) {
                      playJlptBurmese(step.translationMy, {
                        packIds: stepPackIds,
                      });
                    } else {
                      playJlptJapanese(
                        step.totalPages === 1
                          ? step.unitTextJa
                          : step.fullTextJa,
                        { packIds: stepPackIds },
                      );
                    }
                  }}
                  className="w-8 h-8 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center cursor-pointer transition"
                  aria-label="Read passage aloud"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scannable Tap-Any-Word Passage Card */}
            <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-3.5 sm:p-4 min-h-[132px] flex items-center">
              {showPassageMy ? (
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(step.translationMy, {
                      packIds: stepPackIds,
                    });
                  }}
                  className="text-left font-my-body text-xs sm:text-sm text-[#F5F2EC] hover:text-[#7BF0CC] leading-relaxed cursor-pointer transition"
                >
                  {conciseText(step.translationMy, 220)}
                </button>
              ) : (
                <p
                  className={`font-jp text-[#F5F2EC] ${
                    step.fullTextJa.length > 130
                      ? 'text-[13px] sm:text-sm leading-[2.05]'
                      : 'text-sm sm:text-base leading-[2.15]'
                  }`}
                >
                  {step.tokens.map((tok, i) => {
                    const interactive = Boolean(
                      tok.reading || tok.my || hasJapaneseText(tok.surface),
                    );
                    const isSelected = tappedToken === tok;
                    if (!interactive) {
                      return (
                        <span key={i} className="whitespace-pre-wrap">
                          {tok.surface}
                        </span>
                      );
                    }
                    return (
                      <button
                        key={i}
                        type="button"
                        data-testid="jlpt-reading-word-btn"
                        onClick={() => {
                          unlockJlptAudio();
                          playClick();
                          setTappedToken(tok);
                          playJlptJapanese(tok.surface, {
                            packIds: stepPackIds,
                          });
                        }}
                        className={`inline rounded px-0.5 transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#28C295]/25 text-[#7BF0CC] ring-1 ring-[#28C295]/60'
                            : 'hover:bg-[#242836] underline decoration-[#F0B44C]/45 decoration-dotted underline-offset-4'
                        }`}
                      >
                        {showFurigana && tok.reading ? (
                          <ruby>
                            {tok.surface}
                            <rt className="text-[9px] text-[#F0B44C] font-normal select-none">
                              {tok.reading}
                            </rt>
                          </ruby>
                        ) : (
                          tok.surface
                        )}
                      </button>
                    );
                  })}
                </p>
              )}
            </div>

            {/* Fixed-Height Tap-Any-Word Floating Pill Tooltip (Zero Reflow!) */}
            <div className="min-h-[46px] rounded-xl bg-[#242836]/80 border border-[#2E3342] px-3 py-1.5 flex items-center justify-between gap-2">
              {tappedToken ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                    <span className="font-jp text-sm font-extrabold text-[#F5F2EC] shrink-0">
                      {tappedToken.surface}
                    </span>
                    {tappedToken.reading && (
                      <span className="font-my-body text-xs font-semibold text-[#F0B44C] shrink-0">
                        {conciseText(
                          tappedToken.reading || tappedToken.pitch || '',
                          32,
                        )}
                      </span>
                    )}
                    <span className="font-my-body text-xs text-[#D7F5EA] leading-snug">
                      {conciseText(tappedToken.my || '', 34)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        unlockJlptAudio();
                        playClick();
                        playJlptJapanese(tappedToken.surface, {
                          packIds: stepPackIds,
                        });
                      }}
                      className="w-7 h-7 rounded-full bg-[#1B1E27] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                      aria-label="Speak tapped Japanese word"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    {tappedToken.my && (
                      <button
                        type="button"
                        data-testid="jlpt-reading-tooltip-my-audio-btn"
                        onClick={() => {
                          unlockJlptAudio();
                          playClick();
                          playJlptBurmese(tappedToken.my!, {
                            packIds: stepPackIds,
                          });
                        }}
                        className="h-7 px-2 rounded-full bg-[#132A23] hover:bg-[#193B30] border border-[#28C295]/40 text-[#6EE7C8] text-[10px] font-bold font-my-heading inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
                        aria-label="Speak Burmese word meaning"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>မြန်မာ</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="w-full text-center font-my-body text-[11px] text-[#A1A6B4] leading-snug">
                  အောက်မျဉ်းပါ စကားလုံးကို နှိပ်၍ အသံနှင့် အဓိပ္ပာယ်ကြည့်ပါ
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== STEP C2 & G: READING QUIZ / BOSS QUIZ ==================== */}
        {(step.kind === 'reading-quiz' || step.kind === 'boss-quiz') && (
          <div className="w-full max-w-[520px] space-y-2.5">
            <div className="rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-4 py-3 shadow-xl space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC] leading-snug">
                  {conciseText(step.question.q_ja, 115)}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  {step.kind === 'reading-quiz' && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setPeekPassageOpen((v) => !v);
                      }}
                      className="h-8 px-2 rounded-lg bg-[#242836] hover:bg-[#2E3342] text-[10px] font-bold font-my-heading text-[#28C295] cursor-pointer"
                    >
                      {peekPassageOpen ? 'ပိတ်' : 'စာပိုဒ်'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(step.question.q_ja, {
                        packIds: stepPackIds,
                      });
                    }}
                    className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center cursor-pointer transition"
                    aria-label="Play question audio"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {peekPassageOpen && step.kind === 'reading-quiz' ? (
                <p className="font-jp text-[11px] text-[#D7F5EA] bg-[#0D0F14] rounded-xl p-2 border border-[#28C295]/30 leading-snug">
                  {conciseText(step.passageJa, 125)}
                </p>
              ) : (
                <p className="font-my-body text-xs text-[#A1A6B4] leading-snug">
                  {conciseText(step.question.q_my, 90)}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
              {step.question.options.map((opt, idx) => {
                const isSelected = selectedChoice === idx;
                const isAnswer = idx === step.question.answer_idx;
                let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                  'idle';
                if (feedback) {
                  if (isAnswer) tileState = 'correct';
                  else if (isSelected) tileState = 'wrong';
                } else if (isSelected) {
                  tileState = 'selected';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(feedback)}
                    data-state={tileState === 'idle' ? undefined : tileState}
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      setSelectedChoice(idx);
                      if (step.optionSpeakableJa[idx]) {
                        playJlptJapanese(opt, { packIds: stepPackIds });
                      }
                    }}
                    className="choice-tile !min-h-[46px] px-3.5 py-2 flex items-center gap-3 text-left"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                        tileState === 'correct'
                          ? 'bg-[#28C295] text-[#081C15]'
                          : tileState === 'wrong'
                            ? 'bg-[#E5534B] text-[#F5F2EC]'
                            : tileState === 'selected'
                              ? 'bg-[#F0B44C] text-[#1F1504]'
                              : 'bg-[#242836] text-[#A1A6B4]'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="font-jp text-xs sm:text-sm font-semibold text-[#F5F2EC] leading-snug">
                      {conciseText(opt, 58)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== STEP D: LISTENING MICRO-CARD ==================== */}
        {step.kind === 'listening-quiz' && (
          <div className="w-full max-w-[520px] space-y-2.5">
            <div className="rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-4 py-3 shadow-xl flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-3">
                <div className="relative w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] flex items-center justify-center overflow-hidden">
                  {isPlayingAudio && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1.5 rounded-full border-2 border-[#28C295]/70 node-pulse-ring"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      playListeningDialogue(
                        step.exercise,
                        step.exercise.speed_hint || 0.92,
                        stepPrimaryPackId,
                      )
                    }
                    className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#28C295] to-[#1D9E78] text-[#081C15] shadow-[0_5px_0_#11664C] flex items-center justify-center cursor-pointer transition active:translate-y-[2px]"
                    aria-label="Play Listening Audio"
                  >
                    <Volume2 className="w-7 h-7" strokeWidth={2.4} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    playListeningDialogue(
                      step.exercise,
                      0.75,
                      stepPrimaryPackId,
                    )
                  }
                  className="h-11 px-3.5 rounded-2xl bg-[#242836] hover:bg-[#2E3342] border border-[#F0B44C]/35 text-xs font-extrabold font-latin text-[#F0B44C] inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Headphones className="w-4 h-4" strokeWidth={2.2} />
                  <span>0.75x</span>
                </button>
              </div>

              <div
                aria-hidden="true"
                className="h-5 flex items-center justify-center gap-1"
              >
                {ZERO_BARS.map((_, i) => {
                  const h = isPlayingAudio
                    ? 24 + (Math.sin(activeWaveTick * 0.7 + i * 0.9) + 1) * 38
                    : 18 + ((i * 7) % 18);
                  return (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        isPlayingAudio ? 'bg-[#28C295]' : 'bg-[#2E3342]'
                      }`}
                      style={{ height: `${Math.round(h)}%` }}
                    />
                  );
                })}
              </div>

              <div className="w-full text-center space-y-0.5">
                <p className="font-jp text-sm font-bold text-[#F5F2EC] leading-snug">
                  {conciseText(step.exercise.question_ja, 72)}
                </p>
                <p className="font-my-body text-xs text-[#A1A6B4] leading-snug">
                  {conciseText(step.exercise.question_my, 68)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
              {step.exercise.options.map((opt, idx) => {
                const isSelected = selectedChoice === idx;
                const isAnswer = idx === step.exercise.answer_idx;
                let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                  'idle';
                if (feedback) {
                  if (isAnswer) tileState = 'correct';
                  else if (isSelected) tileState = 'wrong';
                } else if (isSelected) {
                  tileState = 'selected';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(feedback)}
                    data-state={tileState === 'idle' ? undefined : tileState}
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      setSelectedChoice(idx);
                      if (step.optionSpeakableJa[idx]) {
                        playJlptJapanese(opt, { packIds: stepPackIds });
                      }
                    }}
                    className="choice-tile !min-h-[44px] px-3.5 py-2 flex items-center gap-3 text-left"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                        tileState === 'correct'
                          ? 'bg-[#28C295] text-[#081C15]'
                          : tileState === 'wrong'
                            ? 'bg-[#E5534B] text-[#F5F2EC]'
                            : tileState === 'selected'
                              ? 'bg-[#F0B44C] text-[#1F1504]'
                              : 'bg-[#242836] text-[#A1A6B4]'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="font-jp text-xs sm:text-sm font-semibold text-[#F5F2EC] leading-snug">
                      {conciseText(opt, 58)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== STEP E: WORK-WRITING MICRO-CARD ==================== */}
        {step.kind === 'writing' && (
          <div className="w-full max-w-[520px] rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 shadow-2xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <p className="font-my-heading text-sm font-bold text-[#F5F2EC] leading-snug">
                  {conciseText(step.task.scenario_my, 112)}
                </p>
                <p className="font-jp text-xs text-[#F0B44C] leading-snug">
                  {conciseText(step.task.prompt_ja, 68)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockJlptAudio();
                  playClick();
                  playJlptSequence(
                    [
                      {
                        lang: 'my',
                        text: step.task.scenario_my,
                        delayAfterMs: 240,
                      },
                      { lang: 'jp', text: step.task.prompt_ja },
                    ],
                    stepPackIds,
                  );
                }}
                className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                aria-label="Replay writing task instructions"
              >
                <Volume2 className="w-3.5 h-3.5" strokeWidth={2.3} />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {step.task.required_patterns.slice(0, 3).map((pat, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => {
                    playClick();
                    const clean = pat.replace(/[〜～]/g, '').trim();
                    setWritingText((prev) =>
                      prev ? `${prev}${clean}` : clean,
                    );
                  }}
                  className="px-2.5 py-1 rounded-xl bg-[#242836] hover:bg-[#2E3342] border border-[#28C295]/35 text-xs font-jp font-semibold text-[#7BF0CC] cursor-pointer transition disabled:opacity-50"
                >
                  + {pat}
                </button>
              ))}
            </div>

            <textarea
              ref={writingTextareaRef}
              rows={4}
              value={writingText}
              disabled={Boolean(feedback) || isGradingWriting}
              onChange={(e) => setWritingText(e.target.value)}
              placeholder={
                node.isZeroKanji
                  ? 'ひらがな で かきましょう...'
                  : '日本語で入力してください...'
              }
              className="w-full min-h-[108px] overflow-hidden rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] focus:border-[#28C295] focus:outline-none px-3.5 py-2 font-jp text-[13px] sm:text-sm leading-relaxed text-[#F5F2EC] placeholder:text-[#6E6C67] resize-none"
            />

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-my-body text-[#A1A6B4] leading-snug">
                စကားစုခလုတ်များကို နှိပ်ထည့်နိုင်ပါသည်
              </span>
              <button
                type="button"
                disabled={Boolean(feedback)}
                onClick={() => {
                  playClick();
                  setWritingText(step.task.model_answer_ja);
                }}
                className="font-my-heading font-bold text-[#F0B44C] hover:underline shrink-0 cursor-pointer disabled:opacity-40"
              >
                စံပြအဖြေထည့်ကြည့်
              </button>
            </div>
          </div>
        )}

        {/* ==================== STEP F: SPEAKING / 面接 VOICE MICRO-CARD ==================== */}
        {step.kind === 'speaking' && (
          <div className="w-full max-w-[520px] rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 shadow-2xl space-y-3.5">
            <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold font-jp text-[#F0B44C]">
                    {step.roleplay.npc_name}
                  </div>
                  <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC] leading-snug">
                    {conciseText(step.turn.npc_ja, 74)}
                  </p>
                  {step.turn.npc_reading &&
                    step.turn.npc_reading !== step.turn.npc_ja && (
                      <p className="font-my-body text-[11px] font-semibold text-[#F0B44C] leading-snug">
                        {conciseText(step.turn.npc_reading, 70)}
                      </p>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(step.turn.npc_ja, {
                      packIds: stepPackIds,
                    });
                  }}
                  className="w-9 h-9 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                  aria-label="Replay Sensei audio"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.3} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockJlptAudio();
                  playClick();
                  playJlptBurmese(step.turn.goal_my, { packIds: stepPackIds });
                }}
                className="text-left font-my-body text-xs text-[#28C295] hover:text-[#6EE7C8] leading-snug cursor-pointer transition"
              >
                {conciseText(step.turn.goal_my, 88)}
              </button>
            </div>

            {speakInputMode === 'voice' ? (
              <div className="flex flex-col items-center gap-2 py-0.5">
                <div className="relative w-[96px] h-[96px] sm:w-[104px] sm:h-[104px] flex items-center justify-center overflow-hidden">
                  {(voiceState === 'listening' || voiceState === 'starting') && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2 rounded-full border-2 border-[#E5534B]/75 node-pulse-ring"
                    />
                  )}
                  <button
                    type="button"
                    disabled={Boolean(feedback) || isGradingSpeaking}
                    onClick={toggleSpeakingMic}
                    className={`relative w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex items-center justify-center cursor-pointer transition active:scale-95 disabled:opacity-50 ${
                      voiceState === 'listening' || voiceState === 'starting'
                        ? 'bg-[#E5534B] text-[#F5F2EC] shadow-[0_6px_0_#9E2D28]'
                        : 'bg-gradient-to-b from-[#28C295] to-[#1D9E78] text-[#081C15] shadow-[0_6px_0_#11664C]'
                    }`}
                    aria-label={
                      voiceState === 'listening'
                        ? 'Stop recording'
                        : 'Tap to speak Japanese'
                    }
                  >
                    {isTranscribing ? (
                      <Loader2 className="w-7 h-7 animate-spin" />
                    ) : voiceState === 'listening' ? (
                      <Square className="w-6 h-6 fill-current" />
                    ) : (
                      <Mic className="w-7 h-7" strokeWidth={2.4} />
                    )}
                  </button>
                </div>

                <div className="h-5 flex items-center justify-center gap-1">
                  {voiceState === 'listening' ? (
                    voiceBars.map((lvl, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-[#E5534B] transition-all duration-75"
                        style={{
                          height: `${Math.max(22, Math.round(lvl * 100))}%`,
                        }}
                      />
                    ))
                  ) : (
                    <span className="font-my-heading text-xs text-[#A1A6B4]">
                      {isTranscribing
                        ? 'အသံကို ဂျပန်စာပြောင်းနေပါသည်...'
                        : 'မိုက်ခရိုဖုန်းနှိပ်ပြီး ဂျပန်လိုပြောပါ'}
                    </span>
                  )}
                </div>

                <div className="w-full min-h-[42px] rounded-xl bg-[#0D0F14] border border-[#2E3342] px-3 py-2 flex items-center justify-center text-center">
                  {speakText || speakInterim ? (
                    <span className="font-jp text-xs sm:text-sm text-[#F5F2EC] leading-snug">
                      {conciseText(speakText, 64)}
                      {speakInterim && (
                        <span className="text-[#F0B44C]">
                          {' '}
                          {conciseText(speakInterim, 32)}
                        </span>
                      )}
                    </span>
                  ) : voiceErr ? (
                    <span className="font-my-body text-[11px] text-[#FF8F8C] leading-snug">
                      {conciseText(voiceErr.my, 80)}
                    </span>
                  ) : (
                    <span className="font-jp text-xs text-[#6E6C67] leading-snug">
                      {conciseText(step.turn.hint_ja, 48)}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={speakText}
                  disabled={Boolean(feedback) || isGradingSpeaking}
                  onChange={(e) => setSpeakText(e.target.value)}
                  placeholder={step.turn.hint_ja}
                  className="w-full h-12 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] focus:border-[#28C295] focus:outline-none px-3.5 font-jp text-sm text-[#F5F2EC] placeholder:text-[#6E6C67]"
                />
                <button
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => {
                    playClick();
                    setSpeakText(step.turn.model_reply_ja);
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-[#242836] hover:bg-[#2E3342] border border-[#28C295]/35 font-jp text-xs text-[#7BF0CC] cursor-pointer transition"
                >
                  + {conciseText(step.turn.model_reply_ja, 46)}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  if (voiceSessionRef.current) voiceSessionRef.current.stop();
                  setSpeakInputMode((m) => (m === 'voice' ? 'text' : 'voice'));
                }}
                className="text-xs font-bold text-[#A1A6B4] hover:text-[#F5F2EC] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {speakInputMode === 'voice' ? (
                  <>
                    <Keyboard className="w-3.5 h-3.5" />
                    <span className="font-my-heading">စာရိုက်ဖြေမယ်</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span className="font-my-heading">အသံဖြင့်ပြောမယ်</span>
                  </>
                )}
              </button>

              {speakInputMode === 'voice' && (
                <button
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => {
                    playClick();
                    setSpeakText(step.turn.model_reply_ja);
                  }}
                  className="text-xs font-bold font-my-heading text-[#F0B44C] hover:underline cursor-pointer disabled:opacity-40"
                >
                  စံပြစကားထည့်မယ်
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== STEP H: FULL-SCREEN CELEBRATION ==================== */}
        {step.kind === 'celebration' && (
          <div className="w-full max-w-[440px] flex flex-col items-center text-center gap-5">
            <span
              data-testid="jlpt-step-kind"
              data-step-kind="celebration"
              className="sr-only"
            >
              celebration
            </span>
            <div className="relative w-32 h-32 flex items-center justify-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 rounded-full border-2 border-[#F0B44C]/55 node-pulse-ring"
              />
              <div className="relative w-24 h-24 rounded-full bg-gradient-to-b from-[#F0B44C] to-[#C88218] text-[#1F1504] shadow-[0_8px_32px_rgba(240,180,76,0.4)] flex items-center justify-center">
                {isGoldMode ? (
                  <Crown className="w-12 h-12" strokeWidth={2.3} />
                ) : (
                  <Trophy className="w-12 h-12" strokeWidth={2.2} />
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div
                className={`font-latin text-xs font-extrabold tracking-wider ${
                  isGoldMode ? 'text-[#F7C766]' : 'text-[#28C295]'
                }`}
              >
                {isGoldMode
                  ? `JLPT ${level} · GOLD CROWN MASTERED`
                  : node.kind === 'checkpoint'
                    ? `JLPT ${level} · CHECKPOINT ${node.checkpointIndex} COMPLETE`
                    : `JLPT ${level} · UNIT ${node.unitNumber} · LESSON ${node.lessonIndexInUnit}/4`}
              </div>
              <h2 className="font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]">
                {isGoldMode
                  ? 'ရွှေသရဖူ အောင်မြင်ပါပြီ!'
                  : node.kind === 'checkpoint'
                    ? `Checkpoint ${node.checkpointIndex} အောင်မြင်ပါပြီ!`
                    : 'သင်ခန်းစာ အောင်မြင်ပါပြီ!'}
              </h2>
              <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4]">
                {conciseText(`${node.chapterTitleMy} · ${node.titleMy}`, 58)}
              </p>
            </div>

            <div className="w-full grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#1B1E27] border border-[#28C295]/40 p-3">
                <div className="font-latin text-[10px] font-bold text-[#A1A6B4]">
                  XP EARNED
                </div>
                <div className="font-latin text-xl font-extrabold text-[#28C295]">
                  +{earnedXp}
                </div>
              </div>
              <div className="rounded-2xl bg-[#1B1E27] border border-[#F0B44C]/40 p-3">
                <div className="font-latin text-[10px] font-bold text-[#A1A6B4]">
                  COINS
                </div>
                <div className="font-latin text-xl font-extrabold text-[#F0B44C]">
                  +{earnedCoins}
                </div>
              </div>
              <div className="rounded-2xl bg-[#1B1E27] border border-[#2E3342] p-3">
                <div className="font-latin text-[10px] font-bold text-[#A1A6B4]">
                  ACCURACY
                </div>
                <div className="font-latin text-xl font-extrabold text-[#F5F2EC]">
                  {accuracyPct}%
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playClick();
                onBackToPath();
              }}
              className="text-xs font-bold font-my-heading text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer"
            >
              သင်ခန်းစာလမ်းကြောင်းသို့ ပြန်သွားမယ်
            </button>
          </div>
        )}
      </main>

      {/* ZONE 3: STICKY BOTTOM DUOLINGO ACTION / FEEDBACK BAR */}
      <footer
        className={`shrink-0 border-t px-4 pt-2.5 sm:pt-3 safe-bottom transition-colors duration-200 ${
          feedback?.status === 'correct'
            ? 'bg-[#132A23] border-[#28C295]/55'
            : feedback?.status === 'wrong'
              ? 'bg-[#2D151B] border-[#E5534B]/55'
              : 'bg-[#161923] border-[#2E3342]'
        }`}
      >
        <div className="max-w-[520px] mx-auto space-y-2">
          {feedback && (
            <div className="flex items-start gap-2.5">
              {feedback.status === 'correct' ? (
                <CheckCircle2
                  className="w-5 h-5 text-[#28C295] shrink-0 mt-0.5"
                  strokeWidth={2.5}
                />
              ) : (
                <XCircle
                  className="w-5 h-5 text-[#FF8F8C] shrink-0 mt-0.5"
                  strokeWidth={2.5}
                />
              )}
              <div className="flex-1 min-w-0 space-y-0.5">
                <div
                  className={`font-my-heading text-sm font-bold leading-snug ${
                    feedback.status === 'correct'
                      ? 'text-[#6EE7C8]'
                      : 'text-[#FFD6D4]'
                  }`}
                >
                  {conciseText(feedback.headlineMy, 58)}
                </div>
                <p className="font-my-body text-xs text-[#F5F2EC]/90 leading-snug">
                  {conciseText(feedback.detailMy, 108)}
                </p>
                {feedback.secondaryJa && (
                  <p className="font-jp text-[11px] text-[#F0B44C] leading-snug">
                    {conciseText(feedback.secondaryJa, 64)}
                  </p>
                )}
              </div>
              {feedback.burmeseAudioText && (
                <button
                  type="button"
                  data-testid="jlpt-feedback-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(feedback.burmeseAudioText!, {
                      packIds: stepPackIds,
                    });
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition border ${
                    audioState.isPlaying &&
                    audioState.activeLang === 'my' &&
                    audioState.activeKey === audioKey(feedback.burmeseAudioText)
                      ? 'bg-[#28C295] border-[#6EE7C8] text-[#081C15]'
                      : feedback.status === 'correct'
                        ? 'bg-[#0D211B] hover:bg-[#193B30] border-[#28C295]/45 text-[#6EE7C8]'
                        : 'bg-[#220E13] hover:bg-[#3A171F] border-[#E5534B]/45 text-[#FFD6D4]'
                  }`}
                  aria-label="Replay Burmese teacher explanation"
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.4} />
                </button>
              )}
            </div>
          )}

          {step.kind === 'celebration' ? (
            <button
              type="button"
              data-testid="jlpt-lesson-continue-btn"
              onClick={() => {
                playClick();
                onLaunchNextNode();
              }}
              className={`btn-tactile w-full min-h-[52px] text-sm sm:text-base flex items-center justify-center gap-2 ${
                nextNodeLocked ? 'btn-gold' : 'btn-jade'
              }`}
            >
              {nextNode ? (
                nextNodeLocked ? (
                  <>
                    <Crown className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                    <span className="font-my-heading">
                      Unit {nextNode.unitNumber} ဖွင့်လှစ်မယ် (PRO)
                    </span>
                  </>
                ) : nextNode.kind === 'mock' ? (
                  <>
                    <Trophy className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                    <span className="font-my-heading">
                      JLPT {level} စာမေးပွဲအစမ်း စတင်မယ်
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-my-heading">
                      နောက်သင်ခန်းစာ ဆက်မယ် ({nextNode.titleMy})
                    </span>
                    <ChevronRight
                      className="w-4 h-4 shrink-0"
                      strokeWidth={2.6}
                    />
                  </>
                )
              ) : (
                <>
                  <Trophy className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                  <span className="font-my-heading">
                    JLPT {level} စာမေးပွဲအစမ်း စတင်မယ်
                  </span>
                </>
              )}
            </button>
          ) : isPassiveStep ? (
            <button
              type="button"
              data-testid="jlpt-lesson-continue-btn"
              onClick={handleAdvance}
              className="btn-tactile btn-jade w-full min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2"
            >
              <span className="font-my-heading">ဆက်သွားမယ်</span>
              <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={2.6} />
            </button>
          ) : feedback ? (
            <div className="flex items-center gap-2">
              {feedback.allowRetryInPlace && (
                <button
                  type="button"
                  onClick={handleRetryInPlace}
                  className="btn-tactile btn-neutral px-4 min-h-[50px] text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <RotateCcw className="w-4 h-4" strokeWidth={2.4} />
                  <span className="font-my-heading">ထပ်စမ်းမယ်</span>
                </button>
              )}
              <button
                type="button"
                data-testid="jlpt-lesson-continue-btn"
                onClick={handleAdvance}
                className={`btn-tactile flex-1 min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2 ${
                  feedback.status === 'correct' ? 'btn-jade' : 'btn-vermilion'
                }`}
              >
                <span className="font-my-heading">ဆက်သွားမယ်</span>
                <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={2.6} />
              </button>
            </div>
          ) : step.kind === 'tap-match' ? (
            <button
              type="button"
              disabled
              className="btn-tactile btn-neutral w-full min-h-[50px] text-xs sm:text-sm flex items-center justify-center gap-2"
            >
              <span className="font-my-heading">
                တွဲဖက်ပြီးစီးမှု {tapMatchedIds.length} / {step.pairs.length}
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="jlpt-lesson-check-btn"
              disabled={!canSubmitCheck}
              onClick={() => void handleCheck()}
              className="btn-tactile btn-jade w-full min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2"
            >
              {isGradingWriting || isGradingSpeaking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="font-my-heading">AI စစ်ဆေးနေပါသည်...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                  <span className="font-my-heading">စစ်ဆေးမယ်</span>
                </>
              )}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};

// =============================================================================
// FULL-SCREEN ZERO-SCROLL TIMED MOCK EXAM PLAYER (SAME DUOLINGO SHELL)
// =============================================================================

const DuolingoMockExamPlayer: React.FC<{
  level: JlptLevel;
  questions: TimedMockQuestion[];
  passScore: number;
  teacherVoiceOn: boolean;
  onToggleTeacherVoice: () => void;
  onExit: () => void;
  onBackToPath: () => void;
  onFinished: (
    totalScore: number,
    sections: { language: number; reading: number; listening: number },
    passed: boolean,
    missed: JlptMistakeItem[],
  ) => void;
}> = ({
  level,
  questions,
  passScore,
  teacherVoiceOn,
  onToggleTeacherVoice,
  onExit,
  onBackToPath,
  onFinished,
}) => {
  const mockPackId = useMemo(() => getUnitPackId(level, 'mock'), [level]);
  const packIds = useMemo(() => [mockPackId], [mockPackId]);
  const audioState = useJlptAudioState();
  const teacherVoiceRef = useRef(teacherVoiceOn);
  teacherVoiceRef.current = teacherVoiceOn;
  const postCheckTimerRef = useRef<number | null>(null);

  useEffect(() => {
    void preloadJlptAudioPack(mockPackId);
  }, [mockPackId]);

  const clearMockAudio = useCallback(() => {
    if (postCheckTimerRef.current !== null) {
      window.clearTimeout(postCheckTimerRef.current);
      postCheckTimerRef.current = null;
    }
    stopAllJlptAudio();
  }, []);

  const [qIdx, setQIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    explainMy: string;
    answerText: string;
  } | null>(null);
  const [remainingSec, setRemainingSec] = useState(MOCK_DURATION_SEC);
  const [result, setResult] = useState<{
    totalScore: number;
    sections: { language: number; reading: number; listening: number };
    sectionalFailed: boolean;
    passed: boolean;
    correctCount: number;
  } | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const finishedRef = useRef(false);

  const finalize = useCallback(
    (finalMap: Record<string, number>) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      clearMockAudio();

      const buckets = {
        language: { correct: 0, total: 0 },
        reading: { correct: 0, total: 0 },
        listening: { correct: 0, total: 0 },
      };
      let correctCount = 0;
      const missed: JlptMistakeItem[] = [];

      for (const q of questions) {
        buckets[q.section].total += 1;
        if (finalMap[q.id] === q.answer_idx) {
          buckets[q.section].correct += 1;
          correctCount += 1;
        } else {
          missed.push({
            id: q.id,
            q_ja: q.q_ja,
            q_my: q.q_my,
            explain_my: q.explain_my,
            addedAt: Date.now(),
          });
        }
      }

      const scale60 = (c: number, t: number) =>
        t > 0 ? Math.round((c / t) * 60) : 0;
      const sections = {
        language: scale60(buckets.language.correct, buckets.language.total),
        reading: scale60(buckets.reading.correct, buckets.reading.total),
        listening: scale60(buckets.listening.correct, buckets.listening.total),
      };
      const totalScore =
        sections.language + sections.reading + sections.listening;
      const sectionalFailed =
        sections.language < 19 ||
        sections.reading < 19 ||
        sections.listening < 19;
      const passed = totalScore >= passScore && !sectionalFailed;

      if (passed) playLevelUp();
      else playXpSparkle();

      setResult({
        totalScore,
        sections,
        sectionalFailed,
        passed,
        correctCount,
      });
      onFinished(totalScore, sections, passed, missed);
    },
    [clearMockAudio, onFinished, passScore, questions],
  );

  useEffect(() => {
    if (result) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [result]);

  useEffect(() => {
    if (!result && remainingSec === 0) {
      finalize(answersRef.current);
    }
  }, [finalize, remainingSec, result]);

  useEffect(() => {
    return () => clearMockAudio();
  }, [clearMockAudio]);

  const currentQ = questions[Math.min(qIdx, Math.max(0, questions.length - 1))];
  const progressPct = result
    ? 100
    : Math.max(4, Math.round((qIdx / Math.max(1, questions.length)) * 100));

  // Auto-play listening audio prompt when advancing to a listening mock item
  useEffect(() => {
    clearMockAudio();
    if (result || !currentQ?.audio_ja || !teacherVoiceRef.current) return;
    playJlptJapanese(currentQ.audio_ja, { packIds, rate: 1.0 });
  }, [qIdx, currentQ?.id, result, clearMockAudio, packIds]);

  const handleCheck = () => {
    if (!currentQ || selectedChoice === null) return;
    const correct = selectedChoice === currentQ.answer_idx;
    if (correct) playCorrect(2);
    else playWrong();

    setAnswers((prev) => ({ ...prev, [currentQ.id]: selectedChoice }));
    setFeedback({
      correct,
      explainMy: currentQ.explain_my,
      answerText: currentQ.options[currentQ.answer_idx] || '',
    });
    if (teacherVoiceRef.current && currentQ.explain_my) {
      if (postCheckTimerRef.current !== null) {
        window.clearTimeout(postCheckTimerRef.current);
      }
      postCheckTimerRef.current = window.setTimeout(() => {
        postCheckTimerRef.current = null;
        if (!teacherVoiceRef.current) return;
        playJlptBurmese(currentQ.explain_my, { packIds });
      }, 220);
    }
  };

  const handleContinue = () => {
    playClick();
    clearMockAudio();
    if (!currentQ) return;
    const nextMap =
      selectedChoice !== null
        ? { ...answers, [currentQ.id]: selectedChoice }
        : answers;
    if (qIdx + 1 >= questions.length) {
      finalize(nextMap);
      return;
    }
    setQIdx((i) => i + 1);
    setSelectedChoice(null);
    setFeedback(null);
  };

  return (
    <div
      data-testid="jlpt-lesson-fullscreen"
      data-audio-plays={audioState.playCount}
      data-audio-last-lang={audioState.lastLang || ''}
      data-audio-last-pack={audioState.lastPack || ''}
      data-audio-speaking={audioState.isPlaying ? 'true' : 'false'}
      className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#12141A] studio-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`JLPT ${level} Timed Mock Exam`}
    >
      {/* Minimal Top Bar */}
      <header className="h-12 sm:h-14 shrink-0 px-3 sm:px-6 flex items-center gap-2 sm:gap-3 max-w-[720px] w-full mx-auto">
        <button
          type="button"
          data-testid="jlpt-lesson-exit-btn"
          onClick={() => {
            playClick();
            clearMockAudio();
            onExit();
          }}
          className="w-9 h-9 rounded-full bg-[#1B1E27] hover:bg-[#242836] border border-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer transition"
          aria-label="Exit Mock Exam"
        >
          <X className="w-4 h-4" strokeWidth={2.5} />
        </button>

        <div
          data-testid="jlpt-lesson-progress"
          className="flex-1 min-w-[48px] h-3.5 rounded-full bg-[#242836] border border-[#2E3342] overflow-hidden p-0.5"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F0B44C] to-[#28C295] progress-sheen transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <TeacherVoiceToggleButton
          teacherVoiceOn={teacherVoiceOn}
          isSpeakingMy={audioState.isPlaying && audioState.activeLang === 'my'}
          onToggle={onToggleTeacherVoice}
        />

        <div className="px-2 sm:px-2.5 py-1 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[11px] font-extrabold font-latin text-[#F5F2EC] inline-flex items-center gap-1 shrink-0 tabular-nums">
          {result ? (
            <span>DONE</span>
          ) : (
            <>
              <Clock className="w-3 h-3 text-[#F0B44C]" />
              <span>{formatClock(remainingSec)}</span>
              <span className="text-[#6E6C67]">·</span>
              <span>
                {qIdx + 1}/{questions.length}
              </span>
            </>
          )}
        </div>
      </header>

      {/* Centered Single-Focus Stage */}
      <main
        data-testid="jlpt-lesson-stage"
        className="flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden px-4 py-2"
      >
        {result ? (
          <div className="w-full max-w-[460px] flex flex-col items-center text-center gap-4">
            <span
              data-testid="jlpt-step-kind"
              data-step-kind="mock-result"
              className="sr-only"
            >
              mock-result
            </span>
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center shadow-xl ${
                result.passed
                  ? 'bg-[#28C295] text-[#081C15]'
                  : 'bg-[#E5534B] text-white'
              }`}
            >
              {result.passed ? (
                <Award className="w-10 h-10" strokeWidth={2.2} />
              ) : (
                <ShieldAlert className="w-10 h-10" strokeWidth={2.2} />
              )}
            </div>

            <div className="space-y-1">
              <div className="font-latin text-xs font-extrabold text-[#F0B44C]">
                JLPT {level} TIMED MOCK ({result.correctCount}/{questions.length})
              </div>
              <div className="font-latin text-4xl font-extrabold text-[#F5F2EC]">
                {result.totalScore}
                <span className="text-lg text-[#A1A6B4]">/180</span>
              </div>
              <p className="font-my-heading text-sm font-bold text-[#F5F2EC]">
                {result.passed
                  ? 'JLPT အောင်မှတ် ပြည့်မီပါသည်!'
                  : result.sectionalFailed
                    ? '19/60 အပိုင်းလိုက်အနိမ့်ဆုံးမှတ် မပြည့်သေးပါ'
                    : `အောင်မှတ် ${passScore}/180 ပြည့်ရန် ဆက်လေ့ကျင့်ပါ`}
              </p>
            </div>

            <div className="w-full grid grid-cols-3 gap-2">
              {(['language', 'reading', 'listening'] as const).map((sec) => {
                const sc = result.sections[sec];
                const risk = sc < 19;
                return (
                  <div
                    key={sec}
                    className={`rounded-2xl p-2.5 border ${
                      risk
                        ? 'bg-[#2D151B] border-[#E5534B]/50'
                        : 'bg-[#1B1E27] border-[#28C295]/35'
                    }`}
                  >
                    <div className="font-jp text-[10px] font-bold text-[#A1A6B4] truncate">
                      {SECTION_LABELS_MY[sec]}
                    </div>
                    <div
                      className={`font-latin text-lg font-extrabold ${
                        risk ? 'text-[#FF8F8C]' : 'text-[#28C295]'
                      }`}
                    >
                      {sc}/60
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : currentQ ? (
          <div className="w-full max-w-[520px] space-y-3">
            <div className="flex items-center justify-center gap-2">
              <span
                data-testid="jlpt-step-kind"
                data-step-kind="mock-quiz"
                className="px-2.5 py-0.5 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[10px] font-extrabold font-latin text-[#F0B44C]"
              >
                MOCK {level}
              </span>
              <span className="font-jp text-xs font-bold text-[#A1A6B4]">
                {SECTION_LABELS_MY[currentQ.section]}
              </span>
            </div>

            <div className="rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-4 py-3.5 shadow-xl space-y-2">
              {currentQ.audio_ja && (
                <div className="flex items-center justify-center gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(currentQ.audio_ja!, {
                        packIds,
                        rate: 1.0,
                      });
                    }}
                    className="btn-tactile btn-neutral px-4 min-h-[40px] rounded-xl text-xs font-bold text-[#28C295] inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span className="font-my-heading">အသံနားထောင်</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(currentQ.audio_ja!, {
                        packIds,
                        rate: 0.72,
                      });
                    }}
                    className="h-10 px-3 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-xs font-bold font-latin text-[#F0B44C] cursor-pointer"
                  >
                    0.75x
                  </button>
                </div>
              )}
              <div className="flex items-start justify-between gap-2">
                <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC] leading-snug">
                  {conciseText(currentQ.q_ja, 125)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(currentQ.q_ja, { packIds });
                  }}
                  className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                  aria-label="Play mock question audio"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-my-body text-xs text-[#A1A6B4] leading-snug">
                {conciseText(currentQ.q_my, 90)}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {currentQ.options.map((opt, idx) => {
                const isSelected = selectedChoice === idx;
                const isAnswer = idx === currentQ.answer_idx;
                let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                  'idle';
                if (feedback) {
                  if (isAnswer) tileState = 'correct';
                  else if (isSelected) tileState = 'wrong';
                } else if (isSelected) {
                  tileState = 'selected';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(feedback)}
                    data-state={tileState === 'idle' ? undefined : tileState}
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      setSelectedChoice(idx);
                      if (hasJapaneseText(opt)) {
                        playJlptJapanese(opt, { packIds });
                      }
                    }}
                    className="choice-tile !min-h-[46px] px-3.5 py-2 flex items-center gap-3 text-left"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                        tileState === 'correct'
                          ? 'bg-[#28C295] text-[#081C15]'
                          : tileState === 'wrong'
                            ? 'bg-[#E5534B] text-white'
                            : tileState === 'selected'
                              ? 'bg-[#F0B44C] text-[#1F1504]'
                              : 'bg-[#242836] text-[#A1A6B4]'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="font-jp text-xs sm:text-sm font-semibold text-[#F5F2EC] leading-snug">
                      {conciseText(opt, 58)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </main>

      {/* Sticky Bottom Bar */}
      <footer
        className={`shrink-0 border-t px-4 pt-3 safe-bottom transition-colors ${
          feedback?.correct
            ? 'bg-[#132A23] border-[#28C295]/55'
            : feedback
              ? 'bg-[#2D151B] border-[#E5534B]/55'
              : 'bg-[#161923] border-[#2E3342]'
        }`}
      >
        <div className="max-w-[520px] mx-auto space-y-2.5">
          {feedback && (
            <div className="flex items-start gap-2.5">
              {feedback.correct ? (
                <CheckCircle2
                  className="w-5 h-5 text-[#28C295] shrink-0 mt-0.5"
                  strokeWidth={2.5}
                />
              ) : (
                <XCircle
                  className="w-5 h-5 text-[#FF8F8C] shrink-0 mt-0.5"
                  strokeWidth={2.5}
                />
              )}
              <div className="flex-1 min-w-0">
                <div
                  className={`font-my-heading text-sm font-bold leading-snug ${
                    feedback.correct ? 'text-[#6EE7C8]' : 'text-[#FFD6D4]'
                  }`}
                >
                  {conciseText(
                    feedback.correct
                      ? 'မှန်ကန်ပါတယ်!'
                      : `အဖြေမှန်: ${feedback.answerText}`,
                    56,
                  )}
                </div>
                <p className="font-my-body text-xs text-[#F5F2EC]/90 leading-snug">
                  {conciseText(feedback.explainMy, 110)}
                </p>
              </div>
              {feedback.explainMy && (
                <button
                  type="button"
                  data-testid="jlpt-feedback-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(feedback.explainMy, { packIds });
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition border ${
                    audioState.isPlaying &&
                    audioState.activeLang === 'my' &&
                    audioState.activeKey === audioKey(feedback.explainMy)
                      ? 'bg-[#28C295] border-[#6EE7C8] text-[#081C15]'
                      : feedback.correct
                        ? 'bg-[#0D211B] hover:bg-[#193B30] border-[#28C295]/45 text-[#6EE7C8]'
                        : 'bg-[#220E13] hover:bg-[#3A171F] border-[#E5534B]/45 text-[#FFD6D4]'
                  }`}
                  aria-label="Replay Burmese teacher explanation"
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.4} />
                </button>
              )}
            </div>
          )}

          {result ? (
            <button
              type="button"
              data-testid="jlpt-lesson-continue-btn"
              onClick={() => {
                playClick();
                onBackToPath();
              }}
              className="btn-tactile btn-jade w-full min-h-[52px] text-sm sm:text-base flex items-center justify-center gap-2"
            >
              <span className="font-my-heading">သင်ခန်းစာလမ်းကြောင်းသို့ ပြန်မယ်</span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.6} />
            </button>
          ) : feedback ? (
            <button
              type="button"
              data-testid="jlpt-lesson-continue-btn"
              onClick={handleContinue}
              className={`btn-tactile w-full min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2 ${
                feedback.correct ? 'btn-jade' : 'btn-vermilion'
              }`}
            >
              <span className="font-my-heading">ဆက်သွားမယ်</span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.6} />
            </button>
          ) : (
            <button
              type="button"
              data-testid="jlpt-lesson-check-btn"
              disabled={selectedChoice === null}
              onClick={handleCheck}
              className="btn-tactile btn-jade w-full min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2"
            >
              <ClipboardCheck className="w-4 h-4" strokeWidth={2.4} />
              <span className="font-my-heading">စစ်ဆေးမယ်</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};

// =============================================================================
// FULL-SCREEN ZERO-SCROLL PLACEMENT TEST PLAYER (SAME DUOLINGO SHELL)
// =============================================================================

const DuolingoPlacementPlayer: React.FC<{
  teacherVoiceOn: boolean;
  onToggleTeacherVoice: () => void;
  onExit: () => void;
  onStartRecommendedLevel: (level: JlptLevel) => void;
}> = ({
  teacherVoiceOn,
  onToggleTeacherVoice,
  onExit,
  onStartRecommendedLevel,
}) => {
  const packIds = useMemo(() => ['placement'], []);
  const audioState = useJlptAudioState();
  const teacherVoiceRef = useRef(teacherVoiceOn);
  teacherVoiceRef.current = teacherVoiceOn;
  const postCheckTimerRef = useRef<number | null>(null);

  useEffect(() => {
    void preloadJlptAudioPack('placement');
  }, []);

  const clearPlacementAudio = useCallback(() => {
    if (postCheckTimerRef.current !== null) {
      window.clearTimeout(postCheckTimerRef.current);
      postCheckTimerRef.current = null;
    }
    stopAllJlptAudio();
  }, []);

  const questions: PlacementQuestion[] = PLACEMENT_TEST_QUESTIONS;
  const [qIdx, setQIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    explainMy: string;
    answerText: string;
  } | null>(null);
  const [evaluation, setEvaluation] =
    useState<PlacementEvaluationResult | null>(null);

  useEffect(() => {
    return () => clearPlacementAudio();
  }, [clearPlacementAudio]);

  const currentQ = questions[Math.min(qIdx, questions.length - 1)];
  const progressPct = evaluation
    ? 100
    : Math.max(4, Math.round((qIdx / Math.max(1, questions.length)) * 100));

  useEffect(() => {
    clearPlacementAudio();
    if (evaluation || !currentQ?.audio_ja || !teacherVoiceRef.current) return;
    playJlptJapanese(currentQ.audio_ja, { packIds, rate: 1.0 });
  }, [qIdx, currentQ?.id, evaluation, clearPlacementAudio, packIds]);

  const handleCheck = () => {
    if (!currentQ || selectedChoice === null) return;
    const correct = selectedChoice === currentQ.answer_idx;
    if (correct) playCorrect(2);
    else playWrong();

    setAnswers((prev) => ({ ...prev, [currentQ.id]: selectedChoice }));
    setFeedback({
      correct,
      explainMy: currentQ.explain_my,
      answerText: currentQ.options[currentQ.answer_idx] || '',
    });
    if (teacherVoiceRef.current && currentQ.explain_my) {
      if (postCheckTimerRef.current !== null) {
        window.clearTimeout(postCheckTimerRef.current);
      }
      postCheckTimerRef.current = window.setTimeout(() => {
        postCheckTimerRef.current = null;
        if (!teacherVoiceRef.current) return;
        playJlptBurmese(currentQ.explain_my, { packIds });
      }, 220);
    }
  };

  const handleContinue = () => {
    playClick();
    clearPlacementAudio();
    const nextMap =
      currentQ && selectedChoice !== null
        ? { ...answers, [currentQ.id]: selectedChoice }
        : answers;
    if (qIdx + 1 >= questions.length) {
      playLevelUp();
      setEvaluation(evaluatePlacementTest(nextMap));
      return;
    }
    setQIdx((i) => i + 1);
    setSelectedChoice(null);
    setFeedback(null);
  };

  return (
    <div
      data-testid="jlpt-lesson-fullscreen"
      data-audio-plays={audioState.playCount}
      data-audio-last-lang={audioState.lastLang || ''}
      data-audio-last-pack={audioState.lastPack || ''}
      data-audio-speaking={audioState.isPlaying ? 'true' : 'false'}
      className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#12141A] studio-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="JLPT Placement Test"
    >
      {/* Minimal Top Bar */}
      <header className="h-12 sm:h-14 shrink-0 px-3 sm:px-6 flex items-center gap-2 sm:gap-3 max-w-[720px] w-full mx-auto">
        <button
          type="button"
          data-testid="jlpt-lesson-exit-btn"
          onClick={() => {
            playClick();
            clearPlacementAudio();
            onExit();
          }}
          className="w-9 h-9 rounded-full bg-[#1B1E27] hover:bg-[#242836] border border-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer transition"
          aria-label="Exit Placement Test"
        >
          <X className="w-4 h-4" strokeWidth={2.5} />
        </button>

        <div
          data-testid="jlpt-lesson-progress"
          className="flex-1 min-w-[64px] h-3.5 rounded-full bg-[#242836] border border-[#2E3342] overflow-hidden p-0.5"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#28C295] to-[#F0B44C] progress-sheen transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <TeacherVoiceToggleButton
          teacherVoiceOn={teacherVoiceOn}
          isSpeakingMy={audioState.isPlaying && audioState.activeLang === 'my'}
          onToggle={onToggleTeacherVoice}
        />

        <div className="px-2 sm:px-2.5 py-1 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[11px] font-extrabold font-latin text-[#F5F2EC] shrink-0 tabular-nums">
          {evaluation ? 'DONE' : `${qIdx + 1} / ${questions.length}`}
        </div>
      </header>

      {/* Centered Single-Focus Stage */}
      <main
        data-testid="jlpt-lesson-stage"
        className="flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden px-4 py-2"
      >
        {evaluation ? (
          <div className="w-full max-w-[460px] flex flex-col items-center text-center gap-4">
            <span
              data-testid="jlpt-step-kind"
              data-step-kind="placement-result"
              className="sr-only"
            >
              placement-result
            </span>
            <div className="w-20 h-20 rounded-full bg-gradient-to-b from-[#28C295] to-[#178A68] text-[#081C15] shadow-xl flex items-center justify-center">
              <Layers className="w-10 h-10" strokeWidth={2.2} />
            </div>

            <div className="space-y-1">
              <div className="font-latin text-xs font-extrabold text-[#F0B44C]">
                RECOMMENDED START LEVEL
              </div>
              <h2 className="font-latin text-4xl font-extrabold text-[#F5F2EC]">
                JLPT {evaluation.recommendedLevel}
              </h2>
              <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4] leading-snug">
                {conciseText(evaluation.summary_my, 130)}
              </p>
            </div>

            <div className="w-full grid grid-cols-5 gap-1.5">
              {JLPT_LEVEL_ORDER.map((lvl) => {
                const s = evaluation.levelScores[lvl];
                const isRec = evaluation.recommendedLevel === lvl;
                return (
                  <div
                    key={lvl}
                    className={`rounded-xl p-2 border ${
                      isRec
                        ? 'bg-[#132A23] border-[#28C295]'
                        : 'bg-[#1B1E27] border-[#2E3342]'
                    }`}
                  >
                    <div className="font-latin text-[11px] font-extrabold text-[#F5F2EC]">
                      {lvl}
                    </div>
                    <div className="font-latin text-xs font-bold text-[#28C295]">
                      {s.correct}/{s.total}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : currentQ ? (
          <div className="w-full max-w-[520px] space-y-3">
            <div className="flex items-center justify-center gap-2">
              <span
                data-testid="jlpt-step-kind"
                data-step-kind="placement-quiz"
                className="px-2.5 py-0.5 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[10px] font-extrabold font-latin text-[#F0B44C]"
              >
                PLACEMENT · {currentQ.target_level}
              </span>
            </div>

            <div className="rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-4 py-3.5 shadow-xl space-y-2">
              {currentQ.audio_ja && (
                <div className="flex items-center justify-center gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(currentQ.audio_ja!, {
                        packIds,
                        rate: 1.0,
                      });
                    }}
                    className="btn-tactile btn-neutral px-4 min-h-[40px] rounded-xl text-xs font-bold text-[#28C295] inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span className="font-my-heading">အသံနားထောင်</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      playJlptJapanese(currentQ.audio_ja!, {
                        packIds,
                        rate: 0.72,
                      });
                    }}
                    className="h-10 px-3 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-xs font-bold font-latin text-[#F0B44C] cursor-pointer"
                  >
                    0.75x
                  </button>
                </div>
              )}
              <div className="flex items-start justify-between gap-2">
                <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC] leading-snug">
                  {conciseText(currentQ.q_ja, 125)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptJapanese(currentQ.q_ja, { packIds });
                  }}
                  className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                  aria-label="Play placement question audio"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-my-body text-xs text-[#A1A6B4] leading-snug">
                {conciseText(currentQ.q_my, 90)}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {currentQ.options.map((opt, idx) => {
                const isSelected = selectedChoice === idx;
                const isAnswer = idx === currentQ.answer_idx;
                let tileState: 'idle' | 'selected' | 'correct' | 'wrong' =
                  'idle';
                if (feedback) {
                  if (isAnswer) tileState = 'correct';
                  else if (isSelected) tileState = 'wrong';
                } else if (isSelected) {
                  tileState = 'selected';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(feedback)}
                    data-state={tileState === 'idle' ? undefined : tileState}
                    onClick={() => {
                      unlockJlptAudio();
                      playClick();
                      setSelectedChoice(idx);
                      if (hasJapaneseText(opt)) {
                        playJlptJapanese(opt, { packIds });
                      }
                    }}
                    className="choice-tile !min-h-[46px] px-3.5 py-2 flex items-center gap-3 text-left"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 ${
                        tileState === 'correct'
                          ? 'bg-[#28C295] text-[#081C15]'
                          : tileState === 'wrong'
                            ? 'bg-[#E5534B] text-white'
                            : tileState === 'selected'
                              ? 'bg-[#F0B44C] text-[#1F1504]'
                              : 'bg-[#242836] text-[#A1A6B4]'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="font-jp text-xs sm:text-sm font-semibold text-[#F5F2EC] leading-snug">
                      {conciseText(opt, 58)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </main>

      {/* Sticky Bottom Bar */}
      <footer
        className={`shrink-0 border-t px-4 pt-3 safe-bottom transition-colors ${
          feedback?.correct
            ? 'bg-[#132A23] border-[#28C295]/55'
            : feedback
              ? 'bg-[#2D151B] border-[#E5534B]/55'
              : 'bg-[#161923] border-[#2E3342]'
        }`}
      >
        <div className="max-w-[520px] mx-auto space-y-2.5">
          {feedback && (
            <div className="flex items-start gap-2.5">
              {feedback.correct ? (
                <CheckCircle2
                  className="w-5 h-5 text-[#28C295] shrink-0 mt-0.5"
                  strokeWidth={2.5}
                />
              ) : (
                <XCircle
                  className="w-5 h-5 text-[#FF8F8C] shrink-0 mt-0.5"
                  strokeWidth={2.5}
                />
              )}
              <div className="flex-1 min-w-0">
                <div
                  className={`font-my-heading text-sm font-bold leading-snug ${
                    feedback.correct ? 'text-[#6EE7C8]' : 'text-[#FFD6D4]'
                  }`}
                >
                  {conciseText(
                    feedback.correct
                      ? 'မှန်ကန်ပါတယ်!'
                      : `အဖြေမှန်: ${feedback.answerText}`,
                    56,
                  )}
                </div>
                <p className="font-my-body text-xs text-[#F5F2EC]/90 leading-snug">
                  {conciseText(feedback.explainMy, 110)}
                </p>
              </div>
              {feedback.explainMy && (
                <button
                  type="button"
                  data-testid="jlpt-feedback-audio-btn"
                  onClick={() => {
                    unlockJlptAudio();
                    playClick();
                    playJlptBurmese(feedback.explainMy, { packIds });
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition border ${
                    audioState.isPlaying &&
                    audioState.activeLang === 'my' &&
                    audioState.activeKey === audioKey(feedback.explainMy)
                      ? 'bg-[#28C295] border-[#6EE7C8] text-[#081C15]'
                      : feedback.correct
                        ? 'bg-[#0D211B] hover:bg-[#193B30] border-[#28C295]/45 text-[#6EE7C8]'
                        : 'bg-[#220E13] hover:bg-[#3A171F] border-[#E5534B]/45 text-[#FFD6D4]'
                  }`}
                  aria-label="Replay Burmese teacher explanation"
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.4} />
                </button>
              )}
            </div>
          )}

          {evaluation ? (
            <button
              type="button"
              data-testid="jlpt-lesson-continue-btn"
              onClick={() => {
                playClick();
                onStartRecommendedLevel(evaluation.recommendedLevel);
              }}
              className="btn-tactile btn-jade w-full min-h-[52px] text-sm sm:text-base flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span className="font-my-heading">
                JLPT {evaluation.recommendedLevel} Unit 1 စတင်မယ်
              </span>
            </button>
          ) : feedback ? (
            <button
              type="button"
              data-testid="jlpt-lesson-continue-btn"
              onClick={handleContinue}
              className={`btn-tactile w-full min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2 ${
                feedback.correct ? 'btn-jade' : 'btn-vermilion'
              }`}
            >
              <span className="font-my-heading">ဆက်သွားမယ်</span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.6} />
            </button>
          ) : (
            <button
              type="button"
              data-testid="jlpt-lesson-check-btn"
              disabled={selectedChoice === null}
              onClick={handleCheck}
              className="btn-tactile btn-jade w-full min-h-[50px] text-sm sm:text-base flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" strokeWidth={2.4} />
              <span className="font-my-heading">စစ်ဆေးမယ်</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
