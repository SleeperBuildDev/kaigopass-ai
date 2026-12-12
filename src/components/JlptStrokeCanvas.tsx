import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Undo2,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import type { KanjiStrokeSpec } from '../data/jlptTypes';
import {
  audioKey,
  getJlptAudioState,
  playJlptBurmese,
  playJlptJapanese,
  subscribeJlptAudioState,
  unlockJlptAudio,
  type JlptAudioState,
} from '../lib/jlptAudio';
import { playClick, playCorrect, playWrong } from '../lib/gameAudio';

export interface StrokeCanvasGradeSummary {
  score: number;
  passed: boolean;
  feedback_my: string;
  feedback_en: string;
  countDiff: number;
  reversedStrokes: number[];
  weakStrokes: number[];
}

export interface JlptStrokeCanvasProps {
  spec: KanjiStrokeSpec;
  onGraded?: (score: number, passed: boolean) => void;
  onGradeSummary?: (summary: StrokeCanvasGradeSummary | null) => void;
  onStrokeCountChange?: (count: number, expectedCount: number) => void;
  gradeSignal?: number;
  clearSignal?: number;
  showEnHints?: boolean;
  alreadyPassed?: boolean;
  compact?: boolean;
  hideGradeButton?: boolean;
  activePackId?: string;
}

type Pt = [number, number];

interface StrokeGradeDetail {
  index: number;
  score: number;
  reversed: boolean;
  offPosition: boolean;
}

interface CanvasGradeResult {
  score: number;
  passed: boolean;
  countDiff: number;
  reversedStrokes: number[];
  weakStrokes: number[];
  details: StrokeGradeDetail[];
  feedback_my: string;
  feedback_en: string;
}

const PASS_THRESHOLD = 68;
const RESAMPLE_POINTS = 20;
const CANVAS_PAD = 0.08;

function dist(a: Pt, b: Pt): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

function polylineLength(pts: Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) {
    len += dist(pts[i - 1], pts[i]);
  }
  return len;
}

function resamplePolyline(pts: Pt[], count: number): Pt[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) {
    return Array.from({ length: count }, () => [pts[0][0], pts[0][1]] as Pt);
  }
  const total = polylineLength(pts);
  if (total < 1e-4) {
    return Array.from({ length: count }, () => [pts[0][0], pts[0][1]] as Pt);
  }
  const out: Pt[] = [[pts[0][0], pts[0][1]]];
  const step = total / (count - 1);
  let target = step;
  let accum = 0;
  let idx = 1;

  while (out.length < count - 1 && idx < pts.length) {
    const segLen = dist(pts[idx - 1], pts[idx]);
    if (accum + segLen >= target && segLen > 1e-6) {
      const ratio = (target - accum) / segLen;
      out.push([
        pts[idx - 1][0] + (pts[idx][0] - pts[idx - 1][0]) * ratio,
        pts[idx - 1][1] + (pts[idx][1] - pts[idx - 1][1]) * ratio,
      ]);
      target += step;
    } else {
      accum += segLen;
      idx += 1;
    }
  }
  while (out.length < count) {
    const last = pts[pts.length - 1];
    out.push([last[0], last[1]]);
  }
  return out;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function directionCosine(refPts: Pt[], userPts: Pt[]): number {
  const rStart = refPts[0];
  const rEnd = refPts[refPts.length - 1];
  const uStart = userPts[0];
  const uEnd = userPts[userPts.length - 1];

  const rdx = rEnd[0] - rStart[0];
  const rdy = rEnd[1] - rStart[1];
  const rMag = Math.hypot(rdx, rdy);

  const udx = uEnd[0] - uStart[0];
  const udy = uEnd[1] - uStart[1];
  const uMag = Math.hypot(udx, udy);

  // For looped or curved strokes where start and end are close, compare tangent chords
  if (rMag < 0.08 || uMag < 0.05) {
    const mid = Math.floor(refPts.length / 2);
    const segCos = (a1: Pt, a2: Pt, b1: Pt, b2: Pt): number => {
      const m1 = Math.hypot(a2[0] - a1[0], a2[1] - a1[1]);
      const m2 = Math.hypot(b2[0] - b1[0], b2[1] - b1[1]);
      if (m1 < 1e-4 || m2 < 1e-4) return 0.5;
      return ((a2[0] - a1[0]) * (b2[0] - b1[0]) + (a2[1] - a1[1]) * (b2[1] - b1[1])) / (m1 * m2);
    };
    const c1 = segCos(refPts[0], refPts[mid], userPts[0], userPts[mid]);
    const c2 = segCos(
      refPts[mid],
      refPts[refPts.length - 1],
      userPts[mid],
      userPts[userPts.length - 1],
    );
    return (c1 + c2) * 0.5;
  }

  return (rdx * udx + rdy * udy) / (rMag * uMag);
}

function computeBoundingBox(strokes: Pt[][]): {
  minX: number;
  minY: number;
  width: number;
  height: number;
} {
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  for (const s of strokes) {
    for (const p of s) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
  }
  return {
    minX,
    minY,
    width: Math.max(0.12, maxX - minX),
    height: Math.max(0.12, maxY - minY),
  };
}

function normalizeStrokesToBox(strokes: Pt[][]): Pt[][] {
  const box = computeBoundingBox(strokes);
  const scale = Math.max(box.width, box.height);
  const offsetX = (scale - box.width) * 0.5;
  const offsetY = (scale - box.height) * 0.5;
  return strokes.map((s) =>
    s.map((p) => [(p[0] - box.minX + offsetX) / scale, (p[1] - box.minY + offsetY) / scale] as Pt),
  );
}

