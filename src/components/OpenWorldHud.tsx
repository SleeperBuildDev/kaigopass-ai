import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Bike,
  BookOpen,
  Bus,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Copy,
  Crown,
  DoorOpen,
  Eye,
  Footprints,
  Gem,
  GraduationCap,
  HelpCircle,
  Layers,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  Navigation,
  Play,
  RefreshCw,
  ScrollText,
  Send,
  ShieldAlert,
  Shirt,
  Smile,
  Sparkles,
  Stamp,
  Swords,
  Trophy,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  TOWN_MAP,
  type BuildingDoorDef,
  type DiscoveryLandmarkDef,
  type PopupEventDef,
  type ProBlockadeDef,
  type SituationQuestDef,
  type TownId,
  type WorldEdgeId,
  type WorldNpcDef,
} from '../openworld/worldTypes';
import {
  MOBILE_QUALITY_PROFILES,
  QUALITY_PROFILES,
  isMobileDevice,
  type DeviceQualityTier,
  type GraphicsQualityMode,
} from '../openworld/deviceTier';
import { WORLD_EDGE_INFO } from '../openworld/worldHorizon';
import { DISCOVERY_LANDMARKS, getLandmarksForTown } from '../openworld/detailKit';
import {
  DEFAULT_EQUIPPED_OUTFIT,
  DEFAULT_OWNED_EMOTES,
  DEFAULT_OWNED_OUTFITS,
  EMOTE_CATALOG,
  PRO_BONUS_GEMS,
  PRO_INCLUDED_EMOTES,
  PRO_INCLUDED_OUTFITS,
  isEmoteOwned,
} from '../openworld/cosmeticsCatalog';
import {
  DEFAULT_ROOM_CODE,
  buildRoomShareUrl,
  normalizeRoomCode,
  type MultiplayerStatus,
} from '../openworld/multiplayerClient';
import type {
  ChatMessageEvent,
  NearbySocialPrompt,
  SocialPlayerTarget,
} from '../openworld/ambientCompanions';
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
import {
  TOWN0_JLPT_BUILDINGS,
  type Town0JlptBuildingMeta,
  type Town0JlptLevel,
} from '../openworld/towns/town0JlptCampus';
import type {
  Town0JlptInteriorStation,
  Town0JlptStationSkill,
} from '../openworld/town0JlptInteriors';
import { hasTrackAccess, type StudentProfile } from '../lib/api';

// ============================================================================
// Persistent Open-World RPG Progress Store (localStorage: kp_openworld_progress_v1)
// ============================================================================
export const OPENWORLD_PROGRESS_KEY = 'kp_openworld_progress_v1';

export interface OpenWorldProgress {
  completedQuests: Record<string, boolean>;
  completedEvents: Record<string, boolean>;
  collectedScrolls: Record<string, boolean>;
  collectedLandmarks: Record<string, boolean>;
  discoveredTowns: Record<TownId, boolean>;
  yen: number;
  gems: number;
  proBonusGemsClaimed: boolean;
  equippedOutfitId: string;
  ownedOutfits: string[];
  ownedEmotes: string[];
  duelWins: number;
}

export function createDefaultOpenWorldProgress(): OpenWorldProgress {
  return {
    completedQuests: {},
    completedEvents: {},
    collectedScrolls: {},
    collectedLandmarks: {},
    discoveredTowns: {
      town0: true,
      town1: false,
      town2: false,
      town3: false,
      town4: false,
      town5: false,
    },
    yen: 500,
    gems: 0,
    proBonusGemsClaimed: false,
    equippedOutfitId: DEFAULT_EQUIPPED_OUTFIT,
    ownedOutfits: [...DEFAULT_OWNED_OUTFITS],
    ownedEmotes: [...DEFAULT_OWNED_EMOTES],
    duelWins: 0,
  };
}

function mergeUniqueStrings(base: readonly string[], extra: unknown): string[] {
  const set = new Set<string>(base);
  if (Array.isArray(extra)) {
    for (const item of extra) {
      if (typeof item === 'string' && item.trim()) {
        set.add(item.trim());
      }
    }
  }
  return Array.from(set);
}

export function applyProCosmeticPerks(
  prev: OpenWorldProgress,
  isPro: boolean,
): OpenWorldProgress {
  if (!isPro) return prev;
  const nextOutfits = mergeUniqueStrings(prev.ownedOutfits, PRO_INCLUDED_OUTFITS);
  const nextEmotes = mergeUniqueStrings(prev.ownedEmotes, PRO_INCLUDED_EMOTES);
  const needBonus = !prev.proBonusGemsClaimed;
  if (
    !needBonus &&
    nextOutfits.length === prev.ownedOutfits.length &&
    nextEmotes.length === prev.ownedEmotes.length
  ) {
    return prev;
  }
  return {
    ...prev,
    gems: needBonus ? prev.gems + PRO_BONUS_GEMS : prev.gems,
    proBonusGemsClaimed: true,
    ownedOutfits: nextOutfits,
    ownedEmotes: nextEmotes,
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
      collectedLandmarks:
        parsed.collectedLandmarks && typeof parsed.collectedLandmarks === 'object'
          ? parsed.collectedLandmarks
          : {},
      discoveredTowns: {
        ...def.discoveredTowns,
        ...(parsed.discoveredTowns && typeof parsed.discoveredTowns === 'object' ? parsed.discoveredTowns : {}),
      },
      yen: typeof parsed.yen === 'number' && Number.isFinite(parsed.yen) ? parsed.yen : def.yen,
      gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.round(parsed.gems)) : def.gems,
      proBonusGemsClaimed: Boolean(parsed.proBonusGemsClaimed),
      equippedOutfitId:
        typeof parsed.equippedOutfitId === 'string' && parsed.equippedOutfitId.trim()
          ? parsed.equippedOutfitId
          : def.equippedOutfitId,
      ownedOutfits: mergeUniqueStrings(DEFAULT_OWNED_OUTFITS, parsed.ownedOutfits),
      ownedEmotes: mergeUniqueStrings(DEFAULT_OWNED_EMOTES, parsed.ownedEmotes),
      duelWins:
        typeof parsed.duelWins === 'number' && Number.isFinite(parsed.duelWins)
          ? Math.max(0, Math.round(parsed.duelWins))
          : 0,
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
  jlptLevel?: Town0JlptLevel;
  jlptSubtitleMy?: string;
  nearbyJlptStation?: Town0JlptInteriorStation | null;
}

export interface LivePopupEventState {
  event: PopupEventDef;
  remainingSec: number;
  distanceMeters: number;
  bearingRad: number; // angle relative to current camera forward
  inRallyZone: boolean;
}

export interface HudRemotePeerSummary {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  x: number;
  z: number;
  town: string;
}

export interface HudOnlineState {
  status: MultiplayerStatus;
  roomCode: string;
  realPeerCount: number;
  ambientCount: number;
  totalVisibleCount: number;
  inOnlineWorld: boolean;
  realPeers?: readonly HudRemotePeerSummary[];
}

export interface HudJoinableDancePrompt {
  hostId: string;
  hostName: string;
  emoteId: string;
  distanceMeters: number;
}

export interface IncomingDuelBanner {
  fromName: string;
  fromLevel: number;
  duelId: string;
}

