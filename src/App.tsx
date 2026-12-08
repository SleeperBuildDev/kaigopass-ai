import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Swords,
  Mic,
  BookOpen,
  Crown,
  Download,
  User,
  Volume2,
  VolumeX,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Smartphone,
  Award,
  LogOut,
  Flame,
  Sparkles,
  ArrowLeft,
  ChevronDown,
  FileText,
  Lock,
  Move3d,
  ScrollText,
  RotateCcw,
} from 'lucide-react';
import { KAIGO_QUESTIONS, type SSWQuestion } from './data/questionsKaigo';
import { SECTOR_QUESTIONS } from './data/questionsSectors';
import { KEIGO_SCENARIOS } from './data/keigoScenarios';
import { VOCAB_DECK } from './data/vocabDeck';
import {
  FALLBACK_SETTINGS,
  fetchBootstrap,
  refreshStudentMe,
  type AppSettings,
  type ExamAttemptRecord,
  type PaymentRecord,
  type StudentProfile,
} from './lib/api';
import { speakJapanese } from './lib/speech';
import {
  isSfxMuted,
  setSfxMuted,
  playClick,
  playPortal,
  playCorrect,
  playWrong,
  playLevelUp,
} from './lib/gameAudio';
import {
  loadGameState,
  awardXp,
  claimQuest,
  getRankInfo,
  getJourneyMilestones,
  type GameState,
  type QuestEvent,
} from './lib/gameState';
import {
  KaigoWorld3D,
  type WorldStation,
  type WorldEffectSignal,
} from './components/KaigoWorld3D';
import { InstallSheet } from './components/InstallSheet';
import { AuthModal } from './components/AuthModal';
import { ExamSimulator } from './components/ExamSimulator';
import { KeigoDojo } from './components/KeigoDojo';
import { VocabAndResume } from './components/VocabAndResume';
import { KpayUpgrade } from './components/KpayUpgrade';

