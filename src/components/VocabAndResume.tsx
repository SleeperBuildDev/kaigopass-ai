import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  CheckCircle2,
  RotateCw,
  Lock,
  Printer,
  FileText,
  BookMarked,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Layers,
} from 'lucide-react';
import type { VocabCard } from '../data/vocabDeck';
import { speakJapanese } from '../lib/speech';
import { playCardFlip, playClick } from '../lib/gameAudio';
import type { StudentProfile } from '../lib/api';

interface VocabAndResumeProps {
  cards: VocabCard[];
  lang: 'my' | 'en';
  student: StudentProfile | null;
  initialSubTab?: 'vocab' | 'resume';
  onSubTabChange?: (subTab: 'vocab' | 'resume') => void;
  onRequireUpgrade: () => void;
  onGameEvent?: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
}

const SECTOR_META: Record<
  VocabCard['sector'],
  { label: string; stripe: string; badgeText: string }
> = {
  kaigo: { label: 'Kaigo', stripe: '#23B98E', badgeText: '#23B98E' },
  food_service: { label: 'Food Service', stripe: '#E05263', badgeText: '#E05263' },
  food_mfg: { label: 'Food Mfg', stripe: '#E6AE4C', badgeText: '#E6AE4C' },
  jft_hospitality: { label: 'JFT & Hotel', stripe: '#7C8CF8', badgeText: '#9DA9FA' },
};

const MOTIVATION_TEMPLATES = {
  kaigo: {
    label: 'Kaigo (介護)',
    ja: '私はミャンマーで高齢者の方のお世話をした経験があり、日本の高い介護技術と相手を尊重する心を学びたいと考えております。特定技能（介護）として、利用者様が毎日安心して笑顔で過ごせるよう、丁寧な声かけと安全な介助に努めてまいります。',
  },
  food: {
    label: 'Food Service (外食業)',
    ja: '日本の清潔な衛生管理（HACCP）と心のこもったおもてなしに深く感銘を受けました。特定技能（外食業）として、安全な調理作業と丁寧な接客を徹底し、お客様に喜んでいただける店舗づくりに貢献したいと考えております。',
  },
  mfg: {
    label: 'Food Mfg (飲食料品製造)',
    ja: '日本の食品製造現場における徹底した品質管理と5S活動に強い関心を持っております。決められた衛生ルールと安全手順を正確に守り、安心・安全な食品を届けるチームの一員として責任を持って働きたいです。',
  },
};

