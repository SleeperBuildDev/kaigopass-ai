import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  GraduationCap,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Volume2,
  VolumeX,
  BookOpen,
  PenTool,
  Headphones,
  Mic,
  MicOff,
  ClipboardCheck,
  Compass,
  Clock,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Play,
  Square,
  Send,
  Loader2,
  ShieldAlert,
  Award,
  Layers,
  Eye,
  EyeOff,
  Radio,
  Briefcase,
  Crown,
} from 'lucide-react';
import type {
  FsrsCardState,
  FsrsRating,
  FuriganaToken,
  GlossaryToken,
  JlptLevel,
  JlptLevelCurriculum,
  JlptLevelProgress,
  JlptMistakeItem,
  JlptTrackCode,
  JlptUnit,
  JlptUnitProgress,
  WorkIndustryFilter,
} from '../data/jlptTypes';
import { WORK_INDUSTRY_OPTIONS } from '../data/jlptTypes';
import {
  JLPT_CURRICULA,
  JLPT_LEVEL_ORDER,
  JLPT_LEVEL_TO_TRACK,
  PLACEMENT_TEST_QUESTIONS,
  buildInitialFsrsDeck,
  computeFourSkillRadar,
  computeFsrsNextReview,
  computeJlptPassProbability,
  createFsrsCard,
  evaluatePlacementTest,
  getDueFsrsCards,
  getNextJlptExamCountdown,
  type FourSkillRadarStats,
  type PlacementEvaluationResult,
} from '../data/jlptRegistry';
import {
  JLPT_KANJI_STROKE_LIST,
  getKanjiStrokeSpec,
} from '../data/jlptKanjiStrokes';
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
  formatVoiceError,
  speakJapanese,
  startKeigoVoiceSession,
  stopSpeaking,
  supportsJapaneseRecognition,
  supportsMediaRecording,
  transcribeJapaneseAudio,
  type KeigoVoiceSession,
  type VoiceErrorInfo,
  type VoiceSessionMode,
} from '../lib/speech';
import {
  playCardFlip,
  playClick,
  playCorrect,
  playLevelUp,
  playWrong,
  playXpSparkle,
} from '../lib/gameAudio';
import { JlptStrokeCanvas } from './JlptStrokeCanvas';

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
  student?: StudentProfile | null;
  onClose: () => void;
  onOpenUpgrade: (
    trackCode: 'jlpt_n5' | 'jlpt_n4' | 'jlpt_n3' | 'jlpt_n2' | 'jlpt_n1' | 'all_access',
  ) => void;
  onRewardEarned?: (xp: number, coins: number) => void;
}

const LEVEL_MONTHLY_PRICE_LABEL: Record<JlptLevel, string> = {
  N5: '15,000 MMK',
  N4: '20,000 MMK',
  N3: '29,000 MMK',
  N2: '39,000 MMK',
  N1: '49,000 MMK',
};

const LEVEL_FULL_PASS_LABEL: Record<JlptLevel, string> = {
  N5: '39,000 MMK (90d)',
  N4: '55,000 MMK (90d)',
  N3: '79,000 MMK (120d)',
  N2: '109,000 MMK (120d)',
  N1: '139,000 MMK (150d)',
};

const SECTION_LABELS_MY: Record<'language' | 'reading' | 'listening', string> = {
  language: '文字・語彙・文法',
  reading: '読解 (Reading)',
  listening: '聴解 (Listening)',
};

const LISTENING_SECTION_LABELS: Record<string, { ja: string; my: string }> = {
  task: { ja: '課題理解', my: 'တာဝန်နားလည်မှု' },
  key_point: { ja: 'ポイント理解', my: 'အဓိကအချက်နားလည်မှု' },
  outline: { ja: '概要理解', my: 'အနှစ်ချုပ်နားလည်မှု' },
  quick_response: { ja: '即時応答', my: 'ချက်ချင်းတုံ့ပြန်မှု' },
  integrated: { ja: '統合理解', my: 'ပေါင်းစပ်နားလည်မှု' },
};

const WRITING_TYPE_LABELS: Record<string, { ja: string; my: string }> = {
  sentence: { ja: '実務文作成', my: 'လုပ်ငန်းခွင်ဝါကျရေးသားခြင်း' },
  work_message: { ja: '職場連絡・LINE', my: 'အလုပ်ခွင် LINE / ခွင့်တိုင်စာ' },
  report: { ja: '日報・申し送り', my: 'နေ့စဉ်မှတ်တမ်း / လွှဲပြောင်းစာ' },
  email: { ja: 'ビジネス敬語メール', my: 'စီးပွားရေး 敬語 အီးမေးလ်' },
  proposal: { ja: '稟議書・提案書', my: 'စီမံခန့်ခွဲမှု အဆိုပြုစာ' },
};

const ZERO_BARS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

function createEmptyLevelProgress(level: JlptLevel): JlptLevelProgress {
  return {
    level,
    units: {},
    fsrsDeck: buildInitialFsrsDeck(level),
    mistakes: [],
    updatedAt: Date.now(),
  };
}

function hydrateLevelProgress(
  level: JlptLevel,
  raw?: Record<string, unknown> | null,
): JlptLevelProgress {
  const base = createEmptyLevelProgress(level);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<JlptLevelProgress>;
  const existingDeck =
    r.fsrsDeck && typeof r.fsrsDeck === 'object' ? r.fsrsDeck : {};
  const mergedDeck =
    Object.keys(existingDeck).length > 0 ? existingDeck : base.fsrsDeck;
  return {
    level,
    units: r.units && typeof r.units === 'object' ? r.units : {},
    mockBestScore:
      typeof r.mockBestScore === 'number' ? r.mockBestScore : undefined,
    mockSections: r.mockSections,
    fsrsDeck: mergedDeck,
    mistakes: Array.isArray(r.mistakes) ? r.mistakes : [],
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

function createWorkplaceAmbienceController() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let running = false;

  const start = () => {
    if (running || typeof window === 'undefined') return;
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      // Subtle low-pass pink-ish room murmur (workplace / cafe / ward ambient bed)
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.015) * 0.35;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(540, ctx.currentTime);
      filter.Q.setValueAtTime(0.65, ctx.currentTime);

      master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.35);

      src.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);
      src.start();
      running = true;
    } catch {
      running = false;
    }
  };

  const stop = () => {
    running = false;
    if (master && ctx) {
      try {
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      } catch {
        // ignore
      }
    }
    const closingCtx = ctx;
    ctx = null;
    master = null;
    if (closingCtx) {
      window.setTimeout(() => {
        try {
          void closingCtx.close();
        } catch {
          // ignore
        }
      }, 160);
    }
  };

  return { start, stop };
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
      score: 15,
      passed: false,
      grammar_score: 15,
      naturalness_score: 15,
      politeness_score: 15,
      feedback_my:
        'ဂျပန်စာသား အလွန်တိုနေပါသည်။ သတ်မှတ်ထားသော သဒ္ဒါပုံစံများကို ထည့်သွင်းပြီး ဂျပန်ဝါကျအပြည့်အစုံ ရေးသားပါ။',
      feedback_en:
        'Your Japanese response is too short. Write a full sentence incorporating the required patterns.',
      corrected_ja: modelAnswerJa,
      key_fix_my: `ထည့်သွင်းရန် ပုံစံများ - ${requiredPatterns.join(' / ')}`,
      graded_by: 'local-rubric',
    };
  }

  let patternHits = 0;
  for (const pat of requiredPatterns) {
    const core = pat.replace(/[〜～・（）()]/g, '').trim();
    if (core && clean.includes(core)) {
      patternHits += 1;
    }
  }
  const hasPolite =
    /(ます|ました|ません|です|でした|いたします|ございます|ください|よろしく|お願い)/.test(
      clean,
    );
  const patternRatio =
    requiredPatterns.length > 0 ? patternHits / requiredPatterns.length : 0.7;
  const lenRatio = Math.min(1, jpChars.length / Math.max(14, modelAnswerJa.length * 0.6));

  const grammarScore = Math.round(45 + patternRatio * 42 + lenRatio * 10);
  const politenessScore = hasPolite ? Math.min(96, 76 + Math.round(patternRatio * 18)) : 46;
  const naturalnessScore = Math.round(50 + lenRatio * 28 + patternRatio * 18);
  const total = Math.max(
    20,
    Math.min(98, Math.round(grammarScore * 0.4 + naturalnessScore * 0.3 + politenessScore * 0.3)),
  );
  const passed = total >= 68;

  return {
    score: total,
    passed,
    grammar_score: Math.min(100, grammarScore),
    naturalness_score: Math.min(100, naturalnessScore),
    politeness_score: Math.min(100, politenessScore),
    feedback_my: passed
      ? 'ကောင်းမွန်စွာ ရေးသားနိုင်ပါသည်။ ဂျပန်လုပ်ငန်းခွင်သုံး ယဉ်ကျေးမှုနှင့် သဒ္ဒါတည်ဆောက်ပုံ ကိုက်ညီမှုရှိပါသည်။ စံပြအဖြေနှင့် တိုက်ဆိုင်လေ့လာပါ။'
      : 'အခြေခံရေးသားနိုင်သော်လည်း သတ်မှတ်ထားသော သဒ္ဒါပုံစံနှင့် ယဉ်ကျေးသောအဆုံးသတ် (です・ます / 敬語) ကို ပိုမိုပြည့်စုံအောင် ဖြည့်စွက်ပါ။',
    feedback_en: passed
      ? 'Strong workplace Japanese composition. Compare with the native model below for extra polish.'
      : 'Include the target grammar patterns and polite Japanese endings to reach pass level.',
    corrected_ja: modelAnswerJa,
    key_fix_my:
      patternHits < requiredPatterns.length
        ? `ထပ်ဖြည့်သင့်သော ပုံစံများ - ${requiredPatterns.join(' / ')}`
        : 'အဓိကသဒ္ဒါပုံစံများ ပါဝင်ပြီးဖြစ်ပါသည်။ ဝါကျချိတ်ဆက်မှု ပိုမိုသဘာဝကျအောင် လေ့ကျင့်ပါ။',
    graded_by: 'local-rubric',
  };
}

