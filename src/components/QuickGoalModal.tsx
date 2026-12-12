import React, { useEffect } from 'react';
import {
  ChevronRight,
  Compass,
  GraduationCap,
  Mic,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { playClick } from '../lib/gameAudio';

export const QUICK_GOAL_SEEN_KEY = 'kaigopass_goal_seen_v22';

export type QuickGoalChoice =
  | 'zero_jlpt'
  | 'daily_quiz'
  | 'keigo_dojo'
  | 'explore_3d';

export function hasSeenQuickGoal(): boolean {
  try {
    return localStorage.getItem(QUICK_GOAL_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markQuickGoalSeen(): void {
  try {
    localStorage.setItem(QUICK_GOAL_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export interface QuickGoalModalProps {
  isOpen: boolean;
  lang: 'my' | 'en';
  onToggleLang: () => void;
  onSelectGoal: (choice: QuickGoalChoice) => void;
  onClose: () => void;
}

interface GoalCardItem {
  id: QuickGoalChoice;
  testId: string;
  badge: string;
  titleMy: string;
  titleEn: string;
  subMy: string;
  subEn: string;
  accent: string;
  border: string;
  iconBg: string;
  featured?: boolean;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const GOAL_CARDS: readonly GoalCardItem[] = [
  {
    id: 'zero_jlpt',
    testId: 'goal-card-jlpt',
    badge: 'N5–N1 · 158 LESSONS',
    titleMy: 'သုည (あ) မှ JLPT N5–N1',
    titleEn: 'Zero (あ) to JLPT N5–N1',
    subMy: 'N5 အခန်း ၁ (あ い う) ချက်ချင်းစသင် + ဆရာမအသံထွက်',
    subEn: 'Launch N5 Unit 1 Lesson 1 with Burmese Teacher audio',
    accent: '#28C295',
    border: 'rgba(40, 194, 149, 0.42)',
    iconBg: 'rgba(40, 194, 149, 0.16)',
    icon: GraduationCap,
  },
  {
    id: 'daily_quiz',
    testId: 'goal-card-daily-quiz',
    badge: '60s CHALLENGE · NO LOGIN',
    titleMy: 'နေ့စဉ် 60s Trap Quiz (Kaigo / SSW)',
    titleEn: 'Daily 60s Trap Quiz (Kaigo / SSW)',
    subMy: 'နေ့စဉ် ၅ ပုဒ် စိန်ခေါ်မှု + Shareable S-Rank ရလဒ်ကတ်',
    subEn: '5 daily Prometric traps + shareable S-Rank Score Card',
    accent: '#F0B44C',
    border: 'rgba(240, 180, 76, 0.52)',
    iconBg: 'rgba(240, 180, 76, 0.18)',
    featured: true,
    icon: Zap,
  },
  {
    id: 'keigo_dojo',
    testId: 'goal-card-keigo',
    badge: 'AI SPEAKING DOJO',
    titleMy: 'ဂျပန်အင်တာဗျူး Keigo လေ့ကျင့်',
    titleEn: 'Japanese Interview Keigo Practice',
    subMy: 'တစ်ယောက်တည်း အသံထွက်လေ့ကျင့် + AI ချက်ချင်းအမှတ်ပေး',
    subEn: 'Practice workplace Keigo solo with instant AI grading',
    accent: '#38BDF8',
    border: 'rgba(56, 189, 248, 0.42)',
    iconBg: 'rgba(56, 189, 248, 0.16)',
    icon: Mic,
  },
  {
    id: 'explore_3d',
    testId: 'goal-card-3d-world',
    badge: '3D KYOTO · MULTIPLAYER',
    titleMy: '3D ကျိုတိုမြို့ထဲ လျှောက်လည်မယ်',
    titleEn: 'Explore 3D Kyoto World',
    subMy: 'ကျိုတိုမြို့ ၆ မြို့ Open-World နှင့် သူငယ်ချင်းများနှင့် လေ့လာ',
    subEn: 'Walk 6 3D Kyoto towns with live multiplayer study rooms',
    accent: '#E5534B',
    border: 'rgba(229, 83, 75, 0.42)',
    iconBg: 'rgba(229, 83, 75, 0.16)',
    icon: Compass,
  },
];

export const QuickGoalModal: React.FC<QuickGoalModalProps> = ({
  isOpen,
  lang,
  onToggleLang,
  onSelectGoal,
  onClose,
}) => {
  const isMy = lang === 'my';

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="quick-goal-modal"
      className="fixed inset-0 z-[56] bg-black/78 sm:backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playClick();
          onClose();
        }
      }}
    >
      <div className="feedback-drawer-enter relative w-full max-w-[420px] max-h-[92dvh] overflow-y-auto rounded-[28px] bg-[#141722] border border-[#F0B44C]/35 shadow-[0_24px_72px_rgba(0,0,0,0.78)]">
        {/* Top Kyoto Emerald-Gold Accent Ribbon */}
        <div
          aria-hidden="true"
          className="h-1 w-full"
          style={{
            background: 'linear-gradient(90deg, #28C295 0%, #F0B44C 55%, #E5534B 100%)',
          }}
        />

        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Header Row: Brand + Lang Toggle + Dismiss X */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="./icons/icon-192.png"
                alt="KaigoPass AI"
                className="w-9 h-9 rounded-xl shadow-md shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold font-latin text-[#F5F2EC]">
                    KaigoPass AI
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#28C295]/18 text-[#6EE7C8] text-[9px] font-extrabold font-latin">
                    FREE
                  </span>
                </div>
                <p className="text-[10px] font-latin text-[#A1A6B4] truncate">
                  Study Hub · Zero Login Required
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="quick-goal-lang-btn"
                onClick={() => {
                  playClick();
                  onToggleLang();
                }}
                className="h-8 px-2.5 rounded-xl bg-[#202432] hover:bg-[#2B3042] border border-white/10 text-[11px] font-bold text-[#F5F2EC] cursor-pointer transition"
              >
                {isMy ? 'EN' : 'မြန်မာ'}
              </button>
              <button
                type="button"
                data-testid="quick-goal-close"
                onClick={() => {
                  playClick();
                  onClose();
                }}
                aria-label="Close Study Hub"
                className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" strokeWidth={2.3} />
              </button>
            </div>
          </div>

          {/* Headline */}
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F0B44C]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
              <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                {isMy ? 'သင်၏ ပန်းတိုင်ကို ရွေးချယ်ပါ' : 'Choose Your Learning Path'}
              </span>
            </div>
            <h2
              className={`text-[18px] sm:text-[20px] font-extrabold text-[#F5F2EC] ${
                isMy ? 'font-my-display' : 'font-latin leading-tight'
              }`}
            >
              {isMy ? 'ဒီနေ့ ဘာကနေ စတင်လေ့လာမလဲ?' : 'What would you like to practice today?'}
            </h2>
            <p
              className={`text-xs text-[#A1A6B4] ${
                isMy ? 'font-my-body' : 'font-latin leading-relaxed'
              }`}
            >
              {isMy
                ? 'တစ်ချက်နှိပ်ရုံဖြင့် အကောင့်မလိုဘဲ ချက်ချင်း စတင်လေ့ကျင့်နိုင်ပါသည်။'
                : 'Tap any card to jump straight in — no sign-up required.'}
            </p>
          </div>

          {/* 4 Sleek 1-Tap Goal Cards */}
          <div className="space-y-2.5">
            {GOAL_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={card.testId}
                  onClick={() => {
                    playClick();
                    onSelectGoal(card.id);
                  }}
                  className="group w-full text-left rounded-2xl bg-[#1A1E2B] hover:bg-[#222738] active:translate-y-[2px] p-3 transition cursor-pointer flex items-center gap-3 shadow-md"
                  style={{
                    border: `1.5px solid ${card.border}`,
                    boxShadow: card.featured
                      ? '0 0 22px rgba(240, 180, 76, 0.14), 0 3px 0 #0A0C12'
                      : '0 3px 0 #0A0C12',
                  }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: card.iconBg,
                      color: card.accent,
                    }}
                  >
                    <Icon className="w-5 h-5" strokeWidth={2.3} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[9.5px] font-extrabold font-latin tracking-wide"
                        style={{ color: card.accent }}
                      >
                        {card.badge}
                      </span>
                    </div>
                    <div
                      className={`text-[13.5px] sm:text-sm font-bold text-[#F5F2EC] leading-snug ${
                        isMy ? 'font-my-heading' : 'font-latin'
                      }`}
                    >
                      {isMy ? card.titleMy : card.titleEn}
                    </div>
                    <p
                      className={`text-[11px] text-[#A1A6B4] line-clamp-2 ${
                        isMy ? 'font-my-body' : 'font-latin leading-snug'
                      }`}
                    >
                      {isMy ? card.subMy : card.subEn}
                    </p>
                  </div>

                  <ChevronRight
                    className="w-4.5 h-4.5 text-[#7A8194] group-hover:text-[#F5F2EC] group-hover:translate-x-0.5 transition shrink-0"
                    strokeWidth={2.4}
                  />
                </button>
              );
            })}
          </div>

          {/* Quiet Reopen Hint */}
          <p
            className={`text-[11px] text-center text-[#7E8596] pt-0.5 ${
              isMy ? 'font-my-body' : 'font-latin'
            }`}
          >
            {isMy
              ? 'အချိန်မရွေး အပေါ် HUD ရှိ "လေ့လာရန်" ခလုတ်မှ ပြန်ဖွင့်နိုင်ပါသည်'
              : 'Reopen anytime via the "Study Hub" pill in the HUD'}
          </p>
        </div>
      </div>
    </div>
  );
};