function gradeUserStrokes(refRaw: number[][][], userRaw: Pt[][]): CanvasGradeResult {
  const refCount = refRaw.length;
  const userCount = userRaw.length;

  if (userCount === 0) {
    return {
      score: 0,
      passed: false,
      countDiff: refCount,
      reversedStrokes: [],
      weakStrokes: [],
      details: [],
      feedback_my: 'ကင်းဗတ်စ်ပေါ်တွင် ခန်ဂျိမျဉ်းများကို လက် သို့မဟုတ် မောက်စ်ဖြင့် ရေးဆွဲပြီးမှ စစ်ဆေးပါ။',
      feedback_en: 'Draw the kanji strokes on the canvas before grading.',
    };
  }

  const refStrokes: Pt[][] = refRaw.map((s) =>
    s.map((p) => [p[0] ?? 0.5, p[1] ?? 0.5] as Pt),
  );

  // Also check if user barely tapped tiny dots instead of real strokes
  const totalUserInk = userRaw.reduce((sum, s) => sum + polylineLength(s), 0);
  if (totalUserInk < 0.08 * Math.min(refCount, 3)) {
    return {
      score: 12,
      passed: false,
      countDiff: Math.abs(userCount - refCount),
      reversedStrokes: [],
      weakStrokes: [],
      details: [],
      feedback_my: 'မျဉ်းများ အလွန်တိုနေပါသည်။ ဇယားကွက်အတွင်း ခန်ဂျိကို ထင်ရှားပြည့်စုံအောင် ရေးဆွဲပါ။',
      feedback_en: 'Strokes are too short. Draw the character clearly across the practice grid.',
    };
  }

  const refBoxNorm = normalizeStrokesToBox(refStrokes);
  const userBoxNorm = normalizeStrokesToBox(userRaw);

  const countDiff = Math.abs(userCount - refCount);
  const countScore =
    countDiff === 0
      ? 1.0
      : countDiff === 1
        ? 0.58
        : countDiff === 2
          ? 0.25
          : 0.0;

  const pairCount = Math.min(refCount, userCount);
  const details: StrokeGradeDetail[] = [];
  const reversedStrokes: number[] = [];
  const weakStrokes: number[] = [];

  let anchorSum = 0;
  let dirSum = 0;
  let shapeSum = 0;

  for (let i = 0; i < pairCount; i += 1) {
    const rAbs = resamplePolyline(refStrokes[i], RESAMPLE_POINTS);
    const uAbs = resamplePolyline(userRaw[i], RESAMPLE_POINTS);
    const rRel = resamplePolyline(refBoxNorm[i], RESAMPLE_POINTS);
    const uRel = resamplePolyline(userBoxNorm[i], RESAMPLE_POINTS);

    // Start & end anchor accuracy (blend absolute canvas position and relative box position)
    const startDistAbs = dist(rAbs[0], uAbs[0]);
    const endDistAbs = dist(rAbs[RESAMPLE_POINTS - 1], uAbs[RESAMPLE_POINTS - 1]);
    const startDistRel = dist(rRel[0], uRel[0]);
    const endDistRel = dist(rRel[RESAMPLE_POINTS - 1], uRel[RESAMPLE_POINTS - 1]);

    const startErr = Math.min(startDistAbs, startDistRel * 0.85 + startDistAbs * 0.15);
    const endErr = Math.min(endDistAbs, endDistRel * 0.85 + endDistAbs * 0.15);

    const startAcc = clamp01(1 - Math.max(0, startErr - 0.08) / 0.36);
    const endAcc = clamp01(1 - Math.max(0, endErr - 0.08) / 0.36);
    const anchorAcc = (startAcc + endAcc) * 0.5;

    // Direction vector cosine similarity
    const cos = directionCosine(rAbs, uAbs);
    const reversed = cos < -0.15;
    // Map cosine [-1..1] -> [0..1] with sharp penalty below 0.35
    const dirAcc = cos >= 0.72 ? 1.0 : cos <= -0.1 ? 0.0 : clamp01((cos + 0.1) / 0.82);

    // Trajectory shape fidelity across resampled points
    let absDistTotal = 0;
    let relDistTotal = 0;
    for (let k = 0; k < RESAMPLE_POINTS; k += 1) {
      absDistTotal += dist(rAbs[k], uAbs[k]);
      relDistTotal += dist(rRel[k], uRel[k]);
    }
    const meanAbsErr = absDistTotal / RESAMPLE_POINTS;
    const meanRelErr = relDistTotal / RESAMPLE_POINTS;
    const bestErr = Math.min(meanAbsErr, meanRelErr * 0.82 + meanAbsErr * 0.18);
    const shapeAcc = clamp01(1 - Math.max(0, bestErr - 0.06) / 0.32);

    anchorSum += anchorAcc;
    dirSum += dirAcc;
    shapeSum += shapeAcc;

    const strokePct = Math.round((anchorAcc * 0.32 + dirAcc * 0.33 + shapeAcc * 0.35) * 100);
    const offPosition = anchorAcc < 0.45 || shapeAcc < 0.45;
    if (reversed) reversedStrokes.push(i + 1);
    if (strokePct < 58) weakStrokes.push(i + 1);

    details.push({
      index: i + 1,
      score: strokePct,
      reversed,
      offPosition,
    });
  }

  const denom = Math.max(1, refCount);
  const avgAnchor = anchorSum / denom;
  const avgDir = dirSum / denom;
  const avgShape = shapeSum / denom;

  let rawScore = Math.round(
    (countScore * 0.2 + avgAnchor * 0.25 + avgDir * 0.25 + avgShape * 0.3) * 100,
  );

  // Cap score when stroke count is noticeably off
  if (countDiff >= 2) {
    rawScore = Math.min(rawScore, 52);
  } else if (countDiff === 1) {
    rawScore = Math.min(rawScore, 76);
  }
  if (reversedStrokes.length >= Math.ceil(refCount * 0.5) && refCount >= 2) {
    rawScore = Math.min(rawScore, 58);
  }

  const score = Math.max(0, Math.min(100, rawScore));
  const passed = score >= PASS_THRESHOLD;

  let feedback_my = '';
  let feedback_en = '';

  if (countDiff > 0) {
    feedback_my = `မျဉ်းအရေအတွက် မကိုက်ညီပါ — ဤခန်ဂျိတွင် မျဉ်း ${refCount} ကြောင်း ရှိသော်လည်း သင်ရေးထားသည်မှာ ${userCount} ကြောင်း ဖြစ်နေပါသည်။`;
    feedback_en = `Stroke count mismatch: expected ${refCount} strokes, but you drew ${userCount}.`;
  } else if (reversedStrokes.length > 0) {
    feedback_my = `မျဉ်းအမှတ် ${reversedStrokes.join(', ')} ကို ဆန့်ကျင်ဘက်ဦးတည်ချက်ဖြင့် ဆွဲမိထားပါသည်။ မျဉ်းစဉ်လှုပ်ရှားမှု (Animate) ကို ကြည့်ပြီး ပြန်လေ့ကျင့်ပါ။`;
    feedback_en = `Stroke ${reversedStrokes.join(', ')} was drawn in the reverse direction. Watch the stroke animation and retry.`;
  } else if (score >= 88) {
    feedback_my = 'အလွန်တိကျကောင်းမွန်ပါသည်။ မျဉ်းစဉ်၊ ဦးတည်ချက်နှင့် ခန်ဂျိပုံသဏ္ဌာန် အားလုံး ဂျပန်စံနှုန်းအတိုင်း မှန်ကန်ပါသည်။';
    feedback_en = 'Outstanding brush form! Stroke order, direction, and proportions are accurate.';
  } else if (passed) {
    feedback_my =
      weakStrokes.length > 0
        ? `အောင်မြင်ပါသည်။ မျဉ်းအမှတ် ${weakStrokes.join(', ')} ကို ပိုမိုညီညာအောင် ထပ်မံလေ့ကျင့်ပါက ပိုလှပလာပါမည်။`
        : 'ကောင်းမွန်စွာ အောင်မြင်ပါသည်။ မျဉ်းစဉ်နှင့် ဦးတည်ချက် မှန်ကန်ပြီး လုပ်ငန်းခွင်တွင် ဖတ်ရှုနိုင်သော လက်ရေးဖြစ်ပါသည်။';
    feedback_en =
      weakStrokes.length > 0
        ? `Passed! Refine stroke ${weakStrokes.join(', ')} for cleaner balance.`
        : 'Passed! Clean stroke order and direction.';
  } else {
    feedback_my =
      weakStrokes.length > 0
        ? `မျဉ်းအမှတ် ${weakStrokes.slice(0, 3).join(', ')} ၏ နေရာချထားမှုနှင့် ပုံသဏ္ဌာန် လွဲနေပါသည်။ Ghost Guide ဖွင့်ပြီး မျဉ်းစဉ်အတိုင်း ထပ်ရေးကြည့်ပါ။`
        : 'ခန်ဂျိပုံသဏ္ဌာန်နှင့် မျဉ်းစဉ်ကို Animate ခလုတ်နှိပ်၍ ပြန်လည်လေ့လာပြီး ထပ်မံရေးဆွဲပါ။';
    feedback_en =
      weakStrokes.length > 0
        ? `Stroke ${weakStrokes.slice(0, 3).join(', ')} drifted from the guide. Enable the ghost outline and follow the numbered dots.`
        : 'Play the stroke-order animation and follow the numbered guide dots to improve accuracy.';
  }

  return {
    score,
    passed,
    countDiff,
    reversedStrokes,
    weakStrokes,
    details,
    feedback_my,
    feedback_en,
  };
}

