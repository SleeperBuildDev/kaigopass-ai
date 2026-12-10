import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Music,
  RefreshCw,
  Smile,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import type { SSWQuestion } from '../data/questionsKaigo';
import { getOutfitById } from '../openworld/cosmeticsCatalog';
import { playClick, unlockAudio } from '../lib/gameAudio';
import { playOwCoinReward, playOwQuizResult } from '../openworld/openWorldAudio';
import { speakJapanese } from '../lib/speech';

export interface DuelOpponentInfo {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  outfitId: string;
  isCompanion: boolean;
  isDancing?: boolean;
  activeEmoteId?: string | null;
}

export interface DuelCompletionResult {
  duelId: string;
  won: boolean;
  myScore: number;
  oppScore: number;
  correctCount: number;
  totalQuestions: number;
  xpReward: number;
  yenReward: number;
  opponentName: string;
}

export interface QuizDuelModalProps {
  lang: 'my' | 'en';
  playerName: string;
  opponent: DuelOpponentInfo;
  questions: readonly SSWQuestion[];
  initialMode?: 'lobby' | 'battle';
  duelId: string;
  seed: number;
  remoteScore?: number | null;
  remoteDone?: boolean;
  onStartPvpDuel?: (duelId: string, seed: number, targetId: string) => void;
  onSendDuelScore?: (duelId: string, score: number, done: boolean) => void;
  onWave?: () => void;
  onJoinDance?: () => void;
  onDuelComplete: (result: DuelCompletionResult) => void;
  onRematch?: () => void;
  onClose: () => void;
}

const QUESTIONS_PER_DUEL = 5;
const SECONDS_PER_QUESTION = 15;
const WIN_XP = 120;
const WIN_YEN = 250;
const EFFORT_XP = 45;
const EFFORT_YEN = 80;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function selectDeterministicQuestions(
  pool: readonly SSWQuestion[],
  seed: number,
  count: number,
): SSWQuestion[] {
  if (pool.length <= count) return [...pool];
  const rng = mulberry32(seed || 2026);
  const indices = pool.map((_, idx) => idx);
  const picked: SSWQuestion[] = [];
  for (let i = 0; i < count && indices.length > 0; i += 1) {
    const pickIdx = Math.floor(rng() * indices.length);
    const chosen = indices.splice(pickIdx, 1)[0];
    picked.push(pool[chosen]);
  }
  return picked;
}

