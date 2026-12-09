import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bike,
  Bus,
  Camera,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  DoorOpen,
  Footprints,
  Layers,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Navigation,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  TOWN_MAP,
  type BuildingDoorDef,
  type PopupEventDef,
  type ProBlockadeDef,
  type SituationQuestDef,
  type TownId,
  type WorldNpcDef,
} from '../openworld/worldTypes';
import {
  SITUATION_QUESTS,
  getNpcById,
  getProBlockadeForTown,
  getQuestById,
  getQuestsForTown,
} from '../openworld/worldContent';
import { renderBlockyNpcPortrait } from '../openworld/worldMaterials';
import {
  playOpenWorldVoice,
  playOwCoinReward,
  playOwQuizResult,
  stopOpenWorldVoice,
} from '../openworld/openWorldAudio';
import { playClick, unlockAudio } from '../lib/gameAudio';
import {
  speakJapanese,
  startKeigoVoiceSession,
  supportsJapaneseRecognition,
  type KeigoVoiceSession,
} from '../lib/speech';

// ============================================================================
// Persistent Open-World RPG Progress Store (localStorage: kp_openworld_progress_v1)
// ============================================================================
export const OPENWORLD_PROGRESS_KEY = 'kp_openworld_progress_v1';

export interface OpenWorldProgress {
  completedQuests: Record<string, boolean>;
  completedEvents: Record<string, boolean>;
  collectedScrolls: Record<string, boolean>;
  discoveredTowns: Record<TownId, boolean>;
  yen: number;
}

export function createDefaultOpenWorldProgress(): OpenWorldProgress {
  return {
    completedQuests: {},
    completedEvents: {},
    collectedScrolls: {},
    discoveredTowns: {
      town0: true,
      town1: false,
      town2: false,
      town3: false,
      town4: false,
      town5: false,
    },
    yen: 500,
  };
}

