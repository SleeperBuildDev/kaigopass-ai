import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  Camera,
  Check,
  Compass,
  Footprints,
  Gamepad2,
  Hand,
  MessageSquare,
  MoveHorizontal,
  ShieldAlert,
  Smile,
  Sparkles,
  Swords,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { playClick } from '../lib/gameAudio';

export const VPN_WARN_SKIP_KEY = 'kp_vpn_warn_skip_v1';
export const OW_TUTORIAL_DONE_KEY = 'kp_ow_tutorial_done_v1';

export function isVpnWarnSkipped(): boolean {
  try {
    return localStorage.getItem(VPN_WARN_SKIP_KEY) === '1';
  } catch {
    return false;
  }
}

export function setVpnWarnSkipped(skip: boolean): void {
  try {
    if (skip) {
      localStorage.setItem(VPN_WARN_SKIP_KEY, '1');
    } else {
      localStorage.removeItem(VPN_WARN_SKIP_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function isOpenWorldTutorialDone(): boolean {
  try {
    return localStorage.getItem(OW_TUTORIAL_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOpenWorldTutorialDone(): void {
  try {
    localStorage.setItem(OW_TUTORIAL_DONE_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
}

// ============================================================================
// 1. PRE-TOWN-1 VPN MULTIPLAYER WARNING MODAL
// ============================================================================
export interface VpnMultiplayerWarningModalProps {
  lang: 'my' | 'en';
  open: boolean;
  onEnterTown1: (dontShowAgain: boolean) => void;
  onStayTown0: () => void;
}

export const VpnMultiplayerWarningModal: React.FC<VpnMultiplayerWarningModalProps> = ({
  lang,
  open,
  onEnterTown1,
  onStayTown0,
}) => {
  const isMy = lang === 'my';
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDontShowAgain(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onStayTown0();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onStayTown0]);

  if (!open) return null;

  return (
    <div
      data-testid="vpn-warning-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isMy ? 'Multiplayer ဆော့ရန် VPN ဖွင့်ထားပါ!' : 'Turn On VPN for Live Multiplayer'}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/78 sm:backdrop-blur-sm p-3 sm:p-4 safe-bottom no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playClick();
          onStayTown0();
        }
      }}
    >
      <div className="feedback-drawer-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[26px] bg-[#151822]/98 border-2 border-[#F0B44C]/65 p-4 sm:p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#F0B44C]/18 border border-[#F0B44C]/45 text-[#F0B44C] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#28C295]/18 text-[#6EE7C8] text-[10px] font-extrabold font-latin uppercase">
                <Wifi className="w-3 h-3" strokeWidth={2.4} />
                <span>TOWN 1 • LIVE MULTIPLAYER</span>
              </div>
              <h2
                className={`text-base sm:text-lg font-extrabold text-[#F5F2EC] mt-1 leading-snug ${
                  isMy ? 'font-my-heading' : ''
                }`}
              >
                {isMy ? 'Multiplayer ဆော့ရန် VPN ဖွင့်ထားပါ!' : 'Turn On VPN for Live Multiplayer'}
              </h2>
              <p
                className={`text-[11px] font-semibold text-[#F0B44C] mt-0.5 ${
                  isMy ? 'font-latin' : 'font-my-body'
                }`}
              >
                {isMy ? 'Turn On VPN for Live Multiplayer' : 'Multiplayer ဆော့ရန် VPN ဖွင့်ထားပါ!'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              onStayTown0();
            }}
            aria-label="Close VPN warning"
            className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Network explanation & Multiplayer feature highlights */}
        <div className="rounded-2xl bg-[#0D0F14] border border-white/10 p-3.5 space-y-3">
          <p className={`text-xs sm:text-sm text-[#E6E9F2] leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
            {isMy
              ? 'မြန်မာမိုဘိုင်းကွန်ရက်များတွင် VPN မဖွင့်ထားပါက Real-time Multiplayer (WebSocket) ချိတ်ဆက်မှုကို ပိတ်ဆို့နိုင်ပါသည်။ VPN ဖွင့်ထားပါက အောက်ပါတို့ကို တိုက်ရိုက်အသုံးပြုနိုင်ပါမည် —'
              : 'Myanmar mobile networks may block real-time Multiplayer WebSocket connections without a VPN. Turn on your VPN to unlock live multiplayer features:'}
          </p>

          <ul className="space-y-2 text-xs text-[#D8DCE6]">
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 text-[#28C295] shrink-0 mt-0.5" strokeWidth={2.3} />
              <span className={isMy ? 'font-my-body' : ''}>
                {isMy
                  ? 'တကယ့်သူငယ်ချင်းများကို မြို့ ၁–၅ ထဲတွင် တိုက်ရိုက်မြင်တွေ့ အတူလျှောက်လည်နိုင်မည်'
                  : 'See real friends live across Kyoto Towns 1–5 in the same Room'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <MessageSquare className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" strokeWidth={2.3} />
              <span className={isMy ? 'font-my-body' : ''}>
                {isMy
                  ? 'Live Chat စကားပြောပြီး ခေါင်းပေါ်တွင် 3D Chat Bubble များ ပေါ်လာမည်'
                  : 'Send Live Chat messages with glowing 3D speech bubbles over your head'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Swords className="w-4 h-4 text-[#F0B44C] shrink-0 mt-0.5" strokeWidth={2.3} />
              <span className={isMy ? 'font-my-body' : ''}>
                {isMy
                  ? 'သူငယ်ချင်းများကို 1v1 SSW Quiz Battle စိန်ခေါ်ယှဉ်ပြိုင်နိုင်မည်'
                  : 'Challenge live friends to head-to-head 1v1 SSW Quiz Battles'}
              </span>
            </li>
          </ul>

          <div className="rounded-xl bg-[#132A23]/85 border border-[#28C295]/35 px-3 py-2 flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#28C295] shrink-0 mt-0.5" strokeWidth={2.3} />
            <p className={`text-[11px] text-[#D8F5EC] leading-relaxed ${isMy ? 'font-my-body' : ''}`}>
              {isMy
                ? 'VPN မဖွင့်ထားလည်း တစ်ယောက်တည်း စူးစမ်းလေ့လာပြီး AI ကစားသူများနှင့် 1v1 ပြိုင်နိုင်ပါသေးသည်။'
                : 'You can still play solo and duel AI trainee players 1v1 even without a VPN.'}
            </p>
          </div>
        </div>

        {/* Don't show again checkbox */}
        <label
          data-testid="vpn-dont-show-label"
          className="flex items-center gap-2.5 px-1 py-0.5 cursor-pointer select-none"
        >
          <input
            type="checkbox"
            data-testid="vpn-dont-show-checkbox"
            checked={dontShowAgain}
            onChange={(e) => {
              playClick();
              setDontShowAgain(e.target.checked);
            }}
            className="sr-only"
          />
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center transition shrink-0 ${
              dontShowAgain
                ? 'bg-[#28C295] border-[#28C295] text-[#071C15]'
                : 'bg-[#0D0F14] border-white/25 text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5" strokeWidth={3} />
          </span>
          <span className={`text-xs text-[#D8DCE6] ${isMy ? 'font-my-body' : ''}`}>
            {isMy ? 'နောက်တစ်ခါ မပြတော့ပါ' : "Don't show again"}
            <span className="text-[#8E95A6] font-latin text-[11px] ml-1.5">
              {isMy ? "(Don't show again)" : '(နောက်တစ်ခါ မပြတော့ပါ)'}
            </span>
          </span>
        </label>

        {/* Action Buttons */}
        <div className="space-y-2">
          <button
            type="button"
            data-testid="vpn-enter-town1-btn"
            onClick={() => {
              playClick();
              onEnterTown1(dontShowAgain);
            }}
            className="btn-tactile btn-gold w-full min-h-[50px] px-4 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4 shrink-0" strokeWidth={2.4} />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'VPN ဖွင့်ပြီးပြီ — မြို့ ၁ ဝင်မည်' : 'VPN Ready — Enter Town 1'}
            </span>
          </button>

          <button
            type="button"
            data-testid="vpn-stay-town0-btn"
            onClick={() => {
              playClick();
              onStayTown0();
            }}
            className="btn-tactile btn-neutral w-full min-h-[44px] px-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'အခုမဝင်သေးပါ' : 'Stay in Town 0'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. FIRST-TIME INTERACTIVE BUTTON & SCREEN-SWIPE PERSPECTIVE TUTORIAL
// ============================================================================
interface TutorialStepDef {
  id: string;
  targetTestIds: readonly string[];
  isScreenSwipeHero?: boolean;
  badgeMy: string;
  badgeEn: string;
  titleMy: string;
  titleEn: string;
  bodyMy: string;
  bodyEn: string;
  accentHex: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: 'screen-swipe',
    targetTestIds: [],
    isScreenSwipeHero: true,
    badgeMy: 'အရေးကြီးဆုံး — မြင်ကွင်းလှည့်နည်း',
    badgeEn: 'CAMERA PERSPECTIVE',
    titleMy: 'စခရင်အလွတ်ကို လက်နဲ့ဆွဲလှည့်ပါ!',
    titleEn: 'Swipe Open Screen to Rotate Camera!',
    bodyMy:
      'စခရင်အလွတ်နေရာကို လက်နဲ့ဆွဲလှည့်ပြီး မြင်ကွင်း (Perspective / Camera) စိတ်ကြိုက်ပြောင်းကြည့်နိုင်ပါတယ်!',
    bodyEn:
      'Swipe anywhere on the open screen to rotate camera perspective & look around Kyoto in full 3D!',
    accentHex: '#F0B44C',
    icon: MoveHorizontal,
  },
  {
    id: 'joystick',
    targetTestIds: ['locked-joystick'],
    badgeMy: 'လမ်းလျှောက် / ပြေးရန်',
    badgeEn: 'MOVEMENT STICK',
    titleMy: 'ဘယ်ဘက် ဂျွိုင်းစတစ်ခလုတ်',
    titleEn: 'Left Movement Joystick',
    bodyMy: 'ဘယ်ဘက်ခလုတ်ကို ဆွဲပြီး လမ်းလျှောက် / ပြေးနိုင်ပါတယ် — ဘယ်ဘက်၊ ညာဘက် စိတ်ကြိုက်သွားလာနိုင်ပါတယ်။',
    bodyEn: 'Drag the left joystick to walk or run smoothly in any direction around Kyoto.',
    accentHex: '#F0B44C',
    icon: Gamepad2,
  },
  {
    id: 'speed',
    targetTestIds: ['speed-toggle-btn'],
    badgeMy: 'သွားလာမှု အမြန်နှုန်း',
    badgeEn: 'TRAVEL SPEED',
    titleMy: 'လမ်းလျှောက် / ပြေး / စက်ဘီး',
    titleEn: 'Walk, Run & Bike Toggle',
    bodyMy: 'လမ်းလျှောက် / ပြေး / စက်ဘီး အမြန်နှုန်းပြောင်းခလုတ် — စက်ဘီးစီးပြီး မြို့ကြီးတစ်ခုလုံး မြန်မြန်လည်ပတ်နိုင်ပါတယ်။',
    bodyEn: 'Switch between Walk, Run, and Bike to cruise across the 6-town Kyoto world faster.',
    accentHex: '#28C295',
    icon: Footprints,
  },
  {
    id: 'camera-map',
    targetTestIds: ['camera-toggle-btn', 'bus-map-btn'],
    badgeMy: 'ကင်မရာ နှင့် ဘတ်စ်ကားမြေပုံ',
    badgeEn: 'VIEW & BUS MAP',
    titleMy: 'ကင်မရာမြင်ကွင်း နှင့် မြို့ ၆ မြို့ မြေပုံ',
    titleEn: 'Camera View & 6-Town Bus Map',
    bodyMy: 'ကင်မရာမြင်ကွင်း (GTA / အပေါ်စီး) ပြောင်းရန် နှင့် မြို့ ၆ မြို့ မြေပုံ/ဘတ်စ်ကား ဖြင့် အမြန်သွားလာနိုင်ပါတယ်။',
    bodyEn: 'Switch Camera View (GTA / Bird-Eye) and open the 6-Town Bus Map for instant fast-travel.',
    accentHex: '#38BDF8',
    icon: Camera,
  },
  {
    id: 'emote-chat',
    targetTestIds: ['live-chat-btn', 'emote-wheel-btn'],
    badgeMy: 'EMOTE နှင့် LIVE CHAT',
    badgeEn: 'EMOTES & 3D CHAT',
    titleMy: 'Emote ကခုန်ရန် နှင့် Live Chat စကားပြောရန်',
    titleEn: 'Dance Emotes & Live Chat Bubbles',
    bodyMy:
      'Emote ကခုန်ရန် နှင့် Live Chat စကားပြောရန် — စာပို့ရင် ခေါင်းပေါ်မှာ Chat Bubble ပေါ်မယ်!',
    bodyEn: 'Dance with Emotes & chat live with 3D speech bubbles floating right over your head!',
    accentHex: '#28C295',
    icon: MessageSquare,
  },
  {
    id: 'social-duel',
    targetTestIds: ['online-room-pill', 'hud-boutique-pill', 'hud-leaderboard-pill'],
    badgeMy: 'MULTIPLAYER • ဖက်ရှင် • 1v1 ပြိုင်ပွဲ',
    badgeEn: 'FRIENDS • BOUTIQUE • 1v1 DUELS',
    titleMy: 'သူငယ်ချင်း Room၊ ဝတ်စုံဆိုင် နှင့် 1v1 SSW ပြိုင်ပွဲ',
    titleEn: 'Friend Room, Boutique & 1v1 Quiz Duels',
    bodyMy:
      'သူငယ်ချင်း Room ချိတ်ဆက်ရန်၊ ဝတ်စုံဆိုင် နှင့် ၃၆ မီတာ ထိပ်တန်းစာရင်း — အနားက ကစားသူတိုင်း (တကယ့်သူငယ်ချင်းရော NPC ကစားသူပါ) ကို နှိပ်ပြီး 1v1 SSW ပြိုင်နိုင်ပါတယ်!',
    bodyEn:
      'Join Friend Rooms, try on outfits at the Boutique, check the 36m Sky Leaderboard — and tap any nearby player (real friends or NPC trainees) to battle 1v1 SSW!',
    accentHex: '#F0B44C',
    icon: Users,
  },
];

interface SpotlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

function measureTargetUnionRect(testIds: readonly string[]): SpotlightBox | null {
  if (typeof window === 'undefined' || testIds.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = 0;

  for (const tid of testIds) {
    const el = document.querySelector(`[data-testid="${tid}"]`);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    minX = Math.min(minX, rect.left);
    minY = Math.min(minY, rect.top);
    maxX = Math.max(maxX, rect.right);
    maxY = Math.max(maxY, rect.bottom);
    found += 1;
  }

  if (found === 0) return null;
  const pad = 7;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(4, minX - pad);
  const top = Math.max(4, minY - pad);
  const right = Math.min(vw - 4, maxX + pad);
  const bottom = Math.min(vh - 4, maxY + pad);
  return {
    left,
    top,
    width: Math.max(24, right - left),
    height: Math.max(24, bottom - top),
  };
}

export interface OpenWorldFirstTimeTutorialProps {
  lang: 'my' | 'en';
  open: boolean;
  onClose: () => void;
}

export const OpenWorldFirstTimeTutorial: React.FC<OpenWorldFirstTimeTutorialProps> = ({
  lang,
  open,
  onClose,
}) => {
  const isMy = lang === 'my';
  const [stepIdx, setStepIdx] = useState(0);
  const [spotRect, setSpotRect] = useState<SpotlightBox | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 390, h: 844 },
  );

  const step = TUTORIAL_STEPS[stepIdx] ?? TUTORIAL_STEPS[0];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx >= TUTORIAL_STEPS.length - 1;

  // Reset to step 0 whenever opened
  useEffect(() => {
    if (open) {
      setStepIdx(0);
    }
  }, [open]);

  const recalcRect = useCallback(() => {
    if (!open) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    setSpotRect(measureTargetUnionRect(step.targetTestIds));
  }, [open, step.targetTestIds]);

  useEffect(() => {
    if (!open) return;
    recalcRect();
    const t1 = window.setTimeout(recalcRect, 60);
    const t2 = window.setTimeout(recalcRect, 240);
    window.addEventListener('resize', recalcRect);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', recalcRect);
    };
  }, [open, recalcRect]);

  const handleFinish = useCallback(() => {
    playClick();
    markOpenWorldTutorialDone();
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleFinish();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (stepIdx < TUTORIAL_STEPS.length - 1) {
          playClick();
          setStepIdx((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
        } else {
          handleFinish();
        }
      } else if (e.key === 'ArrowLeft') {
        if (stepIdx > 0) {
          playClick();
          setStepIdx((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIdx, handleFinish]);

  if (!open) return null;

  const StepIcon = step.icon;

  // Choose non-overlapping vertical anchor for the tutorial card relative to spotlight target
  const spotCenterY = spotRect ? spotRect.top + spotRect.height / 2 : viewport.h * 0.5;
  const spotInLowerHalf = Boolean(spotRect && spotCenterY > viewport.h * 0.46);
  const spotInUpperHalf = Boolean(spotRect && spotCenterY <= viewport.h * 0.46);
  const compactLandscape = viewport.h < 560;

  let cardPositionClass = 'top-1/2 -translate-y-1/2';
  if (step.isScreenSwipeHero) {
    cardPositionClass = compactLandscape ? 'top-1/2 -translate-y-1/2' : 'bottom-6 sm:bottom-10';
  } else if (spotInLowerHalf) {
    cardPositionClass = 'top-[76px] sm:top-[92px]';
  } else if (spotInUpperHalf) {
    cardPositionClass = 'bottom-6 sm:bottom-10';
  }

  return (
    <div
      data-testid="ow-tutorial-overlay"
      data-step={step.id}
      data-step-index={stepIdx}
      role="dialog"
      aria-modal="true"
      aria-label={isMy ? 'ကျိုတို Open World လမ်းညွှန်' : 'Kyoto Open World Tutorial'}
      className="fixed inset-0 z-[55] pointer-events-auto select-none no-print"
    >
      {/* Inline scoped keyframes for finger-swipe & spotlight pulse (GPU transform-only, zero blur!) */}
      <style>{`
        @keyframes kpSwipeFingerGlide {
          0%, 100% { transform: translate3d(-44px, 0, 0) rotate(-10deg) scale(1); opacity: 0.92; }
          50% { transform: translate3d(44px, -6px, 0) rotate(10deg) scale(1.06); opacity: 1; }
        }
        @keyframes kpSpotPulse {
          0%, 100% { transform: scale(1); opacity: 0.95; }
          50% { transform: scale(1.03); opacity: 0.55; }
        }
        .kp-swipe-finger {
          animation: kpSwipeFingerGlide 1.9s ease-in-out infinite;
          will-change: transform;
        }
        .kp-spot-pulse {
          animation: kpSpotPulse 1.6s ease-in-out infinite;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .kp-swipe-finger, .kp-spot-pulse { animation: none !important; }
        }
      `}</style>

      {/* Backdrop: either true cutout via spotlight box-shadow, or full dim backdrop when no target rect */}
      {spotRect ? (
        <>
          {/* Click-blocker across full screen */}
          <div className="fixed inset-0" aria-hidden="true" />
          {/* Pulsing golden spotlight frame with 9999px surround dim */}
          <div
            data-testid="ow-tutorial-spotlight"
            aria-hidden="true"
            style={{
              position: 'fixed',
              left: `${spotRect.left}px`,
              top: `${spotRect.top}px`,
              width: `${spotRect.width}px`,
              height: `${spotRect.height}px`,
              borderRadius: '18px',
              boxShadow:
                '0 0 0 9999px rgba(8, 10, 16, 0.72), 0 0 0 2.5px #F0B44C, 0 0 24px rgba(240, 180, 76, 0.58)',
              pointerEvents: 'none',
            }}
          >
            <div className="kp-spot-pulse absolute -inset-1.5 rounded-[22px] border-2 border-[#FFE09E]/80 pointer-events-none" />
          </div>
        </>
      ) : (
        <div className="fixed inset-0 bg-[#080A10]/68" aria-hidden="true" />
      )}

      {/* STEP 1 HERO VISUAL: Animated Screen-Swipe Camera Perspective Demo floating over open screen */}
      {step.isScreenSwipeHero && !compactLandscape && (
        <div
          data-testid="ow-tutorial-swipe-demo"
          className="fixed left-1/2 -translate-x-1/2 sm:left-[56%] top-[17%] sm:top-[20%] z-[56] pointer-events-none w-[280px] sm:w-[320px]"
        >
          <div className="rounded-[24px] bg-[#151822]/90 border-2 border-dashed border-[#F0B44C]/75 px-4 py-4 shadow-2xl text-center space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F0B44C]/20 text-[#FFE09E] text-[10px] font-extrabold font-latin uppercase">
              <Camera className="w-3 h-3" strokeWidth={2.4} />
              <span>360° CAMERA SWIPE ZONE</span>
            </div>

            {/* Curved swipe track + animated gliding hand */}
            <div className="relative h-[68px] flex items-center justify-center">
              <svg
                viewBox="0 0 240 60"
                className="w-[220px] h-[54px]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M28 36 Q120 8 212 36"
                  stroke="#F0B44C"
                  strokeOpacity="0.55"
                  strokeWidth="3"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
                {/* Left arrowhead */}
                <path
                  d="M36 26 L22 36 L37 42"
                  stroke="#6EE7C8"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Right arrowhead */}
                <path
                  d="M204 26 L218 36 L203 42"
                  stroke="#6EE7C8"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <div className="kp-swipe-finger absolute inset-0 flex items-center justify-center">
                <div className="w-11 h-11 rounded-full bg-[#F0B44C] text-[#1A1305] border-2 border-[#FFF8E8] shadow-xl flex items-center justify-center">
                  <Hand className="w-5 h-5" strokeWidth={2.4} />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-3 text-[10px] font-extrabold font-latin text-[#6EE7C8]">
              <span>&lt;-- TURN LEFT</span>
              <span>TURN RIGHT --&gt;</span>
            </div>
          </div>
        </div>
      )}

      {/* Tutorial Walkthrough Card */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-[57] w-[calc(100vw-24px)] max-w-[388px] max-h-[82vh] overflow-y-auto ${cardPositionClass}`}
      >
        <div
          className="rounded-[24px] bg-[#151822]/96 border-2 p-4 sm:p-5 shadow-2xl space-y-3.5"
          style={{ borderColor: `${step.accentHex}CC` }}
        >
          {/* Top Row: Step Counter + Badge + Skip Button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-extrabold font-latin shrink-0"
                style={{
                  backgroundColor: `${step.accentHex}24`,
                  color: step.accentHex,
                }}
              >
                {stepIdx + 1} / {TUTORIAL_STEPS.length}
              </span>
              <span
                className={`text-[11px] font-bold text-[#D8DCE6] truncate ${
                  isMy ? 'font-my-heading' : 'font-latin'
                }`}
              >
                {isMy ? step.badgeMy : step.badgeEn}
              </span>
            </div>

            <button
              type="button"
              data-testid="ow-tutorial-skip-btn"
              onClick={handleFinish}
              className="px-2.5 py-1 rounded-lg bg-[#242836] hover:bg-[#2E3342] text-[11px] font-bold text-[#A1A6B4] hover:text-[#F5F2EC] shrink-0 cursor-pointer transition"
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'ကျော်မည်' : 'Skip'}
              </span>
            </button>
          </div>

          {/* Step Icon + Title + Bilingual Body */}
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor: `${step.accentHex}24`,
                color: step.accentHex,
              }}
            >
              <StepIcon className="w-5 h-5" strokeWidth={2.3} />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3
                className={`text-sm sm:text-base font-extrabold text-[#F5F2EC] leading-snug ${
                  isMy ? 'font-my-heading' : ''
                }`}
              >
                {isMy ? step.titleMy : step.titleEn}
              </h3>

              {/* Compact icon row for multi-button steps */}
              {step.id === 'camera-map' && (
                <div className="flex items-center gap-2 text-[10px] font-bold text-[#7DD3FC] font-latin">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#38BDF8]/15">
                    <Camera className="w-3 h-3" strokeWidth={2.3} /> GTA / Bird-Eye
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#38BDF8]/15">
                    <Bus className="w-3 h-3" strokeWidth={2.3} /> 6-Town Bus
                  </span>
                </div>
              )}
              {step.id === 'emote-chat' && (
                <div className="flex items-center gap-2 text-[10px] font-bold text-[#6EE7C8] font-latin">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F0B44C]/18 text-[#F0B44C]">
                    <Smile className="w-3 h-3" strokeWidth={2.3} /> Emote
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#28C295]/18">
                    <MessageSquare className="w-3 h-3" strokeWidth={2.3} /> 3D Chat Bubble
                  </span>
                </div>
              )}

              <p
                className={`text-xs sm:text-[13px] text-[#E6E9F2] leading-relaxed ${
                  isMy ? 'font-my-body' : ''
                }`}
              >
                {isMy ? step.bodyMy : step.bodyEn}
              </p>
              <p
                className={`text-[11px] text-[#A1A6B4] leading-snug ${
                  isMy ? 'font-latin' : 'font-my-body'
                }`}
              >
                {isMy ? step.bodyEn : step.bodyMy}
              </p>
            </div>
          </div>

          {/* Progress Dots */}
          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            {TUTORIAL_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === stepIdx
                    ? 'w-6 bg-[#F0B44C]'
                    : idx < stepIdx
                      ? 'w-2 bg-[#28C295]'
                      : 'w-2 bg-[#2E3342]'
                }`}
              />
            ))}
          </div>

          {/* Back / Next / Start Playing Controls */}
          <div className="flex items-center gap-2 pt-0.5">
            {!isFirst && (
              <button
                type="button"
                data-testid="ow-tutorial-back-btn"
                onClick={() => {
                  playClick();
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                className="btn-tactile btn-neutral min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'နောက်ပြန်' : 'Back'}
                </span>
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                data-testid="ow-tutorial-next-btn"
                onClick={() => {
                  playClick();
                  setStepIdx((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
                }}
                className="btn-tactile btn-gold flex-1 min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'ရှေ့ဆက်မည်' : 'Next'}
                </span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
              </button>
            ) : (
              <button
                type="button"
                data-testid="ow-tutorial-done-btn"
                onClick={handleFinish}
                className="btn-tactile btn-jade flex-1 min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" strokeWidth={2.4} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'စတင်ကစားမည်!' : 'Start Playing!'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