export const QuizDuelModal: React.FC<QuizDuelModalProps> = ({
  lang,
  playerName,
  opponent,
  questions,
  initialMode = 'lobby',
  duelId,
  seed,
  remoteScore = null,
  remoteDone = false,
  onStartPvpDuel,
  onSendDuelScore,
  onWave,
  onJoinDance,
  onDuelComplete,
  onRematch,
  onClose,
}) => {
  const isMy = lang === 'my';
  const oppOutfit = getOutfitById(opponent.outfitId);

  const duelQuestions = useMemo(
    () => selectDeterministicQuestions(questions, seed, QUESTIONS_PER_DUEL),
    [questions, seed],
  );

  const [stage, setStage] = useState<'lobby' | 'battle' | 'result'>(initialMode);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [myScore, setMyScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  // Simulated companion / fallback opponent pacing
  const [botScore, setBotScore] = useState(0);
  const [botAnswered, setBotAnswered] = useState(0);

  const claimedRef = useRef(false);
  const onSendDuelScoreRef = useRef(onSendDuelScore);
  onSendDuelScoreRef.current = onSendDuelScore;
  const oppScore = !opponent.isCompanion && remoteScore !== null ? remoteScore : botScore;
  const oppProgressCount =
    !opponent.isCompanion && remoteScore !== null
      ? remoteDone
        ? QUESTIONS_PER_DUEL
        : Math.min(QUESTIONS_PER_DUEL, Math.max(qIdx, Math.ceil(remoteScore / 120)))
      : botAnswered;

  // Reset if duelId changes (e.g. rematch)
  useEffect(() => {
    setStage(initialMode);
    setQIdx(0);
    setTimeLeft(SECONDS_PER_QUESTION);
    setSelectedIdx(null);
    setMyScore(0);
    setCorrectCount(0);
    setBotScore(0);
    setBotAnswered(0);
    claimedRef.current = false;
  }, [duelId, initialMode]);

  // Escape closes cleanly when not mid-answer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Per-question 15s countdown timer
  useEffect(() => {
    if (stage !== 'battle' || selectedIdx !== null) return;
    if (timeLeft <= 0) {
      setSelectedIdx(-1); // timeout
      playOwQuizResult(false, 1);
      onSendDuelScoreRef.current?.(duelId, myScore, qIdx >= duelQuestions.length - 1);
      return;
    }
    const timer = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [stage, selectedIdx, timeLeft, duelId, myScore, qIdx, duelQuestions.length]);

  // Realistic human-paced companion opponent simulation (3.5s - 7.5s per question, ~76% accuracy)
  useEffect(() => {
    if (stage !== 'battle') return;
    if (!opponent.isCompanion && remoteScore !== null) return;
    if (botAnswered >= duelQuestions.length) return;

    const rng = mulberry32(seed + botAnswered * 97 + 13);
    const delayMs = 3500 + Math.round(rng() * 4000);
    const timer = window.setTimeout(() => {
      const hitChance = opponent.level >= 15 ? 0.8 : 0.72;
      const isRight = rng() < hitChance;
      const speedBonus = isRight ? 18 + Math.round(rng() * 28) : 0;
      setBotScore((s) => s + (isRight ? 100 + speedBonus : 0));
      setBotAnswered((c) => c + 1);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [stage, opponent.isCompanion, opponent.level, remoteScore, botAnswered, duelQuestions.length, seed]);

  // Trigger reward callback once when entering result screen
  useEffect(() => {
    if (stage !== 'result' || claimedRef.current) return;
    claimedRef.current = true;
    const won = myScore >= oppScore;
    const xpReward = won ? WIN_XP : EFFORT_XP;
    const yenReward = won ? WIN_YEN : EFFORT_YEN;
    if (won) {
      playOwCoinReward();
    }
    onDuelComplete({
      duelId,
      won,
      myScore,
      oppScore,
      correctCount,
      totalQuestions: duelQuestions.length,
      xpReward,
      yenReward,
      opponentName: opponent.name,
    });
  }, [
    stage,
    myScore,
    oppScore,
    correctCount,
    duelQuestions.length,
    duelId,
    opponent.name,
    onDuelComplete,
  ]);

  const currentQuestion = duelQuestions[qIdx];

  function handleStartBattle() {
    unlockAudio();
    playClick();
    if (!opponent.isCompanion) {
      onStartPvpDuel?.(duelId, seed, opponent.id);
    }
    setStage('battle');
    setQIdx(0);
    setTimeLeft(SECONDS_PER_QUESTION);
    setSelectedIdx(null);
    setMyScore(0);
    setCorrectCount(0);
    setBotScore(0);
    setBotAnswered(0);
    claimedRef.current = false;
  }

  function handleSelectAnswer(idx: number) {
    if (selectedIdx !== null || !currentQuestion) return;
    unlockAudio();
    setSelectedIdx(idx);
    const isCorrect = idx === currentQuestion.correctIndex;
    playOwQuizResult(isCorrect, correctCount + 1);
    const earnedPts = isCorrect
      ? 100 + Math.round((timeLeft / SECONDS_PER_QUESTION) * 50)
      : 0;
    const nextScore = myScore + earnedPts;
    if (isCorrect) {
      setMyScore(nextScore);
      setCorrectCount((c) => c + 1);
    }
    onSendDuelScore?.(duelId, nextScore, qIdx >= duelQuestions.length - 1);
  }

  function handleNextQuestion() {
    playClick();
    if (qIdx >= duelQuestions.length - 1) {
      // Finish any pending simulated bot questions smoothly at battle end so scoreboard looks complete
      if ((opponent.isCompanion || remoteScore === null) && botAnswered < duelQuestions.length) {
        const remaining = duelQuestions.length - botAnswered;
        const rng = mulberry32(seed + 777);
        let extra = 0;
        for (let i = 0; i < remaining; i += 1) {
          if (rng() < 0.72) extra += 100 + Math.round(rng() * 30);
        }
        setBotScore((s) => s + extra);
        setBotAnswered(duelQuestions.length);
      }
      setStage('result');
      return;
    }
    setQIdx((i) => i + 1);
    setSelectedIdx(null);
    setTimeLeft(SECONDS_PER_QUESTION);
  }

  const won = myScore >= oppScore;

  return (
    <div
      data-testid="quiz-duel-modal"
      data-stage={stage}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 sm:backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget && stage !== 'battle') {
          onClose();
        }
      }}
    >
      <div className="feedback-drawer-enter w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[26px] bg-[#1B1E27]/98 border-2 border-[#F0B44C]/45 p-4 sm:p-5 shadow-2xl space-y-4">
        {/* ================= STAGE 1: PRE-BATTLE SOCIAL CARD ================= */}
        {stage === 'lobby' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 border-2 shadow-lg relative overflow-hidden"
                  style={{
                    backgroundColor: oppOutfit.palette.topHex,
                    borderColor: opponent.isPro ? '#F0B44C' : oppOutfit.palette.topAccentHex,
                  }}
                >
                  <Swords className="w-6 h-6 text-[#F5F2EC]" strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#28C295]/20 text-[#28C295] text-[10px] font-extrabold font-latin">
                      LV {opponent.level}
                    </span>
                    {opponent.isPro && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#F0B44C] text-[#1A1305] text-[10px] font-extrabold font-latin">
                        <Crown className="w-3 h-3" strokeWidth={2.5} />
                        PRO
                      </span>
                    )}
                    <span className="text-[10px] font-semibold text-[#A1A6B4]">
                      {opponent.isCompanion
                        ? isMy
                          ? 'ကျိုတို လေ့ကျင့်ဖော်'
                          : 'Kyoto Trainee'
                        : isMy
                          ? 'Online ကစားသူ'
                          : 'Online Player'}
                    </span>
                  </div>
                  <h3 className={`text-base font-bold text-[#F5F2EC] truncate mt-0.5 ${isMy ? 'font-my-heading' : ''}`}>
                    {opponent.name}
                  </h3>
                  <p className={`text-xs text-[#F0B44C] truncate ${isMy ? 'font-my-body' : ''}`}>
                    {isMy ? oppOutfit.nameMy : oppOutfit.nameEn}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  onClose();
                }}
                className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Close player card"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>

            {/* Battle Reward Info Box */}
            <div className="rounded-2xl bg-[#0D0F14] border border-white/8 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={`text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? '၁ ယောက်ချင်း SSW အမြန်ပြိုင်ပွဲ (၅ ပုဒ်)' : '1v1 SSW Speed Quiz Battle (5 Questions)'}
                </span>
                <span className="font-latin text-[#F0B44C]">15s / Q</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold font-latin">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#28C295]/18 text-[#28C295]">
                  <Sparkles className="w-3 h-3" strokeWidth={2.3} />
                  +{WIN_XP} XP ({isMy ? 'အနိုင်' : 'Win'})
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0B44C]/18 text-[#F0B44C]">
                  <Coins className="w-3 h-3" strokeWidth={2.3} />
                  +¥{WIN_YEN} Coins
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#38BDF8]/18 text-[#7DD3FC]">
                  <Trophy className="w-3 h-3" strokeWidth={2.3} />
                  3D Trophy
                </span>
              </div>
            </div>

            {/* Social Actions */}
            <div className="space-y-2">
              <button
                type="button"
                data-testid="duel-start-btn"
                onClick={handleStartBattle}
                className="btn-tactile btn-gold w-full min-h-[50px] px-4 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Swords className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? '1v1 SSW ပြိုင်ပွဲ စိန်ခေါ်မည်' : 'Start 1v1 SSW Battle'}
                </span>
              </button>

              <div className="flex gap-2">
                {onWave && (
                  <button
                    type="button"
                    data-testid="social-wave-btn"
                    onClick={() => {
                      playClick();
                      onWave();
                      onClose();
                    }}
                    className="btn-tactile btn-neutral flex-1 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Smile className="w-4 h-4 text-[#28C295]" strokeWidth={2.3} />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'လက်ပြနှုတ်ဆက်' : 'Wave'}
                    </span>
                  </button>
                )}

                {(opponent.isDancing || opponent.activeEmoteId === 'neon_boombox_dance') && onJoinDance && (
                  <button
                    type="button"
                    data-testid="social-join-dance-btn"
                    onClick={() => {
                      playClick();
                      onJoinDance();
                      onClose();
                    }}
                    className="btn-tactile btn-jade flex-1 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Music className="w-4 h-4" strokeWidth={2.3} />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'အတူကမည်' : 'Join Dance'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* ================= STAGE 2: LIVE 5-QUESTION QUIZ BATTLE ================= */}
        {stage === 'battle' && currentQuestion && (
          <>
            {/* Top Scoreboard: You vs Opponent */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F0B44C]/18 text-[#F0B44C] text-[11px] font-extrabold font-latin">
                  <Swords className="w-3.5 h-3.5" strokeWidth={2.4} />
                  Q{qIdx + 1} / {duelQuestions.length}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold font-latin ${
                    timeLeft <= 4
                      ? 'bg-[#E5534B]/25 text-[#FCA5A5]'
                      : 'bg-[#242836] text-[#F5F2EC]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" strokeWidth={2.4} />
                  {timeLeft}s
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-7 h-7 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                  aria-label="Leave duel"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2.3} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#132A23]/80 border border-[#28C295]/40 p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#D8F5EC] truncate">{playerName}</span>
                    <span data-testid="duel-my-score" className="font-latin text-[#28C295]">
                      {myScore}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0D0F14] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#28C295] transition-all duration-300"
                      style={{
                        width: `${Math.round(((qIdx + (selectedIdx !== null ? 1 : 0)) / duelQuestions.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-[#261B21]/85 border border-[#FF7058]/40 p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#F5F2EC] truncate">{opponent.name}</span>
                    <span data-testid="duel-opp-score" className="font-latin text-[#FF7058]">
                      {oppScore}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0D0F14] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#FF7058] transition-all duration-300"
                      style={{
                        width: `${Math.round((oppProgressCount / duelQuestions.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Question Card */}
            <div className="rounded-2xl bg-[#0D0F14] border border-white/8 p-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-jp text-sm font-bold text-[#F5F2EC] leading-relaxed">
                  {currentQuestion.question_ja}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    speakJapanese(currentQuestion.question_ja, 0.92);
                  }}
                  className="w-8 h-8 rounded-full bg-[#242836] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Listen Japanese question"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                </button>
              </div>
              {currentQuestion.reading_ja && (
                <p className="font-jp text-[11px] text-[#F0B44C] leading-snug">
                  {currentQuestion.reading_ja}
                </p>
              )}
              <p className={`text-xs sm:text-sm text-[#E2E6F0] pt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                {currentQuestion.question_my}
              </p>
            </div>

            {/* 4 Choice Buttons */}
            <div className="space-y-2">
              {currentQuestion.options.map((opt, idx) => {
                const isCorrect = idx === currentQuestion.correctIndex;
                const isChosen = selectedIdx === idx;
                const state =
                  selectedIdx === null
                    ? undefined
                    : isCorrect
                      ? 'correct'
                      : isChosen
                        ? 'wrong'
                        : undefined;
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`duel-option-${idx}`}
                    data-state={state}
                    disabled={selectedIdx !== null}
                    onClick={() => handleSelectAnswer(idx)}
                    className="choice-tile w-full px-3.5 py-2.5 text-left flex items-start gap-2.5"
                  >
                    <span className="w-6 h-6 rounded-lg bg-[#242836] text-[#F0B44C] text-xs font-extrabold font-latin flex items-center justify-center shrink-0 mt-0.5">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-jp text-xs font-bold text-[#F5F2EC] leading-snug">
                        {opt.ja}
                      </div>
                      <div className={`text-xs text-[#D8DCE6] mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                        {opt.my}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Explanation + Next Button */}
            {selectedIdx !== null && (
              <div
                className={`rounded-2xl p-3 space-y-2.5 border ${
                  selectedIdx === currentQuestion.correctIndex
                    ? 'bg-[#132A23] border-[#28C295]/50'
                    : 'bg-[#2D151B] border-[#E5534B]/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span
                    className={
                      selectedIdx === currentQuestion.correctIndex
                        ? 'text-[#28C295]'
                        : 'text-[#FCA5A5]'
                    }
                  >
                    {selectedIdx === currentQuestion.correctIndex
                      ? isMy
                        ? 'မှန်ကန်ပါတယ်! Speed Bonus ရရှိပါပြီ'
                        : 'Correct! Speed bonus awarded!'
                      : selectedIdx === -1
                        ? isMy
                          ? 'အချိန်ပြည့်သွားပါပြီ'
                          : 'Time is up!'
                        : isMy
                          ? 'အဖြေမှန်ကို မှတ်သားထားပါ'
                          : 'Check the correct answer'}
                  </span>
                </div>
                <p className={`text-xs text-[#E2E6F0] leading-relaxed line-clamp-3 ${isMy ? 'font-my-body' : ''}`}>
                  {currentQuestion.explanation_my}
                </p>
                <button
                  type="button"
                  data-testid="duel-next-btn"
                  onClick={handleNextQuestion}
                  className="btn-tactile btn-jade w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {qIdx >= duelQuestions.length - 1
                      ? isMy
                        ? 'ရလဒ်ကြည့်မည်'
                        : 'See Final Result'
                      : isMy
                        ? 'နောက်မေးခွန်း'
                        : 'Next Question'}
                  </span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
                </button>
              </div>
            )}
          </>
        )}

        {/* ================= STAGE 3: VICTORY / EFFORT RESULT SCREEN ================= */}
        {stage === 'result' && (
          <div data-testid="duel-result-panel" className="text-center space-y-4">
            <div
              className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center border-2 ${
                won
                  ? 'bg-[#F0B44C]/20 border-[#F0B44C] text-[#F0B44C]'
                  : 'bg-[#38BDF8]/18 border-[#38BDF8]/60 text-[#38BDF8]'
              }`}
            >
              {won ? (
                <Trophy className="w-8 h-8" strokeWidth={2.2} />
              ) : (
                <CheckCircle2 className="w-8 h-8" strokeWidth={2.2} />
              )}
            </div>

            <div>
              <h3 className={`text-lg font-extrabold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                {won
                  ? isMy
                    ? '1v1 SSW ပြိုင်ပွဲ အနိုင်ရရှိပါပြီ!'
                    : '1v1 SSW Quiz Victory!'
                  : isMy
                    ? 'ကောင်းစွာ ကြိုးစားယှဉ်ပြိုင်ခဲ့ပါတယ်!'
                    : 'Great Battle Effort!'}
              </h3>
              <p className="text-xs text-[#A1A6B4] mt-1 font-latin">
                {playerName} {myScore} pts vs {opponent.name} {oppScore} pts ({correctCount}/{duelQuestions.length})
              </p>
            </div>

            <div className="rounded-2xl bg-[#132A23] border border-[#28C295]/50 p-3.5 flex items-center justify-center gap-4">
              <div className="text-center">
                <div className="text-base font-extrabold font-latin text-[#28C295]">
                  +{won ? WIN_XP : EFFORT_XP} XP
                </div>
                <div className="text-[10px] text-[#A1A6B4]">
                  {isMy ? 'အဆင့်တက် EXP' : 'Rank EXP'}
                </div>
              </div>
              <div className="w-px h-8 bg-white/12" />
              <div className="text-center">
                <div className="text-base font-extrabold font-latin text-[#F0B44C]">
                  +¥{won ? WIN_YEN : EFFORT_YEN}
                </div>
                <div className="text-[10px] text-[#A1A6B4]">
                  {isMy ? 'ဖက်ရှင် Coins' : 'Boutique Coins'}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              {onRematch && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onRematch();
                  }}
                  className="btn-tactile btn-neutral min-h-[46px] px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.3} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'ထပ်ပြိုင်မည်' : 'Rematch'}
                  </span>
                </button>
              )}
              <button
                type="button"
                data-testid="duel-claim-btn"
                onClick={() => {
                  playClick();
                  onClose();
                }}
                className="btn-tactile btn-gold flex-1 min-h-[46px] rounded-2xl text-sm font-extrabold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {won
                    ? isMy
                      ? 'ဆုဖလားနှင့်အတူ မြို့ထဲပြန်မည်'
                      : 'Celebrate in Kyoto'
                    : isMy
                      ? 'ဆက်လက်လေ့ကျင့်မည်'
                      : 'Back to Kyoto'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuizDuelModal;