interface ShrineNavMeta {
  id: Exclude<WorldStation, 'home'>;
  accent: string;
  jp: string;
  my: string;
  en: string;
  descMy: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SHRINE_DIRECTORY: readonly ShrineNavMeta[] = [
  {
    id: 'exam',
    accent: '#E64860',
    jp: '試験塔',
    my: 'CBT စာမေးပွဲ',
    en: 'CBT Pagoda',
    descMy: 'Prometric မေးခွန်း ၁၂၀+',
    descEn: '120+ Boss Trials',
    icon: Swords,
  },
  {
    id: 'keigo',
    accent: '#22C59B',
    jp: '敬語道場',
    my: 'Keigo ဒိုဂျို',
    en: 'Keigo Dojo',
    descMy: 'AI ဂျပန်စကားပြော ၁၂ ခု',
    descEn: '12 AI Voice Drills',
    icon: Mic,
  },
  {
    id: 'vocab',
    accent: '#EAB354',
    jp: '漢字碑',
    my: 'Kanji ဝေါဟာရ',
    en: 'Kanji Relics',
    descMy: 'ဝေါဟာရကတ် ၁၂၀',
    descEn: '120 Audio Cards',
    icon: BookOpen,
  },
  {
    id: 'resume',
    accent: '#818CF8',
    jp: '履歴書殿',
    my: 'JIS ကိုယ်ရေး',
    en: 'JIS Forge',
    descMy: 'ဂျပန် CV PDF ထုတ်ရန်',
    descEn: 'JIS Rirekisho PDF',
    icon: FileText,
  },
  {
    id: 'pro',
    accent: '#F59E0B',
    jp: '東京門',
    my: 'Tokyo Pro ဂိတ်',
    en: 'Tokyo Pro Gate',
    descMy: 'KBZPay ဖြင့် Pro ဖွင့်ရန်',
    descEn: 'Unlock Full Pro',
    icon: Crown,
  },
];

interface ToastNotice {
  id: number;
  kind: 'xp' | 'levelup';
  xp: number;
  level?: number;
  titleJp?: string;
  titleMy?: string;
  titleEn?: string;
}

export default function App() {
  const [lang, setLang] = useState<'my' | 'en'>(() => (localStorage.getItem('kp_lang') as 'my' | 'en') || 'my');
  const [station, setStation] = useState<WorldStation>('home');
  const [examInitSector, setExamInitSector] = useState<string>('diagnostic');
  const [orbitMode, setOrbitMode] = useState<boolean>(true);

  const [gameState, setGameState] = useState<GameState>(() => loadGameState());
  const [sfxMuted, setSfxMutedState] = useState<boolean>(() => isSfxMuted());
  const [effectSignal, setEffectSignal] = useState<WorldEffectSignal | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [customQs, setCustomQs] = useState<SSWQuestion[]>([]);

  const [student, setStudent] = useState<StudentProfile | null>(() => {
    try {
      const raw = localStorage.getItem('kp_student');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [studentToken, setStudentToken] = useState<string>(() => localStorage.getItem('kp_student_token') || '');
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const [installOpen, setInstallOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);

  // Warm-Up Boss Encounter state
  const [sampleChoice, setSampleChoice] = useState<number | null>(null);
  const [sampleRewarded, setSampleRewarded] = useState<boolean>(false);

  const isMy = lang === 'my';

  const allQuestions = useMemo<SSWQuestion[]>(() => {
    return [...KAIGO_QUESTIONS, ...SECTOR_QUESTIONS, ...customQs];
  }, [customQs]);

  const heroSampleQ = KAIGO_QUESTIONS[0];
  const rankInfo = useMemo(() => getRankInfo(gameState.xp), [gameState.xp]);
  const milestones = useMemo(() => getJourneyMilestones(gameState), [gameState]);
  const claimableQuestCount = useMemo(
    () => gameState.dailyQuests.filter((q) => !q.claimed && q.progress >= q.target).length,
    [gameState.dailyQuests],
  );

  useEffect(() => {
    localStorage.setItem('kp_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    // Register offline PWA Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    fetchBootstrap().then((data) => {
      if (data?.settings) setSettings(data.settings);
      if (Array.isArray(data?.custom_questions)) {
        setCustomQs(data.custom_questions as SSWQuestion[]);
      }
    });
  }, []);

  useEffect(() => {
    if (student?.phone && studentToken) {
      syncStudentProfile(student.phone, studentToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToastNotice = useCallback((nextToast: Omit<ToastNotice, 'id'>, durationMs = 2400) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ ...nextToast, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const triggerWorldEffect = useCallback((type: WorldEffectSignal['type']) => {
    setEffectSignal((prev) => ({ type, seq: (prev?.seq || 0) + 1 }));
  }, []);

  const handleGameEvent = useCallback(
    (type: 'correct' | 'wrong' | 'levelup', xp: number, questEvent?: QuestEvent) => {
      if (type === 'wrong') {
        playWrong();
        triggerWorldEffect('wrong');
        if (questEvent) {
          setGameState((prev) => {
            const res = awardXp(prev, 0, questEvent);
            return { ...res.state, combo: 0 };
          });
        } else {
          setGameState((prev) => (prev.combo === 0 ? prev : { ...prev, combo: 0 }));
        }
        return;
      }

      setGameState((prev) => {
        const res = awardXp(prev, xp, questEvent);
        if (res.leveledUp) {
          playLevelUp();
          triggerWorldEffect('levelup');
          showToastNotice(
            {
              kind: 'levelup',
              xp: res.xpAwarded,
              level: res.newLevel,
              titleJp: res.rank.titleJp,
              titleMy: res.rank.titleMy,
              titleEn: res.rank.titleEn,
            },
            3600,
          );
        } else if (type === 'levelup') {
          playLevelUp();
          triggerWorldEffect('levelup');
          if (res.xpAwarded > 0) {
            showToastNotice({ kind: 'xp', xp: res.xpAwarded }, 2400);
          }
        } else {
          playCorrect(Math.max(1, res.state.combo));
          triggerWorldEffect('correct');
          if (res.xpAwarded > 0) {
            showToastNotice({ kind: 'xp', xp: res.xpAwarded }, 2000);
          }
        }
        return res.state;
      });
    },
    [showToastNotice, triggerWorldEffect],
  );

  const handleClaimQuest = useCallback(
    (questId: string) => {
      setGameState((prev) => {
        const res = claimQuest(prev, questId);
        if (!res.claimed) return prev;
        playLevelUp();
        triggerWorldEffect('levelup');
        if (res.leveledUp) {
          showToastNotice(
            {
              kind: 'levelup',
              xp: res.xpAwarded,
              level: res.newLevel,
              titleJp: res.rank.titleJp,
              titleMy: res.rank.titleMy,
              titleEn: res.rank.titleEn,
            },
            3600,
          );
        } else {
          showToastNotice({ kind: 'xp', xp: res.xpAwarded }, 2400);
        }
        return res.state;
      });
    },
    [showToastNotice, triggerWorldEffect],
  );

  const navigateToStation = useCallback((next: WorldStation) => {
    setStation((prev) => {
      if (prev !== next) {
        playPortal();
      } else {
        playClick();
      }
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  function toggleMute() {
    const nextMuted = !sfxMuted;
    setSfxMuted(nextMuted);
    setSfxMutedState(nextMuted);
    if (!nextMuted) {
      playClick();
    }
  }

  async function syncStudentProfile(phone: string, token: string) {
    try {
      const res = await refreshStudentMe(phone, token);
      if (res.ok && res.student) {
        setStudent(res.student);
        localStorage.setItem('kp_student', JSON.stringify(res.student));
        if (res.attempts) setAttempts(res.attempts);
        if (res.payments) setPayments(res.payments);
      }
    } catch {
      // keep cached student offline
    }
  }

  function handleAuthSuccess(data: {
    token: string;
    student: StudentProfile;
    attempts?: ExamAttemptRecord[];
    payments?: PaymentRecord[];
  }) {
    setStudentToken(data.token);
    setStudent(data.student);
    localStorage.setItem('kp_student_token', data.token);
    localStorage.setItem('kp_student', JSON.stringify(data.student));
    if (data.attempts) setAttempts(data.attempts);
    if (data.payments) setPayments(data.payments);
  }

  function handleLogout() {
    playClick();
    setStudent(null);
    setStudentToken('');
    setAttempts([]);
    setPayments([]);
    localStorage.removeItem('kp_student');
    localStorage.removeItem('kp_student_token');
  }

  async function triggerAndroidInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    setDeferredPrompt(null);
    setInstallOpen(false);
  }

  function openExamTrack(sectorId: string) {
    setExamInitSector(sectorId);
    navigateToStation('exam');
  }

  function handleWarmUpChoice(choiceIndex: number) {
    if (!heroSampleQ) return;
    setSampleChoice(choiceIndex);
    const isRight = choiceIndex === heroSampleQ.correctIndex;
    if (isRight) {
      if (!sampleRewarded) {
        setSampleRewarded(true);
        handleGameEvent('correct', 25, 'answer');
      } else {
        playCorrect(2);
        triggerWorldEffect('correct');
      }
    } else {
      handleGameEvent('wrong', 0, 'answer');
    }
  }

  function scrollToWorldCards() {
    playClick();
    const el = document.getElementById('world-cards');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const activeShrineMeta = station !== 'home' ? SHRINE_DIRECTORY.find((s) => s.id === station) : null;

  const dockItems: Array<{
    id: WorldStation;
    icon: React.ComponentType<{ className?: string }>;
    my: string;
    en: string;
    matchStations: WorldStation[];
  }> = [
    { id: 'home', icon: Compass, my: 'ကမ္ဘာ', en: 'World', matchStations: ['home'] },
    { id: 'exam', icon: Swords, my: 'စာမေးပွဲ', en: 'Arena', matchStations: ['exam'] },
    { id: 'keigo', icon: Mic, my: 'Keigo', en: 'Dojo', matchStations: ['keigo'] },
    { id: 'vocab', icon: BookOpen, my: 'ဝေါဟာရ', en: 'Relics', matchStations: ['vocab', 'resume'] },
    { id: 'pro', icon: Crown, my: 'Pro', en: 'Pro', matchStations: ['pro'] },
  ];

  return (
    <div className="relative min-h-screen text-[#F2F5FA] pb-24 md:pb-12 overflow-x-clip">
      {/* Persistent Full-Viewport Three.js 3D Kyoto Sanctuary World */}
      <div className="fixed inset-0 z-0 no-print">
        <KaigoWorld3D
          activeStation={station}
          lang={lang}
          level={rankInfo.level}
          effectSignal={effectSignal}
          interactive={station === 'home' && orbitMode && !installOpen && !authOpen}
          onSelectStation={navigateToStation}
        />
      </div>

      {/* Floating +XP & Level-Up Celebration Toast */}
      {toast && (
        <div
          key={toast.id}
          className="fixed top-24 md:top-20 left-1/2 z-50 pointer-events-none kp-toast-in max-w-[92vw] no-print"
        >
          {toast.kind === 'levelup' ? (
            <div className="px-5 py-3 rounded-2xl bg-[#0A1122]/95 border border-[#EAB354] shadow-[0_0_32px_rgba(234,179,84,0.38)] backdrop-blur-md flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EAB354]/20 border border-[#EAB354]/60 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#EAB354]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold font-latin text-[#EAB354]">
                  LEVEL UP · LV {toast.level} {toast.xp > 0 ? `(+${toast.xp} XP)` : ''}
                </div>
                <div className={`text-xs sm:text-sm font-bold text-white truncate ${isMy ? 'font-my-heading' : ''}`}>
                  <span className="font-jp mr-1.5">{toast.titleJp}</span>
                  <span>{isMy ? toast.titleMy : toast.titleEn}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-4 py-2 rounded-full bg-[#09161D]/92 border border-[#22C59B]/70 shadow-[0_0_24px_rgba(34,197,155,0.3)] backdrop-blur-md flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#22C59B] shrink-0" />
              <span className="text-xs font-extrabold font-latin text-[#6EE7C8]">
                +{toast.xp} XP
              </span>
            </div>
          )}
        </div>
      )}

      {/* Compact Translucent RPG HUD Header */}
      <header className="sticky top-0 z-40 bg-[#060A15]/78 backdrop-blur-md border-b border-slate-700/45 no-print">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 md:h-16 flex items-center justify-between gap-2">
          {/* Brand Emblem */}
          <button
            type="button"
            onClick={() => navigateToStation('home')}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0"
          >
            <img
              src="./icons/icon-192.png"
              alt="KaigoPass AI"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-700/80"
            />
            <div className="min-w-0">
              <div className="font-latin font-extrabold text-sm sm:text-base tracking-tight text-white leading-none">
                KaigoPass AI
              </div>
              <div className="text-[10px] text-[#EAB354] font-medium mt-0.5 hidden sm:block">
                Kyoto 3D SSW Studio
              </div>
            </div>
          </button>

          {/* Desktop Inline RPG LV + Rank + XP Progress HUD */}
          <div className="hidden md:flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-[#0A1222]/85 border border-slate-700/55 min-w-0">
            <div
              className="px-2 py-0.5 rounded-lg text-[11px] font-extrabold font-latin shrink-0 border"
              style={{
                color: rankInfo.accentColor,
                borderColor: `${rankInfo.accentColor}55`,
                backgroundColor: `${rankInfo.accentColor}18`,
              }}
            >
              LV {rankInfo.level}
            </div>
            <div className="min-w-[140px] max-w-[205px]">
              <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                <span className={`font-semibold text-white truncate ${isMy ? 'font-my-heading' : ''}`}>
                  <span className="font-jp text-slate-300 mr-1">{rankInfo.titleJp}</span>
                  <span>{isMy ? rankInfo.titleMy : rankInfo.titleEn}</span>
                </span>
                <span className="font-latin text-[10px] text-slate-400 shrink-0">
                  {rankInfo.xp} XP
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${rankInfo.progressPercent}%`,
                    background: `linear-gradient(90deg, ${rankInfo.accentColor}, #EAB354)`,
                  }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1 pl-2 border-l border-slate-700/60 text-xs font-bold font-latin shrink-0">
              <Flame className={`w-3.5 h-3.5 ${gameState.combo >= 2 || gameState.streakDays > 0 ? 'text-[#EAB354]' : 'text-slate-500'}`} />
              <span className="text-slate-200">
                {gameState.combo >= 2 ? `x${gameState.combo}` : `${Math.max(1, gameState.streakDays)}d`}
              </span>
            </div>
          </div>

          {/* Right HUD Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
              className="p-2 rounded-lg bg-[#0D1628]/90 border border-slate-700/70 text-slate-200 hover:border-[#EAB354] cursor-pointer"
            >
              {sfxMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#EAB354]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setLang(lang === 'my' ? 'en' : 'my');
              }}
              className="px-2 py-1.5 rounded-lg bg-[#0D1628]/90 border border-slate-700/70 text-[11px] font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              {lang === 'my' ? 'EN' : 'မြန်မာ'}
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setInstallOpen(true);
              }}
              aria-label="Install App"
              className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#0D1628]/90 border border-[#22C59B]/40 text-[11px] font-semibold text-[#22C59B] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{isMy ? 'App ထည့်ရန်' : 'Install'}</span>
            </button>

            {student ? (
              <button
                type="button"
                onClick={() => navigateToStation('pro')}
                className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#151F35]/95 border border-slate-700 text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${student.is_pro ? 'bg-[#22C59B]' : 'bg-[#EAB354]'}`} />
                <span className="max-w-[58px] sm:max-w-[82px] truncate">{student.name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setAuthOpen(true);
                }}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#E64860] hover:bg-[#d63d54] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>{isMy ? 'ဝင်ရန်' : 'Sign In'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Compact RPG Status Ribbon (keeps 390px header zero-overflow) */}
        <div className="md:hidden border-t border-slate-800/70 px-3 py-1.5 flex items-center justify-between gap-2.5 bg-[#060A15]/60">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-extrabold font-latin shrink-0 border"
              style={{
                color: rankInfo.accentColor,
                borderColor: `${rankInfo.accentColor}55`,
                backgroundColor: `${rankInfo.accentColor}18`,
              }}
            >
              LV {rankInfo.level}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-[10px] leading-tight">
                <span className={`text-slate-100 font-semibold truncate ${isMy ? 'font-my-heading' : ''}`}>
                  <span className="font-jp text-slate-300 mr-1">{rankInfo.titleJp}</span>
                  <span>{isMy ? rankInfo.titleMy : rankInfo.titleEn}</span>
                </span>
                <span className="font-latin text-slate-400 shrink-0">{rankInfo.xp} XP</span>
              </div>
              <div className="mt-0.5 h-1 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${rankInfo.progressPercent}%`,
                    background: `linear-gradient(90deg, ${rankInfo.accentColor}, #EAB354)`,
                  }}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-bold font-latin text-slate-200 shrink-0">
            <Flame className="w-3.5 h-3.5 text-[#EAB354]" />
            <span>{gameState.combo >= 2 ? `x${gameState.combo}` : `${Math.max(1, gameState.streakDays)}d`}</span>
          </div>
        </div>
      </header>

      {/* ===== HOME / INTERACTIVE 3D WORLD MAP MODE ===== */}
      {station === 'home' && (
        <>
          {/* Open Unobstructed 3D Kyoto Sanctuary Viewport (pointer-events-none so user can orbit & tap shrines!) */}
          <section className="relative z-10 min-h-[64svh] md:min-h-[72svh] max-w-6xl mx-auto px-3 sm:px-4 pt-3 pb-4 flex flex-col justify-between pointer-events-none">
            {/* Top-of-Viewport Minimal World Controls */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#070B14]/72 border border-slate-700/55 backdrop-blur-md text-[11px] text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22C59B] shrink-0" />
                <span className={isMy ? 'font-my-body leading-snug' : 'font-latin'}>
                  {isMy
                    ? '3D ကျိုတိုဗိမာန်များကို လှည့်ကြည့်ပြီး နှိပ်ပါ'
                    : 'Drag to orbit · Tap any 3D shrine'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setOrbitMode((m) => !m);
                }}
                className={`pointer-events-auto md:hidden px-2.5 py-1 rounded-full border backdrop-blur-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition ${
                  orbitMode
                    ? 'bg-[#070B14]/78 border-[#EAB354]/55 text-[#FDE68A]'
                    : 'bg-[#070B14]/78 border-slate-700 text-slate-300'
                }`}
              >
                {orbitMode ? <Move3d className="w-3 h-3" /> : <ScrollText className="w-3 h-3" />}
                <span>{orbitMode ? '3D Orbit' : 'Scroll'}</span>
              </button>
            </div>

            {/* Bottom Floating Hero Title & Primary Arcade Action Strip */}
            <div className="pt-20 sm:pt-28 space-y-3">
              <div className="pointer-events-auto rounded-2xl bg-[#070B14]/74 backdrop-blur-md border border-slate-700/50 p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-2xl">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#EAB354]">
                    <span>MHLW &amp; OTAFF 2026</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-[#22C59B]">{allQuestions.length}+ Prometric CBT</span>
                    {claimableQuestCount > 0 && (
                      <>
                        <span className="text-slate-600">|</span>
                        <span className="text-[#E64860] font-bold">
                          {claimableQuestCount} {isMy ? 'Quest ဆုယူရန်' : 'Quest Ready'}
                        </span>
                      </>
                    )}
                  </div>
                  <h1
                    className={
                      isMy
                        ? 'font-my-display text-lg sm:text-2xl font-bold text-white'
                        : 'text-xl sm:text-2xl font-extrabold text-white leading-tight'
                    }
                  >
                    {isMy
                      ? 'ဂျပန် SSW စာမေးပွဲနှင့် Keigo အင်တာဗျူး 3D လေ့ကျင့်ရေးကမ္ဘာ'
                      : 'Japan SSW Prometric Exam & Keigo 3D Study World'}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openExamTrack('diagnostic')}
                    className="flex-1 sm:flex-none px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#E64860] hover:bg-[#d63d54] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(230,72,96,0.35)] transition cursor-pointer"
                  >
                    <Swords className="w-4 h-4 shrink-0" />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? '၁၅ မိနစ် Boss Trial စတင်မည်' : 'Enter 15-Min Boss Trial'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={scrollToWorldCards}
                    className="px-3.5 py-2.5 sm:py-3 rounded-xl bg-[#111B30]/90 hover:bg-[#192745] border border-slate-700/80 text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'Quests ကြည့်ရန်' : 'Quests & Duel'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#EAB354]" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Below the 3D Viewport Fold: Frosted Obsidian Game Cards */}
          <main id="world-cards" className="relative z-10 max-w-6xl mx-auto px-3 sm:px-4 space-y-6 pt-2 pb-6 scroll-mt-24">
            {/* Live Admin Announcement Strip */}
            {(settings.announcement_my || settings.announcement_en) && (
              <div className="world-panel rounded-2xl border-[#EAB354]/30 px-4 py-3 flex items-center justify-between gap-3 no-print">
                <p className={`text-xs text-slate-200 ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? settings.announcement_my : settings.announcement_en}
                </p>
                <button
                  type="button"
                  onClick={() => openExamTrack('diagnostic')}
                  className="shrink-0 text-xs font-bold text-[#EAB354] hover:underline cursor-pointer"
                >
                  {isMy ? 'စမ်းဖြေမည်' : 'Start Free'}
                </button>
              </div>
            )}

            {/* 1. Primary 5-Shrine Quick-Travel Strip */}
            <section className="world-panel rounded-3xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#EAB354]">Kyoto Sanctuary Fast Travel</p>
                  <h2 className={isMy ? 'font-my-heading text-base sm:text-lg font-bold text-white' : 'text-lg font-bold text-white'}>
                    {isMy ? 'လေ့ကျင့်ရေး ဗိမာန် ၅ ခုသို့ တိုက်ရိုက်သွားရန်' : 'Warp Directly to Any 3D Sanctuary Shrine'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInstallOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0D1628] border border-[#22C59B]/35 text-xs font-semibold text-[#22C59B] flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'Offline App ထည့်ရန်' : 'Install Offline PWA'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {SHRINE_DIRECTORY.map((shrine) => {
                  const Icon = shrine.icon;
                  return (
                    <button
                      key={shrine.id}
                      type="button"
                      onClick={() => navigateToStation(shrine.id)}
                      className="rounded-2xl bg-[#0B1222]/90 hover:bg-[#131F38] border border-slate-700/60 hover:border-slate-500 p-3.5 text-left transition space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center border"
                          style={{
                            borderColor: `${shrine.accent}45`,
                            backgroundColor: `${shrine.accent}18`,
                            color: shrine.accent,
                          }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="font-jp text-[11px] text-slate-400">{shrine.jp}</span>
                      </div>
                      <div className={`text-xs sm:text-sm font-bold text-white ${isMy ? 'font-my-heading' : ''}`}>
                        {isMy ? shrine.my : shrine.en}
                      </div>
                      <div className={`text-[11px] text-slate-400 ${isMy ? 'font-my-body' : ''}`}>
                        {isMy ? shrine.descMy : shrine.descEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Warm-Up Boss Encounter + 3. Daily Quests Panel (Side-by-side on desktop) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Warm-Up Boss Encounter */}
              {heroSampleQ && (
                <section className="lg:col-span-7 world-panel rounded-3xl p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-[#E64860]">
                        <Swords className="w-3.5 h-3.5 shrink-0" />
                        <span>{isMy ? 'အစမ်း Boss စိန်ခေါ်မှု (+25 XP)' : 'WARM-UP BOSS ENCOUNTER (+25 XP)'}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">{heroSampleQ.category}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {sampleChoice !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setSampleChoice(null);
                          }}
                          className="p-2 rounded-lg bg-[#111B30] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                          aria-label="Reset sample question"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => speakJapanese(heroSampleQ.question_ja, 0.88)}
                        className="p-2 rounded-lg bg-[#151F35] border border-slate-700 text-[#EAB354] hover:border-[#EAB354] cursor-pointer"
                        aria-label="Listen Japanese question"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-jp text-sm sm:text-base font-bold text-white">{heroSampleQ.question_ja}</p>
                    <p className="font-my-body text-xs sm:text-sm text-slate-300">{heroSampleQ.question_my}</p>
                  </div>

                  <div className="space-y-2">
                    {heroSampleQ.options.map((opt, oi) => {
                      const picked = sampleChoice === oi;
                      const isRight = oi === heroSampleQ.correctIndex;
                      let style = 'bg-[#070C17]/90 border-slate-800 hover:border-slate-600 text-slate-200';
                      if (sampleChoice !== null) {
                        if (isRight) style = 'bg-[#22C59B]/18 border-[#22C59B] text-white';
                        else if (picked) style = 'bg-[#E64860]/18 border-[#E64860] text-white';
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => handleWarmUpChoice(oi)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition cursor-pointer ${style}`}
                        >
                          <div className="min-w-0">
                            <span className="font-jp font-semibold block">{opt.ja}</span>
                            <span className="font-my-body text-slate-400 block">{opt.my}</span>
                          </div>
                          {sampleChoice !== null && isRight && <CheckCircle2 className="w-4 h-4 text-[#22C59B] shrink-0" />}
                          {sampleChoice !== null && picked && !isRight && <XCircle className="w-4 h-4 text-[#E64860] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {sampleChoice !== null && (
                    <div className="p-3.5 rounded-xl bg-[#070B14]/95 border border-[#EAB354]/35 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#EAB354]">
                          {isMy ? 'Sensei မြန်မာဘာသာ ရှင်းလင်းချက်' : 'Burmese Sensei Breakdown'}
                        </span>
                        {sampleRewarded && (
                          <span className="text-[11px] font-bold text-[#22C59B] font-latin">+25 XP Earned</span>
                        )}
                      </div>
                      <p className="font-my-body text-xs text-slate-200">{heroSampleQ.explanation_my}</p>
                    </div>
                  )}
                </section>
              )}

              {/* Daily Quests Panel */}
              <section className="lg:col-span-5 world-panel rounded-3xl p-4 sm:p-6 space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <div className="text-[11px] font-bold text-[#22C59B]">DAILY SHRINE QUESTS</div>
                      <h2 className={isMy ? 'font-my-heading text-base font-bold text-white mt-0.5' : 'text-base font-bold text-white mt-0.5'}>
                        {isMy ? 'နေ့စဉ် XP မစ်ရှင် ၃ ခု' : 'Daily XP Study Missions'}
                      </h2>
                    </div>
                    <span className="text-[11px] font-latin text-slate-400 px-2.5 py-1 rounded-lg bg-[#070B14] border border-slate-800">
                      {gameState.questDate}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {gameState.dailyQuests.map((quest) => {
                      const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
                      const canClaim = !quest.claimed && quest.progress >= quest.target;
                      return (
                        <div
                          key={quest.id}
                          className={`rounded-2xl p-3.5 border transition space-y-2.5 ${
                            canClaim
                              ? 'bg-[#121D2D]/95 border-[#EAB354]/65'
                              : quest.claimed
                                ? 'bg-[#09141C]/80 border-[#22C59B]/35'
                                : 'bg-[#080E1A]/90 border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className={`text-xs font-bold text-white ${isMy ? 'font-my-heading' : ''}`}>
                                {isMy ? quest.titleMy : quest.titleEn}
                              </div>
                              <div className="font-jp text-[11px] text-slate-400">{quest.titleJp}</div>
                            </div>
                            <span className="shrink-0 text-[11px] font-extrabold font-latin text-[#EAB354] px-2 py-0.5 rounded-md bg-[#EAB354]/12 border border-[#EAB354]/30">
                              +{quest.rewardXp} XP
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="flex-1 space-y-1">
                              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: quest.claimed || canClaim ? '#22C59B' : '#EAB354',
                                  }}
                                />
                              </div>
                              <div className="text-[10px] font-latin text-slate-400">
                                {quest.progress} / {quest.target}
                              </div>
                            </div>

                            {canClaim ? (
                              <button
                                type="button"
                                onClick={() => handleClaimQuest(quest.id)}
                                className="shrink-0 px-3 py-1.5 rounded-xl bg-[#EAB354] hover:bg-[#f2be63] text-[#070B14] text-xs font-extrabold cursor-pointer transition shadow-[0_0_16px_rgba(234,179,84,0.35)]"
                              >
                                {isMy ? 'XP ယူမည်' : 'Claim XP'}
                              </button>
                            ) : quest.claimed ? (
                              <span className="shrink-0 text-[11px] font-bold text-[#22C59B] flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isMy ? 'ရရှိပြီး' : 'Claimed'}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  navigateToStation(
                                    quest.event === 'answer'
                                      ? 'exam'
                                      : quest.event === 'keigo'
                                        ? 'keigo'
                                        : 'vocab',
                                  )
                                }
                                className="shrink-0 px-2.5 py-1 rounded-lg bg-[#151F35] border border-slate-700 text-[11px] font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
                              >
                                {isMy ? 'သွားမည်' : 'Go'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Compact RPG Session Stats */}
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800 text-center">
                  <div className="rounded-xl bg-[#070B14]/85 border border-slate-800/80 py-2 px-1">
                    <div className="text-sm font-extrabold font-latin text-white">{gameState.stats.questionsAnswered}</div>
                    <div className="text-[10px] text-slate-400">{isMy ? 'ဖြေဆိုပြီး' : 'Answered'}</div>
                  </div>
                  <div className="rounded-xl bg-[#070B14]/85 border border-slate-800/80 py-2 px-1">
                    <div className="text-sm font-extrabold font-latin text-[#EAB354]">x{Math.max(1, gameState.bestCombo)}</div>
                    <div className="text-[10px] text-slate-400">{isMy ? 'အမြင့်ဆုံး Combo' : 'Best Combo'}</div>
                  </div>
                  <div className="rounded-xl bg-[#070B14]/85 border border-slate-800/80 py-2 px-1">
                    <div className="text-sm font-extrabold font-latin text-[#22C59B]">{gameState.stats.vocabMastered}</div>
                    <div className="text-[10px] text-slate-400">{isMy ? 'Kanji မှတ်မိ' : 'Relics'}</div>
                  </div>
                </div>
              </section>
            </div>

            {/* 4. Road to Tokyo 5-Node Journey Map */}
            <section className="world-panel rounded-3xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-[#EAB354]">ROAD TO TOKYO JOURNEY</p>
                  <h2 className={isMy ? 'font-my-display text-lg sm:text-xl font-bold text-white' : 'text-xl font-bold text-white'}>
                    {isMy ? 'ရန်ကုန်မှ တိုကျို SSW သို့ ခရီးစဉ် ၅ ဆင့်' : '5-Stage Road from Yangon Desk to Tokyo SSW Pro'}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-slate-300 font-latin">
                  LV {rankInfo.level} / {rankInfo.maxLevel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {milestones.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => navigateToStation(node.station)}
                    className={`rounded-2xl p-4 text-left border transition space-y-2 cursor-pointer ${
                      node.current
                        ? 'bg-[#162139]/95 border-[#EAB354] shadow-[0_0_22px_rgba(234,179,84,0.2)]'
                        : node.unlocked
                          ? 'bg-[#0C1A24]/90 border-[#22C59B]/45 hover:border-[#22C59B]'
                          : 'bg-[#080E1B]/80 border-slate-800/90 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-extrabold font-latin px-2 py-0.5 rounded-full border ${
                          node.current
                            ? 'bg-[#EAB354]/20 border-[#EAB354] text-[#FDE68A]'
                            : node.unlocked
                              ? 'bg-[#22C59B]/15 border-[#22C59B]/45 text-[#22C59B]'
                              : 'bg-[#070B14] border-slate-700 text-slate-400'
                        }`}
                      >
                        STAGE {node.step} · LV {node.requiredLevel}
                      </span>
                      {node.unlocked ? (
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${node.current ? 'text-[#EAB354]' : 'text-[#22C59B]'}`} />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                    </div>

                    <div>
                      <div className="font-jp text-[11px] text-slate-400">{node.titleJp}</div>
                      <div className={`text-sm font-bold text-white ${isMy ? 'font-my-heading' : ''}`}>
                        {isMy ? node.titleMy : node.titleEn}
                      </div>
                    </div>

                    <p className={`text-[11px] text-slate-400 ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? node.subtitleMy : node.subtitleEn}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Student Account Dashboard Strip if Signed In */}
            {student && (
              <section className="world-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#151F35] border border-slate-700 flex items-center justify-center shrink-0">
                    <Award className={`w-5 h-5 ${student.is_pro ? 'text-[#22C59B]' : 'text-[#EAB354]'}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {student.name} ({student.phone})
                    </div>
                    <div className={`text-xs text-slate-400 mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                      {isMy
                        ? `ဖြေဆိုပြီးစာမေးပွဲ - ${student.total_exams} | အမြင့်ဆုံးအမှတ် - ${student.best_score}% | အဆင့် - ${student.is_pro ? 'PRO' : 'FREE'}`
                        : `Exams taken: ${student.total_exams} | Best score: ${student.best_score}% | Plan: ${student.is_pro ? 'PRO' : 'FREE'}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {attempts.length > 0 && (
                    <span className="text-xs text-[#22C59B] font-semibold">
                      Latest: {attempts[0].score_pct}%
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-3.5 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-400 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isMy ? 'ထွက်ရန်' : 'Sign Out'}</span>
                  </button>
                </div>
              </section>
            )}

            {/* Compliance & Editorial Footer */}
            <footer className="world-panel rounded-2xl px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
              <div>
                <span className="font-semibold text-slate-200">KaigoPass AI</span>
                <span className="ml-2 font-my-body">
                  {isMy
                    ? 'ဂျပန် SSW စာမေးပွဲနှင့် ဘာသာစကား လေ့ကျင့်ရေးဆော့ဖ်ဝဲ (အလုပ်အကိုင်ပွဲစားအေဂျင်စီ မဟုတ်ပါ)'
                    : 'Independent SSW Exam-Prep & Keigo Software (Not a recruitment broker)'}
                </span>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <a href="./admin.html" className="text-slate-400 hover:text-white">
                  Admin Console
                </a>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInstallOpen(true);
                  }}
                  className="text-[#22C59B] hover:underline cursor-pointer"
                >
                  Install PWA
                </button>
              </div>
            </footer>
          </main>
        </>
      )}

      {/* ===== ACTIVE SHRINE STATION MODES (FROSTED OVER LIVE 3D SHRINE) ===== */}
      {station !== 'home' && (
        <main className="relative z-10 max-w-6xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 pb-8 space-y-4">
          {/* Station Return-to-3D-World Bar + Quick Shrine Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <button
              type="button"
              onClick={() => navigateToStation('home')}
              className="px-3.5 py-2 rounded-xl bg-[#080E1C]/86 backdrop-blur-md border border-slate-700/70 hover:border-[#EAB354] text-xs font-bold text-white flex items-center gap-2 cursor-pointer transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#EAB354]" />
              <Compass className="w-3.5 h-3.5 text-[#22C59B]" />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? '3D ကမ္ဘာသို့ ပြန်သွားရန်' : 'Return to 3D World'}
              </span>
            </button>

            {/* Desktop Quick Shrine Switcher */}
            <div className="hidden md:flex items-center gap-1.5 p-1 rounded-xl bg-[#080E1C]/84 backdrop-blur-md border border-slate-700/60">
              {SHRINE_DIRECTORY.map((sh) => {
                const isActive = station === sh.id;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => navigateToStation(sh.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                      isActive
                        ? 'bg-[#16223A] text-white border border-slate-600'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: sh.accent }}
                    />
                    <span className={isMy ? 'font-my-heading' : ''}>{isMy ? sh.my : sh.en}</span>
                  </button>
                );
              })}
            </div>

            {activeShrineMeta && (
              <div className="md:hidden px-3 py-1.5 rounded-xl bg-[#080E1C]/86 backdrop-blur-md border border-slate-700/60 text-xs font-semibold text-white flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeShrineMeta.accent }}
                />
                <span className="font-jp text-slate-300">{activeShrineMeta.jp}</span>
              </div>
            )}
          </div>

          {/* Frosted Dark-Glass Station Container */}
          <div className="bg-[#080E1C]/86 backdrop-blur-md border border-slate-700/60 rounded-3xl p-4 sm:p-6 shadow-2xl">
            {station === 'exam' && (
              <ExamSimulator
                questions={allQuestions}
                lang={lang}
                student={student}
                initialSector={examInitSector}
                onRequireUpgrade={() => navigateToStation('pro')}
                onAttemptSaved={() => student && studentToken && syncStudentProfile(student.phone, studentToken)}
                onGameEvent={handleGameEvent}
              />
            )}

            {station === 'keigo' && (
              <KeigoDojo
                scenarios={KEIGO_SCENARIOS}
                lang={lang}
                student={student}
                onRequireUpgrade={() => navigateToStation('pro')}
                onGameEvent={handleGameEvent}
              />
            )}

            {(station === 'vocab' || station === 'resume') && (
              <VocabAndResume
                cards={VOCAB_DECK}
                lang={lang}
                student={student}
                initialSubTab={station === 'resume' ? 'resume' : 'vocab'}
                onSubTabChange={(sub) => navigateToStation(sub)}
                onRequireUpgrade={() => navigateToStation('pro')}
                onGameEvent={handleGameEvent}
              />
            )}

            {station === 'pro' && (
              <KpayUpgrade
                lang={lang}
                settings={settings}
                student={student}
                payments={payments}
                onRequireAuth={() => setAuthOpen(true)}
                onPaymentSubmitted={() => student && studentToken && syncStudentProfile(student.phone, studentToken)}
                onStudentUpdated={(s) => {
                  setStudent(s);
                  localStorage.setItem('kp_student', JSON.stringify(s));
                }}
              />
            )}
          </div>
        </main>
      )}

      {/* Arcade Mobile Bottom Game Dock */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#060A15]/88 backdrop-blur-md border-t border-slate-700/60 safe-bottom no-print">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {dockItems.map((item) => {
            const Icon = item.icon;
            const active = item.matchStations.includes(station);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToStation(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition cursor-pointer ${
                  active ? 'text-[#E64860] bg-[#E64860]/10' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className={`text-[10px] font-semibold truncate max-w-full ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? item.my : item.en}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <InstallSheet
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        lang={lang}
        deferredPrompt={deferredPrompt}
        onAndroidInstall={triggerAndroidInstall}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        lang={lang}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
