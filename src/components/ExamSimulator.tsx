import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  Clock,
  Flag,
  Volume2,
  CheckCircle2,
  XCircle,
  Lock,
  RotateCcw,
  Award,
  Grid,
  ChevronLeft,
  ChevronRight,
  Flame,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Layers,
  Play,
  Check,
} from 'lucide-react';
import type { SSWQuestion } from '../data/questionsKaigo';
import {
  BATCH_META,
  TOTAL_BATCHES,
  EXPECTED_TOTAL_QUESTIONS,
  batchProgressKey,
  countCompletedBatches,
  getBatchQuestions,
  loadBatchProgress,
  saveBatchResult,
  type BatchRecord,
  type TrackFilter,
} from '../data/questionBank';
import { LESSON_MODULES, type LessonModule } from '../data/lessonModules';
import { speakJapanese } from '../lib/speech';
import { playClick, playCorrect, playWrong } from '../lib/gameAudio';
import { saveExamAttempt, type StudentProfile } from '../lib/api';

export interface ExamLaunchRequest {
  sectorId: string;
  mode?: 'practice' | 'exam';
  nonce: number;
}

interface ExamSimulatorProps {
  questions: SSWQuestion[];
  lang: 'my' | 'en';
  student: StudentProfile | null;
  initialSector?: string;
  unitScores?: Record<string, number>;
  launchRequest?: ExamLaunchRequest | null;
  onSessionActiveChange?: (active: boolean) => void;
  onExitToPath?: () => void;
  onUnitCompleted?: (sectorId: string, scorePct: number) => void;
  onRequireUpgrade: () => void;
  onAttemptSaved: () => void;
  onGameEvent?: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
}

export const EXAM_SECTORS = [
  {
    id: 'diagnostic',
    labelMy: '၁၅ မိနစ် အခမဲ့ Diagnostic',
    labelEn: 'Free 15-Min Diagnostic',
    jp: '実力診断',
    minutes: 15,
    count: 15,
    free: true,
  },
  {
    id: 'kaigo_skills',
    labelMy: 'Kaigo ဂုဏ်သိက္ခာနှင့် ကျွမ်းကျင်မှု',
    labelEn: 'Kaigo Dignity & Skills',
    jp: '介護技能',
    minutes: 35,
    count: 40,
    free: false,
  },
  {
    id: 'kaigo_japanese',
    labelMy: 'Kaigo ဂျပန်ဘာသာနှင့် လွှဲပြောင်းမှု',
    labelEn: 'Kaigo Japanese & Handover',
    jp: '介護日本語',
    minutes: 20,
    count: 20,
    free: false,
  },
  {
    id: 'food_service',
    labelMy: 'စားသောက်ဆိုင် HACCP',
    labelEn: 'Food Service HACCP',
    jp: '外食業',
    minutes: 25,
    count: 20,
    free: false,
  },
  {
    id: 'food_mfg',
    labelMy: 'အစားအသောက်ထုတ်လုပ်မှုနှင့် 5S',
    labelEn: 'Food Manufacturing & 5S',
    jp: '飲食料品製造',
    minutes: 20,
    count: 15,
    free: false,
  },
  {
    id: 'jft_hospitality',
    labelMy: 'JFT-Basic A2 နှင့် ဟိုတယ်ဝန်ဆောင်မှု',
    labelEn: 'JFT-Basic A2 & Hospitality',
    jp: 'JFT・宿泊',
    minutes: 25,
    count: 25,
    free: false,
  },
];

const TRACK_PILLS: ReadonlyArray<{
  id: TrackFilter;
  my: string;
  en: string;
  jp: string;
}> = [
  { id: 'all', my: 'အားလုံး', en: 'All', jp: '全分野' },
  { id: 'kaigo_skills', my: 'ခိုင်းဂိုး', en: 'Kaigo Skills', jp: '介護技能' },
  { id: 'kaigo_japanese', my: 'ခိုင်းဂိုးဂျပန်', en: 'Kaigo JP', jp: '介護日本語' },
  { id: 'food_service', my: 'စားသောက်ဆိုင်', en: 'Food', jp: '外食業' },
  { id: 'food_mfg', my: 'စက်ရုံ', en: 'Mfg', jp: '食品製造' },
  { id: 'jft_hospitality', my: 'JFT နှင့် ဟိုတယ်', en: 'JFT & Hotel', jp: 'JFT・宿泊' },
];

const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

function toMyNum(n: number): string {
  return String(n).replace(/\d/g, (d) => MYANMAR_DIGITS[Number(d)] || d);
}

const FREE_PREVIEW_LIMIT = 3;