function localSenseiTurnFallback(
  userText: string,
  expectedMarkers: string[],
  nextNpcJa: string,
  nextNpcReading: string,
  nextNpcMy: string,
): SenseiChatTurnResult {
  const clean = userText.trim();
  const jpCount = (
    clean.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || []
  ).length;
  if (jpCount < 3) {
    return {
      reply_ja: 'もう一度、日本語でお答えいただけますか。',
      reply_reading: 'もういちど、にほんごでおこたえいただけますか。',
      reply_my: 'ကျေးဇူးပြု၍ ဂျပန်ဘာသာဖြင့် နောက်တစ်ကြိမ် ထပ်ဖြေပေးနိုင်မလား။',
      coaching_my:
        'ဂျပန်စကားလုံး အနည်းဆုံး တစ်ဝါကျပြည့်အောင် မိုက်ခရိုဖုန်းဖြင့်ပြောပါ သို့မဟုတ် စာရိုက်ဖြေဆိုပါ။',
      score: 20,
      passed_turn: false,
      next_hint_my: `ထည့်ပြောသင့်သော စကားစုများ - ${expectedMarkers.join(' / ')}`,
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
    35,
    Math.min(
      96,
      Math.round(
        42 + markerRatio * 34 + (hasPolite ? 14 : 0) + Math.min(8, jpCount / 3),
      ),
    ),
  );
  const passed = score >= 65;

  return {
    reply_ja: passed
      ? nextNpcJa || 'ありがとうございます。とても丁寧に伝わりました。'
      : 'なるほど、もう少し丁寧に言い直してみましょう。',
    reply_reading: passed
      ? nextNpcReading || 'ありがとうございます。とてもていねいにつたわりました。'
      : 'なるほど、もうすこしていねいにいいなおしてみましょう。',
    reply_my: passed
      ? nextNpcMy || 'ကျေးဇူးတင်ပါတယ်။ အလွန်ယဉ်ကျေးပြီး ရှင်းလင်းစွာ နားလည်ရပါတယ်။'
      : 'နားလည်ပါပြီ။ ပိုပြီးယဉ်ကျေးတဲ့ ဂျပန်လုပ်ငန်းခွင်အသုံးအနှုန်းနဲ့ ထပ်ပြောကြည့်ရအောင်။',
    coaching_my: passed
      ? 'အလွန်ကောင်းမွန်ပါသည်။ လုပ်ငန်းခွင်အခြေအနေနှင့် ကိုက်ညီပြီး ယဉ်ကျေးစွာ ပြန်ဖြေနိုင်ပါသည်။'
      : `အဓိကစကားစုများ (${expectedMarkers.join(' / ')}) နှင့် ယဉ်ကျေးသော です・ます ကို ထည့်ပြောကြည့်ပါ။`,
    score,
    passed_turn: passed,
    next_hint_my: passed
      ? 'နောက်အဆင့်မေးခွန်းသို့ ဆက်လက်ဖြေဆိုပါ။'
      : `အကြံပြုစကားစု - ${expectedMarkers.slice(0, 3).join(' / ')}`,
    graded_by: 'local-sensei',
  };
}

// =============================================================================
// SVG 4-SKILL COMPETENCY RADAR CHART
// =============================================================================

const FourSkillRadarSvg: React.FC<{
  radar: FourSkillRadarStats;
  accentHex: string;
}> = ({ radar, accentHex }) => {
  const cx = 100;
  const cy = 100;
  const maxR = 66;
  const levels = [0.25, 0.5, 0.75, 1];
  const axes = [
    { label: '読解', sub: 'Read', value: radar.reading, angle: -Math.PI / 2 },
    { label: '聴解', sub: 'Listen', value: radar.listening, angle: 0 },
    { label: '書く', sub: 'Write', value: radar.writing, angle: Math.PI / 2 },
    { label: '会話', sub: 'Speak', value: radar.speaking, angle: Math.PI },
  ];

  const polyPoints = axes
    .map((ax) => {
      const r = Math.max(8, (ax.value / 100) * maxR);
      return `${(cx + Math.cos(ax.angle) * r).toFixed(1)},${(cy + Math.sin(ax.angle) * r).toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 200 200"
      className="w-40 h-40 sm:w-44 sm:h-44 mx-auto shrink-0 select-none"
      role="img"
      aria-label="4-Skill Competency Radar"
    >
      {levels.map((lv) => {
        const r = lv * maxR;
        const pts = axes
          .map(
            (ax) =>
              `${(cx + Math.cos(ax.angle) * r).toFixed(1)},${(cy + Math.sin(ax.angle) * r).toFixed(1)}`,
          )
          .join(' ');
        return (
          <polygon
            key={lv}
            points={pts}
            fill="none"
            stroke="rgba(245, 242, 236, 0.1)"
            strokeWidth="1"
          />
        );
      })}
      {axes.map((ax) => (
        <line
          key={ax.sub}
          x1={cx}
          y1={cy}
          x2={cx + Math.cos(ax.angle) * maxR}
          y2={cy + Math.sin(ax.angle) * maxR}
          stroke="rgba(245, 242, 236, 0.12)"
          strokeWidth="1"
        />
      ))}
      <polygon
        points={polyPoints}
        fill={`${accentHex}33`}
        stroke={accentHex}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {axes.map((ax) => {
        const r = Math.max(8, (ax.value / 100) * maxR);
        const px = cx + Math.cos(ax.angle) * r;
        const py = cy + Math.sin(ax.angle) * r;
        const lx = cx + Math.cos(ax.angle) * (maxR + 21);
        const ly = cy + Math.sin(ax.angle) * (maxR + 18);
        return (
          <g key={ax.label}>
            <circle cx={px} cy={py} r="3.6" fill="#F5F2EC" stroke={accentHex} strokeWidth="2" />
            <text
              x={lx}
              y={ly - 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#F5F2EC"
              fontSize="10"
              fontWeight="700"
            >
              {ax.label}
            </text>
            <text
              x={lx}
              y={ly + 9}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#A1A6B4"
              fontSize="8.5"
              fontWeight="600"
            >
              {ax.value}%
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// =============================================================================
// LOCKED UNIT GATE CARD
// =============================================================================

const LockedUnitGate: React.FC<{
  curriculum: JlptLevelCurriculum;
  unit: JlptUnit;
  showEnHints: boolean;
  onUnlockLevel: () => void;
  onUnlockAll: () => void;
  onJumpFreeUnit: () => void;
}> = ({
  curriculum,
  unit,
  showEnHints,
  onUnlockLevel,
  onUnlockAll,
  onJumpFreeUnit,
}) => (
  <div className="rounded-[24px] bg-[#1B1E27] border border-[#F0B44C]/35 p-6 sm:p-8 text-center space-y-4">
    <div className="w-14 h-14 rounded-2xl bg-[#242836] border border-[#F0B44C]/30 mx-auto flex items-center justify-center">
      <Lock className="w-6 h-6 text-[#F0B44C]" strokeWidth={2.2} />
    </div>
    <div className="space-y-1.5 max-w-lg mx-auto">
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#242836] text-[11px] font-bold font-latin text-[#F0B44C]">
        JLPT {curriculum.level} · Unit {unit.unit_number}
      </div>
      <h3 className="font-my-heading text-lg sm:text-xl font-bold text-[#F5F2EC]">
        {unit.title_my}
      </h3>
      <p className="font-jp text-xs text-[#A1A6B4]">{unit.title_ja}</p>
      <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4] pt-1">
        {curriculum.level} သင်ခန်းစာ Unit အားလုံး ({curriculum.units.length} Units)၊ AI Writing စစ်ဆေးခြင်း၊ Employer 面接 Voice Roleplay နှင့် Timed Mock စာမေးပွဲများကို KBZPay ဖြင့် ချက်ချင်းဖွင့်လှစ်နိုင်ပါသည်။
      </p>
      {showEnHints && (
        <p className="text-xs text-[#6E6C67]">
          Unlock all {curriculum.units.length} {curriculum.level} units, AI composition grading, and employer voice interviews via KBZPay.
        </p>
      )}
    </div>

    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
      <button
        type="button"
        onClick={onUnlockLevel}
        className="btn-tactile btn-gold w-full sm:w-auto px-6 min-h-[48px] text-xs sm:text-sm flex items-center justify-center gap-2"
      >
        <Crown className="w-4 h-4" strokeWidth={2.3} />
        <span className="font-my-heading">
          {curriculum.level} ဖွင့်မည် ({LEVEL_MONTHLY_PRICE_LABEL[curriculum.level]})
        </span>
      </button>

      <button
        type="button"
        onClick={onUnlockAll}
        className="btn-tactile btn-vermilion w-full sm:w-auto px-5 min-h-[48px] text-xs sm:text-sm flex items-center justify-center gap-2"
      >
        <Sparkles className="w-4 h-4" strokeWidth={2.2} />
        <span className="font-my-heading">VIP All-Access (N5–N1 + SSW)</span>
      </button>
    </div>

    <button
      type="button"
      onClick={onJumpFreeUnit}
      className="text-xs font-semibold text-[#28C295] hover:underline cursor-pointer font-my-body"
    >
      အခမဲ့ Free Preview Unit 1 သို့ ပြန်သွားမည်
    </button>
  </div>
);

// =============================================================================
// MAIN MODAL COMPONENT
// =============================================================================

export const JlptAcademyModal: React.FC<JlptAcademyModalProps> = ({
  isOpen,
  initialLevel = 'N5',
  initialSkill = 'overview',
  student,
  onClose,
  onOpenUpgrade,
  onRewardEarned,
}) => {
  const [activeLevel, setActiveLevel] = useState<JlptLevel>(initialLevel);
  const [activeTab, setActiveTab] = useState<JlptAcademySkillTab>(initialSkill);
  const [industryFilter, setIndustryFilter] =
    useState<WorkIndustryFilter>('all');
  const [showEnHints, setShowEnHints] = useState(false);

  const [selectedUnitIdByLevel, setSelectedUnitIdByLevel] = useState<
    Record<JlptLevel, string>
  >({
    N5: JLPT_CURRICULA.N5.units[0]?.id || '',
    N4: JLPT_CURRICULA.N4.units[0]?.id || '',
    N3: JLPT_CURRICULA.N3.units[0]?.id || '',
    N2: JLPT_CURRICULA.N2.units[0]?.id || '',
    N1: JLPT_CURRICULA.N1.units[0]?.id || '',
  });

  const [progressByLevel, setProgressByLevel] = useState<
    Record<JlptLevel, JlptLevelProgress>
  >(() => ({
    N5: createEmptyLevelProgress('N5'),
    N4: createEmptyLevelProgress('N4'),
    N3: createEmptyLevelProgress('N3'),
    N2: createEmptyLevelProgress('N2'),
    N1: createEmptyLevelProgress('N1'),
  }));

  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync props when opened
  useEffect(() => {
    if (!isOpen) return;
    setActiveLevel(initialLevel);
    setActiveTab(initialSkill);
  }, [isOpen, initialLevel, initialSkill]);

  // Load persisted progress (cloud + localStorage) when opened
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void fetchJlptProgress(undefined, student?.phone).then((res) => {
      if (cancelled || !res.ok) return;
      setProgressByLevel((prev) => {
        const next = { ...prev };
        for (const lvl of JLPT_LEVEL_ORDER) {
          if (res.progress[lvl]) {
            next[lvl] = hydrateLevelProgress(lvl, res.progress[lvl]);
          }
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, student?.phone]);

  // Keyboard Escape + audio cleanup on close
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeaking();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopSpeaking();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const triggerReward = useCallback(
    (xp: number, coins: number, labelMy?: string) => {
      playXpSparkle();
      onRewardEarned?.(xp, coins);
      setRewardToast(
        labelMy
          ? `${labelMy} (+${xp} XP · +${coins} Coins)`
          : `+${xp} XP · +${coins} Coins`,
      );
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setRewardToast(null), 3200);
    },
    [onRewardEarned],
  );

  const updateLevelProgress = useCallback(
    (
      level: JlptLevel,
      updater: (prev: JlptLevelProgress) => JlptLevelProgress,
    ) => {
      setProgressByLevel((prevAll) => {
        const current = prevAll[level] || createEmptyLevelProgress(level);
        const updated: JlptLevelProgress = {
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

  const addMistakesToClinic = useCallback(
    (level: JlptLevel, items: JlptMistakeItem[]) => {
      if (items.length === 0) return;
      updateLevelProgress(level, (prev) => {
        const existing = prev.mistakes || [];
        const byId = new Map(existing.map((m) => [m.id, m]));
        for (const it of items) {
          byId.set(it.id, it);
        }
        return {
          ...prev,
          mistakes: Array.from(byId.values()).slice(-30),
        };
      });
    },
    [updateLevelProgress],
  );

  const curriculum = JLPT_CURRICULA[activeLevel];
  const levelProgress = progressByLevel[activeLevel];
  const levelOwned = hasTrackAccess(student, JLPT_LEVEL_TO_TRACK[activeLevel]);
  const countdown = useMemo(() => getNextJlptExamCountdown(), []);

  const radar = useMemo(
    () => computeFourSkillRadar(activeLevel, levelProgress),
    [activeLevel, levelProgress],
  );

  const passProb = useMemo(
    () => computeJlptPassProbability(activeLevel, levelProgress),
    [activeLevel, levelProgress],
  );

  const selectedUnitId =
    selectedUnitIdByLevel[activeLevel] || curriculum.units[0]?.id || '';
  const activeUnit =
    curriculum.units.find((u) => u.id === selectedUnitId) ||
    curriculum.units[0];
  const activeUnitLocked =
    Boolean(activeUnit) && !activeUnit.is_free_preview && !levelOwned;

  const selectUnit = (unit: JlptUnit, targetTab?: JlptAcademySkillTab) => {
    playClick();
    setSelectedUnitIdByLevel((prev) => ({
      ...prev,
      [activeLevel]: unit.id,
    }));
    if (targetTab) setActiveTab(targetTab);
  };

  if (!isOpen) return null;

  const navTabs: Array<{
    id: JlptAcademySkillTab;
    labelJa: string;
    labelMy: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    {
      id: 'overview',
      labelJa: '概要',
      labelMy: 'ခြုံငုံ',
      labelEn: 'Overview',
      icon: Compass,
    },
    {
      id: 'reading',
      labelJa: '読解・文法',
      labelMy: 'ဖတ်・သဒ္ဒါ',
      labelEn: 'Reading',
      icon: BookOpen,
    },
    {
      id: 'writing',
      labelJa: '書く・漢字',
      labelMy: 'ရေး・ခန်ဂျိ',
      labelEn: 'Writing',
      icon: PenTool,
    },
    {
      id: 'listening',
      labelJa: '聴解・音声',
      labelMy: 'နားထောင်',
      labelEn: 'Listening',
      icon: Headphones,
    },
    {
      id: 'speaking',
      labelJa: '会話・面接',
      labelMy: 'စကားပြော',
      labelEn: 'Speaking',
      icon: Mic,
    },
    {
      id: 'mock',
      labelJa: '模擬試験',
      labelMy: 'စာမေးပွဲ',
      labelEn: 'Mock',
      icon: ClipboardCheck,
    },
    {
      id: 'placement',
      labelJa: 'レベル診断',
      labelMy: 'အဆင့်စစ်',
      labelEn: 'Placement',
      icon: Layers,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0C10]/90 backdrop-blur-md flex items-center justify-center sm:p-3 md:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Work-in-Japan JLPT Academy"
    >
      <div className="relative w-full h-full sm:h-[94vh] sm:max-w-[1060px] sm:rounded-[28px] bg-[#12141A] sm:border sm:border-[#2E3342] flex flex-col overflow-hidden shadow-2xl studio-backdrop">
        {/* ================= HEADER ================= */}
        <header className="shrink-0 bg-[#161923]/95 border-b border-[#2E3342] px-3.5 sm:px-5 pt-3 pb-2.5 space-y-2.5">
          {/* Top Brand + Countdown + EN Toggle + Close */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: `${curriculum.accent_hex}20`,
                  borderColor: `${curriculum.accent_hex}55`,
                  color: curriculum.accent_hex,
                }}
              >
                <GraduationCap className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="font-jp text-sm sm:text-base font-extrabold text-[#F5F2EC] truncate">
                    {curriculum.building_name_ja}
                  </h1>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#242836] text-[10px] font-bold font-latin text-[#F0B44C]">
                    CEFR {curriculum.cefr}
                  </span>
                </div>
                <p className="font-my-body text-[11px] sm:text-xs text-[#A1A6B4] truncate">
                  {curriculum.building_name_my}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Live JLPT Countdown Pill */}
              <div
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-[11px]"
                title={countdown.examLabelMy}
              >
                <Clock className="w-3.5 h-3.5 text-[#F0B44C]" strokeWidth={2.2} />
                <span className="font-latin font-extrabold text-[#F5F2EC]">
                  {countdown.daysRemaining}d
                </span>
                <span className="font-my-body text-[#A1A6B4]">
                  {countdown.sessionCode === 'july' ? 'ဇူလိုင် JLPT' : 'ဒီဇင်ဘာ JLPT'}
                </span>
              </div>

              {/* EN Hints Toggle */}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowEnHints((v) => !v);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-latin cursor-pointer transition border ${
                  showEnHints
                    ? 'bg-[#28C295]/18 text-[#28C295] border-[#28C295]/45'
                    : 'bg-[#0D0F14] text-[#A1A6B4] border-[#2E3342] hover:text-[#F5F2EC]'
                }`}
              >
                EN {showEnHints ? 'ON' : 'OFF'}
              </button>

              {/* Close Modal */}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  stopSpeaking();
                  onClose();
                }}
                aria-label="Close JLPT Academy"
                className="w-9 h-9 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[#F5F2EC] flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" strokeWidth={2.4} />
              </button>
            </div>
          </div>

          {/* Level Pills (N5 - N1) + Mobile Countdown */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {JLPT_LEVEL_ORDER.map((lvl) => {
                const cur = JLPT_CURRICULA[lvl];
                const isActive = activeLevel === lvl;
                const owned = hasTrackAccess(student, JLPT_LEVEL_TO_TRACK[lvl]);
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      playClick();
                      stopSpeaking();
                      setActiveLevel(lvl);
                    }}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold font-latin flex items-center gap-1.5 cursor-pointer transition border ${
                      isActive
                        ? 'text-[#12141A] border-transparent shadow-sm'
                        : 'bg-[#0D0F14] text-[#A1A6B4] border-[#2E3342] hover:text-[#F5F2EC]'
                    }`}
                    style={
                      isActive
                        ? { backgroundColor: cur.accent_hex }
                        : undefined
                    }
                  >
                    <span>{lvl}</span>
                    {owned ? (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${isActive ? 'text-[#12141A]' : 'text-[#28C295]'}`}
                        strokeWidth={2.4}
                      />
                    ) : (
                      <Lock
                        className={`w-3 h-3 ${isActive ? 'text-[#12141A]/80' : 'text-[#F0B44C]/80'}`}
                        strokeWidth={2.2}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex sm:hidden items-center gap-1 px-2 py-1 rounded-lg bg-[#0D0F14] border border-[#2E3342] text-[10px] shrink-0">
              <Clock className="w-3 h-3 text-[#F0B44C]" strokeWidth={2.2} />
              <span className="font-latin font-bold text-[#F5F2EC]">
                {countdown.daysRemaining}d
              </span>
            </div>
          </div>

          {/* Visa & Salary Goal Banner */}
          <div className="rounded-xl bg-[#0D0F14] border border-[#2E3342] px-3 py-1.5 sm:py-2 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F0B44C]">
                <Briefcase className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                <span className="font-my-heading truncate">
                  {curriculum.visa_milestone_my}
                </span>
              </div>
              <div className="hidden sm:block font-my-body text-[11px] text-[#A1A6B4] truncate">
                {curriculum.salary_band_my}
              </div>
            </div>
            {!levelOwned ? (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenUpgrade(curriculum.track_code);
                }}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-[#F0B44C] hover:brightness-105 text-[#1F1504] text-[11px] font-bold cursor-pointer transition inline-flex items-center gap-1"
              >
                <Crown className="w-3.5 h-3.5" strokeWidth={2.3} />
                <span className="font-my-heading">
                  {activeLevel} ဖွင့်မည် ({LEVEL_MONTHLY_PRICE_LABEL[activeLevel]})
                </span>
              </button>
            ) : (
              <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#132A23] border border-[#28C295]/40 text-[#28C295] text-[11px] font-bold inline-flex items-center gap-1 font-my-heading">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                {activeLevel} ဖွင့်ပြီး
              </span>
            )}
          </div>

          {/* 5 Work Industry Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {WORK_INDUSTRY_OPTIONS.map((ind) => {
              const active = industryFilter === ind.id;
              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setIndustryFilter(ind.id);
                  }}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition border ${
                    active
                      ? 'bg-[#28C295]/20 text-[#28C295] border-[#28C295]/50'
                      : 'bg-[#1B1E27] text-[#A1A6B4] border-[#2E3342] hover:text-[#F5F2EC]'
                  }`}
                >
                  <span className="font-jp">{ind.short_my}</span>
                </button>
              );
            })}
          </div>

          {/* Primary Skill Navigation Tabs */}
          <nav
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5"
            aria-label="JLPT Skill Studios"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    stopSpeaking();
                    setActiveTab(tab.id);
                  }}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    isActive
                      ? 'bg-[#242836] text-[#F5F2EC] border border-[#F0B44C]/55 shadow-sm'
                      : 'bg-transparent text-[#A1A6B4] hover:bg-[#1B1E27] hover:text-[#F5F2EC] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${isActive ? 'text-[#F0B44C]' : ''}`}
                    strokeWidth={2.2}
                  />
                  <span className="font-my-heading">{tab.labelMy}</span>
                  <span className="hidden md:inline font-jp text-[11px] opacity-75">
                    {tab.labelJa}
                  </span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* ================= MAIN SCROLLABLE BODY ================= */}
        <main className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 sm:py-5 space-y-5 safe-bottom">
          {/* Active Unit Strip on Skill Tabs 1-4 */}
          {(activeTab === 'reading' ||
            activeTab === 'writing' ||
            activeTab === 'listening' ||
            activeTab === 'speaking') && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {curriculum.units.map((u) => {
                const isSel = u.id === activeUnit?.id;
                const locked = !u.is_free_preview && !levelOwned;
                const uProg = levelProgress.units[u.id];
                const isUnitDone = Boolean(
                  uProg?.readingDone &&
                    uProg?.writingDone &&
                    uProg?.listeningDone &&
                    uProg?.speakingDone,
                );
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => selectUnit(u)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border ${
                      isSel
                        ? 'bg-[#28C295] text-[#081C15] border-transparent'
                        : 'bg-[#1B1E27] text-[#A1A6B4] border-[#2E3342] hover:text-[#F5F2EC]'
                    }`}
                  >
                    <span className="font-latin">U{u.unit_number}</span>
                    <span className="max-w-[130px] truncate font-my-heading">
                      {u.title_my}
                    </span>
                    {isUnitDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                    ) : locked ? (
                      <Lock className="w-3 h-3 shrink-0 opacity-80" strokeWidth={2.2} />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {/* VIEW 0: OVERVIEW / ROADMAP */}
          {activeTab === 'overview' && (
            <OverviewRoadmapView
              curriculum={curriculum}
              progress={levelProgress}
              radar={radar}
              passProb={passProb}
              levelOwned={levelOwned}
              industryFilter={industryFilter}
              showEnHints={showEnHints}
              onSelectUnit={(u, skill) => selectUnit(u, skill)}
              onOpenPlacement={() => {
                playClick();
                setActiveTab('placement');
              }}
              onOpenMock={() => {
                playClick();
                setActiveTab('mock');
              }}
              onOpenUpgrade={(code) => {
                playClick();
                onOpenUpgrade(code);
              }}
              onRateFsrs={(cardKey, rating) => {
                updateLevelProgress(activeLevel, (prev) => {
                  const deck = { ...(prev.fsrsDeck || buildInitialFsrsDeck(activeLevel)) };
                  const card = deck[cardKey];
                  if (!card) return prev;
                  deck[cardKey] = computeFsrsNextReview(card, rating);
                  return { ...prev, fsrsDeck: deck };
                });
                triggerReward(5, 2, 'FSRS မှတ်ဉာဏ်ပြန်လည်လေ့ကျင့်မှု');
              }}
              onDismissMistake={(id) => {
                playClick();
                updateLevelProgress(activeLevel, (prev) => ({
                  ...prev,
                  mistakes: (prev.mistakes || []).filter((m) => m.id !== id),
                }));
              }}
            />
          )}

          {/* VIEW P: 5-MIN ADAPTIVE PLACEMENT TEST */}
          {activeTab === 'placement' && (
            <PlacementTestView
              showEnHints={showEnHints}
              onApplyLevel={(lvl) => {
                playLevelUp();
                setActiveLevel(lvl);
                setActiveTab('overview');
                triggerReward(30, 15, `Placement ${lvl} ပြီးဆုံးပါပြီ`);
              }}
            />
          )}

          {/* SKILL TAB 1: READING & CONTRASTIVE GRAMMAR */}
          {activeTab === 'reading' && activeUnit && (
            activeUnitLocked ? (
              <LockedUnitGate
                curriculum={curriculum}
                unit={activeUnit}
                showEnHints={showEnHints}
                onUnlockLevel={() => onOpenUpgrade(curriculum.track_code)}
                onUnlockAll={() => onOpenUpgrade('all_access')}
                onJumpFreeUnit={() => selectUnit(curriculum.units[0], 'reading')}
              />
            ) : (
              <ReadingGrammarTab
                key={activeUnit.id}
                curriculum={curriculum}
                unit={activeUnit}
                unitProgress={levelProgress.units[activeUnit.id]}
                industryFilter={industryFilter}
                showEnHints={showEnHints}
                onAddTokenToFsrs={(token) => {
                  const card = createFsrsCard(token);
                  updateLevelProgress(activeLevel, (prev) => ({
                    ...prev,
                    fsrsDeck: {
                      ...(prev.fsrsDeck || {}),
                      [card.key]: card,
                    },
                  }));
                  triggerReward(5, 2, 'FSRS စာရင်းထဲ ထည့်သွင်းပြီး');
                }}
                onReadingComplete={(scorePct, wpm) => {
                  updateUnitProgress(activeLevel, activeUnit.id, (p) => ({
                    ...p,
                    readingDone: true,
                    readingScore: Math.max(p.readingScore ?? 0, scorePct),
                    readingWpm: wpm > 0 ? wpm : p.readingWpm,
                  }));
                  triggerReward(35, 15, '読解 စာဖတ်စွမ်းရည် ပြီးဆုံးပါပြီ');
                }}
                onBossComplete={(scorePct, missed) => {
                  updateUnitProgress(activeLevel, activeUnit.id, (p) => ({
                    ...p,
                    bossPassed: scorePct >= 70 || Boolean(p.bossPassed),
                    bossScore: Math.max(p.bossScore ?? 0, scorePct),
                  }));
                  addMistakesToClinic(activeLevel, missed);
                  triggerReward(
                    scorePct >= 70 ? 40 : 15,
                    scorePct >= 70 ? 20 : 5,
                    'Unit Boss စစ်ဆေးမှု ပြီးဆုံးပါပြီ',
                  );
                }}
              />
            )
          )}

          {/* SKILL TAB 2: WRITING & KANJI STUDIO */}
          {activeTab === 'writing' && activeUnit && (
            activeUnitLocked ? (
              <LockedUnitGate
                curriculum={curriculum}
                unit={activeUnit}
                showEnHints={showEnHints}
                onUnlockLevel={() => onOpenUpgrade(curriculum.track_code)}
                onUnlockAll={() => onOpenUpgrade('all_access')}
                onJumpFreeUnit={() => selectUnit(curriculum.units[0], 'writing')}
              />
            ) : (
              <WritingStudioTab
                key={activeUnit.id}
                level={activeLevel}
                unit={activeUnit}
                unitProgress={levelProgress.units[activeUnit.id]}
                studentPhone={student?.phone}
                showEnHints={showEnHints}
                onKanjiPassed={(char) => {
                  updateUnitProgress(activeLevel, activeUnit.id, (p) => {
                    const prevList = p.kanjiPassed || [];
                    if (prevList.includes(char)) return p;
                    return { ...p, kanjiPassed: [...prevList, char] };
                  });
                  triggerReward(15, 5, `ခန်ဂျိ 「${char}」 အောင်မြင်ပါပြီ`);
                }}
                onWritingGraded={(score, passed) => {
                  updateUnitProgress(activeLevel, activeUnit.id, (p) => ({
                    ...p,
                    writingDone: passed || Boolean(p.writingDone),
                    writingScore: Math.max(p.writingScore ?? 0, score),
                  }));
                  if (passed) {
                    triggerReward(45, 20, 'လုပ်ငန်းခွင်စာရေးသားမှု အောင်မြင်ပါပြီ');
                  }
                }}
              />
            )
          )}

          {/* SKILL TAB 3: DUAL-TRACK LISTENING STUDIO */}
          {activeTab === 'listening' && activeUnit && (
            activeUnitLocked ? (
              <LockedUnitGate
                curriculum={curriculum}
                unit={activeUnit}
                showEnHints={showEnHints}
                onUnlockLevel={() => onOpenUpgrade(curriculum.track_code)}
                onUnlockAll={() => onOpenUpgrade('all_access')}
                onJumpFreeUnit={() => selectUnit(curriculum.units[0], 'listening')}
              />
            ) : (
              <ListeningStudioTab
                key={activeUnit.id}
                unit={activeUnit}
                unitProgress={levelProgress.units[activeUnit.id]}
                showEnHints={showEnHints}
                onListeningComplete={(correct) => {
                  const score = correct ? 100 : 55;
                  updateUnitProgress(activeLevel, activeUnit.id, (p) => ({
                    ...p,
                    listeningDone: true,
                    listeningScore: Math.max(p.listeningScore ?? 0, score),
                  }));
                  triggerReward(
                    correct ? 35 : 15,
                    correct ? 15 : 5,
                    correct ? '聴解 နားထောင်စွမ်းရည် မှန်ကန်ပါသည်' : '聴解 လေ့ကျင့်ပြီးပါပြီ',
                  );
                }}
              />
            )
          )}

          {/* SKILL TAB 4: SPEAKING & EMPLOYER INTERVIEW DOJO */}
          {activeTab === 'speaking' && activeUnit && (
            activeUnitLocked ? (
              <LockedUnitGate
                curriculum={curriculum}
                unit={activeUnit}
                showEnHints={showEnHints}
                onUnlockLevel={() => onOpenUpgrade(curriculum.track_code)}
                onUnlockAll={() => onOpenUpgrade('all_access')}
                onJumpFreeUnit={() => selectUnit(curriculum.units[0], 'speaking')}
              />
            ) : (
              <SpeakingDojoTab
                key={activeUnit.id}
                level={activeLevel}
                unit={activeUnit}
                unitProgress={levelProgress.units[activeUnit.id]}
                industryFilter={industryFilter}
                studentPhone={student?.phone}
                showEnHints={showEnHints}
                onRoleplayComplete={(avgScore) => {
                  updateUnitProgress(activeLevel, activeUnit.id, (p) => ({
                    ...p,
                    speakingDone: true,
                    speakingScore: Math.max(p.speakingScore ?? 0, avgScore),
                  }));
                  triggerReward(55, 25, 'Zero-Mute စကားပြောစစ်ဆေးမှု အောင်မြင်ပါပြီ');
                }}
              />
            )
          )}

          {/* SKILL TAB 5: TIMED JLPT MOCK EXAM */}
          {activeTab === 'mock' && (
            <MockExamTab
              key={activeLevel}
              curriculum={curriculum}
              progress={levelProgress}
              showEnHints={showEnHints}
              onMockFinished={(totalScore, sections, passed, missed) => {
                updateLevelProgress(activeLevel, (prev) => ({
                  ...prev,
                  mockBestScore: Math.max(prev.mockBestScore ?? 0, totalScore),
                  mockSections: sections,
                }));
                addMistakesToClinic(activeLevel, missed);
                if (passed) {
                  playLevelUp();
                  triggerReward(100, 50, `JLPT ${activeLevel} Mock အောင်မြင်ပါပြီ`);
                } else {
                  triggerReward(40, 15, `JLPT ${activeLevel} Mock ပြီးဆုံးပါပြီ`);
                }
              }}
            />
          )}
        </main>

        {/* Floating Reward Toast */}
        {rewardToast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[70] kp-toast-in px-4 py-2.5 rounded-2xl bg-[#132A23] border border-[#28C295]/60 text-[#F5F2EC] shadow-xl flex items-center gap-2 text-xs font-bold">
            <Sparkles className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.3} />
            <span className="font-my-heading">{rewardToast}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SUB-VIEW 0: OVERVIEW / ROADMAP + 4-SKILL RADAR + FSRS QUEUE
// =============================================================================

const OverviewRoadmapView: React.FC<{
  curriculum: JlptLevelCurriculum;
  progress: JlptLevelProgress;
  radar: FourSkillRadarStats;
  passProb: ReturnType<typeof computeJlptPassProbability>;
  levelOwned: boolean;
  industryFilter: WorkIndustryFilter;
  showEnHints: boolean;
  onSelectUnit: (unit: JlptUnit, skill: JlptAcademySkillTab) => void;
  onOpenPlacement: () => void;
  onOpenMock: () => void;
  onOpenUpgrade: (track: JlptTrackCode | 'all_access') => void;
  onRateFsrs: (cardKey: string, rating: FsrsRating) => void;
  onDismissMistake: (id: string) => void;
}> = ({
  curriculum,
  progress,
  radar,
  passProb,
  levelOwned,
  industryFilter,
  showEnHints,
  onSelectUnit,
  onOpenPlacement,
  onOpenMock,
  onOpenUpgrade,
  onRateFsrs,
  onDismissMistake,
}) => {
  const [fsrsOpen, setFsrsOpen] = useState(false);
  const [fsrsFlipped, setFsrsFlipped] = useState(false);
  const [mistakesOpen, setMistakesOpen] = useState(false);

  const dueCards = useMemo(
    () => getDueFsrsCards(progress.fsrsDeck, Date.now(), 25),
    [progress.fsrsDeck],
  );
  const activeFsrsCard: FsrsCardState | undefined = dueCards[0];
  const mistakes = progress.mistakes || [];

  const handleRate = (rating: FsrsRating) => {
    if (!activeFsrsCard) return;
    playClick();
    setFsrsFlipped(false);
    onRateFsrs(activeFsrsCard.key, rating);
  };

  return (
    <div className="space-y-5">
      {/* Top Diagnostic Dashboard: 4-Skill Radar + JLPT Pass Probability */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 4-Skill Competency Radar Card */}
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-my-heading text-sm sm:text-base font-bold text-[#F5F2EC]">
                စွမ်းရည် ၄ မျိုး တိုင်းတာချက် (4-Skill Radar)
              </h2>
              {showEnHints && (
                <p className="text-[11px] text-[#A1A6B4]">
                  Reading, Listening, Writing & Speaking mastery across {curriculum.level}
                </p>
              )}
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#0D0F14] border border-[#2E3342] text-[11px] font-bold font-latin text-[#28C295]">
              {radar.completedUnits}/{radar.totalUnits} Units
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <FourSkillRadarSvg radar={radar} accentHex={curriculum.accent_hex} />

            <div className="w-full flex-1 space-y-2.5">
              {[
                { label: '読解 Reading', val: radar.reading, color: '#28C295' },
                { label: '聴解 Listening', val: radar.listening, color: '#4F9BF0' },
                { label: '書く Writing', val: radar.writing, color: '#F0B44C' },
                { label: '会話 Speaking', val: radar.speaking, color: '#E5534B' },
              ].map((s) => (
                <div key={s.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-jp font-semibold text-[#F5F2EC]">{s.label}</span>
                    <span className="font-latin font-bold text-[#A1A6B4]">{s.val}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#0D0F14] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(4, s.val)}%`, backgroundColor: s.color }}
                    />
                  </div>
                </div>
              ))}

              <div className="pt-1 flex items-center justify-between text-[11px] text-[#A1A6B4] border-t border-[#2E3342]">
                <span className="font-my-body">စာဖတ်မြန်နှုန်း (Reading WPM)</span>
                <span className="font-latin font-bold text-[#F5F2EC]">
                  {radar.avgWpm > 0 ? `${radar.avgWpm}` : '—'} / {curriculum.target_wpm} cpm
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Live JLPT Pass Probability + 19/60 Sectional Fail-Guard */}
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-my-heading text-sm sm:text-base font-bold text-[#F5F2EC]">
                JLPT {curriculum.level} အောင်မြင်နိုင်ခြေ ခန့်မှန်းချက်
              </h2>
              <p className="font-my-body text-[11px] text-[#A1A6B4]">
                အောင်မှတ် {curriculum.pass_score}/180 · ရည်မှန်းချက် {curriculum.target_jlpt_score}/180 (အပိုင်းတစ်ခု အနည်းဆုံး 19/60)
              </p>
            </div>
            <div className="text-right shrink-0">
              <div
                className={`text-3xl font-extrabold font-latin leading-none ${
                  passProb.probabilityPct >= 75 && !passProb.sectionalFailRisk
                    ? 'text-[#28C295]'
                    : passProb.probabilityPct >= 45
                      ? 'text-[#F0B44C]'
                      : 'text-[#FF8F8C]'
                }`}
              >
                {passProb.probabilityPct}%
              </div>
              <div className="text-[10px] font-latin text-[#A1A6B4] mt-1">
                Est. {passProb.estimatedTotal}/180
              </div>
            </div>
          </div>

          {/* 3 Section Meters with 19/60 Cutoff Marker */}
          <div className="grid grid-cols-3 gap-2">
            {(['language', 'reading', 'listening'] as const).map((sec) => {
              const sc = passProb.sectionScores[sec];
              const risky = sc < 19;
              return (
                <div
                  key={sec}
                  className={`rounded-xl p-2.5 border ${
                    risky
                      ? 'bg-[#2D151B]/70 border-[#E5534B]/45'
                      : 'bg-[#0D0F14] border-[#2E3342]'
                  }`}
                >
                  <div className="text-[10px] font-jp text-[#A1A6B4] truncate">
                    {SECTION_LABELS_MY[sec]}
                  </div>
                  <div className="flex items-baseline justify-between mt-1">
                    <span
                      className={`text-base font-extrabold font-latin ${
                        risky ? 'text-[#FF8F8C]' : 'text-[#28C295]'
                      }`}
                    >
                      {sc}
                    </span>
                    <span className="text-[10px] font-latin text-[#6E6C67]">/60</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1B1E27] mt-1.5 overflow-hidden relative">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round((sc / 60) * 100))}%`,
                        backgroundColor: risky ? '#E5534B' : '#28C295',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* 19/60 Sectional Fail-Guard Alert Box */}
          <div
            className={`rounded-2xl p-3.5 border flex items-start gap-2.5 ${
              passProb.sectionalFailRisk
                ? 'bg-[#2D151B] border-[#E5534B]/45'
                : 'bg-[#132A23] border-[#28C295]/45'
            }`}
          >
            {passProb.sectionalFailRisk ? (
              <ShieldAlert className="w-4 h-4 text-[#FF8F8C] shrink-0 mt-0.5" strokeWidth={2.2} />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#28C295] shrink-0 mt-0.5" strokeWidth={2.2} />
            )}
            <p className="font-my-body text-xs text-[#F5F2EC] leading-relaxed">
              {passProb.warning_my}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Action Trio: 5-Min Placement Test + FSRS Daily Queue + Mock Exam */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onOpenPlacement}
          className="rounded-2xl bg-[#1B1E27] hover:bg-[#242836] border border-[#2E3342] p-4 text-left cursor-pointer transition space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="px-2 py-0.5 rounded-md bg-[#F0B44C]/18 text-[#F0B44C] text-[10px] font-bold font-latin">
              5-MIN DIAGNOSTIC
            </span>
            <ChevronRight className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
          </div>
          <div className="font-my-heading text-sm font-bold text-[#F5F2EC]">
            ၅ မိနစ် အဆင့်စစ်ဆေးမှု (N5–N1)
          </div>
          <p className="font-my-body text-[11px] text-[#A1A6B4]">
            မေးခွန်း ၁၅ ခုဖြေပြီး မိမိစတင်သင့်သော အဆင့်ကို တိကျစွာ သိရှိပါ။
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            playClick();
            setFsrsOpen((o) => !o);
            setFsrsFlipped(false);
          }}
          className={`rounded-2xl border p-4 text-left cursor-pointer transition space-y-1.5 ${
            fsrsOpen
              ? 'bg-[#132A23] border-[#28C295]/55'
              : 'bg-[#1B1E27] hover:bg-[#242836] border-[#2E3342]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="px-2 py-0.5 rounded-md bg-[#28C295]/20 text-[#28C295] text-[10px] font-bold font-latin">
              FSRS REVIEW · {dueCards.length} DUE
            </span>
            {fsrsOpen ? (
              <ChevronUp className="w-4 h-4 text-[#28C295]" strokeWidth={2.2} />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
            )}
          </div>
          <div className="font-my-heading text-sm font-bold text-[#F5F2EC]">
            နေ့စဉ် မှတ်ဉာဏ်ကတ် (SM-2 Queue)
          </div>
          <p className="font-my-body text-[11px] text-[#A1A6B4]">
            {dueCards.length > 0
              ? `ယနေ့ ပြန်လည်လေ့ကျင့်ရန် ဝေါဟာရ ${dueCards.length} ခု အသင့်ရှိပါသည်။`
              : 'ယနေ့အတွက် ဝေါဟာရအားလုံး ပြန်လည်လေ့ကျင့်ပြီးပါပြီ။'}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenMock}
          className="rounded-2xl bg-[#1B1E27] hover:bg-[#242836] border border-[#2E3342] p-4 text-left cursor-pointer transition space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="px-2 py-0.5 rounded-md bg-[#E5534B]/20 text-[#FF8F8C] text-[10px] font-bold font-latin">
              15-Q TIMED MOCK
            </span>
            <ChevronRight className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
          </div>
          <div className="font-my-heading text-sm font-bold text-[#F5F2EC]">
            {curriculum.level} အချိန်ကိုက် အစမ်းစာမေးပွဲ
          </div>
          <p className="font-my-body text-[11px] text-[#A1A6B4]">
            {typeof progress.mockBestScore === 'number'
              ? `အမြင့်ဆုံးရမှတ် - ${progress.mockBestScore}/180 (ထပ်မံဖြေဆိုရန်)`
              : '0–180 အမှတ်ပေးစနစ် + 19/60 စည်းမျဉ်းဖြင့် စစ်ဆေးပါ။'}
          </p>
        </button>
      </div>

      {/* Expandable Inline FSRS Flashcard Queue */}
      {fsrsOpen && (
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#28C295]/40 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="font-my-heading text-sm font-bold text-[#28C295]">
              FSRS နေ့စဉ် ဝေါဟာရ ပြန်လည်လေ့ကျင့်ခန်း ({dueCards.length} ခုကျန်)
            </div>
            <button
              type="button"
              onClick={() => setFsrsOpen(false)}
              className="text-xs text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer"
            >
              ပိတ်မည်
            </button>
          </div>

          {activeFsrsCard ? (
            <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-5 text-center space-y-4">
              <div className="flex items-center justify-between text-[11px] text-[#A1A6B4]">
                <span className="font-latin font-bold text-[#F0B44C]">
                  {activeFsrsCard.level} · Reps {activeFsrsCard.reps}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    speakJapanese(activeFsrsCard.surface, 0.88);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#242836] text-[#F0B44C] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span className="font-my-heading">အသံနားထောင်</span>
                </button>
              </div>

              <div className="py-3 space-y-1.5">
                <div className="font-jp text-3xl sm:text-4xl font-extrabold text-[#F5F2EC]">
                  {activeFsrsCard.surface}
                </div>
                {fsrsFlipped && (
                  <>
                    <div className="font-jp text-sm text-[#F0B44C]">
                      {activeFsrsCard.pitch || activeFsrsCard.reading}
                    </div>
                    <div className="font-my-heading text-base font-bold text-[#28C295] pt-1">
                      {activeFsrsCard.my}
                    </div>
                    <div className="text-xs text-[#A1A6B4]">{activeFsrsCard.en}</div>
                  </>
                )}
              </div>

              {!fsrsFlipped ? (
                <button
                  type="button"
                  onClick={() => {
                    playCardFlip();
                    setFsrsFlipped(true);
                  }}
                  className="btn-tactile btn-neutral px-6 min-h-[46px] text-xs sm:text-sm"
                >
                  <span className="font-my-heading">အဓိပ္ပာယ် ဖွင့်ကြည့်မည်</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'again', label: 'Again', sub: '15m', cls: 'bg-[#2D151B] border-[#E5534B]/50 text-[#FF8F8C]' },
                      { id: 'hard', label: 'Hard', sub: '1d+', cls: 'bg-[#242836] border-[#F0B44C]/45 text-[#F0B44C]' },
                      { id: 'good', label: 'Good', sub: '1–4d', cls: 'bg-[#132A23] border-[#28C295]/50 text-[#28C295]' },
                      { id: 'easy', label: 'Easy', sub: '4d+', cls: 'bg-[#1B2A3D] border-[#4F9BF0]/50 text-[#7CC0FF]' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => handleRate(btn.id)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition hover:brightness-110 ${btn.cls}`}
                    >
                      <div className="font-latin">{btn.label}</div>
                      <div className="text-[10px] opacity-80 font-latin">{btn.sub}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#132A23]/60 border border-[#28C295]/30 p-4 text-center font-my-body text-xs text-[#D7F5EA]">
              ယနေ့အတွက် FSRS ဝေါဟာရအားလုံး ပြီးဆုံးသွားပါပြီ။ မနက်ဖြန်တွင် စနစ်က အလိုအလျောက် ပြန်လည်သတိပေးပါမည်။
            </div>
          )}
        </div>
      )}

      {/* Mistake Clinic Drawer (when mistakes exist) */}
      {mistakes.length > 0 && (
        <div className="rounded-2xl bg-[#1B1E27] border border-[#E5534B]/35 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              playClick();
              setMistakesOpen((o) => !o);
            }}
            className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/60 transition"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#FF8F8C]" strokeWidth={2.2} />
              <span className="font-my-heading text-xs sm:text-sm font-bold text-[#F5F2EC]">
                အမှားပြင်ဆင်ခန်း (Mistake Clinic · {mistakes.length})
              </span>
            </div>
            {mistakesOpen ? (
              <ChevronUp className="w-4 h-4 text-[#A1A6B4]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#A1A6B4]" />
            )}
          </button>
          {mistakesOpen && (
            <div className="px-4 pb-4 space-y-2.5">
              {mistakes.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#0D0F14] border border-[#2E3342] p-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="font-jp text-xs font-bold text-[#F5F2EC]">{m.q_ja}</div>
                    <div className="font-my-body text-[11px] text-[#A1A6B4]">{m.q_my}</div>
                    <div className="font-my-body text-[11px] text-[#28C295]">{m.explain_my}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDismissMistake(m.id)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#242836] text-[10px] font-bold text-[#A1A6B4] hover:text-[#28C295] cursor-pointer font-my-heading"
                  >
                    နားလည်ပြီ
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Unit Roadmap Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              {curriculum.level} လုပ်ငန်းခွင်သင်ခန်းစာ လမ်းပြမြေပုံ ({curriculum.units.length} Units)
            </h2>
            {showEnHints && (
              <p className="text-[11px] text-[#A1A6B4]">
                Complete all 4 skills (Reading, Writing, Listening, Speaking) in each unit to earn your Zero-Mute stamp.
              </p>
            )}
          </div>
          {!levelOwned && (
            <button
              type="button"
              onClick={() => onOpenUpgrade('all_access')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#242836] hover:bg-[#2E3342] border border-[#F0B44C]/35 text-[#F0B44C] text-xs font-bold cursor-pointer transition"
            >
              <Crown className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className="font-my-heading">VIP All-Access</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {curriculum.units.map((unit) => {
            const locked = !unit.is_free_preview && !levelOwned;
            const uProg = progress.units[unit.id];
            const industryMatch =
              industryFilter !== 'all' &&
              (unit.industry === industryFilter ||
                unit.speaking.industry === industryFilter ||
                unit.reading.industry === industryFilter ||
                unit.vocab.some((v) => v.industry === industryFilter));

            const skillsDone = [
              { key: 'reading' as const, label: '読', done: Boolean(uProg?.readingDone) },
              { key: 'writing' as const, label: '書', done: Boolean(uProg?.writingDone) },
              { key: 'listening' as const, label: '聴', done: Boolean(uProg?.listeningDone) },
              { key: 'speaking' as const, label: '話', done: Boolean(uProg?.speakingDone) },
            ];
            const allFourDone = skillsDone.every((s) => s.done);

            return (
              <div
                key={unit.id}
                className={`rounded-[22px] p-4 border transition flex flex-col justify-between space-y-3 ${
                  locked
                    ? 'bg-[#171A23] border-[#2E3342]/80'
                    : industryMatch
                      ? 'bg-[#1B1E27] border-[#28C295]/55'
                      : 'bg-[#1B1E27] border-[#2E3342]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-extrabold font-latin text-[#12141A]"
                        style={{ backgroundColor: curriculum.accent_hex }}
                      >
                        UNIT {unit.unit_number}
                      </span>
                      {unit.is_free_preview ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#28C295]/20 text-[#28C295] text-[10px] font-extrabold font-latin">
                          FREE PREVIEW
                        </span>
                      ) : locked ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#F0B44C]/18 text-[#F0B44C] text-[10px] font-bold inline-flex items-center gap-1 font-latin">
                          <Lock className="w-2.5 h-2.5" strokeWidth={2.4} />
                          {curriculum.level} PRO
                        </span>
                      ) : null}
                      {industryMatch && (
                        <span className="px-2 py-0.5 rounded-md bg-[#4F9BF0]/18 text-[#7CC0FF] text-[10px] font-bold font-latin">
                          TRACK MATCH
                        </span>
                      )}
                      {allFourDone && (
                        <span className="px-2 py-0.5 rounded-md bg-[#132A23] border border-[#28C295]/50 text-[#28C295] text-[10px] font-bold font-latin">
                          ZERO-MUTE CLEAR
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-latin text-[#A1A6B4] shrink-0">
                      {unit.est_minutes}m
                    </span>
                  </div>

                  <div>
                    <h3 className="font-my-heading text-sm font-bold text-[#F5F2EC] leading-snug">
                      {unit.title_my}
                    </h3>
                    <div className="font-jp text-[11px] text-[#A1A6B4] mt-0.5">
                      {unit.title_ja}
                    </div>
                  </div>

                  <p className="font-my-body text-[11px] text-[#A1A6B4] leading-relaxed">
                    {unit.visa_goal_my}
                  </p>
                </div>

                {/* Bottom Action Area */}
                <div className="pt-2 border-t border-[#2E3342]/70 flex items-center justify-between gap-2">
                  {/* 4-Skill Progress Chips */}
                  <div className="flex items-center gap-1">
                    {skillsDone.map((sk) => (
                      <button
                        key={sk.key}
                        type="button"
                        disabled={locked}
                        onClick={() => onSelectUnit(unit, sk.key)}
                        className={`w-7 h-7 rounded-lg text-[11px] font-jp font-bold flex items-center justify-center transition ${
                          locked
                            ? 'bg-[#0D0F14] text-[#6E6C67] cursor-not-allowed'
                            : sk.done
                              ? 'bg-[#28C295]/22 text-[#28C295] border border-[#28C295]/50 cursor-pointer'
                              : 'bg-[#0D0F14] text-[#A1A6B4] border border-[#2E3342] hover:border-[#F0B44C] cursor-pointer'
                        }`}
                        title={sk.key}
                      >
                        {sk.label}
                      </button>
                    ))}
                  </div>

                  {locked ? (
                    <button
                      type="button"
                      onClick={() => onOpenUpgrade(curriculum.track_code)}
                      className="px-3 py-2 rounded-xl bg-[#F0B44C] hover:brightness-105 text-[#1F1504] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <Lock className="w-3 h-3" strokeWidth={2.4} />
                      <span className="font-my-heading">
                        KBZPay ({LEVEL_MONTHLY_PRICE_LABEL[curriculum.level]})
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectUnit(unit, 'reading')}
                      className="px-3.5 py-2 rounded-xl bg-[#28C295] hover:brightness-105 text-[#081C15] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <span className="font-my-heading">လေ့လာမည်</span>
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Full Pass Value Strip when not owned */}
        {!levelOwned && (
          <div className="rounded-2xl bg-[#1B1E27] border border-[#F0B44C]/30 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-my-heading text-xs sm:text-sm font-bold text-[#F0B44C]">
                JLPT {curriculum.level} Full Level Pass — {LEVEL_FULL_PASS_LABEL[curriculum.level]}
              </div>
              <p className="font-my-body text-xs text-[#A1A6B4]">
                KBZPay ဖြင့် တစ်ကြိမ်တည်းဖွင့်ပြီး {curriculum.level} သင်ခန်းစာအားလုံး + AI စာစစ် + အင်တာဗျူးလေ့ကျင့်ခန်းများကို အကန့်အသတ်မရှိ သုံးစွဲပါ။
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenUpgrade(curriculum.track_code)}
              className="btn-tactile btn-gold shrink-0 px-4 min-h-[44px] text-xs"
            >
              <span className="font-my-heading">KBZPay ဖြင့် ဖွင့်လှစ်မည်</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SUB-VIEW P: 5-MINUTE ADAPTIVE PLACEMENT TEST (15 QUESTIONS N5 -> N1)
// =============================================================================

const PlacementTestView: React.FC<{
  showEnHints: boolean;
  onApplyLevel: (level: JlptLevel) => void;
}> = ({ showEnHints, onApplyLevel }) => {
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<PlacementEvaluationResult | null>(null);

  const total = PLACEMENT_TEST_QUESTIONS.length;
  const currentQ = PLACEMENT_TEST_QUESTIONS[qIdx];
  const answeredCount = Object.keys(answers).length;

  const pickOption = (optIdx: number) => {
    playClick();
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optIdx }));
  };

  const finishPlacement = () => {
    playClick();
    const evalRes = evaluatePlacementTest(answers);
    setResult(evalRes);
  };

  if (result) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#28C295]/45 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold font-latin text-[#28C295]">
                PLACEMENT COMPLETE · {result.totalCorrect}/{result.totalQuestions} ({result.accuracyPct}%)
              </div>
              <h2 className="font-my-display text-xl sm:text-2xl font-bold text-[#F5F2EC]">
                သင့်အတွက် အသင့်တော်ဆုံးအဆင့် - JLPT {result.recommendedLevel}
              </h2>
            </div>
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-latin text-2xl font-extrabold text-[#12141A] shrink-0"
              style={{ backgroundColor: JLPT_CURRICULA[result.recommendedLevel].accent_hex }}
            >
              {result.recommendedLevel}
            </div>
          </div>

          <p className="font-my-body text-sm text-[#F5F2EC] leading-relaxed">
            {result.summary_my}
          </p>
          <p className="font-my-body text-xs text-[#28C295]">{result.nextStep_my}</p>

          {/* Per-Level Ladder Breakdown */}
          <div className="grid grid-cols-5 gap-2 pt-1">
            {JLPT_LEVEL_ORDER.map((lvl) => {
              const s = result.levelScores[lvl];
              const pct = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
              return (
                <div
                  key={lvl}
                  className="rounded-xl bg-[#0D0F14] border border-[#2E3342] p-2.5 text-center space-y-1"
                >
                  <div className="font-latin text-xs font-extrabold text-[#F0B44C]">
                    {lvl}
                  </div>
                  <div className="font-latin text-sm font-bold text-[#F5F2EC]">
                    {s.correct}/{s.total}
                  </div>
                  <div className="text-[10px] font-latin text-[#A1A6B4]">{pct}%</div>
                </div>
              );
            })}
          </div>

          {/* 4-Skill Baseline */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['Vocab', result.skillBaseline.vocab],
                ['Grammar', result.skillBaseline.grammar],
                ['Reading', result.skillBaseline.reading],
                ['Listening', result.skillBaseline.listening],
              ] as const
            ).map(([label, val]) => (
              <div
                key={label}
                className="rounded-xl bg-[#0D0F14] px-3 py-2 flex items-center justify-between text-xs"
              >
                <span className="font-latin text-[#A1A6B4]">{label}</span>
                <span className="font-latin font-bold text-[#28C295]">{val}%</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onApplyLevel(result.recommendedLevel)}
              className="btn-tactile btn-jade flex-1 min-h-[48px] text-xs sm:text-sm"
            >
              <span className="font-my-heading">
                JLPT {result.recommendedLevel} သင်ခန်းစာ စတင်မည်
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setAnswers({});
                setQIdx(0);
                setResult(null);
              }}
              className="btn-tactile btn-neutral px-5 min-h-[48px] text-xs sm:text-sm"
            >
              <span className="font-my-heading">ပြန်ဖြေမည်</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              ၅ မိနစ် JLPT (N5–N1) အဆင့်စစ်ဆေးမှု
            </h2>
            {showEnHints && (
              <p className="text-xs text-[#A1A6B4]">
                15 calibrated Work-in-Japan items from N5 to N1
              </p>
            )}
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#0D0F14] border border-[#2E3342] text-xs font-bold font-latin text-[#F0B44C]">
            {qIdx + 1} / {total}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="h-2 rounded-full bg-[#0D0F14] overflow-hidden">
          <div
            className="h-full bg-[#28C295] transition-all duration-300"
            style={{ width: `${Math.round(((qIdx + 1) / total) * 100)}%` }}
          />
        </div>

        {/* Question Card */}
        <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-[#242836] text-[11px] font-bold font-latin text-[#F0B44C]">
                {currentQ.target_level} Band
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#242836] text-[11px] font-semibold font-latin text-[#A1A6B4] uppercase">
                {currentQ.skill}
              </span>
            </div>
            {currentQ.audio_ja && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  speakJapanese(currentQ.audio_ja || '', 0.92);
                }}
                className="px-3 py-1.5 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#28C295] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span className="font-my-heading">အသံနားထောင်</span>
              </button>
            )}
          </div>

          <p className="font-jp text-base sm:text-lg font-bold text-[#F5F2EC] leading-relaxed">
            {currentQ.q_ja}
          </p>
          <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4]">
            {currentQ.q_my}
          </p>
        </div>

        {/* Choice Tiles */}
        <div className="space-y-2.5">
          {currentQ.options.map((opt, idx) => {
            const selected = answers[currentQ.id] === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => pickOption(idx)}
                data-state={selected ? 'selected' : undefined}
                className="choice-tile w-full px-4 py-3 text-left flex items-center gap-3"
              >
                <span className="w-7 h-7 rounded-lg bg-[#0D0F14] border border-[#2E3342] text-xs font-bold font-latin flex items-center justify-center shrink-0 text-[#F0B44C]">
                  {idx + 1}
                </span>
                <span className="font-jp text-sm text-[#F5F2EC]">{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            disabled={qIdx === 0}
            onClick={() => {
              playClick();
              setQIdx((i) => Math.max(0, i - 1));
            }}
            className="btn-tactile btn-neutral px-4 min-h-[44px] text-xs inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="font-my-heading">ရှေ့</span>
          </button>

          {qIdx < total - 1 ? (
            <button
              type="button"
              onClick={() => {
                playClick();
                setQIdx((i) => Math.min(total - 1, i + 1));
              }}
              className="btn-tactile btn-jade px-5 min-h-[44px] text-xs inline-flex items-center gap-1"
            >
              <span className="font-my-heading">နောက်မေးခွန်း</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={answeredCount === 0}
              onClick={finishPlacement}
              className="btn-tactile btn-gold px-6 min-h-[44px] text-xs inline-flex items-center gap-1.5"
            >
              <Award className="w-4 h-4" />
              <span className="font-my-heading">
                အဆင့်ရလဒ် တွက်ချက်မည် ({answeredCount}/{total})
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// SKILL TAB 1: READING & CONTRASTIVE GRAMMAR
// =============================================================================

const ReadingGrammarTab: React.FC<{
  curriculum: JlptLevelCurriculum;
  unit: JlptUnit;
  unitProgress?: JlptUnitProgress;
  industryFilter: WorkIndustryFilter;
  showEnHints: boolean;
  onAddTokenToFsrs: (token: GlossaryToken) => void;
  onReadingComplete: (scorePct: number, wpm: number) => void;
  onBossComplete: (scorePct: number, missed: JlptMistakeItem[]) => void;
}> = ({
  curriculum,
  unit,
  unitProgress,
  industryFilter,
  showEnHints,
  onAddTokenToFsrs,
  onReadingComplete,
  onBossComplete,
}) => {
  const defaultFuriganaOn = unit.level === 'N5' || unit.level === 'N4';
  const [showFurigana, setShowFurigana] = useState(defaultFuriganaOn);
  const [showTranslation, setShowTranslation] = useState(false);
  const [selectedToken, setSelectedToken] = useState<{
    surface: string;
    reading?: string;
    pitch?: string;
    my?: string;
    en?: string;
  } | null>(null);

  // Reading Speed Timer (chars/min)
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [measuredWpm, setMeasuredWpm] = useState<number | null>(
    unitProgress?.readingWpm || null,
  );
  const timerStartRef = useRef<number>(0);

  // Reading Comprehension Quiz
  const [readAnswers, setReadAnswers] = useState<Record<string, number>>({});
  const [readSubmitted, setReadSubmitted] = useState(false);

  // Boss Retrieval Mini-Quiz
  const [bossOpen, setBossOpen] = useState(false);
  const [bossAnswers, setBossAnswers] = useState<Record<string, number>>({});
  const [bossSubmitted, setBossSubmitted] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(1, Math.floor((Date.now() - timerStartRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const toggleSpeedTimer = () => {
    playClick();
    if (!timerRunning) {
      timerStartRef.current = Date.now();
      setElapsedSec(0);
      setTimerRunning(true);
    } else {
      const secs = Math.max(3, (Date.now() - timerStartRef.current) / 1000);
      const charCount = unit.reading.text_ja.replace(/\s+/g, '').length;
      const wpm = Math.round((charCount / secs) * 60);
      setMeasuredWpm(wpm);
      setTimerRunning(false);
    }
  };

  const vocabBySurface = useMemo(() => {
    const map = new Map<string, GlossaryToken>();
    for (const v of unit.vocab) {
      map.set(v.surface, v);
    }
    return map;
  }, [unit.vocab]);

  const handleTapToken = (tok: FuriganaToken) => {
    const vocabMatch = vocabBySurface.get(tok.surface);
    if (!tok.my && !tok.reading && !vocabMatch) return;
    playClick();
    setSelectedToken({
      surface: tok.surface,
      reading: tok.reading || vocabMatch?.reading,
      pitch: tok.pitch || vocabMatch?.pitch,
      my: tok.my || vocabMatch?.my,
      en: vocabMatch?.en,
    });
  };

  const submitReadingQuiz = () => {
    const qs = unit.reading.questions;
    let correct = 0;
    for (const q of qs) {
      if (readAnswers[q.id] === q.answer_idx) correct += 1;
    }
    const pct = qs.length > 0 ? Math.round((correct / qs.length) * 100) : 100;
    setReadSubmitted(true);
    let finalWpm = measuredWpm || 0;
    if (timerRunning) {
      const secs = Math.max(3, (Date.now() - timerStartRef.current) / 1000);
      const charCount = unit.reading.text_ja.replace(/\s+/g, '').length;
      finalWpm = Math.round((charCount / secs) * 60);
      setMeasuredWpm(finalWpm);
      setTimerRunning(false);
    }
    if (pct >= 70) playCorrect(2);
    else playWrong();
    onReadingComplete(pct, finalWpm);
  };

  const submitBossQuiz = () => {
    const qs = unit.boss_quiz;
    let correct = 0;
    const missed: JlptMistakeItem[] = [];
    for (const q of qs) {
      if (bossAnswers[q.id] === q.answer_idx) {
        correct += 1;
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
    const pct = qs.length > 0 ? Math.round((correct / qs.length) * 100) : 100;
    setBossSubmitted(true);
    if (pct >= 70) playCorrect(3);
    else playWrong();
    onBossComplete(pct, missed);
  };

  const prioritizedVocab = useMemo(() => {
    if (industryFilter === 'all') return unit.vocab;
    return [...unit.vocab].sort((a, b) => {
      const aMatch = a.industry === industryFilter ? 0 : 1;
      const bMatch = b.industry === industryFilter ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [unit.vocab, industryFilter]);

  return (
    <div className="space-y-5">
      {/* Section A: Pitch-Marked Work Vocabulary Strip */}
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-my-heading text-sm font-bold text-[#F5F2EC]">
            အဓိက လုပ်ငန်းခွင် ဝေါဟာရနှင့် Pitch Accent (＼)
          </h3>
          <span className="text-[11px] font-latin text-[#A1A6B4]">
            {prioritizedVocab.length} terms
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {prioritizedVocab.map((v) => {
            const match =
              industryFilter !== 'all' && v.industry === industryFilter;
            return (
              <div
                key={v.surface}
                className={`rounded-2xl bg-[#0D0F14] p-3 border space-y-1 ${
                  match ? 'border-[#28C295]/55' : 'border-[#2E3342]'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="font-jp text-sm font-bold text-[#F5F2EC]">
                    {v.surface}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      speakJapanese(v.surface, 0.88);
                    }}
                    aria-label={`Play ${v.surface}`}
                    className="w-7 h-7 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </button>
                </div>
                <div className="font-jp text-[11px] text-[#F0B44C]">
                  {v.pitch || v.reading}
                </div>
                <div className="font-my-body text-[11px] text-[#A1A6B4]">
                  {v.my}
                </div>
                {showEnHints && (
                  <div className="text-[10px] text-[#6E6C67]">{v.en}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section B: Burmese-Japanese Contrastive Grammar Cards */}
      <div className="space-y-3.5">
        <h3 className="font-my-heading text-sm sm:text-base font-bold text-[#F5F2EC] px-0.5">
          မြန်မာ–ဂျပန် နှိုင်းယှဉ်သဒ္ဒါနှင့် အမှားရှောင်ရှားနည်း (Contrastive Grammar)
        </h3>

        {unit.grammar.map((g) => (
          <div
            key={g.id}
            className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-3.5"
          >
            <div className="space-y-1">
              <div className="font-jp text-lg font-extrabold text-[#F5F2EC]">
                {g.pattern}
              </div>
              <div className="font-jp text-xs text-[#F0B44C]">{g.reading}</div>
              <div className="font-my-heading text-sm font-bold text-[#28C295]">
                {g.meaning_my}
              </div>
              {showEnHints && (
                <div className="text-xs text-[#A1A6B4]">{g.meaning_en}</div>
              )}
            </div>

            {/* Burmese-Japanese Structural Bridge */}
            <div className="rounded-2xl bg-[#132A23]/70 border border-[#28C295]/35 p-3.5 space-y-1">
              <div className="text-[11px] font-bold text-[#28C295] font-my-heading">
                မြန်မာ–ဂျပန် တည်ဆောက်ပုံတံတား (Burmese Bridge)
              </div>
              <p className="font-my-body text-xs text-[#E5FAF2] leading-relaxed">
                {g.burmese_bridge_my}
              </p>
            </div>

            {/* Red Burmese L1 Trap Warning */}
            <div className="rounded-2xl bg-[#2D151B] border border-[#E5534B]/45 p-3.5 flex items-start gap-2.5">
              <AlertTriangle
                className="w-4 h-4 text-[#FF8F8C] shrink-0 mt-0.5"
                strokeWidth={2.3}
              />
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-[#FF8F8C] font-my-heading">
                  မြန်မာကျောင်းသားများ အဖြစ်များသော အမှားသတိပေးချက် (Burmese L1 Trap)
                </div>
                <p className="font-my-body text-xs text-[#FFDCD9] leading-relaxed">
                  {g.l1_trap_warning_my}
                </p>
              </div>
            </div>

            {/* Authentic Work Examples with Audio */}
            <div className="space-y-2">
              {g.examples.map((ex, i) => {
                const isIndMatch =
                  industryFilter !== 'all' && ex.industry === industryFilter;
                return (
                  <div
                    key={i}
                    className={`rounded-2xl bg-[#0D0F14] p-3.5 border flex items-start justify-between gap-3 ${
                      isIndMatch ? 'border-[#28C295]/50' : 'border-[#2E3342]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-[10px] font-latin font-bold text-[#F0B44C]">
                        {ex.work_context}
                      </div>
                      <div className="font-jp text-sm font-bold text-[#F5F2EC]">
                        {ex.ja}
                      </div>
                      <div className="font-jp text-[11px] text-[#A1A6B4]">
                        {ex.reading}
                      </div>
                      <div className="font-my-body text-xs text-[#D7F5EA]">
                        {ex.my}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        speakJapanese(ex.ja, 0.9);
                      }}
                      className="w-9 h-9 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#28C295] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Play example audio"
                    >
                      <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Section C: Interactive Reading Passage (Furigana + Tap-Word Dictionary + WPM Timer) */}
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-[#242836] text-[10px] font-bold font-latin text-[#F0B44C]">
                {unit.reading.doc_type}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#0D0F14] text-[10px] font-bold font-latin text-[#A1A6B4]">
                Target {unit.reading.target_wpm} chars/min
              </span>
            </div>
            <h3 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              {unit.reading.title_my}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Furigana Toggle */}
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowFurigana((f) => !f);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition ${
                showFurigana
                  ? 'bg-[#28C295]/18 text-[#28C295] border-[#28C295]/45'
                  : 'bg-[#0D0F14] text-[#A1A6B4] border-[#2E3342]'
              }`}
            >
              {showFurigana ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span className="font-jp">ふりがな</span>
            </button>

            {/* Reading Speed Timer Button */}
            <button
              type="button"
              onClick={toggleSpeedTimer}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition ${
                timerRunning
                  ? 'bg-[#E5534B] text-[#FFF8F7] border-transparent'
                  : 'bg-[#242836] text-[#F0B44C] border-[#F0B44C]/40'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="font-latin">
                {timerRunning
                  ? `Stop (${elapsedSec}s)`
                  : measuredWpm
                    ? `${measuredWpm} cpm`
                    : 'Speed Timer'}
              </span>
            </button>

            {/* Listen Full Passage */}
            <button
              type="button"
              onClick={() => {
                playClick();
                speakJapanese(unit.reading.text_ja, 0.9);
              }}
              className="w-8 h-8 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center cursor-pointer"
              aria-label="Read passage aloud"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Speed Result Banner */}
        {measuredWpm !== null && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs flex items-center justify-between border ${
              measuredWpm >= unit.reading.target_wpm
                ? 'bg-[#132A23] border-[#28C295]/40 text-[#28C295]'
                : 'bg-[#0D0F14] border-[#F0B44C]/35 text-[#F0B44C]'
            }`}
          >
            <span className="font-my-body">
              သင့်စာဖတ်မြန်နှုန်း -{' '}
              <strong className="font-latin">{measuredWpm} chars/min</strong> (
              {curriculum.level} ရည်မှန်းချက် {unit.reading.target_wpm} chars/min)
            </span>
            <span className="font-latin font-bold">
              {measuredWpm >= unit.reading.target_wpm ? 'TARGET MET' : 'KEEP PACING'}
            </span>
          </div>
        )}

        {/* Hint for Tap-Any-Word */}
        <div className="text-[11px] text-[#A1A6B4] font-my-body">
          အောက်ပါစာပိုဒ်ရှိ မျဉ်းပြတ်ခံထားသော ဂျပန်စကားလုံးများကို နှိပ်၍ မြန်မာအဓိပ္ပာယ်နှင့် Pitch Accent (＼) ချက်ချင်းကြည့်နိုင်ပါသည်။
        </div>

        {/* Interactive Passage Box */}
        <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 sm:p-5 font-jp text-base sm:text-lg leading-[2.35] text-[#F5F2EC] whitespace-pre-wrap">
          {unit.reading.text_furigana_html_safe.map((tok, i) => {
            const hasLookup = Boolean(
              tok.my || tok.reading || vocabBySurface.has(tok.surface),
            );
            const isSelected = selectedToken?.surface === tok.surface;
            if (!hasLookup) {
              return <span key={i}>{tok.surface}</span>;
            }
            return (
              <button
                key={i}
                type="button"
                onClick={() => handleTapToken(tok)}
                className={`inline align-baseline rounded px-0.5 transition cursor-pointer border-b border-dashed ${
                  isSelected
                    ? 'bg-[#F0B44C]/25 border-[#F0B44C] text-[#FFE5B4]'
                    : 'border-[#F0B44C]/45 hover:bg-[#242836]'
                }`}
              >
                {showFurigana && tok.reading ? (
                  <ruby>
                    {tok.surface}
                    <rt className="text-[10px] text-[#F0B44C] font-normal">
                      {tok.reading}
                    </rt>
                  </ruby>
                ) : (
                  tok.surface
                )}
              </button>
            );
          })}
        </div>

        {/* Instant Burmese Word Dictionary Popover Card */}
        {selectedToken && (
          <div className="rounded-2xl bg-[#242836] border border-[#F0B44C]/55 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-jp text-lg font-extrabold text-[#F5F2EC]">
                  {selectedToken.surface}
                </span>
                {(selectedToken.pitch || selectedToken.reading) && (
                  <span className="px-2 py-0.5 rounded-md bg-[#0D0F14] font-jp text-xs text-[#F0B44C]">
                    {selectedToken.pitch || selectedToken.reading}
                  </span>
                )}
              </div>
              {selectedToken.my && (
                <div className="font-my-heading text-sm font-bold text-[#28C295]">
                  {selectedToken.my}
                </div>
              )}
              {selectedToken.en && showEnHints && (
                <div className="text-xs text-[#A1A6B4]">{selectedToken.en}</div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  speakJapanese(selectedToken.surface, 0.85);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#0D0F14] text-[#F0B44C] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span className="font-my-heading">နားထောင်</span>
              </button>
              {selectedToken.my && (
                <button
                  type="button"
                  onClick={() => {
                    onAddTokenToFsrs({
                      surface: selectedToken.surface,
                      reading: selectedToken.reading || selectedToken.surface,
                      pitch: selectedToken.pitch,
                      my: selectedToken.my || '',
                      en: selectedToken.en || selectedToken.surface,
                      level: unit.level,
                    });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#28C295]/20 text-[#28C295] border border-[#28C295]/40 text-xs font-bold cursor-pointer font-my-heading"
                >
                  + FSRS မှတ်မည်
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedToken(null)}
                className="w-7 h-7 rounded-lg bg-[#0D0F14] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                aria-label="Close dictionary popover"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Full Burmese Translation */}
        <div>
          <button
            type="button"
            onClick={() => {
              playClick();
              setShowTranslation((t) => !t);
            }}
            className="text-xs font-bold text-[#F0B44C] hover:underline inline-flex items-center gap-1 cursor-pointer font-my-heading"
          >
            {showTranslation ? 'မြန်မာဘာသာပြန် ဖျောက်မည်' : 'မြန်မာဘာသာပြန်အပြည့်အစုံ ကြည့်မည်'}
            {showTranslation ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showTranslation && (
            <div className="mt-2 rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-3.5 font-my-body text-xs sm:text-sm text-[#D7F5EA] leading-relaxed">
              {unit.reading.translation_my}
            </div>
          )}
        </div>

        {/* Reading Comprehension Questions */}
        <div className="space-y-4 pt-2 border-t border-[#2E3342]">
          <div className="font-my-heading text-sm font-bold text-[#F5F2EC]">
            စာဖတ်နားလည်မှု စစ်ဆေးရန်မေးခွန်းများ ({unit.reading.questions.length})
          </div>
          {unit.reading.questions.map((q, qi) => {
            const picked = readAnswers[q.id];
            return (
              <div key={q.id} className="space-y-2">
                <div className="font-jp text-sm font-bold text-[#F5F2EC]">
                  Q{qi + 1}. {q.q_ja}
                </div>
                <div className="font-my-body text-xs text-[#A1A6B4]">{q.q_my}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => {
                    let state: 'selected' | 'correct' | 'wrong' | undefined;
                    if (readSubmitted) {
                      if (oi === q.answer_idx) state = 'correct';
                      else if (picked === oi) state = 'wrong';
                    } else if (picked === oi) {
                      state = 'selected';
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={readSubmitted}
                        data-state={state}
                        onClick={() => {
                          playClick();
                          setReadAnswers((prev) => ({ ...prev, [q.id]: oi }));
                        }}
                        className="choice-tile px-3.5 py-2.5 text-left text-xs sm:text-sm font-jp"
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {readSubmitted && (
                  <div className="rounded-xl bg-[#132A23]/75 border border-[#28C295]/35 px-3.5 py-2.5 font-my-body text-xs text-[#D7F5EA]">
                    {q.explain_my}
                  </div>
                )}
              </div>
            );
          })}

          {!readSubmitted ? (
            <button
              type="button"
              disabled={Object.keys(readAnswers).length < unit.reading.questions.length}
              onClick={submitReadingQuiz}
              className="btn-tactile btn-jade w-full min-h-[48px] text-xs sm:text-sm"
            >
              <span className="font-my-heading">စာဖတ်မေးခွန်း အဖြေစစ်ဆေးမည်</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playClick();
                setReadAnswers({});
                setReadSubmitted(false);
              }}
              className="btn-tactile btn-neutral px-5 min-h-[44px] text-xs"
            >
              <span className="font-my-heading">ထပ်မံလေ့ကျင့်မည်</span>
            </button>
          )}
        </div>
      </div>

      {/* Section D: Unit Retrieval Boss Mini-Quiz */}
      {unit.boss_quiz.length > 0 && (
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#F0B44C]/35 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              playClick();
              setBossOpen((o) => !o);
            }}
            className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/60 transition"
          >
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.3} />
              <span className="font-my-heading text-sm font-bold text-[#F5F2EC]">
                Unit {unit.unit_number} Retrieval Boss စစ်ဆေးမှု ({unit.boss_quiz.length} Qs)
              </span>
              {unitProgress?.bossPassed && (
                <span className="px-2 py-0.5 rounded-full bg-[#28C295]/20 text-[#28C295] text-[10px] font-bold font-latin">
                  PASSED {unitProgress.bossScore}%
                </span>
              )}
            </div>
            {bossOpen ? <ChevronUp className="w-4 h-4 text-[#A1A6B4]" /> : <ChevronDown className="w-4 h-4 text-[#A1A6B4]" />}
          </button>

          {bossOpen && (
            <div className="px-5 pb-5 space-y-4">
              {unit.boss_quiz.map((q, idx) => {
                const picked = bossAnswers[q.id];
                return (
                  <div key={q.id} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#0D0F14] text-[10px] font-latin text-[#F0B44C] uppercase">
                        {q.skill}
                      </span>
                      <span className="text-[10px] font-latin text-[#A1A6B4]">
                        {q.trap_tag}
                      </span>
                    </div>
                    <div className="font-jp text-sm font-bold text-[#F5F2EC]">
                      {idx + 1}. {q.q_ja}
                    </div>
                    <div className="font-my-body text-xs text-[#A1A6B4]">{q.q_my}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oi) => {
                        let state: 'selected' | 'correct' | 'wrong' | undefined;
                        if (bossSubmitted) {
                          if (oi === q.answer_idx) state = 'correct';
                          else if (picked === oi) state = 'wrong';
                        } else if (picked === oi) {
                          state = 'selected';
                        }
                        return (
                          <button
                            key={oi}
                            type="button"
                            disabled={bossSubmitted}
                            data-state={state}
                            onClick={() => {
                              playClick();
                              setBossAnswers((prev) => ({ ...prev, [q.id]: oi }));
                            }}
                            className="choice-tile px-3.5 py-2.5 text-left text-xs font-jp"
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {bossSubmitted && (
                      <div className="rounded-xl bg-[#0D0F14] border border-[#2E3342] p-3 font-my-body text-xs text-[#D7F5EA]">
                        {q.explain_my}
                      </div>
                    )}
                  </div>
                );
              })}

              {!bossSubmitted ? (
                <button
                  type="button"
                  disabled={Object.keys(bossAnswers).length < unit.boss_quiz.length}
                  onClick={submitBossQuiz}
                  className="btn-tactile btn-gold w-full min-h-[46px] text-xs sm:text-sm"
                >
                  <span className="font-my-heading">Boss စစ်ဆေးမှု အဖြေစစ်မည်</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setBossAnswers({});
                    setBossSubmitted(false);
                  }}
                  className="btn-tactile btn-neutral px-5 min-h-[44px] text-xs"
                >
                  <span className="font-my-heading">ထပ်ဖြေမည်</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// =============================================================================
// SKILL TAB 2: WRITING & KANJI STUDIO
// =============================================================================

const WritingStudioTab: React.FC<{
  level: JlptLevel;
  unit: JlptUnit;
  unitProgress?: JlptUnitProgress;
  studentPhone?: string;
  showEnHints: boolean;
  onKanjiPassed: (char: string) => void;
  onWritingGraded: (score: number, passed: boolean) => void;
}> = ({
  level,
  unit,
  unitProgress,
  studentPhone,
  showEnHints,
  onKanjiPassed,
  onWritingGraded,
}) => {
  const [subMode, setSubMode] = useState<'kanji' | 'composition'>('kanji');
  const [kanjiIdx, setKanjiIdx] = useState(0);

  const [composition, setComposition] = useState('');
  const [grading, setGrading] = useState(false);
  const [gradeResult, setGradeResult] = useState<JlptWritingGradeResult | null>(
    null,
  );
  const [rateLimitMsg, setRateLimitMsg] = useState<string | null>(null);
  const [showModel, setShowModel] = useState(false);

  const kanjiChars = unit.kanji_chars.length > 0 ? unit.kanji_chars : ['日'];
  const activeChar = kanjiChars[kanjiIdx] || kanjiChars[0];
  const activeSpec =
    getKanjiStrokeSpec(activeChar) || JLPT_KANJI_STROKE_LIST[0];
  const passedChars = unitProgress?.kanjiPassed || [];

  const insertPattern = (pat: string) => {
    playClick();
    const cleaned = pat.replace(/[〜～]/g, '').trim();
    setComposition((prev) => (prev ? `${prev} ${cleaned}` : cleaned));
  };

  const handleGradeComposition = async () => {
    const trimmed = composition.trim();
    if (!trimmed) return;
    playClick();
    setGrading(true);
    setRateLimitMsg(null);

    try {
      const res = await gradeJlptWriting({
        level,
        task_type: unit.writing.task_type,
        prompt_my: unit.writing.scenario_my,
        prompt_ja: unit.writing.prompt_ja,
        model_answer_ja: unit.writing.model_answer_ja,
        required_patterns: unit.writing.required_patterns,
        user_text_ja: trimmed,
        phone: studentPhone,
      });

      if (res.rate_limited) {
        setRateLimitMsg(
          'ယနေ့အတွက် AI စာစစ်အကြိမ်ရေ ပြည့်သွားပါပြီ — အောက်ပါ စံပြအဖြေနှင့် အော့ဖ်လိုင်းစစ်ဆေးချက်ဖြင့် ဆက်လက်လေ့ကျင့်နိုင်ပါသည်။',
        );
        const fallback = localGradeWritingFallback(
          trimmed,
          unit.writing.required_patterns,
          unit.writing.model_answer_ja,
        );
        setGradeResult(fallback);
        onWritingGraded(fallback.score, fallback.passed);
      } else if (res.ok && res.result) {
        setGradeResult(res.result);
        if (res.result.passed) playCorrect(2);
        else playWrong();
        onWritingGraded(res.result.score, res.result.passed);
      } else {
        const fallback = localGradeWritingFallback(
          trimmed,
          unit.writing.required_patterns,
          unit.writing.model_answer_ja,
        );
        setGradeResult(fallback);
        if (fallback.passed) playCorrect(2);
        else playWrong();
        onWritingGraded(fallback.score, fallback.passed);
      }
    } catch {
      const fallback = localGradeWritingFallback(
        trimmed,
        unit.writing.required_patterns,
        unit.writing.model_answer_ja,
      );
      setGradeResult(fallback);
      if (fallback.passed) playCorrect(2);
      else playWrong();
      onWritingGraded(fallback.score, fallback.passed);
    } finally {
      setGrading(false);
    }
  };

  const wType = WRITING_TYPE_LABELS[unit.writing.task_type] || {
    ja: '実務作文',
    my: 'လုပ်ငန်းခွင် စာရေးသားခြင်း',
  };

  return (
    <div className="space-y-4">
      {/* Sub-mode Toggle: Touch Kanji Stroke Lab vs Work Composition Coach */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#0D0F14] border border-[#2E3342]">
        <button
          type="button"
          onClick={() => {
            playClick();
            setSubMode('kanji');
          }}
          className={`min-h-[42px] rounded-xl text-xs font-bold cursor-pointer transition flex items-center justify-center gap-1.5 ${
            subMode === 'kanji'
              ? 'bg-[#242836] text-[#F0B44C] border border-[#F0B44C]/45'
              : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          <span className="font-my-heading">
            ခန်ဂျိ မျဉ်းစဉ်လေ့ကျင့်ခန်း ({passedChars.length}/{kanjiChars.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            playClick();
            setSubMode('composition');
          }}
          className={`min-h-[42px] rounded-xl text-xs font-bold cursor-pointer transition flex items-center justify-center gap-1.5 ${
            subMode === 'composition'
              ? 'bg-[#242836] text-[#28C295] border border-[#28C295]/45'
              : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="font-my-heading">လုပ်ငန်းခွင် စာရေးသားမှု (AI Coach)</span>
        </button>
      </div>

      {subMode === 'kanji' ? (
        <div className="space-y-3.5">
          {/* Character Picker Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {kanjiChars.map((ch, idx) => {
              const isSel = idx === kanjiIdx;
              const isDone = passedChars.includes(ch);
              return (
                <button
                  key={`${ch}-${idx}`}
                  type="button"
                  onClick={() => {
                    playClick();
                    setKanjiIdx(idx);
                  }}
                  className={`relative shrink-0 w-12 h-12 rounded-2xl font-jp text-xl font-extrabold flex items-center justify-center cursor-pointer transition border ${
                    isSel
                      ? 'bg-[#F0B44C] text-[#1F1504] border-transparent'
                      : isDone
                        ? 'bg-[#132A23] text-[#28C295] border-[#28C295]/50'
                        : 'bg-[#1B1E27] text-[#F5F2EC] border-[#2E3342] hover:border-[#F0B44C]/50'
                  }`}
                >
                  {ch}
                  {isDone && !isSel && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#28C295] text-[#081C15] flex items-center justify-center">
                      <CheckCircle2 className="w-3 h-3" strokeWidth={2.6} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <JlptStrokeCanvas
            spec={activeSpec}
            showEnHints={showEnHints}
            alreadyPassed={passedChars.includes(activeSpec.char)}
            onGraded={(_score, passed) => {
              if (passed) onKanjiPassed(activeSpec.char);
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={kanjiIdx === 0}
              onClick={() => {
                playClick();
                setKanjiIdx((i) => Math.max(0, i - 1));
              }}
              className="btn-tactile btn-neutral px-4 min-h-[42px] text-xs inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="font-my-heading">ရှေ့ခန်ဂျိ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                if (kanjiIdx < kanjiChars.length - 1) {
                  setKanjiIdx((i) => i + 1);
                } else {
                  setSubMode('composition');
                }
              }}
              className="btn-tactile btn-jade px-4 min-h-[42px] text-xs inline-flex items-center gap-1"
            >
              <span className="font-my-heading">
                {kanjiIdx < kanjiChars.length - 1
                  ? 'နောက်ခန်ဂျိ'
                  : 'စာရေးသားမှု (AI Coach) သို့'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md bg-[#242836] text-[11px] font-jp font-bold text-[#F0B44C]">
                {wType.ja}
              </span>
              <span className="text-xs font-my-body text-[#A1A6B4]">{wType.my}</span>
            </div>
            <h3 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              {unit.writing.title_my}
            </h3>
            <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4]">
              {unit.writing.scenario_my}
            </p>
          </div>

          {/* Prompt Box */}
          <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 space-y-2">
            <div className="text-[11px] font-bold text-[#28C295] font-my-heading">
              ရေးသားရမည့် တာဝန် (Workplace Writing Prompt)
            </div>
            <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC]">
              {unit.writing.prompt_ja}
            </p>
            <ul className="space-y-1 pt-1">
              {unit.writing.rubric_tips_my.map((tip, i) => (
                <li key={i} className="font-my-body text-xs text-[#A1A6B4]">
                  - {tip}
                </li>
              ))}
            </ul>
          </div>

          {/* Required Pattern Chips */}
          {unit.writing.required_patterns.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-my-body text-[#A1A6B4]">
                ထည့်သွင်းအသုံးပြုရန် သဒ္ဒါပုံစံများ (နှိပ်၍ စာသားထဲ ထည့်နိုင်သည်)
              </div>
              <div className="flex flex-wrap gap-2">
                {unit.writing.required_patterns.map((pat) => (
                  <button
                    key={pat}
                    type="button"
                    onClick={() => insertPattern(pat)}
                    className="px-3 py-1.5 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-jp font-semibold text-[#F0B44C] cursor-pointer transition"
                  >
                    + {pat}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Japanese Composition Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#A1A6B4]">
              <span className="font-my-body">သင့်ဂျပန်စာ ရေးသားချက်</span>
              <span className="font-latin">{composition.trim().length} chars</span>
            </div>
            <textarea
              rows={5}
              value={composition}
              onChange={(e) => setComposition(e.target.value)}
              placeholder="ဂျပန်ဘာသာဖြင့် လုပ်ငန်းခွင်မက်ဆေ့ချ် / အစီရင်ခံစာကို ဤနေရာတွင် ရေးသားပါ..."
              className="w-full p-4 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] focus:border-[#28C295] focus:outline-none text-[#F5F2EC] placeholder:text-[#6E6C67] font-jp text-sm leading-relaxed"
            />
          </div>

          {rateLimitMsg && (
            <div className="rounded-xl bg-[#2D151B] border border-[#E5534B]/40 p-3 font-my-body text-xs text-[#FFD4D2]">
              {rateLimitMsg}
            </div>
          )}

          <button
            type="button"
            disabled={grading || !composition.trim()}
            onClick={() => void handleGradeComposition()}
            className="btn-tactile btn-jade w-full min-h-[50px] text-xs sm:text-sm flex items-center justify-center gap-2"
          >
            {grading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span className="font-my-heading">
              {grading ? 'AI Sensei စစ်ဆေးနေပါသည်...' : 'AI Sensei ဖြင့် အမှတ်စစ်ဆေးမည်'}
            </span>
          </button>

          {/* AI Composition Breakdown Card */}
          {gradeResult && (
            <div
              className={`rounded-2xl p-4 sm:p-5 space-y-3.5 border ${
                gradeResult.passed
                  ? 'bg-[#132A23] border-[#28C295]/50'
                  : 'bg-[#2D151B] border-[#E5534B]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {gradeResult.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-[#28C295]" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-[#F0B44C]" />
                  )}
                  <span className="font-my-heading text-sm sm:text-base font-bold text-[#F5F2EC]">
                    {gradeResult.passed
                      ? 'လုပ်ငန်းခွင်စာရေးသားမှု အောင်မြင်ပါသည်'
                      : 'ပြင်ဆင်ပြီး ထပ်မံတင်သွင်းကြည့်ပါ'}
                  </span>
                </div>
                <span className="font-latin text-2xl font-extrabold text-[#F0B44C]">
                  {gradeResult.score}/100
                </span>
              </div>

              {/* 3 Axis Score Bars */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Grammar', val: gradeResult.grammar_score },
                  { label: 'Naturalness', val: gradeResult.naturalness_score },
                  { label: 'Politeness', val: gradeResult.politeness_score },
                ].map((ax) => (
                  <div
                    key={ax.label}
                    className="rounded-xl bg-[#0D0F14]/80 p-2.5 text-center space-y-1"
                  >
                    <div className="text-[10px] font-latin text-[#A1A6B4]">{ax.label}</div>
                    <div className="text-base font-extrabold font-latin text-[#F5F2EC]">
                      {ax.val}
                    </div>
                  </div>
                ))}
              </div>

              <p className="font-my-body text-xs sm:text-sm text-[#F5F2EC]">
                {gradeResult.feedback_my}
              </p>
              {showEnHints && gradeResult.feedback_en && (
                <p className="text-xs text-[#A1A6B4]">{gradeResult.feedback_en}</p>
              )}

              {gradeResult.key_fix_my && (
                <div className="rounded-xl bg-[#0D0F14]/75 p-3 text-xs font-my-body text-[#F0B44C]">
                  အဓိကပြင်ဆင်ရန် - {gradeResult.key_fix_my}
                </div>
              )}

              {gradeResult.corrected_ja && (
                <div className="rounded-xl bg-[#0D0F14] border border-[#28C295]/35 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#28C295] font-my-heading">
                      ဂျပန်လူမျိုး စံပြပြင်ဆင်ချက် (Native Rewrite)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        speakJapanese(gradeResult.corrected_ja, 0.9);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[#242836] text-[#28C295] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Play</span>
                    </button>
                  </div>
                  <p className="font-jp text-sm text-[#F5F2EC] leading-relaxed">
                    {gradeResult.corrected_ja}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Model Answer */}
          <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] overflow-hidden">
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowModel((m) => !m);
              }}
              className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/50"
            >
              <span className="font-my-heading text-xs font-bold text-[#F5F2EC]">
                စံပြအဖြေနှင့် ဖတ်သံကြည့်ရန် (Model Answer)
              </span>
              {showModel ? <ChevronUp className="w-4 h-4 text-[#A1A6B4]" /> : <ChevronDown className="w-4 h-4 text-[#A1A6B4]" />}
            </button>
            {showModel && (
              <div className="px-4 pb-4 space-y-2 border-t border-[#2E3342]/60 pt-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-jp text-sm font-bold text-[#F5F2EC] leading-relaxed">
                    {unit.writing.model_answer_ja}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      speakJapanese(unit.writing.model_answer_ja, 0.9);
                    }}
                    className="w-8 h-8 rounded-full bg-[#242836] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="font-jp text-xs text-[#F0B44C]">{unit.writing.model_reading}</p>
                <p className="font-my-body text-xs text-[#A1A6B4]">{unit.writing.model_my}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// SKILL TAB 3: DUAL-TRACK LISTENING STUDIO (3-STEP PHD PROTOCOL)
// =============================================================================

const ListeningStudioTab: React.FC<{
  unit: JlptUnit;
  unitProgress?: JlptUnitProgress;
  showEnHints: boolean;
  onListeningComplete: (correct: boolean) => void;
}> = ({ unit, showEnHints, onListeningComplete }) => {
  const ex = unit.listening;
  const [speed, setSpeed] = useState<0.75 | 1.0 | 1.15>(
    ex.speed_hint >= 1.1 ? 1.15 : ex.speed_hint <= 0.85 ? 0.75 : 1.0,
  );
  const [realismMode, setRealismMode] = useState(Boolean(ex.is_fast_workplace));
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(-1);

  // 3-Step Protocol: Step 1 Blind Listen -> Step 2 Reveal Script -> Step 3 Shadowing
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [scriptRevealed, setScriptRevealed] = useState(false);
  const [shadowedSet, setShadowedSet] = useState<Record<number, boolean>>({});

  const playingRef = useRef(false);
  const ambienceRef = useRef(createWorkplaceAmbienceController());

  const stopDialogue = useCallback(() => {
    playingRef.current = false;
    setIsPlaying(false);
    setActiveLineIdx(-1);
    stopSpeaking();
    ambienceRef.current.stop();
  }, []);

  useEffect(() => {
    return () => {
      stopDialogue();
    };
  }, [stopDialogue]);

  const playDialogueSequence = () => {
    if (isPlaying) {
      stopDialogue();
      return;
    }
    playClick();
    playingRef.current = true;
    setIsPlaying(true);
    if (realismMode) {
      ambienceRef.current.start();
    }

    const speakNext = (idx: number) => {
      if (!playingRef.current || idx >= ex.speakers.length) {
        stopDialogue();
        return;
      }
      setActiveLineIdx(idx);
      const sp = ex.speakers[idx];
      const pitch = sp.voice === 'female' ? 1.12 : 0.86;
      speakJapaneseWithPitch(sp.line_ja, speed, pitch, () => {
        if (!playingRef.current) return;
        window.setTimeout(() => speakNext(idx + 1), 320);
      });
    };

    speakNext(0);
  };

  const handleSubmitAnswer = () => {
    if (pickedOption === null) return;
    const isCorrect = pickedOption === ex.answer_idx;
    setSubmitted(true);
    setScriptRevealed(true);
    if (isCorrect) playCorrect(2);
    else playWrong();
    onListeningComplete(isCorrect);
  };

  const secMeta = LISTENING_SECTION_LABELS[ex.jlpt_section] || {
    ja: '聴解',
    my: 'နားထောင်စွမ်းရည်',
  };

  return (
    <div className="space-y-4">
      {/* Audio Control Console */}
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-[#242836] text-[11px] font-jp font-bold text-[#4F9BF0]">
                {secMeta.ja}
              </span>
              <span className="text-xs font-my-body text-[#A1A6B4]">{secMeta.my}</span>
              {ex.is_fast_workplace && (
                <span className="px-2 py-0.5 rounded-md bg-[#E5534B]/20 text-[#FF8F8C] text-[10px] font-bold font-latin">
                  REAL WORKPLACE SPEED
                </span>
              )}
            </div>
            <h3 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              {ex.title_my}
            </h3>
          </div>

          {/* 3-Step Protocol Indicator */}
          <div className="flex items-center gap-1 text-[10px] font-bold font-latin">
            <span className="px-2 py-1 rounded-lg bg-[#28C295]/20 text-[#28C295]">
              1. BLIND
            </span>
            <span
              className={`px-2 py-1 rounded-lg ${
                scriptRevealed
                  ? 'bg-[#F0B44C]/20 text-[#F0B44C]'
                  : 'bg-[#0D0F14] text-[#6E6C67]'
              }`}
            >
              2. SCRIPT
            </span>
            <span
              className={`px-2 py-1 rounded-lg ${
                Object.keys(shadowedSet).length > 0
                  ? 'bg-[#4F9BF0]/20 text-[#7CC0FF]'
                  : 'bg-[#0D0F14] text-[#6E6C67]'
              }`}
            >
              3. SHADOW
            </span>
          </div>
        </div>

        {/* Play Dialogue + Speed Pills + Workplace Ambience Realism Toggle */}
        <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={playDialogueSequence}
            className={`btn-tactile px-5 min-h-[48px] text-xs sm:text-sm inline-flex items-center justify-center gap-2 ${
              isPlaying ? 'btn-vermilion' : 'btn-jade'
            }`}
          >
            {isPlaying ? (
              <Square className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span className="font-my-heading">
              {isPlaying
                ? `ရပ်မည် (Speaker ${activeLineIdx + 1}/${ex.speakers.length})`
                : 'စကားပြောအသံ ဖွင့်နားထောင်မည်'}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
            {/* Speed Pills */}
            <div className="flex items-center gap-1 bg-[#1B1E27] p-1 rounded-xl border border-[#2E3342]">
              {([0.75, 1.0, 1.15] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSpeed(sp);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold font-latin cursor-pointer transition ${
                    speed === sp
                      ? 'bg-[#F0B44C] text-[#1F1504]'
                      : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            {/* Workplace Ambience Realism Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                playClick();
                setRealismMode((r) => {
                  const next = !r;
                  if (!next) ambienceRef.current.stop();
                  else if (isPlaying) ambienceRef.current.start();
                  return next;
                });
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition ${
                realismMode
                  ? 'bg-[#4F9BF0]/20 text-[#7CC0FF] border-[#4F9BF0]/50'
                  : 'bg-[#1B1E27] text-[#A1A6B4] border-[#2E3342]'
              }`}
            >
              {realismMode ? (
                <Radio className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="font-my-heading">
                {realismMode ? 'လုပ်ငန်းခွင်နောက်ခံသံ ON' : 'နောက်ခံသံ OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* STEP 1: Blind First Listen Question */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#28C295] font-my-heading">
              အဆင့် (၁) — စာသားမကြည့်ဘဲ နားထောင်ပြီး ဖြေဆိုပါ (Blind First Listen)
            </div>
            {!scriptRevealed && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setScriptRevealed(true);
                }}
                className="text-[11px] font-semibold text-[#A1A6B4] hover:text-[#F0B44C] cursor-pointer font-my-body"
              >
                စာသားကြိုကြည့်မည်
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 space-y-1.5">
            <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC]">
              {ex.question_ja}
            </p>
            <p className="font-my-body text-xs text-[#A1A6B4]">{ex.question_my}</p>
          </div>

          <div className="space-y-2">
            {ex.options.map((opt, idx) => {
              let state: 'selected' | 'correct' | 'wrong' | undefined;
              if (submitted) {
                if (idx === ex.answer_idx) state = 'correct';
                else if (pickedOption === idx) state = 'wrong';
              } else if (pickedOption === idx) {
                state = 'selected';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={submitted}
                  data-state={state}
                  onClick={() => {
                    playClick();
                    setPickedOption(idx);
                  }}
                  className="choice-tile w-full px-4 py-3 text-left flex items-center gap-3"
                >
                  <span className="w-6 h-6 rounded-lg bg-[#0D0F14] text-xs font-bold font-latin text-[#F0B44C] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="font-jp text-xs sm:text-sm text-[#F5F2EC]">{opt}</span>
                </button>
              );
            })}
          </div>

          {!submitted ? (
            <button
              type="button"
              disabled={pickedOption === null}
              onClick={handleSubmitAnswer}
              className="btn-tactile btn-jade w-full min-h-[48px] text-xs sm:text-sm"
            >
              <span className="font-my-heading">အဖြေစစ်ဆေးပြီး စာသားဖွင့်ကြည့်မည်</span>
            </button>
          ) : (
            <div
              className={`rounded-2xl p-4 border space-y-1 ${
                pickedOption === ex.answer_idx
                  ? 'bg-[#132A23] border-[#28C295]/50'
                  : 'bg-[#2D151B] border-[#E5534B]/50'
              }`}
            >
              <div className="font-my-heading text-xs font-bold text-[#F5F2EC]">
                {pickedOption === ex.answer_idx
                  ? 'မှန်ကန်ပါသည် (Correct!)'
                  : 'မှားယွင်းနေပါသည် — အောက်ပါ ရှင်းလင်းချက်နှင့် စာသားကို လေ့လာပါ'}
              </div>
              <p className="font-my-body text-xs text-[#D7F5EA]">{ex.explain_my}</p>
            </div>
          )}
        </div>
      </div>

      {/* STEP 2: Revealed Transcript + Contraction Notes */}
      {scriptRevealed && (
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#F0B44C]/35 p-4 sm:p-5 space-y-3.5">
          <div className="font-my-heading text-sm font-bold text-[#F0B44C]">
            အဆင့် (၂) — ဂျပန်စာသားနှင့် လုပ်ငန်းခွင် အတိုကောက်စကားများ (Script & Contractions)
          </div>

          <div className="space-y-2.5">
            {ex.speakers.map((sp, idx) => (
              <div
                key={idx}
                className={`rounded-2xl bg-[#0D0F14] p-3.5 border space-y-1.5 ${
                  activeLineIdx === idx ? 'border-[#28C295]' : 'border-[#2E3342]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#242836] font-jp text-xs font-bold text-[#F5F2EC]">
                      {sp.name}
                    </span>
                    <span className="text-[11px] font-my-body text-[#A1A6B4]">
                      {sp.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      speakJapaneseWithPitch(
                        sp.line_ja,
                        speed,
                        sp.voice === 'female' ? 1.12 : 0.86,
                      );
                    }}
                    className="w-8 h-8 rounded-full bg-[#242836] text-[#28C295] flex items-center justify-center cursor-pointer"
                    aria-label="Replay speaker line"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC]">
                  {sp.line_ja}
                </p>
                <p className="font-jp text-xs text-[#F0B44C]">{sp.reading}</p>
                <p className="font-my-body text-xs text-[#A1A6B4]">{sp.my}</p>
                {sp.contractions_note_my && (
                  <div className="rounded-xl bg-[#2D151B]/80 border border-[#F0B44C]/40 px-3 py-2 text-xs font-my-body text-[#FFE5B4]">
                    အတိုကောက်သတိပြုရန် - {sp.contractions_note_my}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 3: Voice Shadowing Drill with Pitch Downsteps */}
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-3">
        <div className="space-y-0.5">
          <div className="font-my-heading text-sm font-bold text-[#7CC0FF]">
            အဆင့် (၃) — အသံလိုက်ဆိုလေ့ကျင့်ခန်း (Voice Shadowing · Pitch ＼)
          </div>
          <p className="font-my-body text-xs text-[#A1A6B4]">
            နားထောင်ပြီး ＼ အမှတ်နေရာတွင် အသံနိမ့်ချကာ အသံထွက်လိုက်ဆိုပါ။
            {showEnHints ? ' Shadow each phrase immediately after the audio.' : ''}
          </p>
        </div>

        <div className="space-y-2.5">
          {ex.shadow_phrases.map((ph, idx) => {
            const done = Boolean(shadowedSet[idx]);
            return (
              <div
                key={idx}
                className={`rounded-2xl bg-[#0D0F14] border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  done ? 'border-[#28C295]/55' : 'border-[#2E3342]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC]">
                    {ph.ja}
                  </div>
                  <div className="font-jp text-xs text-[#F0B44C]">
                    Pitch: {ph.pitch || ph.reading}
                  </div>
                  <div className="font-my-body text-xs text-[#A1A6B4]">{ph.my}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      speakJapanese(ph.ja, speed);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span className="font-latin">{speed}x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playCorrect(1);
                      setShadowedSet((prev) => ({ ...prev, [idx]: !prev[idx] }));
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer border transition ${
                      done
                        ? 'bg-[#132A23] text-[#28C295] border-[#28C295]/50'
                        : 'bg-[#1B1E27] text-[#A1A6B4] border-[#2E3342]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="font-my-heading">
                      {done ? 'လိုက်ဆိုပြီး' : 'လိုက်ဆိုမည်'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// SKILL TAB 4: SPEAKING & EMPLOYER INTERVIEW (面接) VOICE DOJO
// =============================================================================

interface RoleplayMessage {
  sender: 'npc' | 'user';
  text_ja: string;
  reading?: string;
  text_my?: string;
  score?: number;
  coaching_my?: string;
  next_hint_my?: string;
  passed_turn?: boolean;
}

const SpeakingDojoTab: React.FC<{
  level: JlptLevel;
  unit: JlptUnit;
  unitProgress?: JlptUnitProgress;
  industryFilter: WorkIndustryFilter;
  studentPhone?: string;
  showEnHints: boolean;
  onRoleplayComplete: (avgScore: number) => void;
}> = ({
  level,
  unit,
  unitProgress,
  industryFilter,
  studentPhone,
  showEnHints,
  onRoleplayComplete,
}) => {
  const rp = unit.speaking;
  const [turnIdx, setTurnIdx] = useState(0);
  const [messages, setMessages] = useState<RoleplayMessage[]>(() => {
    const first = rp.turns[0];
    if (!first) return [];
    return [
      {
        sender: 'npc',
        text_ja: first.npc_ja,
        reading: first.npc_reading,
        text_my: first.npc_my,
      },
    ];
  });
  const [turnScores, setTurnScores] = useState<number[]>([]);
  const [completed, setCompleted] = useState(Boolean(unitProgress?.speakingDone));

  const [inputJa, setInputJa] = useState('');
  const [interimText, setInterimText] = useState('');
  const [voiceState, setVoiceState] = useState<
    'idle' | 'starting' | 'listening' | 'processing'
  >('idle');
  const [voiceMode, setVoiceMode] = useState<VoiceSessionMode>('speech-and-mic');
  const [micBars, setMicBars] = useState<number[]>(ZERO_BARS);
  const [micPeak, setMicPeak] = useState(0);
  const [voiceErr, setVoiceErr] = useState<VoiceErrorInfo | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [sending, setSending] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showReading, setShowReading] = useState(true);

  const sessionRef = useRef<KeigoVoiceSession | null>(null);
  const baseInputRef = useRef('');
  const gotLiveRef = useRef(false);

  const currentTurn = rp.turns[Math.min(turnIdx, Math.max(0, rp.turns.length - 1))];
  const listening = voiceState === 'starting' || voiceState === 'listening';
  const hasVoice = useMemo(
    () => supportsJapaneseRecognition() || supportsMediaRecording(),
    [],
  );

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      sessionRef.current = null;
      stopSpeaking();
    };
  }, []);

  const toggleMic = () => {
    if (listening) {
      sessionRef.current?.stop();
      sessionRef.current = null;
      return;
    }
    if (!hasVoice) {
      setVoiceErr(formatVoiceError('unsupported-stt'));
      return;
    }
    playClick();
    setVoiceErr(null);
    setInterimText('');
    baseInputRef.current = inputJa.trim();
    gotLiveRef.current = false;

    const session = startKeigoVoiceSession({
      onStateChange: (next) => {
        setVoiceState(next);
        if (next === 'idle') {
          sessionRef.current = null;
          setInterimText('');
        }
      },
      onModeChange: (m) => setVoiceMode(m),
      onTranscript: ({ finalText, interimText: interim }) => {
        const cleanFinal = finalText.trim();
        const cleanInterim = interim.trim();
        if (cleanFinal || cleanInterim) {
          gotLiveRef.current = true;
          setVoiceErr(null);
        }
        const base = baseInputRef.current;
        if (cleanFinal) {
          setInputJa(base ? `${base} ${cleanFinal}` : cleanFinal);
        }
        setInterimText(cleanInterim);
      },
      onLevels: (bars, peak) => {
        setMicBars(bars);
        setMicPeak(peak);
      },
      onRecordedAudio: (blob) => {
        if (!gotLiveRef.current) {
          setTranscribing(true);
          void transcribeJapaneseAudio(blob, API_BASE).then((tr) => {
            setTranscribing(false);
            if (tr.ok && tr.text) {
              const base = baseInputRef.current;
              setInputJa(base ? `${base} ${tr.text}` : tr.text);
              setVoiceErr(null);
            }
          });
        }
      },
      onError: (err) => setVoiceErr(err),
    });
    sessionRef.current = session;
  };

  const handleSendTurn = async () => {
    if (!currentTurn) return;
    if (listening) {
      sessionRef.current?.stop();
      sessionRef.current = null;
    }
    const fullText =
      `${inputJa}${interimText ? (inputJa.trim() ? ' ' : '') + interimText : ''}`.trim();
    if (!fullText) return;

    playClick();
    setSending(true);
    setInterimText('');
    setInputJa('');

    const history: SenseiChatHistoryItem[] = messages.map((m) => ({
      role: m.sender === 'npc' ? 'npc' : 'user',
      text_ja: m.text_ja,
      text_my: m.text_my,
    }));

    const nextScriptTurn = rp.turns[turnIdx + 1];
    let turnResult: SenseiChatTurnResult;

    try {
      const res = await sendSenseiChatTurn({
        level,
        industry: industryFilter === 'all' ? rp.industry : industryFilter,
        scenario_title: rp.title_my,
        role_persona: `${rp.npc_name} (${rp.npc_role})`,
        history,
        user_text_ja: fullText,
        turn_index: turnIdx,
        expected_markers: currentTurn.expected_markers,
        model_reply_ja: currentTurn.model_reply_ja,
        phone: studentPhone,
      });

      if (res.ok && res.result) {
        turnResult = res.result;
      } else {
        turnResult = localSenseiTurnFallback(
          fullText,
          currentTurn.expected_markers,
          nextScriptTurn?.npc_ja || '',
          nextScriptTurn?.npc_reading || '',
          nextScriptTurn?.npc_my || '',
        );
      }
    } catch {
      turnResult = localSenseiTurnFallback(
        fullText,
        currentTurn.expected_markers,
        nextScriptTurn?.npc_ja || '',
        nextScriptTurn?.npc_reading || '',
        nextScriptTurn?.npc_my || '',
      );
    }

    const updatedScores = [...turnScores, turnResult.score];
    setTurnScores(updatedScores);

    const nextMessages: RoleplayMessage[] = [
      ...messages,
      {
        sender: 'user',
        text_ja: fullText,
        score: turnResult.score,
        coaching_my: turnResult.coaching_my,
        next_hint_my: turnResult.next_hint_my,
        passed_turn: turnResult.passed_turn,
      },
    ];

    if (turnResult.passed_turn) {
      playCorrect(2);
      const replyJa = nextScriptTurn
        ? `${turnResult.reply_ja ? turnResult.reply_ja + ' ' : ''}${nextScriptTurn.npc_ja}`
        : turnResult.reply_ja;
      const replyReading = nextScriptTurn
        ? nextScriptTurn.npc_reading
        : turnResult.reply_reading;
      const replyMy = nextScriptTurn ? nextScriptTurn.npc_my : turnResult.reply_my;

      nextMessages.push({
        sender: 'npc',
        text_ja: replyJa,
        reading: replyReading,
        text_my: replyMy,
      });

      speakJapanese(replyJa, 0.92);

      if (turnIdx + 1 < rp.turns.length) {
        setTurnIdx(turnIdx + 1);
        setShowHint(false);
      } else {
        const avg = Math.round(
          updatedScores.reduce((a, b) => a + b, 0) / Math.max(1, updatedScores.length),
        );
        setCompleted(true);
        onRoleplayComplete(avg);
      }
    } else {
      playWrong();
      nextMessages.push({
        sender: 'npc',
        text_ja: turnResult.reply_ja,
        reading: turnResult.reply_reading,
        text_my: turnResult.reply_my,
      });
      speakJapanese(turnResult.reply_ja, 0.88);
    }

    setMessages(nextMessages);
    setSending(false);
  };

  const restartRoleplay = () => {
    playClick();
    stopSpeaking();
    setTurnIdx(0);
    setTurnScores([]);
    setShowHint(false);
    setInputJa('');
    setInterimText('');
    const first = rp.turns[0];
    setMessages(
      first
        ? [
            {
              sender: 'npc',
              text_ja: first.npc_ja,
              reading: first.npc_reading,
              text_my: first.npc_my,
            },
          ]
        : [],
    );
  };

  return (
    <div className="space-y-4">
      {/* Roleplay Persona & Interview Header */}
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {rp.is_interview && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#E5534B]/22 text-[#FF8F8C] text-[10px] font-extrabold font-latin">
                  EMPLOYER 面接 INTERVIEW GATE
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-[#242836] text-[11px] font-jp text-[#F0B44C]">
                {rp.location_label}
              </span>
              {completed && (
                <span className="px-2 py-0.5 rounded-md bg-[#132A23] border border-[#28C295]/50 text-[#28C295] text-[10px] font-bold font-latin">
                  ZERO-MUTE STAMPED
                </span>
              )}
            </div>
            <h3 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              {rp.title_my}
            </h3>
            <p className="font-my-body text-xs text-[#A1A6B4]">
              {rp.npc_name} · {rp.npc_role} (Turn {Math.min(turnIdx + 1, rp.turns.length)} / {rp.turns.length})
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowReading((r) => !r);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-[11px] font-jp text-[#F0B44C] cursor-pointer"
            >
              {showReading ? 'ふりがな ON' : 'ふりがな OFF'}
            </button>
            <button
              type="button"
              onClick={restartRoleplay}
              className="w-8 h-8 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
              aria-label="Restart roleplay"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Conversation Thread */}
        <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-3.5 space-y-1.5 ${
                msg.sender === 'npc'
                  ? 'bg-[#0D0F14] border border-[#2E3342] mr-4 sm:mr-10'
                  : 'bg-[#132A23]/80 border border-[#28C295]/40 ml-4 sm:ml-10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold font-jp text-[#F0B44C]">
                  {msg.sender === 'npc' ? rp.npc_name : 'သင် (You)'}
                </span>
                <div className="flex items-center gap-1.5">
                  {typeof msg.score === 'number' && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold font-latin ${
                        msg.passed_turn
                          ? 'bg-[#28C295]/20 text-[#28C295]'
                          : 'bg-[#E5534B]/20 text-[#FF8F8C]'
                      }`}
                    >
                      {msg.score}/100
                    </span>
                  )}
                  {msg.sender === 'npc' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          speakJapanese(msg.text_ja, 0.9);
                        }}
                        className="w-7 h-7 rounded-full bg-[#242836] text-[#28C295] flex items-center justify-center cursor-pointer"
                        aria-label="Play NPC line"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          speakJapanese(msg.text_ja, 0.72);
                        }}
                        className="px-2 h-7 rounded-full bg-[#1B1E27] border border-[#2E3342] text-[10px] font-bold font-latin text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer"
                        aria-label="Play NPC line slow"
                      >
                        0.7x
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="font-jp text-sm sm:text-base font-bold text-[#F5F2EC] leading-relaxed">
                {msg.text_ja}
              </p>
              {showReading && msg.reading && (
                <p className="font-jp text-xs text-[#F0B44C]">{msg.reading}</p>
              )}
              {msg.text_my && (
                <p className="font-my-body text-xs text-[#A1A6B4]">{msg.text_my}</p>
              )}
              {msg.coaching_my && (
                <div className="pt-1.5 border-t border-[#28C295]/25 space-y-0.5">
                  <div className="font-my-body text-xs text-[#D7F5EA]">
                    Sensei မှတ်ချက် - {msg.coaching_my}
                  </div>
                  {msg.next_hint_my && (
                    <div className="font-my-body text-[11px] text-[#F0B44C]">
                      {msg.next_hint_my}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Zero-Mute Completion Stamp */}
        {completed && (
          <div className="rounded-2xl bg-[#132A23] border border-[#28C295]/60 p-4 flex items-center gap-3">
            <Award className="w-6 h-6 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
            <div className="space-y-0.5">
              <div className="font-my-heading text-sm font-bold text-[#28C295]">
                Zero-Mute Unit စကားပြောစစ်ဆေးမှု အောင်မြင်ပြီးစီးပါပြီ
              </div>
              <p className="font-my-body text-xs text-[#D7F5EA]">
                ဂျပန်လုပ်ငန်းခွင် အင်တာဗျူးနှင့် တိုက်ရိုက်စကားပြောအဆင့်အားလုံး ပြီးမြောက်ပါသည်။ ထပ်မံလေ့ကျင့်လိုပါက Reset နှိပ်နိုင်ပါသည်။
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Turn Goal + Live Mic & Japanese Composer */}
      {currentTurn && (
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
          <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#28C295] font-my-heading">
                ယခုအလှည့် ရည်မှန်းချက် (Your Speaking Goal)
              </span>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowHint((h) => !h);
                }}
                className="text-[11px] font-bold text-[#F0B44C] cursor-pointer font-my-heading"
              >
                {showHint ? 'အရိပ်အမြွက် ဖျောက်မည်' : 'စံပြအဖြေ/အရိပ်အမြွက် ကြည့်မည်'}
              </button>
            </div>
            <p className="font-my-body text-xs sm:text-sm text-[#F5F2EC]">
              {currentTurn.goal_my}
            </p>
            {showHint && (
              <div className="rounded-xl bg-[#1B1E27] p-3 space-y-1 border border-[#F0B44C]/30">
                <div className="font-jp text-xs text-[#F0B44C]">
                  Hint: {currentTurn.hint_ja}
                </div>
                <div className="font-jp text-xs font-bold text-[#F5F2EC]">
                  Model: {currentTurn.model_reply_ja}
                </div>
                <div className="font-my-body text-[11px] text-[#A1A6B4]">
                  {currentTurn.model_reply_my}
                </div>
              </div>
            )}

            {/* Quick Marker Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {currentTurn.expected_markers.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    playClick();
                    setInputJa((prev) => (prev ? `${prev} ${m}` : m));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#242836] hover:bg-[#2E3342] font-jp text-xs text-[#F5F2EC] cursor-pointer"
                >
                  + {m}
                </button>
              ))}
            </div>
          </div>

          {/* Pulsing Mic + Level Meter */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="relative flex items-center justify-center">
              {listening && (
                <span className="absolute inset-0 rounded-full bg-[#E5534B]/35 animate-ping" />
              )}
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop recording' : 'Tap to speak Japanese'}
                className={`relative btn-tactile btn-vermilion w-14 h-14 rounded-full flex items-center justify-center ${
                  listening ? 'ring-4 ring-[#E5534B]/45' : ''
                }`}
              >
                {voiceState === 'starting' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : listening ? (
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
              </button>
            </div>

            <span className="text-xs font-my-body text-[#A1A6B4] text-center">
              {listening
                ? 'ဂျပန်စကား နားထောင်နေပါသည် — ပြောပြီးပါက ထပ်နှိပ်၍ရပ်ပါ'
                : transcribing
                  ? 'အသံကို ဂျပန်စာသားပြောင်းနေပါသည်...'
                  : 'မိုက်ခရိုဖုန်းနှိပ်၍ ဂျပန်လိုပြောပါ (သို့) အောက်တွင် စာရိုက်ဖြေဆိုပါ'}
              {showEnHints && !listening && !transcribing
                ? ' (Tap mic or edit Japanese below)'
                : ''}
            </span>

            {listening && (
              <div className="w-full max-w-[260px] rounded-xl bg-[#0D0F14] border border-[#2E3342] px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-end gap-1 h-6 flex-1 justify-center">
                  {micBars.map((lvl, i) => (
                    <span
                      key={i}
                      className={`w-1.5 rounded-full transition-all duration-75 ${
                        voiceMode === 'speech-only' || lvl > 0.08
                          ? 'bg-[#28C295]'
                          : 'bg-[#2E3342]'
                      }`}
                      style={{
                        height: `${
                          voiceMode === 'speech-only'
                            ? 28 + ((i * 19) % 50)
                            : Math.max(16, Math.round(lvl * 100))
                        }%`,
                      }}
                    />
                  ))}
                </div>
                <span className="font-latin text-[10px] font-bold text-[#28C295]">
                  {voiceMode === 'speech-only' ? 'LIVE' : `${Math.round(micPeak * 100)}%`}
                </span>
              </div>
            )}

            {interimText && (
              <div className="w-full rounded-xl bg-[#0D0F14] border border-[#28C295]/40 px-3 py-2 font-jp text-xs text-[#28C295]">
                {interimText}
              </div>
            )}

            {voiceErr && (
              <div className="w-full rounded-xl bg-[#2D151B] border border-[#E5534B]/40 px-3 py-2 font-my-body text-xs text-[#FFD4D2]">
                {voiceErr.my}
              </div>
            )}
          </div>

          {/* Editable Japanese Reply Box + Send */}
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={inputJa}
              onChange={(e) => setInputJa(e.target.value)}
              placeholder="ဂျပန်လို ပြန်ဖြေမည့်စာသား (အသံဖမ်းပြီး ပြင်ဆင်နိုင်သည်)..."
              className="flex-1 p-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] focus:border-[#28C295] focus:outline-none text-[#F5F2EC] placeholder:text-[#6E6C67] font-jp text-sm"
            />
            <button
              type="button"
              disabled={sending || (!inputJa.trim() && !interimText.trim())}
              onClick={() => void handleSendTurn()}
              className="btn-tactile btn-jade sm:w-40 min-h-[50px] text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="font-my-heading">
                {sending ? 'စစ်နေသည်...' : 'ပို့၍ စစ်မည်'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// SKILL TAB 5: TIMED JLPT MOCK EXAM (15 Qs · 0-180 SCALE · 19/60 FAIL-GUARD)
// =============================================================================

const MOCK_DURATION_SEC = 15 * 60;

const MockExamTab: React.FC<{
  curriculum: JlptLevelCurriculum;
  progress: JlptLevelProgress;
  showEnHints: boolean;
  onMockFinished: (
    totalScore: number,
    sections: { language: number; reading: number; listening: number },
    passed: boolean,
    missed: JlptMistakeItem[],
  ) => void;
}> = ({ curriculum, progress, showEnHints, onMockFinished }) => {
  const questions = curriculum.timed_mock;
  const [stage, setStage] = useState<'intro' | 'active' | 'result'>('intro');
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remainingSec, setRemainingSec] = useState(MOCK_DURATION_SEC);
  const [resultData, setResultData] = useState<{
    totalScore: number;
    sections: { language: number; reading: number; listening: number };
    sectionalFailed: boolean;
    passed: boolean;
    correctCount: number;
  } | null>(null);

  const finalizeExam = useCallback(
    (ansMap: Record<string, number>) => {
      stopSpeaking();
      const buckets = {
        language: { correct: 0, total: 0 },
        reading: { correct: 0, total: 0 },
        listening: { correct: 0, total: 0 },
      };
      let correctCount = 0;
      const missed: JlptMistakeItem[] = [];

      for (const q of questions) {
        buckets[q.section].total += 1;
        if (ansMap[q.id] === q.answer_idx) {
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
      const totalScore = sections.language + sections.reading + sections.listening;
      const sectionalFailed =
        sections.language < 19 ||
        sections.reading < 19 ||
        sections.listening < 19;
      const passed = totalScore >= curriculum.pass_score && !sectionalFailed;

      setResultData({
        totalScore,
        sections,
        sectionalFailed,
        passed,
        correctCount,
      });
      setStage('result');
      onMockFinished(totalScore, sections, passed, missed);
    },
    [curriculum.pass_score, onMockFinished, questions],
  );

  useEffect(() => {
    if (stage !== 'active') return;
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
  }, [stage]);

  useEffect(() => {
    if (stage === 'active' && remainingSec === 0) {
      finalizeExam(answers);
    }
  }, [stage, remainingSec, answers, finalizeExam]);

  const startMock = () => {
    playClick();
    setAnswers({});
    setQIdx(0);
    setRemainingSec(MOCK_DURATION_SEC);
    setResultData(null);
    setStage('active');
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (stage === 'intro') {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-5 sm:p-6 space-y-5">
          <div className="space-y-1.5">
            <span className="px-2.5 py-1 rounded-md bg-[#E5534B]/20 text-[#FF8F8C] text-[11px] font-bold font-latin">
              TIMED JLPT {curriculum.level} SIMULATION
            </span>
            <h2 className="font-my-display text-xl sm:text-2xl font-bold text-[#F5F2EC]">
              JLPT {curriculum.level} အချိန်ကိုက် အစမ်းစာမေးပွဲ ({questions.length} Qs)
            </h2>
            <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4]">
              Language Knowledge (5) + Reading (5) + Listening (5) ကို ၁၅ မိနစ်အတွင်း ဖြေဆိုပြီး တရားဝင် 0–180 အမှတ်ပေးစနစ်နှင့် 19/60 အပိုင်းလိုက်စည်းမျဉ်းဖြင့် စစ်ဆေးပါမည်။
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#0D0F14] border border-[#2E3342] p-3 text-center">
              <div className="text-[11px] font-latin text-[#A1A6B4]">PASS SCORE</div>
              <div className="text-lg font-extrabold font-latin text-[#28C295]">
                {curriculum.pass_score}/180
              </div>
            </div>
            <div className="rounded-xl bg-[#0D0F14] border border-[#2E3342] p-3 text-center">
              <div className="text-[11px] font-latin text-[#A1A6B4]">SECTION MIN</div>
              <div className="text-lg font-extrabold font-latin text-[#F0B44C]">
                19/60
              </div>
            </div>
            <div className="rounded-xl bg-[#0D0F14] border border-[#2E3342] p-3 text-center">
              <div className="text-[11px] font-latin text-[#A1A6B4]">YOUR BEST</div>
              <div className="text-lg font-extrabold font-latin text-[#F5F2EC]">
                {typeof progress.mockBestScore === 'number'
                  ? `${progress.mockBestScore}/180`
                  : '—'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={startMock}
            className="btn-tactile btn-vermilion w-full min-h-[52px] text-sm flex items-center justify-center gap-2"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span className="font-my-heading">
              အချိန်ကိုက် စာမေးပွဲ စတင်မည် (15:00)
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'result' && resultData) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div
          className={`rounded-[24px] p-5 sm:p-6 border space-y-4 ${
            resultData.passed
              ? 'bg-[#132A23] border-[#28C295]/60'
              : 'bg-[#2D151B] border-[#E5534B]/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {resultData.passed ? (
                  <CheckCircle2 className="w-6 h-6 text-[#28C295]" />
                ) : (
                  <XCircle className="w-6 h-6 text-[#FF8F8C]" />
                )}
                <h2 className="font-my-display text-xl sm:text-2xl font-bold text-[#F5F2EC]">
                  {resultData.passed
                    ? `JLPT ${curriculum.level} အောင်မြင်ပါသည် (PASS)`
                    : `JLPT ${curriculum.level} မအောင်မြင်သေးပါ (FAIL)`}
                </h2>
              </div>
              <p className="font-my-body text-xs text-[#D7F5EA]">
                မှန်ကန်သောမေးခွန်း {resultData.correctCount}/{questions.length} · မှားယွင်းသောမေးခွန်းများကို Mistake Clinic ထဲသို့ အလိုအလျောက် သိမ်းဆည်းပြီးပါပြီ။
              </p>
            </div>
            <div className="text-right">
              <div className="font-latin text-3xl sm:text-4xl font-extrabold text-[#F0B44C] leading-none">
                {resultData.totalScore}/180
              </div>
              <div className="text-xs font-latin text-[#A1A6B4] mt-1">
                Pass {curriculum.pass_score}+
              </div>
            </div>
          </div>

          {/* 3 Section Scaled Readouts */}
          <div className="grid grid-cols-3 gap-2.5">
            {(['language', 'reading', 'listening'] as const).map((sec) => {
              const sc = resultData.sections[sec];
              const failedSec = sc < 19;
              return (
                <div
                  key={sec}
                  className={`rounded-xl p-3 border text-center ${
                    failedSec
                      ? 'bg-[#2D151B] border-[#E5534B]'
                      : 'bg-[#0D0F14]/85 border-[#28C295]/45'
                  }`}
                >
                  <div className="text-[11px] font-jp text-[#A1A6B4]">
                    {SECTION_LABELS_MY[sec]}
                  </div>
                  <div
                    className={`text-xl font-extrabold font-latin mt-1 ${
                      failedSec ? 'text-[#FF8F8C]' : 'text-[#28C295]'
                    }`}
                  >
                    {sc}/60
                  </div>
                  <div className="text-[10px] font-latin font-bold mt-0.5 text-[#A1A6B4]">
                    {failedSec ? 'BELOW 19 FAIL' : '19+ PASS'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Explicit 19/60 Sectional Fail Alert */}
          {resultData.sectionalFailed && (
            <div className="rounded-xl bg-[#0D0F14]/85 border border-[#E5534B] p-3.5 flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-[#FF8F8C] shrink-0 mt-0.5" />
              <p className="font-my-body text-xs text-[#FFDCD9]">
                19/60 အပိုင်းလိုက်စည်းမျဉ်း သတိပေးချက် — စုစုပေါင်းအမှတ် {resultData.totalScore}/180 ရှိသော်လည်း အပိုင်းတစ်ခုသည် 19/60 အောက်ကျနေသောကြောင့် တရားဝင် JLPT စာမေးပွဲစည်းမျဉ်းအရ မအောင်မြင်ပါ။ အားနည်းသောအပိုင်းကို ပြန်လေ့ကျင့်ပါ။
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={startMock}
            className="btn-tactile btn-gold px-6 min-h-[46px] text-xs sm:text-sm"
          >
            <span className="font-my-heading">နောက်တစ်ကြိမ် ထပ်မံဖြေဆိုမည်</span>
          </button>
        </div>

        {/* Full Burmese Answer Review */}
        <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-3">
          <h3 className="font-my-heading text-sm font-bold text-[#F5F2EC]">
            မေးခွန်းအားလုံး၏ အဖြေမှန်နှင့် မြန်မာရှင်းလင်းချက်
          </h3>
          <div className="space-y-3">
            {questions.map((q, idx) => {
              const userAns = answers[q.id];
              const isOk = userAns === q.answer_idx;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl bg-[#0D0F14] p-3.5 border space-y-1.5 ${
                    isOk ? 'border-[#28C295]/35' : 'border-[#E5534B]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-latin font-bold text-[#F0B44C] uppercase">
                      Q{idx + 1} · {q.section}
                    </span>
                    <span
                      className={`text-[10px] font-bold font-latin ${
                        isOk ? 'text-[#28C295]' : 'text-[#FF8F8C]'
                      }`}
                    >
                      {isOk ? 'CORRECT' : 'MISSED'}
                    </span>
                  </div>
                  <div className="font-jp text-sm font-bold text-[#F5F2EC]">{q.q_ja}</div>
                  <div className="font-my-body text-xs text-[#A1A6B4]">{q.q_my}</div>
                  <div className="text-xs font-jp text-[#28C295]">
                    အဖြေမှန် - {q.options[q.answer_idx]}
                  </div>
                  {!isOk && typeof userAns === 'number' && (
                    <div className="text-xs font-jp text-[#FF8F8C]">
                      သင်ရွေးချယ်ခဲ့သည် - {q.options[userAns]}
                    </div>
                  )}
                  <div className="font-my-body text-xs text-[#D7F5EA] pt-1">
                    {q.explain_my}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Active Timed Mock Exam Screen
  const currentQ = questions[qIdx];
  const answeredCount = Object.keys(answers).length;
  const lowTime = remainingSec < 120;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
        {/* Top Timer & Question Counter */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#242836] text-xs font-bold font-jp text-[#F0B44C]">
              {SECTION_LABELS_MY[currentQ.section]}
            </span>
            <span className="text-xs font-latin text-[#A1A6B4]">
              Q {qIdx + 1}/{questions.length}
            </span>
          </div>

          <div
            className={`px-3 py-1.5 rounded-xl font-latin text-sm font-extrabold inline-flex items-center gap-1.5 border ${
              lowTime
                ? 'bg-[#2D151B] border-[#E5534B] text-[#FF8F8C]'
                : 'bg-[#0D0F14] border-[#2E3342] text-[#28C295]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatTimer(remainingSec)}</span>
          </div>
        </div>

        {/* Question Jump Dots */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {questions.map((q, i) => {
            const isCur = i === qIdx;
            const isAns = typeof answers[q.id] === 'number';
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  playClick();
                  setQIdx(i);
                }}
                className={`shrink-0 w-7 h-7 rounded-lg text-[11px] font-bold font-latin cursor-pointer transition ${
                  isCur
                    ? 'bg-[#F0B44C] text-[#1F1504]'
                    : isAns
                      ? 'bg-[#28C295]/25 text-[#28C295] border border-[#28C295]/45'
                      : 'bg-[#0D0F14] text-[#A1A6B4] border border-[#2E3342]'
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        {/* Question Prompt */}
        <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 space-y-2.5">
          {currentQ.audio_ja && (
            <button
              type="button"
              onClick={() => {
                playClick();
                speakJapanese(currentQ.audio_ja || '', 0.94);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[#28C295] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span className="font-my-heading">聴解 အသံဖွင့်နားထောင်မည်</span>
            </button>
          )}
          <p className="font-jp text-base sm:text-lg font-bold text-[#F5F2EC] leading-relaxed">
            {currentQ.q_ja}
          </p>
          <p className="font-my-body text-xs sm:text-sm text-[#A1A6B4]">
            {currentQ.q_my}
          </p>
          {showEnHints && (
            <div className="text-[11px] text-[#6E6C67] font-latin">
              Section: {currentQ.section.toUpperCase()}
            </div>
          )}
        </div>

        {/* Options */}
        <div className="space-y-2">
          {currentQ.options.map((opt, oi) => {
            const selected = answers[currentQ.id] === oi;
            return (
              <button
                key={oi}
                type="button"
                data-state={selected ? 'selected' : undefined}
                onClick={() => {
                  playClick();
                  setAnswers((prev) => ({ ...prev, [currentQ.id]: oi }));
                }}
                className="choice-tile w-full px-4 py-3 text-left flex items-center gap-3"
              >
                <span className="w-6 h-6 rounded-lg bg-[#0D0F14] text-xs font-bold font-latin text-[#F0B44C] flex items-center justify-center shrink-0">
                  {oi + 1}
                </span>
                <span className="font-jp text-sm text-[#F5F2EC]">{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Nav + Submit */}
        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            disabled={qIdx === 0}
            onClick={() => {
              playClick();
              setQIdx((i) => Math.max(0, i - 1));
            }}
            className="btn-tactile btn-neutral px-4 min-h-[44px] text-xs inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="font-my-heading">ရှေ့</span>
          </button>

          {qIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                playClick();
                setQIdx((i) => Math.min(questions.length - 1, i + 1));
              }}
              className="btn-tactile btn-jade px-5 min-h-[44px] text-xs inline-flex items-center gap-1"
            >
              <span className="font-my-heading">နောက်မေးခွန်း</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => finalizeExam(answers)}
              className="btn-tactile btn-gold px-5 min-h-[44px] text-xs inline-flex items-center gap-1.5"
            >
              <Award className="w-4 h-4" />
              <span className="font-my-heading">
                စာမေးပွဲအပ်နှံပြီး အမှတ်စစ်မည် ({answeredCount}/{questions.length})
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