export const VocabAndResume: React.FC<VocabAndResumeProps> = ({
  cards,
  lang,
  student,
  initialSubTab,
  onSubTabChange,
  onRequireUpgrade,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  const [subTab, setSubTab] = useState<'vocab' | 'resume'>(initialSubTab || 'vocab');
  const [viewMode, setViewMode] = useState<'deck' | 'list'>('deck');
  const [sector, setSector] = useState<
    'all' | 'kaigo' | 'food_service' | 'food_mfg' | 'jft_hospitality'
  >('all');
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [listFlipped, setListFlipped] = useState<Record<string, boolean>>({});

  const [known, setKnown] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('kp_known_vocab') || '{}');
    } catch {
      return {};
    }
  });
  const awardedVocabRef = useRef<Set<string>>(
    new Set(Object.keys(known).filter((k) => Boolean(known[k]))),
  );

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // JIS Rirekisho state
  const [fullName, setFullName] = useState(student?.name || 'MAY THET KHINE');
  const [katakana, setKatakana] = useState('メイ テッ カイン');
  const [dob, setDob] = useState('2003-05-14');
  const [gender, setGender] = useState('女 (Female)');
  const [phone, setPhone] = useState(student?.phone || '09-790-123-456');
  const [email, setEmail] = useState('applicant@example.com');
  const [address, setAddress] = useState('Yangon, Myanmar');
  const [education, setEducation] = useState(
    '2020年 3月  Basic Education High School (Yangon) 卒業\n2025年 9月  Yangon Japanese Language School 修了',
  );
  const [certs, setCerts] = useState(
    '2025年 12月  JLPT N4 合格\n2026年 6月  介護技能評価試験 (SSW Kaigo Skills) 合格\n2026年 6月  介護日本語評価試験 (SSW Kaigo Japanese) 合格',
  );
  const [motivation, setMotivation] = useState(MOTIVATION_TEMPLATES.kaigo.ja);

  const filtered = useMemo(() => {
    const list = sector === 'all' ? cards : cards.filter((c) => c.sector === sector);
    return isPro ? list : list.slice(0, 30);
  }, [cards, sector, isPro]);

  const totalMatching =
    sector === 'all' ? cards.length : cards.filter((c) => c.sector === sector).length;
  const knownCount = Object.values(known).filter(Boolean).length;
  const masteryPct = cards.length > 0 ? Math.round((knownCount / cards.length) * 100) : 0;

  useEffect(() => {
    setCardIndex(0);
    setCardFlipped(false);
  }, [sector]);

  const safeIndex = filtered.length > 0 ? Math.min(cardIndex, filtered.length - 1) : 0;
  const activeCard = filtered[safeIndex];

  function switchSubTab(nextTab: 'vocab' | 'resume') {
    playClick();
    setSubTab(nextTab);
    onSubTabChange?.(nextTab);
  }

  function markKnownState(id: string, nextVal: boolean) {
    const next = { ...known, [id]: nextVal };
    setKnown(next);
    localStorage.setItem('kp_known_vocab', JSON.stringify(next));

    if (nextVal && !awardedVocabRef.current.has(id)) {
      awardedVocabRef.current.add(id);
      onGameEvent?.('correct', 10, 'vocab');
    } else {
      playClick();
    }
  }

  function advanceDeck(delta: number) {
    if (filtered.length === 0) return;
    playClick();
    setCardFlipped(false);
    setCardIndex((prev) => (prev + delta + filtered.length) % filtered.length);
  }

  function handleAgain() {
    if (!activeCard) return;
    markKnownState(activeCard.id, false);
    setCardFlipped(false);
    setCardIndex((prev) => (prev + 1) % filtered.length);
  }

  function handleGotIt() {
    if (!activeCard) return;
    markKnownState(activeCard.id, true);
    setCardFlipped(false);
    setCardIndex((prev) => (prev + 1) % filtered.length);
  }

  return (
    <div className="space-y-6">
      {/* Header + Clean Segmented Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <h2
          className={
            isMy
              ? 'font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
              : 'text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
          }
        >
          {subTab === 'vocab'
            ? isMy
              ? 'SSW ဝေါဟာရ Flashcards'
              : 'SSW Vocab Flashcards'
            : isMy
              ? 'ဂျပန် JIS ကိုယ်ရေးရာဇဝင်'
              : 'Japanese JIS Resume'}
        </h2>

        <div className="inline-flex rounded-2xl bg-[#0D0F14] p-1 self-start">
          <button
            type="button"
            onClick={() => switchSubTab('vocab')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'vocab'
                ? 'bg-[#242836] text-[#F5F2EC]'
                : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'Flashcards' : 'Flashcards'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => switchSubTab('resume')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'resume'
                ? 'bg-[#242836] text-[#F5F2EC]'
                : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'JIS Resume' : 'JIS Resume'}
            </span>
          </button>
        </div>
      </div>

      {/* ===== SINGLE-CARD SRS FLASHCARDS ===== */}
      {subTab === 'vocab' && (
        <div className="space-y-5">
          {/* Sector Chips & Slim Mastery Bar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                {[
                  { id: 'all', label: isMy ? 'အားလုံး' : 'All' },
                  { id: 'kaigo', label: 'Kaigo' },
                  { id: 'food_service', label: 'Food Service' },
                  { id: 'food_mfg', label: 'Food Mfg' },
                  { id: 'jft_hospitality', label: 'JFT / Hotel' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setSector(tab.id as typeof sector);
                    }}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      sector === tab.id
                        ? 'bg-[#E6AE4C] text-[#12141A]'
                        : 'bg-[#1B1E27] text-[#A1A6B4] hover:text-[#F5F2EC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-xl bg-[#0D0F14] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setViewMode('deck');
                  }}
                  aria-label="Single card view"
                  className={`p-2 rounded-lg cursor-pointer transition ${
                    viewMode === 'deck' ? 'bg-[#242836] text-[#F5F2EC]' : 'text-[#6E6C67]'
                  }`}
                >
                  <Layers className="w-4 h-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setViewMode('list');
                  }}
                  aria-label="List view"
                  className={`p-2 rounded-lg cursor-pointer transition ${
                    viewMode === 'list' ? 'bg-[#242836] text-[#F5F2EC]' : 'text-[#6E6C67]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" strokeWidth={2.2} />
                </button>
              </div>
            </div>

            {/* Slim Mastery Progress */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-2 rounded-full bg-[#0D0F14] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#23B98E] transition-all duration-300"
                  style={{ width: `${Math.max(masteryPct, knownCount > 0 ? 4 : 0)}%` }}
                />
              </div>
              <span className="text-xs font-bold font-latin text-[#23B98E] shrink-0">
                {knownCount} / {cards.length}
              </span>
            </div>
          </div>

          {/* DEFAULT: FOCUSED SINGLE INTERACTIVE FLIP CARD */}
          {viewMode === 'deck' && activeCard && (
            <div className="max-w-[420px] mx-auto space-y-4 pt-1">
              {/* Card Counter + Prev/Next */}
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => advanceDeck(-1)}
                  className="w-9 h-9 rounded-full bg-[#1B1E27] hover:bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition"
                  aria-label="Previous card"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={2.4} />
                </button>
                <span className="text-xs font-extrabold font-latin text-[#A1A6B4]">
                  {safeIndex + 1} / {totalMatching}
                </span>
                <button
                  type="button"
                  onClick={() => advanceDeck(1)}
                  className="w-9 h-9 rounded-full bg-[#1B1E27] hover:bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition"
                  aria-label="Next card"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={2.4} />
                </button>
              </div>

              {/* Large Tactile Flip Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  playCardFlip();
                  setCardFlipped((f) => !f);
                }}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    playCardFlip();
                    setCardFlipped((f) => !f);
                  }
                }}
                className="relative overflow-hidden rounded-[24px] bg-[#1B1E27] border-2 border-[#2E3342] shadow-[0_6px_0_#0A0C10] min-h-[320px] p-6 flex flex-col justify-between cursor-pointer select-none transition active:translate-y-0.5"
              >
                {/* Top Sector Accent Stripe */}
                <div
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ backgroundColor: SECTOR_META[activeCard.sector].stripe }}
                />

                {/* Card Top Meta Row */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-bold"
                      style={{ color: SECTOR_META[activeCard.sector].badgeText }}
                    >
                      {SECTOR_META[activeCard.sector].label}
                    </span>
                    {known[activeCard.id] && (
                      <CheckCircle2 className="w-4 h-4 text-[#23B98E]" strokeWidth={2.4} />
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakJapanese(activeCard.kanji, 0.85);
                    }}
                    className="w-10 h-10 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#E6AE4C] flex items-center justify-center cursor-pointer transition"
                    aria-label="Listen Japanese word"
                  >
                    <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                  </button>
                </div>

                {/* Front vs Back Content */}
                {!cardFlipped ? (
                  <div className="my-auto py-8 text-center space-y-4">
                    <div className="font-jp text-[40px] sm:text-[44px] font-bold text-[#F5F2EC] leading-tight">
                      {activeCard.kanji}
                    </div>
                    <div className="font-jp text-sm text-[#A1A6B4]">{activeCard.reading}</div>
                  </div>
                ) : (
                  <div className="my-auto py-3 space-y-3.5 text-center">
                    <div>
                      <div className="font-jp text-2xl font-bold text-[#F5F2EC]">
                        {activeCard.kanji}
                      </div>
                      <div className="font-jp text-xs text-[#E6AE4C] mt-1">
                        {activeCard.reading} ({activeCard.romaji})
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-my-heading text-lg font-bold text-[#23B98E]">
                        {activeCard.my}
                      </div>
                      <div className="text-xs text-[#A1A6B4]">{activeCard.en}</div>
                    </div>

                    <div className="rounded-2xl bg-[#0D0F14] p-3.5 text-left space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-jp text-xs font-semibold text-[#F5F2EC] leading-relaxed">
                          {activeCard.example_ja}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakJapanese(activeCard.example_ja, 0.88);
                          }}
                          className="w-7 h-7 rounded-full bg-[#242836] text-[#E6AE4C] flex items-center justify-center shrink-0 cursor-pointer"
                          aria-label="Listen example sentence"
                        >
                          <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                        </button>
                      </div>
                      <p className="font-my-body text-xs text-[#A1A6B4]">
                        {activeCard.example_my}
                      </p>
                    </div>
                  </div>
                )}

                {/* Flip Hint Footer */}
                <div className="flex items-center justify-center gap-1.5 text-xs text-[#6E6C67]">
                  <RotateCw className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span className={isMy ? 'font-my-body' : ''}>
                    {cardFlipped
                      ? isMy
                        ? 'ရှေ့ဘက်ပြန်လှန်ရန် နှိပ်ပါ'
                        : 'Tap to see Kanji'
                      : isMy
                        ? 'အဓိပ္ပာယ်နှင့် ဥပမာကြည့်ရန် နှိပ်ပါ'
                        : 'Tap card to flip'}
                  </span>
                </div>
              </div>

              {/* Tactile Bottom SRS Pair: Again | Got It */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleAgain}
                  className="btn-tactile btn-neutral min-h-[52px] rounded-2xl text-sm font-bold cursor-pointer"
                >
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'ပြန်လေ့ကျင့်မည်' : 'Again'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleGotIt}
                  className="btn-tactile btn-jade min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={2.4} />
                  <span className={isMy ? 'font-my-heading' : ''}>
                    {isMy ? 'မှတ်မိပြီ' : 'Got It'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* OPTIONAL COMPACT LIST VIEW */}
          {viewMode === 'list' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filtered.map((c) => {
                const isFlip = Boolean(listFlipped[c.id]);
                const isKnown = Boolean(known[c.id]);
                return (
                  <div
                    key={c.id}
                    className={`rounded-[20px] bg-[#1B1E27] p-4 flex flex-col justify-between gap-3 transition ${
                      isKnown ? 'ring-2 ring-[#23B98E]/40' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold"
                        style={{ color: SECTOR_META[c.sector].badgeText }}
                      >
                        {SECTOR_META[c.sector].label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakJapanese(c.kanji, 0.85)}
                          className="w-8 h-8 rounded-full bg-[#242836] text-[#E6AE4C] flex items-center justify-center cursor-pointer"
                          aria-label="Speak word"
                        >
                          <Volume2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                        </button>
                        <button
                          type="button"
                          onClick={() => markKnownState(c.id, !isKnown)}
                          className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                            isKnown
                              ? 'bg-[#132A23] text-[#23B98E]'
                              : 'bg-[#0D0F14] text-[#6E6C67] hover:text-[#F5F2EC]'
                          }`}
                          aria-label="Mark mastered"
                        >
                          <CheckCircle2 className="w-4 h-4" strokeWidth={2.2} />
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() => setListFlipped((f) => ({ ...f, [c.id]: !f[c.id] }))}
                      className="cursor-pointer space-y-1"
                    >
                      <div className="font-jp text-2xl font-bold text-[#F5F2EC]">{c.kanji}</div>
                      <div className="font-jp text-xs text-[#E6AE4C]">
                        {c.reading} ({c.romaji})
                      </div>
                      <div className="font-my-heading text-sm font-bold text-[#23B98E] pt-1">
                        {c.my}
                      </div>
                      <div className="text-xs text-[#A1A6B4]">{c.en}</div>
                      {isFlip && (
                        <div className="mt-2.5 p-3 rounded-xl bg-[#0D0F14] space-y-1">
                          <p className="font-jp text-xs text-[#F5F2EC]">{c.example_ja}</p>
                          <p className="font-my-body text-xs text-[#A1A6B4]">{c.example_my}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quiet Pro Unlock Row if Free */}
          {!isPro && totalMatching > filtered.length && (
            <div className="max-w-[600px] mx-auto rounded-[24px] bg-[#1B1E27] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#2D151B] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-[#E05263]" strokeWidth={2.2} />
                </div>
                <p className="font-my-body text-sm text-[#F5F2EC]">
                  {isMy
                    ? `ကျန်ရှိသော ဝေါဟာရကတ် ${totalMatching - filtered.length} ခုလုံးကို Offline လေ့ကျင့်ရန် Pro ဖွင့်လှစ်ပါ။`
                    : `Unlock all ${totalMatching - filtered.length} remaining specialized SSW flashcards with Pro.`}
                </p>
              </div>
              <button
                type="button"
                onClick={onRequireUpgrade}
                className="btn-tactile btn-vermilion shrink-0 px-5 min-h-[48px] rounded-2xl text-xs font-bold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'Pro ဖွင့်မည်' : 'Unlock Pro'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ===== COMPLETE PRINTABLE JIS RIREKISHO BUILDER ===== */}
      {subTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Input Form (Hidden during Print) */}
          <div className="lg:col-span-5 rounded-[24px] bg-[#1B1E27] p-5 space-y-4 no-print">
            <h3 className="font-my-heading text-base font-bold text-[#F5F2EC]">
              {isMy ? 'သင်၏အချက်အလက်များ ဖြည့်သွင်းပါ' : 'Enter Your Details'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                  {isMy ? 'အမည် (အင်္ဂလိပ်)' : 'Full Name (Romaji)'}
                </label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                  フリガナ (Katakana)
                </label>
                <input
                  value={katakana}
                  onChange={(e) => setKatakana(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] font-jp text-sm focus:border-[#23B98E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                  {isMy ? 'မွေးသက္ကရာဇ်' : 'Date of Birth'}
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                  {isMy ? 'ကျား / မ' : 'Gender'}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none"
                >
                  <option value="女 (Female)">女 (Female)</option>
                  <option value="男 (Male)">男 (Male)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                  {isMy ? 'ဖုန်းနံပါတ်' : 'Phone'}
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">Email</label>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                {isMy ? 'လိပ်စာ' : 'Current Address'}
              </label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                学歴・職歴 ({isMy ? 'ပညာအရည်အချင်းနှင့် အလုပ်အတွေ့အကြုံ' : 'Education & Work'})
              </label>
              <textarea
                rows={3}
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] font-jp text-xs focus:border-[#23B98E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#A1A6B4] mb-1">
                免許・資格 ({isMy ? 'JLPT / JFT / SSW လက်မှတ်များ' : 'Certificates'})
              </label>
              <textarea
                rows={3}
                value={certs}
                onChange={(e) => setCerts(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] font-jp text-xs focus:border-[#23B98E] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#A1A6B4] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E6AE4C]" strokeWidth={2.2} />
                <span>志望動機 ({isMy ? 'အလုပ်လျှောက်ရည်ရွယ်ချက်' : 'Motivation'})</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(MOTIVATION_TEMPLATES).map(([k, tpl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      playClick();
                      setMotivation(tpl.ja);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-semibold text-[#F5F2EC] cursor-pointer transition"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] font-jp text-xs focus:border-[#23B98E] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-tactile btn-jade w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" strokeWidth={2.2} />
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'JIS ကိုယ်ရေးရာဇဝင် PDF ထုတ်မည်' : 'Export / Print JIS Resume PDF'}
              </span>
            </button>
          </div>

          {/* Authentic Printable JIS Rirekisho Sheet */}
          <div className="lg:col-span-7">
            <div className="print-only-sheet rounded-[24px] bg-[#1B1E27] p-5 sm:p-7 space-y-4 font-jp text-[#F5F2EC]">
              <div className="flex items-end justify-between border-b-2 border-[#2E3342] pb-3">
                <div>
                  <h3 className="text-2xl font-bold tracking-[0.35em]">履 歴 書</h3>
                  <p className="text-[11px] text-[#A1A6B4] font-latin">
                    Japanese Industrial Standards (JIS) SSW Format
                  </p>
                </div>
                <span className="text-xs text-[#A1A6B4]">
                  {new Date().toISOString().slice(0, 10)} 現在
                </span>
              </div>

              <div className="grid grid-cols-12 gap-3 rounded-2xl p-4 bg-[#0D0F14]">
                <div className="col-span-8 space-y-2">
                  <div className="border-b border-[#242836] pb-1">
                    <span className="text-[10px] text-[#A1A6B4] block">フリガナ</span>
                    <span className="text-xs text-[#E6AE4C]">{katakana}</span>
                  </div>
                  <div className="border-b border-[#242836] pb-1.5">
                    <span className="text-[10px] text-[#A1A6B4] block">氏 名</span>
                    <span className="text-lg font-bold">{fullName}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-[#A1A6B4] block">生年月日</span>
                      <span>{dob}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#A1A6B4] block">性別</span>
                      <span>{gender}</span>
                    </div>
                  </div>
                </div>
                <div className="col-span-4 border border-dashed border-[#2E3342] rounded-xl flex items-center justify-center text-center p-2 text-[10px] text-[#A1A6B4]">
                  証明写真
                  <br />
                  30mm x 40mm
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs rounded-2xl p-4 bg-[#0D0F14]">
                <div>
                  <span className="text-[#A1A6B4]">現住所: </span>
                  {address}
                </div>
                <div>
                  <span className="text-[#A1A6B4]">電話: </span>
                  {phone}
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#A1A6B4]">Email: </span>
                  {email}
                </div>
              </div>

              <div className="rounded-2xl p-4 bg-[#0D0F14] space-y-1.5">
                <div className="text-xs font-bold text-[#E6AE4C] border-b border-[#242836] pb-1.5">
                  学歴・職歴 (Education &amp; Experience)
                </div>
                <pre className="whitespace-pre-wrap text-xs font-jp leading-relaxed text-[#F5F2EC]">
                  {education}
                </pre>
              </div>

              <div className="rounded-2xl p-4 bg-[#0D0F14] space-y-1.5">
                <div className="text-xs font-bold text-[#E6AE4C] border-b border-[#242836] pb-1.5">
                  免許・資格 (Licenses &amp; SSW Exams)
                </div>
                <pre className="whitespace-pre-wrap text-xs font-jp leading-relaxed text-[#F5F2EC]">
                  {certs}
                </pre>
              </div>

              <div className="rounded-2xl p-4 bg-[#0D0F14] space-y-1.5">
                <div className="text-xs font-bold text-[#E6AE4C] border-b border-[#242836] pb-1.5">
                  志望動機・自己PR (Motivation)
                </div>
                <p className="text-xs leading-relaxed text-[#F5F2EC]">{motivation}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
