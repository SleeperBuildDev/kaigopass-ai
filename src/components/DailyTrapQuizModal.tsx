import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type { SSWQuestion } from '../data/questionsKaigo';
import { CORE_QUESTIONS } from '../data/questionBank';
import { speakJapanese, stopSpeaking } from '../lib/speech';
import { playClick, playLevelUp, unlockAudio } from '../lib/gameAudio';

export const DAILY_TRAP_STORAGE_KEY = 'kaigopass_daily_trap_v22';
const DAILY_QUESTION_COUNT = 5;
const DAILY_TIMER_SECONDS = 60;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export interface DailyTrapQuizModalProps {
  isOpen: boolean;
  lang: 'my' | 'en';
  questions?: SSWQuestion[];
  playerName?: string;
  onClose: () => void;
  onGameEvent: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
  onOpenFullExam?: () => void;
}

interface DailyTrapRecord {
  dateKey: string;
  bestScore: number;
  bestRank: 'S' | 'A' | 'B' | 'C';
  attempts: number;
}

interface RankMeta {
  grade: 'S' | 'A' | 'B' | 'C';
  label: string;
  accent: string;
  border: string;
  glow: string;
  badgeBg: string;
  headlineMy: string;
  headlineEn: string;
  bonusXp: number;
}

const SECTOR_META: Record<
  SSWQuestion['sector'],
  { labelMy: string; labelEn: string; accent: string; bg: string }
> = {
  kaigo_skills: {
    labelMy: 'ခိုင်းဂိုး ကျွမ်းကျင်မှု',
    labelEn: 'Kaigo Skills',
    accent: '#28C295',
    bg: 'rgba(40, 194, 149, 0.16)',
  },
  kaigo_japanese: {
    labelMy: 'ခိုင်းဂိုး ဂျပန်စာ',
    labelEn: 'Kaigo Japanese',
    accent: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.16)',
  },
  food_service: {
    labelMy: 'စားသောက်ဆိုင် HACCP',
    labelEn: 'Food Service HACCP',
    accent: '#F0B44C',
    bg: 'rgba(240, 180, 76, 0.16)',
  },
  food_mfg: {
    labelMy: 'အစားအစာထုတ်လုပ်ရေး',
    labelEn: 'Food Manufacturing',
    accent: '#FB923C',
    bg: 'rgba(251, 146, 60, 0.16)',
  },
  jft_hospitality: {
    labelMy: 'JFT နှင့် Keigo',
    labelEn: 'JFT & Keigo',
    accent: '#A78BFA',
    bg: 'rgba(167, 139, 250, 0.16)',
  },
};

function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Picks 5 deterministic, sector-balanced trap questions per calendar day.
 * Prefers CORE_QUESTIONS so every item has verified reading_ja, explanation_my, and key_terms.
 */
function pickDailyTrapQuestions(
  incomingPool: SSWQuestion[] | undefined,
  dateKey: string,
  roundOffset: number,
): SSWQuestion[] {
  const rng = createMulberry32(hashSeed(`kaigopass-daily-v22::${dateKey}::r${roundOffset}`));

  const coreValid = CORE_QUESTIONS.filter(
    (q) =>
      q &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      Boolean(q.question_ja) &&
      Boolean(q.question_my) &&
      Boolean(q.explanation_my),
  );
  const extraValid = (incomingPool || []).filter(
    (q) =>
      q &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      Boolean(q.question_ja) &&
      Boolean(q.question_my) &&
      Boolean(q.explanation_my),
  );
  const pool = coreValid.length >= DAILY_QUESTION_COUNT ? coreValid : extraValid;

  const bySector: Record<SSWQuestion['sector'], SSWQuestion[]> = {
    kaigo_skills: [],
    kaigo_japanese: [],
    food_service: [],
    food_mfg: [],
    jft_hospitality: [],
  };
  for (const q of pool) {
    if (bySector[q.sector]) {
      bySector[q.sector].push(q);
    }
  }

  // Balanced daily mix: 1 Kaigo Skills, 1 Kaigo Japanese, 1 Food HACCP, 1 JFT/Keigo, 1 Food Mfg
  const desiredOrder: SSWQuestion['sector'][] = [
    'kaigo_skills',
    'food_service',
    'jft_hospitality',
    'kaigo_japanese',
    'food_mfg',
  ];

  const picked: SSWQuestion[] = [];
  const usedIds = new Set<string>();

  for (const sec of desiredOrder) {
    const bucket = deterministicShuffle(bySector[sec], rng);
    const chosen = bucket.find((q) => !usedIds.has(q.id));
    if (chosen) {
      usedIds.add(chosen.id);
      picked.push(chosen);
    }
  }

  if (picked.length < DAILY_QUESTION_COUNT) {
    const fallback = deterministicShuffle(pool, rng);
    for (const q of fallback) {
      if (picked.length >= DAILY_QUESTION_COUNT) break;
      if (!usedIds.has(q.id)) {
        usedIds.add(q.id);
        picked.push(q);
      }
    }
  }

  return deterministicShuffle(picked.slice(0, DAILY_QUESTION_COUNT), rng);
}

