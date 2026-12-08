import React, { useEffect, useMemo, useState } from 'react';
import {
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
  BookOpen,
  Eye,
  EyeOff,
  Flame,
  Shield,
} from 'lucide-react';
import type { SSWQuestion } from '../data/questionsKaigo';
import { speakJapanese } from '../lib/speech';
import { saveExamAttempt, type StudentProfile } from '../lib/api';

interface ExamSimulatorProps {
  questions: SSWQuestion[];
  lang: 'my' | 'en';
  student: StudentProfile | null;
  initialSector?: string;
  onRequireUpgrade: () => void;
  onAttemptSaved: () => void;
  onGameEvent?: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
}

const SECTORS = [
  { id: 'diagnostic', labelMy: '၁၅ မိနစ် အခမဲ့ Diagnostic', labelEn: 'Free 15-Min Diagnostic', jp: '実力診断', minutes: 15, count: 15, free: true },
  { id: 'kaigo_skills', labelMy: 'Kaigo ကျွမ်းကျင်မှုစာမေးပွဲ', labelEn: 'Kaigo Skills Evaluation', jp: '介護技能', minutes: 35, count: 40, free: false },
  { id: 'kaigo_japanese', labelMy: 'Kaigo ဂျပန်ဘာသာစာမေးပွဲ', labelEn: 'Kaigo Japanese Test', jp: '介護日本語', minutes: 20, count: 20, free: false },
  { id: 'food_service', labelMy: 'စားသောက်ဆိုင်လုပ်ငန်း (Food Service)', labelEn: 'Food Service SSW', jp: '外食業', minutes: 25, count: 20, free: false },
  { id: 'food_mfg', labelMy: 'အစားအသောက်ထုတ်လုပ်မှု (Food Mfg)', labelEn: 'Food Manufacturing SSW', jp: '飲食料品製造', minutes: 20, count: 15, free: false },
  { id: 'jft_hospitality', labelMy: 'JFT-Basic A2 & ဟိုတယ်ဝန်ဆောင်မှု', labelEn: 'JFT-Basic & Hospitality', jp: 'JFT・宿泊', minutes: 25, count: 25, free: false },
];