export const ExamSimulator: React.FC<ExamSimulatorProps> = ({
  questions,
  lang,
  student,
  initialSector,
  launchRequest,
  onSessionActiveChange,
  onExitToPath,
  onUnitCompleted,
  onRequireUpgrade,
  onAttemptSaved,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  // Hub state: 2 tabs (10 Exam Batches | 25 Study Lessons)
  const [hubTab, setHubTab] = useState<'batches' | 'lessons'>('batches');
  const [selectedTrack, setSelectedTrack] = useState<TrackFilter>(() => {
    if (
      initialSector &&
      initialSector !== 'diagnostic' &&
      TRACK_PILLS.some((t) => t.id === initialSector)
    ) {
      return initialSector as TrackFilter;
    }
    return 'all';
  });
  const [studyMode, setStudyMode] = useState<'practice' | 'exam'>('practice');
  const [batchProgress, setBatchProgress] = useState<Record<string, BatchRecord>>(() =>
    loadBatchProgress(),
  );
  const [readingLesson, setReadingLesson] = useState<LessonModule | null>(null);

  // Active full-viewport quiz state
  const [active, setActive] = useState(false);
  const [finished, setFinished] = useState(false);
  const [activeBatch, setActiveBatch] = useState<number>(1);
  const [activeTrack, setActiveTrack] = useState<TrackFilter>('all');
  const [isDiagnosticRun, setIsDiagnosticRun] = useState(false);
  const [fullBatchCount, setFullBatchCount] = useState(0);
  const [previewGateHit, setPreviewGateHit] = useState(false);

  const [sessionQs, setSessionQs] = useState<SSWQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [sessionCombo, setSessionCombo] = useState(0);
  const [maxSessionCombo, setMaxSessionCombo] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [lastAwardXp, setLastAwardXp] = useState(0);
  const [showReading, setShowReading] = useState(true);
  const [showBurmese, setShowBurmese] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'mistakes'>('mistakes');

  const isPreviewLimited = !isPro && !isDiagnosticRun && activeBatch > 1;

  const startDiagnostic = useCallback(
    (mode: 'practice' | 'exam') => {
      const freePool = questions.filter((q) => (q.batch ?? 1) === 1 && q.isFree);
      const pool = (freePool.length >= 15 ? freePool : questions).slice(0, 15);
      if (pool.length === 0) return;

      playClick();
      setIsDiagnosticRun(true);
      setActiveTrack('all');
      setActiveBatch(1);
      setFullBatchCount(pool.length);
      setPreviewGateHit(false);
      setStudyMode(mode);
      setSessionQs(pool);
      setIdx(0);
      setAnswers({});
      setCheckedIds({});
      setFlagged({});
      setSessionCombo(0);
      setMaxSessionCombo(0);
      setSessionXp(0);
      setLastAwardXp(0);
      setFinished(false);
      setShowGrid(false);
      setReviewFilter('mistakes');
      setSecondsLeft(15 * 60);
      setActive(true);
    },
    [questions],
  );

  const startBatchSession = useCallback(
    (track: TrackFilter, batchNum: number, mode: 'practice' | 'exam') => {
      const fullPool = getBatchQuestions(questions, track, batchNum);
      if (fullPool.length === 0) return;

      // Batch 1 is 100% free to complete; Batches 2-10 allow 3-question free preview for non-Pro users
      const previewOnly = !isPro && batchNum > 1;
      const playablePool = previewOnly ? fullPool.slice(0, FREE_PREVIEW_LIMIT) : fullPool;
      const minutes = Math.max(10, Math.min(45, Math.ceil(playablePool.length * 0.9)));

      playClick();
      setIsDiagnosticRun(false);
      setActiveTrack(track);
      setActiveBatch(batchNum);
      setFullBatchCount(fullPool.length);
      setPreviewGateHit(false);
      setStudyMode(mode);
      setSessionQs(playablePool);
      setIdx(0);
      setAnswers({});
      setCheckedIds({});
      setFlagged({});
      setSessionCombo(0);
      setMaxSessionCombo(0);
      setSessionXp(0);
      setLastAwardXp(0);
      setFinished(false);
      setShowGrid(false);
      setReviewFilter('mistakes');
      setSecondsLeft(minutes * 60);
      setActive(true);
    },
    [questions, isPro],
  );

  useEffect(() => {
    onSessionActiveChange?.(active);
  }, [active, onSessionActiveChange]);

  useEffect(() => {
    return () => {
      onSessionActiveChange?.(false);
    };
  }, [onSessionActiveChange]);

  useEffect(() => {
    if (launchRequest && launchRequest.sectorId) {
      if (launchRequest.sectorId === 'diagnostic') {
        startDiagnostic(launchRequest.mode || 'practice');
      } else {
        const track = TRACK_PILLS.some((t) => t.id === launchRequest.sectorId)
          ? (launchRequest.sectorId as TrackFilter)
          : 'all';
        startBatchSession(track, 1, launchRequest.mode || 'practice');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchRequest?.nonce]);

  const handleFinishExam = useCallback(() => {
    if (finished) return;
    setFinished(true);
    setPreviewGateHit(false);

    let correct = 0;
    const breakdown: Record<string, { correct: number; total: number }> = {};
    for (const q of sessionQs) {
      if (!breakdown[q.category]) breakdown[q.category] = { correct: 0, total: 0 };
      breakdown[q.category].total += 1;
      if (answers[q.id] === q.correctIndex) {
        correct += 1;
        breakdown[q.category].correct += 1;
      }
    }
    const pct = sessionQs.length > 0 ? Math.round((correct / sessionQs.length) * 100) : 0;
    const bonusXp = pct >= 60 ? 100 : 25;
    setSessionXp((prev) => prev + bonusXp);

    if (pct >= 60) {
      onGameEvent?.('levelup', bonusXp);
    } else if (studyMode === 'exam' && correct > 0) {
      onGameEvent?.('correct', bonusXp);
    }

    // Save batch progress (for full playable batches and Batch 1 / Diagnostic)
    if (!isPreviewLimited) {
      const updated = saveBatchResult(activeTrack, activeBatch, pct);
      setBatchProgress(updated);
    }

    const sectorKey = isDiagnosticRun
      ? 'diagnostic'
      : activeTrack === 'all'
        ? 'diagnostic'
        : activeTrack;
    onUnitCompleted?.(sectorKey, pct);

    if (student?.phone) {
      saveExamAttempt({
        student_phone: student.phone,
        sector: `${sectorKey}_b${activeBatch}`,
        mode: studyMode,
        score_pct: pct,
        correct_count: correct,
        total_count: sessionQs.length,
        breakdown,
      }).then(() => onAttemptSaved());
    }
  }, [
    finished,
    sessionQs,
    answers,
    studyMode,
    isPreviewLimited,
    activeTrack,
    activeBatch,
    isDiagnosticRun,
    student,
    onGameEvent,
    onUnitCompleted,
    onAttemptSaved,
  ]);

  useEffect(() => {
    if (!active || finished || previewGateHit || studyMode !== 'exam') return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          handleFinishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [active, finished, previewGateHit, studyMode, handleFinishExam]);

  const batchCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    const inTrack =
      selectedTrack === 'all' ? questions : questions.filter((q) => q.sector === selectedTrack);
    for (const q of inTrack) {
      const b = q.batch ?? 1;
      counts[b] = (counts[b] || 0) + 1;
    }
    return counts;
  }, [questions, selectedTrack]);

  const filteredLessons = useMemo(() => {
    if (selectedTrack === 'all') return LESSON_MODULES;
    return LESSON_MODULES.filter((l) => l.sector === selectedTrack);
  }, [selectedTrack]);

  const completedInTrack = useMemo(
    () => countCompletedBatches(batchProgress, selectedTrack),
    [batchProgress, selectedTrack],
  );
  const remainingInTrack = Math.max(0, TOTAL_BATCHES - completedInTrack);

  function handleExitLesson() {
    playClick();
    setActive(false);
    setFinished(false);
    setPreviewGateHit(false);
    onSessionActiveChange?.(false);
    onExitToPath?.();
  }

  function handleSelectOption(q: SSWQuestion, optionIndex: number) {
    if (studyMode === 'practice' && checkedIds[q.id]) return;
    playClick();
    setAnswers((a) => ({ ...a, [q.id]: optionIndex }));
  }

  function handleCheckPracticeAnswer(q: SSWQuestion) {
    const chosen = answers[q.id];
    if (chosen === undefined || checkedIds[q.id]) return;

    setCheckedIds((prev) => ({ ...prev, [q.id]: true }));
    const isRight = chosen === q.correctIndex;

    if (isRight) {
      const nextCombo = sessionCombo + 1;
      const earned = 25 + Math.min(nextCombo, 5) * 5;
      setSessionCombo(nextCombo);
      setMaxSessionCombo((best) => Math.max(best, nextCombo));
      setSessionXp((prev) => prev + earned);
      setLastAwardXp(earned);
      if (onGameEvent) {
        onGameEvent('correct', earned, 'answer');
      } else {
        playCorrect(nextCombo);
      }
    } else {
      setSessionCombo(0);
      setLastAwardXp(0);
      if (onGameEvent) {
        onGameEvent('wrong', 0, 'answer');
      } else {
        playWrong();
      }
    }
  }

  function handleAdvanceNext() {
    playClick();
    if (idx < sessionQs.length - 1) {
      setIdx((i) => i + 1);
    } else if (isPreviewLimited && fullBatchCount > sessionQs.length) {
      setPreviewGateHit(true);
    } else {
      handleFinishExam();
    }
  }

  // Keyboard shortcuts during active quiz (1-4 to pick, Enter to check/continue)
  useEffect(() => {
    if (!active || finished || previewGateHit || sessionQs.length === 0) return;
    const currentQ = sessionQs[idx];
    if (!currentQ) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '4') {
        const oi = Number(e.key) - 1;
        if (oi < currentQ.options.length) {
          handleSelectOption(currentQ, oi);
        }
      } else if (e.key === 'Enter') {
        if (studyMode === 'practice') {
          if (!checkedIds[currentQ.id] && answers[currentQ.id] !== undefined) {
            e.preventDefault();
            handleCheckPracticeAnswer(currentQ);
          } else if (checkedIds[currentQ.id]) {
            e.preventDefault();
            handleAdvanceNext();
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, finished, previewGateHit, idx, sessionQs, answers, checkedIds, studyMode]);

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ===== EXAM HALL HUB: 2 TABS (10 EXAM BATCHES | 25 STUDY LESSONS) =====
  if (!active) {
    const nextUnfinishedBatch =
      BATCH_META.find((b) => !batchProgress[batchProgressKey(selectedTrack, b.batch)])?.batch || 1;
    const displayBankCount = Math.max(questions.length, EXPECTED_TOTAL_QUESTIONS);

    return (
      <div className="max-w-[740px] mx-auto space-y-5 pb-8">
        {/* Direct Headline + Live Total Question Count */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2
              className={
                isMy
                  ? 'font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
                  : 'text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
              }
            >
              {isMy ? 'SSW စာမေးပွဲနှင့် သင်ခန်းစာခန်းမ' : 'SSW Exam & Study Hall'}
            </h2>
            <p className={`text-xs sm:text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
              {isMy
                ? `မေးခွန်း ${displayBankCount.toLocaleString()}+ ပုဒ် (အသုတ် ၁၀ သုတ်) နှင့် သင်ခန်းစာ ၂၅ ခန်း`
                : `${displayBankCount.toLocaleString()}+ exam questions across 10 progressive batches and 25 study lessons`}
            </p>
          </div>

          {/* 2-Tab Hub Switcher */}
          <div className="inline-flex rounded-2xl bg-[#0D0F14] p-1 self-start shrink-0">
            <button
              type="button"
              onClick={() => {
                playClick();
                setHubTab('batches');
                setReadingLesson(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                hubTab === 'batches'
                  ? 'bg-[#242836] text-[#F5F2EC]'
                  : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'အသုတ် ၁၀ သုတ် စာမေးပွဲ' : '10 Exam Batches'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setHubTab('lessons');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                hubTab === 'lessons'
                  ? 'bg-[#242836] text-[#F5F2EC]'
                  : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'သင်ခန်းစာ ၂၅ ခန်း' : '25 Study Lessons'}
              </span>
            </button>
          </div>
        </div>

        {/* Compact Track Filter Pills */}
        {!readingLesson && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {TRACK_PILLS.map((track) => {
              const isSelected = selectedTrack === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedTrack(track.id);
                  }}
                  className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#F0B44C] text-[#1F1504]'
                      : 'bg-[#1B1E27] text-[#A1A6B4] hover:bg-[#242836] hover:text-[#F5F2EC]'
                  }`}
                >
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? track.my : track.en}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ===== TAB 1: 10-BATCH PROGRESSIVE TEST MAP ===== */}
        {hubTab === 'batches' && (
          <div className="space-y-5">
            {/* Progress Header + Study / Timed CBT Toggle */}
            <div className="rounded-[22px] bg-[#1B1E27] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div
                    className={`text-sm font-bold text-[#F5F2EC] ${
                      isMy ? 'font-my-heading' : ''
                    }`}
                  >
                    {isMy
                      ? `ပြီးစီးပြီး အသုတ် ${toMyNum(completedInTrack)} / ၁၀ — ကျန်ရှိသော အသုတ် ${toMyNum(remainingInTrack)} ခု`
                      : `Completed ${completedInTrack} / ${TOTAL_BATCHES} Batches — ${remainingInTrack} Batches Left`}
                  </div>
                  <div className="h-2.5 w-full sm:w-64 rounded-full bg-[#0D0F14] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#28C295] transition-all duration-500"
                      style={{
                        width: `${Math.max(
                          (completedInTrack / TOTAL_BATCHES) * 100,
                          completedInTrack > 0 ? 10 : 4,
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Study Mode vs Timed CBT Toggle */}
                <div className="inline-flex rounded-xl bg-[#0D0F14] p-1 self-start shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setStudyMode('practice');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      studyMode === 'practice'
                        ? 'bg-[#242836] text-[#F5F2EC]'
                        : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
                    }`}
                  >
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'လေ့ကျင့်မှု' : 'Study Mode'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setStudyMode('exam');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      studyMode === 'exam'
                        ? 'bg-[#242836] text-[#F5F2EC]'
                        : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
                    }`}
                  >
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'အချိန်မှတ် CBT' : 'Timed CBT'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Free 15-Min Diagnostic Card */}
            <div className="rounded-[24px] bg-[#1B1E27] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#28C295]">
                  <Award className="w-4 h-4" strokeWidth={2.2} />
                  <span>{isMy ? 'အခမဲ့ အမြန်စမ်းသပ်မှု' : 'Quick Free Diagnostic'}</span>
                </div>
                <h3
                  className={
                    isMy
                      ? 'font-my-heading text-base sm:text-lg font-bold text-[#F5F2EC]'
                      : 'text-lg font-bold text-[#F5F2EC]'
                  }
                >
                  {isMy ? '၁၅ မိနစ် Prometric အဆင့်စစ် Diagnostic' : '15-Min Prometric Readiness Check'}
                </h3>
                <p className={`text-xs text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                  {isMy
                    ? 'အသုတ် ၁ မှ မေးခွန်း ၁၅ ပုဒ်ကို ချက်ချင်းစမ်းဖြေပြီး Sensei ရှင်းလင်းချက် ရယူပါ။'
                    : 'Try 15 questions from Batch 1 right away with instant Burmese Sensei explanations.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startDiagnostic(studyMode)}
                className="btn-tactile btn-vermilion shrink-0 px-5 min-h-[48px] rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" strokeWidth={2.2} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? '၁၅ ပုဒ် စမ်းဖြေမည်' : 'Start 15-Q Check'}
                </span>
              </button>
            </div>

            {/* 10 Progressive Batch Cards (Batch 1 .. Batch 10) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {BATCH_META.map((meta) => {
                const rec = batchProgress[batchProgressKey(selectedTrack, meta.batch)];
                const isDone = Boolean(rec);
                const isPassed = (rec?.bestPct ?? 0) >= 60;
                const isNext = meta.batch === nextUnfinishedBatch;
                const qCount = batchCounts[meta.batch] || 0;
                const isFreeBatch = meta.batch === 1;

                return (
                  <button
                    key={meta.batch}
                    type="button"
                    disabled={qCount === 0}
                    onClick={() => startBatchSession(selectedTrack, meta.batch, studyMode)}
                    className={`text-left rounded-[22px] p-4 sm:p-5 transition flex flex-col justify-between gap-3.5 cursor-pointer disabled:opacity-50 ${
                      isNext
                        ? 'bg-[#242836] border-2 border-[#28C295] shadow-[0_4px_0_#0A0C10]'
                        : isPassed
                          ? 'bg-[#1B1E27] border-2 border-[#F0B44C]/45 hover:bg-[#222634]'
                          : 'bg-[#1B1E27] border-2 border-transparent hover:bg-[#222634]'
                    }`}
                  >
                    <div className="space-y-2">
                      {/* Top Row: Batch Number Badge + Mastery / Access Chip */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-extrabold ${
                            isPassed
                              ? 'bg-[#F0B44C] text-[#1F1504]'
                              : isNext
                                ? 'bg-[#28C295] text-[#081C15]'
                                : 'bg-[#0D0F14] text-[#F5F2EC]'
                          } ${isMy ? 'font-my-heading' : 'font-latin'}`}
                        >
                          {isMy ? meta.title_my : meta.title_en}
                        </span>

                        {isDone ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold font-latin ${
                              isPassed
                                ? 'bg-[#132A23] text-[#28C295]'
                                : 'bg-[#2D151B] text-[#FF8F8C]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                            {rec.bestPct}%
                          </span>
                        ) : isFreeBatch ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#132A23] text-[#28C295] text-[11px] font-bold">
                            {isMy ? 'အခမဲ့ (Free)' : 'Free'}
                          </span>
                        ) : isPro ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#132A23] text-[#28C295] text-[11px] font-bold">
                            {isMy ? 'Pro ဖွင့်ပြီး' : 'Unlocked'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0D0F14] text-[#F0B44C] text-[11px] font-bold">
                            <Lock className="w-3 h-3" strokeWidth={2.2} />
                            <span>{isMy ? 'အစမ်း ၃ ပုဒ် / Pro' : '3 Free / Pro'}</span>
                          </span>
                        )}
                      </div>

                      {/* Batch Level Subtitle */}
                      <div
                        className={`text-sm font-bold text-[#F5F2EC] ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? meta.level_my : meta.level_en}
                      </div>
                    </div>

                    {/* Footer Row: Question Count + Start Cue */}
                    <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                      <span className="font-latin font-bold text-[#A1A6B4]">
                        {qCount > 0
                          ? `${qCount} ${isMy ? 'မေးခွန်း' : 'Qs'}`
                          : isMy
                            ? 'ဖွင့်နေသည်...'
                            : 'Loading...'}
                      </span>
                      <span
                        className={`font-bold flex items-center gap-1 ${
                          isNext ? 'text-[#28C295]' : 'text-[#F0B44C]'
                        } ${isMy ? 'font-my-heading' : ''}`}
                      >
                        <span>
                          {isDone
                            ? isMy
                              ? 'ထပ်ဖြေမည်'
                              : 'Retry'
                            : isMy
                              ? 'စတင်ဖြေမည်'
                              : 'Start'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.4} />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ===== TAB 2: 25 STRUCTURED STUDY LESSONS ===== */}
        {hubTab === 'lessons' && !readingLesson && (
          <div className="space-y-3">
            {filteredLessons.map((lesson) => {
              const isLocked = !lesson.isFree && !isPro;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setReadingLesson(lesson);
                  }}
                  className="w-full text-left rounded-[22px] bg-[#1B1E27] hover:bg-[#222634] p-4 sm:p-5 transition flex items-start justify-between gap-3.5 cursor-pointer"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center font-extrabold font-latin text-xs shrink-0 ${
                        isLocked
                          ? 'bg-[#0D0F14] text-[#A1A6B4]'
                          : 'bg-[#132A23] text-[#28C295]'
                      }`}
                    >
                      {lesson.unitNumber}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-jp text-xs font-bold text-[#F0B44C]">
                          {lesson.title_ja}
                        </span>
                        <span className="text-[11px] font-latin text-[#A1A6B4]">
                          {lesson.durationMin}m
                        </span>
                      </div>
                      <h3
                        className={`text-sm sm:text-base font-bold text-[#F5F2EC] ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? lesson.title_my : lesson.title_en}
                      </h3>
                      <p
                        className={`text-xs text-[#A1A6B4] line-clamp-2 ${
                          isMy ? 'font-my-body' : ''
                        }`}
                      >
                        {isMy ? lesson.summary_my : lesson.summary_en}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-2">
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0D0F14] text-[#F0B44C] text-[11px] font-bold">
                        <Lock className="w-3 h-3" strokeWidth={2.2} />
                        <span>Pro</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-[#132A23] text-[#28C295] text-[11px] font-bold">
                        {isMy ? 'အခမဲ့' : 'Free'}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* ===== BURMESE SENSEI MINI-LESSON READER CARD ===== */}
        {hubTab === 'lessons' && readingLesson && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                playClick();
                setReadingLesson(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1B1E27] hover:bg-[#242836] text-xs font-bold text-[#F5F2EC] inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <ArrowLeft className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.2} />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'သင်ခန်းစာ ၂၅ ခန်းသို့ ပြန်သွားမည်' : 'Back to 25 Lessons'}
              </span>
            </button>

            <div className="rounded-[26px] bg-[#1B1E27] p-5 sm:p-6 space-y-5">
              {/* Lesson Header */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0D0F14] text-xs font-extrabold font-latin text-[#28C295]">
                    Unit {readingLesson.unitNumber}
                  </span>
                  <span className="text-xs font-semibold text-[#A1A6B4]">
                    {readingLesson.durationMin} {isMy ? 'မိနစ်' : 'min'}
                  </span>
                </div>
                <p className="font-jp text-sm font-bold text-[#F0B44C] pt-1">
                  {readingLesson.title_ja}
                </p>
                <h3
                  className={
                    isMy
                      ? 'font-my-display text-xl sm:text-2xl font-bold text-[#F5F2EC]'
                      : 'text-xl sm:text-2xl font-bold text-[#F5F2EC]'
                  }
                >
                  {isMy ? readingLesson.title_my : readingLesson.title_en}
                </h3>
                <p className={`text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? readingLesson.summary_my : readingLesson.summary_en}
                </p>
              </div>

              {/* 4 Concrete Burmese Sensei Study Rules */}
              {!readingLesson.isFree && !isPro ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#0D0F14] p-4 flex items-start gap-3">
                    <span className="w-6 h-6 rounded-lg bg-[#242836] text-[#F0B44C] text-xs font-extrabold font-latin flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p className={`text-sm text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                      {(isMy ? readingLesson.keyPoints_my : readingLesson.keyPoints_en)[0]}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#2D151B]/80 p-5 text-center space-y-3">
                    <Lock className="w-6 h-6 text-[#F0B44C] mx-auto" strokeWidth={2.2} />
                    <p className={`text-sm text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                      {isMy
                        ? 'ဤသင်ခန်းစာ၏ အပြည့်အစုံ Sensei မှတ်စုများနှင့် မေးခွန်းအသုတ် ၁၀ သုတ်လုံးကို Pro ဖြင့် ဖွင့်လှစ်လေ့လာပါ။'
                        : 'Unlock all 25 Sensei study lessons and all 10 progressive exam batches with Pro.'}
                    </p>
                    <button
                      type="button"
                      onClick={onRequireUpgrade}
                      className="btn-tactile btn-vermilion px-6 min-h-[48px] rounded-2xl text-sm font-bold cursor-pointer"
                    >
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {isMy ? 'KBZPay ဖြင့် Pro ဖွင့်မည်' : 'Unlock Pro via KBZPay'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    <h4
                      className={`text-sm font-bold text-[#F0B44C] ${
                        isMy ? 'font-my-heading' : ''
                      }`}
                    >
                      {isMy ? 'စာမေးပွဲအတွက် အဓိကမှတ်သားရန် ၄ ချက်' : '4 Key Exam Rules to Master'}
                    </h4>
                    {(isMy ? readingLesson.keyPoints_my : readingLesson.keyPoints_en).map(
                      (pt, pIdx) => (
                        <div
                          key={pIdx}
                          className="rounded-2xl bg-[#0D0F14] p-4 flex items-start gap-3"
                        >
                          <span className="w-6 h-6 rounded-lg bg-[#132A23] text-[#28C295] text-xs font-extrabold font-latin flex items-center justify-center shrink-0 mt-0.5">
                            {pIdx + 1}
                          </span>
                          <p className={`text-sm text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                            {pt}
                          </p>
                        </div>
                      ),
                    )}
                  </div>

                  {/* 3 Clickable Japanese Vocab Highlight Chips */}
                  {readingLesson.vocabHighlights.length > 0 && (
                    <div className="space-y-2.5">
                      <h4
                        className={`text-sm font-bold text-[#28C295] ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? 'အဓိက ဝေါဟာရများ (အသံနားထောင်ရန် နှိပ်ပါ)' : 'Key Vocabulary (Tap to Listen)'}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {readingLesson.vocabHighlights.map((v, vi) => (
                          <button
                            key={vi}
                            type="button"
                            onClick={() => speakJapanese(v.kanji, 0.85)}
                            className="rounded-2xl bg-[#0D0F14] hover:bg-[#242836] p-3.5 text-left transition cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-jp text-base font-bold text-[#F5F2EC]">
                                {v.kanji}
                              </span>
                              <Volume2 className="w-4 h-4 text-[#F0B44C] shrink-0" strokeWidth={2.2} />
                            </div>
                            <div className="font-jp text-xs text-[#F0B44C]">{v.reading}</div>
                            <div className="font-my-body text-xs text-[#A1A6B4]">{v.my}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Practice Recommended Batch CTA */}
                  <button
                    type="button"
                    onClick={() => {
                      const targetBatch = readingLesson.recommendedBatch;
                      const targetSector = readingLesson.sector;
                      setSelectedTrack(targetSector);
                      startBatchSession(targetSector, targetBatch, 'practice');
                    }}
                    className="btn-tactile btn-vermilion w-full min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" strokeWidth={2.2} />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy
                        ? `ဤသင်ခန်းစာအတွက် အသုတ် ${toMyNum(readingLesson.recommendedBatch)} စမ်းဖြေမည်`
                        : `Practice Batch ${readingLesson.recommendedBatch} for This Lesson`}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===== FREE 3-QUESTION PREVIEW GATE ON BATCHES 2..10 =====
  if (previewGateHit && !finished) {
    const remainingQs = Math.max(0, fullBatchCount - sessionQs.length);
    return (
      <div className="fixed inset-0 z-50 bg-[#12141A] flex items-center justify-center p-5">
        <div className="max-w-[460px] w-full rounded-[28px] bg-[#1B1E27] p-6 sm:p-7 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#2D151B] text-[#F0B44C] mx-auto flex items-center justify-center">
            <Lock className="w-7 h-7" strokeWidth={2.2} />
          </div>

          <div className="space-y-2">
            <h2
              className={
                isMy
                  ? 'font-my-display text-2xl font-bold text-[#F5F2EC]'
                  : 'text-2xl font-extrabold text-[#F5F2EC]'
              }
            >
              {isMy
                ? `အသုတ် ${toMyNum(activeBatch)} အစမ်း ၃ ပုဒ် ပြီးဆုံးပါပြီ`
                : `Batch ${activeBatch} Free Preview Complete`}
            </h2>
            <p className={`text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
              {isMy
                ? `ဤအသုတ်၏ ကျန်ရှိသော မေးခွန်း ${remainingQs} ပုဒ်နှင့် အသုတ် ၁၀ သုတ်လုံး (မေးခွန်း ${Math.max(questions.length, EXPECTED_TOTAL_QUESTIONS).toLocaleString()}+) ကို KBZPay Pro ဖြင့် ဖွင့်လှစ်ပါ။`
                : `Unlock the remaining ${remainingQs} questions in Batch ${activeBatch} and all 10 batches (${Math.max(questions.length, EXPECTED_TOTAL_QUESTIONS).toLocaleString()}+ questions) with Pro.`}
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => {
                handleExitLesson();
                onRequireUpgrade();
              }}
              className="btn-tactile btn-vermilion w-full min-h-[52px] rounded-2xl text-sm font-bold cursor-pointer"
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'KBZPay ဖြင့် Pro ဖွင့်မည်' : 'Unlock All 10 Batches via KBZPay'}
              </span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleFinishExam}
                className="btn-tactile btn-jade min-h-[48px] rounded-2xl text-xs font-bold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? '၃ ပုဒ် ရလဒ်ကြည့်မည်' : 'View 3-Q Score'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExitLesson}
                className="btn-tactile btn-neutral min-h-[48px] rounded-2xl text-xs font-bold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'အသုတ်များသို့ ပြန်မည်' : 'Back to Batches'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===== BATCH / LESSON COMPLETE CELEBRATION SCREEN (FULL VIEWPORT) =====
  if (finished) {
    let correct = 0;
    const catMap: Record<string, { correct: number; total: number }> = {};
    for (const q of sessionQs) {
      if (!catMap[q.category]) catMap[q.category] = { correct: 0, total: 0 };
      catMap[q.category].total += 1;
      if (answers[q.id] === q.correctIndex) {
        correct += 1;
        catMap[q.category].correct += 1;
      }
    }
    const pct = sessionQs.length > 0 ? Math.round((correct / sessionQs.length) * 100) : 0;
    const passed = pct >= 60;
    const mistakesCount = sessionQs.length - correct;
    const reviewItems =
      reviewFilter === 'mistakes' && mistakesCount > 0
        ? sessionQs
            .map((q, i) => ({ q, i }))
            .filter(({ q }) => answers[q.id] !== q.correctIndex)
        : sessionQs.map((q, i) => ({ q, i }));

    const completedAfter = countCompletedBatches(batchProgress, activeTrack);
    const leftAfter = Math.max(0, TOTAL_BATCHES - completedAfter);
    const hasNextBatch = activeBatch < TOTAL_BATCHES;
    const nextBatchNum = activeBatch + 1;

    return (
      <div className="fixed inset-0 z-50 bg-[#12141A] overflow-y-auto">
        <div className="max-w-[600px] mx-auto px-5 pt-6 pb-16 space-y-6">
          {/* Top bar */}
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-xl bg-[#1B1E27] text-xs font-extrabold text-[#F0B44C]">
              {isDiagnosticRun
                ? isMy
                  ? 'Diagnostic စာမေးပွဲ'
                  : 'Diagnostic'
                : isMy
                  ? `အသုတ် ${toMyNum(activeBatch)} / ၁၀`
                  : `Batch ${activeBatch} / ${TOTAL_BATCHES}`}
            </span>
            <button
              type="button"
              onClick={handleExitLesson}
              className="w-10 h-10 rounded-full bg-[#1B1E27] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" strokeWidth={2.2} />
            </button>
          </div>

          {/* Celebration Hero Card */}
          <div className="rounded-[28px] bg-[#1B1E27] p-6 text-center space-y-5">
            <div
              className={`w-24 h-24 rounded-full mx-auto flex flex-col items-center justify-center ${
                passed
                  ? 'bg-[#132A23] ring-4 ring-[#28C295]/40'
                  : 'bg-[#2D151B] ring-4 ring-[#E5534B]/40'
              }`}
            >
              <span
                className={`text-3xl font-extrabold font-latin leading-none ${
                  passed ? 'text-[#28C295]' : 'text-[#E5534B]'
                }`}
              >
                {pct}%
              </span>
              <span className="text-[11px] font-bold text-[#A1A6B4] font-latin mt-1">
                {correct}/{sessionQs.length}
              </span>
            </div>

            <div className="space-y-1.5">
              <h2
                className={
                  isMy
                    ? 'font-my-display text-xl sm:text-2xl font-bold text-[#F5F2EC]'
                    : 'text-2xl font-extrabold text-[#F5F2EC]'
                }
              >
                {activeBatch === 1 && leftAfter === 9
                  ? isMy
                    ? 'အသုတ် ၁ ပြီးဆုံးပါပြီ — နောက်ထပ် အသုတ် ၉ ခု ကျန်ရှိပါသေးသည်'
                    : 'Batch 1 Complete — 9 More Batches Waiting for You'
                  : isMy
                    ? `အသုတ် ${toMyNum(activeBatch)} ပြီးဆုံးပါပြီ — ကျန်ရှိသော အသုတ် ${toMyNum(leftAfter)} ခု`
                    : `Batch ${activeBatch} Complete — ${leftAfter} Batches Left`}
              </h2>
              <p className={`text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                {passed
                  ? isMy
                    ? 'Prometric တရားဝင်အောင်မှတ် 60% နှင့်အထက် ရရှိထားပါသည်။'
                    : 'You cleared the official 60% Prometric SSW passing benchmark.'
                  : isMy
                    ? 'အောက်ပါ အမှားပြန်လည်စစ်ဆေးချက်ကို ဖတ်ပြီး ဆက်လက်လေ့ကျင့်ပါ။'
                    : 'Review your missed explanations below and continue to the next batch.'}
              </p>
            </div>

            {/* Clean Stat Trio */}
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-2xl bg-[#0D0F14] p-3">
                <div className="text-lg font-extrabold font-latin text-[#28C295]">
                  +{sessionXp} XP
                </div>
                <div className="text-[11px] text-[#A1A6B4] mt-0.5">
                  {isMy ? 'ရရှိ XP' : 'XP Earned'}
                </div>
              </div>
              <div className="rounded-2xl bg-[#0D0F14] p-3">
                <div className="text-lg font-extrabold font-latin text-[#F5F2EC]">
                  {completedAfter}/{TOTAL_BATCHES}
                </div>
                <div className="text-[11px] text-[#A1A6B4] mt-0.5">
                  {isMy ? 'ပြီးစီးအသုတ်' : 'Batches Done'}
                </div>
              </div>
              <div className="rounded-2xl bg-[#0D0F14] p-3">
                <div className="text-lg font-extrabold font-latin text-[#F0B44C]">
                  x{Math.max(1, maxSessionCombo)}
                </div>
                <div className="text-[11px] text-[#A1A6B4] mt-0.5">
                  {isMy ? 'ဆက်တိုက်မှန်' : 'Best Streak'}
                </div>
              </div>
            </div>

            {/* Dominant Next-Batch Thumb CTA + Secondary Controls */}
            <div className="space-y-3 pt-2">
              {hasNextBatch ? (
                <button
                  type="button"
                  onClick={() => startBatchSession(activeTrack, nextBatchNum, studyMode)}
                  className="btn-tactile btn-jade w-full min-h-[54px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy
                      ? `အသုတ် ${toMyNum(nextBatchNum)} ဆက်ဖြေမည်`
                      : `Continue to Batch ${nextBatchNum}`}
                  </span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleExitLesson}
                  className="btn-tactile btn-jade w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'အသုတ် ၁၀ သုတ်လုံးသို့ ပြန်သွားမည်' : 'Return to All 10 Batches'}
                  </span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    isDiagnosticRun
                      ? startDiagnostic(studyMode)
                      : startBatchSession(activeTrack, activeBatch, studyMode)
                  }
                  className="btn-tactile btn-neutral min-h-[48px] rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'ထပ်ဖြေမည်' : 'Retry Batch'}
                  </span>
                </button>
                {!isPro ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleExitLesson();
                      onRequireUpgrade();
                    }}
                    className="btn-tactile btn-vermilion min-h-[48px] rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" strokeWidth={2.2} />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'Pro ဖွင့်မည်' : 'Unlock Pro'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleExitLesson}
                    className="btn-tactile btn-gold min-h-[48px] rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" strokeWidth={2.2} />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'အသုတ် ၁၀ သုတ်' : 'All Batches'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Category Mastery Bars */}
          <div className="rounded-[24px] bg-[#1B1E27] p-5 space-y-3.5">
            <h3
              className={
                isMy
                  ? 'font-my-heading text-base font-bold text-[#F5F2EC]'
                  : 'text-base font-bold text-[#F5F2EC]'
              }
            >
              {isMy ? 'ကဏ္ဍအလိုက် ကျွမ်းကျင်မှု' : 'Category Mastery'}
            </h3>
            <div className="space-y-3">
              {Object.entries(catMap).map(([cat, st]) => {
                const cp = Math.round((st.correct / st.total) * 100);
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-[#F5F2EC] font-medium truncate">{cat}</span>
                      <span
                        className={`font-bold font-latin shrink-0 ${
                          cp >= 60 ? 'text-[#28C295]' : 'text-[#E5534B]'
                        }`}
                      >
                        {st.correct}/{st.total} ({cp}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#0D0F14] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          cp >= 60 ? 'bg-[#28C295]' : 'bg-[#E5534B]'
                        }`}
                        style={{ width: `${cp}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mistake & Answer Review */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3
                className={
                  isMy
                    ? 'font-my-heading text-base font-bold text-[#F5F2EC]'
                    : 'text-base font-bold text-[#F5F2EC]'
                }
              >
                {isMy ? 'မေးခွန်းများ ပြန်လည်စစ်ဆေးရန်' : 'Answer Review'}
              </h3>
              {mistakesCount > 0 && (
                <div className="inline-flex rounded-xl bg-[#0D0F14] p-1">
                  <button
                    type="button"
                    onClick={() => setReviewFilter('mistakes')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      reviewFilter === 'mistakes' ? 'bg-[#242836] text-[#F5F2EC]' : 'text-[#A1A6B4]'
                    }`}
                  >
                    {isMy ? `အမှား (${mistakesCount})` : `Missed (${mistakesCount})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      reviewFilter === 'all' ? 'bg-[#242836] text-[#F5F2EC]' : 'text-[#A1A6B4]'
                    }`}
                  >
                    {isMy ? 'အားလုံး' : 'All'}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3.5">
              {reviewItems.map(({ q, i }) => {
                const chosen = answers[q.id];
                const ok = chosen === q.correctIndex;
                return (
                  <div key={q.id} className="rounded-[24px] bg-[#1B1E27] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {ok ? (
                          <CheckCircle2
                            className="w-5 h-5 text-[#28C295] shrink-0"
                            strokeWidth={2.2}
                          />
                        ) : (
                          <XCircle className="w-5 h-5 text-[#E5534B] shrink-0" strokeWidth={2.2} />
                        )}
                        <span className="text-xs font-bold text-[#A1A6B4] font-latin">
                          Q{i + 1}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakJapanese(q.question_ja, 0.9)}
                        className="w-9 h-9 rounded-full bg-[#242836] text-[#F0B44C] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                        aria-label="Listen Japanese"
                      >
                        <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                      </button>
                    </div>

                    <p className="font-jp text-[15px] font-bold text-[#F5F2EC]">{q.question_ja}</p>
                    <p className="font-my-body text-sm text-[#A1A6B4]">{q.question_my}</p>

                    <div className="space-y-2 text-xs">
                      <div className="p-3 rounded-2xl bg-[#132A23]">
                        <span className="text-[#28C295] font-bold block mb-0.5">
                          {isMy ? 'အဖြေမှန်' : 'Correct Answer'}
                        </span>
                        <span className="font-jp text-[#F5F2EC] font-medium block">
                          {q.options[q.correctIndex]?.ja}
                        </span>
                        <span className="font-my-body text-[#A1A6B4] block mt-0.5">
                          {q.options[q.correctIndex]?.my}
                        </span>
                      </div>

                      {!ok && chosen !== undefined && (
                        <div className="p-3 rounded-2xl bg-[#2D151B]">
                          <span className="text-[#E5534B] font-bold block mb-0.5">
                            {isMy ? 'သင်ရွေးချယ်ခဲ့သောအဖြေ' : 'Your Answer'}
                          </span>
                          <span className="font-jp text-[#F5F2EC] block">
                            {q.options[chosen]?.ja}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#0D0F14] space-y-1">
                      <div className="text-xs font-bold text-[#F0B44C]">
                        {isMy ? 'Sensei ရှင်းလင်းချက်' : 'Sensei Explanation'}
                      </div>
                      <p className="font-my-body text-sm text-[#F5F2EC]">{q.explanation_my}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===== DISTRACTION-FREE FULL-VIEWPORT ACTIVE QUIZ SCREEN =====
  const currentQ = sessionQs[idx];
  if (!currentQ) return null;

  const chosenIdx = answers[currentQ.id];
  const isChecked = studyMode === 'practice' && Boolean(checkedIds[currentQ.id]);
  const isCurrentCorrect = isChecked && chosenIdx === currentQ.correctIndex;
  const progressUnits =
    studyMode === 'practice'
      ? Object.keys(checkedIds).length
      : Math.max(idx + 1, Object.keys(answers).length);
  const progressPct =
    sessionQs.length > 0 ? Math.min(100, Math.round((progressUnits / sessionQs.length) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#12141A] flex flex-col">
      {/* Single 48px Distraction-Free Top Bar */}
      <header className="h-12 px-4 max-w-[640px] mx-auto w-full flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={handleExitLesson}
          className="w-9 h-9 rounded-full text-[#A1A6B4] hover:text-[#F5F2EC] hover:bg-[#1B1E27] flex items-center justify-center cursor-pointer transition shrink-0"
          aria-label={isMy ? 'ထွက်ရန်' : 'Exit lesson'}
        >
          <X className="w-5 h-5" strokeWidth={2.4} />
        </button>

        {/* Smooth Animated Progress Bar */}
        <div className="flex-1 h-3 rounded-full bg-[#0D0F14] overflow-hidden relative">
          <div
            className="progress-sheen h-full rounded-full bg-[#28C295] transition-all duration-300 ease-out"
            style={{ width: `${Math.max(progressPct, 4)}%` }}
          />
        </div>

        {/* Right Slot: Timer (Exam) or Combo (Practice) + Grid */}
        <div className="flex items-center gap-1.5 shrink-0">
          {studyMode === 'exam' && (
            <div
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold font-latin ${
                secondsLeft < 120
                  ? 'bg-[#2D151B] text-[#E5534B]'
                  : 'bg-[#1B1E27] text-[#F0B44C]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>{fmtTime(secondsLeft)}</span>
            </div>
          )}

          {studyMode === 'practice' && sessionCombo >= 2 && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#1B1E27] text-xs font-extrabold font-latin text-[#F0B44C]">
              <Flame className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>x{sessionCombo}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              playClick();
              setShowGrid((g) => !g);
            }}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold font-latin flex items-center gap-1 cursor-pointer transition ${
              showGrid
                ? 'bg-[#242836] text-[#F5F2EC]'
                : 'bg-[#1B1E27] text-[#A1A6B4] hover:text-[#F5F2EC]'
            }`}
            aria-label="Question grid"
          >
            <Grid className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>
              {idx + 1}/{sessionQs.length}
            </span>
          </button>

          {studyMode === 'exam' && (
            <button
              type="button"
              onClick={() => {
                playClick();
                setFlagged((f) => ({ ...f, [currentQ.id]: !f[currentQ.id] }));
              }}
              className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition ${
                flagged[currentQ.id]
                  ? 'bg-[#F0B44C]/20 text-[#F0B44C]'
                  : 'bg-[#1B1E27] text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
              aria-label="Flag question"
            >
              <Flag className="w-3.5 h-3.5" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Question Grid Overlay */}
      {showGrid && (
        <div className="px-4 pb-3 max-w-[640px] mx-auto w-full shrink-0">
          <div className="rounded-2xl bg-[#1B1E27] p-3.5 shadow-xl max-h-48 overflow-y-auto">
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {sessionQs.map((q, i) => {
                const isAns = answers[q.id] !== undefined;
                const isChk = Boolean(checkedIds[q.id]);
                const isRight = isChk && answers[q.id] === q.correctIndex;
                const isFlg = Boolean(flagged[q.id]);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setIdx(i);
                      setShowGrid(false);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold font-latin relative cursor-pointer transition ${
                      i === idx
                        ? 'bg-[#F0B44C] text-[#1F1504]'
                        : isChk
                          ? isRight
                            ? 'bg-[#132A23] text-[#28C295]'
                            : 'bg-[#2D151B] text-[#E5534B]'
                          : isAns
                            ? 'bg-[#242836] text-[#F5F2EC]'
                            : 'bg-[#0D0F14] text-[#A1A6B4]'
                    }`}
                  >
                    {i + 1}
                    {isFlg && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F0B44C] absolute top-1 right-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Focused Question Body */}
      <div className="flex-1 overflow-y-auto px-5 pt-2 pb-36 max-w-[600px] mx-auto w-full">
        {/* Compact Single Utility Row: Audio + 0.7x + Furigana + Burmese */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speakJapanese(currentQ.question_ja, 0.9)}
              className="w-10 h-10 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center cursor-pointer transition"
              aria-label={isMy ? 'ဂျပန်အသံနားထောင်' : 'Listen Japanese'}
            >
              <Volume2 className="w-4 h-4" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => speakJapanese(currentQ.question_ja, 0.7)}
              className="h-9 px-3 rounded-full bg-[#1B1E27] hover:bg-[#242836] text-xs font-bold font-latin text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer transition"
            >
              0.7x
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowReading((r) => !r);
              }}
              className={`h-9 px-3 rounded-full text-xs font-bold font-jp cursor-pointer transition ${
                showReading
                  ? 'bg-[#F0B44C]/18 text-[#F0B44C]'
                  : 'bg-[#1B1E27] text-[#6E6C67]'
              }`}
              aria-label="Toggle Furigana"
            >
              あ
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowBurmese((b) => !b);
              }}
              className={`h-9 px-3 rounded-full text-xs font-bold font-my-heading cursor-pointer transition ${
                showBurmese
                  ? 'bg-[#28C295]/18 text-[#28C295]'
                  : 'bg-[#1B1E27] text-[#6E6C67]'
              }`}
              aria-label="Toggle Burmese"
            >
              မြန်
            </button>
          </div>
        </div>

        {/* Generous Question Prompt */}
        <div className="space-y-2">
          <p className="font-jp text-[19px] sm:text-[21px] font-bold text-[#F5F2EC] leading-relaxed">
            {currentQ.question_ja}
          </p>
          {showReading && currentQ.reading_ja && (
            <p className="font-jp text-[13px] text-[#F0B44C] leading-relaxed">
              {currentQ.reading_ja}
            </p>
          )}
          {showBurmese && (
            <p className="font-my-body text-[15px] text-[#A1A6B4] pt-0.5">
              {currentQ.question_my}
            </p>
          )}
        </div>

        {/* 4 Chunky Tactile Choice Tiles */}
        <div className="space-y-3 mt-5">
          {currentQ.options.map((opt, oi) => {
            const isSelected = chosenIdx === oi;
            const isCorrectOpt = oi === currentQ.correctIndex;
            let state: 'idle' | 'selected' | 'correct' | 'wrong' = 'idle';
            if (isChecked) {
              if (isCorrectOpt) state = 'correct';
              else if (isSelected) state = 'wrong';
            } else if (isSelected) {
              state = 'selected';
            }

            return (
              <button
                key={oi}
                type="button"
                disabled={isChecked}
                data-state={state}
                onClick={() => handleSelectOption(currentQ, oi)}
                className="choice-tile w-full text-left px-4 py-3.5 rounded-2xl flex items-start gap-3.5 cursor-pointer disabled:cursor-default"
              >
                <span
                  className={`w-7 h-7 rounded-lg text-xs font-extrabold font-latin flex items-center justify-center shrink-0 mt-0.5 transition ${
                    state === 'correct'
                      ? 'bg-[#28C295] text-[#081C15]'
                      : state === 'wrong'
                        ? 'bg-[#E5534B] text-[#FFF8F7]'
                        : state === 'selected'
                          ? 'bg-[#F0B44C] text-[#1F1504]'
                          : 'bg-[#242836] text-[#A1A6B4]'
                  }`}
                >
                  {oi + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-jp text-[15px] sm:text-base font-semibold text-[#F5F2EC] leading-snug">
                    {opt.ja}
                  </div>
                  {showBurmese && (
                    <div className="font-my-body text-[13px] text-[#A1A6B4] mt-0.5 leading-relaxed">
                      {opt.my}
                    </div>
                  )}
                </div>
                {state === 'correct' && (
                  <CheckCircle2
                    className="w-5 h-5 text-[#28C295] shrink-0 mt-1"
                    strokeWidth={2.4}
                  />
                )}
                {state === 'wrong' && (
                  <XCircle className="w-5 h-5 text-[#E5534B] shrink-0 mt-1" strokeWidth={2.4} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== PRACTICE MODE: PINNED CHECK BAR (STEP 1) ===== */}
      {studyMode === 'practice' && !isChecked && (
        <div className="fixed inset-x-0 bottom-0 z-50 bg-[#12141A] border-t border-[#242836] px-5 pt-3 safe-bottom">
          <div className="max-w-[600px] mx-auto">
            <button
              type="button"
              disabled={chosenIdx === undefined}
              onClick={() => handleCheckPracticeAnswer(currentQ)}
              className={`btn-tactile w-full min-h-[52px] rounded-2xl font-bold text-sm transition cursor-pointer ${
                chosenIdx !== undefined
                  ? 'btn-jade'
                  : 'bg-[#242836] text-[#6E6C67] cursor-not-allowed'
              }`}
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'စစ်ဆေးမည်' : 'Check Answer'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ===== PRACTICE MODE: SLIDE-UP COLORED FEEDBACK DRAWER (STEP 2) ===== */}
      {studyMode === 'practice' && isChecked && (
        <div
          className={`feedback-drawer-enter fixed inset-x-0 bottom-0 z-[60] rounded-t-[24px] px-5 pt-5 safe-bottom shadow-2xl max-h-[72vh] overflow-y-auto ${
            isCurrentCorrect
              ? 'bg-[#132A23] border-t-2 border-[#28C295]'
              : 'bg-[#2D151B] border-t-2 border-[#E5534B]'
          }`}
        >
          <div className="max-w-[600px] mx-auto space-y-3.5 pb-1">
            {/* Result Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {isCurrentCorrect ? (
                  <CheckCircle2 className="w-6 h-6 text-[#28C295] shrink-0" strokeWidth={2.4} />
                ) : (
                  <XCircle className="w-6 h-6 text-[#E5534B] shrink-0" strokeWidth={2.4} />
                )}
                <span
                  className={`text-base font-bold ${
                    isCurrentCorrect ? 'text-[#28C295]' : 'text-[#FF8F8C]'
                  } ${isMy ? 'font-my-heading' : ''}`}
                >
                  {isCurrentCorrect
                    ? isMy
                      ? 'မှန်ကန်ပါသည်'
                      : 'Correct'
                    : isMy
                      ? 'အဖြေမှန်ကို မှတ်ထားပါ'
                      : 'Correct Answer'}
                </span>
              </div>

              {isCurrentCorrect && lastAwardXp > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#28C295]/20 text-xs font-extrabold font-latin text-[#6EE7C8]">
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={2.2} />+{lastAwardXp} XP
                </span>
              )}
            </div>

            {/* Show Correct Answer clearly when Wrong */}
            {!isCurrentCorrect && (
              <div className="rounded-2xl bg-[#12141A]/55 px-3.5 py-2.5 space-y-0.5">
                <div className="font-jp text-sm font-bold text-[#F5F2EC]">
                  {currentQ.options[currentQ.correctIndex]?.ja}
                </div>
                <div className="font-my-body text-xs text-[#A1A6B4]">
                  {currentQ.options[currentQ.correctIndex]?.my}
                </div>
              </div>
            )}

            {/* Concise Burmese Sensei Explanation */}
            <p className="font-my-body text-sm text-[#F5F2EC] leading-relaxed">
              {currentQ.explanation_my}
            </p>

            {/* Key Kanji Pills (Tap to Hear Audio) */}
            {currentQ.key_terms && currentQ.key_terms.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {currentQ.key_terms.map((kt, ki) => (
                  <button
                    key={ki}
                    type="button"
                    onClick={() => speakJapanese(kt.kanji, 0.85)}
                    className="w-full px-3 py-2 rounded-xl bg-[#12141A]/75 hover:bg-[#12141A] text-xs text-left cursor-pointer transition flex items-start gap-2.5"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#F0B44C] shrink-0 mt-0.5" strokeWidth={2.2} />
                    <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-jp font-bold text-[#F5F2EC] whitespace-nowrap shrink-0">{kt.kanji}</span>
                      <span className="font-jp text-[#F0B44C] whitespace-nowrap shrink-0">{kt.reading}</span>
                      <span className="font-my-body text-[#A1A6B4]">{kt.my}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Big Thumb-Reach Continue Button */}
            <button
              type="button"
              onClick={handleAdvanceNext}
              className={`btn-tactile w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                isCurrentCorrect ? 'btn-jade' : 'btn-vermilion'
              }`}
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {idx < sessionQs.length - 1
                  ? isMy
                    ? 'ဆက်သွားမည်'
                    : 'Continue'
                  : isPreviewLimited && fullBatchCount > sessionQs.length
                    ? isMy
                      ? 'ဆက်လက်ဖွင့်ရန် ကြည့်မည်'
                      : 'Unlock Remaining Questions'
                    : isMy
                      ? 'ရလဒ်ကြည့်မည်'
                      : 'See Results'}
              </span>
              <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      )}

      {/* ===== TIMED CBT MODE: BOTTOM PREV / NEXT / SUBMIT BAR ===== */}
      {studyMode === 'exam' && (
        <div className="fixed inset-x-0 bottom-0 z-50 bg-[#12141A] border-t border-[#242836] px-5 pt-3 safe-bottom">
          <div className="max-w-[600px] mx-auto flex items-center gap-3">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => {
                playClick();
                setIdx((i) => Math.max(0, i - 1));
              }}
              className="btn-tactile btn-neutral px-4 min-h-[52px] rounded-2xl disabled:opacity-40 text-sm font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2.4} />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'ရှေ့' : 'Prev'}
              </span>
            </button>

            {idx < sessionQs.length - 1 ? (
              <button
                type="button"
                onClick={handleAdvanceNext}
                className="btn-tactile btn-jade flex-1 min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'နောက်တစ်ပုဒ်' : 'Next'}
                </span>
                <ChevronRight className="w-4 h-4" strokeWidth={2.4} />
              </button>
            ) : (
              <button
                type="button"
                onClick={
                  isPreviewLimited && fullBatchCount > sessionQs.length
                    ? () => setPreviewGateHit(true)
                    : handleFinishExam
                }
                className="btn-tactile btn-jade flex-1 min-h-[52px] rounded-2xl text-sm font-bold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'စာမေးပွဲအပ်ပြီး အမှတ်စစ်မည်' : 'Submit & Grade Exam'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