function getRankMeta(correct: number, total: number): RankMeta {
  const ratio = total > 0 ? correct / total : 0;
  if (correct >= total && total > 0) {
    return {
      grade: 'S',
      label: 'S-RANK',
      accent: '#F0B44C',
      border: 'rgba(240, 180, 76, 0.65)',
      glow: 'rgba(240, 180, 76, 0.30)',
      badgeBg: 'rgba(240, 180, 76, 0.16)',
      headlineMy: 'အမှတ်ပြည့် အထူးချွန်ဆုံး — Prometric အသင့်ဖြစ်နေပါပြီ!',
      headlineEn: 'Perfect Sweep — Prometric Exam Ready!',
      bonusXp: 25,
    };
  }
  if (ratio >= 0.8) {
    return {
      grade: 'A',
      label: 'A-RANK',
      accent: '#28C295',
      border: 'rgba(40, 194, 149, 0.60)',
      glow: 'rgba(40, 194, 149, 0.28)',
      badgeBg: 'rgba(40, 194, 149, 0.16)',
      headlineMy: 'အလွန်ကောင်းမွန်ပါတယ် — တစ်ပုဒ်တည်းပဲ လိုတော့တယ်!',
      headlineEn: 'Excellent Precision — Just One Away!',
      bonusXp: 15,
    };
  }
  if (ratio >= 0.4) {
    return {
      grade: 'B',
      label: 'B-RANK',
      accent: '#38BDF8',
      border: 'rgba(56, 189, 248, 0.55)',
      glow: 'rgba(56, 189, 248, 0.24)',
      badgeBg: 'rgba(56, 189, 248, 0.16)',
      headlineMy: 'ကောင်းမွန်ပါတယ် — နေ့စဉ် ၆၀ စက္ကန့် ဆက်လေ့ကျင့်ပါ!',
      headlineEn: 'Solid Progress — Keep Practicing Daily!',
      bonusXp: 10,
    };
  }
  return {
    grade: 'C',
    label: 'C-RANK',
    accent: '#E5534B',
    border: 'rgba(229, 83, 75, 0.55)',
    glow: 'rgba(229, 83, 75, 0.22)',
    badgeBg: 'rgba(229, 83, 75, 0.16)',
    headlineMy: 'စတင်လေ့ကျင့်မှု ကောင်းပါတယ် — အဖြေမှန်များကို မှတ်ထားပါ!',
    headlineEn: 'Good Warmup — Review the Traps & Retry!',
    bonusXp: 10,
  };
}

function loadTodayRecord(dateKey: string): DailyTrapRecord | null {
  try {
    const raw = localStorage.getItem(DAILY_TRAP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyTrapRecord;
    if (parsed && parsed.dateKey === dateKey) return parsed;
    return null;
  } catch {
    return null;
  }
}

function saveTodayRecord(dateKey: string, score: number, grade: 'S' | 'A' | 'B' | 'C'): DailyTrapRecord {
  const prev = loadTodayRecord(dateKey);
  const rankOrder: Record<'S' | 'A' | 'B' | 'C', number> = { S: 4, A: 3, B: 2, C: 1 };
  const bestRank =
    prev && rankOrder[prev.bestRank] > rankOrder[grade] ? prev.bestRank : grade;
  const next: DailyTrapRecord = {
    dateKey,
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    bestRank,
    attempts: (prev?.attempts ?? 0) + 1,
  };
  try {
    localStorage.setItem(DAILY_TRAP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function formatSecClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCenteredWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + idx * lineHeight);
  });
}