export interface OpenWorldHudProps {
  lang: 'my' | 'en';
  isPro: boolean;
  currentTown: TownId;
  inOpenWorld: boolean;
  cameraMode: CameraViewMode;
  effectiveCamera: 'birdseye' | 'gta';
  speedMode: TravelSpeedMode;
  graphicsMode: GraphicsQualityMode;
  resolvedQualityTier: DeviceQualityTier;
  progress: OpenWorldProgress;
  // Multiplayer, Boutique & Sky Leaderboard state (Towns 1-5)
  onlineState: HudOnlineState;
  playerPos?: { x: number; z: number };
  roomCode: string;
  myLeaderboardRank: number;
  totalLeaderboardPlayers: number;
  nearbyBoutique: boolean;
  nearbyLeaderboard: boolean;
  nearbyJoinableDance: HudJoinableDancePrompt | null;
  nearbySocialTarget?: NearbySocialPrompt | null;
  incomingDuelInvite?: IncomingDuelBanner | null;
  chatMessages?: readonly ChatMessageEvent[];
  unreadChatCount?: number;
  chatOpen?: boolean;
  externalModalOpen?: boolean;
  // Contextual world detections
  nearbyOpenDoor: BuildingDoorDef | null;
  nearbyOpenNpc: WorldNpcDef | null;
  nearbyLandmark: DiscoveryLandmarkDef | null;
  activeInterior: ActiveInteriorState | null;
  liveEvent: LivePopupEventState | null;
  townArrivalBanner: TownId | null;
  worldBoundaryToast: WorldEdgeId | null;
  // Active interactive sheets
  activeOpenNpc: WorldNpcDef | null;
  activeLandmark: DiscoveryLandmarkDef | null;
  activeEventChallenge: PopupEventDef | null;
  activeBlockade: ProBlockadeDef | null;
  busMapOpen: boolean;
  // Actions
  onCycleSpeedMode: () => void;
  onToggleCameraMode: () => void;
  onCycleGraphicsMode: () => void;
  onOpenBoutique: (tab?: 'outfits' | 'emotes' | 'gems') => void;
  onOpenLeaderboard: () => void;
  onTriggerEmote: (emoteId: string) => void;
  onJoinDance: () => void;
  onChangeRoomCode: (code: string) => void;
  onMeetFriend?: (peer: HudRemotePeerSummary) => void;
  onReconnectMultiplayer?: () => void;
  onAcceptIncomingDuel?: () => void;
  onDismissIncomingDuel?: () => void;
  onEnterOpenDoor: (door: BuildingDoorDef) => void;
  onExitInterior: () => void;
  onSwitchInteriorFloor: (nextFloor: number) => void;
  onTalkOpenNpc: (npc: WorldNpcDef) => void;
  onCloseOpenNpc: () => void;
  onOpenLandmark: (landmark: DiscoveryLandmarkDef) => void;
  onCloseLandmark: () => void;
  onCollectLandmark: (landmark: DiscoveryLandmarkDef) => void;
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
  onToggleChat?: (open: boolean) => void;
  onSendChat?: (text: string) => void;
  onChallengeNearbySocial?: (target: SocialPlayerTarget) => void;
  onOpenTutorial?: () => void;
  // Expanded Town 0 JLPT N5-N1 Campus Directory, Doorway & Interior Stations
  student?: StudentProfile | null;
  nearbyJlptDoor?: Town0JlptBuildingMeta | null;
  onWalkToJlptBuilding?: (level: Town0JlptLevel) => void;
  onEnterJlptBuilding?: (level: Town0JlptLevel) => void;
  onOpenJlptAcademy?: (
    level: Town0JlptLevel,
    skill?: 'overview' | 'reading' | 'writing' | 'listening' | 'speaking' | 'mock' | 'placement',
  ) => void;
  // v22 Quick-Start Study Hub & Daily 60s Trap Quiz HUD Actions
  onOpenDailyQuiz?: () => void;
  onOpenQuickGoal?: () => void;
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

const BUS_DISTRICT_HIGHLIGHTS: Readonly<Record<TownId, { my: string; en: string }>> = {
  town0: {
    my: 'စတင်လေ့ကျင့်ရေး ကျိုတိုရင်ပြင်',
    en: 'Starter Study Plaza',
  },
  town1: {
    my: 'ကြေးမုံရေကန်၊ ငါးကြင်းဥယျာဉ်၊ မနက်ခင်းဈေး',
    en: 'Mirror Lake, Koi Park & Market',
  },
  town2: {
    my: 'ချားရဟတ်ဆိပ်ကမ်းနှင့် ပွဲတော်ညဈေး',
    en: 'Ferris Pier & Matsuri Harbor',
  },
  town3: {
    my: '၃ ထပ် ဘိုးဘွားရိပ်သာ၊ ရေပူစမ်းနှင့် ဖန်လုံအိမ်',
    en: '3F Nursing Home, Onsen & Dome',
  },
  town4: {
    my: '၆ ထပ် ရုံးချုပ်၊ ရှင်ကန်ဆန်နှင့် စက်မှုပန်းခြံ',
    en: '6F HQ, Shinkansen & Solar Park',
  },
  town5: {
    my: '၅ ထပ် စေတီ၊ ဝါးတောရေတံခွန်နှင့် ပင်လယ်ရှုခင်း',
    en: '5F Pagoda, Waterfall & Coast',
  },
};

const QUICK_CHAT_CHIPS: readonly string[] = [
  'မင်္ဂလာပါ!',
  '1v1 ပြိုင်မလား?',
  'ဒီဘက်လာခဲ့!',
  'အတူကကြမယ်!',
  'よろしくお願いします！',
];

export const OpenWorldHud: React.FC<OpenWorldHudProps> = ({
  lang,
  isPro,
  currentTown,
  inOpenWorld,
  effectiveCamera,
  speedMode,
  graphicsMode,
  resolvedQualityTier,
  progress,
  onlineState,
  playerPos,
  roomCode,
  myLeaderboardRank,
  totalLeaderboardPlayers,
  nearbyBoutique,
  nearbyLeaderboard,
  nearbyJoinableDance,
  nearbySocialTarget = null,
  incomingDuelInvite = null,
  chatMessages = [],
  unreadChatCount = 0,
  chatOpen = false,
  externalModalOpen = false,
  nearbyOpenDoor,
  nearbyOpenNpc,
  nearbyLandmark,
  activeInterior,
  liveEvent,
  townArrivalBanner,
  worldBoundaryToast,
  activeOpenNpc,
  activeLandmark,
  activeEventChallenge,
  activeBlockade,
  busMapOpen,
  onCycleSpeedMode,
  onToggleCameraMode,
  onCycleGraphicsMode,
  onOpenBoutique,
  onOpenLeaderboard,
  onTriggerEmote,
  onJoinDance,
  onChangeRoomCode,
  onMeetFriend,
  onReconnectMultiplayer,
  onAcceptIncomingDuel,
  onDismissIncomingDuel,
  onEnterOpenDoor,
  onExitInterior,
  onSwitchInteriorFloor,
  onTalkOpenNpc,
  onCloseOpenNpc,
  onOpenLandmark,
  onCloseLandmark,
  onCollectLandmark,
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
  onToggleChat,
  onSendChat,
  onChallengeNearbySocial,
  onOpenTutorial,
  student = null,
  nearbyJlptDoor = null,
  onWalkToJlptBuilding,
  onEnterJlptBuilding,
  onOpenJlptAcademy,
  onOpenDailyQuiz,
  onOpenQuickGoal,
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

  // Discovery Landmark Stamp modal state
  const [landmarkJustCollected, setLandmarkJustCollected] = useState(false);

  // Phase 2 Emote Wheel, Live Chat, Town 0 JLPT Campus Directory & Friend Room Code Modal state
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [campusDirOpen, setCampusDirOpen] = useState(false);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomDraft, setRoomDraft] = useState(roomCode);
  const [copiedRoomLink, setCopiedRoomLink] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const chatFeedEndRef = useRef<HTMLDivElement | null>(null);

  const ownedEmoteList = useMemo(
    () => EMOTE_CATALOG.filter((e) => isEmoteOwned(e.id, progress.ownedEmotes, isPro)),
    [progress.ownedEmotes, isPro],
  );

  useEffect(() => {
    setRoomDraft(roomCode);
  }, [roomCode]);

  // Auto-scroll Live Chat feed to newest message when drawer opens or new message arrives
  useEffect(() => {
    if (chatOpen) {
      chatFeedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [chatOpen, chatMessages.length]);

  // Close emote wheel, live chat & campus directory cleanly on state transitions
  useEffect(() => {
    if (activeInterior || externalModalOpen || !inOpenWorld) {
      setEmoteWheelOpen(false);
      if (chatOpen) {
        onToggleChat?.(false);
      }
    }
    if (activeInterior || externalModalOpen || inOpenWorld) {
      setCampusDirOpen(false);
    }
  }, [activeInterior, externalModalOpen, inOpenWorld, chatOpen, onToggleChat]);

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
  const collectedLandmarkCount = useMemo(
    () => Object.values(progress.collectedLandmarks).filter(Boolean).length,
    [progress.collectedLandmarks],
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

  // Reset Landmark Stamp modal state when activeLandmark changes
  useEffect(() => {
    setLandmarkJustCollected(false);
  }, [activeLandmark?.id]);

  // Escape key closes open-world modals cleanly
  useEffect(() => {
    if (
      !activeOpenNpc &&
      !activeEventChallenge &&
      !activeBlockade &&
      !busMapOpen &&
      !activeLandmark &&
      !roomModalOpen &&
      !emoteWheelOpen &&
      !campusDirOpen &&
      !chatOpen
    ) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      stopOpenWorldVoice();
      if (roomModalOpen) setRoomModalOpen(false);
      else if (campusDirOpen) setCampusDirOpen(false);
      else if (chatOpen) onToggleChat?.(false);
      else if (emoteWheelOpen) setEmoteWheelOpen(false);
      else if (activeLandmark) onCloseLandmark();
      else if (activeOpenNpc) onCloseOpenNpc();
      else if (activeEventChallenge) onCloseEventChallenge();
      else if (activeBlockade) onCloseBlockade();
      else if (busMapOpen) onToggleBusMap(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    roomModalOpen,
    campusDirOpen,
    chatOpen,
    emoteWheelOpen,
    activeLandmark,
    activeOpenNpc,
    activeEventChallenge,
    activeBlockade,
    busMapOpen,
    onToggleChat,
    onCloseLandmark,
    onCloseOpenNpc,
    onCloseEventChallenge,
    onCloseBlockade,
    onToggleBusMap,
  ]);

  const anyModalOpen = Boolean(
    activeOpenNpc ||
      activeEventChallenge ||
      activeBlockade ||
      busMapOpen ||
      activeLandmark ||
      roomModalOpen ||
      externalModalOpen,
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
    kind: 'door' | 'npc' | 'stair_up' | 'stair_down' | 'exit' | 'event' | 'jlpt_station';
    label: string;
    sublabel: string;
    accent: string;
    jlptSkill?: Exclude<Town0JlptStationSkill, 'exit'>;
    onClick: () => void;
  } | null>(() => {
    if (anyModalOpen) return null;

    if (activeInterior) {
      if (activeInterior.jlptLevel && activeInterior.nearbyJlptStation) {
        const st = activeInterior.nearbyJlptStation;
        if (st.skill === 'exit') {
          return {
            kind: 'exit',
            label: isMy ? 'အပြင်ထွက်မယ်' : 'Exit Outside',
            sublabel: isMy ? activeInterior.building.nameMy : activeInterior.building.nameEn,
            accent: '#E5534B',
            onClick: onExitInterior,
          };
        }
        const skillKey = st.skill;
        return {
          kind: 'jlpt_station',
          label: isMy ? 'သင်ခန်းစာ စတင်မယ် (Start Lesson)' : 'Start Lesson',
          sublabel: `${activeInterior.jlptLevel} · ${st.labelJa}`,
          accent: st.accentHex,
          jlptSkill: skillKey,
          onClick: () => onOpenJlptAcademy?.(activeInterior.jlptLevel!, skillKey),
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
    onOpenJlptAcademy,
  ]);

  const showOpenWorldControls = inOpenWorld || Boolean(activeInterior) || effectiveCamera === 'gta';
  const showSouthInvitePill = !inOpenWorld && !activeInterior && !anyModalOpen && Boolean(onWalkSouthToOpenWorld);

  const activeQualityProfile = (isMobileDevice() ? MOBILE_QUALITY_PROFILES : QUALITY_PROFILES)[resolvedQualityTier];
  const graphicsShortLabel =
    graphicsMode === 'auto'
      ? `Auto: ${activeQualityProfile.shortTag}`
      : activeQualityProfile.shortTag;
  const graphicsTooltip = isMy
    ? `မြင်ကွင်းအကွာအဝေး: ${activeQualityProfile.labelMy} — ပြောင်းရန်နှိပ်ပါ`
    : `View Distance: ${activeQualityProfile.labelEn} — tap to cycle`;

  const renderGraphicsCycleButton = (compactTopLeft = false) => (
    <button
      type="button"
      data-testid="graphics-quality-btn"
      data-graphics-mode={graphicsMode}
      data-quality-tier={resolvedQualityTier}
      onClick={() => {
        playClick();
        onCycleGraphicsMode();
      }}
      title={graphicsTooltip}
      aria-label="Cycle view distance and graphics quality"
      className={`${
        compactTopLeft ? 'h-7 px-2.5 rounded-xl text-[10px]' : 'h-8 px-2 sm:h-9 sm:px-3 rounded-xl text-[10px] sm:text-[11px]'
      } sm:backdrop-blur-md border shadow-lg flex items-center gap-1 sm:gap-1.5 font-extrabold font-latin cursor-pointer transition active:scale-95 ${
        graphicsMode === 'auto'
          ? 'bg-[#12141A]/86 hover:bg-[#1B1E27] text-[#D8DCE6] border-white/14'
          : resolvedQualityTier === 'ultra'
            ? 'bg-[#132A23]/92 hover:bg-[#193A30] text-[#6EE7C8] border-[#28C295]/55'
            : resolvedQualityTier === 'high'
              ? 'bg-[#142336]/92 hover:bg-[#1B2F47] text-[#7DD3FC] border-[#38BDF8]/55'
              : resolvedQualityTier === 'medium'
                ? 'bg-[#2B2212]/92 hover:bg-[#382C16] text-[#F0B44C] border-[#F0B44C]/55'
                : 'bg-[#262936]/92 hover:bg-[#303445] text-[#CBD5E1] border-white/25'
      }`}
    >
      <Eye
        className={`w-3.5 h-3.5 shrink-0 ${
          resolvedQualityTier === 'ultra'
            ? 'text-[#28C295]'
            : resolvedQualityTier === 'high'
              ? 'text-[#38BDF8]'
              : resolvedQualityTier === 'medium'
                ? 'text-[#F0B44C]'
                : 'text-[#A1A6B4]'
        }`}
        strokeWidth={2.3}
      />
      <span>{graphicsShortLabel}</span>
    </button>
  );

  const handleCollectActiveLandmark = () => {
    if (!activeLandmark) return;
    if (progress.collectedLandmarks[activeLandmark.id]) return;
    unlockAudio();
    playOwCoinReward();
    setLandmarkJustCollected(true);
    onCollectLandmark(activeLandmark);
  };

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
          <div className="rounded-2xl bg-[#12141A]/92 sm:backdrop-blur-md border border-white/12 px-3 py-2 shadow-xl space-y-2">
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
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-latin shrink-0"
                    style={
                      activeInterior.jlptLevel
                        ? {
                            backgroundColor: `${activeInterior.building.accentHex}2B`,
                            color: activeInterior.building.accentHex,
                          }
                        : {
                            backgroundColor: 'rgba(240, 180, 76, 0.2)',
                            color: '#F0B44C',
                          }
                    }
                  >
                    {activeInterior.jlptLevel
                      ? `JLPT ${activeInterior.jlptLevel}`
                      : `${activeInterior.floor}F / ${activeInterior.totalFloors}F`}
                  </span>
                </div>
                <p className={`text-[10px] text-[#A1A6B4] truncate ${isMy ? 'font-my-body' : ''}`}>
                  {activeInterior.jlptLevel
                    ? isMy
                      ? activeInterior.jlptSubtitleMy || activeInterior.building.nameJp
                      : activeInterior.building.nameJp
                    : isMy
                      ? activeInterior.building.floorLabelsMy[activeInterior.floor - 1] || `${activeInterior.floor} ထပ်`
                      : activeInterior.building.floorLabelsEn[activeInterior.floor - 1] || `Floor ${activeInterior.floor}`}
                </p>
              </div>
            </div>

            {/* Quick Multi-Floor Stair Switcher OR Single Prominent JLPT Start Lesson Button + Exit Pill */}
            <div className="flex flex-wrap items-center gap-1.5">
              {activeInterior.jlptLevel && (
                <button
                  type="button"
                  data-testid="jlpt-interior-start-btn"
                  onClick={() => {
                    playClick();
                    onOpenJlptAcademy?.(activeInterior.jlptLevel!, 'overview');
                  }}
                  className="h-9 px-3 rounded-xl bg-[#28C295] hover:bg-[#31D3A4] active:translate-y-[1px] border-b-[3px] border-[#157D5E] text-[#062018] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shadow-md shadow-[#28C295]/25"
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" strokeWidth={2.4} />
                  <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                    {isMy
                      ? `${activeInterior.jlptLevel} သင်ခန်းစာ စတင်မယ် (Start)`
                      : `Start ${activeInterior.jlptLevel} Lesson`}
                  </span>
                </button>
              )}
              {!activeInterior.jlptLevel &&
                activeInterior.totalFloors > 1 &&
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
                className={`${
                  activeInterior.jlptLevel ? 'h-9 px-3 rounded-xl text-xs' : 'h-7 px-2.5 rounded-lg text-[11px]'
                } bg-[#E5534B]/90 hover:bg-[#E5534B] text-[#FFF8F7] font-bold flex items-center gap-1 cursor-pointer transition ml-auto shrink-0`}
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

      {/* Outdoor Open-World Town Badge + Live Multiplayer / Currency / Leaderboard Strip (Towns 1-5 ONLY!) */}
      {inOpenWorld && !activeInterior && !anyModalOpen && (
        <div
          data-testid="openworld-town-badge"
          className="fixed top-[60px] left-2.5 z-30 max-w-[calc(100vw-96px)] flex flex-col items-start gap-1.5 pointer-events-none no-print"
        >
          {/* Row 1: Town Badge + Compact '?' Tutorial Replay Button side-by-side (never wraps onto event banner!) */}
          <div className="pointer-events-auto flex items-center gap-1.5 max-w-full">
            <button
              type="button"
              onClick={() => {
                playClick();
                onToggleBusMap(true);
              }}
              className="rounded-2xl bg-[#12141A]/88 hover:bg-[#1B1E27]/95 sm:backdrop-blur-md border border-white/10 px-2.5 sm:px-3 py-1.5 shadow-lg flex items-center gap-2 text-left cursor-pointer transition min-w-0 max-w-full"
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
                  <span className="inline-flex items-center gap-0.5 text-[#F0B44C]">
                    <Stamp className="w-3 h-3" strokeWidth={2.2} />
                    {collectedLandmarkCount}/{DISCOVERY_LANDMARKS.length}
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

            {onOpenDailyQuiz && (
              <button
                type="button"
                data-testid="ow-daily-quiz-btn"
                onClick={() => {
                  playClick();
                  setEmoteWheelOpen(false);
                  if (chatOpen) onToggleChat?.(false);
                  onOpenDailyQuiz();
                }}
                className="h-8 px-2 rounded-xl bg-gradient-to-r from-[#132F26]/95 to-[#2B2212]/95 hover:brightness-110 sm:backdrop-blur-md border border-[#28C295]/65 shadow-[0_0_14px_rgba(40,194,149,0.28)] flex items-center gap-1 text-[10px] font-extrabold text-[#F5F2EC] shrink-0 cursor-pointer transition active:scale-95"
                title={isMy ? 'နေ့စဉ် 60s Trap Quiz စိန်ခေါ်မှု' : 'Daily 60s Trap Quiz'}
              >
                <Zap className="w-3.5 h-3.5 text-[#F0B44C] shrink-0" strokeWidth={2.5} />
                <span className="font-latin text-[#6EE7C8]">60s</span>
              </button>
            )}

            {onOpenTutorial && (
              <button
                type="button"
                data-testid="ow-help-tutorial-btn"
                onClick={() => {
                  playClick();
                  setEmoteWheelOpen(false);
                  if (chatOpen) onToggleChat?.(false);
                  onOpenTutorial();
                }}
                className="h-8 w-8 rounded-xl bg-[#151822]/94 hover:bg-[#1B1E27] sm:backdrop-blur-md border border-[#F0B44C]/55 shadow-lg flex items-center justify-center text-[#F0B44C] shrink-0 cursor-pointer transition active:scale-95"
                title={isMy ? 'ခလုတ်လမ်းညွှန် ပြန်ကြည့်ရန်' : 'Replay Controls Tutorial'}
                aria-label={isMy ? 'ခလုတ်လမ်းညွှန် ပြန်ကြည့်ရန်' : 'Replay Controls Tutorial'}
              >
                <HelpCircle className="w-4 h-4 shrink-0" strokeWidth={2.4} />
              </button>
            )}
          </div>

          {/* Row 2: Single-Line Open-World Multiplayer + KP Gems Boutique + Sky Leaderboard Strip */}
          <div className="pointer-events-auto flex flex-nowrap items-center gap-1 max-w-full">
            {/* Online Status + Real Friends Count + Friend Room Code Pill */}
            <button
              type="button"
              data-testid="online-room-pill"
              onClick={() => {
                playClick();
                if (onlineState.status === 'offline') {
                  onReconnectMultiplayer?.();
                }
                setRoomModalOpen(true);
              }}
              className={`h-7 px-1.5 sm:px-2 rounded-xl bg-[#12141A]/92 hover:bg-[#1B1E27] sm:backdrop-blur-md border shadow-md flex items-center gap-1 text-[10px] font-extrabold font-latin cursor-pointer transition min-w-0 shrink ${
                onlineState.status === 'connected'
                  ? 'border-[#28C295]/55 text-[#D8F5EC]'
                  : onlineState.status === 'connecting'
                    ? 'border-[#F0B44C]/50 text-[#FDE68A]'
                    : 'border-[#E5534B]/55 text-[#FCA5A5]'
              }`}
              title={isMy ? 'သူငယ်ချင်း Room Code နှင့် Live ကစားသူများ ကြည့်ရန်' : 'View live friends & Room Code'}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  onlineState.status === 'connected'
                    ? 'bg-[#28C295]'
                    : onlineState.status === 'connecting'
                      ? 'bg-[#F0B44C] animate-pulse'
                      : 'bg-[#E5534B]'
                }`}
              />
              <Users
                className={`w-3 h-3 shrink-0 ${
                  onlineState.status === 'connected'
                    ? 'text-[#28C295]'
                    : onlineState.status === 'connecting'
                      ? 'text-[#F0B44C]'
                      : 'text-[#E5534B]'
                }`}
                strokeWidth={2.3}
              />
              {onlineState.status === 'connected' ? (
                <span className="shrink-0">
                  {onlineState.realPeerCount > 0
                    ? `${onlineState.realPeerCount + 1} Live`
                    : `${Math.max(1, onlineState.totalVisibleCount)}`}
                </span>
              ) : onlineState.status === 'connecting' ? (
                <span className="shrink-0">...</span>
              ) : (
                <span className="shrink-0">Offline</span>
              )}
              <span className="text-[#6E7485] shrink-0">|</span>
              <span className="text-[#F0B44C] truncate max-w-[74px] sm:max-w-none">{roomCode}</span>
            </button>

            {/* KP Gems & Style Boutique Pill */}
            <button
              type="button"
              data-testid="hud-boutique-pill"
              onClick={() => {
                playClick();
                onOpenBoutique('outfits');
              }}
              className="h-7 px-1.5 sm:px-2 rounded-xl bg-[#12141A]/88 hover:bg-[#1B1E27] sm:backdrop-blur-md border border-[#38BDF8]/45 shadow-md flex items-center gap-1 text-[10px] font-extrabold font-latin text-[#7DD3FC] shrink-0 cursor-pointer transition"
              title={isMy ? 'ကျိုတို ဖက်ရှင်နှင့် Emote ဆိုင် ဖွင့်မည်' : 'Open Style & Emote Boutique'}
            >
              <Gem className="w-3 h-3 text-[#38BDF8] shrink-0" strokeWidth={2.3} />
              <span>{progress.gems.toLocaleString()}</span>
              <span className="text-[#6E7485]">|</span>
              <Shirt className="w-3 h-3 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
            </button>

            {/* Sky-High 100+ Leaderboard Pill */}
            <button
              type="button"
              data-testid="hud-leaderboard-pill"
              onClick={() => {
                playClick();
                onOpenLeaderboard();
              }}
              className="h-7 px-1.5 sm:px-2 rounded-xl bg-[#12141A]/88 hover:bg-[#1B1E27] sm:backdrop-blur-md border border-[#F0B44C]/45 shadow-md flex items-center gap-1 text-[10px] font-extrabold font-latin text-[#F0B44C] shrink-0 cursor-pointer transition"
              title={
                isMy
                  ? `ကျိုတို ထိပ်တန်းစာရင်း (#${myLeaderboardRank}/${totalLeaderboardPlayers})`
                  : `Sky Leaderboard (#${myLeaderboardRank} of ${totalLeaderboardPlayers})`
              }
            >
              <Trophy className="w-3 h-3 shrink-0" strokeWidth={2.3} />
              <span>#{myLeaderboardRank}</span>
            </button>
          </div>
        </div>
      )}

      {/* Town 0 Quick-Action v22 Strip + South Road Open-World Pill + JLPT Campus Directory + View Distance */}
      {showSouthInvitePill && (
        <div className="fixed top-[60px] left-2.5 z-25 flex flex-col items-start gap-1.5 pointer-events-none no-print max-w-[calc(100vw-96px)]">
          {/* Row 1 (v22 Featured): Glowing Emerald-Gold 60s Trap Quiz + Study Hub Reopen Pill */}
          {(onOpenDailyQuiz || onOpenQuickGoal) && (
            <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
              {onOpenDailyQuiz && (
                <button
                  type="button"
                  data-testid="hud-daily-quiz-btn"
                  onClick={() => {
                    playClick();
                    setCampusDirOpen(false);
                    onOpenDailyQuiz();
                  }}
                  className="h-9 px-3 rounded-2xl bg-gradient-to-r from-[#132E26]/96 via-[#172822]/96 to-[#2C2211]/96 hover:brightness-110 active:scale-95 sm:backdrop-blur-md border border-[#28C295]/70 shadow-[0_0_18px_rgba(40,194,149,0.32),0_4px_12px_rgba(0,0,0,0.45)] flex items-center gap-1.5 cursor-pointer transition"
                  title={isMy ? 'နေ့စဉ် 60s Trap Quiz (အကောင့်မလို)' : 'Daily 60s Trap Quiz (No Login)'}
                >
                  <Zap className="w-3.5 h-3.5 text-[#F0B44C] shrink-0" strokeWidth={2.5} />
                  <span
                    className={`text-[11px] font-extrabold text-[#F5F2EC] whitespace-nowrap ${
                      isMy ? 'font-my-heading' : 'font-latin'
                    }`}
                  >
                    {isMy ? 'နေ့စဉ် 60s Quiz' : '60s Quiz'}
                  </span>
                </button>
              )}

              {onOpenQuickGoal && (
                <button
                  type="button"
                  data-testid="hud-study-hub-btn"
                  onClick={() => {
                    playClick();
                    setCampusDirOpen(false);
                    onOpenQuickGoal();
                  }}
                  className="h-9 px-2.5 rounded-2xl bg-[#161A26]/94 hover:bg-[#1F2434] active:scale-95 sm:backdrop-blur-md border border-[#F0B44C]/45 shadow-lg flex items-center gap-1.5 cursor-pointer transition"
                  title={isMy ? 'လေ့လာရန် ပန်းတိုင်ရွေးချယ်မှု ပြန်ဖွင့်မည်' : 'Open Study Goal Hub'}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
                  <span
                    className={`text-[11px] font-bold text-[#F5F2EC] whitespace-nowrap ${
                      isMy ? 'font-my-heading' : 'font-latin'
                    }`}
                  >
                    {isMy ? 'လေ့လာရန်' : 'Study Hub'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Row 2: Open World South + Town 0 JLPT N5-N1 Campus Directory */}
          <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              data-testid="explore-openworld-btn"
              onClick={() => {
                playClick();
                setCampusDirOpen(false);
                onWalkSouthToOpenWorld?.();
              }}
              className="h-8 px-2.5 rounded-xl bg-[#132A23]/92 hover:bg-[#193A30] sm:backdrop-blur-md border border-[#28C295]/50 shadow-lg flex items-center gap-1.5 cursor-pointer transition"
            >
              <Compass className="w-3.5 h-3.5 text-[#28C295] shrink-0" strokeWidth={2.3} />
              <span className={`text-[10.5px] font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                {isMy ? 'တောင်ဘက် မြို့ကြီး' : 'Open World'}
              </span>
              <ArrowDown className="w-3 h-3 text-[#F0B44C] shrink-0" strokeWidth={2.5} />
            </button>

            <button
              type="button"
              data-testid="town0-jlpt-campus-btn"
              onClick={() => {
                playClick();
                setCampusDirOpen((prev) => !prev);
              }}
              className={`h-8 px-2.5 rounded-xl sm:backdrop-blur-md border shadow-lg flex items-center gap-1.5 cursor-pointer transition ${
                campusDirOpen
                  ? 'bg-[#F0B44C] text-[#1A1305] border-[#FFE09E]'
                  : 'bg-[#1A1624]/94 hover:bg-[#231E32] text-[#F5F2EC] border-[#F0B44C]/55'
              }`}
            >
              <GraduationCap
                className={`w-3.5 h-3.5 shrink-0 ${campusDirOpen ? 'text-[#1A1305]' : 'text-[#F0B44C]'}`}
                strokeWidth={2.3}
              />
              <span className={`text-[10.5px] font-bold ${isMy ? 'font-my-heading' : 'font-latin'}`}>
                {isMy ? 'JLPT တက္ကသိုလ်' : 'JLPT Campus'}
              </span>
            </button>
          </div>

          {/* 5-Building Town 0 Work-Visa University Campus Directory & Quick-Walk Warp */}
          {campusDirOpen && (
            <div
              data-testid="town0-jlpt-directory-panel"
              className="pointer-events-auto w-[min(324px,calc(100vw-24px))] rounded-2xl bg-[#141722]/96 sm:backdrop-blur-xl border border-[#F0B44C]/40 p-2.5 shadow-2xl space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <div className={`text-[11px] font-extrabold text-[#F0B44C] truncate ${isMy ? 'font-my-heading' : ''}`}>
                    {isMy ? 'JLPT N5–N1 ဂျပန်အလုပ်အကိုင် တက္ကသိုလ်' : 'Town 0 JLPT N5-N1 Campus'}
                  </div>
                  <div className={`text-[10px] text-[#A1A6B4] truncate ${isMy ? 'font-my-body' : ''}`}>
                    {isMy ? 'N5 မှစပြီး အဆင့်ဆင့် လေ့လာပါ — ထဲဝင်မယ် သို့မဟုတ် ချက်ချင်းစသင်ပါ' : 'Start at N5 and progress to N1 — enter any 3D hall or start lessons'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setCampusDirOpen(false);
                  }}
                  aria-label="Close JLPT Campus Directory"
                  className="w-6 h-6 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2.3} />
                </button>
              </div>

              <div className="space-y-1">
                {TOWN0_JLPT_BUILDINGS.map((b) => {
                  const owned = hasTrackAccess(student, b.trackCode);
                  return (
                    <div
                      key={b.id}
                      className="rounded-xl bg-[#0D0F16]/90 border border-white/8 px-2 py-1.5 flex items-center gap-2"
                    >
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-extrabold font-latin text-[#111520] shrink-0"
                        style={{ backgroundColor: b.accentHex }}
                      >
                        {b.level}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-jp text-[11px] font-bold text-[#F5F2EC] truncate">
                            {b.nameJa}
                          </span>
                          {b.level === 'N5' ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold font-latin shrink-0 bg-[#28C295]/28 text-[#6EE7C8] border border-[#28C295]/50">
                              STEP 1 · START
                            </span>
                          ) : (
                            <span
                              className={`px-1 py-0.2 rounded text-[9px] font-extrabold font-latin shrink-0 ${
                                owned
                                  ? 'bg-[#28C295]/22 text-[#6EE7C8]'
                                  : 'bg-[#F0B44C]/18 text-[#F0B44C]'
                              }`}
                            >
                              {owned ? 'UNLOCKED' : 'FREE'}
                            </span>
                          )}
                        </div>
                        <div className={`text-[10px] text-[#A1A6B4] truncate ${isMy ? 'font-my-body' : ''}`}>
                          {b.subtitleMy}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`campus-walk-${b.level}`}
                          onClick={() => {
                            playClick();
                            setCampusDirOpen(false);
                            onWalkToJlptBuilding?.(b.level);
                          }}
                          className="h-7 px-2 rounded-lg bg-[#242836] hover:bg-[#31374A] text-[10px] font-bold text-[#F5F2EC] cursor-pointer transition"
                          title={isMy ? 'အဆောက်အဦရှေ့သို့ လမ်းလျှောက်သွားမယ်' : 'Fast-walk to entrance'}
                        >
                          <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                            {isMy ? 'သွား' : 'Walk'}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid={`campus-study-${b.level}`}
                          onClick={() => {
                            playClick();
                            setCampusDirOpen(false);
                            onOpenJlptAcademy?.(b.level, 'overview');
                          }}
                          className="h-7 px-2 rounded-lg text-[10px] font-extrabold text-[#111520] cursor-pointer transition"
                          style={{ backgroundColor: b.accentHex }}
                          title={isMy ? 'JLPT သင်ခန်းစာ စတင်မယ်' : 'Start JLPT Lesson'}
                        >
                          <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                            {isMy ? 'စသင်မယ်' : 'Learn'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="campus-placement-btn"
                onClick={() => {
                  playClick();
                  setCampusDirOpen(false);
                  onOpenJlptAcademy?.('N5', 'placement');
                }}
                className="w-full h-8 rounded-xl bg-[#132A23] hover:bg-[#193A30] border border-[#28C295]/45 text-[11px] font-bold text-[#6EE7C8] flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? '၅ မိနစ် JLPT အဆင့်စစ်ဆေးမယ် (Placement Test)' : '5-Min Adaptive Placement Test'}
                </span>
              </button>
            </div>
          )}

          {!showOpenWorldControls && !campusDirOpen && (
            <div className="pointer-events-auto">{renderGraphicsCycleButton(true)}</div>
          )}
        </div>
      )}

      {/* Town 0 JLPT Campus Building Doorway Entry Prompt */}
      {!inOpenWorld && !activeInterior && !anyModalOpen && nearbyJlptDoor && (
        <div
          data-testid="jlpt-door-prompt"
          data-jlpt-level={nearbyJlptDoor.level}
          className="fixed bottom-[98px] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[396px] no-print"
        >
          <div
            className="rounded-[24px] bg-[#161923]/96 sm:backdrop-blur-md border-2 p-4 shadow-2xl space-y-3"
            style={{
              borderColor:
                nearbyJlptDoor.level === 'N5' ? '#28C295DD' : `${nearbyJlptDoor.accentHex}CC`,
            }}
          >
            {nearbyJlptDoor.level === 'N5' && (
              <div
                data-testid="jlpt-door-start-here-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#28C295]/20 border border-[#28C295]/65 text-[11px] font-extrabold text-[#6EE7C8]"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                  {isMy ? 'START HERE · 0% မှစမယ်' : 'START HERE · Begin from 0%'}
                </span>
              </div>
            )}

            <div className="flex items-start gap-3">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-sm font-extrabold font-latin text-[#111520] shrink-0 shadow-md"
                style={{ backgroundColor: nearbyJlptDoor.accentHex }}
              >
                {nearbyJlptDoor.level}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`text-sm sm:text-base font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
                    {isMy ? nearbyJlptDoor.nameMy : nearbyJlptDoor.nameJa}
                  </h3>
                  <span
                    className="font-jp text-xs font-bold shrink-0"
                    style={{ color: nearbyJlptDoor.accentHex }}
                  >
                    {nearbyJlptDoor.nameJa}
                  </span>
                </div>
                <p className={`text-xs text-[#A1A6B4] mt-0.5 line-clamp-2 ${isMy ? 'font-my-body' : ''}`}>
                  {nearbyJlptDoor.subtitleMy}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="enter-jlpt-door-btn"
                onClick={() => {
                  playClick();
                  onEnterJlptBuilding?.(nearbyJlptDoor.level);
                }}
                className="btn-tactile btn-jade flex-1 min-h-[48px] px-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <DoorOpen className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'ထဲဝင်မယ် (Enter)' : 'Enter'}
                </span>
              </button>
              <button
                type="button"
                data-testid="open-jlpt-modal-from-door-btn"
                onClick={() => {
                  playClick();
                  onOpenJlptAcademy?.(nearbyJlptDoor.level, 'overview');
                }}
                className="min-h-[48px] px-3.5 rounded-2xl bg-[#242836] hover:bg-[#2E3446] border border-[#28C295]/50 text-xs sm:text-sm font-bold text-[#6EE7C8] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
              >
                <Play className="w-4 h-4 fill-current shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                  {isMy ? 'သင်ခန်းစာ (Learn)' : 'Learn'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          2. TOWN ARRIVAL CINEMATIC BANNER (3.2s transient)
         ==================================================================== */}
      {townArrivalBanner && !worldBoundaryToast && !liveEvent && !activeInterior && !anyModalOpen && (
        <div className="fixed top-[148px] left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[90vw] no-print">
          <div className="kp-toast-in px-4 py-2 rounded-2xl bg-[#12141A]/92 border border-[#F0B44C]/45 shadow-2xl sm:backdrop-blur-md text-center">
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
          2B. WORLD BOUNDARY DIEGETIC SIGNBOARD TOAST (4.2s non-blocking)
         ==================================================================== */}
      {worldBoundaryToast && !activeInterior && !anyModalOpen && (() => {
        const edgeInfo = WORLD_EDGE_INFO[worldBoundaryToast];
        return (
          <div
            data-testid="world-boundary-toast"
            data-edge={worldBoundaryToast}
            className={`fixed left-1/2 -translate-x-1/2 z-35 pointer-events-none w-[calc(100%-24px)] max-w-[400px] no-print ${
              liveEvent ? 'top-[220px]' : 'top-[148px]'
            }`}
          >
            <div
              className="kp-toast-in rounded-2xl bg-[#12141A]/95 sm:backdrop-blur-md border-2 px-3.5 py-2.5 shadow-2xl flex items-start gap-2.5"
              style={{ borderColor: `${edgeInfo.accentHex}AA` }}
            >
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  backgroundColor: `${edgeInfo.accentHex}24`,
                  color: edgeInfo.accentHex,
                }}
              >
                {worldBoundaryToast === 'south' ? (
                  <AlertTriangle className="w-4 h-4" strokeWidth={2.3} />
                ) : (
                  <Compass className="w-4 h-4" strokeWidth={2.3} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="font-jp text-[11px] font-bold leading-snug"
                  style={{ color: edgeInfo.accentHex }}
                >
                  {edgeInfo.titleJp}
                </div>
                <div
                  className={`text-xs font-bold text-[#F5F2EC] leading-snug mt-0.5 ${
                    isMy ? 'font-my-heading' : ''
                  }`}
                >
                  {isMy ? edgeInfo.titleMy : edgeInfo.titleEn}
                </div>
                <p
                  className={`text-[11px] text-[#B8BECB] leading-relaxed mt-0.5 ${
                    isMy ? 'font-my-body' : ''
                  }`}
                >
                  {isMy ? edgeInfo.descMy : edgeInfo.descEn}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          3. SUDDEN POP-UP WORLD EVENT LIVE ALERT BANNER & COMPASS
         ==================================================================== */}
      {liveEvent && !activeInterior && !anyModalOpen && (
        <div
          data-testid="popup-event-banner"
          className="fixed top-[148px] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[360px] pointer-events-auto no-print"
        >
          <div className="rounded-2xl bg-[#1B1E27]/95 sm:backdrop-blur-md border border-[#E5534B]/70 shadow-2xl px-3 py-2.5 flex items-center gap-2.5">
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
          3B. INCOMING REAL PvP 1v1 DUEL INVITE BANNER
         ==================================================================== */}
      {incomingDuelInvite && !anyModalOpen && (
        <div
          data-testid="incoming-duel-banner"
          className="fixed top-[146px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[360px] pointer-events-auto no-print"
        >
          <div className="rounded-2xl bg-[#1B1E27]/96 sm:backdrop-blur-md border-2 border-[#F0B44C] shadow-2xl px-3.5 py-2.5 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0B44C]/20 text-[#F0B44C] flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5" strokeWidth={2.3} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-extrabold font-latin text-[#F0B44C] uppercase">
                1v1 SSW DUEL INVITE
              </div>
              <p className={`text-xs font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
                {incomingDuelInvite.fromName} (LV {incomingDuelInvite.fromLevel})
              </p>
            </div>
            <button
              type="button"
              data-testid="accept-duel-invite-btn"
              onClick={() => {
                playClick();
                onAcceptIncomingDuel?.();
              }}
              className="h-8 px-3 rounded-xl bg-[#28C295] hover:bg-[#32d4a5] text-[#071C15] text-xs font-extrabold cursor-pointer shrink-0"
            >
              {isMy ? 'လက်ခံ' : 'Accept'}
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                onDismissIncomingDuel?.();
              }}
              className="w-7 h-7 rounded-full bg-[#242836] text-[#A1A6B4] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Decline duel"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2.3} />
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          3C. LIVE MULTIPLAYER CHAT DRAWER (ANCHORED CLEANLY ABOVE JOYSTICK & ACTION ROW)
         ==================================================================== */}
      {chatOpen && inOpenWorld && !activeInterior && !anyModalOpen && (
        <div
          data-testid="live-chat-drawer"
          className="fixed inset-x-3 bottom-[220px] sm:inset-x-auto sm:right-3 sm:bottom-[208px] sm:w-[340px] z-35 pointer-events-auto rounded-2xl bg-[#151822]/96 sm:backdrop-blur-md border border-[#28C295]/50 p-2.5 shadow-2xl space-y-2 no-print"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <MessageSquare className="w-3.5 h-3.5 text-[#28C295] shrink-0" strokeWidth={2.4} />
              <span className={`text-[11px] font-extrabold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : 'font-latin'}`}>
                Live Chat (3D Bubble)
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#28C295]/18 text-[#6EE7C8] text-[9px] font-extrabold font-latin shrink-0">
                {roomCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playClick();
                onToggleChat?.(false);
              }}
              aria-label="Close live chat"
              className="w-6 h-6 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2.3} />
            </button>
          </div>

          {/* Compact Scrollable Mini Feed (keeps upper 3D scene & 3D chat bubbles clearly visible!) */}
          <div className="rounded-xl bg-[#0D0F14]/95 border border-white/8 p-2 max-h-[96px] sm:max-h-[124px] min-h-[54px] overflow-y-auto space-y-1.5">
            {chatMessages.length === 0 ? (
              <p className={`text-[11px] text-[#8E95A6] text-center py-2.5 px-2 leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
                {isMy
                  ? 'စာပို့လိုက်ရင် ခေါင်းပေါ်မှာ 3D Chat Bubble ပေါ်ပြီး သူငယ်ချင်းတွေ မြင်ရပါမယ်!'
                  : 'Send a message to show a 3D chat bubble above your head!'}
              </p>
            ) : (
              chatMessages.map((m, idx) => (
                <div
                  key={`${m.id}_${m.ts}_${idx}`}
                  data-testid="live-chat-msg"
                  data-is-self={m.isSelf ? 'true' : 'false'}
                  className={`rounded-lg px-2 py-1 text-[11px] leading-snug border break-words ${
                    m.isSelf
                      ? 'bg-[#241E12]/90 border-[#F0B44C]/35 text-[#F5F2EC]'
                      : 'bg-[#10241E]/90 border-[#28C295]/35 text-[#E8F8F2]'
                  }`}
                >
                  <span
                    className={`font-extrabold mr-1.5 ${
                      m.isSelf ? 'text-[#F0B44C]' : 'text-[#28C295]'
                    }`}
                  >
                    {m.name}:
                  </span>
                  <span className="font-my-body">{m.text}</span>
                </div>
              ))
            )}
            <div ref={chatFeedEndRef} />
          </div>

          {/* 1-Tap Quick Chat Chips */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_CHAT_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  playClick();
                  onSendChat?.(chip);
                }}
                className="whitespace-nowrap px-2 py-1 rounded-full bg-[#242836] hover:bg-[#2E3342] border border-white/12 text-[10px] font-bold text-[#F5F2EC] font-my-body cursor-pointer shrink-0 transition active:scale-95"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Text Input + Send Button */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = chatDraft.trim();
              if (!trimmed) return;
              playClick();
              onSendChat?.(trimmed);
              setChatDraft('');
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              data-testid="live-chat-input"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                  onToggleChat?.(false);
                }
              }}
              maxLength={120}
              placeholder={isMy ? 'စာတိုရိုက်ပါ... (3D Bubble)' : 'Type a chat message...'}
              className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-[#0D0F14] border border-white/14 text-xs text-[#F5F2EC] placeholder:text-[#7E8596] font-my-body focus:outline-none focus:border-[#28C295]"
            />
            <button
              type="submit"
              data-testid="live-chat-send-btn"
              disabled={!chatDraft.trim()}
              aria-label="Send chat message"
              className="h-9 px-3 rounded-xl bg-[#28C295] hover:bg-[#32d4a5] disabled:opacity-45 disabled:cursor-not-allowed text-[#071C15] text-xs font-extrabold flex items-center justify-center gap-1 shrink-0 cursor-pointer transition active:scale-95"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={2.4} />
            </button>
          </form>
        </div>
      )}

      {/* ====================================================================
          4. COMPACT RIGHT-SIDE GTA ACTION CLUSTER (NEVER OVERLAPS LEFT JOYSTICK)
         ==================================================================== */}
      {(showOpenWorldControls ||
        Boolean(nearbyLandmark) ||
        nearbyBoutique ||
        nearbyLeaderboard ||
        Boolean(nearbyJoinableDance) ||
        Boolean(nearbySocialTarget)) &&
        !anyModalOpen && (
        <div
          data-testid="gta-action-controls"
          className="fixed right-3 bottom-[96px] z-30 flex flex-col items-end gap-2 pointer-events-none no-print"
        >
          {/* Emote Wheel Popover Drawer (1-tap Owned Free/Coin/Legendary Emotes) */}
          {emoteWheelOpen && !chatOpen && inOpenWorld && !activeInterior && (
            <div
              data-testid="emote-wheel-drawer"
              className="pointer-events-auto w-[252px] sm:w-[292px] rounded-2xl bg-[#141720]/96 sm:backdrop-blur-xl border border-white/15 p-2.5 shadow-2xl space-y-2"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <span className={`text-[11px] font-bold text-[#F0B44C] ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? 'Emote ရွေးချယ်ရန်' : 'Quick Emote Wheel'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setEmoteWheelOpen(false);
                    onOpenBoutique('emotes');
                  }}
                  className="text-[10px] font-bold text-[#38BDF8] hover:underline cursor-pointer"
                >
                  {isMy ? '+ ဆိုင်ကြည့်' : '+ More'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-[188px] overflow-y-auto pr-0.5">
                {ownedEmoteList.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    data-testid={`emote-wheel-item-${em.id}`}
                    onClick={() => {
                      playClick();
                      setEmoteWheelOpen(false);
                      onTriggerEmote(em.id);
                    }}
                    className={`px-2 py-1.5 rounded-xl text-left border transition cursor-pointer flex items-center gap-1.5 ${
                      em.vfx !== 'none'
                        ? 'bg-gradient-to-r from-[#281A24] to-[#1D2233] border-[#F0B44C]/50 hover:border-[#F0B44C]'
                        : 'bg-[#1D212D] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: em.accentHex }}
                    />
                    <span className={`text-[10px] font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
                      {isMy ? em.nameMy : em.nameEn}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1-Tap 1v1 SSW Battle Pill for Nearby Real Players & Fake Player NPCs */}
          {nearbySocialTarget && inOpenWorld && !activeInterior && !chatOpen && (
            <button
              type="button"
              data-testid="nearby-duel-pill"
              data-target-id={nearbySocialTarget.target.id}
              data-is-companion={nearbySocialTarget.target.isCompanion ? 'true' : 'false'}
              onClick={() => {
                playClick();
                onChallengeNearbySocial?.(nearbySocialTarget.target);
              }}
              className="pointer-events-auto max-w-[232px] sm:max-w-[288px] rounded-2xl bg-[#221C10]/96 hover:bg-[#2E2514] sm:backdrop-blur-md border-2 border-[#F0B44C] px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95"
            >
              <div className="w-8 h-8 rounded-xl bg-[#F0B44C]/22 text-[#F0B44C] flex items-center justify-center shrink-0">
                <Swords className="w-4 h-4" strokeWidth={2.4} />
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-extrabold text-[#F5F2EC] leading-tight truncate ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy
                    ? `1v1 စိန်ခေါ် • ${nearbySocialTarget.target.name}`
                    : `1v1 Duel • ${nearbySocialTarget.target.name}`}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-bold font-latin">
                  {!nearbySocialTarget.target.isCompanion ? (
                    <span className="px-1.5 py-0.2 rounded bg-[#28C295]/22 text-[#6EE7C8] font-extrabold">
                      LIVE
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.2 rounded bg-[#F0B44C]/22 text-[#F0B44C] font-extrabold">
                      LV {nearbySocialTarget.target.level}
                    </span>
                  )}
                  <span className="text-[#D8DCE6] truncate">
                    {Math.max(1, Math.round(nearbySocialTarget.distanceMeters))}m • SSW Quiz
                  </span>
                </div>
              </div>
            </button>
          )}

          {/* Contextual Prompt: Join Nearby Neon Boombox Dance */}
          {nearbyJoinableDance && inOpenWorld && !activeInterior && !chatOpen && (
            <button
              type="button"
              data-testid="join-dance-pill"
              onClick={() => {
                playClick();
                onJoinDance();
              }}
              className="pointer-events-auto max-w-[220px] sm:max-w-[270px] rounded-2xl bg-[#131F2C]/96 hover:bg-[#192B3D] sm:backdrop-blur-md border-2 border-[#00F0FF] px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95"
            >
              <div className="w-8 h-8 rounded-xl bg-[#00F0FF]/20 text-[#00F0FF] flex items-center justify-center shrink-0">
                <Music className="w-4 h-4" strokeWidth={2.4} />
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-extrabold text-[#67E8F9] leading-tight truncate ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? 'အတူကမည်! (Join Dance)' : 'Join Dance!'}
                </div>
                <div className="text-[10px] text-[#D8DCE6] truncate mt-0.5">
                  {nearbyJoinableDance.hostName}
                </div>
              </div>
            </button>
          )}

          {/* Contextual Prompt: Enter Town 1 Style & Emote Boutique */}
          {nearbyBoutique && inOpenWorld && !activeInterior && !chatOpen && (
            <button
              type="button"
              data-testid="enter-boutique-pill"
              onClick={() => {
                playClick();
                onOpenBoutique('outfits');
              }}
              className="pointer-events-auto max-w-[220px] sm:max-w-[270px] rounded-2xl bg-[#221923]/96 hover:bg-[#2C202E] sm:backdrop-blur-md border-2 border-[#E64860] px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95"
            >
              <div className="w-8 h-8 rounded-xl bg-[#E64860]/22 text-[#FF8FB8] flex items-center justify-center shrink-0">
                <Shirt className="w-4 h-4" strokeWidth={2.3} />
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-extrabold text-[#F5F2EC] leading-tight truncate ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? 'ဖက်ရှင်နှင့် Emote ဆိုင်' : 'Style & Emote Boutique'}
                </div>
                <div className={`text-[10px] text-[#F0B44C] truncate mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? '3D အစမ်းဝတ်ကြည့်ရန် နှိပ်ပါ' : 'Live 3D Try-On & Legendary Auras'}
                </div>
              </div>
            </button>
          )}

          {/* Contextual Prompt: Open Town 1 36m Sky-High Leaderboard */}
          {nearbyLeaderboard && inOpenWorld && !activeInterior && !chatOpen && (
            <button
              type="button"
              data-testid="open-leaderboard-pill"
              onClick={() => {
                playClick();
                onOpenLeaderboard();
              }}
              className="pointer-events-auto max-w-[220px] sm:max-w-[270px] rounded-2xl bg-[#1F1C14]/96 hover:bg-[#2A251A] sm:backdrop-blur-md border-2 border-[#F0B44C] px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95"
            >
              <div className="w-8 h-8 rounded-xl bg-[#F0B44C]/22 text-[#F0B44C] flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4" strokeWidth={2.3} />
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-extrabold text-[#F0B44C] leading-tight truncate ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? 'ထိပ်တန်းစာရင်း (112+)' : 'Sky Leaderboard (112+)'}
                </div>
                <div className="text-[10px] text-[#D8DCE6] font-latin truncate mt-0.5">
                  {isMy ? `သင့်အဆင့် #${myLeaderboardRank}` : `Your Rank #${myLeaderboardRank}`}
                </div>
              </div>
            </button>
          )}
          {/* Discovery Sightseeing Landmark Prompt Pill */}
          {nearbyLandmark && !activeInterior && !chatOpen && (() => {
            const stampCollected = Boolean(progress.collectedLandmarks[nearbyLandmark.id]);
            const borderHex = stampCollected ? '#28C295' : nearbyLandmark.accentHex;
            return (
              <button
                type="button"
                data-testid="discovery-landmark-pill"
                data-landmark-id={nearbyLandmark.id}
                data-collected={stampCollected ? 'true' : 'false'}
                onClick={() => {
                  playClick();
                  onOpenLandmark(nearbyLandmark);
                }}
                className="pointer-events-auto max-w-[210px] sm:max-w-[270px] rounded-2xl bg-[#1B1E27]/95 hover:bg-[#242836] sm:backdrop-blur-md border-2 px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95"
                style={{ borderColor: borderHex }}
              >
                <div
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${borderHex}26`,
                    color: borderHex,
                  }}
                >
                  {stampCollected ? (
                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.4} />
                  ) : (
                    <Stamp className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.3} />
                  )}
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-extrabold leading-tight truncate ${
                      stampCollected ? 'text-[#28C295]' : 'text-[#F0B44C]'
                    } ${isMy ? 'font-my-heading' : ''}`}
                  >
                    {stampCollected
                      ? isMy
                        ? 'တံဆိပ်တုံးရပြီး'
                        : 'Stamp Collected'
                      : isMy
                        ? `တံဆိပ်တုံးယူမည် +${nearbyLandmark.xpReward} XP`
                        : `Collect Stamp +${nearbyLandmark.xpReward} XP`}
                  </div>
                  <div
                    className={`text-[10px] text-[#D8DCE6] truncate mt-0.5 ${
                      isMy ? 'font-my-body' : ''
                    }`}
                  >
                    {isMy ? nearbyLandmark.nameMy : nearbyLandmark.nameEn}
                  </div>
                </div>
              </button>
            );
          })()}

          {/* Single Contextual Action Button (Door / NPC / Stairs / Exit / Live Event — JLPT Main Learning Spot renders center-bottom!) */}
          {showOpenWorldControls && contextualAction && contextualAction.kind !== 'jlpt_station' && !chatOpen && (
            <button
              type="button"
              data-testid={`ctx-action-${contextualAction.kind}`}
              onClick={() => {
                playClick();
                contextualAction.onClick();
              }}
              className="pointer-events-auto max-w-[216px] sm:max-w-[272px] rounded-2xl bg-[#1B1E27]/95 hover:bg-[#242836] sm:backdrop-blur-md border-2 px-3 py-2 shadow-2xl flex items-center gap-2 text-left cursor-pointer transition active:scale-95"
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

          {/* Slim Utility Row: Live Chat + Emote Wheel (Towns 1-5) + View Distance / Graphics Quality Cycle Pill */}
          {showOpenWorldControls && !activeInterior && (
            <div className="pointer-events-auto flex items-center gap-1.5">
              {inOpenWorld && (
                <>
                  <button
                    type="button"
                    data-testid="live-chat-btn"
                    onClick={() => {
                      playClick();
                      setEmoteWheelOpen(false);
                      onToggleChat?.(!chatOpen);
                    }}
                    className={`relative h-8 px-2 sm:h-9 sm:px-3 rounded-xl sm:backdrop-blur-md border shadow-lg flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition active:scale-95 ${
                      chatOpen
                        ? 'bg-[#28C295] text-[#071C15] border-[#6EE7C8]'
                        : 'bg-[#151822]/92 hover:bg-[#1B1E27] text-[#F5F2EC] border-[#28C295]/45'
                    }`}
                    title={isMy ? 'Live Chat စကားပြောမည် (3D Bubble)' : 'Open Live Chat (3D Bubble)'}
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                    <span className="font-latin">Chat</span>
                    {unreadChatCount > 0 && !chatOpen && (
                      <span
                        data-testid="live-chat-unread-badge"
                        className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#28C295] text-[#071C15] text-[10px] font-extrabold font-latin flex items-center justify-center ring-2 ring-[#12141A] shadow-md"
                      >
                        {unreadChatCount > 9 ? '9+' : unreadChatCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="emote-wheel-btn"
                    onClick={() => {
                      playClick();
                      if (chatOpen) onToggleChat?.(false);
                      setEmoteWheelOpen((open) => !open);
                    }}
                    className={`h-8 px-2 sm:h-9 sm:px-3 rounded-xl sm:backdrop-blur-md border shadow-lg flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition active:scale-95 ${
                      emoteWheelOpen
                        ? 'bg-[#F0B44C] text-[#1A1305] border-[#FFE09E]'
                        : 'bg-[#12141A]/86 hover:bg-[#1B1E27] text-[#F5F2EC] border-[#F0B44C]/40'
                    }`}
                    title={isMy ? 'Emote ဟန်ပန်များ ပြသမည်' : 'Open Quick Emote Wheel'}
                  >
                    <Smile className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                    <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                      {isMy ? 'Emote' : 'Emotes'}
                    </span>
                  </button>
                </>
              )}
              {renderGraphicsCycleButton(false)}
            </div>
          )}

          {/* Compact Utility Pill Row: Sprint/Bike, Camera Angle, Bus Fast-Travel Map */}
          {showOpenWorldControls && (
            <div className="pointer-events-auto flex items-center gap-1.5">
              {!activeInterior && (
                <button
                  type="button"
                  data-testid="speed-toggle-btn"
                  onClick={() => {
                    playClick();
                    onCycleSpeedMode();
                  }}
                  className={`h-10 px-2.5 sm:h-11 sm:px-3 rounded-2xl sm:backdrop-blur-md border shadow-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer transition active:scale-95 ${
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
                className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-[#12141A]/88 hover:bg-[#1B1E27] sm:backdrop-blur-md border border-white/12 text-[#F5F2EC] shadow-xl flex items-center justify-center cursor-pointer transition active:scale-95"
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
                className="h-10 px-2.5 sm:h-11 sm:px-3 rounded-2xl bg-[#12141A]/88 hover:bg-[#1B1E27] sm:backdrop-blur-md border border-[#38BDF8]/40 text-[#F5F2EC] shadow-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer transition active:scale-95"
                title={isMy ? 'ဘတ်စ်ကားမြေပုံ (မြို့ ၆ မြို့)' : 'Kyoto 6-Town Bus Map'}
              >
                <Bus className="w-4 h-4 text-[#38BDF8] shrink-0" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'မြေပုံ' : 'Bus'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Center-Bottom Floating Action Pill when standing on/near the JLPT Main Learning Spot */}
      {showOpenWorldControls &&
        !anyModalOpen &&
        !chatOpen &&
        contextualAction?.kind === 'jlpt_station' && (
          <div className="fixed bottom-[44px] sm:bottom-[54px] left-1/2 -translate-x-1/2 z-[35] pointer-events-auto no-print max-w-[calc(100vw-24px)]">
            <button
              type="button"
              data-testid="ctx-action-jlpt_station"
              data-jlpt-skill={contextualAction.jlptSkill}
              onClick={() => {
                playClick();
                contextualAction.onClick();
              }}
              className="h-[46px] px-5 rounded-full bg-[#28C295] hover:bg-[#31D3A4] active:translate-y-[1px] border-2 border-[#FFE499] border-b-[4px] border-b-[#137457] text-[#051F17] shadow-[0_8px_28px_rgba(40,194,149,0.48)] flex items-center gap-2 cursor-pointer transition whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" strokeWidth={2.5} />
              <span className={`text-xs sm:text-sm font-extrabold ${isMy ? 'font-my-heading' : 'font-latin'}`}>
                {contextualAction.label}
              </span>
            </button>
          </div>
        )}

      {/* Subtle Bottom Swipe-Orbit Helper Strip in Open World / Interior */}
      {showOpenWorldControls && !anyModalOpen && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none no-print max-w-[92vw]">
          <div className="px-3.5 py-1.5 rounded-full bg-[#12141A]/78 sm:backdrop-blur-md border border-white/10 text-[10px] sm:text-[11px] text-[#D8DCE6] whitespace-nowrap shadow-md">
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/68 sm:backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 sm:backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 sm:backdrop-blur-sm p-3 sm:p-4 safe-bottom no-print"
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
          7B. SIGHTSEEING DISCOVERY LANDMARK STAMP MODAL
         ==================================================================== */}
      {activeLandmark && (() => {
        const isCollected = Boolean(progress.collectedLandmarks[activeLandmark.id]);
        const landmarkTown = TOWN_MAP[activeLandmark.townId];
        const spokenJapanese = activeLandmark.vocabJp.replace(/（[^）]*）/g, '').trim() || activeLandmark.vocabJp;
        return (
          <div
            data-testid="discovery-landmark-modal"
            data-landmark-id={activeLandmark.id}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 sm:backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                stopOpenWorldVoice();
                onCloseLandmark();
              }
            }}
          >
            <div
              className="feedback-drawer-enter w-full max-w-md max-h-[88vh] overflow-y-auto rounded-[26px] bg-[#1B1E27]/98 border-2 p-4 sm:p-5 shadow-2xl space-y-3.5"
              style={{ borderColor: activeLandmark.accentHex }}
            >
              {/* Landmark Header */}
              <div className="flex items-start gap-3">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: `${activeLandmark.accentHex}22`,
                    borderColor: `${activeLandmark.accentHex}55`,
                    color: activeLandmark.accentHex,
                  }}
                >
                  <Stamp className="w-6 h-6" strokeWidth={2.2} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold font-latin uppercase"
                        style={{
                          backgroundColor: `${activeLandmark.accentHex}24`,
                          color: activeLandmark.accentHex,
                        }}
                      >
                        <Award className="w-3 h-3" strokeWidth={2.4} />
                        STAMP {collectedLandmarkCount}/{DISCOVERY_LANDMARKS.length}
                      </span>
                      {isCollected && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#28C295]/20 text-[#28C295] text-[10px] font-extrabold">
                          <CheckCircle2 className="w-3 h-3" strokeWidth={2.4} />
                          <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                            {isMy ? 'ရပြီး' : 'COLLECTED'}
                          </span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopOpenWorldVoice();
                        playClick();
                        onCloseLandmark();
                      }}
                      className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Close sightseeing stamp modal"
                    >
                      <X className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                  <h3
                    className={`text-base font-bold text-[#F5F2EC] mt-1 leading-snug ${
                      isMy ? 'font-my-heading' : ''
                    }`}
                  >
                    {isMy ? activeLandmark.nameMy : activeLandmark.nameEn}
                  </h3>
                  <div className="flex items-center gap-2 text-xs mt-0.5">
                    <span className="font-jp font-bold text-[#F0B44C]">{activeLandmark.nameJp}</span>
                    <span className="text-[#6E7485]">|</span>
                    <span className={`text-[11px] text-[#A1A6B4] truncate ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? landmarkTown.nameMy : landmarkTown.nameEn}
                    </span>
                  </div>
                </div>
              </div>

              {/* Japanese Vocabulary Card + TTS Pronunciation Button */}
              <div className="rounded-2xl bg-[#0D0F14] border border-white/8 p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[#A1A6B4] font-latin">
                      {isMy ? 'ဂျပန်ဝေါဟာရ မှတ်စု' : 'Japan Landmark Vocabulary'}
                    </div>
                    <p className="font-jp text-base sm:text-lg font-bold text-[#F5F2EC] leading-snug mt-0.5">
                      {activeLandmark.vocabJp}
                    </p>
                    <p className="font-latin text-xs font-semibold text-[#F0B44C] mt-0.5">
                      {activeLandmark.vocabReading}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="landmark-speak-btn"
                    onClick={() => {
                      unlockAudio();
                      stopOpenWorldVoice();
                      speakJapanese(spokenJapanese, 0.9);
                    }}
                    aria-label="Play Japanese pronunciation"
                    className="h-9 px-3 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center gap-1.5 shrink-0 cursor-pointer transition"
                  >
                    <Volume2 className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                    <span className={`text-[11px] font-bold ${isMy ? 'font-my-heading' : ''}`}>
                      {isMy ? 'နားထောင်မည်' : 'Listen'}
                    </span>
                  </button>
                </div>
                <p className={`text-xs sm:text-sm text-[#E2E6F0] pt-1 leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? activeLandmark.vocabMy : activeLandmark.vocabEn}
                </p>
              </div>

              {/* Japan Culture & SSW Exam Tip */}
              <div className="rounded-2xl bg-[#132A23]/80 border border-[#28C295]/35 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#28C295]">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'ဂျပန်ယဉ်ကျေးမှုနှင့် SSW မှတ်စု' : 'Japan Cultural & SSW Tip'}
                  </span>
                </div>
                <p className={`text-xs sm:text-sm text-[#D8F5EC] leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? activeLandmark.cultureTipMy : activeLandmark.cultureTipEn}
                </p>
              </div>

              {/* Reward / Collection Action Footer */}
              {!isCollected ? (
                <button
                  type="button"
                  data-testid="collect-landmark-stamp-btn"
                  onClick={handleCollectActiveLandmark}
                  className="btn-tactile btn-gold w-full min-h-[50px] px-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Stamp className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'ရှုခင်းတံဆိပ်တုံး စုဆောင်းမည်' : 'Collect Sightseeing Stamp'}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-black/15 text-[11px] font-extrabold font-latin shrink-0">
                    +{activeLandmark.xpReward} XP | +¥{activeLandmark.yenReward}
                  </span>
                </button>
              ) : (
                <div className="space-y-2.5">
                  <div className="rounded-2xl bg-[#132A23] border border-[#28C295]/50 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#28C295] shrink-0" strokeWidth={2.4} />
                      <span className={`text-xs font-bold text-[#D8F5EC] ${isMy ? 'font-my-heading' : ''}`}>
                        {landmarkJustCollected
                          ? isMy
                            ? 'တံဆိပ်တုံး အောင်မြင်စွာ စုဆောင်းပြီးပါပြီ!'
                            : 'Sightseeing stamp collected!'
                          : isMy
                            ? 'ဤနေရာ၏ တံဆိပ်တုံးကို စုဆောင်းထားပြီးဖြစ်သည်'
                            : 'Already stamped in your Kyoto passport'}
                      </span>
                    </div>
                    {landmarkJustCollected && (
                      <span className="text-[11px] font-extrabold font-latin text-[#F0B44C] shrink-0">
                        +{activeLandmark.xpReward} XP / +¥{activeLandmark.yenReward}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopOpenWorldVoice();
                      playClick();
                      onCloseLandmark();
                    }}
                    className="btn-tactile btn-jade w-full min-h-[46px] rounded-2xl text-sm font-bold cursor-pointer"
                  >
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'ဆက်လက်စူးစမ်းမည်' : 'Continue Exploring'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          8. 6-TOWN KYOTO FAST-TRAVEL BUS MAP MODAL
         ==================================================================== */}
      {busMapOpen && (
        <div
          data-testid="bus-fast-travel-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 sm:backdrop-blur-sm p-2.5 sm:p-4 safe-bottom no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) onToggleBusMap(false);
          }}
        >
          <div className="feedback-drawer-enter w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-[26px] bg-[#1B1E27]/98 border border-white/12 p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#38BDF8]/18 text-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5">
                  <Bus className="w-5 h-5" strokeWidth={2.3} />
                </div>
                <div className="min-w-0">
                  <h3 className={`text-base font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                    {isMy ? 'ကျိုတို ၆ ရပ်ကွက် ဘတ်စ်ကားမြေပုံ' : 'Kyoto 6-District Bus Fast-Travel'}
                  </h3>
                  <p className={`text-[11px] text-[#A1A6B4] mt-0.5 ${isMy ? 'font-my-body' : ''}`}>
                    {isMy
                      ? '၅ ဆ တိုးချဲ့ထားသော ကျိုတိုမြို့ပြကြီး (မြောက်တောင်တန်းမှ ပင်လယ်အော်အထိ)'
                      : '5x Expanded Kyoto World — Mountain Parks, Harbor Pier & Metropolis'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold font-latin mt-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#28C295]/15 text-[#28C295]">
                      <CheckCircle2 className="w-3 h-3" strokeWidth={2.3} />
                      {completedQuestCount}/{SITUATION_QUESTS.length} {isMy ? 'မစ်ရှင်' : 'Quests'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0B44C]/15 text-[#F0B44C]">
                      <Stamp className="w-3 h-3" strokeWidth={2.3} />
                      {collectedLandmarkCount}/{DISCOVERY_LANDMARKS.length} {isMy ? 'တံဆိပ်တုံး' : 'Stamps'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 text-[#F5F2EC]">
                      <Coins className="w-3 h-3 text-[#F0B44C]" strokeWidth={2.3} />
                      ¥{progress.yen.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onToggleBusMap(false);
                }}
                className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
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
                  const highlight = BUS_DISTRICT_HIGHLIGHTS[slot.townId];
                  const locked = meta.isPro && !isPro;
                  const isCurrent = currentTown === slot.townId;
                  const townQuests =
                    slot.townId === 'town0' ? [] : getQuestsForTown(slot.townId);
                  const townDone = townQuests.filter((q) => progress.completedQuests[q.id]).length;
                  const townLandmarks =
                    slot.townId === 'town0' ? [] : getLandmarksForTown(slot.townId);
                  const townStampsDone = townLandmarks.filter(
                    (lm) => progress.collectedLandmarks[lm.id],
                  ).length;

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
                      className={`rounded-2xl p-2.5 text-left border-2 transition cursor-pointer flex flex-col justify-between min-h-[112px] ${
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

                      <div className="mt-1.5 space-y-0.5">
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
                        <div
                          className={`text-[9px] text-[#A1A6B4] leading-snug line-clamp-2 ${
                            isMy ? 'font-my-body' : ''
                          }`}
                        >
                          {isMy ? highlight.my : highlight.en}
                        </div>
                      </div>

                      {(townQuests.length > 0 || townLandmarks.length > 0) && (
                        <div className="flex items-center justify-between gap-1 text-[9px] font-bold font-latin text-[#A1A6B4] mt-1.5 pt-1 border-t border-white/6">
                          <span>
                            {townDone}/{townQuests.length} Q
                          </span>
                          {townLandmarks.length > 0 && (
                            <span className="text-[#F0B44C]">
                              {townStampsDone}/{townLandmarks.length} S
                            </span>
                          )}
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
      {/* ====================================================================
          8B. FRIEND MULTIPLAYER ROOM CODE MODAL (Towns 1-5)
         ==================================================================== */}
      {roomModalOpen && (
        <div
          data-testid="friend-room-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/74 sm:backdrop-blur-sm p-3 safe-bottom no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRoomModalOpen(false);
          }}
        >
          <div className="feedback-drawer-enter w-full max-w-sm rounded-[24px] bg-[#1B1E27]/98 border border-white/14 p-4 sm:p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#28C295]/20 text-[#28C295] flex items-center justify-center">
                  <Users className="w-5 h-5" strokeWidth={2.3} />
                </div>
                <div>
                  <h3 className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                    {isMy ? 'သူငယ်ချင်း Kyoto Room' : 'Kyoto Friend Room'}
                  </h3>
                  <p className="text-[11px] font-latin text-[#A1A6B4]">
                    {onlineState.status === 'connected'
                      ? `LIVE • ${onlineState.realPeerCount + 1} Real Online • ${onlineState.ambientCount} Trainees`
                      : onlineState.status === 'connecting'
                        ? `Connecting to ${roomCode}...`
                        : `Offline (${roomCode}) — Tap Retry`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
                aria-label="Close room modal"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>

            {onlineState.status !== 'connected' && onReconnectMultiplayer && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onReconnectMultiplayer();
                }}
                className="w-full h-9 rounded-xl bg-[#E5534B]/18 hover:bg-[#E5534B]/28 border border-[#E5534B]/45 text-xs font-bold text-[#FCA5A5] flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.3} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'အွန်လိုင်း ပြန်ချိတ်ဆက်မည်' : 'Reconnect to Live Server'}
                </span>
              </button>
            )}

            {/* Live Connected Friends List with 1-Tap "Meet Friend" Warp! */}
            <div className="rounded-xl bg-[#0D0F14] p-2.5 border border-white/8 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span className={`text-[#6EE7C8] ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy
                    ? `အခန်းထဲရှိ တကယ့်သူငယ်ချင်းများ (${onlineState.realPeerCount})`
                    : `Live Friends in Room (${onlineState.realPeerCount})`}
                </span>
                <span className="font-latin text-[#A1A6B4]">{roomCode}</span>
              </div>
              {onlineState.realPeers && onlineState.realPeers.length > 0 ? (
                <div className="space-y-1.5 max-h-[132px] overflow-y-auto">
                  {onlineState.realPeers.map((peer) => {
                    const distM = playerPos
                      ? Math.round(Math.hypot(peer.x - playerPos.x, peer.z - playerPos.z))
                      : null;
                    const peerTownMeta = TOWN_MAP[(peer.town as TownId) || 'town1'] ?? TOWN_MAP.town1;
                    const lockedForFree = !isPro && peerTownMeta.isPro;
                    return (
                      <div
                        key={peer.id}
                        className="rounded-lg bg-[#161B26] border border-[#28C295]/30 px-2.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#28C295] shrink-0" />
                            <span className="text-xs font-bold text-[#F5F2EC] truncate">{peer.name}</span>
                            <span className="text-[10px] font-latin text-[#6EE7C8] shrink-0">LV {peer.level}</span>
                          </div>
                          <div className="text-[10px] text-[#A1A6B4] truncate">
                            {isMy ? peerTownMeta.nameMy : peerTownMeta.nameEn}
                            {distM !== null ? ` • ${distM}m` : ''}
                          </div>
                        </div>
                        {onMeetFriend && !lockedForFree && (
                          <button
                            type="button"
                            onClick={() => {
                              playClick();
                              onMeetFriend(peer);
                              setRoomModalOpen(false);
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[#28C295] hover:bg-[#32d4a5] text-[#071C15] text-[10px] font-extrabold shrink-0 cursor-pointer"
                          >
                            {isMy ? 'သွားတွေ့' : 'Meet'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className={`text-[11px] text-[#A1A6B4] leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
                  {isMy
                    ? 'ဖုန်း ၂ လုံးလုံး မြို့ ၁ (တောင်ဘက်လမ်း) ထဲဝင်ပြီး Room Code တူညီပါက တစ်ယောက်နှင့်တစ်ယောက် အစိမ်းရောင် LIVE တံဆိပ်ဖြင့် ချက်ချင်းမြင်ရပါမည်။'
                    : 'Enter Town 1 (South Road) on both phones with the same Room Code to see each other live with a green LIVE badge.'}
                </p>
              )}
            </div>

            <div className="rounded-xl bg-[#0D0F14] p-3 flex items-center justify-between gap-2 border border-white/8">
              <div className="min-w-0">
                <div className="text-[10px] text-[#A1A6B4]">{isMy ? 'လက်ရှိ Room Code' : 'Active Room Code'}</div>
                <div className="text-sm font-extrabold font-latin text-[#F0B44C] truncate">{roomCode}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  navigator.clipboard?.writeText(buildRoomShareUrl(roomCode));
                  setCopiedRoomLink(true);
                  window.setTimeout(() => setCopiedRoomLink(false), 1800);
                }}
                className="h-8 px-3 rounded-lg bg-[#242836] hover:bg-[#2E3342] text-xs font-bold text-[#6EE7C8] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedRoomLink ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={2.4} />
                ) : (
                  <Copy className="w-3.5 h-3.5" strokeWidth={2.2} />
                )}
                <span>{copiedRoomLink ? (isMy ? 'ကူးပြီး' : 'Copied') : isMy ? 'လင့်ခ်ကူး' : 'Copy Link'}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                playClick();
                const next = normalizeRoomCode(roomDraft);
                onChangeRoomCode(next);
                setRoomModalOpen(false);
              }}
              className="space-y-2"
            >
              <label className={`block text-[11px] text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? 'သူငယ်ချင်း Room Code ထည့်၍ ချိတ်ဆက်ရန်' : 'Enter a Friend Room code to meet up'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomDraft}
                  onChange={(e) => setRoomDraft(e.target.value.toUpperCase())}
                  placeholder="KYOTO-01"
                  maxLength={24}
                  className="flex-1 h-10 px-3 rounded-xl bg-[#0D0F14] border border-white/12 text-xs font-extrabold font-latin text-[#F5F2EC] uppercase focus:outline-none focus:border-[#28C295]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#28C295] hover:bg-[#32d4a5] text-[#071C15] text-xs font-extrabold cursor-pointer"
                >
                  {isMy ? 'ဝင်မည်' : 'Join'}
                </button>
              </div>
              {roomCode !== DEFAULT_ROOM_CODE && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onChangeRoomCode(DEFAULT_ROOM_CODE);
                    setRoomModalOpen(false);
                  }}
                  className="text-[11px] font-bold text-[#F0B44C] hover:underline cursor-pointer"
                >
                  {isMy ? `မူလအခန်း (${DEFAULT_ROOM_CODE}) သို့ ပြန်သွားမည်` : `Return to Main Lobby (${DEFAULT_ROOM_CODE})`}
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default OpenWorldHud;