function toCanvasXY(pt: Pt, size: number): [number, number] {
  const usable = size * (1 - CANVAS_PAD * 2);
  const offset = size * CANVAS_PAD;
  return [offset + pt[0] * usable, offset + pt[1] * usable];
}

function fromCanvasXY(x: number, y: number, size: number): Pt {
  const usable = size * (1 - CANVAS_PAD * 2);
  const offset = size * CANVAS_PAD;
  return [clamp01((x - offset) / usable), clamp01((y - offset) / usable)];
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  headLen: number,
  color: string,
): void {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLen * Math.cos(angle - Math.PI / 6),
    toY - headLen * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    toX - headLen * Math.cos(angle + Math.PI / 6),
    toY - headLen * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function conciseMy(text: string, maxChars: number): string {
  const clean = (text || '').trim();
  if (clean.length <= maxChars) return clean;
  let end = Math.max(1, maxChars - 1);
  // Never slice in the middle of a Myanmar combining mark / virama
  while (end > 1 && /[\u102B-\u103F\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D]/.test(clean[end])) {
    end -= 1;
  }
  return `${clean.slice(0, end).trimEnd()}…`;
}

export const JlptStrokeCanvas: React.FC<JlptStrokeCanvasProps> = ({
  spec,
  onGraded,
  onGradeSummary,
  onStrokeCountChange,
  gradeSignal = 0,
  clearSignal = 0,
  showEnHints = false,
  alreadyPassed = false,
  compact = false,
  hideGradeButton = false,
  activePackId,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState(compact ? 220 : 280);
  const [audioState, setAudioState] = useState<JlptAudioState>(() =>
    getJlptAudioState(),
  );
  const passAudioTimerRef = useRef<number | null>(null);

  const packIds = useMemo(
    () =>
      activePackId && activePackId !== 'kanji'
        ? ['kanji', activePackId]
        : ['kanji'],
    [activePackId],
  );

  useEffect(() => {
    return subscribeJlptAudioState(setAudioState);
  }, []);

  const [userStrokes, setUserStrokes] = useState<Pt[][]>([]);
  const [activeStroke, setActiveStroke] = useState<Pt[] | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [showGhost, setShowGhost] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const animRef = useRef<{ rafId: number; startTs: number } | null>(null);
  const [animProgress, setAnimProgress] = useState<number | null>(null);

  const [gradeResult, setGradeResult] = useState<CanvasGradeResult | null>(null);
  const lastGradeSignalRef = useRef(gradeSignal);
  const lastClearSignalRef = useRef(clearSignal);

  const refStrokes = useMemo<Pt[][]>(
    () =>
      (spec.strokes || []).map((s) =>
        s.map((p) => [p[0] ?? 0.5, p[1] ?? 0.5] as Pt),
      ),
    [spec.strokes],
  );

  // Stop animation cleanly helper
  const stopAnimation = useCallback(() => {
    if (animRef.current) {
      cancelAnimationFrame(animRef.current.rafId);
      animRef.current = null;
    }
    setIsAnimating(false);
    setAnimProgress(null);
  }, []);

  // Reset state whenever the kanji character changes
  useEffect(() => {
    stopAnimation();
    if (passAudioTimerRef.current !== null) {
      window.clearTimeout(passAudioTimerRef.current);
      passAudioTimerRef.current = null;
    }
    setUserStrokes([]);
    setActiveStroke(null);
    setGradeResult(null);
    lastGradeSignalRef.current = gradeSignal;
    lastClearSignalRef.current = clearSignal;
    onGradeSummary?.(null);
  }, [spec.char, stopAnimation]); // eslint-disable-line react-hooks/exhaustive-deps

  const onStrokeCountChangeRef = useRef(onStrokeCountChange);
  onStrokeCountChangeRef.current = onStrokeCountChange;

  // Notify parent whenever drawn stroke count changes
  useEffect(() => {
    onStrokeCountChangeRef.current?.(userStrokes.length, refStrokes.length);
  }, [userStrokes.length, refStrokes.length]);

  // Cleanup animation on unmount
  useEffect(() => {
    return () => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current.rafId);
        animRef.current = null;
      }
      if (passAudioTimerRef.current !== null) {
        window.clearTimeout(passAudioTimerRef.current);
        passAudioTimerRef.current = null;
      }
    };
  }, []);

  // Measure responsive square container width & viewport height
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
      if (compact) {
        const capW = Math.max(168, (w > 100 ? w : vw - 48) - 4);
        if (vw < 640) {
          const mobileTarget = Math.min(220, Math.floor(vh * 0.3));
          setCanvasSize(Math.max(168, Math.min(mobileTarget, capW)));
        } else {
          const desktopTarget = Math.min(260, Math.floor(vh * 0.33));
          setCanvasSize(Math.max(196, Math.min(desktopTarget, capW)));
        }
        return;
      }
      if (w > 120) {
        setCanvasSize(Math.max(230, Math.min(320, w)));
      }
    };
    measure();
    window.addEventListener('resize', measure);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => {
        ro.disconnect();
        window.removeEventListener('resize', measure);
      };
    }
    return () => window.removeEventListener('resize', measure);
  }, [compact]);

  // Draw the entire high-DPI canvas whenever state or animation frame updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(canvasSize * dpr);
    canvas.height = Math.round(canvasSize * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Sunken Kyoto dark sumi paper backdrop
    const bgGrad = ctx.createRadialGradient(
      canvasSize * 0.5,
      canvasSize * 0.45,
      canvasSize * 0.08,
      canvasSize * 0.5,
      canvasSize * 0.5,
      canvasSize * 0.72,
    );
    bgGrad.addColorStop(0, '#161923');
    bgGrad.addColorStop(1, '#0D0F14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    // 2. Subtle Kanji practice grid (outer box + 十字 crosshairs + diagonal guides)
    const padPx = canvasSize * CANVAS_PAD;
    const inner = canvasSize - padPx * 2;
    const mid = canvasSize * 0.5;

    ctx.save();
    ctx.strokeStyle = 'rgba(245, 242, 236, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padPx, padPx, inner, inner);

    // 十字 dashed center crosshairs
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(240, 180, 76, 0.22)';
    ctx.beginPath();
    ctx.moveTo(mid, padPx);
    ctx.lineTo(mid, canvasSize - padPx);
    ctx.moveTo(padPx, mid);
    ctx.lineTo(canvasSize - padPx, mid);
    ctx.stroke();

    // Very faint diagonal balance lines
    ctx.setLineDash([2, 7]);
    ctx.strokeStyle = 'rgba(245, 242, 236, 0.05)';
    ctx.beginPath();
    ctx.moveTo(padPx, padPx);
    ctx.lineTo(canvasSize - padPx, canvasSize - padPx);
    ctx.moveTo(canvasSize - padPx, padPx);
    ctx.lineTo(padPx, canvasSize - padPx);
    ctx.stroke();
    ctx.restore();

    // Helper to stroke a normalized polyline
    const strokePolyline = (
      pts: Pt[],
      color: string,
      width: number,
      partialT = 1,
    ): { endX: number; endY: number; prevX: number; prevY: number } | null => {
      if (pts.length === 0) return null;
      const dense = pts.length <= 2 ? resamplePolyline(pts, 12) : resamplePolyline(pts, 28);
      const maxIdx = Math.max(1, Math.floor((dense.length - 1) * clamp01(partialT)));
      const [sx, sy] = toCanvasXY(dense[0], canvasSize);

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);

      let prevX = sx;
      let prevY = sy;
      let endX = sx;
      let endY = sy;

      for (let i = 1; i <= maxIdx; i += 1) {
        const [px, py] = toCanvasXY(dense[i], canvasSize);
        ctx.lineTo(px, py);
        if (Math.hypot(px - prevX, py - prevY) > 1.5) {
          prevX = endX;
          prevY = endY;
        }
        endX = px;
        endY = py;
      }
      ctx.stroke();
      ctx.restore();

      return { endX, endY, prevX, prevY };
    };

    // 3. Optional Ghost Outline + numbered start dots
    if (showGhost && !isAnimating) {
      // Subtle watermark kanji behind stroke vectors for proportion clarity
      ctx.save();
      ctx.fillStyle = 'rgba(245, 242, 236, 0.055)';
      ctx.font = `700 ${Math.round(canvasSize * 0.72)}px "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spec.char, mid, mid + canvasSize * 0.03);
      ctx.restore();

      const nextExpectedIdx = userStrokes.length;
      refStrokes.forEach((stroke, idx) => {
        const isNext = idx === nextExpectedIdx && !gradeResult;
        const strokeColor = isNext
          ? 'rgba(240, 180, 76, 0.34)'
          : 'rgba(161, 166, 180, 0.22)';
        const geom = strokePolyline(stroke, strokeColor, isNext ? 7 : 5.5, 1);

        // Directional arrowhead on next expected stroke
        if (isNext && geom && Math.hypot(geom.endX - geom.prevX, geom.endY - geom.prevY) > 1) {
          drawArrowHead(ctx, geom.prevX, geom.prevY, geom.endX, geom.endY, 8.5, 'rgba(240, 180, 76, 0.85)');
        }

        // Numbered start dot
        if (stroke.length > 0) {
          const [dx, dy] = toCanvasXY(stroke[0], canvasSize);
          ctx.save();
          ctx.beginPath();
          ctx.arc(dx, dy, isNext ? 8.5 : 6.5, 0, Math.PI * 2);
          ctx.fillStyle = isNext ? '#F0B44C' : '#242836';
          ctx.fill();
          ctx.strokeStyle = isNext ? '#1F1504' : 'rgba(161, 166, 180, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = isNext ? '#12141A' : '#A1A6B4';
          ctx.font = `700 ${isNext ? 10 : 9}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(idx + 1), dx, dy + 0.5);
          ctx.restore();
        }
      });
    }

    // 4. Stroke Order Sequential Animation overlay
    if (isAnimating && animProgress !== null) {
      const total = Math.max(1, refStrokes.length);
      const currentStrokeIdx = Math.min(total - 1, Math.floor(animProgress));
      const localT = animProgress >= total ? 1 : animProgress - Math.floor(animProgress);

      for (let i = 0; i <= currentStrokeIdx; i += 1) {
        const stroke = refStrokes[i];
        if (!stroke || stroke.length === 0) continue;
        const isCurrent = i === currentStrokeIdx && animProgress < total;
        const frac = i < currentStrokeIdx ? 1 : localT;
        const color = isCurrent ? '#F0B44C' : '#28C295';
        const geom = strokePolyline(stroke, color, isCurrent ? 8.5 : 7, frac);

        if (geom && Math.hypot(geom.endX - geom.prevX, geom.endY - geom.prevY) > 0.8) {
          drawArrowHead(
            ctx,
            geom.prevX,
            geom.prevY,
            geom.endX,
            geom.endY,
            isCurrent ? 10.5 : 8,
            isCurrent ? '#FFE09E' : '#4CE0B3',
          );
        }

        const [dx, dy] = toCanvasXY(stroke[0], canvasSize);
        ctx.save();
        ctx.beginPath();
        ctx.arc(dx, dy, 9, 0, Math.PI * 2);
        ctx.fillStyle = isCurrent ? '#F0B44C' : '#28C295';
        ctx.fill();
        ctx.fillStyle = '#081C15';
        ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), dx, dy + 0.5);
        ctx.restore();
      }
    }

    // 5. User-drawn calligraphy strokes
    if (!isAnimating) {
      userStrokes.forEach((stroke, idx) => {
        const detail = gradeResult?.details[idx];
        let inkColor = '#F5F2EC';
        if (detail) {
          inkColor = detail.reversed
            ? '#E5534B'
            : detail.score >= 68
              ? '#28C295'
              : '#F0B44C';
        }
        strokePolyline(stroke, inkColor, 8.5, 1);

        // Small user stroke order badge
        if (stroke.length > 0) {
          const [sx, sy] = toCanvasXY(stroke[0], canvasSize);
          ctx.save();
          ctx.beginPath();
          ctx.arc(sx, sy, 5, 0, Math.PI * 2);
          ctx.fillStyle = inkColor;
          ctx.fill();
          ctx.restore();
        }
      });

      if (activeStroke && activeStroke.length > 0) {
        strokePolyline(activeStroke, '#FFE5B4', 9, 1);
      }
    }
  }, [canvasSize, spec.char, refStrokes, showGhost, isAnimating, animProgress, userStrokes, activeStroke, gradeResult]);

  const startStrokeAnimation = () => {
    if (isAnimating) {
      stopAnimation();
      return;
    }
    playClick();
    setIsAnimating(true);
    setAnimProgress(0);
    const totalStrokes = Math.max(1, refStrokes.length);
    const msPerStroke = 680;
    const holdEndMs = 650;
    const startTs = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const progress = elapsed / msPerStroke;
      if (progress < totalStrokes) {
        setAnimProgress(progress);
        animRef.current = { rafId: requestAnimationFrame(tick), startTs };
      } else if (elapsed < totalStrokes * msPerStroke + holdEndMs) {
        setAnimProgress(totalStrokes);
        animRef.current = { rafId: requestAnimationFrame(tick), startTs };
      } else {
        animRef.current = null;
        setIsAnimating(false);
        setAnimProgress(null);
      }
    };
    animRef.current = { rafId: requestAnimationFrame(tick), startTs };
  };

  const getPointerPt = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return fromCanvasXY(x, y, rect.width || canvasSize);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isAnimating) {
      stopAnimation();
    }
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without an active pointer ID
    }
    activePointerIdRef.current = e.pointerId;
    if (gradeResult) {
      setGradeResult(null);
      onGradeSummary?.(null);
    }
    const pt = getPointerPt(e);
    setActiveStroke([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStroke) return;
    e.preventDefault();
    const pt = getPointerPt(e);
    const prev = activeStroke[activeStroke.length - 1];
    if (!prev || dist(prev, pt) > 0.008) {
      setActiveStroke((s) => (s ? [...s, pt] : [pt]));
    }
  };

  const finishPointerStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    activePointerIdRef.current = null;
    if (activeStroke && activeStroke.length >= 2) {
      setUserStrokes((prev) => [...prev, activeStroke]);
    }
    setActiveStroke(null);
  };

  const handleUndo = () => {
    playClick();
    stopAnimation();
    setGradeResult(null);
    onGradeSummary?.(null);
    setUserStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = useCallback(() => {
    playClick();
    stopAnimation();
    setGradeResult(null);
    onGradeSummary?.(null);
    setUserStrokes([]);
    setActiveStroke(null);
  }, [onGradeSummary, stopAnimation]);

  const handleGrade = useCallback(() => {
    stopAnimation();
    const result = gradeUserStrokes(spec.strokes, userStrokes);
    setGradeResult(result);
    if (result.passed) {
      playCorrect(2);
      if (result.score >= 75 && (spec.work_word_ja || spec.char)) {
        if (passAudioTimerRef.current !== null) {
          window.clearTimeout(passAudioTimerRef.current);
        }
        passAudioTimerRef.current = window.setTimeout(() => {
          passAudioTimerRef.current = null;
          playJlptJapanese(spec.work_word_ja || spec.char, { packIds });
        }, 220);
      }
    } else {
      playWrong();
    }
    onGraded?.(result.score, result.passed);
    onGradeSummary?.({
      score: result.score,
      passed: result.passed,
      feedback_my: result.feedback_my,
      feedback_en: result.feedback_en,
      countDiff: result.countDiff,
      reversedStrokes: result.reversedStrokes,
      weakStrokes: result.weakStrokes,
    });
  }, [onGradeSummary, onGraded, packIds, spec.char, spec.strokes, spec.work_word_ja, stopAnimation, userStrokes]);

  // Allow parent Duolingo sticky bottom bar to trigger Check / Clear cleanly
  useEffect(() => {
    if (gradeSignal !== lastGradeSignalRef.current) {
      lastGradeSignalRef.current = gradeSignal;
      if (gradeSignal > 0) {
        handleGrade();
      }
    }
  }, [gradeSignal, handleGrade]);

  useEffect(() => {
    if (clearSignal !== lastClearSignalRef.current) {
      lastClearSignalRef.current = clearSignal;
      if (clearSignal > 0) {
        handleClear();
      }
    }
  }, [clearSignal, handleClear]);

  const charKey = useMemo(() => audioKey(spec.char), [spec.char]);
  const workWordKey = useMemo(
    () => (spec.work_word_ja ? audioKey(spec.work_word_ja) : ''),
    [spec.work_word_ja],
  );
  const mnemonicKey = useMemo(
    () => (spec.mnemonic_my ? audioKey(spec.mnemonic_my) : ''),
    [spec.mnemonic_my],
  );

  const isSpeakingChar =
    audioState.isPlaying && audioState.activeKey === charKey;
  const isSpeakingWord =
    audioState.isPlaying && Boolean(workWordKey) && audioState.activeKey === workWordKey;
  const isSpeakingMnemonic =
    audioState.isPlaying && Boolean(mnemonicKey) && audioState.activeKey === mnemonicKey;

  if (compact) {
    return (
      <div className="w-full max-w-[440px] mx-auto rounded-[22px] bg-[#1B1E27] border border-[#2E3342] px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col items-center gap-2.5 shadow-xl">
        {/* Compact Character Header */}
        <div className="w-full flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                unlockJlptAudio();
                playClick();
                playJlptJapanese(spec.char, { packIds });
              }}
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#0D0F14] border flex items-center justify-center shrink-0 relative cursor-pointer transition ${
                isSpeakingChar
                  ? 'border-[#28C295] ring-2 ring-[#28C295]/40'
                  : 'border-[#2E3342] hover:border-[#F0B44C]/60'
              }`}
              aria-label="Speak character"
            >
              <span className="font-jp text-2xl sm:text-3xl font-extrabold text-[#F5F2EC] leading-none">
                {spec.char}
              </span>
              {(alreadyPassed || gradeResult?.passed) && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#28C295] text-[#081C15] flex items-center justify-center">
                  <CheckCircle2 className="w-3 h-3" strokeWidth={2.6} />
                </span>
              )}
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  unlockJlptAudio();
                  playClick();
                  playJlptBurmese(spec.meaning_my, { packIds });
                }}
                className="text-left font-my-heading text-sm sm:text-base font-bold text-[#F5F2EC] hover:text-[#6EE7C8] leading-snug cursor-pointer transition"
              >
                {conciseMy(spec.meaning_my, 32)}
              </button>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#A1A6B4]">
                <span className="font-jp">
                  <strong className="text-[#28C295] font-latin mr-0.5">On:</strong>
                  {conciseMy(spec.onyomi || '—', 10)}
                </span>
                <span className="font-jp">
                  <strong className="text-[#F0B44C] font-latin mr-0.5">Kun:</strong>
                  {conciseMy(spec.kunyomi || '—', 10)}
                </span>
                <span className="font-latin text-[#6E6C67] shrink-0">
                  {refStrokes.length} str
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              unlockJlptAudio();
              playClick();
              playJlptJapanese(spec.char, { packIds });
            }}
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
              isSpeakingChar
                ? 'bg-[#28C295] text-[#081C15]'
                : 'bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C]'
            }`}
            aria-label="Play kanji audio"
          >
            <Volume2 className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Centered Responsive Square Touch Canvas */}
        <div ref={containerRef} className="w-full flex justify-center">
          <div
            className="relative box-content rounded-2xl overflow-hidden border-2 border-[#2E3342] bg-[#0D0F14] shadow-inner"
            style={{ width: canvasSize, height: canvasSize }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishPointerStroke}
              onPointerCancel={finishPointerStroke}
              style={{
                width: canvasSize,
                height: canvasSize,
                touchAction: 'none',
              }}
              className="block cursor-crosshair select-none"
            />
            <div className="pointer-events-none absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#12141A]/85 border border-[#2E3342] text-[10px] font-bold font-latin text-[#F5F2EC]">
              {isAnimating
                ? 'ANIMATING'
                : `${userStrokes.length} / ${refStrokes.length}`}
            </div>
            {gradeResult && (
              <div
                className={`pointer-events-none absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold font-latin border ${
                  gradeResult.passed
                    ? 'bg-[#132A23]/95 border-[#28C295]/60 text-[#28C295]'
                    : 'bg-[#2D151B]/95 border-[#E5534B]/60 text-[#FF8F8C]'
                }`}
              >
                {gradeResult.score}%
              </div>
            )}
          </div>
        </div>

        {/* Compact 1-Row Toolbar: Animate, Ghost, Undo, Clear */}
        <div className="w-full max-w-[340px] grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={startStrokeAnimation}
            className={`h-9 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
              isAnimating
                ? 'bg-[#F0B44C] text-[#1F1504]'
                : 'bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C]'
            }`}
          >
            {isAnimating ? (
              <Square className="w-3 h-3 shrink-0" strokeWidth={2.4} />
            ) : (
              <Play className="w-3 h-3 shrink-0" strokeWidth={2.4} />
            )}
            <span className="font-latin truncate">
              {isAnimating ? 'Stop' : 'Animate'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              setShowGhost((g) => !g);
            }}
            className={`h-9 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
              showGhost
                ? 'bg-[#242836] text-[#28C295] border border-[#28C295]/30'
                : 'bg-[#0D0F14] text-[#A1A6B4] border border-[#2E3342]'
            }`}
          >
            {showGhost ? (
              <Eye className="w-3 h-3 shrink-0" strokeWidth={2.2} />
            ) : (
              <EyeOff className="w-3 h-3 shrink-0" strokeWidth={2.2} />
            )}
            <span className="font-latin truncate">Ghost</span>
          </button>

          <button
            type="button"
            disabled={userStrokes.length === 0}
            onClick={handleUndo}
            className="h-9 px-1.5 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-[11px] font-bold text-[#A1A6B4] hover:text-[#F5F2EC] disabled:opacity-40 flex items-center justify-center gap-1 cursor-pointer transition"
          >
            <Undo2 className="w-3 h-3 shrink-0" strokeWidth={2.2} />
            <span className="font-latin truncate">Undo</span>
          </button>

          <button
            type="button"
            disabled={userStrokes.length === 0 && !gradeResult}
            onClick={handleClear}
            className="h-9 px-1.5 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-[11px] font-bold text-[#A1A6B4] hover:text-[#FF8F8C] disabled:opacity-40 flex items-center justify-center gap-1 cursor-pointer transition"
          >
            <Trash2 className="w-3 h-3 shrink-0" strokeWidth={2.2} />
            <span className="font-latin truncate">Clear</span>
          </button>
        </div>

        {/* Concise 1-Line Tap-to-Speak Mnemonic & Work Word Caption (Zero Overflow!) */}
        <div className="w-full rounded-xl bg-[#0D0F14] border border-[#2E3342] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            data-testid="kanji-mnemonic-audio-btn"
            onClick={() => {
              unlockJlptAudio();
              playClick();
              playJlptBurmese(spec.mnemonic_my, { packIds });
            }}
            className={`min-w-0 flex-1 inline-flex items-center gap-1 text-left rounded-md px-1 py-0.5 cursor-pointer transition ${
              isSpeakingMnemonic
                ? 'bg-[#28C295]/20 text-[#6EE7C8]'
                : 'text-[#F0B44C] hover:bg-[#1B1E27]'
            }`}
            aria-label="Play Burmese memory trick"
          >
            <Volume2 className="w-3 h-3 shrink-0" strokeWidth={2.3} />
            <span className="font-my-body font-semibold truncate">
              {conciseMy(spec.radical_my, 20)}
            </span>
          </button>
          {spec.work_word_ja ? (
            <button
              type="button"
              data-testid="kanji-work-word-audio-btn"
              onClick={() => {
                unlockJlptAudio();
                playClick();
                playJlptJapanese(spec.work_word_ja, { packIds });
              }}
              className={`min-w-0 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 shrink-0 cursor-pointer transition ${
                isSpeakingWord
                  ? 'bg-[#28C295]/25 text-[#7BF0CC]'
                  : 'hover:bg-[#1B1E27] text-[#F5F2EC]'
              }`}
              aria-label="Play work compound audio"
            >
              <span className="font-jp font-bold truncate max-w-[96px]">
                {spec.work_word_ja}
              </span>
              <span className="font-my-body text-[#28C295] truncate max-w-[78px]">
                ({conciseMy(spec.work_word_my, 12)})
              </span>
              <Volume2 className="w-3 h-3 text-[#28C295] shrink-0" strokeWidth={2.3} />
            </button>
          ) : null}
        </div>

        {!hideGradeButton && (
          <button
            type="button"
            disabled={userStrokes.length === 0}
            onClick={handleGrade}
            className="btn-tactile btn-jade w-full max-w-[340px] min-h-[44px] text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={2.3} />
            <span className="font-my-heading">စစ်ဆေးမယ်</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[24px] bg-[#1B1E27] border border-[#2E3342] p-4 sm:p-5 space-y-4">
      {/* Top Character Summary Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#0D0F14] border border-[#2E3342] flex items-center justify-center shrink-0 relative">
            <span className="font-jp text-4xl font-extrabold text-[#F5F2EC] leading-none">
              {spec.char}
            </span>
            {(alreadyPassed || gradeResult?.passed) && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#28C295] text-[#081C15] flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.5} />
              </span>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-[#242836] text-[11px] font-bold font-latin text-[#F0B44C]">
                {spec.level}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#0D0F14] text-[11px] font-semibold text-[#A1A6B4] font-my-body">
                မျဉ်း {refStrokes.length} ကြောင်း
              </span>
              {showEnHints && (
                <span className="text-[11px] font-latin text-[#6E6C67]">
                  ({refStrokes.length} strokes)
                </span>
              )}
            </div>
            <div className="font-my-heading text-base font-bold text-[#F5F2EC] leading-snug">
              {spec.meaning_my}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              <span className="text-[#A1A6B4] font-jp">
                <strong className="text-[#28C295] font-latin mr-1">On:</strong>
                {spec.onyomi || '—'}
              </span>
              <span className="text-[#A1A6B4] font-jp">
                <strong className="text-[#F0B44C] font-latin mr-1">Kun:</strong>
                {spec.kunyomi || '—'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            unlockJlptAudio();
            playClick();
            playJlptJapanese(spec.char, { packIds });
          }}
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
            isSpeakingChar
              ? 'bg-[#28C295] text-[#081C15]'
              : 'bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C]'
          }`}
          aria-label="Play kanji audio"
        >
          <Volume2 className="w-4 h-4" strokeWidth={2.2} />
        </button>
      </div>

      {/* Main Split: Interactive Touch Canvas + Kanji Work Card */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(240px,310px)_1fr] gap-4 items-start">
        {/* Left: Touch Canvas & Controls */}
        <div className="space-y-3">
          <div ref={containerRef} className="w-full max-w-[310px] mx-auto">
            <div
              className="relative box-content rounded-2xl overflow-hidden border-2 border-[#2E3342] bg-[#0D0F14] shadow-inner mx-auto"
              style={{ width: canvasSize, height: canvasSize }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishPointerStroke}
                onPointerCancel={finishPointerStroke}
                style={{
                  width: canvasSize,
                  height: canvasSize,
                  touchAction: 'none',
                }}
                className="block cursor-crosshair select-none"
              />
              {/* Top-left stroke progress pill */}
              <div className="pointer-events-none absolute top-2 left-2 px-2.5 py-1 rounded-full bg-[#12141A]/85 border border-[#2E3342] text-[11px] font-bold font-latin text-[#F5F2EC]">
                {isAnimating
                  ? 'ANIMATING'
                  : `${userStrokes.length} / ${refStrokes.length}`}
              </div>
            </div>
          </div>

          {/* Control Bar */}
          <div className="grid grid-cols-2 gap-2 max-w-[310px] mx-auto">
            <button
              type="button"
              onClick={startStrokeAnimation}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                isAnimating
                  ? 'bg-[#F0B44C] text-[#1F1504]'
                  : 'bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C]'
              }`}
            >
              {isAnimating ? (
                <Square className="w-3.5 h-3.5" strokeWidth={2.3} />
              ) : (
                <Play className="w-3.5 h-3.5" strokeWidth={2.3} />
              )}
              <span className="font-my-heading">
                {isAnimating ? 'ရပ်မည်' : 'မျဉ်းစဉ်ကြည့်'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setShowGhost((g) => !g);
              }}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                showGhost
                  ? 'bg-[#242836] text-[#28C295] border border-[#28C295]/30'
                  : 'bg-[#0D0F14] text-[#A1A6B4] border border-[#2E3342]'
              }`}
            >
              {showGhost ? (
                <Eye className="w-3.5 h-3.5" strokeWidth={2.2} />
              ) : (
                <EyeOff className="w-3.5 h-3.5" strokeWidth={2.2} />
              )}
              <span className="font-my-heading">
                {showGhost ? 'Ghost ဖွင့်' : 'Ghost ပိတ်'}
              </span>
            </button>

            <button
              type="button"
              disabled={userStrokes.length === 0}
              onClick={handleUndo}
              className="min-h-[40px] px-3 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-xs font-bold text-[#A1A6B4] hover:text-[#F5F2EC] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Undo2 className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className="font-my-heading">နောက်ပြန်</span>
            </button>

            <button
              type="button"
              disabled={userStrokes.length === 0 && !gradeResult}
              onClick={handleClear}
              className="min-h-[40px] px-3 rounded-xl bg-[#0D0F14] border border-[#2E3342] text-xs font-bold text-[#A1A6B4] hover:text-[#FF8F8C] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className="font-my-heading">ဖျက်မည်</span>
            </button>
          </div>

          {/* Grade Button */}
          <div className="max-w-[310px] mx-auto">
            <button
              type="button"
              disabled={userStrokes.length === 0}
              onClick={handleGrade}
              className="btn-tactile btn-jade w-full min-h-[46px] text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" strokeWidth={2.3} />
              <span className="font-my-heading">
                မျဉ်းစဉ်နှင့် လက်ရေး စစ်ဆေးမည်
              </span>
            </button>
          </div>
        </div>

        {/* Right: Grading Feedback + Radical, Mnemonic & Japan Work Compound */}
        <div className="space-y-3">
          {gradeResult && (
            <div
              className={`rounded-2xl p-4 space-y-2.5 border ${
                gradeResult.passed
                  ? 'bg-[#132A23] border-[#28C295]/50'
                  : 'bg-[#2D151B] border-[#E5534B]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {gradeResult.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-[#28C295] shrink-0" strokeWidth={2.3} />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
                  )}
                  <span className="font-my-heading text-sm font-bold text-[#F5F2EC]">
                    {gradeResult.passed ? 'ခန်ဂျိလက်ရေး အောင်မြင်ပါသည်' : 'ထပ်မံလေ့ကျင့်ကြည့်ပါ'}
                  </span>
                </div>
                <span
                  className={`font-latin text-xl font-extrabold ${
                    gradeResult.passed ? 'text-[#28C295]' : 'text-[#F0B44C]'
                  }`}
                >
                  {gradeResult.score}%
                </span>
              </div>

              <p className="font-my-body text-xs text-[#F5F2EC]">{gradeResult.feedback_my}</p>
              {showEnHints && (
                <p className="text-[11px] text-[#A1A6B4]">{gradeResult.feedback_en}</p>
              )}

              {/* Per-Stroke Accuracy Pills */}
              {gradeResult.details.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {gradeResult.details.map((d) => (
                    <span
                      key={d.index}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold font-latin ${
                        d.reversed
                          ? 'bg-[#E5534B]/25 text-[#FF8F8C]'
                          : d.score >= 68
                            ? 'bg-[#28C295]/20 text-[#28C295]'
                            : 'bg-[#F0B44C]/20 text-[#F0B44C]'
                      }`}
                    >
                      #{d.index} {d.reversed ? 'REV' : `${d.score}%`}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Radical Breakdown & Burmese Mnemonic */}
          <div className="rounded-2xl bg-[#0D0F14] border border-[#2E3342] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F0B44C]">
                <BookOpen className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span className="font-my-heading">
                  အခြေခံအစိတ်အပိုင်း (Radical) နှင့် မှတ်ဉာဏ်နည်းလမ်း
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockJlptAudio();
                  playClick();
                  playJlptBurmese(spec.mnemonic_my, { packIds });
                }}
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                  isSpeakingMnemonic
                    ? 'bg-[#28C295] text-[#081C15]'
                    : 'bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C]'
                }`}
                aria-label="Play Burmese mnemonic"
              >
                <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
              </button>
            </div>
            <div className="text-xs font-my-body text-[#F5F2EC]">
              <span className="text-[#A1A6B4]">Radical - </span>
              <span className="font-semibold text-[#F0B44C]">{spec.radical_my}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                unlockJlptAudio();
                playClick();
                playJlptBurmese(spec.mnemonic_my, { packIds });
              }}
              className="text-left font-my-body text-xs text-[#A1A6B4] hover:text-[#F5F2EC] leading-relaxed cursor-pointer transition"
            >
              {spec.mnemonic_my}
            </button>
          </div>

          {/* Real Japan Work Compound Card */}
          <div className="rounded-2xl bg-[#132A23]/65 border border-[#28C295]/30 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#28C295] font-my-heading">
                ဂျပန်လုပ်ငန်းခွင် အသုံးများသော စကားလုံးတွဲ
              </span>
              <button
                type="button"
                onClick={() => {
                  unlockJlptAudio();
                  playClick();
                  playJlptJapanese(spec.work_word_ja, { packIds });
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                  isSpeakingWord
                    ? 'bg-[#28C295] text-[#081C15]'
                    : 'bg-[#242836] hover:bg-[#2E3342] text-[#28C295]'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span className="font-my-heading">နားထောင်</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                unlockJlptAudio();
                playClick();
                playJlptJapanese(spec.work_word_ja, { packIds });
              }}
              className="flex flex-wrap items-baseline gap-2 text-left cursor-pointer"
            >
              <span className="font-jp text-lg font-extrabold text-[#F5F2EC] hover:text-[#7BF0CC] transition">
                {spec.work_word_ja}
              </span>
              <span className="font-jp text-xs text-[#F0B44C]">
                {spec.work_word_reading}
              </span>
            </button>
            <p className="font-my-body text-xs text-[#D7F5EA]">{spec.work_word_my}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