async function exportScoreCardCanvasPng(params: {
  dateKey: string;
  score: number;
  total: number;
  timeUsedSec: number;
  xpEarned: number;
  results: Array<'correct' | 'wrong' | 'timeout'>;
  rank: RankMeta;
  playerName: string;
  isMy: boolean;
}): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // proceed with available fonts
  }

  const W = 900;
  const H = 1180;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // 1. Dark Kyoto studio background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#0C1018');
  bgGrad.addColorStop(0.5, '#141926');
  bgGrad.addColorStop(1, '#0C141A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle emerald & gold ambient glows
  const glow1 = ctx.createRadialGradient(160, 180, 20, 160, 180, 420);
  glow1.addColorStop(0, 'rgba(40, 194, 149, 0.22)');
  glow1.addColorStop(1, 'rgba(40, 194, 149, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W - 140, H - 200, 20, W - 140, H - 200, 440);
  glow2.addColorStop(0, 'rgba(240, 180, 76, 0.20)');
  glow2.addColorStop(1, 'rgba(240, 180, 76, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // 2. Outer Kyoto frame
  const frameGrad = ctx.createLinearGradient(44, 44, W - 44, H - 44);
  frameGrad.addColorStop(0, '#28C295');
  frameGrad.addColorStop(0.5, '#F0B44C');
  frameGrad.addColorStop(1, '#28C295');
  drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 40);
  ctx.fillStyle = 'rgba(22, 26, 37, 0.88)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = frameGrad;
  ctx.stroke();

  // Inner hairline border
  drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 30);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(245, 242, 236, 0.09)';
  ctx.stroke();

  // 3. Header pill + Date
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  drawRoundedRect(ctx, W / 2 - 220, 94, 440, 50, 25);
  ctx.fillStyle = 'rgba(40, 194, 149, 0.14)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(40, 194, 149, 0.45)';
  ctx.stroke();

  ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#6EE7C8';
  ctx.fillText('KAIGOPASS AI  |  DAILY 60s QUIZ', W / 2, 119);

  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#A1A6B4';
  ctx.fillText(params.dateKey.replace(/-/g, '.'), W / 2, 178);

  // 4. Rank Medal Circle
  const medalY = 350;
  const medalGlow = ctx.createRadialGradient(W / 2, medalY, 24, W / 2, medalY, 155);
  medalGlow.addColorStop(0, params.rank.glow);
  medalGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = medalGlow;
  ctx.beginPath();
  ctx.arc(W / 2, medalY, 155, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(W / 2, medalY, 108, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1018';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = params.rank.accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, medalY, 94, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(245, 242, 236, 0.18)';
  ctx.stroke();

  ctx.font = '900 112px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = params.rank.accent;
  ctx.fillText(params.rank.grade, W / 2, medalY + 6);

  // Rank pill under circle
  drawRoundedRect(ctx, W / 2 - 96, 480, 192, 44, 22);
  ctx.fillStyle = params.rank.badgeBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = params.rank.border;
  ctx.stroke();

  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = params.rank.accent;
  ctx.fillText(params.rank.label, W / 2, 503);

  // 5. Big Score Readout
  const pct = Math.round((params.score / Math.max(1, params.total)) * 100);
  ctx.font = '900 84px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F5F2EC';
  ctx.fillText(`${params.score} / ${params.total}`, W / 2, 594);

  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#6EE7C8';
  ctx.fillText(`${pct}% ACCURACY`, W / 2, 650);

  // 6. 5-Dot Question Breakdown Row
  const dotY = 720;
  const dotSpacing = 74;
  const dotStartX = W / 2 - ((params.total - 1) * dotSpacing) / 2;
  for (let i = 0; i < params.total; i += 1) {
    const cx = dotStartX + i * dotSpacing;
    const st = params.results[i] ?? 'timeout';
    const isOk = st === 'correct';
    ctx.beginPath();
    ctx.arc(cx, dotY, 24, 0, Math.PI * 2);
    ctx.fillStyle = isOk ? 'rgba(40, 194, 149, 0.20)' : 'rgba(229, 83, 75, 0.20)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isOk ? '#28C295' : '#E5534B';
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isOk ? '#6EE7C8' : '#FCA5A5';
    ctx.beginPath();
    if (isOk) {
      ctx.moveTo(cx - 9, dotY + 1);
      ctx.lineTo(cx - 2, dotY + 8);
      ctx.lineTo(cx + 10, dotY - 7);
    } else {
      ctx.moveTo(cx - 7, dotY - 7);
      ctx.lineTo(cx + 7, dotY + 7);
      ctx.moveTo(cx + 7, dotY - 7);
      ctx.lineTo(cx - 7, dotY + 7);
    }
    ctx.stroke();
  }

  // 7. Stat Boxes (Time Used + XP Earned)
  const boxY = 782;
  const boxW = 340;
  const boxH = 104;
  const gap = 28;
  const leftBoxX = W / 2 - boxW - gap / 2;
  const rightBoxX = W / 2 + gap / 2;

  drawRoundedRect(ctx, leftBoxX, boxY, boxW, boxH, 22);
  ctx.fillStyle = '#0D1018';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(245, 242, 236, 0.1)';
  ctx.stroke();

  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#A1A6B4';
  ctx.fillText('TIME USED', leftBoxX + boxW / 2, boxY + 34);
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F5F2EC';
  ctx.fillText(`${params.timeUsedSec}s / 60s`, leftBoxX + boxW / 2, boxY + 72);

  drawRoundedRect(ctx, rightBoxX, boxY, boxW, boxH, 22);
  ctx.fillStyle = '#0D1018';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(40, 194, 149, 0.35)';
  ctx.stroke();

  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#6EE7C8';
  ctx.fillText('XP EARNED', rightBoxX + boxW / 2, boxY + 34);
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F0B44C';
  ctx.fillText(`+${params.xpEarned} XP`, rightBoxX + boxW / 2, boxY + 72);

  // 8. Congratulatory Headline
  ctx.font = params.isMy
    ? '700 25px "MM Sanpya", "MM Padauk", sans-serif'
    : '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F5F2EC';
  drawCenteredWrappedText(
    ctx,
    (params.isMy ? params.rank.headlineMy : params.rank.headlineEn).normalize('NFC'),
    W / 2,
    942,
    W - 180,
    40,
  );

  // 9. Footer Brand Badge
  drawRoundedRect(ctx, 110, 1020, W - 220, 84, 24);
  ctx.fillStyle = 'rgba(240, 180, 76, 0.10)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(240, 180, 76, 0.40)';
  ctx.stroke();

  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#F0B44C';
  ctx.fillText('Kaigopassai.com', W / 2, 1052);

  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#A1A6B4';
  const cleanName = params.playerName.normalize('NFC').slice(0, 26);
  ctx.fillText(
    `${cleanName}  |  JLPT N5-N1  |  SSW CBT  |  AI Keigo`,
    W / 2,
    1083,
  );

  const fileName = `kaigopass-daily-quiz-${params.dateKey}.png`;
  return new Promise<boolean>((resolve) => {
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        resolve(true);
      }, 'image/png');
    } else {
      try {
        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        resolve(true);
      } catch {
        resolve(false);
      }
    }
  });
}