export function loadOpenWorldProgress(): OpenWorldProgress {
  const def = createDefaultOpenWorldProgress();
  try {
    const raw = localStorage.getItem(OPENWORLD_PROGRESS_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<OpenWorldProgress>;
    return {
      completedQuests: parsed.completedQuests && typeof parsed.completedQuests === 'object' ? parsed.completedQuests : {},
      completedEvents: parsed.completedEvents && typeof parsed.completedEvents === 'object' ? parsed.completedEvents : {},
      collectedScrolls: parsed.collectedScrolls && typeof parsed.collectedScrolls === 'object' ? parsed.collectedScrolls : {},
      discoveredTowns: {
        ...def.discoveredTowns,
        ...(parsed.discoveredTowns && typeof parsed.discoveredTowns === 'object' ? parsed.discoveredTowns : {}),
      },
      yen: typeof parsed.yen === 'number' && Number.isFinite(parsed.yen) ? parsed.yen : def.yen,
    };
  } catch {
    return def;
  }
}

export function saveOpenWorldProgress(progress: OpenWorldProgress): void {
  try {
    localStorage.setItem(OPENWORLD_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

// ============================================================================
// HUD Interfaces
// ============================================================================
export type TravelSpeedMode = 'walk' | 'sprint' | 'bike';
export type CameraViewMode = 'auto' | 'birdseye' | 'gta';

export interface ActiveInteriorState {
  building: BuildingDoorDef;
  floor: number;
  totalFloors: number;
  hasScrollUncollected: boolean;
  nearbyStair: 'up' | 'down' | null;
  nearExitDoor: boolean;
}

export interface LivePopupEventState {
  event: PopupEventDef;
  remainingSec: number;
  distanceMeters: number;
  bearingRad: number; // angle relative to current camera forward
  inRallyZone: boolean;
}

export interface OpenWorldHudProps {
  lang: 'my' | 'en';
  isPro: boolean;
  currentTown: TownId;
  inOpenWorld: boolean;
  cameraMode: CameraViewMode;
  effectiveCamera: 'birdseye' | 'gta';
  speedMode: TravelSpeedMode;
  progress: OpenWorldProgress;
  // Contextual world detections
  nearbyOpenDoor: BuildingDoorDef | null;
  nearbyOpenNpc: WorldNpcDef | null;
  activeInterior: ActiveInteriorState | null;
  liveEvent: LivePopupEventState | null;
  townArrivalBanner: TownId | null;
  // Active interactive sheets
  activeOpenNpc: WorldNpcDef | null;
  activeEventChallenge: PopupEventDef | null;
  activeBlockade: ProBlockadeDef | null;
  busMapOpen: boolean;
  // Actions
  onCycleSpeedMode: () => void;
  onToggleCameraMode: () => void;
  onEnterOpenDoor: (door: BuildingDoorDef) => void;
  onExitInterior: () => void;
  onSwitchInteriorFloor: (nextFloor: number) => void;
  onTalkOpenNpc: (npc: WorldNpcDef) => void;
  onCloseOpenNpc: () => void;
  onGuideToEvent: () => void;
  onOpenEventChallenge: () => void;
  onCloseEventChallenge: () => void;
  onCompleteSituationQuest: (quest: SituationQuestDef) => void;
  onCompletePopupEvent: (event: PopupEventDef) => void;
  onCloseBlockade: () => void;
  onOpenProUpgrade: () => void;
  onToggleBusMap: (open: boolean) => void;
  onFastTravelTown: (townId: TownId) => void;
  onSelectLockedTown: (blockade: ProBlockadeDef) => void;
  onWalkSouthToOpenWorld?: () => void;
}

const PORTRAIT_CACHE = new Map<string, string>();
function getCachedNpcPortrait(npc: WorldNpcDef): string {
  const existing = PORTRAIT_CACHE.get(npc.id);
  if (existing) return existing;
  try {
    const url = renderBlockyNpcPortrait(npc.appearance, npc.accentHex);
    PORTRAIT_CACHE.set(npc.id, url);
    return url;
  } catch {
    return '';
  }
}

const DIFFICULTY_META: Record<
  SituationQuestDef['difficulty'],
  { my: string; en: string; color: string }
> = {
  free_starter: { my: 'အခြေခံ', en: 'Starter', color: '#28C295' },
  intermediate: { my: 'အလယ်အလတ်', en: 'Mid', color: '#4FA8D8' },
  pro_exam: { my: 'Pro စာမေးပွဲ', en: 'Pro Exam', color: '#F0B44C' },
  boss: { my: 'ဘော့စ်စိန်ခေါ်မှု', en: 'Boss', color: '#E5534B' },
};

const BUS_MAP_LAYOUT: ReadonlyArray<{
  townId: TownId;
  gridCol: number;
  gridRow: number;
}> = [
  { townId: 'town0', gridCol: 2, gridRow: 1 },
  { townId: 'town3', gridCol: 1, gridRow: 2 },
  { townId: 'town1', gridCol: 2, gridRow: 2 },
  { townId: 'town2', gridCol: 3, gridRow: 2 },
  { townId: 'town4', gridCol: 2, gridRow: 3 },
  { townId: 'town5', gridCol: 3, gridRow: 3 },
];

export const OpenWorldHud: React.FC<OpenWorldHudProps> = ({
  lang,
  isPro,
  currentTown,
  inOpenWorld,
  effectiveCamera,
  speedMode,
  progress,
  nearbyOpenDoor,
  nearbyOpenNpc,
  activeInterior,
  liveEvent,
  townArrivalBanner,
  activeOpenNpc,
  activeEventChallenge,
  activeBlockade,
  busMapOpen,
  onCycleSpeedMode,
  onToggleCameraMode,
  onEnterOpenDoor,
  onExitInterior,
  onSwitchInteriorFloor,
  onTalkOpenNpc,
  onCloseOpenNpc,
  onGuideToEvent,
  onOpenEventChallenge,
  onCloseEventChallenge,
  onCompleteSituationQuest,
  onCompletePopupEvent,
  onCloseBlockade,
  onOpenProUpgrade,
  onToggleBusMap,
  onFastTravelTown,
  onSelectLockedTown,
  onWalkSouthToOpenWorld,
}) => {
  const isMy = lang === 'my';
  const townMeta = TOWN_MAP[currentTown];

  // NPC & Situation Quest internal interactive state
  const [npcMode, setNpcMode] = useState<'dialogue' | 'situation'>('dialogue');
  const [npcShowTip, setNpcShowTip] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [questJustCleared, setQuestJustCleared] = useState(false);

  // Optional Keigo speaking practice inside Situation Quest
  const [speechActive, setSpeechActive] = useState(false);
  const [speechText, setSpeechText] = useState('');
  const [speechFeedback, setSpeechFeedback] = useState<string | null>(null);
  const voiceSessionRef = useRef<KeigoVoiceSession | null>(null);

  // Live Pop-Up Event Challenge modal state
  const [evtQIdx, setEvtQIdx] = useState(0);
  const [evtSelected, setEvtSelected] = useState<number | null>(null);
  const [evtCorrectCount, setEvtCorrectCount] = useState(0);
  const [evtFinished, setEvtFinished] = useState(false);

  const activeQuest = useMemo<SituationQuestDef | null>(() => {
    if (!activeOpenNpc?.questId) return null;
    return getQuestById(activeOpenNpc.questId) ?? null;
  }, [activeOpenNpc]);

  const completedQuestCount = useMemo(
    () => Object.values(progress.completedQuests).filter(Boolean).length,
    [progress.completedQuests],
  );
  const collectedScrollCount = useMemo(
    () => Object.values(progress.collectedScrolls).filter(Boolean).length,
    [progress.collectedScrolls],
  );

  // Reset NPC encounter state when NPC changes
  useEffect(() => {
    setNpcMode('dialogue');
    setNpcShowTip(false);
    setSelectedChoice(null);
    setQuestJustCleared(false);
    setSpeechText('');
    setSpeechFeedback(null);
    if (voiceSessionRef.current) {
      voiceSessionRef.current.abort();
      voiceSessionRef.current = null;
      setSpeechActive(false);
    }
    if (activeOpenNpc) {
      playOpenWorldVoice(activeOpenNpc.voiceClipGreeting, {
        townId: activeOpenNpc.townId,
        fallbackJa: activeOpenNpc.greetingJa,
      });
    }
    return () => {
      if (voiceSessionRef.current) {
        voiceSessionRef.current.abort();
        voiceSessionRef.current = null;
      }
    };
  }, [activeOpenNpc]);

  // Reset Event Challenge state when activeEventChallenge opens
  useEffect(() => {
    setEvtQIdx(0);
    setEvtSelected(null);
    setEvtCorrectCount(0);
    setEvtFinished(false);
    if (activeEventChallenge) {
      playOpenWorldVoice(activeEventChallenge.voiceClipIntro, {
        townId: activeEventChallenge.townId,
        fallbackJa: activeEventChallenge.introJa,
      });
    }
  }, [activeEventChallenge]);

  // Escape key closes open-world modals cleanly
  useEffect(() => {
    if (!activeOpenNpc && !activeEventChallenge && !activeBlockade && !busMapOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      stopOpenWorldVoice();
      if (activeOpenNpc) onCloseOpenNpc();
      else if (activeEventChallenge) onCloseEventChallenge();
      else if (activeBlockade) onCloseBlockade();
      else if (busMapOpen) onToggleBusMap(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeOpenNpc,
    activeEventChallenge,
    activeBlockade,
    busMapOpen,
    onCloseOpenNpc,
    onCloseEventChallenge,
    onCloseBlockade,
    onToggleBusMap,
  ]);

  const anyModalOpen = Boolean(
    activeOpenNpc || activeEventChallenge || activeBlockade || busMapOpen,
  );

  const handleStartSituation = () => {
    if (!activeQuest) return;
    playClick();
    setNpcMode('situation');
    setSelectedChoice(null);
    setQuestJustCleared(false);
    playOpenWorldVoice(activeQuest.voiceClipPrompt, {
      townId: activeQuest.townId,
      fallbackJa: activeQuest.situationPromptJa,
    });
  };

  const handleSelectSituationChoice = (idx: number) => {
    if (!activeQuest || selectedChoice !== null) return;
    setSelectedChoice(idx);
    const isCorrect = idx === activeQuest.correctIndex;
    playOwQuizResult(isCorrect, 2);
    if (isCorrect) {
      const firstTime = !progress.completedQuests[activeQuest.id];
      setQuestJustCleared(firstTime);
      playOpenWorldVoice(activeQuest.voiceClipPraise, {
        townId: activeQuest.townId,
        fallbackJa: activeQuest.options[activeQuest.correctIndex].ja,
      });
      if (firstTime) {
        playOwCoinReward();
      }
      onCompleteSituationQuest(activeQuest);
    }
  };

  const handleToggleSpeechPractice = () => {
    if (!activeQuest?.speechPracticeJa) return;
    unlockAudio();
    if (speechActive && voiceSessionRef.current) {
      voiceSessionRef.current.stop();
      voiceSessionRef.current = null;
      setSpeechActive(false);
      return;
    }
    stopOpenWorldVoice();
    setSpeechText('');
    setSpeechFeedback(null);
    setSpeechActive(true);
    voiceSessionRef.current = startKeigoVoiceSession({
      onStateChange: (st) => {
        if (st === 'idle') {
          setSpeechActive(false);
          voiceSessionRef.current = null;
        }
      },
      onTranscript: ({ finalText, interimText }) => {
        const spoken = (finalText || interimText || '').trim();
        setSpeechText(spoken);
        if (finalText) {
          setSpeechFeedback(
            isMy
              ? 'အသံထွက်ကောင်းမွန်ပါတယ်! ဆက်လက်လေ့ကျင့်ပါ။'
              : 'Great Japanese pronunciation practice!',
          );
          playOwQuizResult(true, 1);
        }
      },
      onLevels: () => {},
      onError: (err) => {
        setSpeechActive(false);
        voiceSessionRef.current = null;
        setSpeechFeedback(isMy ? err.my : err.en);
      },
    });
  };

  const handleSelectEventOption = (idx: number) => {
    if (!activeEventChallenge || evtSelected !== null) return;
    const q = activeEventChallenge.questions[evtQIdx];
    if (!q) return;
    setEvtSelected(idx);
    const isCorrect = idx === q.correctIndex;
    playOwQuizResult(isCorrect, evtCorrectCount + 1);
    if (isCorrect) {
      setEvtCorrectCount((c) => c + 1);
    }
  };

  const handleNextEventStep = () => {
    if (!activeEventChallenge) return;
    playClick();
    const isLast = evtQIdx >= activeEventChallenge.questions.length - 1;
    if (!isLast) {
      setEvtQIdx((i) => i + 1);
      setEvtSelected(null);
      return;
    }
    setEvtFinished(true);
    playOwCoinReward();
    onCompletePopupEvent(activeEventChallenge);
  };

  // Determine the single contextual action button for the bottom-right GTA cluster
  const contextualAction = useMemo<{
    kind: 'door' | 'npc' | 'stair_up' | 'stair_down' | 'exit' | 'event';
    label: string;
    sublabel: string;
    accent: string;
    onClick: () => void;
  } | null>(() => {
    if (anyModalOpen) return null;

    if (activeInterior) {
      if (nearbyOpenNpc) {
        return {
          kind: 'npc',
          label: isMy ? 'စကားပြောမည်' : 'Talk',
          sublabel: isMy ? nearbyOpenNpc.nameMy : nearbyOpenNpc.nameEn,
          accent: nearbyOpenNpc.accentHex,
          onClick: () => onTalkOpenNpc(nearbyOpenNpc),
        };
      }
      if (activeInterior.nearbyStair === 'up' && activeInterior.floor < activeInterior.totalFloors) {
        return {
          kind: 'stair_up',
          label: isMy ? 'အပေါ်ထပ်တက်မည်' : 'Go Upstairs',
          sublabel: `${activeInterior.floor + 1}F`,
          accent: '#F0B44C',
          onClick: () => onSwitchInteriorFloor(activeInterior.floor + 1),
        };
      }
      if (activeInterior.nearbyStair === 'down' && activeInterior.floor > 1) {
        return {
          kind: 'stair_down',
          label: isMy ? 'အောက်ထပ်ဆင်းမည်' : 'Go Downstairs',
          sublabel: `${activeInterior.floor - 1}F`,
          accent: '#38BDF8',
          onClick: () => onSwitchInteriorFloor(activeInterior.floor - 1),
        };
      }
      if (activeInterior.nearExitDoor) {
        return {
          kind: 'exit',
          label: isMy ? 'အပြင်ထွက်မည်' : 'Exit Outside',
          sublabel: isMy ? activeInterior.building.nameMy : activeInterior.building.nameEn,
          accent: '#28C295',
          onClick: onExitInterior,
        };
      }
      return null;
    }

    if (liveEvent?.inRallyZone) {
      return {
        kind: 'event',
        label: isMy ? 'ပွဲထဲပါဝင်မည်' : 'Join Event',
        sublabel: isMy ? liveEvent.event.titleMy : liveEvent.event.titleEn,
        accent: '#E5534B',
        onClick: onOpenEventChallenge,
      };
    }

    if (nearbyOpenDoor) {
      const floorText = isMy
        ? `${nearbyOpenDoor.floors} ထပ်`
        : `${nearbyOpenDoor.floors}F`;
      return {
        kind: 'door',
        label: isMy ? 'အထဲသို့ ဝင်မည်' : 'Enter',
        sublabel: `${isMy ? nearbyOpenDoor.nameMy : nearbyOpenDoor.nameEn} (${floorText})`,
        accent: nearbyOpenDoor.accentHex,
        onClick: () => onEnterOpenDoor(nearbyOpenDoor),
      };
    }

    if (nearbyOpenNpc) {
      return {
        kind: 'npc',
        label: isMy ? 'စကားပြောမည်' : 'Talk',
        sublabel: isMy ? nearbyOpenNpc.nameMy : nearbyOpenNpc.nameEn,
        accent: nearbyOpenNpc.accentHex,
        onClick: () => onTalkOpenNpc(nearbyOpenNpc),
      };
    }

    return null;
  }, [
    anyModalOpen,
    activeInterior,
    nearbyOpenNpc,
    nearbyOpenDoor,
    liveEvent,
    isMy,
    onTalkOpenNpc,
    onSwitchInteriorFloor,
    onExitInterior,
    onOpenEventChallenge,
    onEnterOpenDoor,
  ]);

  const showOpenWorldControls = inOpenWorld || Boolean(activeInterior) || effectiveCamera === 'gta';
  const showSouthInvitePill = !inOpenWorld && !activeInterior && !anyModalOpen && Boolean(onWalkSouthToOpenWorld);

  const SpeedIcon = speedMode === 'bike' ? Bike : speedMode === 'sprint' ? Zap : Footprints;
  const speedLabel =
    speedMode === 'bike'
      ? isMy
        ? 'စက်ဘီး'
        : 'Bike'
      : speedMode === 'sprint'
        ? isMy
          ? 'အမြန်'
          : 'Sprint'
        : isMy
          ? 'လမ်းလျှောက်'
          : 'Walk';

  const blockadeGuardNpc = activeBlockade ? getNpcById(activeBlockade.guardNpcId) : undefined;

  return (
    <>
      {/* ====================================================================
          1. TOP-LEFT OPEN-WORLD TOWN BADGE OR MULTI-FLOOR INTERIOR SWITCHER
         ==================================================================== */}
      {activeInterior && !anyModalOpen && (
        <div
          data-testid="interior-floor-hud"
          className="fixed top-[60px] left-2.5 z-30 max-w-[calc(100vw-20px)] sm:max-w-[360px] space-y-1.5 pointer-events-auto no-print"
        >
          <div className="rounded-2xl bg-[#12141A]/92 backdrop-blur-md border border-white/12 px-3 py-2 shadow-xl space-y-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: `${activeInterior.building.accentHex}26`,
                  color: activeInterior.building.accentHex,
                }}
              >
                <Layers className="w-4 h-4" strokeWidth={2.3} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-xs font-bold text-[#F5F2EC] truncate ${
                      isMy ? 'font-my-heading' : ''
                    }`}
                  >
                    {isMy ? activeInterior.building.nameMy : activeInterior.building.nameEn}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#F0B44C]/20 text-[#F0B44C] text-[10px] font-extrabold font-latin shrink-0">
                    {activeInterior.floor}F / {activeInterior.totalFloors}F
                  </span>
                </div>
                <p className={`text-[10px] text-[#A1A6B4] truncate ${isMy ? 'font-my-body' : ''}`}>
                  {isMy
                    ? activeInterior.building.floorLabelsMy[activeInterior.floor - 1] || `${activeInterior.floor} ထပ်`
                    : activeInterior.building.floorLabelsEn[activeInterior.floor - 1] || `Floor ${activeInterior.floor}`}
                </p>
              </div>
            </div>

            {/* Quick Multi-Floor Stair Switcher + Exit Pill */}
            <div className="flex flex-wrap items-center gap-1">
              {activeInterior.totalFloors > 1 &&
                Array.from({ length: activeInterior.totalFloors }, (_, i) => {
                  const fl = i + 1;
                  const active = fl === activeInterior.floor;
                  return (
                    <button
                      key={fl}
                      type="button"
                      data-testid={`floor-btn-${fl}`}
                      onClick={() => onSwitchInteriorFloor(fl)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-extrabold font-latin transition cursor-pointer ${
                        active
                          ? 'bg-[#F0B44C] text-[#1A1305] shadow-sm'
                          : 'bg-[#242836] text-[#F5F2EC] hover:bg-[#2E3342]'
                      }`}
                    >
                      {fl}F
                    </button>
                  );
                })}
              <button
                type="button"
                data-testid="interior-exit-btn"
                onClick={onExitInterior}
                className="h-7 px-2.5 rounded-lg bg-[#E5534B]/90 hover:bg-[#E5534B] text-[#FFF8F7] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ml-auto"
              >
                <DoorOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'အပြင်ထွက်မည်' : 'Exit'}
                </span>
              </button>
            </div>
          </div>

          {activeInterior.hasScrollUncollected && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1E27]/90 border border-[#F0B44C]/35 text-[10px] font-bold text-[#F0B44C] shadow-md">
              <ScrollText className="w-3 h-3 shrink-0" strokeWidth={2.3} />
              <span className={isMy ? 'font-my-body' : ''}>
                {isMy ? 'ဤအထပ်တွင် ရွှေကန်ဂျီလိပ် (+25 XP) ရှိသည်' : 'Golden Kanji Scroll (+25 XP) on this floor'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Outdoor Open-World Town Badge + Yen & Quest Counter */}
      {inOpenWorld && !activeInterior && !anyModalOpen && (
        <div
          data-testid="openworld-town-badge"
          className="fixed top-[60px] left-2.5 z-30 max-w-[calc(100vw-96px)] pointer-events-auto no-print"
        >
          <button
            type="button"
            onClick={() => {
              playClick();
              onToggleBusMap(true);
            }}
            className="rounded-2xl bg-[#12141A]/88 hover:bg-[#1B1E27]/95 backdrop-blur-md border border-white/10 px-3 py-1.5 shadow-lg flex items-center gap-2 text-left cursor-pointer transition max-w-full"
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: townMeta.accentHex }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[11px] sm:text-xs font-bold text-[#F5F2EC] truncate ${
                    isMy ? 'font-my-heading' : ''
                  }`}
                >
                  {isMy ? townMeta.nameMy : townMeta.nameEn}
                </span>
                <span className="hidden sm:inline font-jp text-[10px] font-semibold text-[#F0B44C] shrink-0">
                  {townMeta.nameJp}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold font-latin text-[#A1A6B4]">
                <span className="inline-flex items-center gap-0.5 text-[#F0B44C]">
                  <Coins className="w-3 h-3" strokeWidth={2.2} />
                  ¥{progress.yen.toLocaleString()}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[#28C295]">
                  <CheckCircle2 className="w-3 h-3" strokeWidth={2.2} />
                  {completedQuestCount}/{SITUATION_QUESTS.length}
                </span>
                {collectedScrollCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#38BDF8]">
                    <ScrollText className="w-3 h-3" strokeWidth={2.2} />
                    {collectedScrollCount}
                  </span>
                )}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Town 0 South Road Open-World Invitation Pill (compact, non-blocking) */}
      {showSouthInvitePill && (
        <div className="fixed top-[60px] left-2.5 z-25 pointer-events-auto no-print">
          <button
            type="button"
            data-testid="explore-openworld-btn"
            onClick={() => {
              playClick();
              onWalkSouthToOpenWorld?.();
            }}
            className="h-9 px-3 rounded-2xl bg-[#132A23]/92 hover:bg-[#193A30] backdrop-blur-md border border-[#28C295]/50 shadow-lg flex items-center gap-1.5 cursor-pointer transition"
          >
            <Compass className="w-4 h-4 text-[#28C295] shrink-0" strokeWidth={2.3} />
            <span className={`text-[11px] font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
              {isMy ? 'တောင်ဘက် မြို့ကြီး (FREE)' : 'Open World South'}
            </span>
            <ArrowDown className="w-3.5 h-3.5 text-[#F0B44C] shrink-0" strokeWidth={2.5} />
          </button>
        </div>
      )}

      {/* ====================================================================
          2. TOWN ARRIVAL CINEMATIC BANNER (3.2s transient)
         ==================================================================== */}
      {townArrivalBanner && !activeInterior && !anyModalOpen && (
        <div className="fixed top-[142px] left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[90vw] no-print">
          <div className="kp-toast-in px-4 py-2 rounded-2xl bg-[#12141A]/92 border border-[#F0B44C]/45 shadow-2xl backdrop-blur-md text-center">
            <div className="font-jp text-[11px] font-bold text-[#F0B44C]">
              {TOWN_MAP[townArrivalBanner].nameJp}
            </div>
            <div className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
              {isMy ? TOWN_MAP[townArrivalBanner].nameMy : TOWN_MAP[townArrivalBanner].nameEn}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          3. SUDDEN POP-UP WORLD EVENT LIVE ALERT BANNER & COMPASS
         ==================================================================== */}
      {liveEvent && !activeInterior && !anyModalOpen && (
        <div
          data-testid="popup-event-banner"
          className="fixed top-[142px] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[360px] pointer-events-auto no-print"
        >
          <div className="rounded-2xl bg-[#1B1E27]/95 backdrop-blur-md border border-[#E5534B]/70 shadow-2xl px-3 py-2.5 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E5534B]/20 text-[#E5534B] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" strokeWidth={2.3} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-[#E5534B] text-[#FFF8F7] text-[9px] font-extrabold font-latin uppercase shrink-0">
                  LIVE
                </span>
                <span className="text-[11px] font-bold font-latin text-[#F0B44C] shrink-0">
                  {Math.max(0, Math.round(liveEvent.distanceMeters))}m
                </span>
                <span className="text-[10px] font-latin text-[#A1A6B4] shrink-0">
                  {Math.max(1, Math.ceil(liveEvent.remainingSec))}s
                </span>
              </div>
              <p
                className={`text-xs font-bold text-[#F5F2EC] truncate mt-0.5 ${
                  isMy ? 'font-my-heading' : ''
                }`}
              >
                {isMy ? liveEvent.event.titleMy : liveEvent.event.titleEn}
              </p>
            </div>
            <button
              type="button"
              data-testid="popup-event-go-btn"
              onClick={() => {
                playClick();
                if (liveEvent.inRallyZone) {
                  onOpenEventChallenge();
                } else {
                  onGuideToEvent();
                }
              }}
              className="h-9 px-2.5 rounded-xl bg-[#F0B44C] hover:bg-[#f6c366] text-[#1F1504] text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer transition"
            >
              <Navigation
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={2.5}
                style={{
                  transform: `rotate(${Math.round((liveEvent.bearingRad * 180) / Math.PI)}deg)`,
                }}
              />
              <span className={isMy ? 'font-my-heading' : ''}>
                {liveEvent.inRallyZone
                  ? isMy
                    ? 'ပါဝင်မည်'
                    : 'Join'
                  : isMy
                    ? 'သွားမည်'
                    : 'Go'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          4. COMPACT RIGHT-SIDE GTA ACTION CLUSTER (NEVER OVERLAPS LEFT JOYSTICK)
         ==================================================================== */}
      {showOpenWorldControls && !anyModalOpen && contextualAction && (
        <button
          type="button"
          data-testid={`ctx-action-${contextualAction.kind}`}
          onClick={() => {
            playClick();
            contextualAction.onClick();
          }}
          className="fixed right-3 bottom-[164px] z-30 max-w-[196px] sm:max-w-[260px] rounded-2xl bg-[#1B1E27]/95 hover:bg-[#242836] backdrop-blur-md border-2 px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95 no-print"
          style={{ borderColor: contextualAction.accent }}
        >
          <div
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${contextualAction.accent}24`,
              color: contextualAction.accent,
            }}
          >
            {contextualAction.kind === 'door' || contextualAction.kind === 'exit' ? (
              <DoorOpen className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.3} />
            ) : contextualAction.kind === 'npc' ? (
              <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.3} />
            ) : contextualAction.kind === 'stair_up' ? (
              <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
            ) : contextualAction.kind === 'stair_down' ? (
              <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
            ) : (
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.3} />
            )}
          </div>
          <div className="min-w-0">
            <div
              className={`text-xs font-extrabold text-[#F5F2EC] leading-tight truncate ${
                isMy ? 'font-my-heading' : ''
              }`}
            >
              {contextualAction.label}
            </div>
            <div
              className={`text-[10px] text-[#A1A6B4] truncate mt-0.5 ${
                isMy ? 'font-my-body' : ''
              }`}
            >
              {contextualAction.sublabel}
            </div>
          </div>
        </button>
      )}

      {showOpenWorldControls && !anyModalOpen && (
        <div
          data-testid="gta-action-controls"
          className="fixed right-3 bottom-[96px] z-30 flex flex-col items-end gap-2 pointer-events-none no-print"
        >
          {/* Compact Utility Pill Row: Sprint/Bike, Camera Angle, Bus Fast-Travel Map */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {!activeInterior && (
              <button
                type="button"
                data-testid="speed-toggle-btn"
                onClick={() => {
                  playClick();
                  onCycleSpeedMode();
                }}
                className={`h-10 px-2.5 sm:h-11 sm:px-3 rounded-2xl backdrop-blur-md border shadow-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer transition active:scale-95 ${
                  speedMode === 'bike'
                    ? 'bg-[#28C295]/92 text-[#081C15] border-[#6EE7C8]/60'
                    : speedMode === 'sprint'
                      ? 'bg-[#F0B44C]/92 text-[#1F1504] border-[#FFE09E]/60'
                      : 'bg-[#12141A]/88 text-[#F5F2EC] border-white/12 hover:bg-[#1B1E27]'
                }`}
                title={isMy ? 'လမ်းလျှောက် / ပြေး / စက်ဘီး ပြောင်းမည်' : 'Switch Walk / Sprint / Bike'}
              >
                <SpeedIcon className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : ''}>{speedLabel}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="camera-toggle-btn"
              onClick={() => {
                playClick();
                onToggleCameraMode();
              }}
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-[#12141A]/88 hover:bg-[#1B1E27] backdrop-blur-md border border-white/12 text-[#F5F2EC] shadow-xl flex items-center justify-center cursor-pointer transition active:scale-95"
              title={
                effectiveCamera === 'gta'
                  ? isMy
                    ? 'အပေါ်စီးမြင်ကွင်း ပြောင်းမည်'
                    : 'Switch to Bird-Eye View'
                  : isMy
                    ? 'GTA 3D မြင်ကွင်း ပြောင်းမည်'
                    : 'Switch to GTA Over-the-Shoulder View'
              }
              aria-label="Toggle camera mode"
            >
              <Camera
                className={`w-4 h-4 ${effectiveCamera === 'gta' ? 'text-[#F0B44C]' : 'text-[#38BDF8]'}`}
                strokeWidth={2.3}
              />
            </button>

            <button
              type="button"
              data-testid="bus-map-btn"
              onClick={() => {
                playClick();
                onToggleBusMap(true);
              }}
              className="h-10 px-2.5 sm:h-11 sm:px-3 rounded-2xl bg-[#12141A]/88 hover:bg-[#1B1E27] backdrop-blur-md border border-[#38BDF8]/40 text-[#F5F2EC] shadow-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer transition active:scale-95"
              title={isMy ? 'ဘတ်စ်ကားမြေပုံ (မြို့ ၆ မြို့)' : 'Kyoto 6-Town Bus Map'}
            >
              <Bus className="w-4 h-4 text-[#38BDF8] shrink-0" strokeWidth={2.3} />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'မြေပုံ' : 'Bus'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Subtle Bottom Swipe-Orbit Helper Strip in Open World / Interior */}
      {showOpenWorldControls && !anyModalOpen && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none no-print max-w-[92vw]">
          <div className="px-3.5 py-1.5 rounded-full bg-[#12141A]/78 backdrop-blur-md border border-white/10 text-[10px] sm:text-[11px] text-[#D8DCE6] whitespace-nowrap shadow-md">
            <span className={isMy ? 'font-my-body' : ''}>
              {isMy
                ? 'ဘယ်ဘက်ခလုတ် = လမ်းလျှောက်  |  ကျန်နေရာဆွဲ = ကင်မရာလှည့်'
                : 'Left Stick = Walk  |  Swipe Anywhere = Rotate Camera'}
            </span>
          </div>
        </div>
      )}

      {/* ====================================================================
          5. OPEN-WORLD NPC DIALOGUE & PLAYABLE SITUATION QUEST ENCOUNTER MODAL
         ==================================================================== */}
      {activeOpenNpc && (
        <div
          data-testid="openworld-npc-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/68 backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              stopOpenWorldVoice();
              onCloseOpenNpc();
            }
          }}
        >
          <div className="feedback-drawer-enter w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-[26px] bg-[#1B1E27]/98 border border-white/12 p-4 sm:p-5 shadow-2xl space-y-3.5">
            {/* NPC Header */}
            <div className="flex items-start gap-3">
              <img
                src={getCachedNpcPortrait(activeOpenNpc)}
                alt={activeOpenNpc.nameEn}
                className="w-14 h-14 rounded-2xl shrink-0 bg-[#0D0F14] object-cover border-2 shadow-md"
                style={{ borderColor: activeOpenNpc.accentHex }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3
                        className={`text-base font-bold text-[#F5F2EC] truncate ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? activeOpenNpc.nameMy : activeOpenNpc.nameEn}
                      </h3>
                      <span className="font-jp text-xs font-bold text-[#F0B44C]">
                        {activeOpenNpc.nameJp}
                      </span>
                    </div>
                    <p className={`text-xs text-[#A1A6B4] mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? activeOpenNpc.roleMy : activeOpenNpc.roleEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopOpenWorldVoice();
                      playClick();
                      onCloseOpenNpc();
                    }}
                    className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" strokeWidth={2.2} />
                  </button>
                </div>
              </div>
            </div>

            {npcMode === 'dialogue' ? (
              <>
                {/* Dialogue Card */}
                <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-jp text-[15px] font-bold text-[#F5F2EC] leading-relaxed">
                      {npcShowTip ? activeOpenNpc.tipJa : activeOpenNpc.greetingJa}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        unlockAudio();
                        playOpenWorldVoice(
                          npcShowTip ? activeOpenNpc.voiceClipTip : activeOpenNpc.voiceClipGreeting,
                          {
                            townId: activeOpenNpc.townId,
                            fallbackJa: npcShowTip ? activeOpenNpc.tipJa : activeOpenNpc.greetingJa,
                          },
                        );
                      }}
                      aria-label="Replay voice"
                      className="w-9 h-9 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                  {!npcShowTip && activeOpenNpc.greetingReading && (
                    <p className="font-jp text-xs text-[#F0B44C]">{activeOpenNpc.greetingReading}</p>
                  )}
                  <p className={`text-sm text-[#F5F2EC] pt-1 ${isMy ? 'font-my-body' : 'leading-relaxed'}`}>
                    {npcShowTip
                      ? isMy
                        ? activeOpenNpc.tipMy
                        : activeOpenNpc.tipEn
                      : isMy
                        ? activeOpenNpc.greetingMy
                        : activeOpenNpc.greetingEn}
                  </p>
                </div>

                {/* Quest Preview Banner (if NPC offers a playable Situation Quest) */}
                {activeQuest && (
                  <div className="rounded-2xl bg-[#132A23]/80 border border-[#28C295]/40 p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-extrabold text-[#0B1210]"
                          style={{ backgroundColor: DIFFICULTY_META[activeQuest.difficulty].color }}
                        >
                          {isMy
                            ? DIFFICULTY_META[activeQuest.difficulty].my
                            : DIFFICULTY_META[activeQuest.difficulty].en}
                        </span>
                        {progress.completedQuests[activeQuest.id] && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#28C295]">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                            {isMy ? 'ပြီးစီးပြီး' : 'Cleared'}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-xs sm:text-sm font-bold text-[#F5F2EC] mt-1 ${
                          isMy ? 'font-my-heading' : ''
                        }`}
                      >
                        {isMy ? activeQuest.titleMy : activeQuest.titleEn}
                      </div>
                      <div className="text-[11px] font-bold font-latin text-[#F0B44C] mt-0.5">
                        +{activeQuest.xpReward} XP  |  +¥{activeQuest.yenReward}
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-2">
                  {activeQuest && (
                    <button
                      type="button"
                      data-testid="start-situation-btn"
                      onClick={handleStartSituation}
                      className="btn-tactile btn-jade flex-1 min-h-[48px] px-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {isMy ? 'လက်တွေ့အခြေအနေ ဖြေရှင်းမည်' : 'Face Live Situation'}
                      </span>
                    </button>
                  )}

                  {!npcShowTip ? (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setNpcShowTip(true);
                        playOpenWorldVoice(activeOpenNpc.voiceClipTip, {
                          townId: activeOpenNpc.townId,
                          fallbackJa: activeOpenNpc.tipJa,
                        });
                      }}
                      className="btn-tactile btn-gold flex-1 min-h-[48px] px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {isMy ? 'ဂျပန်လုပ်ငန်းခွင် အကြံပြုချက်' : 'Hear Pro Tip'}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        stopOpenWorldVoice();
                        playClick();
                        onCloseOpenNpc();
                      }}
                      className="btn-tactile btn-neutral min-h-[48px] px-5 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {isMy ? 'ပိတ်မည်' : 'Close'}
                      </span>
                    </button>
                  )}
                </div>
              </>
            ) : activeQuest ? (
              /* ---------------- LIVE SITUATION QUEST CARD ---------------- */
              <div data-testid="situation-quest-card" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold text-[#F0B44C] ${isMy ? 'font-my-heading' : ''}`}
                  >
                    {isMy ? activeQuest.titleMy : activeQuest.titleEn}
                  </span>
                  <span className="font-jp text-[11px] text-[#A1A6B4] shrink-0">
                    {activeQuest.titleJp}
                  </span>
                </div>

                {/* Situation Prompt */}
                <div className="rounded-2xl bg-[#0D0F14] p-3.5 space-y-1.5 border border-white/8">
                  <div className="flex items-start justify-between gap-2.5">
                    <p className="font-jp text-sm font-bold text-[#F5F2EC] leading-relaxed">
                      {activeQuest.situationPromptJa}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        unlockAudio();
                        playOpenWorldVoice(activeQuest.voiceClipPrompt, {
                          townId: activeQuest.townId,
                          fallbackJa: activeQuest.situationPromptJa,
                        });
                      }}
                      className="w-8 h-8 rounded-full bg-[#242836] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Play situation audio"
                    >
                      <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                  <p className="font-jp text-[11px] text-[#F0B44C]">
                    {activeQuest.situationPromptReading}
                  </p>
                  <p className={`text-xs sm:text-sm text-[#F5F2EC] pt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                    {isMy ? activeQuest.situationPromptMy : activeQuest.situationPromptEn}
                  </p>
                </div>

                {/* 4 Playable Choice Tiles */}
                <div className="space-y-2">
                  {activeQuest.options.map((opt, idx) => {
                    const chosen = selectedChoice === idx;
                    const isRight = idx === activeQuest.correctIndex;
                    const state =
                      selectedChoice === null
                        ? undefined
                        : isRight
                          ? 'correct'
                          : chosen
                            ? 'wrong'
                            : undefined;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`situation-option-${idx}`}
                        data-state={state}
                        disabled={selectedChoice !== null}
                        onClick={() => handleSelectSituationChoice(idx)}
                        className="choice-tile w-full px-3.5 py-2.5 text-left flex items-start gap-2.5"
                      >
                        <span className="w-6 h-6 rounded-lg bg-[#242836] text-[#F0B44C] text-xs font-extrabold font-latin flex items-center justify-center shrink-0 mt-0.5">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-jp text-xs sm:text-sm font-bold text-[#F5F2EC] leading-snug">
                            {opt.ja}
                          </div>
                          <div className="font-jp text-[10px] text-[#A1A6B4]">{opt.reading}</div>
                          <div className={`text-xs text-[#D8DCE6] mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                            {isMy ? opt.my : opt.en}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Sensei Burmese Explanation + Optional Keigo Speaking Drill */}
                {selectedChoice !== null && (
                  <div
                    data-testid="situation-explanation"
                    className={`rounded-2xl p-3.5 space-y-2.5 border ${
                      selectedChoice === activeQuest.correctIndex
                        ? 'bg-[#132A23] border-[#28C295]/50'
                        : 'bg-[#2D151B] border-[#E5534B]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-extrabold ${
                          selectedChoice === activeQuest.correctIndex
                            ? 'text-[#28C295]'
                            : 'text-[#E5534B]'
                        } ${isMy ? 'font-my-heading' : ''}`}
                      >
                        {selectedChoice === activeQuest.correctIndex
                          ? isMy
                            ? 'အဖြေမှန်ပါတယ်! ဂျပန်လုပ်ငန်းခွင် စံနှုန်းအတိုင်းပါပဲ'
                            : 'Correct! Authentic Japan SSW response!'
                          : isMy
                            ? 'နည်းနည်းလွဲသွားတယ် — ဆရာမရှင်းလင်းချက်ကို ဖတ်ကြည့်ပါ'
                            : 'Not quite — check Sensei explanation below'}
                      </span>
                      {selectedChoice === activeQuest.correctIndex && questJustCleared && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F0B44C]/20 text-[#F0B44C] text-[11px] font-extrabold font-latin shrink-0">
                          +{activeQuest.xpReward} XP / +¥{activeQuest.yenReward}
                        </span>
                      )}
                    </div>

                    <p className={`text-xs sm:text-sm text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? activeQuest.explanationMy : activeQuest.explanationEn}
                    </p>

                    {/* Optional Keigo Speaking Practice */}
                    {activeQuest.speechPracticeJa && (
                      <div className="rounded-xl bg-[#0D0F14]/85 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-[#F0B44C]">
                              {isMy ? 'Keigo အသံထွက်လေ့ကျင့်ရန်' : 'Optional Keigo Speaking Drill'}
                            </div>
                            <div className="font-jp text-xs font-bold text-[#F5F2EC]">
                              {activeQuest.speechPracticeJa}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => speakJapanese(activeQuest.speechPracticeJa!, 0.9)}
                              className="w-8 h-8 rounded-lg bg-[#242836] text-[#F0B44C] flex items-center justify-center cursor-pointer"
                              aria-label="Listen Japanese phrase"
                            >
                              <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                            </button>
                            {supportsJapaneseRecognition() && (
                              <button
                                type="button"
                                onClick={handleToggleSpeechPractice}
                                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                                  speechActive
                                    ? 'bg-[#E5534B] text-[#FFF8F7]'
                                    : 'bg-[#28C295]/20 text-[#28C295]'
                                }`}
                                aria-label="Practice speaking"
                              >
                                {speechActive ? (
                                  <MicOff className="w-4 h-4" strokeWidth={2.2} />
                                ) : (
                                  <Mic className="w-4 h-4" strokeWidth={2.2} />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                        {speechText && (
                          <div className="font-jp text-[11px] text-[#6EE7C8]">{speechText}</div>
                        )}
                        {speechFeedback && (
                          <div className={`text-[11px] text-[#F0B44C] ${isMy ? 'font-my-body' : ''}`}>
                            {speechFeedback}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2 pt-1">
                      {selectedChoice !== activeQuest.correctIndex && (
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setSelectedChoice(null);
                          }}
                          className="btn-tactile btn-gold flex-1 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.3} />
                          <span className={isMy ? 'font-my-heading' : ''}>
                            {isMy ? 'ထပ်ဖြေမည်' : 'Try Again'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          stopOpenWorldVoice();
                          playClick();
                          onCloseOpenNpc();
                        }}
                        className="btn-tactile btn-jade flex-1 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <span className={isMy ? 'font-my-heading' : ''}>
                          {isMy ? 'ဆက်လက်စူးစမ်းမည်' : 'Continue Exploring'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ====================================================================
          6. LIVE POP-UP WORLD EVENT INTERACTIVE CHALLENGE MODAL
         ==================================================================== */}
      {activeEventChallenge && (
        <div
          data-testid="popup-event-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
        >
          <div className="feedback-drawer-enter w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-[26px] bg-[#1B1E27]/98 border border-[#E5534B]/55 p-4 sm:p-5 shadow-2xl space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#E5534B]/20 text-[#E5534B] text-[10px] font-extrabold font-latin uppercase">
                  <Sparkles className="w-3 h-3" strokeWidth={2.4} />
                  LIVE EVENT {evtFinished ? 'CLEAR' : `${evtQIdx + 1}/${activeEventChallenge.questions.length}`}
                </div>
                <h3
                  className={`text-base font-bold text-[#F5F2EC] mt-1 ${
                    isMy ? 'font-my-heading' : ''
                  }`}
                >
                  {isMy ? activeEventChallenge.titleMy : activeEventChallenge.titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopOpenWorldVoice();
                  playClick();
                  onCloseEventChallenge();
                }}
                className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                aria-label="Close event"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>

            {!evtFinished ? (
              (() => {
                const q = activeEventChallenge.questions[evtQIdx];
                const opts = isMy ? q.optionsMy : q.optionsEn;
                return (
                  <div className="space-y-3">
                    <div className="rounded-2xl bg-[#0D0F14] p-3.5 space-y-1.5">
                      <p className="font-jp text-xs font-bold text-[#F0B44C]">{q.promptJa}</p>
                      <p className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                        {isMy ? q.promptMy : q.promptEn}
                      </p>
                    </div>

                    <div className="space-y-2">
                      {opts.map((text, idx) => {
                        const state =
                          evtSelected === null
                            ? undefined
                            : idx === q.correctIndex
                              ? 'correct'
                              : idx === evtSelected
                                ? 'wrong'
                                : undefined;
                        return (
                          <button
                            key={idx}
                            type="button"
                            data-state={state}
                            disabled={evtSelected !== null}
                            onClick={() => handleSelectEventOption(idx)}
                            className="choice-tile w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold"
                          >
                            <span className={isMy ? 'font-my-body' : ''}>{text}</span>
                          </button>
                        );
                      })}
                    </div>

                    {evtSelected !== null && (
                      <div className="rounded-2xl bg-[#132A23] border border-[#28C295]/45 p-3 space-y-2.5">
                        <p className={`text-xs text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                          {isMy ? q.tipMy : q.tipEn}
                        </p>
                        <button
                          type="button"
                          onClick={handleNextEventStep}
                          className="btn-tactile btn-jade w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-bold cursor-pointer"
                        >
                          <span className={isMy ? 'font-my-heading' : ''}>
                            {evtQIdx >= activeEventChallenge.questions.length - 1
                              ? isMy
                                ? 'ဆုလာဘ်ယူမည်'
                                : 'Claim Event Reward'
                              : isMy
                                ? 'နောက်မေးခွန်း'
                                : 'Next Question'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="rounded-2xl bg-[#132A23] border border-[#28C295]/50 p-4 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F0B44C]/20 text-[#F0B44C] flex items-center justify-center">
                  <Sparkles className="w-6 h-6" strokeWidth={2.2} />
                </div>
                <div className={`text-base font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? 'လူစုလူဝေးပွဲ အောင်မြင်စွာ ပြီးစီးပါပြီ!' : 'Live Crowd Event Cleared!'}
                </div>
                <div className="text-sm font-extrabold font-latin text-[#F0B44C]">
                  +{activeEventChallenge.xpReward} XP  |  +¥{activeEventChallenge.yenReward}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopOpenWorldVoice();
                    playClick();
                    onCloseEventChallenge();
                  }}
                  className="btn-tactile btn-jade w-full min-h-[48px] rounded-2xl text-sm font-bold cursor-pointer"
                >
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'မြို့ထဲ ပြန်ဆက်သွားမည်' : 'Back to Kyoto'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          7. THEMED FREE VS PRO BLOCKADE UPGRADE MODAL
         ==================================================================== */}
      {activeBlockade && (
        <div
          data-testid="pro-blockade-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 backdrop-blur-sm p-3 sm:p-4 safe-bottom no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              stopOpenWorldVoice();
              onCloseBlockade();
            }
          }}
        >
          <div className="feedback-drawer-enter w-full max-w-md rounded-[26px] bg-[#1B1E27]/98 border-2 p-5 shadow-2xl space-y-4" style={{ borderColor: activeBlockade.accentHex }}>
            <div className="flex items-start gap-3">
              {blockadeGuardNpc ? (
                <img
                  src={getCachedNpcPortrait(blockadeGuardNpc)}
                  alt={blockadeGuardNpc.nameEn}
                  className="w-14 h-14 rounded-2xl shrink-0 bg-[#0D0F14] object-cover border-2"
                  style={{ borderColor: activeBlockade.accentHex }}
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${activeBlockade.accentHex}24`,
                    color: activeBlockade.accentHex,
                  }}
                >
                  <ShieldAlert className="w-6 h-6" strokeWidth={2.2} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0B44C]/20 text-[#F0B44C] text-[10px] font-extrabold font-latin uppercase">
                    <Lock className="w-3 h-3" strokeWidth={2.4} />
                    PRO GATE
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      stopOpenWorldVoice();
                      playClick();
                      onCloseBlockade();
                    }}
                    className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                    aria-label="Close blockade modal"
                  >
                    <X className="w-4 h-4" strokeWidth={2.2} />
                  </button>
                </div>
                <h3
                  className={`text-base font-bold text-[#F5F2EC] mt-1 ${
                    isMy ? 'font-my-heading' : ''
                  }`}
                >
                  {isMy ? activeBlockade.titleMy : activeBlockade.titleEn}
                </h3>
                <div className="font-jp text-xs text-[#F0B44C]">{activeBlockade.titleJp}</div>
              </div>
            </div>

            {/* In-World Guard Reason */}
            <div className="rounded-2xl bg-[#0D0F14] p-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-jp text-xs font-bold text-[#F0B44C] leading-relaxed">
                  {activeBlockade.reasonJa}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    playOpenWorldVoice(activeBlockade.voiceClipId, {
                      townId: activeBlockade.targetTownId,
                      fallbackJa: activeBlockade.reasonJa,
                    });
                  }}
                  className="w-8 h-8 rounded-full bg-[#242836] text-[#F0B44C] flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Replay guard voice"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                </button>
              </div>
              <p className={`text-sm text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? activeBlockade.reasonMy : activeBlockade.reasonEn}
              </p>
            </div>

            {/* Tailored Pro Value Pitch */}
            <div className="rounded-2xl bg-[#132A23]/75 border border-[#28C295]/35 p-3 space-y-1">
              <p className={`text-xs text-[#D8F5EC] ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? activeBlockade.pitchMy : activeBlockade.pitchEn}
              </p>
              <p className="text-[11px] text-[#A1A6B4] font-latin">
                {isMy
                  ? 'Pro အကောင့် သို့မဟုတ် ကူပွန် KAIGO7FREE / YANGONVIP30 ဖြင့် ဂိတ် ၄ ခုလုံး ချက်ချင်းဖွင့်နိုင်သည်။'
                  : 'Pro accounts or coupons KAIGO7FREE / YANGONVIP30 unlock all 4 Pro towns immediately.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                data-testid="blockade-upgrade-btn"
                onClick={() => {
                  stopOpenWorldVoice();
                  playClick();
                  onCloseBlockade();
                  onOpenProUpgrade();
                }}
                className="btn-tactile btn-gold flex-1 min-h-[50px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Crown className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'Pro ဖွင့်မည် (KBZPay)' : 'Unlock Pro (KBZPay)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopOpenWorldVoice();
                  playClick();
                  onCloseBlockade();
                }}
                className="btn-tactile btn-neutral min-h-[50px] px-4 rounded-2xl text-xs font-bold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'မြို့ ၁ ဆက်လည်မည်' : 'Keep Exploring Free'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          8. 6-TOWN KYOTO FAST-TRAVEL BUS MAP MODAL
         ==================================================================== */}
      {busMapOpen && (
        <div
          data-testid="bus-fast-travel-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) onToggleBusMap(false);
          }}
        >
          <div className="feedback-drawer-enter w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-[26px] bg-[#1B1E27]/98 border border-white/12 p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#38BDF8]/18 text-[#38BDF8] flex items-center justify-center shrink-0">
                  <Bus className="w-5 h-5" strokeWidth={2.3} />
                </div>
                <div>
                  <h3 className={`text-base font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                    {isMy ? 'ကျိုတို ၆ မြို့ ဘတ်စ်ကားမြေပုံ' : 'Kyoto 6-Town Bus Fast-Travel'}
                  </h3>
                  <p className="text-[11px] font-latin text-[#A1A6B4]">
                    {completedQuestCount}/{SITUATION_QUESTS.length}{' '}
                    {isMy ? 'လက်တွေ့မစ်ရှင်ပြီးစီး' : 'Situations Cleared'}  |  ¥{progress.yen.toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onToggleBusMap(false);
                }}
                className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                aria-label="Close bus map"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>

            {/* 3x3 Geographic Transit Grid */}
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((row) =>
                [1, 2, 3].map((col) => {
                  const slot = BUS_MAP_LAYOUT.find((s) => s.gridRow === row && s.gridCol === col);
                  if (!slot) {
                    return <div key={`${row}-${col}`} className="hidden sm:block" />;
                  }
                  const meta = TOWN_MAP[slot.townId];
                  const locked = meta.isPro && !isPro;
                  const isCurrent = currentTown === slot.townId;
                  const townQuests =
                    slot.townId === 'town0' ? [] : getQuestsForTown(slot.townId);
                  const townDone = townQuests.filter((q) => progress.completedQuests[q.id]).length;

                  return (
                    <button
                      key={slot.townId}
                      type="button"
                      data-testid={`bus-town-${slot.townId}`}
                      onClick={() => {
                        playClick();
                        if (locked && slot.townId !== 'town0') {
                          const blk = getProBlockadeForTown(slot.townId);
                          onToggleBusMap(false);
                          if (blk) {
                            onSelectLockedTown(blk);
                          } else {
                            onOpenProUpgrade();
                          }
                          return;
                        }
                        onToggleBusMap(false);
                        onFastTravelTown(slot.townId);
                      }}
                      className={`rounded-2xl p-2.5 text-left border-2 transition cursor-pointer flex flex-col justify-between min-h-[96px] ${
                        isCurrent
                          ? 'bg-[#242836] border-[#F0B44C] shadow-lg'
                          : locked
                            ? 'bg-[#0D0F14]/90 border-[#2E3342] opacity-85 hover:border-[#F0B44C]/50'
                            : 'bg-[#12141A] border-[#2E3342] hover:border-[#28C295]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.accentHex }}
                        />
                        {locked ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#F0B44C]/18 text-[#F0B44C] text-[9px] font-extrabold font-latin">
                            <Lock className="w-2.5 h-2.5" strokeWidth={2.5} />
                            PRO
                          </span>
                        ) : isCurrent ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#28C295]/20 text-[#28C295] text-[9px] font-extrabold font-latin">
                            <MapPin className="w-2.5 h-2.5" strokeWidth={2.5} />
                            HERE
                          </span>
                        ) : (
                          <span className="text-[9px] font-extrabold font-latin text-[#28C295]">
                            {meta.isPro ? 'PRO' : 'FREE'}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5">
                        <div className="font-jp text-[10px] font-bold text-[#F0B44C] truncate">
                          {meta.nameJp}
                        </div>
                        <div
                          className={`text-[11px] font-bold text-[#F5F2EC] leading-snug line-clamp-2 ${
                            isMy ? 'font-my-heading' : ''
                          }`}
                        >
                          {isMy ? meta.nameMy : meta.nameEn}
                        </div>
                      </div>

                      {townQuests.length > 0 && (
                        <div className="text-[9px] font-bold font-latin text-[#A1A6B4] mt-1">
                          {townDone}/{townQuests.length} Quests
                        </div>
                      )}
                    </button>
                  );
                }),
              )}
            </div>

            {!isPro && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onToggleBusMap(false);
                  onOpenProUpgrade();
                }}
                className="btn-tactile btn-gold w-full min-h-[46px] rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Crown className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'Pro မြို့ ၄ မြို့လုံး ဖွင့်မည် (KBZPay)' : 'Unlock All 4 Pro Towns (KBZPay)'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default OpenWorldHud;
