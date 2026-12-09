import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Mic,
  FileText,
  Crown,
  Download,
  User,
  Volume2,
  VolumeX,
  Music,
  CheckCircle2,
  Award,
  LogOut,
  Flame,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  X,
  DoorOpen,
  GraduationCap,
  Settings,
  Sun,
  Sunrise,
  Sunset,
  Moon,
  MessageCircle,
  Navigation,
  ExternalLink,
} from 'lucide-react';
import type { SSWQuestion } from './data/questionsKaigo';
import {
  CORE_QUESTIONS,
  EXPECTED_TOTAL_QUESTIONS,
  loadFullQuestionBank,
} from './data/questionBank';
import { LESSON_MODULES } from './data/lessonModules';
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
  isBgmMuted,
  setBgmMuted,
  unlockAudio,
  playClick,
  playDoorOpen,
  playDoorClose,
  playNpcPop,
  playBark,
  playWindChime,
  playWelcomeChime,
  playXpSparkle,
  playCorrect,
  playWrong,
  playLevelUp,
  playVoice,
  stopVoice,
  NPC_VOICE_MAP,
  type VoiceClipId,
} from './lib/gameAudio';
import { kyotoBgm } from './lib/gameMusic';
import {
  loadGameState,
  awardXp,
  claimQuest,
  getRankInfo,
  type GameState,
  type QuestEvent,
} from './lib/gameState';
import {
  KaigoWorld3D,
  type BuildingId,
  type WorldStation,
  type WorldEffectSignal,
  type WalkTargetCommand,
  type OpenWorldCommand,
  type PlayerMapSnapshot,
  type DayPeriodMode,
  type ResolvedDayPeriod,
} from './components/KaigoWorld3D';
import type { NpcProfile } from './components/kaigoNpcs';
import {
  OpenWorldHud,
  loadOpenWorldProgress,
  saveOpenWorldProgress,
  type ActiveInteriorState,
  type CameraViewMode,
  type LivePopupEventState,
  type OpenWorldProgress,
  type TravelSpeedMode,
} from './components/OpenWorldHud';
import {
  TOWN_MAP,
  type BuildingDoorDef,
  type PopupEventDef,
  type ProBlockadeDef,
  type SituationQuestDef,
  type TownId,
  type WorldNpcDef,
} from './openworld/worldTypes';
import type { InteriorScrollDef } from './openworld/interiorEngine';
import { playOpenWorldVoice, stopOpenWorldVoice } from './openworld/openWorldAudio';
import { InstallSheet } from './components/InstallSheet';
import { AuthModal } from './components/AuthModal';
import { ExamSimulator, EXAM_SECTORS } from './components/ExamSimulator';
import { KeigoDojo } from './components/KeigoDojo';
import { VocabAndResume } from './components/VocabAndResume';
import { KpayUpgrade } from './components/KpayUpgrade';

