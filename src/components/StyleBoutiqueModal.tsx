import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Flame,
  Gem,
  Loader2,
  Lock,
  Music,
  ShieldCheck,
  Shirt,
  Smile,
  Sparkles,
  Upload,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  EMOTE_CATALOG,
  GEM_PACKS,
  OUTFIT_CATALOG,
  PRO_BONUS_GEMS,
  getOutfitById,
  isEmoteOwned,
  isOutfitOwned,
  type EmoteDef,
  type GemPackDef,
  type OutfitDef,
} from '../openworld/cosmeticsCatalog';
import {
  compressImageToDataUrl,
  formatMmk,
  submitKpayPayment,
  type AppSettings,
  type StudentProfile,
} from '../lib/api';
import { playClick } from '../lib/gameAudio';
import { playOwCoinReward } from '../openworld/openWorldAudio';

export type BoutiqueTab = 'outfits' | 'emotes' | 'gems';

export interface StyleBoutiqueModalProps {
  lang: 'my' | 'en';
  isPro: boolean;
  coins: number;
  gems: number;
  equippedOutfitId: string;
  previewOutfitId: string | null;
  ownedOutfits: readonly string[];
  ownedEmotes: readonly string[];
  settings: AppSettings;
  student: StudentProfile | null;
  initialTab?: BoutiqueTab;
  onPreviewOutfit: (outfitId: string | null) => void;
  onPreviewEmote: (emoteId: string) => void;
  onEquipOutfit: (outfitId: string) => void;
  onBuyOutfit: (outfit: OutfitDef) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onBuyEmote: (emote: EmoteDef) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onTriggerEmote: (emoteId: string) => void;
  onRequireAuth: () => void;
  onPaymentSubmitted: () => void;
  onOpenProUpgrade?: () => void;
  onClose: () => void;
}

type TierFilter = 'all' | 'free' | 'coins' | 'legendary';

function renderEmoteIcon(emote: EmoteDef) {
  switch (emote.vfx) {
    case 'huss_grind_flame':
      return <Flame className="w-4 h-4" strokeWidth={2.3} />;
    case 'sakura_tornado':
      return <Wind className="w-4 h-4" strokeWidth={2.3} />;
    case 'golden_torii':
      return <Crown className="w-4 h-4" strokeWidth={2.3} />;
    case 'neon_boombox_dance':
      return <Music className="w-4 h-4" strokeWidth={2.3} />;
    case 'giant_mochi_summon':
      return <Sparkles className="w-4 h-4" strokeWidth={2.3} />;
    case 'lightning_kanji_slash':
      return <Zap className="w-4 h-4" strokeWidth={2.3} />;
    default:
      return <Smile className="w-4 h-4" strokeWidth={2.2} />;
  }
}