export const ExamSimulator: React.FC<ExamSimulatorProps> = ({
  questions,
  lang,
  student,
  initialSector,
  onRequireUpgrade,
  onAttemptSaved,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  const [selectedSector, setSelectedSector] = useState<string>(initialSector || 'diagnostic');
  const [studyMode, setStudyMode] = useState<'practice' | 'exam'>('practice');
  const [active, setActive] = useState(false);
  const [finished, setFinished] = useState(false);

  const [sessionQs, setSessionQs] = useState<SSWQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [gradedIds, setGradedIds] = useState<Record<string, boolean>>({});
  const [sessionCombo, setSessionCombo] = useState(0);
  const [maxSessionCombo, setMaxSessionCombo] = useState(0);
  const [showReading, setShowReading] = useState(true);
  const [showBurmese, setShowBurmese] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(900);

  useEffect(() => {
    if (!active && initialSector) {
      setSelectedSector(initialSector);
    }
  }, [initialSector, active]);

  useEffect(() => {
    if (!active || finished || studyMode !== 'exam') return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          handleFinishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, finished, studyMode]);

  const sectorStats = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of questions) {
      map[q.sector] = (map[q.sector] || 0) + 1;
    }
    map.diagnostic = Math.min(15, questions.filter((q) => q.isFree).length);
    return map;
  }, [questions]);

  function startSession(sectorId: string, mode: 'practice' | 'exam') {
    let pool: SSWQuestion[] = [];
    if (sectorId === 'diagnostic') {
      pool = questions.filter((q) => q.isFree).slice(0, 15);
    } else {
      const allSec = questions.filter((q) => q.sector === sectorId);
      pool = isPro ? allSec : allSec.filter((q) => q.isFree);
    }
    if (pool.length === 0) return;

    const meta = SECTORS.find((s) => s.id === sectorId);
    setSelectedSector(sectorId);
    setStudyMode(mode);
    setSessionQs(pool);
    setIdx(0);
    setAnswers({});
    setFlagged({});
    setGradedIds({});
    setSessionCombo(0);
    setMaxSessionCombo(0);
    setFinished(false);
    setShowGrid(false);
    setSecondsLeft((meta?.minutes || 15) * 60);
    setActive(true);
  }

  function handleSelectOption(q: SSWQuestion, optionIndex: number) {
    setAnswers((a) => ({ ...a, [q.id]: optionIndex }));

    if (!gradedIds[q.id]) {
      setGradedIds((prev) => ({ ...prev, [q.id]: true }));
      if (optionIndex === q.correctIndex) {
        const nextCombo = sessionCombo + 1;
        setSessionCombo(nextCombo);
        setMaxSessionCombo((best) => Math.max(best, nextCombo));
        onGameEvent?.('correct', 25 + nextCombo * 5, 'answer');
      } else {
        setSessionCombo(0);
        onGameEvent?.('wrong', 0, 'answer');
      }
    }
  }

  function handleFinishExam() {
    if (finished) return;
    setFinished(true);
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
    if (pct >= 60) {
      onGameEvent?.('levelup', 100);
    }
    if (student?.phone) {
      saveExamAttempt({
        student_phone: student.phone,
        sector: selectedSector,
        mode: studyMode,
        score_pct: pct,
        correct_count: correct,
        total_count: sessionQs.length,
        breakdown,
      }).then(() => onAttemptSaved());
    }
  }

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ===== LOBBY VIEW =====
  if (!active) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#EAB354] mb-1">Prometric CBT Simulator</p>
            <h2 className={isMy ? 'font-my-display text-2xl sm:text-3xl font-bold text-white' : 'text-2xl sm:text-3xl font-bold text-white'}>
              {isMy ? 'ဂျပန် SSW စာမေးပွဲ လေ့ကျင့်ခန်းများ' : 'Japan SSW Prometric CBT Exam Bank'}
            </h2>
          </div>
          <div className="inline-flex rounded-xl bg-[#0E1525] border border-slate-800 p-1 self-start">
            <button
              type="button"
              onClick={() => setStudyMode('practice')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                studyMode === 'practice' ? 'bg-[#E64860] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {isMy ? 'လေ့ကျင့်မှု (ချက်ချင်းရှင်းပြ)' : 'Study Mode (Instant Explain)'}
            </button>
            <button
              type="button"
              onClick={() => setStudyMode('exam')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                studyMode === 'exam' ? 'bg-[#E64860] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {isMy ? 'စာမေးပွဲစစ် (အချိန်မှတ်)' : 'Timed CBT Exam'}
            </button>
          </div>
        </div>

        {/* Highlight Free Diagnostic Card */}
        <div className="rounded-2xl border border-[#22C59B]/35 bg-gradient-to-br from-[#0E1E25] via-[#0E1525] to-[#0A101E] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#22C59B]">
                <Award className="w-4 h-4" />
                <span>{isMy ? 'အခမဲ့ စတင်စစ်ဆေးရန် (အကောင့်မလိုပါ)' : 'Free Diagnostic (No Payment Needed)'}</span>
              </div>
              <h3 className={isMy ? 'font-my-heading text-lg sm:text-xl font-bold text-white' : 'text-xl font-bold text-white'}>
                {isMy ? '၁၅ မိနစ် Prometric အဆင့်စစ် Diagnostic စာမေးပွဲ' : '15-Minute Official-Style SSW Diagnostic'}
              </h3>
              <p className={`text-sm text-slate-300 max-w-xl ${isMy ? 'font-my-body' : ''}`}>
                {isMy
                  ? 'မေးခွန်း ၁၅ ပုဒ် ဖြေဆိုပြီး သင်၏ အားနည်းချက်ကဏ္ဍ၊ အောင်မြင်နိုင်ခြေရာခိုင်နှုန်း နှင့် မြန်မာဘာသာ အသေးစိတ်ရှင်းလင်းချက်ကို ချက်ချင်းရယူပါ။'
                  : 'Complete 15 realistic Prometric questions across Kaigo, Food Service & JFT-Basic to get an instant pass probability and Burmese breakdown.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => startSession('diagnostic', studyMode)}
              className="shrink-0 px-5 py-3.5 rounded-xl bg-[#22C59B] hover:bg-[#1cb38c] text-[#070B14] font-bold text-sm transition cursor-pointer"
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'အခမဲ့ စတင်ဖြေဆိုမည်' : 'Start Free Diagnostic'}
              </span>
            </button>
          </div>
        </div>

        {/* All 5 Official SSW Tracks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SECTORS.filter((s) => s.id !== 'diagnostic').map((sec) => {
            const totalAvail = sectorStats[sec.id] || 0;
            const freeCount = questions.filter((q) => q.sector === sec.id && q.isFree).length;
            return (
              <div key={sec.id} className="desk-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-jp text-xs font-semibold text-[#EAB354] px-2.5 py-1 rounded-md bg-[#EAB354]/10 border border-[#EAB354]/25">
                      {sec.jp}
                    </span>
                    <span className="text-xs text-slate-400">
                      {totalAvail} {isMy ? 'မေးခွန်း' : 'Questions'} / {sec.minutes}m
                    </span>
                  </div>
                  <h3 className={isMy ? 'font-my-heading text-base font-bold text-white pt-1' : 'text-base font-bold text-white pt-1'}>
                    {isMy ? sec.labelMy : sec.labelEn}
                  </h3>
                  <p className={`text-xs text-slate-400 ${isMy ? 'font-my-body' : ''}`}>
                    {isPro
                      ? isMy
                        ? `Pro အကောင့်ဖြစ်သောကြောင့် မေးခွန်း ${totalAvail} ပုဒ်လုံး ဖြေဆိုနိုင်ပါပြီ။`
                        : `Pro unlocked: all ${totalAvail} questions available offline.`
                      : isMy
                        ? `အခမဲ့နမူနာ ${freeCount} ပုဒ် စမ်းသပ်ဖြေဆိုနိုင်သည် (Pro ဖြင့် ${totalAvail} ပုဒ်လုံး ဖွင့်မည်)။`
                        : `${freeCount} free sample questions included (${totalAvail} total with Pro).`}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => startSession(sec.id, studyMode)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#151F35] hover:bg-[#1d2b47] border border-slate-700 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    {isPro
                      ? isMy ? 'စတင်လေ့ကျင့်မည်' : 'Start Full Set'
                      : isMy ? `အခမဲ့ ${freeCount} ပုဒ် စမ်းမည်` : `Try ${freeCount} Free`}
                  </button>
                  {!isPro && (
                    <button
                      type="button"
                      onClick={onRequireUpgrade}
                      className="px-3.5 py-2.5 rounded-xl bg-[#E64860]/15 hover:bg-[#E64860]/25 border border-[#E64860]/35 text-[#ff8fa0] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Pro</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ===== RESULT SCORECARD VIEW =====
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

    return (
      <div className="space-y-6">
        <div className={`rounded-2xl border p-6 ${passed ? 'border-[#22C59B]/45 bg-[#0C1D1B]' : 'border-[#E64860]/45 bg-[#1D0F18]'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Award className={`w-4 h-4 ${passed ? 'text-[#22C59B]' : 'text-[#E64860]'}`} />
                <span>KaigoPass AI Readiness Report</span>
              </div>
              <h2 className={isMy ? 'font-my-display text-2xl sm:text-3xl font-bold text-white' : 'text-3xl font-bold text-white'}>
                {passed
                  ? isMy ? `ဂုဏ်ယူပါသည် — အောင်မှတ်ပြည့်မီသည် (${pct}%)` : `Passed Prometric Benchmark (${pct}%)`
                  : isMy ? `ထပ်မံလေ့ကျင့်ရန် လိုအပ်သေးသည် (${pct}%)` : `Needs More Practice (${pct}%)`}
              </h2>
              <p className={`text-sm text-slate-300 ${isMy ? 'font-my-body' : ''}`}>
                {isMy
                  ? `မေးခွန်း ${sessionQs.length} ပုဒ်တွင် ${correct} ပုဒ် မှန်ကန်ပါသည်။ (Prometric တရားဝင်အောင်မှတ် = 60% နှင့်အထက်)`
                  : `You answered ${correct} of ${sessionQs.length} correctly. Official Prometric SSW passing benchmark is 60%+.`}
              </p>
            </div>
            <div className="text-center px-6 py-4 rounded-2xl bg-[#070B14]/70 border border-slate-700/60 shrink-0">
              <div className={`text-4xl font-extrabold font-latin ${passed ? 'text-[#22C59B]' : 'text-[#E64860]'}`}>{pct}%</div>
              <div className="text-xs text-slate-400 mt-1">{correct} / {sessionQs.length}</div>
              {maxSessionCombo >= 2 && (
                <div className="text-[11px] font-bold text-[#EAB354] mt-1">
                  Max Combo x{maxSessionCombo >= 5 ? 5 : maxSessionCombo >= 3 ? 3 : 2}
                </div>
              )}
              {passed && (
                <div className="text-[11px] font-bold text-[#22C59B] mt-0.5">+100 XP Boss Clear</div>
              )}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(catMap).map(([cat, st]) => {
              const cp = Math.round((st.correct / st.total) * 100);
              return (
                <div key={cat} className="p-3.5 rounded-xl bg-[#070B14]/65 border border-slate-800">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-200 font-medium">{cat}</span>
                    <span className={cp >= 60 ? 'text-[#22C59B] font-semibold' : 'text-[#E64860] font-semibold'}>
                      {st.correct}/{st.total} ({cp}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${cp >= 60 ? 'bg-[#22C59B]' : 'bg-[#E64860]'}`}
                      style={{ width: `${cp}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setActive(false)}
              className="px-5 py-3 rounded-xl bg-[#151F35] hover:bg-[#1f2c48] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isMy ? 'ကဏ္ဍများသို့ ပြန်သွားမည်' : 'Back to Exam Tracks'}</span>
            </button>
            {!isPro && (
              <button
                type="button"
                onClick={onRequireUpgrade}
                className="px-5 py-3 rounded-xl bg-[#E64860] hover:bg-[#d63d54] text-white text-sm font-semibold cursor-pointer"
              >
                {isMy ? 'KBZPay ဖြင့် မေးခွန်း ၁၂၀+ လုံး ဖွင့်မည်' : 'Unlock All 120+ Questions via KBZPay'}
              </button>
            )}
          </div>
        </div>

        {/* Full Mistake & Answer Review */}
        <div className="space-y-4">
          <h3 className={isMy ? 'font-my-heading text-lg font-bold text-white' : 'text-lg font-bold text-white'}>
            {isMy ? 'မေးခွန်းတစ်ပုဒ်ချင်းစီ အသေးစိတ်ပြန်လည်စစ်ဆေးချက်' : 'Detailed Question-by-Question Burmese Review'}
          </h3>
          {sessionQs.map((q, i) => {
            const chosen = answers[q.id];
            const ok = chosen === q.correctIndex;
            return (
              <div key={q.id} className="desk-card rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {ok ? <CheckCircle2 className="w-5 h-5 text-[#22C59B] shrink-0" /> : <XCircle className="w-5 h-5 text-[#E64860] shrink-0" />}
                    <span className="text-xs font-semibold text-slate-400">Q{i + 1} / {q.category}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(q.question_ja)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                    aria-label="Listen Japanese"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="font-jp text-sm sm:text-base text-white font-medium">{q.question_ja}</p>
                <p className="font-my-body text-sm text-slate-300">{q.question_my}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#22C59B]/10 border border-[#22C59B]/35 text-slate-100">
                    <span className="text-[#22C59B] font-semibold block mb-0.5">{isMy ? 'အဖြေမှန်' : 'Correct Answer'}:</span>
                    <span className="font-jp block">{q.options[q.correctIndex]?.ja}</span>
                    <span className="font-my-body text-slate-300 block">{q.options[q.correctIndex]?.my}</span>
                  </div>
                  {!ok && chosen !== undefined && (
                    <div className="p-2.5 rounded-lg bg-[#E64860]/10 border border-[#E64860]/35 text-slate-100">
                      <span className="text-[#ff8fa0] font-semibold block mb-0.5">{isMy ? 'သင်ရွေးချယ်ခဲ့သောအဖြေ' : 'Your Choice'}:</span>
                      <span className="font-jp block">{q.options[chosen]?.ja}</span>
                      <span className="font-my-body text-slate-300 block">{q.options[chosen]?.my}</span>
                    </div>
                  )}
                </div>
                <div className="p-3.5 rounded-xl bg-[#070B14] border border-slate-800">
                  <div className="text-xs font-semibold text-[#EAB354] mb-1">
                    {isMy ? 'မြန်မာဘာသာ အသေးစိတ်ရှင်းလင်းချက်' : 'Expert Burmese Explanation'}
                  </div>
                  <p className="font-my-body text-sm text-slate-200">{q.explanation_my}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ===== ACTIVE PROMETRIC CBT EXAM VIEW =====
  const currentQ = sessionQs[idx];
  const chosenIdx = answers[currentQ.id];
  const revealNow = studyMode === 'practice' && chosenIdx !== undefined;
  const answeredCount = Object.keys(answers).length;
  const correctSoFar = sessionQs.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0,
  );
  const bossDamageCount = studyMode === 'practice' ? correctSoFar : answeredCount;
  const bossHpPct =
    sessionQs.length > 0
      ? Math.max(0, Math.round(((sessionQs.length - bossDamageCount) / sessionQs.length) * 100))
      : 100;
  const comboMult = sessionCombo >= 5 ? 5 : sessionCombo >= 3 ? 3 : sessionCombo >= 2 ? 2 : 1;

  return (
    <div className="space-y-4">
      {/* Prometric Boss HP Bar + Live Combo Multiplier */}
      <div className="rounded-2xl bg-[#0B1222]/95 border border-slate-700/70 px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-4 h-4 text-[#E64860] shrink-0" />
            <span className={`font-bold text-white truncate ${isMy ? 'font-my-heading' : ''}`}>
              {isMy ? 'Prometric Boss ခံနိုင်ရည် (HP)' : 'Prometric Boss HP'}
            </span>
            <span className="font-latin font-bold text-[#ff8fa0] shrink-0">{bossHpPct}%</span>
          </div>
          <div
            className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold font-latin flex items-center gap-1 shrink-0 transition ${
              comboMult >= 3
                ? 'bg-[#EAB354]/20 border-[#EAB354] text-[#FDE68A]'
                : comboMult === 2
                  ? 'bg-[#22C59B]/20 border-[#22C59B] text-[#6EE7C8]'
                  : 'bg-[#070B14] border-slate-700 text-slate-400'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${comboMult >= 2 ? 'text-[#EAB354]' : 'text-slate-500'}`} />
            <span>x{comboMult}</span>
            {sessionCombo >= 2 && <span className="text-[10px] opacity-85">({sessionCombo})</span>}
          </div>
        </div>
        <div className="h-2.5 rounded-full bg-[#060A15] border border-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${bossHpPct}%`,
              background:
                bossHpPct <= 35
                  ? 'linear-gradient(90deg, #22C59B 0%, #EAB354 100%)'
                  : 'linear-gradient(90deg, #E64860 0%, #F472B6 55%, #EAB354 100%)',
            }}
          />
        </div>
      </div>

      {/* Prometric Top HUD */}
      <div className="rounded-2xl bg-[#0E1525] border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActive(false)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-medium cursor-pointer"
          >
            {isMy ? 'ထွက်ရန်' : 'Exit'}
          </button>
          <span className="text-sm font-bold text-white">
            Q {idx + 1} / {sessionQs.length}
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">{currentQ.category}</span>
        </div>

        <div className="flex items-center gap-2">
          {studyMode === 'exam' && (
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
              secondsLeft < 120 ? 'bg-[#E64860]/20 text-[#ff8fa0]' : 'bg-[#070B14] text-[#EAB354] border border-slate-800'
            }`}>
              <Clock className="w-3.5 h-3.5" />
              <span>{fmtTime(secondsLeft)}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className="px-2.5 py-1.5 rounded-lg bg-[#151F35] border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Grid className="w-3.5 h-3.5" />
            <span>{answeredCount}/{sessionQs.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setFlagged((f) => ({ ...f, [currentQ.id]: !f[currentQ.id] }))}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              flagged[currentQ.id]
                ? 'bg-[#EAB354]/20 border-[#EAB354] text-[#EAB354]'
                : 'bg-[#151F35] border-slate-700 text-slate-400'
            }`}
            aria-label="Flag question"
          >
            <Flag className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Question Navigator Drawer */}
      {showGrid && (
        <div className="rounded-2xl bg-[#0E1525] border border-slate-800 p-4">
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {sessionQs.map((q, i) => {
              const isAns = answers[q.id] !== undefined;
              const isFlg = Boolean(flagged[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => { setIdx(i); setShowGrid(false); }}
                  className={`py-2 rounded-lg text-xs font-bold border relative cursor-pointer ${
                    i === idx
                      ? 'bg-[#E64860] border-[#E64860] text-white'
                      : isAns
                        ? 'bg-[#22C59B]/20 border-[#22C59B]/50 text-[#22C59B]'
                        : 'bg-[#070B14] border-slate-800 text-slate-400'
                  }`}
                >
                  {i + 1}
                  {isFlg && <span className="w-1.5 h-1.5 rounded-full bg-[#EAB354] absolute top-1 right-1" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Card */}
      <div className="desk-card rounded-2xl p-5 sm:p-6 space-y-5">
        {/* Reading & Translation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speakJapanese(currentQ.question_ja, 0.9)}
              className="px-3 py-1.5 rounded-lg bg-[#151F35] hover:bg-[#1f2e4d] border border-slate-700 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#EAB354]" />
              <span>{isMy ? 'ဂျပန်အသံနားထောင်' : 'Listen JP'}</span>
            </button>
            <button
              type="button"
              onClick={() => speakJapanese(currentQ.question_ja, 0.7)}
              className="px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              0.7x
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReading((r) => !r)}
              className="px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              {showReading ? <Eye className="w-3.5 h-3.5 text-[#22C59B]" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Furigana</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBurmese((b) => !b)}
              className="px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              {showBurmese ? <Eye className="w-3.5 h-3.5 text-[#22C59B]" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>မြန်မာ</span>
            </button>
          </div>
        </div>

        {/* Prompt */}
        <div className="space-y-2.5">
          <p className="font-jp text-lg sm:text-xl font-bold text-white leading-relaxed">{currentQ.question_ja}</p>
          {showReading && <p className="font-jp text-xs sm:text-sm text-[#EAB354]">{currentQ.reading_ja}</p>}
          {showBurmese && <p className="font-my-body text-sm sm:text-base text-slate-300 pt-1">{currentQ.question_my}</p>}
        </div>

        {/* 4 Choices */}
        <div className="space-y-2.5">
          {currentQ.options.map((opt, oi) => {
            const selected = chosenIdx === oi;
            const isCorrectOpt = oi === currentQ.correctIndex;
            let cls = 'bg-[#090F1D] border-slate-800 hover:border-slate-600 text-slate-200';
            if (revealNow) {
              if (isCorrectOpt) cls = 'bg-[#22C59B]/15 border-[#22C59B] text-white';
              else if (selected && !isCorrectOpt) cls = 'bg-[#E64860]/15 border-[#E64860] text-white';
            } else if (selected) {
              cls = 'bg-[#E64860]/15 border-[#E64860] text-white';
            }
            return (
              <button
                key={oi}
                type="button"
                disabled={revealNow}
                onClick={() => handleSelectOption(currentQ, oi)}
                className={`w-full text-left p-4 rounded-xl border transition flex items-start gap-3.5 cursor-pointer ${cls}`}
              >
                <span className="w-7 h-7 rounded-lg bg-[#151F35] border border-slate-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {String.fromCharCode(65 + oi)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-jp text-sm sm:text-base font-medium">{opt.ja}</div>
                  {showBurmese && <div className="font-my-body text-xs sm:text-sm text-slate-300 mt-0.5">{opt.my}</div>}
                </div>
                {revealNow && isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-[#22C59B] shrink-0 mt-1" />}
                {revealNow && selected && !isCorrectOpt && <XCircle className="w-5 h-5 text-[#E64860] shrink-0 mt-1" />}
              </button>
            );
          })}
        </div>

        {/* Instant Burmese Explanation in Study Mode */}
        {revealNow && (
          <div className="rounded-xl bg-[#070B14] border border-[#EAB354]/35 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#EAB354]">
              <BookOpen className="w-4 h-4" />
              <span>{isMy ? 'မြန်မာဘာသာ အသေးစိတ်ရှင်းလင်းချက်' : 'Deep Burmese Explanation'}</span>
            </div>
            <p className="font-my-body text-sm text-slate-200">{currentQ.explanation_my}</p>
            {currentQ.key_terms && currentQ.key_terms.length > 0 && (
              <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                {currentQ.key_terms.map((kt, ki) => (
                  <button
                    key={ki}
                    type="button"
                    onClick={() => speakJapanese(kt.kanji, 0.85)}
                    className="px-3 py-1.5 rounded-lg bg-[#151F35] border border-slate-700 text-xs text-left cursor-pointer hover:border-[#EAB354]"
                  >
                    <span className="font-jp font-bold text-white">{kt.kanji}</span>
                    <span className="font-jp text-[#EAB354] ml-1.5">({kt.reading})</span>
                    <span className="font-my-body text-slate-300 ml-2">{kt.my}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Prev / Next / Submit */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          className="px-4 py-3 rounded-xl bg-[#0E1525] border border-slate-800 disabled:opacity-40 text-sm font-semibold text-white flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{isMy ? 'ရှေ့တစ်ပုဒ်' : 'Prev'}</span>
        </button>

        {idx < sessionQs.length - 1 ? (
          <button
            type="button"
            onClick={() => setIdx((i) => Math.min(sessionQs.length - 1, i + 1))}
            className="px-5 py-3 rounded-xl bg-[#E64860] hover:bg-[#d63d54] text-sm font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isMy ? 'နောက်တစ်ပုဒ်' : 'Next'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleFinishExam}
            className="px-6 py-3 rounded-xl bg-[#22C59B] hover:bg-[#1cb38c] text-[#070B14] text-sm font-bold cursor-pointer"
          >
            {isMy ? 'စာမေးပွဲပြီးဆုံး၍ အမှတ်စစ်မည်' : 'Finish & Grade Exam'}
          </button>
        )}
      </div>
    </div>
  );
};