interface BuildingMeta {
  id: BuildingId;
  accent: string;
  mapX: number;
  mapZ: number;
  jp: string;
  dockMy: string;
  dockEn: string;
  titleMy: string;
  titleEn: string;
  descMy: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const TOWN_BUILDINGS: readonly BuildingMeta[] = [
  {
    id: 'exam',
    accent: '#E5534B',
    mapX: 0,
    mapZ: -9.8,
    jp: '試験場',
    dockMy: 'စာမေးပွဲ',
    dockEn: 'Exam',
    titleMy: 'စာမေးပွဲခန်းမ',
    titleEn: 'Prometric Exam Hall',
    descMy: 'Prometric CBT မေးခွန်း ၁,၂၅၀+ (အသုတ် ၁၀ သုတ်) နှင့် သင်ခန်းစာ ၂၅ ခန်း',
    descEn: '1,250+ Prometric CBT questions across 10 batches & 25 study lessons',
    icon: GraduationCap,
  },
  {
    id: 'keigo',
    accent: '#F59E0B',
    mapX: -10.6,
    mapZ: -3.2,
    jp: '敬語道場',
    dockMy: 'စကားပြော',
    dockEn: 'Keigo',
    titleMy: 'စကားပြောဒိုဂျို',
    titleEn: 'Keigo Interview Dojo',
    descMy: 'AI ဂျပန်လုပ်ငန်းခွင် Keigo အင်တာဗျူး ၃၀ မျိုး',
    descEn: '30 AI-graded Japanese workplace Keigo dialogues',
    icon: Mic,
  },
  {
    id: 'vocab',
    accent: '#28C295',
    mapX: 10.6,
    mapZ: -3.2,
    jp: '漢字図書館',
    dockMy: 'ဝေါဟာရ',
    dockEn: 'Vocab',
    titleMy: 'ဝေါဟာရစာကြည့်တိုက်',
    titleEn: 'Kanji Vocab Library',
    descMy: 'အသံထွက်ပါ Offline SSW ဝေါဟာရ Flashcards ၃၀၀',
    descEn: '300 offline SSW Kanji flashcards with Japanese audio',
    icon: BookOpen,
  },
  {
    id: 'resume',
    accent: '#38BDF8',
    mapX: -10.4,
    mapZ: 6.6,
    jp: '履歴書工房',
    dockMy: '履歴書',
    dockEn: 'Resume',
    titleMy: 'အလုပ်လျှောက်လွှာရုံး',
    titleEn: 'JIS Career Office',
    descMy: 'ဂျပန် JIS စံချိန်မီ ကိုယ်ရေးရာဇဝင် PDF ဖန်တီးရန်',
    descEn: 'Build and print your Japanese JIS Rirekisho PDF',
    icon: FileText,
  },
  {
    id: 'pro',
    accent: '#F0B44C',
    mapX: 10.4,
    mapZ: 6.6,
    jp: 'ゲート',
    dockMy: 'Pro',
    dockEn: 'Pro',
    titleMy: 'KBZPay ဝင်ပေါက်',
    titleEn: 'Tokyo Pro Ticket Gate',
    descMy: 'KBZPay ဖြင့် မေးခွန်း ၁,၂၅၀+ နှင့် Keigo ၃၀ မျိုးလုံးဖွင့်ရန်',
    descEn: 'Unlock 1,250+ CBT questions, 25 lessons & 30 Keigo drills',
    icon: Crown,
  },
];

const DAY_PERIOD_CYCLE: readonly DayPeriodMode[] = [
  'auto',
  'morning',
  'afternoon',
  'evening',
  'night',
];

const DAY_PERIOD_META: Record<
  ResolvedDayPeriod,
  {
    my: string;
    en: string;
    color: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }
> = {
  morning: { my: 'မနက်', en: 'AM', color: '#F59E0B', icon: Sunrise },
  afternoon: { my: 'နေ့လယ်', en: 'Day', color: '#FACC15', icon: Sun },
  evening: { my: 'ညနေ', en: 'Dusk', color: '#F0B44C', icon: Sunset },
  night: { my: 'ည', en: 'Night', color: '#93C5FD', icon: Moon },
};

interface ToastNotice {
  id: number;
  kind: 'xp' | 'levelup';
  xp: number;
  level?: number;
  titleJp?: string;
  titleMy?: string;
  titleEn?: string;
}

function loadUnitScores(): Record<string, number> {
  try {
    const raw = localStorage.getItem('kp_unit_scores_v1');
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function loadClaimedNpcTips(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem('kp_claimed_npc_tips_v1');
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export default function App() {
  const [lang, setLang] = useState<'my' | 'en'>(
    () => (localStorage.getItem('kp_lang') as 'my' | 'en') || 'my',
  );
  const [station, setStation] = useState<WorldStation>('home');
  const [examQuizActive, setExamQuizActive] = useState(false);

  const [gameState, setGameState] = useState<GameState>(() => loadGameState());
  const [unitScores, setUnitScores] = useState<Record<string, number>>(() => loadUnitScores());
  const [sfxMuted, setSfxMutedState] = useState<boolean>(() => isSfxMuted());
  const [bgmMuted, setBgmMutedState] = useState<boolean>(() => isBgmMuted());
  const [hasJoinedTown, setHasJoinedTown] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.has('nointro');
  });
  const lastFeedbackVoiceRef = useRef<number>(0);
  const [effectSignal, setEffectSignal] = useState<WorldEffectSignal | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // 4-Cycle Time-of-Day Engine
  const [dayPeriod, setDayPeriod] = useState<DayPeriodMode>('auto');
  const [resolvedPeriod, setResolvedPeriod] = useState<ResolvedDayPeriod>('evening');

  // 3D Walkable Town + Talkable NPCs state
  const [walkCommand, setWalkCommand] = useState<WalkTargetCommand | null>(null);
  const [nearbyBuilding, setNearbyBuilding] = useState<BuildingId | null>(null);
  const [nearbyNpc, setNearbyNpc] = useState<NpcProfile | null>(null);
  const [activeNpc, setActiveNpc] = useState<NpcProfile | null>(null);
  const [npcLineIdx, setNpcLineIdx] = useState(0);
  const [npcJustRewarded, setNpcJustRewarded] = useState(false);
  const [claimedNpcTips, setClaimedNpcTips] = useState<Record<string, boolean>>(() =>
    loadClaimedNpcTips(),
  );
  const [playerSnap, setPlayerSnap] = useState<PlayerMapSnapshot>({
    x: 0,
    z: 3.2,
    heading: 0,
    nearbyBuilding: null,
  });
  const [hasMoved, setHasMoved] = useState(false);
  const [irisClosing, setIrisClosing] = useState(false);
  const irisTimerRef = useRef<number | null>(null);
  const irisOpenTimerRef = useRef<number | null>(null);
  const earnedInsideRef = useRef<'correct' | 'levelup' | null>(null);

  // 20x Streamed Open-World RPG, GTA Camera, Multi-Floor Interiors, Events & Pro Blockades
  const [owProgress, setOwProgress] = useState<OpenWorldProgress>(() => loadOpenWorldProgress());
  const [currentTown, setCurrentTown] = useState<TownId>('town0');
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('auto');
  const [effectiveCamera, setEffectiveCamera] = useState<'birdseye' | 'gta'>('birdseye');
  const [speedMode, setSpeedMode] = useState<TravelSpeedMode>('walk');
  const [nearbyOpenDoor, setNearbyOpenDoor] = useState<BuildingDoorDef | null>(null);
  const [nearbyOpenNpc, setNearbyOpenNpc] = useState<WorldNpcDef | null>(null);
  const [activeOpenNpc, setActiveOpenNpc] = useState<WorldNpcDef | null>(null);
  const [activeInterior, setActiveInterior] = useState<ActiveInteriorState | null>(null);
  const [liveEvent, setLiveEvent] = useState<LivePopupEventState | null>(null);
  const [activeEventChallenge, setActiveEventChallenge] = useState<PopupEventDef | null>(null);
  const [activeBlockade, setActiveBlockade] = useState<ProBlockadeDef | null>(null);
  const [busMapOpen, setBusMapOpen] = useState(false);
  const [townArrivalBanner, setTownArrivalBanner] = useState<TownId | null>(null);
  const townBannerTimerRef = useRef<number | null>(null);
  const [openWorldCommand, setOpenWorldCommand] = useState<OpenWorldCommand | null>(null);

  // Modals & Drawers
  const [installOpen, setInstallOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{ prompt: () => Promise<void> } | null>(
    null,
  );

  // Live backend & full 1,250+ curriculum bank
  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [baseQuestions, setBaseQuestions] = useState<SSWQuestion[]>(CORE_QUESTIONS);
  const [customQs, setCustomQs] = useState<SSWQuestion[]>([]);
  const [student, setStudent] = useState<StudentProfile | null>(() => {
    try {
      const raw = localStorage.getItem('kp_student');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [studentToken, setStudentToken] = useState<string>(
    () => localStorage.getItem('kp_student_token') || '',
  );
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);
  const inOpenWorld = currentTown !== 'town0' || playerSnap.z > 19.5;

  const collectedScrollIds = useMemo<ReadonlySet<string>>(() => {
    const s = new Set<string>();
    for (const [k, v] of Object.entries(owProgress.collectedScrolls)) {
      if (v) s.add(k);
    }
    return s;
  }, [owProgress.collectedScrolls]);

  const sendOpenWorldCmd = useCallback((cmd: Omit<OpenWorldCommand, 'seq'>) => {
    setOpenWorldCommand((prev) => ({ ...cmd, seq: (prev?.seq || 0) + 1 }));
  }, []);

  const allQuestions = useMemo<SSWQuestion[]>(() => {
    if (customQs.length === 0) return baseQuestions;
    const seen = new Set(baseQuestions.map((q) => q.id));
    const merged = [...baseQuestions];
    for (const q of customQs) {
      if (q && q.id && !seen.has(q.id)) {
        seen.add(q.id);
        merged.push({ ...q, batch: q.batch ?? 1 });
      }
    }
    return merged;
  }, [baseQuestions, customQs]);

  const totalQuestionDisplay = Math.max(allQuestions.length, EXPECTED_TOTAL_QUESTIONS);

  const rankInfo = useMemo(() => getRankInfo(gameState.xp), [gameState.xp]);

  const claimableQuestCount = useMemo(
    () => gameState.dailyQuests.filter((q) => !q.claimed && q.progress >= q.target).length,
    [gameState.dailyQuests],
  );

  const litLanterns = useMemo(() => {
    const passedUnits = EXAM_SECTORS.filter((s) => (unitScores[s.id] ?? 0) >= 60).length;
    return Math.max(1, Math.min(6, Math.max(passedUnits, Math.min(6, rankInfo.level))));
  }, [unitScores, rankInfo.level]);

  const recommendedBuilding = useMemo<BuildingId>(() => {
    if ((unitScores.diagnostic ?? 0) < 60 && gameState.stats.questionsAnswered < 5) {
      return 'exam';
    }
    if (gameState.stats.keigoCompleted < 1) {
      return 'keigo';
    }
    if (gameState.stats.vocabMastered < 5) {
      return 'vocab';
    }
    if (!student?.is_pro) {
      return 'pro';
    }
    return 'exam';
  }, [unitScores, gameState.stats, student]);

  useEffect(() => {
    localStorage.setItem('kp_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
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
    let activeMount = true;
    loadFullQuestionBank().then((full) => {
      if (activeMount && full.length > 0) {
        setBaseQuestions(full);
      }
    });
    fetchBootstrap().then((data) => {
      if (!activeMount) return;
      if (data?.settings) setSettings(data.settings);
      if (Array.isArray(data?.custom_questions)) {
        setCustomQs(data.custom_questions as SSWQuestion[]);
      }
    });
    return () => {
      activeMount = false;
    };
  }, []);

  useEffect(() => {
    if (student?.phone && studentToken) {
      syncStudentProfile(student.phone, studentToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (irisTimerRef.current !== null) window.clearTimeout(irisTimerRef.current);
      if (irisOpenTimerRef.current !== null) window.clearTimeout(irisOpenTimerRef.current);
      if (townBannerTimerRef.current !== null) window.clearTimeout(townBannerTimerRef.current);
      stopVoice();
      stopOpenWorldVoice();
      kyotoBgm.dispose();
    };
  }, []);

  // Keep procedural Kyoto BGM synced to Morning / Afternoon / Evening / Night
  useEffect(() => {
    kyotoBgm.setPeriod(resolvedPeriod);
  }, [resolvedPeriod]);

  // Keep BGM softer while inside study rooms or active timed exams
  useEffect(() => {
    kyotoBgm.setQuietMode(station !== 'home' || examQuizActive);
  }, [station, examQuizActive]);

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

  const handleJoinTown = useCallback(
    (withSound: boolean) => {
      setHasJoinedTown(true);
      if (!withSound) {
        setSfxMuted(true);
        setSfxMutedState(true);
        return;
      }
      unlockAudio();
      setSfxMuted(false);
      setSfxMutedState(false);
      playWelcomeChime();
      kyotoBgm.start(resolvedPeriod);
      triggerWorldEffect('levelup');
      const greetId = `greet_${resolvedPeriod}` as VoiceClipId;
      playVoice(greetId, { delayMs: 280 });
    },
    [resolvedPeriod, triggerWorldEffect],
  );

  const runIrisTransition = useCallback((nextStation: WorldStation, afterSwitch?: () => void) => {
    if (irisTimerRef.current !== null) window.clearTimeout(irisTimerRef.current);
    if (irisOpenTimerRef.current !== null) window.clearTimeout(irisOpenTimerRef.current);

    setIrisClosing(true);
    irisTimerRef.current = window.setTimeout(() => {
      setStation(nextStation);
      setProfileOpen(false);
      setActiveNpc(null);
      irisOpenTimerRef.current = window.setTimeout(() => {
        setIrisClosing(false);
        afterSwitch?.();
      }, 110);
    }, 130);
  }, []);

  const handleEnterBuilding = useCallback(
    (building: BuildingId) => {
      unlockAudio();
      stopOpenWorldVoice();
      setActiveOpenNpc(null);
      setActiveEventChallenge(null);
      setActiveBlockade(null);
      setBusMapOpen(false);
      playDoorOpen();
      earnedInsideRef.current = null;
      runIrisTransition(building, () => {
        const enterVoice = `enter_${building}` as VoiceClipId;
        playVoice(enterVoice, { delayMs: 140 });
      });
    },
    [runIrisTransition],
  );

  const handleExitToTown = useCallback(() => {
    stopVoice();
    playDoorClose();
    setExamQuizActive(false);
    const pendingCelebration = earnedInsideRef.current;
    earnedInsideRef.current = null;
    runIrisTransition('home', () => {
      if (pendingCelebration) {
        triggerWorldEffect(pendingCelebration);
      }
    });
  }, [runIrisTransition, triggerWorldEffect]);

  const handleWalkToBuilding = useCallback(
    (building: BuildingId) => {
      playClick();
      setHasMoved(true);
      setActiveNpc(null);
      if (station !== 'home') {
        handleEnterBuilding(building);
        return;
      }
      setWalkCommand({ building, autoEnter: true, seq: Date.now() });
    },
    [station, handleEnterBuilding],
  );

  const handlePlayerMove = useCallback((snap: PlayerMapSnapshot) => {
    setPlayerSnap(snap);
    if (Math.hypot(snap.x, snap.z - 3.2) > 0.65) {
      setHasMoved(true);
    }
  }, []);

  const handleTalkNpc = useCallback((npc: NpcProfile) => {
    unlockAudio();
    if (npc.id === 'mochi_shiba') {
      playBark();
    } else {
      playNpcPop();
    }
    setHasMoved(true);
    setActiveNpc(npc);
    setNpcLineIdx(0);
    setNpcJustRewarded(false);
    const clip = NPC_VOICE_MAP[npc.id];
    if (clip) {
      playVoice(clip, { delayMs: npc.id === 'mochi_shiba' ? 320 : 120 });
    }
  }, []);

  const handleTownChange = useCallback((newTown: TownId) => {
    setCurrentTown(newTown);
    setHasMoved(true);
    setOwProgress((prev) => {
      if (prev.discoveredTowns[newTown]) return prev;
      const next: OpenWorldProgress = {
        ...prev,
        discoveredTowns: { ...prev.discoveredTowns, [newTown]: true },
      };
      saveOpenWorldProgress(next);
      return next;
    });

    if (newTown !== 'town0') {
      if (townBannerTimerRef.current !== null) {
        window.clearTimeout(townBannerTimerRef.current);
      }
      setTownArrivalBanner(newTown);
      townBannerTimerRef.current = window.setTimeout(() => {
        setTownArrivalBanner(null);
        townBannerTimerRef.current = null;
      }, 3200);

      const meta = TOWN_MAP[newTown];
      playOpenWorldVoice(meta.arrivalClipId, {
        townId: newTown,
        fallbackJa: meta.arrivalJa,
      });
    } else {
      setTownArrivalBanner(null);
    }
  }, []);

  const handleTalkOpenNpc = useCallback((npc: WorldNpcDef) => {
    unlockAudio();
    if (npc.appearance.kind === 'shiba') {
      playBark();
    } else {
      playNpcPop();
    }
    setHasMoved(true);
    setActiveOpenNpc(npc);
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      if (prev === 'auto') {
        return effectiveCamera === 'gta' ? 'birdseye' : 'gta';
      }
      return prev === 'gta' ? 'birdseye' : 'gta';
    });
  }, [effectiveCamera]);

  const handleCycleSpeedMode = useCallback(() => {
    setSpeedMode((prev) => (prev === 'walk' ? 'sprint' : prev === 'sprint' ? 'bike' : 'walk'));
  }, []);

  const handleUnitCompleted = useCallback((sectorId: string, scorePct: number) => {
    playLevelUp();
    playVoice('fb_batch_done', { delayMs: 360 });
    setUnitScores((prev) => {
      const nextBest = Math.max(prev[sectorId] ?? 0, scorePct);
      const updated = { ...prev, [sectorId]: nextBest };
      try {
        localStorage.setItem('kp_unit_scores_v1', JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });
  }, []);

  const handleGameEvent = useCallback(
    (type: 'correct' | 'wrong' | 'levelup', xp: number, questEvent?: QuestEvent) => {
      const nowMs = Date.now();
      if (type === 'wrong') {
        playWrong();
        if (nowMs - lastFeedbackVoiceRef.current > 14000) {
          lastFeedbackVoiceRef.current = nowMs;
          playVoice('fb_wrong', { delayMs: 260 });
        }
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
          lastFeedbackVoiceRef.current = nowMs;
          playVoice('fb_level_up', { delayMs: 420 });
          earnedInsideRef.current = 'levelup';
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
            3200,
          );
        } else if (type === 'levelup') {
          playLevelUp();
          earnedInsideRef.current = 'levelup';
          triggerWorldEffect('levelup');
          if (res.xpAwarded > 0) {
            showToastNotice({ kind: 'xp', xp: res.xpAwarded }, 2200);
          }
        } else {
          const comboNow = Math.max(1, res.state.combo);
          playCorrect(comboNow);
          if (
            station !== 'home' &&
            nowMs - lastFeedbackVoiceRef.current > 8500 &&
            (comboNow === 1 || comboNow % 2 === 0)
          ) {
            lastFeedbackVoiceRef.current = nowMs;
            playVoice(comboNow >= 3 ? 'fb_correct_2' : 'fb_correct_1', { delayMs: 240 });
          }
          if (earnedInsideRef.current !== 'levelup') {
            earnedInsideRef.current = 'correct';
          }
          triggerWorldEffect('correct');
          if (res.xpAwarded > 0) {
            showToastNotice({ kind: 'xp', xp: res.xpAwarded }, 1800);
          }
        }
        return res.state;
      });
    },
    [showToastNotice, station, triggerWorldEffect],
  );

  const handleCompleteSituationQuest = useCallback(
    (quest: SituationQuestDef) => {
      let firstClear = false;
      setOwProgress((prev) => {
        if (prev.completedQuests[quest.id]) return prev;
        firstClear = true;
        const next: OpenWorldProgress = {
          ...prev,
          completedQuests: { ...prev.completedQuests, [quest.id]: true },
          yen: prev.yen + quest.yenReward,
        };
        saveOpenWorldProgress(next);
        return next;
      });
      if (firstClear) {
        handleGameEvent('correct', quest.xpReward);
      }
    },
    [handleGameEvent],
  );

  const handleCompletePopupEvent = useCallback(
    (evt: PopupEventDef) => {
      setOwProgress((prev) => {
        const next: OpenWorldProgress = {
          ...prev,
          completedEvents: { ...prev.completedEvents, [evt.id]: true },
          yen: prev.yen + evt.yenReward,
        };
        saveOpenWorldProgress(next);
        return next;
      });
      handleGameEvent('levelup', evt.xpReward);
      sendOpenWorldCmd({ type: 'complete_event', passed: true });
    },
    [handleGameEvent, sendOpenWorldCmd],
  );

  const handleCollectScroll = useCallback(
    (scroll: InteriorScrollDef) => {
      let newlyCollected = false;
      setOwProgress((prev) => {
        if (prev.collectedScrolls[scroll.id]) return prev;
        newlyCollected = true;
        const next: OpenWorldProgress = {
          ...prev,
          collectedScrolls: { ...prev.collectedScrolls, [scroll.id]: true },
        };
        saveOpenWorldProgress(next);
        return next;
      });
      if (newlyCollected) {
        handleGameEvent('correct', scroll.xpReward);
        showToastNotice(
          {
            kind: 'levelup',
            xp: scroll.xpReward,
            level: rankInfo.level,
            titleJp: scroll.kanji,
            titleMy: scroll.meaningMy,
            titleEn: scroll.meaningEn,
          },
          2800,
        );
      }
    },
    [handleGameEvent, rankInfo.level, showToastNotice],
  );

  // Auto-award NPC tip XP once the player reaches the final dialogue line
  useEffect(() => {
    if (!activeNpc || station !== 'home') return;
    if (npcLineIdx < activeNpc.lines.length - 1) return;
    if (claimedNpcTips[activeNpc.id]) return;

    const updated = { ...claimedNpcTips, [activeNpc.id]: true };
    setClaimedNpcTips(updated);
    setNpcJustRewarded(true);
    try {
      localStorage.setItem('kp_claimed_npc_tips_v1', JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }

    if (activeNpc.tipXpReward > 0) {
      playXpSparkle();
      handleGameEvent('correct', activeNpc.tipXpReward);
    }
  }, [activeNpc, npcLineIdx, station, claimedNpcTips, handleGameEvent]);

  // Allow Escape to close NPC Dialogue cleanly
  useEffect(() => {
    if (!activeNpc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveNpc(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeNpc]);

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
            3200,
          );
        } else {
          showToastNotice({ kind: 'xp', xp: res.xpAwarded }, 2200);
        }
        return res.state;
      });
    },
    [showToastNotice, triggerWorldEffect],
  );

  function cycleDayPeriod() {
    unlockAudio();
    playWindChime();
    setDayPeriod((prev) => {
      const idx = DAY_PERIOD_CYCLE.indexOf(prev);
      return DAY_PERIOD_CYCLE[(idx + 1) % DAY_PERIOD_CYCLE.length];
    });
  }

  function toggleMute() {
    const nextMuted = !sfxMuted;
    setSfxMuted(nextMuted);
    setSfxMutedState(nextMuted);
    if (!nextMuted) {
      unlockAudio();
      playClick();
      if (hasJoinedTown && !bgmMuted) {
        kyotoBgm.start(resolvedPeriod);
      }
    }
  }

  function toggleBgm() {
    unlockAudio();
    const nextMuted = !bgmMuted;
    setBgmMuted(nextMuted);
    setBgmMutedState(nextMuted);
    if (!nextMuted && !sfxMuted) {
      kyotoBgm.start(resolvedPeriod);
      playClick();
    } else {
      kyotoBgm.syncGain();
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
    setProfileOpen(false);
  }

  async function triggerAndroidInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    setDeferredPrompt(null);
    setInstallOpen(false);
  }

  const nearbyMeta = nearbyBuilding
    ? TOWN_BUILDINGS.find((b) => b.id === nearbyBuilding) || null
    : null;
  const activeBuildingMeta =
    station !== 'home' ? TOWN_BUILDINGS.find((b) => b.id === station) || null : null;

  const periodMeta = DAY_PERIOD_META[resolvedPeriod];
  const PeriodIcon = periodMeta.icon;

  // Map updated orthogonal town coords (x in [-17..17], z in [-13.5..16]) to 72x72 minimap
  const toMiniX = (wx: number) => Math.max(8, Math.min(64, 36 + (wx / 17) * 26));
  const toMiniY = (wz: number) => Math.max(8, Math.min(64, 36 + (wz / 16) * 26));
  const playerMiniX = toMiniX(playerSnap.x);
  const playerMiniY = toMiniY(playerSnap.z);
  const playerDeg = (playerSnap.heading * 180) / Math.PI;

  const activeNpcLine = activeNpc ? activeNpc.lines[npcLineIdx] || activeNpc.lines[0] : null;
  const isNpcLastLine = Boolean(activeNpc && npcLineIdx >= activeNpc.lines.length - 1);
  const suggestedBuildingMeta = activeNpc?.suggestedBuilding
    ? TOWN_BUILDINGS.find((b) => b.id === activeNpc.suggestedBuilding) || null
    : null;

  return (
    <div className="relative min-h-screen w-full bg-[#12141A] text-[#F5F2EC] overflow-x-hidden">
      {/* ===== FULL-SCREEN WALKABLE 3D KYOTO STUDY TOWN ===== */}
      <div className="fixed inset-0 z-0 no-print">
        <KaigoWorld3D
          activeStation={station}
          lang={lang}
          level={rankInfo.level}
          litLanterns={litLanterns}
          recommendedBuilding={recommendedBuilding}
          dayPeriod={dayPeriod}
          activeNpcId={activeNpc?.id ?? null}
          activeOpenNpcId={activeOpenNpc?.id ?? null}
          isPro={isPro}
          cameraMode={cameraMode}
          speedMode={speedMode}
          collectedScrollIds={collectedScrollIds}
          effectSignal={effectSignal}
          walkCommand={walkCommand}
          openWorldCommand={openWorldCommand}
          interactive={
            station === 'home' &&
            hasJoinedTown &&
            !installOpen &&
            !authOpen &&
            !profileOpen &&
            !activeNpc &&
            !activeOpenNpc &&
            !activeEventChallenge &&
            !activeBlockade &&
            !busMapOpen
          }
          onEnterBuilding={handleEnterBuilding}
          onNearbyBuildingChange={setNearbyBuilding}
          onPlayerMove={handlePlayerMove}
          onDayPeriodResolved={setResolvedPeriod}
          onTalkNpc={handleTalkNpc}
          onNearbyNpcChange={setNearbyNpc}
          onTownChange={handleTownChange}
          onEffectiveCameraChange={setEffectiveCamera}
          onNearbyOpenDoorChange={setNearbyOpenDoor}
          onNearbyOpenNpcChange={setNearbyOpenNpc}
          onTalkOpenNpc={handleTalkOpenNpc}
          onInteriorChange={setActiveInterior}
          onCollectScroll={handleCollectScroll}
          onHitProBlockade={setActiveBlockade}
          onLiveEventUpdate={setLiveEvent}
          onOpenEventChallenge={setActiveEventChallenge}
          onSelectStation={(st) => {
            if (st !== 'home') handleEnterBuilding(st);
          }}
        />
      </div>

      {/* ===== SMOOTH 240MS CIRCULAR IRIS WIPE TRANSITION ===== */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[70] pointer-events-none bg-[#12141A] no-print transition-all duration-[220ms] ease-out"
        style={{
          clipPath: irisClosing ? 'circle(125% at 50% 50%)' : 'circle(0% at 50% 50%)',
          opacity: irisClosing ? 1 : 0,
        }}
      />

      {/* ===== FLOATING +XP / LEVEL-UP TOAST ===== */}
      {toast && (
        <div
          key={toast.id}
          className="fixed top-16 left-1/2 z-[65] pointer-events-none kp-toast-in max-w-[90vw] no-print"
        >
          {toast.kind === 'levelup' ? (
            <div className="px-5 py-3 rounded-2xl bg-[#1B1E27]/95 border border-[#F0B44C]/70 shadow-2xl backdrop-blur-md flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F0B44C]/18 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#F0B44C]" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold font-latin text-[#F0B44C]">
                  LV {toast.level} {toast.xp > 0 ? `+${toast.xp} XP` : ''}
                </div>
                <div
                  className={`text-sm font-bold text-[#F5F2EC] truncate ${
                    isMy ? 'font-my-heading' : ''
                  }`}
                >
                  <span className="font-jp mr-1.5">{toast.titleJp}</span>
                  <span>{isMy ? toast.titleMy : toast.titleEn}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-4 py-2 rounded-full bg-[#132A23]/95 border border-[#28C295]/60 shadow-xl backdrop-blur-md flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#28C295] shrink-0" strokeWidth={2.2} />
              <span className="text-xs font-extrabold font-latin text-[#6EE7C8]">
                +{toast.xp} XP
              </span>
            </div>
          )}
        </div>
      )}

      {/* ===== TOWN MODE HUD (WHEN WALKING AROUND THE 3D MAP) ===== */}
      {station === 'home' && (
        <>
          {/* 1. Top Floating Game Bar (56px, mobile-first zero overflow) */}
          <header className="fixed top-0 inset-x-0 z-30 h-14 px-2.5 sm:px-3 flex items-center justify-between gap-1.5 pointer-events-none no-print">
            {/* Left Pill: Brand + LV + XP + Streak (never clips on 360px phones) */}
            <button
              type="button"
              onClick={() => {
                playClick();
                setProfileOpen(true);
              }}
              className="pointer-events-auto relative h-10 pl-1.5 pr-2.5 rounded-2xl bg-[#12141A]/90 hover:bg-[#1B1E27]/95 backdrop-blur-md border border-white/10 shadow-lg flex items-center gap-1.5 cursor-pointer transition shrink-0"
            >
              <img
                src="./icons/icon-192.png"
                alt="KaigoPass AI"
                className="w-7 h-7 rounded-lg shrink-0"
              />
              <span className="px-1.5 py-0.5 rounded-md bg-[#F0B44C]/18 text-[#F0B44C] text-[11px] font-extrabold font-latin shrink-0">
                LV {rankInfo.level}
              </span>
              <span className="text-[11px] sm:text-xs font-bold font-latin text-[#28C295] shrink-0">
                {rankInfo.xp} XP
              </span>
              <span className="hidden sm:inline-flex items-center gap-0.5 text-xs font-bold font-latin text-[#F0B44C] shrink-0">
                <Flame className="w-3.5 h-3.5" strokeWidth={2.2} />
                {Math.max(1, gameState.streakDays)}d
              </span>
              {claimableQuestCount > 0 && (
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#E5534B] ring-2 ring-[#12141A]" />
              )}
            </button>

            {/* Right Pill: 4-Cycle Time Switcher + Mute + MY/EN + Install + Avatar */}
            <div className="pointer-events-auto h-10 px-1 rounded-2xl bg-[#12141A]/88 backdrop-blur-md border border-white/10 shadow-lg flex items-center gap-0.5 sm:gap-1 shrink-0">
              {/* Single-Tap Morning / Afternoon / Evening / Night Cycle Toggle */}
              <button
                type="button"
                onClick={cycleDayPeriod}
                title={
                  dayPeriod === 'auto'
                    ? isMy
                      ? 'အချိန်အလိုအလျောက် — ပြောင်းရန်နှိပ်ပါ'
                      : 'Auto time — tap to cycle'
                    : isMy
                      ? 'အချိန်ပြောင်းရန် နှိပ်ပါ'
                      : 'Tap to change time of day'
                }
                className="h-8 px-1.5 sm:px-2 rounded-xl hover:bg-[#242836] flex items-center gap-1 cursor-pointer transition shrink-0"
              >
                <PeriodIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={2.2}
                />
                <span
                  className={`hidden sm:inline text-[11px] font-bold leading-none ${
                    isMy ? 'font-my-heading' : 'font-latin'
                  }`}
                  style={{ color: periodMeta.color }}
                >
                  {isMy ? periodMeta.my : periodMeta.en}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleBgm}
                aria-label={bgmMuted ? 'Enable background music' : 'Mute background music'}
                title={isMy ? 'နောက်ခံတေးဂီတ အဖွင့်/အပိတ်' : 'Toggle Kyoto BGM'}
                className="w-7 h-8 sm:w-8 rounded-xl hover:bg-[#242836] flex items-center justify-center cursor-pointer transition shrink-0"
              >
                <Music
                  className={`w-3.5 h-3.5 ${
                    bgmMuted || sfxMuted ? 'text-[#6E7485]' : 'text-[#28C295]'
                  }`}
                  strokeWidth={2.2}
                />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={sfxMuted ? 'Unmute audio' : 'Mute audio'}
                title={isMy ? 'အသံနှင့် စကားပြော အဖွင့်/အပိတ်' : 'Toggle Voices & SFX'}
                className="w-7 h-8 sm:w-8 rounded-xl hover:bg-[#242836] flex items-center justify-center cursor-pointer transition shrink-0"
              >
                {sfxMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#A1A6B4]" strokeWidth={2.2} />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#F0B44C]" strokeWidth={2.2} />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setLang(lang === 'my' ? 'en' : 'my');
                }}
                className="h-8 px-2 rounded-xl hover:bg-[#242836] text-[11px] font-bold text-[#F5F2EC] cursor-pointer transition shrink-0"
              >
                {lang === 'my' ? 'EN' : 'မြန်'}
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setInstallOpen(true);
                }}
                aria-label="Install PWA App"
                className="hidden sm:flex w-8 h-8 rounded-xl hover:bg-[#242836] text-[#28C295] items-center justify-center cursor-pointer transition shrink-0"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={2.2} />
              </button>

              {student ? (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setProfileOpen(true);
                  }}
                  aria-label="Student account"
                  className="h-8 px-2 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[11px] font-bold text-[#F5F2EC] flex items-center gap-1 cursor-pointer transition shrink-0"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      student.is_pro ? 'bg-[#28C295]' : 'bg-[#F0B44C]'
                    }`}
                  />
                  <span className="max-w-[46px] sm:max-w-[68px] truncate">{student.name}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setAuthOpen(true);
                  }}
                  aria-label="Sign in"
                  className="h-8 px-2 sm:px-2.5 rounded-xl bg-[#E5534B] hover:bg-[#ec6159] text-[#FFF8F7] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shrink-0"
                >
                  <User className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                  <span className={`hidden sm:inline ${isMy ? 'font-my-heading' : ''}`}>
                    {isMy ? 'ဝင်ရန်' : 'Sign In'}
                  </span>
                </button>
              )}
            </div>
          </header>

          {/* 2. Tiny Corner Town / 6-Town Open-World Radar Minimap (hidden inside 3D interiors) */}
          {!activeInterior && !inOpenWorld && (
            <div
              aria-hidden="true"
              className="fixed top-16 right-3 z-20 w-[72px] h-[72px] rounded-2xl bg-[#12141A]/82 backdrop-blur-md border border-white/10 shadow-lg pointer-events-none no-print overflow-hidden"
            >
              <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
                {/* Orthogonal Kyoto Village Roads */}
                <line x1="36" y1="14" x2="36" y2="66" stroke="#2E3342" strokeWidth="2.2" />
                <line x1="12" y1="40" x2="60" y2="40" stroke="#2E3342" strokeWidth="2.2" />
                <line x1="12" y1="54" x2="60" y2="54" stroke="#2E3342" strokeWidth="2" />
                <circle cx="36" cy="40" r="4.8" fill="#1B1E27" stroke="#2E3342" strokeWidth="1.5" />
                {/* South Open-World Gateway Arrow Indicator */}
                <polygon points="36,70 32,64 40,64" fill="#28C295" />

                {/* 5 Colored Building Dots */}
                {TOWN_BUILDINGS.map((b) => {
                  const cx = toMiniX(b.mapX);
                  const cy = toMiniY(b.mapZ);
                  const isRec = b.id === recommendedBuilding;
                  return (
                    <g key={b.id}>
                      {isRec && (
                        <circle cx={cx} cy={cy} r="5.5" fill={b.accent} fillOpacity="0.28" />
                      )}
                      <circle cx={cx} cy={cy} r="3.4" fill={b.accent} />
                    </g>
                  );
                })}

                {/* Live Player Dot & Heading Pointer */}
                <g transform={`translate(${playerMiniX}, ${playerMiniY}) rotate(${playerDeg})`}>
                  <polygon points="0,6 -3,-2 3,-2" fill="#F5F2EC" fillOpacity="0.88" />
                  <circle cx="0" cy="0" r="2.8" fill="#28C295" stroke="#F5F2EC" strokeWidth="1.2" />
                </g>
              </svg>
            </div>
          )}

          {!activeInterior && inOpenWorld && (
            <button
              type="button"
              onClick={() => {
                playClick();
                setBusMapOpen(true);
              }}
              aria-label="Open 6-Town Kyoto Radar Map"
              className="fixed top-16 right-3 z-25 w-[72px] h-[72px] rounded-2xl bg-[#12141A]/86 hover:bg-[#1B1E27]/95 backdrop-blur-md border border-white/12 shadow-lg cursor-pointer no-print overflow-hidden transition"
            >
              <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
                {/* 6-Town Open-World District Blocks */}
                <rect x="29" y="4" width="14" height="9" rx="2" fill="#F0B44C" fillOpacity="0.32" stroke="#F0B44C" strokeWidth="0.9" />
                <rect x="6" y="16" width="19" height="22" rx="3" fill="#4FA8D8" fillOpacity={isPro ? '0.32' : '0.14'} stroke="#4FA8D8" strokeWidth="0.9" />
                <rect x="27" y="16" width="18" height="22" rx="3" fill="#28C295" fillOpacity="0.34" stroke="#28C295" strokeWidth="1.1" />
                <rect x="47" y="16" width="19" height="22" rx="3" fill="#FF7058" fillOpacity={isPro ? '0.32' : '0.14'} stroke="#FF7058" strokeWidth="0.9" />
                <rect x="27" y="41" width="18" height="23" rx="3" fill="#6C8CE8" fillOpacity={isPro ? '0.32' : '0.14'} stroke="#6C8CE8" strokeWidth="0.9" />
                <rect x="47" y="41" width="19" height="23" rx="3" fill="#E06060" fillOpacity={isPro ? '0.32' : '0.14'} stroke="#E06060" strokeWidth="0.9" />
                {/* Live Event Ping */}
                {liveEvent && (() => {
                  const ex = Math.max(6, Math.min(66, 36 + (liveEvent.event.rallyPos[0] / 176) * 30));
                  const ey = Math.max(6, Math.min(66, 12 + (liveEvent.event.rallyPos[2] / 258) * 52));
                  return <circle cx={ex} cy={ey} r="3.4" fill="#E5534B" stroke="#FFF8F7" strokeWidth="1" />;
                })()}
                {/* Live Player Dot across all 6 Towns */}
                {(() => {
                  const px = Math.max(6, Math.min(66, 36 + (playerSnap.x / 176) * 30));
                  const py = Math.max(6, Math.min(66, 12 + (playerSnap.z / 258) * 52));
                  return (
                    <g transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)})`}>
                      <circle cx="0" cy="0" r="3.2" fill="#28C295" stroke="#F5F2EC" strokeWidth="1.3" />
                    </g>
                  );
                })()}
              </svg>
            </button>
          )}

          {/* 3A. Doorway Entry Prompt Card (when standing near a building door and not in NPC dialogue) */}
          {nearbyMeta && !activeNpc && (
            <div className="fixed bottom-[98px] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[396px] no-print">
              <div className="rounded-[24px] bg-[#1B1E27]/95 backdrop-blur-md border border-white/10 p-4 shadow-2xl space-y-3">
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${nearbyMeta.accent}22`,
                      color: nearbyMeta.accent,
                    }}
                  >
                    <nearbyMeta.icon className="w-5 h-5" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-base font-bold text-[#F5F2EC] truncate ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? nearbyMeta.titleMy : nearbyMeta.titleEn}
                      </h3>
                      <span className="font-jp text-xs font-bold text-[#F0B44C] shrink-0">
                        {nearbyMeta.jp}
                      </span>
                    </div>
                    <p
                      className={`text-xs text-[#A1A6B4] mt-0.5 line-clamp-2 ${
                        isMy ? 'font-my-body' : ''
                      }`}
                    >
                      {isMy ? nearbyMeta.descMy : nearbyMeta.descEn}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleEnterBuilding(nearbyMeta.id)}
                  className="btn-tactile btn-jade w-full min-h-[48px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" strokeWidth={2.4} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'အထဲသို့ ဝင်မည်' : 'Enter Building'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 3B. Nearby NPC Talk Prompt Card (when near an NPC and not at a building door) */}
          {nearbyNpc && !nearbyMeta && !activeNpc && (
            <div className="fixed bottom-[98px] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[396px] no-print">
              <div className="rounded-[24px] bg-[#1B1E27]/95 backdrop-blur-md border border-white/10 p-4 shadow-2xl space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={nearbyNpc.portraitDataUrl}
                    alt={nearbyNpc.nameEn}
                    className="w-11 h-11 rounded-xl shrink-0 bg-[#0D0F14] object-cover border-2"
                    style={{ borderColor: nearbyNpc.accentHex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-base font-bold text-[#F5F2EC] truncate ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? nearbyNpc.nameMy : nearbyNpc.nameEn}
                      </h3>
                      <span className="font-jp text-xs font-bold text-[#F0B44C] shrink-0">
                        {nearbyNpc.nameJp}
                      </span>
                    </div>
                    <p className={`text-xs text-[#A1A6B4] truncate ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? nearbyNpc.roleMy : nearbyNpc.roleEn}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleTalkNpc(nearbyNpc)}
                  className="btn-tactile btn-gold w-full min-h-[48px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" strokeWidth={2.4} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'စကားပြောမည်' : 'Talk'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 3C. Maya-Style Illustrated NPC Dialogue Sheet */}
          {activeNpc && activeNpcLine && (
            <div className="fixed bottom-0 inset-x-0 z-40 px-3 pb-3 sm:pb-5 safe-bottom no-print">
              <div className="feedback-drawer-enter max-w-lg mx-auto rounded-[26px] bg-[#1B1E27]/96 backdrop-blur-md border border-white/10 p-4 sm:p-5 shadow-2xl space-y-3.5">
                {/* Portrait + Name + Progress Header */}
                <div className="flex items-start gap-3.5">
                  <img
                    src={activeNpc.portraitDataUrl}
                    alt={activeNpc.nameEn}
                    className="w-16 h-16 rounded-2xl shrink-0 bg-[#0D0F14] object-cover border-2 shadow-md"
                    style={{ borderColor: activeNpc.accentHex }}
                  />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h3
                            className={`text-base font-bold text-[#F5F2EC] truncate ${
                              isMy ? 'font-my-heading' : ''
                            }`}
                          >
                            {isMy ? activeNpc.nameMy : activeNpc.nameEn}
                          </h3>
                          <span className="font-jp text-xs font-bold text-[#F0B44C]">
                            {activeNpc.nameJp}
                          </span>
                        </div>
                        <p className={`text-xs text-[#A1A6B4] mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                          {isMy ? activeNpc.roleMy : activeNpc.roleEn}
                        </p>
                        {activeNpc.externalUrl && !isNpcLastLine && (
                          <a
                            href={activeNpc.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              stopVoice();
                              playClick();
                            }}
                            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#242836] hover:bg-[#2E3342] border border-[#F0B44C]/35 text-[11px] font-bold font-latin text-[#F0B44C] no-underline transition"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                            <span>{activeNpc.externalUrl.replace(/^https?:\/\/(www\.)?/, '')}</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-[#0D0F14] text-[11px] font-bold font-latin text-[#A1A6B4]">
                          {npcLineIdx + 1} / {activeNpc.lines.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            stopVoice();
                            playClick();
                            setActiveNpc(null);
                          }}
                          className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition"
                          aria-label="Close dialogue"
                        >
                          <X className="w-4 h-4" strokeWidth={2.2} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Japanese Audio + Furigana + Burmese Speech Body */}
                <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-jp text-[15px] sm:text-base font-bold text-[#F5F2EC] leading-relaxed">
                      {activeNpcLine.ja}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        unlockAudio();
                        const clip = NPC_VOICE_MAP[activeNpc.id];
                        if (npcLineIdx === 0 && clip) {
                          playVoice(clip);
                        } else {
                          stopVoice();
                          speakJapanese(activeNpcLine.ja, 0.92);
                        }
                      }}
                      aria-label="Play character voice"
                      className="w-9 h-9 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer transition"
                    >
                      <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                  {activeNpcLine.reading && (
                    <p className="font-jp text-xs text-[#F0B44C] leading-relaxed">
                      {activeNpcLine.reading}
                    </p>
                  )}
                  <p
                    className={`text-sm text-[#F5F2EC] pt-1 ${
                      isMy ? 'font-my-body' : 'leading-relaxed'
                    }`}
                  >
                    {isMy ? activeNpcLine.my : activeNpcLine.en}
                  </p>
                </div>

                {/* Subtle +XP Earned Chip on Final Line */}
                {isNpcLastLine && npcJustRewarded && activeNpc.tipXpReward > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132A23] text-xs font-extrabold font-latin text-[#28C295]">
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={2.2} />
                    <span>+{activeNpc.tipXpReward} XP</span>
                  </div>
                )}

                {/* Bottom Action Row */}
                {!isNpcLastLine ? (
                  <button
                    type="button"
                    onClick={() => {
                      stopVoice();
                      playClick();
                      const nextIdx = Math.min(activeNpc.lines.length - 1, npcLineIdx + 1);
                      setNpcLineIdx(nextIdx);
                      const nextLine = activeNpc.lines[nextIdx];
                      if (nextLine?.ja && !sfxMuted) {
                        window.setTimeout(() => speakJapanese(nextLine.ja, 0.92), 160);
                      }
                    }}
                    className="btn-tactile btn-jade w-full min-h-[50px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'ဆက်နားထောင်မည်' : 'Next'}
                    </span>
                    <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
                  </button>
                ) : (
                  <div
                    className={`flex gap-2.5 ${
                      activeNpc.externalUrl
                        ? 'flex-col sm:flex-row items-stretch sm:items-center'
                        : 'items-center'
                    }`}
                  >
                    {activeNpc.externalUrl && (
                      <a
                        href={activeNpc.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          stopVoice();
                          playClick();
                        }}
                        className="btn-tactile btn-jade ring-2 ring-[#F0B44C]/65 flex-1 min-h-[50px] px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer no-underline text-center"
                      >
                        <ExternalLink className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                        <span className={isMy ? 'font-my-heading' : ''}>
                          {isMy
                            ? activeNpc.externalLabelMy || 'ဟုတ်ကဲ့ — ဝက်ဘ်ဆိုက်သို့ သွားမယ်'
                            : activeNpc.externalLabelEn || 'Yes — Visit Website'}
                        </span>
                      </a>
                    )}
                    {activeNpc.suggestedBuilding && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = activeNpc.suggestedBuilding!;
                          setActiveNpc(null);
                          handleWalkToBuilding(target);
                        }}
                        className="btn-tactile btn-gold flex-1 min-h-[50px] px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Navigation className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                        <span className={`truncate ${isMy ? 'font-my-heading' : ''}`}>
                          {isMy
                            ? activeNpc.suggestedLabelMy ||
                              `${suggestedBuildingMeta?.titleMy || ''}သို့ သွားမည်`
                            : activeNpc.suggestedLabelEn ||
                              `Walk to ${suggestedBuildingMeta?.titleEn || 'Building'}`}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        stopVoice();
                        playClick();
                        setActiveNpc(null);
                      }}
                      className={`btn-tactile btn-neutral min-h-[50px] px-5 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer ${
                        activeNpc.externalUrl || activeNpc.suggestedBuilding ? 'shrink-0' : 'flex-1'
                      }`}
                    >
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {activeNpc.externalUrl
                          ? isMy
                            ? 'နောက်မှသွားမယ်'
                            : 'Not now'
                          : isMy
                            ? 'ပိတ်မည်'
                            : 'Close'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3D. First-Entry Welcome Sound Curtain (unlocks audio + plays Burmese greeting voice) */}
          {!hasJoinedTown && (
            <div className="fixed inset-x-0 bottom-5 z-40 px-4 safe-bottom no-print flex justify-center pointer-events-none">
              <div className="pointer-events-auto feedback-drawer-enter w-full max-w-[380px] rounded-[26px] bg-[#161922]/92 backdrop-blur-md border border-[#F0B44C]/30 p-5 shadow-2xl text-center space-y-3.5">
                <div className="flex items-center justify-center gap-3">
                  <img
                    src="./icons/icon-192.png"
                    alt="KaigoPass AI"
                    className="w-11 h-11 rounded-2xl shrink-0 shadow-md"
                  />
                  <div className="text-left min-w-0">
                    <h2
                      className={`text-base font-bold text-[#F5F2EC] leading-snug ${
                        isMy ? 'font-my-heading' : ''
                      }`}
                    >
                      {isMy
                        ? 'KaigoPass ဂျပန်မြို့လေးမှ ကြိုဆိုပါတယ်'
                        : 'Welcome to KaigoPass Town'}
                    </h2>
                    <p
                      className={`text-xs text-[#A1A6B4] mt-0.5 ${
                        isMy ? 'font-my-body' : ''
                      }`}
                    >
                      {isMy
                        ? 'အသံထွက်၊ NPC စကားပြောနှင့် တေးဂီတဖြင့် ဝင်ရောက်ပါ'
                        : 'Enter with Burmese & Japanese voices, SFX & Kyoto BGM'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleJoinTown(true)}
                  className="btn-tactile btn-jade w-full min-h-[50px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'အသံဖြင့် စတင်ဝင်ရောက်မည်' : 'Enter Town with Sound'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleJoinTown(false)}
                  className="text-xs text-[#A1A6B4] hover:text-[#F5F2EC] transition cursor-pointer py-0.5"
                >
                  <span className={isMy ? 'font-my-body' : ''}>
                    {isMy ? 'အသံပိတ်၍ ဝင်မည်' : 'Enter without sound'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 4. Bottom Town 0 Walk Dock (hidden in Open World, 3D Interiors, GTA mode, or when dialogs are open) */}
          {hasJoinedTown && !activeNpc && !inOpenWorld && !activeInterior && effectiveCamera === 'birdseye' && !busMapOpen && !activeBlockade && (
            <div className="fixed bottom-0 inset-x-0 z-30 safe-bottom pointer-events-none no-print px-2.5 pt-1">
              <div className="max-w-[540px] mx-auto space-y-2">
                {!hasMoved && !nearbyMeta && !nearbyNpc && (
                  <div className="flex justify-center">
                    <div className="px-4 py-1.5 rounded-full bg-[#12141A]/82 backdrop-blur-md border border-white/10 text-[11px] sm:text-xs text-[#F5F2EC] shadow-md text-center">
                      <span className={isMy ? 'font-my-body' : ''}>
                        {isMy
                          ? 'လက်ဖြင့်ဆွဲ၍ လမ်းလျှောက်ပါ — အဆောက်အဦ သို့မဟုတ် NPC ကို နှိပ်ပါ'
                          : 'Drag to walk around — tap any building or villager'}
                      </span>
                    </div>
                  </div>
                )}

                <nav className="pointer-events-auto rounded-[22px] bg-[#12141A]/90 backdrop-blur-md border border-white/10 p-1.5 grid grid-cols-5 gap-1 shadow-2xl">
                  {TOWN_BUILDINGS.map((b) => {
                    const Icon = b.icon;
                    const isNear = nearbyBuilding === b.id;
                    const isRec = recommendedBuilding === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleWalkToBuilding(b.id)}
                        className={`relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl transition cursor-pointer ${
                          isNear
                            ? 'bg-[#242836] text-[#F5F2EC]'
                            : 'text-[#A1A6B4] hover:bg-[#1B1E27] hover:text-[#F5F2EC]'
                        }`}
                      >
                        {isRec && !isNear && (
                          <span
                            className="w-1.5 h-1.5 rounded-full absolute top-1.5 right-2"
                            style={{ backgroundColor: b.accent }}
                          />
                        )}
                        <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2.2} />
                        <span
                          className={`text-[10px] sm:text-[11px] font-bold truncate max-w-full ${
                            b.id === 'resume'
                              ? 'font-jp'
                              : isMy
                                ? 'font-my-heading'
                                : 'font-latin'
                          }`}
                        >
                          {isMy ? b.dockMy : b.dockEn}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>
          )}

          {/* 5. Streamed 6-Town Open World HUD, Multi-Floor Switcher, Live Events, Situations & Pro Blockades */}
          {hasJoinedTown && !activeNpc && (
            <OpenWorldHud
              lang={lang}
              isPro={isPro}
              currentTown={currentTown}
              inOpenWorld={inOpenWorld}
              cameraMode={cameraMode}
              effectiveCamera={effectiveCamera}
              speedMode={speedMode}
              progress={owProgress}
              nearbyOpenDoor={nearbyOpenDoor}
              nearbyOpenNpc={nearbyOpenNpc}
              activeInterior={activeInterior}
              liveEvent={liveEvent}
              townArrivalBanner={townArrivalBanner}
              activeOpenNpc={activeOpenNpc}
              activeEventChallenge={activeEventChallenge}
              activeBlockade={activeBlockade}
              busMapOpen={busMapOpen}
              onCycleSpeedMode={handleCycleSpeedMode}
              onToggleCameraMode={handleToggleCameraMode}
              onEnterOpenDoor={(door) => sendOpenWorldCmd({ type: 'enter_door', door })}
              onExitInterior={() => sendOpenWorldCmd({ type: 'exit_interior' })}
              onSwitchInteriorFloor={(floor) => sendOpenWorldCmd({ type: 'switch_floor', floor })}
              onTalkOpenNpc={handleTalkOpenNpc}
              onCloseOpenNpc={() => setActiveOpenNpc(null)}
              onGuideToEvent={() => sendOpenWorldCmd({ type: 'guide_to_event' })}
              onOpenEventChallenge={() => {
                if (liveEvent) setActiveEventChallenge(liveEvent.event);
              }}
              onCloseEventChallenge={() => setActiveEventChallenge(null)}
              onCompleteSituationQuest={handleCompleteSituationQuest}
              onCompletePopupEvent={handleCompletePopupEvent}
              onCloseBlockade={() => setActiveBlockade(null)}
              onOpenProUpgrade={() => handleEnterBuilding('pro')}
              onToggleBusMap={setBusMapOpen}
              onFastTravelTown={(townId) => sendOpenWorldCmd({ type: 'fast_travel', townId })}
              onSelectLockedTown={(blk) => setActiveBlockade(blk)}
              onWalkSouthToOpenWorld={() => sendOpenWorldCmd({ type: 'walk_south_to_openworld' })}
            />
          )}
        </>
      )}

      {/* ===== FULL-SCREEN BUILDING INTERIOR (WHEN INSIDE A BUILDING) ===== */}
      {station !== 'home' && (
        <div className="fixed inset-0 z-40 bg-[#12141A] overflow-y-auto">
          {/* Clean 52px Interior Top Bar (hidden when ExamSimulator is in full-viewport quiz) */}
          {!examQuizActive && (
            <header className="sticky top-0 z-30 h-[52px] bg-[#12141A]/92 backdrop-blur-md border-b border-[#242836] px-3 sm:px-5 flex items-center justify-between gap-2 no-print">
              <button
                type="button"
                onClick={handleExitToTown}
                className="h-9 px-3 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-bold text-[#F5F2EC] flex items-center gap-1.5 cursor-pointer transition shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'မြို့ထဲသို့ ပြန်ထွက်မည်' : 'Exit to Town'}
                </span>
              </button>

              {activeBuildingMeta && (
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`text-xs sm:text-sm font-bold text-[#F5F2EC] truncate ${
                      isMy ? 'font-my-heading' : ''
                    }`}
                  >
                    {isMy ? activeBuildingMeta.titleMy : activeBuildingMeta.titleEn}
                  </span>
                  <span className="hidden sm:inline font-jp text-xs font-semibold text-[#F0B44C] shrink-0">
                    {activeBuildingMeta.jp}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setLang(lang === 'my' ? 'en' : 'my');
                }}
                className="h-9 px-3 rounded-xl bg-[#1B1E27] hover:bg-[#242836] text-xs font-bold text-[#F5F2EC] cursor-pointer transition shrink-0"
              >
                {lang === 'my' ? 'EN' : 'မြန်မာ'}
              </button>
            </header>
          )}

          {/* Clean Interior Study Canvas */}
          <main className="max-w-5xl mx-auto px-4 pt-5 pb-14 space-y-5">
            {/* Quiet Live Admin Announcement inside Exam Hall */}
            {station === 'exam' && !examQuizActive && (settings.announcement_my || settings.announcement_en) && (
              <div className="rounded-2xl bg-[#1B1E27] px-4 py-2.5 flex items-center justify-between gap-3 no-print">
                <p className={`text-xs text-[#A1A6B4] leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? settings.announcement_my : settings.announcement_en}
                </p>
              </div>
            )}

            {station === 'exam' && (
              <ExamSimulator
                questions={allQuestions}
                lang={lang}
                student={student}
                unitScores={unitScores}
                onSessionActiveChange={setExamQuizActive}
                onUnitCompleted={handleUnitCompleted}
                onRequireUpgrade={() => handleEnterBuilding('pro')}
                onAttemptSaved={() =>
                  student && studentToken && syncStudentProfile(student.phone, studentToken)
                }
                onGameEvent={handleGameEvent}
              />
            )}

            {station === 'keigo' && (
              <KeigoDojo
                scenarios={KEIGO_SCENARIOS}
                lang={lang}
                student={student}
                onRequireUpgrade={() => handleEnterBuilding('pro')}
                onGameEvent={handleGameEvent}
              />
            )}

            {(station === 'vocab' || station === 'resume') && (
              <VocabAndResume
                cards={VOCAB_DECK}
                lang={lang}
                student={student}
                initialSubTab={station === 'resume' ? 'resume' : 'vocab'}
                onSubTabChange={(sub) => setStation(sub)}
                onRequireUpgrade={() => handleEnterBuilding('pro')}
                onGameEvent={handleGameEvent}
              />
            )}

            {station === 'pro' && (
              <KpayUpgrade
                lang={lang}
                settings={settings}
                student={student}
                payments={payments}
                questionCount={totalQuestionDisplay}
                lessonCount={LESSON_MODULES.length}
                keigoCount={KEIGO_SCENARIOS.length}
                vocabCount={VOCAB_DECK.length}
                onRequireAuth={() => setAuthOpen(true)}
                onPaymentSubmitted={() =>
                  student && studentToken && syncStudentProfile(student.phone, studentToken)
                }
                onStudentUpdated={(s) => {
                  setStudent(s);
                  localStorage.setItem('kp_student', JSON.stringify(s));
                }}
              />
            )}
          </main>
        </div>
      )}

      {/* ===== STUDENT PROGRESS, DAILY QUESTS & ACCOUNT DRAWER ===== */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProfileOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#1B1E27] shadow-2xl max-h-[88vh] overflow-y-auto safe-bottom">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#242836] flex items-center justify-center shrink-0">
                  <Award
                    className={`w-5 h-5 ${student?.is_pro ? 'text-[#28C295]' : 'text-[#F0B44C]'}`}
                    strokeWidth={2.2}
                  />
                </div>
                <div className="min-w-0">
                  <h3
                    className={`text-base font-bold text-[#F5F2EC] truncate ${
                      isMy ? 'font-my-heading' : ''
                    }`}
                  >
                    {student ? student.name : isMy ? 'ကျောင်းသား မှတ်တမ်း' : 'Student Progress'}
                  </h3>
                  <p className="text-xs text-[#A1A6B4] font-latin truncate">
                    {student
                      ? `${student.phone} (${student.is_pro ? 'PRO' : 'FREE'})`
                      : `LV ${rankInfo.level} (${rankInfo.xp} XP)`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="w-9 h-9 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>

            <div className="px-6 pb-6 space-y-5">
              {/* Rank & Level Progress Card */}
              <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className={`font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                    <span className="font-jp text-[#F0B44C] mr-1.5">{rankInfo.titleJp}</span>
                    {isMy ? rankInfo.titleMy : rankInfo.titleEn}
                  </span>
                  <span className="font-latin font-bold text-[#28C295] shrink-0">
                    LV {rankInfo.level}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#1B1E27] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#28C295] transition-all duration-500"
                    style={{ width: `${Math.max(rankInfo.progressPercent, 6)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#A1A6B4] font-latin">
                  <span>{rankInfo.xp} XP</span>
                  <span>
                    {Math.max(1, gameState.streakDays)}{' '}
                    {isMy ? 'ရက်ဆက်တိုက်' : 'day streak'}
                  </span>
                </div>
              </div>

              {/* Today's Practice Goals */}
              <div className="space-y-2.5">
                <h4
                  className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}
                >
                  {isMy ? 'ယနေ့ လေ့ကျင့်ရေး ပန်းတိုင်များ' : 'Today’s Practice Goals'}
                </h4>
                <div className="space-y-2.5">
                  {gameState.dailyQuests.map((quest) => {
                    const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
                    const canClaim = !quest.claimed && quest.progress >= quest.target;
                    const targetBuilding: BuildingId =
                      quest.event === 'answer'
                        ? 'exam'
                        : quest.event === 'keigo'
                          ? 'keigo'
                          : 'vocab';
                    return (
                      <div key={quest.id} className="rounded-2xl bg-[#0D0F14] p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold text-[#F5F2EC] ${
                              isMy ? 'font-my-heading' : ''
                            }`}
                          >
                            {isMy ? quest.titleMy : quest.titleEn}
                          </span>
                          <span className="text-[11px] font-extrabold font-latin text-[#F0B44C] shrink-0">
                            +{quest.rewardXp} XP
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 space-y-1">
                            <div className="h-2 rounded-full bg-[#1B1E27] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor:
                                    quest.claimed || canClaim ? '#28C295' : '#F0B44C',
                                }}
                              />
                            </div>
                            <div className="text-[10px] font-latin text-[#A1A6B4]">
                              {quest.progress} / {quest.target}
                            </div>
                          </div>
                          {canClaim ? (
                            <button
                              type="button"
                              onClick={() => handleClaimQuest(quest.id)}
                              className="btn-tactile btn-gold px-3 min-h-[36px] rounded-xl text-xs font-bold cursor-pointer shrink-0"
                            >
                              {isMy ? 'XP ယူမည်' : 'Claim'}
                            </button>
                          ) : quest.claimed ? (
                            <span className="text-xs font-bold text-[#28C295] flex items-center gap-1 shrink-0">
                              <CheckCircle2 className="w-4 h-4" strokeWidth={2.2} />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setProfileOpen(false);
                                handleWalkToBuilding(targetBuilding);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#242836] text-xs font-bold text-[#F5F2EC] cursor-pointer shrink-0"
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

              {/* Recent Exam Attempts (when signed in) */}
              {student && attempts.length > 0 && (
                <div className="space-y-2">
                  <h4
                    className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}
                  >
                    {isMy ? 'နောက်ဆုံး စာမေးပွဲရလဒ်များ' : 'Recent Exam History'}
                  </h4>
                  <div className="space-y-1.5">
                    {attempts.slice(0, 3).map((att, idx) => (
                      <div
                        key={att.id || idx}
                        className="rounded-xl bg-[#0D0F14] px-3.5 py-2.5 flex items-center justify-between text-xs"
                      >
                        <span className="text-[#A1A6B4] font-latin">{att.sector}</span>
                        <span
                          className={`font-extrabold font-latin ${
                            att.score_pct >= 60 ? 'text-[#28C295]' : 'text-[#E5534B]'
                          }`}
                        >
                          {att.score_pct}% ({att.correct_count}/{att.total_count})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Account Actions */}
              {!student ? (
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setAuthOpen(true);
                  }}
                  className="btn-tactile btn-vermilion w-full min-h-[50px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4" strokeWidth={2.2} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'ကျောင်းသားအကောင့် ဝင်မည် / ဖွင့်မည်' : 'Sign In or Create Account'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-tactile btn-neutral w-full min-h-[48px] rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" strokeWidth={2.2} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'အကောင့်မှ ထွက်မည်' : 'Sign Out'}
                  </span>
                </button>
              )}

              {/* Quiet Utility Footer */}
              <div className="pt-2 border-t border-[#242836] flex items-center justify-between text-xs text-[#A1A6B4]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setInstallOpen(true);
                  }}
                  className="text-[#28C295] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span>{isMy ? 'Offline App ထည့်ရန်' : 'Install App'}</span>
                </button>
                <a
                  href="./admin.html"
                  className="text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center gap-1"
                >
                  <Settings className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span>Admin</span>
                </a>
              </div>
              <p className="text-[11px] text-[#6E6C67] font-my-body">
                {isMy
                  ? 'KaigoPass AI သည် ဂျပန် SSW စာမေးပွဲနှင့် ဘာသာစကား လေ့ကျင့်ရေးဆော့ဖ်ဝဲဖြစ်ပြီး အလုပ်အကိုင်ပွဲစားအေဂျင်စီ မဟုတ်ပါ။'
                  : 'KaigoPass AI is independent SSW exam-prep software (not a recruitment agency).'}
              </p>
            </div>
          </div>
        </div>
      )}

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