export const StyleBoutiqueModal: React.FC<StyleBoutiqueModalProps> = ({
  lang,
  isPro,
  coins,
  gems,
  equippedOutfitId,
  previewOutfitId,
  ownedOutfits,
  ownedEmotes,
  settings,
  student,
  initialTab = 'outfits',
  onPreviewOutfit,
  onPreviewEmote,
  onEquipOutfit,
  onBuyOutfit,
  onBuyEmote,
  onTriggerEmote,
  onRequireAuth,
  onPaymentSubmitted,
  onOpenProUpgrade,
  onClose,
}) => {
  const isMy = lang === 'my';
  const [tab, setTab] = useState<BoutiqueTab>(initialTab);
  const [filter, setFilter] = useState<TierFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // KP Gems KBZPay Top-Up state
  const [selectedPackId, setSelectedPackId] = useState<GemPackDef['id']>('gems_1200');
  const [txId, setTxId] = useState('');
  const [senderName, setSenderName] = useState(student?.name || '');
  const [slipPreview, setSlipPreview] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [submittingGem, setSubmittingGem] = useState(false);
  const [gemMsg, setGemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedPack = useMemo(
    () => GEM_PACKS.find((p) => p.id === selectedPackId) ?? GEM_PACKS[1],
    [selectedPackId],
  );

  const onCloseRef = useRef(onClose);
  const onPreviewOutfitRef = useRef(onPreviewOutfit);
  onCloseRef.current = onClose;
  onPreviewOutfitRef.current = onPreviewOutfit;

  // Clear preview strictly on unmount & allow Escape to close cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onPreviewOutfitRef.current(null);
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      onPreviewOutfitRef.current(null);
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const filteredOutfits = useMemo(() => {
    return OUTFIT_CATALOG.filter((o) => {
      if (filter === 'all') return true;
      if (filter === 'free') return o.tier === 'free';
      if (filter === 'coins') return o.tier === 'coins';
      return o.tier === 'gems' || o.tier === 'pro_exclusive';
    });
  }, [filter]);

  const filteredEmotes = useMemo(() => {
    return EMOTE_CATALOG.filter((e) => {
      if (filter === 'all') return true;
      if (filter === 'free') return e.tier === 'free';
      if (filter === 'coins') return e.tier === 'coins';
      return e.tier === 'gems' || e.tier === 'pro_exclusive';
    });
  }, [filter]);

  const activePreviewOutfit = previewOutfitId ? getOutfitById(previewOutfitId) : null;

  async function handleOutfitAction(outfit: OutfitDef) {
    playClick();
    onPreviewOutfit(outfit.id);
    const owned = isOutfitOwned(outfit.id, ownedOutfits, isPro);
    if (owned) {
      onEquipOutfit(outfit.id);
      setFeedback({
        type: 'ok',
        text: isMy
          ? `${outfit.nameMy} ကို ဝတ်ဆင်လိုက်ပါပြီ!`
          : `Equipped ${outfit.nameEn}!`,
      });
      return;
    }

    if (outfit.tier === 'coins' && coins < outfit.priceCoins) {
      setFeedback({
        type: 'err',
        text: isMy
          ? `¥${outfit.priceCoins.toLocaleString()} လိုအပ်ပါသည် — မစ်ရှင်နှင့် 1v1 ပြိုင်ပွဲများဖြေ၍ Coins စုပါ။`
          : `Need ¥${outfit.priceCoins.toLocaleString()} — clear quests or 1v1 duels to earn Coins.`,
      });
      return;
    }

    if ((outfit.tier === 'gems' || outfit.tier === 'pro_exclusive') && gems < outfit.priceGems) {
      setFeedback({
        type: 'err',
        text: isMy
          ? `KP Gems ${outfit.priceGems} လိုအပ်ပါသည် — KBZPay ဖြင့် Gems ဖြည့်သွင်းနိုင်ပါသည်။`
          : `Need ${outfit.priceGems} KP Gems — top up in the KP Gems tab via KBZPay!`,
      });
      setTab('gems');
      return;
    }

    setBusyId(outfit.id);
    try {
      const res = await onBuyOutfit(outfit);
      if (res.ok) {
        playOwCoinReward();
        onEquipOutfit(outfit.id);
        setFeedback({
          type: 'ok',
          text: isMy
            ? `${outfit.nameMy} ကို ဝယ်ယူဝတ်ဆင်ပြီးပါပြီ!`
            : `Unlocked & equipped ${outfit.nameEn}!`,
        });
      } else {
        setFeedback({
          type: 'err',
          text: res.error || (isMy ? 'ဝယ်ယူမှု မအောင်မြင်ပါ' : 'Purchase failed'),
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleEmoteAction(emote: EmoteDef) {
    playClick();
    const owned = isEmoteOwned(emote.id, ownedEmotes, isPro);
    if (owned) {
      onTriggerEmote(emote.id);
      setFeedback({
        type: 'ok',
        text: isMy ? `${emote.nameMy} ပြသနေပါသည်!` : `Performing ${emote.nameEn}!`,
      });
      return;
    }

    onPreviewEmote(emote.id);

    if (emote.tier === 'coins' && coins < emote.priceCoins) {
      setFeedback({
        type: 'err',
        text: isMy
          ? `¥${emote.priceCoins.toLocaleString()} လိုအပ်ပါသည် — 1v1 SSW ပြိုင်ပွဲများမှ Coins စုဆောင်းပါ။`
          : `Need ¥${emote.priceCoins.toLocaleString()} — earn Coins from quests & 1v1 battles.`,
      });
      return;
    }

    if ((emote.tier === 'gems' || emote.tier === 'pro_exclusive') && gems < emote.priceGems) {
      setFeedback({
        type: 'err',
        text: isMy
          ? `KP Gems ${emote.priceGems} လိုအပ်ပါသည် — KP Gems တက်ဘ်တွင် ဖြည့်သွင်းနိုင်ပါသည်။`
          : `Need ${emote.priceGems} KP Gems — top up via KBZPay in the KP Gems tab!`,
      });
      setTab('gems');
      return;
    }

    setBusyId(emote.id);
    try {
      const res = await onBuyEmote(emote);
      if (res.ok) {
        playOwCoinReward();
        onTriggerEmote(emote.id);
        setFeedback({
          type: 'ok',
          text: isMy
            ? `${emote.nameMy} ကို ဝယ်ယူပြီးပါပြီ!`
            : `Unlocked ${emote.nameEn}!`,
        });
      } else {
        setFeedback({
          type: 'err',
          text: res.error || (isMy ? 'ဝယ်ယူမှု မအောင်မြင်ပါ' : 'Purchase failed'),
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  function handleCopyPhone() {
    playClick();
    navigator.clipboard?.writeText(settings.kpay_phone);
    setCopiedPhone(true);
    window.setTimeout(() => setCopiedPhone(false), 1800);
  }

  async function handleSlipFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const dataUrl = await compressImageToDataUrl(f, 900, 0.72);
      setSlipPreview(dataUrl);
    } catch {
      setGemMsg({
        type: 'err',
        text: isMy
          ? 'ပြေစာပုံ ဖတ်မရပါ။ JPG/PNG Screenshot ပုံကို ရွေးပေးပါ။'
          : 'Failed to read slip image. Please pick a JPG/PNG screenshot.',
      });
    }
  }

  async function handleSubmitGemOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!student) {
      onRequireAuth();
      return;
    }
    setGemMsg(null);
    setSubmittingGem(true);
    try {
      const res = await submitKpayPayment({
        student_phone: student.phone,
        student_name: student.name,
        plan_id: selectedPack.id,
        amount_mmk: selectedPack.priceMmk,
        kpay_tx_id: txId,
        sender_name: senderName || student.name,
        slip_image: slipPreview,
      });
      if (!res.ok) {
        setGemMsg({ type: 'err', text: res.error || 'Submission failed.' });
      } else {
        setGemMsg({
          type: 'ok',
          text: isMy
            ? `${selectedPack.gems.toLocaleString()} KP Gems ငွေလွှဲပြေစာ တင်ပြီးပါပြီ (${res.order_code}) — Admin စစ်ဆေးပြီး ၁၅ မိနစ်အတွင်း ထည့်သွင်းပေးပါမည်။`
            : `Submitted ${selectedPack.gems.toLocaleString()} KP Gems order (${res.order_code}) — credited within 15 min after approval!`,
        });
        setTxId('');
        setSlipPreview('');
        onPaymentSubmitted();
      }
    } catch (ex) {
      setGemMsg({ type: 'err', text: ex instanceof Error ? ex.message : 'Network error' });
    } finally {
      setSubmittingGem(false);
    }
  }

  return (
    <div
      data-testid="style-boutique-modal"
      className="fixed inset-0 z-50 flex flex-col justify-end pointer-events-none no-print"
    >
      {/* Top 42% stays completely clear so the Live 3D Avatar Preview shines unobstructed! */}
      <div
        className="flex-1 pointer-events-auto"
        onClick={() => {
          onPreviewOutfit(null);
          onClose();
        }}
      >
        {/* Slim Floating Live 3D Try-On Pill at Top Center */}
        <div className="pt-16 px-3 flex justify-center pointer-events-none">
          <div className="px-3.5 py-1.5 rounded-full bg-[#12141A]/88 sm:backdrop-blur-md border border-[#F0B44C]/45 shadow-xl flex items-center gap-2 max-w-[92vw]">
            <Sparkles className="w-3.5 h-3.5 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
            <span className={`text-[11px] font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
              {activePreviewOutfit
                ? isMy
                  ? `3D အစမ်းဝတ်ကြည့်နေသည်: ${activePreviewOutfit.nameMy}`
                  : `Live 3D Preview: ${activePreviewOutfit.nameEn}`
                : isMy
                  ? 'ဝတ်စုံ သို့မဟုတ် Emote ကို နှိပ်၍ 3D တွင် တိုက်ရိုက်စမ်းကြည့်ပါ'
                  : 'Tap any outfit or emote below to preview live on your 3D avatar'}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Bottom-Drawer Boutique Sheet */}
      <div className="pointer-events-auto feedback-drawer-enter w-full max-w-3xl mx-auto rounded-t-[26px] bg-[#141720]/96 sm:backdrop-blur-xl border-t border-x border-white/14 shadow-[0_-12px_40px_rgba(0,0,0,0.65)] flex flex-col max-h-[60vh] sm:max-h-[56vh] safe-bottom">
        {/* Header + Currency Balances */}
        <div className="px-4 pt-3.5 pb-2.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#E64860]/30 to-[#F0B44C]/30 border border-[#F0B44C]/40 text-[#F0B44C] flex items-center justify-center shrink-0">
              <Shirt className="w-4 h-4" strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <h3 className={`text-sm sm:text-base font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
                {isMy ? 'ကျိုတို ဖက်ရှင်နှင့် Emote ဆိုင်' : 'Kyoto Style & Emote Boutique'}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  data-testid="boutique-coins-balance"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0B44C]/16 text-[#F0B44C] text-[11px] font-extrabold font-latin"
                >
                  <Coins className="w-3 h-3" strokeWidth={2.3} />
                  ¥{coins.toLocaleString()}
                </span>
                <button
                  type="button"
                  data-testid="boutique-gems-balance"
                  onClick={() => {
                    playClick();
                    setTab('gems');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#38BDF8]/18 hover:bg-[#38BDF8]/28 text-[#7DD3FC] text-[11px] font-extrabold font-latin cursor-pointer transition"
                >
                  <Gem className="w-3 h-3 text-[#38BDF8]" strokeWidth={2.3} />
                  {gems.toLocaleString()} KP Gems
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="boutique-close-btn"
            onClick={() => {
              playClick();
              onPreviewOutfit(null);
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close boutique"
          >
            <X className="w-4 h-4" strokeWidth={2.3} />
          </button>
        </div>

        {/* 3 Main Tabs + Optional Tier Filter */}
        <div className="px-4 py-2 border-b border-white/8 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'outfits', my: 'ဝတ်စုံများ (12)', en: 'Outfits (12)', icon: Shirt },
                { id: 'emotes', my: 'Emotes (14)', en: 'Emotes (14)', icon: Sparkles },
                { id: 'gems', my: 'KP Gems', en: 'KP Gems', icon: Gem },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`boutique-tab-${t.id}`}
                  onClick={() => {
                    playClick();
                    setTab(t.id);
                  }}
                  className={`h-8 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    active
                      ? t.id === 'gems'
                        ? 'bg-[#38BDF8] text-[#071926] shadow-sm'
                        : 'bg-[#F0B44C] text-[#1A1305] shadow-sm'
                      : 'bg-[#1F2330] text-[#B8BECB] hover:bg-[#282D3D]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span className={isMy ? 'font-my-heading' : ''}>{isMy ? t.my : t.en}</span>
                </button>
              );
            })}
          </div>

          {tab !== 'gems' && (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: isMy ? 'အားလုံး' : 'All' },
                  { id: 'free', label: 'FREE' },
                  { id: 'coins', label: 'COINS ¥' },
                  { id: 'legendary', label: 'LEGENDARY' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setFilter(f.id);
                  }}
                  className={`h-7 px-2 rounded-lg text-[10px] font-extrabold font-latin cursor-pointer transition ${
                    filter === f.id
                      ? 'bg-white/16 text-[#F5F2EC]'
                      : 'bg-transparent text-[#8F96A8] hover:text-[#F5F2EC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Inline Status Toast */}
        {feedback && (
          <div
            className={`mx-4 mt-2 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 ${
              feedback.type === 'ok'
                ? 'bg-[#132A23] border border-[#28C295]/50 text-[#6EE7C8]'
                : 'bg-[#2D151B] border border-[#E5534B]/50 text-[#FCA5A5]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
            <span className={isMy ? 'font-my-body' : ''}>{feedback.text}</span>
          </div>
        )}

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {tab === 'outfits' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredOutfits.map((outfit) => {
                const owned = isOutfitOwned(outfit.id, ownedOutfits, isPro);
                const equipped = equippedOutfitId === outfit.id;
                const previewing = previewOutfitId === outfit.id;
                const isLegendary = outfit.tier === 'gems' || outfit.tier === 'pro_exclusive';
                const isBusy = busyId === outfit.id;

                return (
                  <div
                    key={outfit.id}
                    data-testid={`outfit-card-${outfit.id}`}
                    onClick={() => {
                      playClick();
                      onPreviewOutfit(outfit.id);
                    }}
                    className={`rounded-2xl p-3 border-2 transition cursor-pointer flex flex-col justify-between gap-2 ${
                      previewing
                        ? 'bg-[#242838] border-[#F0B44C] shadow-lg'
                        : isLegendary
                          ? 'bg-gradient-to-br from-[#231926]/95 via-[#1C1E2B]/95 to-[#241B18]/95 border-[#F0B44C]/45 hover:border-[#F0B44C]/85'
                          : 'bg-[#1B1E29] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Dual-Tone Blocky Outfit Swatch */}
                      <div
                        className="w-11 h-11 rounded-xl shrink-0 relative overflow-hidden border shadow-inner flex flex-col"
                        style={{ borderColor: isLegendary ? outfit.palette.auraPrimaryHex : 'rgba(255,255,255,0.16)' }}
                      >
                        <div className="flex-1" style={{ backgroundColor: outfit.palette.topHex }} />
                        <div className="h-2" style={{ backgroundColor: outfit.palette.topAccentHex }} />
                        <div className="h-3.5" style={{ backgroundColor: outfit.palette.bottomHex }} />
                        {isLegendary && (
                          <span
                            className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full ring-2 ring-black/40"
                            style={{ backgroundColor: outfit.palette.auraPrimaryHex }}
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold font-latin uppercase ${
                              outfit.tier === 'free'
                                ? 'bg-[#28C295]/20 text-[#28C295]'
                                : outfit.tier === 'coins'
                                  ? 'bg-[#F0B44C]/20 text-[#F0B44C]'
                                  : outfit.tier === 'pro_exclusive'
                                    ? 'bg-[#F0B44C] text-[#1A1305]'
                                    : 'bg-gradient-to-r from-[#E64860] to-[#F0B44C] text-[#140B0E]'
                            }`}
                          >
                            {outfit.tier === 'gems' ? 'LEGENDARY GEMS' : outfit.badgeLabel}
                          </span>
                          {equipped && (
                            <span className="px-1.5 py-0.5 rounded bg-[#28C295]/25 text-[#6EE7C8] text-[9px] font-extrabold font-latin">
                              EQUIPPED
                            </span>
                          )}
                        </div>
                        <div className={`text-xs font-bold text-[#F5F2EC] leading-snug mt-0.5 ${isMy ? 'font-my-heading' : ''}`}>
                          {isMy ? outfit.nameMy : outfit.nameEn}
                        </div>
                        <div className="font-jp text-[10px] text-[#F0B44C]">{outfit.nameJp}</div>
                      </div>
                    </div>

                    <p className={`text-[11px] text-[#A9B0C0] leading-snug line-clamp-2 ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? outfit.descMy : outfit.descEn}
                    </p>

                    {outfit.aura !== 'none' && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 border border-[#F0B44C]/30 text-[10px] font-bold text-[#FFD580] self-start">
                        <Sparkles className="w-3 h-3 shrink-0" strokeWidth={2.3} />
                        <span className={isMy ? 'font-my-body' : ''}>
                          3D Aura: {isMy ? outfit.auraLabelMy : outfit.auraLabelEn}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                      <span className="text-[10px] font-semibold text-[#8F96A8]">
                        {previewing
                          ? isMy
                            ? '3D ကြည့်နေသည်'
                            : 'Previewing 3D'
                          : isMy
                            ? 'နှိပ်၍ 3D ကြည့်ပါ'
                            : 'Tap to Preview'}
                      </span>

                      <button
                        type="button"
                        data-testid={`outfit-action-${outfit.id}`}
                        disabled={equipped || isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOutfitAction(outfit);
                        }}
                        className={`h-8 px-3 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition ${
                          equipped
                            ? 'bg-[#132A23] text-[#28C295] border border-[#28C295]/40 cursor-default'
                            : owned
                              ? 'bg-[#28C295] hover:bg-[#32d4a5] text-[#071C15]'
                              : outfit.tier === 'coins'
                                ? 'bg-[#F0B44C] hover:bg-[#f6c366] text-[#1A1305]'
                                : 'bg-gradient-to-r from-[#E64860] to-[#F0B44C] text-[#160B0E]'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : equipped ? (
                          <>
                            <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                            <span>{isMy ? 'ဝတ်ထားသည်' : 'Equipped'}</span>
                          </>
                        ) : owned ? (
                          <span>{isMy ? 'ဝတ်မည်' : 'Equip'}</span>
                        ) : outfit.tier === 'coins' ? (
                          <>
                            <Coins className="w-3.5 h-3.5" strokeWidth={2.3} />
                            <span className="font-latin">¥{outfit.priceCoins.toLocaleString()}</span>
                          </>
                        ) : (
                          <>
                            <Gem className="w-3.5 h-3.5" strokeWidth={2.3} />
                            <span className="font-latin">{outfit.priceGems}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'emotes' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredEmotes.map((emote) => {
                const owned = isEmoteOwned(emote.id, ownedEmotes, isPro);
                const isLegendary = emote.tier === 'gems' || emote.tier === 'pro_exclusive';
                const isBusy = busyId === emote.id;

                return (
                  <div
                    key={emote.id}
                    data-testid={`emote-card-${emote.id}`}
                    onClick={() => {
                      playClick();
                      onPreviewEmote(emote.id);
                    }}
                    className={`rounded-2xl p-3 border-2 transition cursor-pointer flex flex-col justify-between gap-2 ${
                      isLegendary
                        ? 'bg-gradient-to-br from-[#231926]/95 via-[#1C1E2B]/95 to-[#16222E]/95 border-[#F0B44C]/45 hover:border-[#38BDF8]/80'
                        : 'bg-[#1B1E29] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${emote.accentHex}24`,
                          color: emote.accentHex,
                          border: `1px solid ${emote.accentHex}55`,
                        }}
                      >
                        {renderEmoteIcon(emote)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold font-latin uppercase ${
                              emote.tier === 'free'
                                ? 'bg-[#28C295]/20 text-[#28C295]'
                                : emote.tier === 'coins'
                                  ? 'bg-[#F0B44C]/20 text-[#F0B44C]'
                                  : emote.tier === 'pro_exclusive'
                                    ? 'bg-[#F0B44C] text-[#1A1305]'
                                    : 'bg-gradient-to-r from-[#E64860] to-[#F0B44C] text-[#140B0E]'
                            }`}
                          >
                            {emote.tier === 'gems' ? 'LEGENDARY VFX' : emote.badgeLabel}
                          </span>
                          {emote.joinableDance && (
                            <span className="px-1.5 py-0.5 rounded bg-[#00F0FF]/20 text-[#67E8F9] text-[9px] font-extrabold font-latin">
                              JOINABLE DANCE
                            </span>
                          )}
                        </div>
                        <div className={`text-xs font-bold text-[#F5F2EC] leading-snug mt-0.5 ${isMy ? 'font-my-heading' : ''}`}>
                          {isMy ? emote.nameMy : emote.nameEn}
                        </div>
                        <div className="font-jp text-[10px] text-[#F0B44C]">
                          {emote.bubbleJa} / {emote.bubbleMy}
                        </div>
                      </div>
                    </div>

                    <p className={`text-[11px] text-[#A9B0C0] leading-snug line-clamp-2 ${isMy ? 'font-my-body' : ''}`}>
                      {isMy ? emote.descMy : emote.descEn}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                      <button
                        type="button"
                        data-testid={`emote-preview-${emote.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          playClick();
                          onPreviewEmote(emote.id);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-[#242836] hover:bg-[#2E3345] text-[#D8DCE6] text-[10px] font-bold cursor-pointer transition"
                      >
                        {isMy ? '3D စမ်းကြည့်' : 'Preview 3D'}
                      </button>

                      <button
                        type="button"
                        data-testid={`emote-action-${emote.id}`}
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEmoteAction(emote);
                        }}
                        className={`h-8 px-3 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition ${
                          owned
                            ? 'bg-[#28C295] hover:bg-[#32d4a5] text-[#071C15]'
                            : emote.tier === 'coins'
                              ? 'bg-[#F0B44C] hover:bg-[#f6c366] text-[#1A1305]'
                              : 'bg-gradient-to-r from-[#E64860] to-[#F0B44C] text-[#160B0E]'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : owned ? (
                          <span>{isMy ? 'လုပ်ပြမည်' : 'Perform'}</span>
                        ) : emote.tier === 'coins' ? (
                          <>
                            <Coins className="w-3.5 h-3.5" strokeWidth={2.3} />
                            <span className="font-latin">¥{emote.priceCoins.toLocaleString()}</span>
                          </>
                        ) : (
                          <>
                            <Gem className="w-3.5 h-3.5" strokeWidth={2.3} />
                            <span className="font-latin">{emote.priceGems}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'gems' && (
            <div className="space-y-3">
              {/* Pro Bonus Callout */}
              {!isPro && onOpenProUpgrade && (
                <div className="rounded-2xl bg-[#132A23]/85 border border-[#28C295]/40 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Crown className="w-4 h-4 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
                    <span className={`text-xs text-[#D8F5EC] ${isMy ? 'font-my-body' : ''}`}>
                      {isMy
                        ? `Pro Pass ဖွင့်ပါက +${PRO_BONUS_GEMS} KP Gems အပြင် Golden Sensei နှင့် Golden Torii အခမဲ့ရရှိမည်!`
                        : `Pro Pass includes +${PRO_BONUS_GEMS} Bonus KP Gems + Golden Sensei & Golden Torii FREE!`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      onPreviewOutfit(null);
                      onClose();
                      onOpenProUpgrade();
                    }}
                    className="h-7 px-3 rounded-lg bg-[#F0B44C] text-[#1A1305] text-[11px] font-extrabold cursor-pointer shrink-0"
                  >
                    {isMy ? 'Pro ကြည့်မည်' : 'View Pro'}
                  </button>
                </div>
              )}

              {/* 3 KP Gem Packs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {GEM_PACKS.map((pack) => {
                  const active = selectedPack.id === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      data-testid={`gem-pack-${pack.id}`}
                      onClick={() => {
                        playClick();
                        setSelectedPackId(pack.id);
                      }}
                      className={`rounded-2xl p-3 text-left border-2 transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                        active
                          ? 'bg-[#21273A] border-[#38BDF8] shadow-lg'
                          : 'bg-[#1B1E29] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-sm font-extrabold font-latin text-[#7DD3FC]">
                          <Gem className="w-4 h-4 text-[#38BDF8]" strokeWidth={2.3} />
                          {pack.gems.toLocaleString()}
                        </span>
                        {(pack.badgeEn || pack.badgeMy) && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-extrabold text-[#140C05]"
                            style={{ backgroundColor: pack.accentHex }}
                          >
                            {isMy ? pack.badgeMy : pack.badgeEn}
                          </span>
                        )}
                      </div>
                      <div className={`text-xs font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                        {isMy ? pack.nameMy : pack.nameEn}
                      </div>
                      <div className="text-sm font-extrabold font-latin text-[#F0B44C]">
                        {formatMmk(pack.priceMmk)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* KBZPay Transfer Info + Slip Form */}
              <div className="rounded-2xl bg-[#0D0F14] border border-white/10 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#A1A6B4]">
                      {isMy ? 'KBZPay ငွေလွှဲရန် အကောင့်' : 'Transfer via KBZPay'}
                    </div>
                    <div className="text-sm font-extrabold font-latin text-[#F5F2EC]">
                      {settings.kpay_phone} ({settings.kpay_name})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="h-8 px-3 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-bold text-[#F0B44C] flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedPhone ? (
                      <Check className="w-3.5 h-3.5 text-[#28C295]" strokeWidth={2.5} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" strokeWidth={2.2} />
                    )}
                    <span>{copiedPhone ? (isMy ? 'ကူးပြီး' : 'Copied') : isMy ? 'ဖုန်းနံပါတ်ကူး' : 'Copy Phone'}</span>
                  </button>
                </div>

                {!student ? (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      onRequireAuth();
                    }}
                    className="btn-tactile btn-jade w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" strokeWidth={2.3} />
                    <span className={isMy ? 'font-my-heading' : ''}>
                      {isMy ? 'KP Gems ဝယ်ရန် အကောင့်ဝင်ပါ' : 'Sign In to Top Up KP Gems'}
                    </span>
                  </button>
                ) : (
                  <form onSubmit={handleSubmitGemOrder} className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={txId}
                        onChange={(e) => setTxId(e.target.value)}
                        placeholder={isMy ? 'KBZPay ပြေစာနံပါတ် (နောက်ဆုံး ၆ လုံး+)' : 'KBZPay Tx ID (last 6+ digits)'}
                        className="w-full h-10 px-3 rounded-xl bg-[#1B1E27] border border-white/12 text-xs text-[#F5F2EC] placeholder-[#6E7485] focus:outline-none focus:border-[#38BDF8]"
                      />
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder={isMy ? 'ငွေလွှဲသူ အမည်' : 'Sender Name'}
                        className="w-full h-10 px-3 rounded-xl bg-[#1B1E27] border border-white/12 text-xs text-[#F5F2EC] placeholder-[#6E7485] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="h-9 px-3 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-bold text-[#F5F2EC] inline-flex items-center gap-1.5 cursor-pointer transition">
                        <Upload className="w-3.5 h-3.5 text-[#38BDF8]" strokeWidth={2.2} />
                        <span className={isMy ? 'font-my-heading' : ''}>
                          {slipPreview
                            ? isMy
                              ? 'ပြေစာပုံ ရွေးပြီး'
                              : 'Slip Attached'
                            : isMy
                              ? 'ပြေစာ Screenshot တင်ရန်'
                              : 'Upload Slip Screenshot'}
                        </span>
                        <input type="file" accept="image/*" onChange={handleSlipFile} className="hidden" />
                      </label>

                      <button
                        type="submit"
                        disabled={submittingGem}
                        className="btn-tactile btn-gold flex-1 min-h-[40px] px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {submittingGem ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                        )}
                        <span className={isMy ? 'font-my-heading' : ''}>
                          {isMy
                            ? `${selectedPack.gems.toLocaleString()} Gems (${formatMmk(selectedPack.priceMmk)}) တင်မည်`
                            : `Submit ${selectedPack.gems.toLocaleString()} Gems (${formatMmk(selectedPack.priceMmk)})`}
                        </span>
                      </button>
                    </div>

                    {gemMsg && (
                      <div
                        className={`rounded-xl px-3 py-2 text-xs font-bold ${
                          gemMsg.type === 'ok'
                            ? 'bg-[#132A23] text-[#6EE7C8] border border-[#28C295]/40'
                            : 'bg-[#2D151B] text-[#FCA5A5] border border-[#E5534B]/40'
                        }`}
                      >
                        {gemMsg.text}
                      </div>
                    )}
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StyleBoutiqueModal;