export const DailyTrapQuizModal: React.FC<DailyTrapQuizModalProps> = ({
  isOpen,
  lang,
  questions,
  playerName,
  onClose,
  onGameEvent,
  onOpenFullExam,
}) => {
  const isMy = lang === 'my';
  const dateKey = useMemo(() => getTodayDateKey(), []);
  const [roundOffset, setRoundOffset] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [results, setResults] = useState<Array<'correct' | 'wrong' | 'timeout'>>([]);
  const [timeLeftSec, setTimeLeftSec] = useState<number>(DAILY_TIMER_SECONDS);
  const [finished, setFinished] = useState(false);
  const [showReading, setShowReading] = useState(true);
  const [xpEarned, setXpEarned] = useState(0);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [pngNotice, setPngNotice] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [todayBest, setTodayBest] = useState<DailyTrapRecord | null>(() => loadTodayRecord(dateKey));
  const finishedAwardedRef = useRef(false);

  const dailyQuestions = useMemo(
    () => pickDailyTrapQuestions(questions, dateKey, roundOffset),
    [questions, dateKey, roundOffset],
  );

  const currentQuestion = dailyQuestions[qIdx] ?? null;
  const isRevealed = selectedIdx !== null;

  // Reset cleanly whenever modal opens
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      return;
    }
    setQIdx(0);
    setSelectedIdx(null);
    setResults([]);
    setTimeLeftSec(DAILY_TIMER_SECONDS);
    setFinished(false);
    setXpEarned(0);
    setCopiedNotice(false);
    setPngNotice(false);
    setTodayBest(loadTodayRecord(dateKey));
    finishedAwardedRef.current = false;
  }, [isOpen, dateKey, roundOffset]);

  // Escape closes cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeaking();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const finishQuiz = useCallback(
    (finalResults: Array<'correct' | 'wrong' | 'timeout'>, currentXpEarned: number) => {
      stopSpeaking();
      const padded: Array<'correct' | 'wrong' | 'timeout'> = [...finalResults];
      while (padded.length < dailyQuestions.length) {
        padded.push('timeout');
      }
      setResults(padded);
      setFinished(true);

      if (!finishedAwardedRef.current) {
        finishedAwardedRef.current = true;
        const correctCount = padded.filter((r) => r === 'correct').length;
        const rankMeta = getRankMeta(correctCount, dailyQuestions.length);
        const totalXp = currentXpEarned + rankMeta.bonusXp;
        setXpEarned(totalXp);
        const saved = saveTodayRecord(dateKey, correctCount, rankMeta.grade);
        setTodayBest(saved);
        playLevelUp();
        onGameEvent(correctCount >= 4 ? 'levelup' : 'correct', rankMeta.bonusXp);
      }
    },
    [dailyQuestions.length, dateKey, onGameEvent],
  );

  // 60-second countdown timer (ticks actively while answering, pauses cleanly while reading explanation)
  useEffect(() => {
    if (!isOpen || finished || isRevealed) return;
    if (timeLeftSec <= 0) {
      finishQuiz(results, xpEarned);
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, finished, isRevealed, timeLeftSec, results, xpEarned, finishQuiz]);

  // Trigger completion if timer hits 0
  useEffect(() => {
    if (isOpen && !finished && timeLeftSec <= 0) {
      finishQuiz(results, xpEarned);
    }
  }, [isOpen, finished, timeLeftSec, results, xpEarned, finishQuiz]);

  const handleSelectOption = (idx: number) => {
    if (!currentQuestion || isRevealed || finished) return;
    unlockAudio();
    setSelectedIdx(idx);
    const isCorrect = idx === currentQuestion.correctIndex;
    const nextResults: Array<'correct' | 'wrong' | 'timeout'> = [
      ...results,
      isCorrect ? 'correct' : 'wrong',
    ];
    setResults(nextResults);
    if (isCorrect) {
      setXpEarned((prev) => prev + 15);
      onGameEvent('correct', 15, 'answer');
    } else {
      onGameEvent('wrong', 0, 'answer');
    }
  };

  const handleNext = () => {
    playClick();
    stopSpeaking();
    if (qIdx + 1 >= dailyQuestions.length) {
      finishQuiz(results, xpEarned);
      return;
    }
    setQIdx((prev) => prev + 1);
    setSelectedIdx(null);
  };

  const handleReplayBonus = () => {
    playClick();
    setRoundOffset((prev) => prev + 1);
  };

  const correctCount = results.filter((r) => r === 'correct').length;
  const totalCount = dailyQuestions.length || DAILY_QUESTION_COUNT;
  const pct = Math.round((correctCount / Math.max(1, totalCount)) * 100);
  const rankMeta = getRankMeta(correctCount, totalCount);
  const timeUsedSec = Math.max(1, DAILY_TIMER_SECONDS - timeLeftSec);
  const timerPct = Math.max(0, Math.min(100, (timeLeftSec / DAILY_TIMER_SECONDS) * 100));

  const handleDownloadPng = async () => {
    if (exportingPng) return;
    playClick();
    setExportingPng(true);
    try {
      const ok = await exportScoreCardCanvasPng({
        dateKey,
        score: correctCount,
        total: totalCount,
        timeUsedSec,
        xpEarned,
        results,
        rank: rankMeta,
        playerName: playerName || (isMy ? 'ကျိုတို ကျောင်းသား' : 'Kyoto Learner'),
        isMy,
      });
      if (ok) {
        setPngNotice(true);
        window.setTimeout(() => setPngNotice(false), 2600);
      }
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyShareText = async () => {
    playClick();
    const marks = Array.from({ length: totalCount }, (_, i) =>
      results[i] === 'correct' ? '[O]' : '[X]',
    ).join('');
    const shareText = (
      isMy
        ? [
            `KaigoPass AI — နေ့စဉ် 60s Trap Quiz (${dateKey})`,
            `ရမှတ်: ${correctCount}/${totalCount} (${pct}%) | အဆင့်: ${rankMeta.label} | အချိန်: ${timeUsedSec}s | +${xpEarned} XP`,
            marks,
            `ဂျပန် SSW (Kaigo / Food / JFT) နှင့် JLPT N5–N1 ကို အခမဲ့လေ့ကျင့်ကြည့်ပါ — Google မှာ "KaigoPass AI" ရှာပါ (Kaigopassai.com)`,
          ].join('\n')
        : [
            `KaigoPass AI — Daily 60s Trap Quiz (${dateKey})`,
            `Score: ${correctCount}/${totalCount} (${pct}%) | Rank: ${rankMeta.label} | Time: ${timeUsedSec}s | +${xpEarned} XP`,
            marks,
            `Practice Japan SSW (Kaigo / Food / JFT) & JLPT N5-N1 free — Search "KaigoPass AI" on Google (Kaigopassai.com)`,
          ].join('\n')
    ).normalize('NFC');

    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2600);
    }
  };

  if (!isOpen) return null;

  const sectorInfo = currentQuestion
    ? SECTOR_META[currentQuestion.sector]
    : SECTOR_META.kaigo_skills;
  const isUrgent = timeLeftSec <= 12;
  const isWarning = timeLeftSec <= 25 && !isUrgent;

  return (
    <div
      data-testid="daily-trap-quiz-modal"
      className="fixed inset-0 z-[58] bg-black/82 sm:backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopSpeaking();
          onClose();
        }
      }}
    >
      <div className="feedback-drawer-enter w-full max-w-[440px] max-h-[95dvh] rounded-t-[28px] sm:rounded-[28px] bg-[#141720] border border-[#28C295]/30 shadow-[0_24px_70px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="shrink-0 px-4 pt-3.5 pb-2.5 bg-[#11141C] border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#28C295]/25 to-[#F0B44C]/25 border border-[#F0B44C]/40 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.4} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2
                  className={`text-[13px] sm:text-sm font-extrabold text-[#F5F2EC] truncate ${
                    isMy ? 'font-my-heading' : 'font-latin'
                  }`}
                >
                  {isMy ? 'နေ့စဉ် 60s Trap Quiz' : 'Daily 60s Trap Quiz'}
                </h2>
                <span className="px-1.5 py-0.5 rounded-md bg-[#28C295]/18 text-[#6EE7C8] text-[9px] font-extrabold font-latin shrink-0">
                  FREE
                </span>
              </div>
              <p className="text-[10px] font-latin text-[#A1A6B4] truncate">
                {dateKey.replace(/-/g, '.')} {roundOffset > 0 ? `| Bonus #${roundOffset + 1}` : '| 5 Prometric Traps'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!finished && (
              <div
                data-testid="daily-quiz-timer"
                className={`h-8 px-2.5 rounded-xl border flex items-center gap-1 text-xs font-extrabold font-latin transition ${
                  isUrgent
                    ? 'bg-[#2D151B] border-[#E5534B]/70 text-[#FCA5A5]'
                    : isWarning
                      ? 'bg-[#2B2212] border-[#F0B44C]/60 text-[#F0B44C]'
                      : 'bg-[#132A23] border-[#28C295]/50 text-[#6EE7C8]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                <span>{formatSecClock(timeLeftSec)}</span>
              </div>
            )}
            <button
              type="button"
              data-testid="daily-quiz-close"
              onClick={() => {
                playClick();
                stopSpeaking();
                onClose();
              }}
              aria-label="Close Daily Trap Quiz"
              className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={2.3} />
            </button>
          </div>
        </div>

        {/* 60-Second Countdown Bar + 5-Question Dot Track */}
        {!finished && (
          <div className="shrink-0 bg-[#11141C] px-4 pb-2.5 space-y-2">
            <div className="h-1.5 w-full rounded-full bg-[#0A0C12] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 progress-sheen"
                style={{
                  width: `${timerPct}%`,
                  background: isUrgent
                    ? '#E5534B'
                    : isWarning
                      ? '#F0B44C'
                      : 'linear-gradient(90deg, #28C295 0%, #F0B44C 100%)',
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalCount }, (_, idx) => {
                  const res = results[idx];
                  const isCurrent = idx === qIdx;
                  return (
                    <span
                      key={idx}
                      className={`h-2 rounded-full transition-all ${
                        res === 'correct'
                          ? 'w-5 bg-[#28C295]'
                          : res === 'wrong' || res === 'timeout'
                            ? 'w-5 bg-[#E5534B]'
                            : isCurrent
                              ? 'w-7 bg-[#F0B44C]'
                              : 'w-2.5 bg-[#2A2F3F]'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-extrabold font-latin text-[#A1A6B4]">
                Q {qIdx + 1} / {totalCount}
                {xpEarned > 0 && (
                  <span className="ml-2 text-[#28C295]">+{xpEarned} XP</span>
                )}
              </span>
            </div>
          </div>
        )}

        {/* ===== ACTIVE QUIZ BODY ===== */}
        {!finished && currentQuestion && (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-2.5 space-y-2.5">
              {/* Sector Badge + Furigana Toggle + Japanese TTS Speaker */}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    isMy ? 'font-my-heading' : 'font-latin'
                  }`}
                  style={{
                    backgroundColor: sectorInfo.bg,
                    color: sectorInfo.accent,
                  }}
                >
                  <Sparkles className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                  <span>{isMy ? sectorInfo.labelMy : sectorInfo.labelEn}</span>
                </span>

                <div className="flex items-center gap-1.5">
                  {currentQuestion.reading_ja && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setShowReading((prev) => !prev);
                      }}
                      className="h-7 px-2 rounded-lg bg-[#1E2230] hover:bg-[#272C3D] border border-white/8 text-[10px] font-bold text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center gap-1 cursor-pointer transition"
                      title={showReading ? 'Hide reading' : 'Show reading'}
                    >
                      {showReading ? (
                        <EyeOff className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                      ) : (
                        <Eye className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                      )}
                      <span className="font-jp">かな</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="daily-quiz-speak-btn"
                    onClick={() => {
                      unlockAudio();
                      speakJapanese(currentQuestion.question_ja, 0.9);
                    }}
                    className="h-7 px-2.5 rounded-lg bg-[#1C2634] hover:bg-[#243245] border border-[#38BDF8]/40 text-[11px] font-bold text-[#7DD3FC] flex items-center gap-1 cursor-pointer transition"
                    aria-label="Listen to Japanese question"
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                    <span className="font-latin">JP</span>
                  </button>
                </div>
              </div>

              {/* Question Prompt Box */}
              <div className="rounded-2xl bg-[#0D0F16] border border-white/8 p-3 space-y-1">
                <p className="font-jp text-[14px] sm:text-[15px] font-bold text-[#F5F2EC] leading-snug">
                  {currentQuestion.question_ja}
                </p>
                {showReading && currentQuestion.reading_ja && (
                  <p className="font-jp text-[10.5px] text-[#F0B44C]/90 leading-snug">
                    {currentQuestion.reading_ja}
                  </p>
                )}
                <p
                  className={`text-[12.5px] sm:text-[13px] text-[#D9DFEC] pt-0.5 ${
                    isMy ? 'font-my-body' : 'leading-relaxed'
                  }`}
                >
                  {currentQuestion.question_my}
                </p>
              </div>

              {/* 4 Tactile Choice Tiles */}
              <div className="space-y-1.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isCorrectOpt = idx === currentQuestion.correctIndex;
                  const isSelectedOpt = idx === selectedIdx;
                  const tileState = isRevealed
                    ? isCorrectOpt
                      ? 'correct'
                      : isSelectedOpt
                        ? 'wrong'
                        : undefined
                    : undefined;

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isRevealed}
                      data-testid={`daily-quiz-opt-${idx}`}
                      data-state={tileState}
                      onClick={() => handleSelectOption(idx)}
                      className="choice-tile !min-h-[46px] w-full text-left px-3 py-2 flex items-start gap-2.5"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg text-[11px] font-extrabold font-latin flex items-center justify-center shrink-0 mt-0.5 ${
                          tileState === 'correct'
                            ? 'bg-[#28C295] text-[#071D15]'
                            : tileState === 'wrong'
                              ? 'bg-[#E5534B] text-[#FFF8F7]'
                              : 'bg-[#242836] text-[#F0B44C]'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-jp text-[12.5px] font-bold text-[#F5F2EC] leading-snug">
                          {opt.ja}
                        </p>
                        <p className="text-[11.5px] text-[#B4BAC8] font-my-body leading-snug">
                          {opt.my}
                        </p>
                      </div>
                      {tileState === 'correct' && (
                        <CheckCircle2
                          className="w-4.5 h-4.5 text-[#28C295] shrink-0 mt-0.5"
                          strokeWidth={2.5}
                        />
                      )}
                      {tileState === 'wrong' && (
                        <XCircle
                          className="w-4.5 h-4.5 text-[#E5534B] shrink-0 mt-0.5"
                          strokeWidth={2.5}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Burmese Trap Explanation Drawer */}
              {isRevealed && (
                <div
                  data-testid="daily-quiz-explanation"
                  className={`rounded-2xl p-3.5 border space-y-2 ${
                    selectedIdx === currentQuestion.correctIndex
                      ? 'bg-[#112720] border-[#28C295]/50'
                      : 'bg-[#28151A] border-[#E5534B]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {selectedIdx === currentQuestion.correctIndex ? (
                        <CheckCircle2 className="w-4 h-4 text-[#28C295] shrink-0" strokeWidth={2.5} />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#E5534B] shrink-0" strokeWidth={2.5} />
                      )}
                      <span
                        className={`text-xs font-extrabold ${
                          selectedIdx === currentQuestion.correctIndex
                            ? 'text-[#6EE7C8]'
                            : 'text-[#FCA5A5]'
                        } ${isMy ? 'font-my-heading' : 'font-latin'}`}
                      >
                        {selectedIdx === currentQuestion.correctIndex
                          ? isMy
                            ? 'မှန်ကန်ပါတယ်! (+15 XP)'
                            : 'Correct! (+15 XP)'
                          : isMy
                            ? `ထောင်ချောက်မိသွားပြီ — အဖြေမှန် (${OPTION_LETTERS[currentQuestion.correctIndex]})`
                            : `Trap Spotted — Correct Answer (${OPTION_LETTERS[currentQuestion.correctIndex]})`}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold font-latin text-[#A1A6B4]">
                      {isMy ? 'အချိန်ခဏရပ်' : 'Timer Paused'}
                    </span>
                  </div>

                  <p className="text-[12.5px] text-[#EDF1F8] font-my-body">
                    {currentQuestion.explanation_my}
                  </p>

                  {currentQuestion.key_terms && currentQuestion.key_terms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {currentQuestion.key_terms.slice(0, 3).map((kt) => (
                        <button
                          key={kt.kanji}
                          type="button"
                          onClick={() => {
                            unlockAudio();
                            speakJapanese(kt.kanji, 0.86);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0D0F16]/85 border border-white/10 text-[11px] cursor-pointer hover:border-[#F0B44C]/45 transition"
                        >
                          <Volume2 className="w-3 h-3 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
                          <span className="font-jp font-bold text-[#F5F2EC]">{kt.kanji}</span>
                          <span className="text-[#A1A6B4] font-my-body">({kt.my})</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Bottom Action Bar */}
            <div className="shrink-0 px-4 py-3 bg-[#11141C] border-t border-white/8 safe-bottom">
              {isRevealed ? (
                <button
                  type="button"
                  data-testid="daily-quiz-next-btn"
                  onClick={handleNext}
                  className={`btn-tactile ${
                    qIdx + 1 >= totalCount ? 'btn-gold' : 'btn-jade'
                  } w-full min-h-[48px] rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2`}
                >
                  <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                    {qIdx + 1 >= totalCount
                      ? isMy
                        ? 'ရလဒ်ကတ် ကြည့်မည်'
                        : 'View Shareable Score Card'
                      : isMy
                        ? `နောက်မေးခွန်း (${qIdx + 2}/${totalCount})`
                        : `Next Trap (${qIdx + 2}/${totalCount})`}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2.5} />
                </button>
              ) : (
                <div className="flex items-center justify-between text-[11px] text-[#A1A6B4]">
                  <span className={isMy ? 'font-my-body' : 'font-latin'}>
                    {isMy
                      ? 'အဖြေတစ်ခုကို နှိပ်ရွေးပါ — အကောင့်မလိုဘဲ XP ရမည်'
                      : 'Tap an answer — earn instant XP, zero login needed'}
                  </span>
                  {todayBest && (
                    <span className="font-latin font-bold text-[#F0B44C] shrink-0 ml-2">
                      Best: {todayBest.bestScore}/{totalCount}
                    </span>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* ===== SHAREABLE SCORE CARD SCREEN ===== */}
        {finished && (
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 safe-bottom">
            {/* Official Dark-Gold Shareable Result Card */}
            <div
              data-testid="daily-quiz-scorecard"
              className="relative rounded-[24px] p-4 sm:p-5 overflow-hidden border shadow-2xl"
              style={{
                background:
                  'radial-gradient(circle at 15% 15%, rgba(40, 194, 149, 0.22), transparent 52%), radial-gradient(circle at 88% 88%, rgba(240, 180, 76, 0.20), transparent 55%), #0E121B',
                borderColor: rankMeta.border,
              }}
            >
              {/* Card Top Row */}
              <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold font-latin">
                <span className="px-2.5 py-1 rounded-full bg-[#28C295]/16 border border-[#28C295]/40 text-[#6EE7C8]">
                  DAILY 60s TRAP QUIZ
                </span>
                <span className="text-[#A1A6B4]">{dateKey.replace(/-/g, '.')}</span>
              </div>

              {/* Center Rank Emblem + Score */}
              <div className="mt-4 flex flex-col items-center text-center">
                <div
                  className="w-20 h-20 rounded-full bg-[#0A0D14] border-[3px] flex flex-col items-center justify-center shadow-xl"
                  style={{
                    borderColor: rankMeta.accent,
                    boxShadow: `0 0 32px ${rankMeta.glow}`,
                  }}
                >
                  {rankMeta.grade === 'S' ? (
                    <Trophy
                      className="w-4 h-4 mb-0.5"
                      style={{ color: rankMeta.accent }}
                      strokeWidth={2.4}
                    />
                  ) : (
                    <Award
                      className="w-4 h-4 mb-0.5"
                      style={{ color: rankMeta.accent }}
                      strokeWidth={2.4}
                    />
                  )}
                  <span
                    className="text-3xl font-black font-latin leading-none"
                    style={{ color: rankMeta.accent }}
                  >
                    {rankMeta.grade}
                  </span>
                </div>

                <span
                  className="mt-2.5 px-3 py-0.5 rounded-full text-[11px] font-extrabold font-latin border"
                  style={{
                    color: rankMeta.accent,
                    backgroundColor: rankMeta.badgeBg,
                    borderColor: rankMeta.border,
                  }}
                >
                  {rankMeta.label}
                </span>

                <div className="mt-2 flex items-baseline justify-center gap-2">
                  <span
                    data-testid="daily-quiz-final-score"
                    className="text-4xl font-black font-latin text-[#F5F2EC]"
                  >
                    {correctCount}/{totalCount}
                  </span>
                  <span className="text-sm font-extrabold font-latin text-[#28C295]">
                    {pct}%
                  </span>
                </div>

                <p
                  className={`mt-1.5 text-xs sm:text-[13px] font-bold text-[#E6EBF5] max-w-[300px] ${
                    isMy ? 'font-my-heading' : 'font-latin'
                  }`}
                >
                  {isMy ? rankMeta.headlineMy : rankMeta.headlineEn}
                </p>
              </div>

              {/* 5-Question Dot Strip */}
              <div className="mt-3.5 flex items-center justify-center gap-2">
                {Array.from({ length: totalCount }, (_, i) => {
                  const ok = results[i] === 'correct';
                  return (
                    <div
                      key={i}
                      className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                        ok
                          ? 'bg-[#28C295]/18 border-[#28C295]/65 text-[#6EE7C8]'
                          : 'bg-[#E5534B]/18 border-[#E5534B]/65 text-[#FCA5A5]'
                      }`}
                    >
                      {ok ? (
                        <Check className="w-4 h-4" strokeWidth={2.8} />
                      ) : (
                        <X className="w-4 h-4" strokeWidth={2.8} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Stats Row */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#0A0D14]/90 border border-white/8 px-3 py-2 text-center">
                  <div className="text-[10px] font-bold font-latin text-[#A1A6B4]">
                    {isMy ? 'ကြာချိန်' : 'TIME USED'}
                  </div>
                  <div className="text-sm font-extrabold font-latin text-[#F5F2EC] mt-0.5">
                    {timeUsedSec}s / 60s
                  </div>
                </div>
                <div className="rounded-xl bg-[#0A0D14]/90 border border-[#28C295]/30 px-3 py-2 text-center">
                  <div className="text-[10px] font-bold font-latin text-[#6EE7C8]">
                    XP REWARD
                  </div>
                  <div className="text-sm font-extrabold font-latin text-[#F0B44C] mt-0.5">
                    +{xpEarned} XP
                  </div>
                </div>
              </div>

              {/* Kaigopassai.com Official Badge */}
              <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold font-latin text-[#F0B44C]">
                  Kaigopassai.com
                </span>
                <span className="font-latin text-[#A1A6B4] text-[10px]">
                  JLPT N5–N1 · SSW CBT · AI Keigo
                </span>
              </div>
            </div>

            {/* 2 Primary Share Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="daily-quiz-download-png"
                disabled={exportingPng}
                onClick={() => void handleDownloadPng()}
                className="btn-tactile btn-gold w-full min-h-[48px] px-3.5 rounded-2xl text-xs sm:text-[13px] font-extrabold flex items-center justify-center gap-2"
              >
                {pngNotice ? (
                  <Check className="w-4 h-4 shrink-0" strokeWidth={2.6} />
                ) : (
                  <Download className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                )}
                <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                  {pngNotice
                    ? isMy
                      ? 'PNG သိမ်းပြီး!'
                      : 'PNG Saved!'
                    : isMy
                      ? 'ရလဒ်ကတ် PNG သိမ်းမည်'
                      : 'Download Card PNG'}
                </span>
              </button>

              <button
                type="button"
                data-testid="daily-quiz-copy-text"
                onClick={() => void handleCopyShareText()}
                className="btn-tactile btn-jade w-full min-h-[48px] px-3.5 rounded-2xl text-xs sm:text-[13px] font-extrabold flex items-center justify-center gap-2"
              >
                {copiedNotice ? (
                  <Check className="w-4 h-4 shrink-0" strokeWidth={2.6} />
                ) : (
                  <Copy className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                )}
                <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                  {copiedNotice
                    ? isMy
                      ? 'ကူးယူပြီးပါပြီ!'
                      : 'Score Copied!'
                    : isMy
                      ? 'ရလဒ်စာသား ကူးယူမည်'
                      : 'Copy Score Text'}
                </span>
              </button>
            </div>

            {/* Secondary Action Row: Bonus Round + Full Exam Hall */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="daily-quiz-bonus-btn"
                onClick={handleReplayBonus}
                className="flex-1 h-11 px-3 rounded-xl bg-[#202432] hover:bg-[#2A2F40] border border-white/10 text-xs font-bold text-[#F5F2EC] flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#28C295] shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                  {isMy ? 'နောက်ထပ် ၅ ပုဒ် စမ်းမည်' : 'Next 5 Traps'}
                </span>
              </button>

              {onOpenFullExam && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onClose();
                    onOpenFullExam();
                  }}
                  className="flex-1 h-11 px-3 rounded-xl bg-[#1D1B28] hover:bg-[#272436] border border-[#F0B44C]/35 text-xs font-bold text-[#F0B44C] flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                    {isMy ? 'CBT စာမေးပွဲခန်းမ' : 'Full CBT Exam'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
