import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Upload,
  ShieldCheck,
  Clock,
  Ticket,
  Loader2,
  Building2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Gem,
  GraduationCap,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  formatMmk,
  hasTrackAccess,
  redeemCoupon,
  submitKpayPayment,
  type AppSettings,
  type PaymentRecord,
  type StudentProfile,
  type TrackCode,
} from '../lib/api';
import { GEM_PACKS } from '../openworld/cosmeticsCatalog';
import { playClick } from '../lib/gameAudio';

export type UpgradeTrackTab = TrackCode | 'gems';

export interface KpayUpgradeProps {
  lang: 'my' | 'en';
  settings: AppSettings;
  student: StudentProfile | null;
  payments: PaymentRecord[];
  focusTrack?: UpgradeTrackTab;
  questionCount?: number;
  lessonCount?: number;
  keigoCount?: number;
  vocabCount?: number;
  onRequireAuth: () => void;
  onPaymentSubmitted: () => void;
  onStudentUpdated: (s: StudentProfile) => void;
}

interface UpgradePlanOption {
  id: string;
  titleMy: string;
  titleEn: string;
  price: number;
  badge: string;
  popular: boolean;
  perksMy: string[];
  perksEn: string[];
}

interface TrackTabMeta {
  id: UpgradeTrackTab;
  shortLabel: string;
  accentHex: string;
  headingMy: string;
  headingEn: string;
  subMy: string;
  subEn: string;
}

const TRACK_TABS: readonly TrackTabMeta[] = [
  {
    id: 'jlpt_n5',
    shortLabel: 'JLPT N5',
    accentHex: '#F472B6',
    headingMy: 'JLPT N5 ဂျပန်အခြေခံနှင့် အလုပ်ဝင်ပြင်ဆင်မှု',
    headingEn: 'JLPT N5 Foundation & Day-1 Japan Readiness',
    subMy: '育成就労 / Pre-SSW အခြေခံ၊ ခန်းဂျီးရေးဆွဲခန်း၊ အလုပ်ခွင်ဘေးကင်းရေးနှင့် N5 အင်တာဗျူး (自己紹介)',
    subEn: 'Entry visa readiness, touch Kanji stroke lab, safety literacy, and N5 self-intro interview.',
  },
  {
    id: 'jlpt_n4',
    shortLabel: 'N4',
    accentHex: '#28C295',
    headingMy: 'JLPT N4 · 特定技能1号 (SSW / JFT A2)',
    headingEn: 'JLPT N4 · SSW Type 1 & JFT-Basic A2',
    subMy: 'ဂျပန်အလုပ်ရှင် အင်တာဗျူး (面接)၊ အလုပ်ချိန်ဇယား (シフト表)၊ လစာစလစ် (給与明細) နှင့် 報連相',
    subEn: 'Employer interview mastery, shift rosters, Japanese pay slips, and fast boss instructions.',
  },
  {
    id: 'jlpt_n3',
    shortLabel: 'N3',
    accentHex: '#F0B44C',
    headingMy: 'JLPT N3 · 特定技能2号 နှင့် Team Leader',
    headingEn: 'JLPT N3 · SSW Type 2 & Supervisor Bridge',
    subMy: '業務日報 / 申し送り / ヒヤリハット အစီရင်ခံစာရေးသားခြင်းနှင့် ရာထူးတိုး အင်တာဗျူး',
    subEn: 'Daily work logs, shift handovers, near-miss reports, natural spoken Japanese & SSW-2 path.',
  },
  {
    id: 'jlpt_n2',
    shortLabel: 'N2',
    accentHex: '#60A5FA',
    headingMy: 'JLPT N2 · 技人国 (E-Visa) နှင့် 正社員',
    headingEn: 'JLPT N2 · Corporate, IT Engineer & Full-Time',
    subMy: 'တိုကျိုကုမ္ပဏီ အင်တာဗျူး၊ စီးပွားရေး Keigo အီးမေးလ်၊ 雇用契約書 နှင့် 職務経歴書',
    subEn: 'Tokyo corporate & IT interviews, formal Keigo emails, contracts, and client de-escalation.',
  },
  {
    id: 'jlpt_n1',
    shortLabel: 'N1',
    accentHex: '#E5534B',
    headingMy: 'JLPT N1 · 高度専門職 (HSP +15) Executive',
    headingEn: 'JLPT N1 · Executive, Bridge-SE & HSP +15',
    subMy: 'NDA စာချုပ်များ၊ 稟議書 အဆိုပြုစာ၊ စာချုပ်ညှိနှိုင်းခြင်းနှင့် မြန်မာ-ဂျပန် တိုက်ရိုက်ဘာသာပြန်',
    subEn: 'Legal/NDA prose, executive decision memos, negotiation roleplays & bilingual interpreting.',
  },
  {
    id: 'all_access',
    shortLabel: 'VIP All-Access',
    accentHex: '#F0B44C',
    headingMy: 'VIP All-Access (JLPT N5–N1 + SSW Pro အားလုံး)',
    headingEn: 'VIP All-Access (All N5–N1 + SSW Pro)',
    subMy: 'JLPT N5 မှ N1 အထိ အဆင့်အားလုံး + SSW Pro + 3D မြို့ ၆ မြို့ + 300 Bonus KP Gems',
    subEn: 'Unlocks every JLPT N5-N1 building, full SSW Pro bank, all 6 Kyoto towns + 300 Bonus Gems.',
  },
  {
    id: 'ssw_pro',
    shortLabel: 'SSW Pro',
    accentHex: '#28C295',
    headingMy: 'SSW Prometric Pro (Kaigo / Food / JFT)',
    headingEn: 'SSW Prometric Pro (Kaigo / Food / JFT)',
    subMy: 'Prometric SSW မေးခွန်းဘဏ်အပြည့်အစုံ၊ AI Keigo အင်တာဗျူးနှင့် JIS Resume (+300 Gems)',
    subEn: 'Complete SSW Prometric CBT bank, AI Keigo interview dojo, and printable JIS Resume.',
  },
  {
    id: 'gems',
    shortLabel: 'Gems',
    accentHex: '#38BDF8',
    headingMy: 'KP Gems ဖြည့်သွင်းရန် (3D Kyoto ဝတ်စုံနှင့် Emote)',
    headingEn: 'Top Up KP Gems (3D Kyoto Outfits & Emotes)',
    subMy: '3D ကျိုတိုမြို့တော်ရှိ ရှားပါး Aura ဝတ်စုံများနှင့် VFX Emote များ ဝယ်ယူရန်',
    subEn: 'Unlock legendary 3D Kyoto aura outfits and special VFX emotes in Style Boutique.',
  },
];

function getTrackExpiry(student: StudentProfile | null, track: TrackCode): string | null {
  if (!student) return null;
  const sub = student.subscriptions?.[track];
  if (sub?.active && sub.expires_at) return sub.expires_at;
  const vip = student.subscriptions?.all_access;
  if (vip?.active && vip.expires_at) return vip.expires_at;
  if (track === 'ssw_pro' && student.is_pro && student.plan_expires_at) {
    return student.plan_expires_at;
  }
  return null;
}

export const KpayUpgrade: React.FC<KpayUpgradeProps> = ({
  lang,
  settings,
  student,
  payments,
  focusTrack,
  questionCount = 1280,
  lessonCount = 25,
  keigoCount = 30,
  vocabCount = 300,
  onRequireAuth,
  onPaymentSubmitted,
  onStudentUpdated,
}) => {
  const isMy = lang === 'my';
  const qLabel = `${questionCount.toLocaleString()}+`;

  const [activeTrack, setActiveTrack] = useState<UpgradeTrackTab>(focusTrack || 'ssw_pro');

  useEffect(() => {
    if (focusTrack) {
      setActiveTrack(focusTrack);
    }
  }, [focusTrack]);

  const plansByTrack = useMemo<Record<UpgradeTrackTab, UpgradePlanOption[]>>(() => {
    return {
      jlpt_n5: [
        {
          id: 'jlpt_n5_30',
          titleMy: 'JLPT N5 လစဉ် Pass (၃၀ ရက်)',
          titleEn: 'JLPT N5 Monthly Pass (30 Days)',
          price: Number(settings.price_jlpt_n5_30_mmk || 15000),
          badge: isMy ? '၃၀ ရက်' : '30 Days',
          popular: false,
          perksMy: [
            'JLPT N5 သင်ခန်းစာအားလုံး (ဖတ်၊ ရေး၊ နားထောင်၊ ပြော ၄ မျိုး)',
            'ခန်းဂျီးရေးဆွဲလေ့ကျင့်ခန်း + AI စာရေး/အင်တာဗျူး စစ်ဆေးမှု',
            'FSRS မှတ်ဉာဏ်ထိန်း Flashcard နှင့် အချိန်မှတ် N5 Mock Exam',
          ],
          perksEn: [
            'All JLPT N5 4-skill work-ready units (Reading, Writing, Listening, Speaking)',
            'Touch Kanji stroke canvas + AI Writing & Self-Intro Interview coach',
            'FSRS spaced review deck & timed JLPT N5 mock simulation',
          ],
        },
        {
          id: 'jlpt_n5_90',
          titleMy: 'JLPT N5 Full Level Pass (၉၀ ရက်)',
          titleEn: 'JLPT N5 Full Level Pass (90 Days)',
          price: Number(settings.price_jlpt_n5_90_mmk || 39000),
          badge: isMy ? 'အတန်ဆုံး (၉၀ ရက်)' : 'Best Value (90d)',
          popular: true,
          perksMy: [
            'N5 အောင်မြင်သည်အထိ ၉၀ ရက် အပြည့်အဝ လေ့ကျင့်ခွင့်',
            'လစဉ်ဝယ်ယူမှုထက် ၆,၀၀၀ ကျပ် သက်သာသည်',
            '3D N5 基礎道場 စာသင်ခန်းနှင့် AI Sensei အင်တာဗျူး အပြည့်အစုံ',
          ],
          perksEn: [
            'Full 90-day access to complete JLPT N5 from zero to exam pass',
            'Best value savings vs renewing monthly',
            'Full 3D N5 Dojo studio + AI Writing & Speaking feedback',
          ],
        },
      ],
      jlpt_n4: [
        {
          id: 'jlpt_n4_30',
          titleMy: 'JLPT N4 လစဉ် Pass (၃၀ ရက်)',
          titleEn: 'JLPT N4 Monthly Pass (30 Days)',
          price: Number(settings.price_jlpt_n4_30_mmk || 20000),
          badge: isMy ? '၃၀ ရက်' : '30 Days',
          popular: false,
          perksMy: [
            'JLPT N4 နှင့် JFT-Basic A2 / SSW Type 1 အပြည့်အစုံ',
            'シフト表 အလုပ်ချိန်ဇယားနှင့် 給与明細 လစာစလစ် ဖတ်ရှုမှုလေ့ကျင့်ခန်း',
            'အလုပ်ရှင် ၆ ချက် အသံအင်တာဗျူး (面接) + AI စာရေးစစ်ဆေးမှု',
          ],
          perksEn: [
            'Complete JLPT N4 + JFT-Basic A2 & SSW Type 1 curriculum',
            'Real Japanese shift roster & pay-slip reading literacy drills',
            '6-question SSW employer voice interview + AI writing coach',
          ],
        },
        {
          id: 'jlpt_n4_90',
          titleMy: 'JLPT N4 Full Level Pass (၉၀ ရက်)',
          titleEn: 'JLPT N4 Full Level Pass (90 Days)',
          price: Number(settings.price_jlpt_n4_90_mmk || 55000),
          badge: isMy ? 'အတန်ဆုံး (၉၀ ရက်)' : 'Best Value (90d)',
          popular: true,
          perksMy: [
            'N4 နှင့် SSW အလုပ်အင်တာဗျူးအတွက် ၉၀ ရက် အပြည့်အစုံ',
            'အလုပ်ခွင် အမြန်ပြောစကား (やっといて / 片付けといて) နားထောင်ခန်း',
            'Timed N4 Mock Exam နှင့် အမှားပြင် FSRS Review',
          ],
          perksEn: [
            'Full 90-day SSW Type 1 & JLPT N4 mastery pass',
            'Fast workplace boss-command listening & shadowing studio',
            'Timed N4 mock exam with 19/60 sectional fail guard',
          ],
        },
      ],
      jlpt_n3: [
        {
          id: 'jlpt_n3_30',
          titleMy: 'JLPT N3 လစဉ် Pass (၃၀ ရက်)',
          titleEn: 'JLPT N3 Monthly Pass (30 Days)',
          price: Number(settings.price_jlpt_n3_30_mmk || 29000),
          badge: isMy ? '၃၀ ရက်' : '30 Days',
          popular: false,
          perksMy: [
            '特定技能2号 နှင့် Team Leader အဆင့် JLPT N3 ၄ မျိုးစုံ',
            '業務日報 / 申し送り / ヒヤリハット အစီရင်ခံစာ AI စစ်ဆေးမှု',
            'ဂျပန်ဖုန်းဖြေကြားမှု (電話応対) နှင့် ရာထူးတိုး AI အင်တာဗျူး',
          ],
          perksEn: [
            'Complete JLPT N3 4-skill workplace & SSW Type 2 curriculum',
            'AI grading for daily work logs, handovers & incident reports',
            'Business phone etiquette & supervisor promotion roleplays',
          ],
        },
        {
          id: 'jlpt_n3_120',
          titleMy: 'JLPT N3 Full Level Pass (၁၂၀ ရက်)',
          titleEn: 'JLPT N3 Full Level Pass (120 Days)',
          price: Number(settings.price_jlpt_n3_120_mmk || 79000),
          badge: isMy ? 'အတန်ဆုံး (၁၂၀ ရက်)' : 'Best Value (120d)',
          popular: true,
          perksMy: [
            'N4 မှ N3 အဆင့်ခုန်ကျော်ရန် ၄ လ (၁၂၀ ရက်) အပြည့်အစုံ',
            'ဂျပန်အခွန်၊ အိမ်ငှားစာချုပ်နှင့် SOP လမ်းညွှန် စာဖတ်လေ့ကျင့်ခန်း',
            'Timed N3 Mock + 熟語 ခန်းဂျီးတွဲဖက်မှုနှင့် FSRS Review',
          ],
          perksEn: [
            'Full 120-day pass designed to break the N4-to-N3 wall',
            'Japanese tax, lease, insurance & workplace SOP reading lab',
            'Timed N3 mocks + 2-kanji compound logic & FSRS flashcards',
          ],
        },
      ],
      jlpt_n2: [
        {
          id: 'jlpt_n2_30',
          titleMy: 'JLPT N2 လစဉ် Pass (၃၀ ရက်)',
          titleEn: 'JLPT N2 Monthly Pass (30 Days)',
          price: Number(settings.price_jlpt_n2_30_mmk || 39000),
          badge: isMy ? '၃၀ ရက်' : '30 Days',
          popular: false,
          perksMy: [
            '技人国 (E-Visa) / IT / ကုမ္ပဏီ 正社員 အတွက် JLPT N2 အပြည့်အစုံ',
            'Keigo အီးမေးလ် (お詫びメール) နှင့် 職務経歴書 AI စစ်ဆေးမှု',
            'クレーム対応 (ဖောက်သည်ပြဿနာဖြေရှင်းမှု) နှင့် တိုကျိုအင်တာဗျူး',
          ],
          perksEn: [
            'Complete JLPT N2 Corporate, IT Engineer & Hotel career curriculum',
            'AI redlining for formal Keigo emails & Japanese career portfolios',
            'Tokyo full-time interview & angry-client de-escalation roleplays',
          ],
        },
        {
          id: 'jlpt_n2_120',
          titleMy: 'JLPT N2 Full Level Pass (၁၂၀ ရက်)',
          titleEn: 'JLPT N2 Full Level Pass (120 Days)',
          price: Number(settings.price_jlpt_n2_120_mmk || 109000),
          badge: isMy ? 'အတန်ဆုံး (၁၂၀ ရက်)' : 'Best Value (120d)',
          popular: true,
          perksMy: [
            'N2 စာမေးပွဲနှင့် 技人国 အလုပ်ရရှိရန် ၁၂၀ ရက် အပြည့်အစုံ',
            '雇用契約書 အလုပ်စာချုပ် နှင့် 統合理解 A/B နှိုင်းယှဉ်စာဖတ်ခန်း',
            '450+ chars/min စာဖတ်အမြန်နှုန်းတိုင်းတာစက်နှင့် Timed N2 Mock',
          ],
          perksEn: [
            'Full 120-day pass for JLPT N2 distinction & E-Visa hiring',
            'Employment contract & dual-author integrated reading drills',
            '450+ chars/min speed tracking + timed N2 simulation',
          ],
        },
      ],
      jlpt_n1: [
        {
          id: 'jlpt_n1_30',
          titleMy: 'JLPT N1 လစဉ် Pass (၃၀ ရက်)',
          titleEn: 'JLPT N1 Monthly Pass (30 Days)',
          price: Number(settings.price_jlpt_n1_30_mmk || 49000),
          badge: isMy ? '၃၀ ရက်' : '30 Days',
          popular: false,
          perksMy: [
            '高度専門職 (HSP +15 Points) နှင့် Bridge-SE အဆင့် JLPT N1',
            'NDA / ဥပဒေစာချုပ်ဖတ်ရှုမှု နှင့် 稟議書 Executive စာရေး AI စစ်ဆေးမှု',
            'စာချုပ်ညှိနှိုင်းမှု နှင့် မြန်မာ-ဂျပန် တိုက်ရိုက်ဘာသာပြန် လေ့ကျင့်ခန်း',
          ],
          perksEn: [
            'Executive JLPT N1 curriculum unlocking HSP +15 PR visa points',
            'Legal/NDA contract reading + AI executive memo redlining',
            'High-stakes negotiation & Myanmar-Japanese live interpreting',
          ],
        },
        {
          id: 'jlpt_n1_150',
          titleMy: 'JLPT N1 Master Pass (၁၅၀ ရက်)',
          titleEn: 'JLPT N1 Master Pass (150 Days)',
          price: Number(settings.price_jlpt_n1_150_mmk || 139000),
          badge: isMy ? 'အတန်ဆုံး (၁၅၀ ရက်)' : 'Best Value (150d)',
          popular: true,
          perksMy: [
            'JLPT N1 အဆင့်မြင့်အောင်မြင်မှုအတွက် ၅ လ (၁၅၀ ရက်) အပြည့်အစုံ',
            '文語表現၊ 慣用句 နှင့် ကျိုတိုသဘောထားခန့်မှန်းမှု (行間を読む)',
            '580+ chars/min အမြန်ဖတ်လေ့ကျင့်ခန်းနှင့် Timed N1 Mock',
          ],
          perksEn: [
            'Full 150-day mastery pass for executive JLPT N1 qualification',
            'Literary grammar, idioms, and high-context diplomatic refusals',
            '580+ chars/min rapid editorial lab + timed N1 exam simulator',
          ],
        },
      ],
      all_access: [
        {
          id: 'all_access_30',
          titleMy: 'VIP All-Access (၃၀ ရက်)',
          titleEn: 'VIP All-Access (30 Days)',
          price: Number(settings.price_all_access_30_mmk || 69000),
          badge: isMy ? '၃၀ ရက် VIP' : '30d VIP',
          popular: false,
          perksMy: [
            'JLPT N5, N4, N3, N2, N1 အဆင့် ၅ ခုလုံး အကန့်အသတ်မရှိ ဖွင့်လှစ်ခွင့်',
            'SSW Pro မေးခွန်းဘဏ်အားလုံး + 3D မြို့ ၆ မြို့ + +300 Bonus Gems',
            'Golden Sensei VIP ဝတ်စုံနှင့် Golden Torii Emote အခမဲ့ပါဝင်သည်',
          ],
          perksEn: [
            'Unlocks ALL 5 JLPT levels (N5 through N1) simultaneously',
            'Includes full SSW Pro exam bank, all 6 Kyoto towns + 300 Bonus Gems',
            'Includes Golden Sensei VIP outfit & Golden Torii emote',
          ],
        },
        {
          id: 'all_access_90',
          titleMy: 'VIP All-Access Pass (၉၀ ရက်)',
          titleEn: 'VIP All-Access Pass (90 Days)',
          price: Number(settings.price_all_access_90_mmk || 180000),
          badge: isMy ? 'အကောင်းဆုံး VIP' : 'Ultimate VIP',
          popular: true,
          perksMy: [
            'JLPT N5 မှ N1 အထိ + SSW Pro အားလုံး ၉၀ ရက် အပြည့်အဝ',
            'လစဉ် VIP ထက် ၂၇,၀၀၀ ကျပ် သက်သာပြီး +300 Bonus KP Gems ရရှိသည်',
            'AI စာရေးနှင့် AI Sensei စကားပြော နေ့စဉ် ဦးစားပေးအသုံးပြုခွင့်',
          ],
          perksEn: [
            '90 days full access to JLPT N5-N1 + SSW Pro + 3D Kyoto Campus',
            'Save 27,000 MMK vs monthly VIP + 300 Bonus KP Gems included',
            'Priority AI Writing Grader & AI Sensei Voice Interview access',
          ],
        },
      ],
      ssw_pro: [
        {
          id: 'monthly',
          titleMy: 'လစဉ် SSW Pro Pass (၃၀ ရက်)',
          titleEn: 'Monthly SSW Pro Pass (30 Days)',
          price: Number(settings.price_monthly_mmk || 45000),
          badge: isMy ? '၃၀ ရက်' : '30 Days',
          popular: false,
          perksMy: [
            `SSW မေးခွန်း ${qLabel} (အသုတ် ၁၀ သုတ်) နှင့် သင်ခန်းစာ ${lessonCount} ခန်း`,
            `AI Keigo အင်တာဗျူး ${keigoCount} မျိုး (+300 Bonus KP Gems)`,
            `Offline ဝေါဟာရ Flashcards ${vocabCount} နှင့် JIS Resume`,
          ],
          perksEn: [
            `Full ${qLabel} SSW CBT bank (10 batches) & ${lessonCount} study lessons`,
            `All ${keigoCount} AI Keigo interview dialogues (+300 Bonus Gems)`,
            `${vocabCount} offline flashcards & printable JIS Resume`,
          ],
        },
        {
          id: 'exam60',
          titleMy: '၆၀ ရက် SSW Exam Pass',
          titleEn: '60-Day SSW Exam Pass',
          price: Number(settings.price_exam60_mmk || 95000),
          badge: isMy ? 'အရွေးအများဆုံး' : 'Best Value',
          popular: true,
          perksMy: [
            'SSW Pro လုပ်ဆောင်ချက်အားလုံး ၆၀ ရက် အပြည့် (+300 Bonus Gems)',
            'Prometric အချိန်မှတ်စာမေးပွဲနှင့် အမှားပြန်စစ်ခန်း',
            'KBZPay ၁၅ မိနစ်အတွင်း အမြန်စစ်ဆေးဖွင့်လှစ်ပေးခြင်း',
          ],
          perksEn: [
            'Full SSW Pro access for 60 days (+300 Bonus KP Gems)',
            'Unlimited timed Prometric exams & mistake review',
            'Priority 15-minute KBZPay activation',
          ],
        },
        {
          id: 'diaspora',
          titleMy: 'Japan SSW-2 / နိုင်ငံခြားရောက် Pass (၉၀ ရက်)',
          titleEn: 'Japan SSW-2 / Diaspora Pass (90 Days)',
          price: Number(settings.price_diaspora_mmk || 180000),
          badge: isMy ? '၉၀ ရက်' : '90 Days',
          popular: false,
          perksMy: [
            '၉၀ ရက် SSW Pro အပြည့်အဝ အသုံးပြုခွင့် (+300 Bonus Gems)',
            'ဂျပန်ရောက်ပြီးသူများအတွက် SSW-2 နှင့် အဆင့်မြင့် Keigo',
            'မိသားစုမှ မြန်မာ KBZPay ဖြင့် ဝယ်ယူပေးနိုင်သည်',
          ],
          perksEn: [
            '90 days full SSW Pro platform access (+300 Bonus Gems)',
            'Advanced Keigo & SSW-2 career prep',
            'Payable via family KBZPay in Myanmar',
          ],
        },
      ],
      gems: GEM_PACKS.map((gp) => ({
        id: gp.id,
        titleMy: gp.nameMy,
        titleEn: gp.nameEn,
        price: gp.priceMmk,
        badge: isMy ? gp.badgeMy || `${gp.gems} Gems` : gp.badgeEn || `${gp.gems} Gems`,
        popular: gp.id === 'gems_1200',
        perksMy: [
          `KP Gems +${gp.gems.toLocaleString('en-US')} ချက်ချင်းထည့်သွင်းပေးမည်`,
          gp.bonusPct ? `ပုံမှန်ထက် +${gp.bonusPct}% Bonus Gems ပိုမိုရရှိသည်` : '3D Kyoto Style Boutique ဝတ်စုံနှင့် Emote များ ဝယ်ယူနိုင်သည်',
          'KBZPay ပြေစာစစ်ဆေးပြီး ၁၅ မိနစ်အတွင်း အကောင့်ထဲရောက်ရှိမည်',
        ],
        perksEn: [
          `Credits +${gp.gems.toLocaleString('en-US')} KP Gems directly to your wallet`,
          gp.bonusPct ? `Includes +${gp.bonusPct}% bonus value Gems` : 'Spend on rare 3D Kyoto aura outfits & VFX emotes',
          'Delivered within 15 minutes after KBZPay verification',
        ],
      })),
    };
  }, [settings, isMy, qLabel, lessonCount, keigoCount, vocabCount]);

  const activePlans = plansByTrack[activeTrack];
  const defaultPlanForTrack = (track: UpgradeTrackTab): string => {
    const list = plansByTrack[track];
    const pop = list.find((p) => p.popular);
    return (pop || list[0]).id;
  };

  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => defaultPlanForTrack(focusTrack || 'ssw_pro'));

  useEffect(() => {
    const existsInTrack = activePlans.some((p) => p.id === selectedPlanId);
    if (!existsInTrack) {
      const pop = activePlans.find((p) => p.popular);
      setSelectedPlanId((pop || activePlans[0]).id);
    }
  }, [activeTrack, activePlans, selectedPlanId]);

  const selectedPlan = activePlans.find((p) => p.id === selectedPlanId) || activePlans[0];
  const activeTabMeta = TRACK_TABS.find((t) => t.id === activeTrack) || TRACK_TABS[0];

  const isCurrentTrackOwned = activeTrack !== 'gems' && hasTrackAccess(student, activeTrack);
  const currentTrackExpiry = activeTrack !== 'gems' ? getTrackExpiry(student, activeTrack) : null;

  const [txId, setTxId] = useState('');
  const [senderName, setSenderName] = useState(student?.name || '');
  const [slipPreview, setSlipPreview] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function copyPhone() {
    playClick();
    navigator.clipboard?.writeText(settings.kpay_phone);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function handleSlipFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const dataUrl = await compressImageToDataUrl(f, 900, 0.72);
      setSlipPreview(dataUrl);
    } catch {
      setMsg({
        type: 'err',
        text: isMy
          ? 'ပြေစာပုံ ဖတ်မရပါ။ JPG သို့မဟုတ် PNG Screenshot ပုံကို ရွေးချယ်ပေးပါ။'
          : 'Failed to process slip image. Please select a JPG/PNG screenshot.',
      });
    }
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!student) {
      onRequireAuth();
      return;
    }
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await submitKpayPayment({
        student_phone: student.phone,
        student_name: student.name,
        plan_id: selectedPlan.id,
        amount_mmk: selectedPlan.price,
        kpay_tx_id: txId,
        sender_name: senderName || student.name,
        slip_image: slipPreview,
      });
      if (!res.ok) {
        setMsg({ type: 'err', text: res.error || 'Submission failed.' });
      } else {
        setMsg({
          type: 'ok',
          text: `${res.message_my || 'Submitted!'} (${res.order_code})`,
        });
        setTxId('');
        setSlipPreview('');
        onPaymentSubmitted();
      }
    } catch (ex) {
      setMsg({ type: 'err', text: ex instanceof Error ? ex.message : 'Network error' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!student) {
      onRequireAuth();
      return;
    }
    setCouponMsg(null);
    setCouponLoading(true);
    try {
      const res = await redeemCoupon({ student_phone: student.phone, code: couponCode });
      if (!res.ok || !res.student) {
        setCouponMsg({ type: 'err', text: res.error || 'Invalid coupon' });
      } else {
        onStudentUpdated(res.student);
        setCouponCode('');
        setCouponMsg({
          type: 'ok',
          text: isMy
            ? `ကူပွန်အောင်မြင်ပါသည်။ အကောင့်သက်တမ်း ${res.duration_days} ရက် ချက်ချင်းဖွင့်ပေးပြီးပါပြီ။`
            : `Coupon activated! Access unlocked for ${res.duration_days} days.`,
        });
      }
    } catch {
      setCouponMsg({ type: 'err', text: 'Network error' });
    } finally {
      setCouponLoading(false);
    }
  }

  return (
    <div className="max-w-[720px] mx-auto space-y-5">
      {/* Direct Headline */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-bold text-[#F0B44C]">
          <GraduationCap className="w-4 h-4 shrink-0" strokeWidth={2.2} />
          <span className={isMy ? 'font-my-heading' : ''}>
            {isMy ? 'KBZPay ဖြင့် အဆင့်အလိုက် ရွေးချယ်ဝယ်ယူရန်' : 'Modular KBZPay Level & Pro Checkout'}
          </span>
        </div>
        <h2
          className={
            isMy
              ? 'font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
              : 'text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
          }
        >
          {isMy ? activeTabMeta.headingMy : activeTabMeta.headingEn}
        </h2>
        <p className={`text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
          {isMy ? activeTabMeta.subMy : activeTabMeta.subEn}
        </p>
      </div>

      {/* Multi-Track Pill Switcher: JLPT N5-N1, VIP All-Access, SSW Pro, Gems */}
      <div
        role="tablist"
        aria-label="Subscription Tracks"
        className="flex flex-wrap gap-1.5 p-2 rounded-[20px] bg-[#1B1E27] border border-[#2E3342]"
      >
        {TRACK_TABS.map((tab) => {
          const isSelected = activeTrack === tab.id;
          const owned = tab.id !== 'gems' && hasTrackAccess(student, tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`kpay-track-tab-${tab.id}`}
              onClick={() => {
                playClick();
                setActiveTrack(tab.id);
                setMsg(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold font-latin transition flex items-center gap-1.5 cursor-pointer ${
                isSelected
                  ? 'bg-[#242836] text-[#F5F2EC] border-2 border-[#F0B44C] shadow-[0_2px_0_#0A0C10]'
                  : 'bg-[#0D0F14] text-[#A1A6B4] border-2 border-transparent hover:text-[#F5F2EC]'
              }`}
            >
              {tab.id === 'all_access' && <Sparkles className="w-3.5 h-3.5 text-[#F0B44C]" />}
              {tab.id === 'gems' && <Gem className="w-3.5 h-3.5 text-[#38BDF8]" />}
              <span>{tab.shortLabel}</span>
              {owned && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#132A23] text-[#28C295] text-[10px] font-bold">
                  ON
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Track Ownership Banner */}
      {isCurrentTrackOwned && (
        <div className="rounded-[22px] bg-[#132A23] border border-[#28C295]/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#28C295] shrink-0" strokeWidth={2.2} />
            <div>
              <div className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                {isMy
                  ? `${activeTabMeta.shortLabel} ဖွင့်လှစ်ထားပြီးဖြစ်ပါသည်`
                  : `${activeTabMeta.shortLabel} Active`}
              </div>
              <div className="text-xs text-[#A1A6B4] font-my-body">
                {isMy ? 'သက်တမ်းကုန်ဆုံးရက် - ' : 'Valid until: '}
                <span className="font-latin text-[#F5F2EC]">
                  {currentTrackExpiry ? currentTrackExpiry.slice(0, 10) : '-'}
                </span>
                {student?.subscriptions?.all_access?.active && activeTrack !== 'all_access'
                  ? isMy
                    ? ' (VIP All-Access ဖြင့် ပါဝင်ပြီး)'
                    : ' (Included via VIP All-Access)'
                  : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onPaymentSubmitted}
            className="px-3.5 py-2 rounded-xl bg-[#242836] text-xs font-bold text-[#F5F2EC] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span className={isMy ? 'font-my-heading' : ''}>{isMy ? 'အခြေအနေစစ်ရန်' : 'Refresh'}</span>
          </button>
        </div>
      )}

      {/* Wallet Balance Pill when viewing Gems */}
      {activeTrack === 'gems' && student && (
        <div className="rounded-[20px] bg-[#132230] border border-[#38BDF8]/40 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
            <Gem className="w-4 h-4" />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'လက်ရှိ KP Gems လက်ကျန်' : 'Current KP Gems Balance'}
            </span>
          </div>
          <span className="text-base font-extrabold font-latin text-[#F5F2EC]">
            {(student.gems ?? 0).toLocaleString('en-US')} Gems
          </span>
        </div>
      )}

      {/* Plan Picker Cards for the Active Track */}
      <div className="space-y-3">
        {activePlans.map((p) => {
          const active = selectedPlan.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`kpay-plan-${p.id}`}
              onClick={() => {
                playClick();
                setSelectedPlanId(p.id);
              }}
              className={`w-full text-left rounded-[22px] p-4 sm:p-5 transition cursor-pointer ${
                active
                  ? 'bg-[#242836] border-2 border-[#F0B44C] shadow-[0_4px_0_#0A0C10]'
                  : 'bg-[#1B1E27] border-2 border-transparent hover:bg-[#212531]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active ? 'border-[#F0B44C]' : 'border-[#6E6C67]'
                    }`}
                  >
                    {active && <div className="w-2.5 h-2.5 rounded-full bg-[#F0B44C]" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={
                          isMy
                            ? 'font-my-heading text-base font-bold text-[#F5F2EC]'
                            : 'text-base font-bold text-[#F5F2EC]'
                        }
                      >
                        {isMy ? p.titleMy : p.titleEn}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          p.popular
                            ? 'bg-[#F0B44C] text-[#1F1504]'
                            : 'bg-[#0D0F14] text-[#A1A6B4] border border-[#2E3342]'
                        } ${isMy ? 'font-my-body' : 'font-latin'}`}
                      >
                        {p.badge}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-lg sm:text-xl font-extrabold font-latin text-[#F5F2EC] shrink-0">
                  {formatMmk(p.price)}
                </div>
              </div>

              {active && (
                <ul className="mt-4 pt-3.5 border-t border-[#2E3342] space-y-2">
                  {(isMy ? p.perksMy : p.perksEn).map((pk, pi) => (
                    <li
                      key={pi}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#F5F2EC]"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#28C295] shrink-0 mt-0.5"
                        strokeWidth={2.2}
                      />
                      <span className={isMy ? 'font-my-body' : ''}>{pk}</span>
                    </li>
                  ))}
                </ul>
              )}
            </button>
          );
        })}
      </div>

      {/* Trust-First #0057B8 KBZPay Card */}
      <div className="rounded-[24px] bg-[#1B1E27] overflow-hidden">
        <div className="bg-[#0057B8] px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <ShieldCheck className="w-5 h-5 shrink-0" strokeWidth={2.2} />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'KBZPay တရားဝင် ငွေလွှဲအကောင့်' : 'KBZPay Official Account'}
            </span>
          </div>
          <span className="text-xs font-semibold text-white/90 flex items-center gap-1 shrink-0 font-latin">
            <Clock className="w-3.5 h-3.5" strokeWidth={2.2} />
            15 min
          </span>
        </div>

        <div className="p-5 space-y-4">
          {settings.kpay_qr_image && (
            <div className="p-3 rounded-2xl bg-white max-w-[210px] mx-auto">
              <img
                src={settings.kpay_qr_image}
                alt="KBZPay QR"
                className="w-full h-auto rounded-xl"
              />
            </div>
          )}

          <div className="rounded-2xl bg-[#0D0F14] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[#A1A6B4]">
                {(settings.kpay_name || 'KaigoPass Myanmar').replace(/\s*\(Admin -> Update in Settings\)\s*/i, '').replace(/\s*\(Update in Admin Settings\)\s*/i, '').trim() || 'KaigoPass Myanmar'}
              </div>
              <div className="text-xl font-extrabold font-latin text-[#F5F2EC] mt-0.5 truncate">
                {settings.kpay_phone}
              </div>
            </div>
            <button
              type="button"
              onClick={copyPhone}
              className="btn-tactile btn-neutral px-4 min-h-[44px] rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#28C295]" strokeWidth={2.4} />
              ) : (
                <Copy className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.2} />
              )}
              <span className={isMy ? 'font-my-heading' : ''}>
                {copied ? (isMy ? 'ကူးပြီး' : 'Copied') : isMy ? 'ကူးယူရန်' : 'Copy'}
              </span>
            </button>
          </div>

          <div className="rounded-2xl bg-[#0D0F14] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className={`text-xs font-semibold text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? 'လွှဲရမည့် တိကျသောပမာဏ' : 'Exact Transfer Amount'}
              </div>
              <div className={`text-[11px] text-[#28C295] font-semibold ${isMy ? 'font-my-body' : 'font-latin'}`}>
                {isMy ? selectedPlan.titleMy : selectedPlan.titleEn}
              </div>
            </div>
            <span className="text-base font-extrabold font-latin text-[#F0B44C]">
              {formatMmk(selectedPlan.price)}
            </span>
          </div>
        </div>
      </div>

      {/* Clean Slip Upload Form */}
      <form onSubmit={handleSubmitOrder} className="rounded-[24px] bg-[#1B1E27] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={`text-base font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
            {isMy ? 'KBZPay ပြေစာ တင်သွင်းရန်' : 'Submit KBZPay Receipt'}
          </h3>
          <span className="px-2.5 py-1 rounded-lg bg-[#0D0F14] text-[#F0B44C] text-[11px] font-bold font-latin">
            {selectedPlan.id}
          </span>
        </div>

        <div>
          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#2E3342] bg-[#0D0F14] hover:border-[#28C295] cursor-pointer transition text-center">
            <Upload className="w-5 h-5 text-[#A1A6B4]" strokeWidth={2.2} />
            <span className={`text-xs font-semibold text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
              {slipPreview
                ? isMy
                  ? 'ပြေစာပုံ ရွေးချယ်ပြီးပါပြီ (ပြောင်းလဲရန် နှိပ်ပါ)'
                  : 'Receipt attached (tap to change)'
                : isMy
                  ? 'KBZPay ပြေစာ Screenshot ပုံ ရွေးချယ်တင်ရန်'
                  : 'Tap to upload KBZPay screenshot'}
            </span>
            <input type="file" accept="image/*" onChange={handleSlipFile} className="hidden" />
          </label>
          {slipPreview && (
            <img
              src={slipPreview}
              alt="Receipt preview"
              className="mt-3 h-32 w-auto rounded-xl border border-[#2E3342]"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                isMy ? 'font-my-body' : ''
              }`}
            >
              {isMy ? 'Transaction ID (နောက်ဆုံး ၆ လုံးအထက်)' : 'Transaction ID (min 6 digits)'}
            </label>
            <input
              required
              minLength={6}
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              placeholder="e.g. 849201"
              className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm font-latin focus:border-[#28C295] focus:outline-none transition"
            />
          </div>
          <div>
            <label
              className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                isMy ? 'font-my-body' : ''
              }`}
            >
              {isMy ? 'KBZPay ငွေလွှဲသူအမည်' : 'KBZPay Sender Name'}
            </label>
            <input
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={isMy ? 'ဥပမာ - Su Myat Noe' : 'Sender account name'}
              className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm focus:border-[#28C295] focus:outline-none transition"
            />
          </div>
        </div>

        {msg && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-my-body ${
              msg.type === 'ok'
                ? 'bg-[#132A23] text-[#6EE7C8]'
                : 'bg-[#2D151B] text-[#FFB3B0]'
            }`}
          >
            {msg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn-tactile btn-vermilion w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span className={isMy ? 'font-my-heading' : ''}>
            {student
              ? isMy
                ? `ပြေစာတင်မည် (${formatMmk(selectedPlan.price)})`
                : `Submit Receipt (${formatMmk(selectedPlan.price)})`
              : isMy
                ? 'အကောင့်ဝင်ပြီး ပြေစာတင်မည်'
                : 'Sign In & Submit Receipt'}
          </span>
        </button>
      </form>

      {/* Quiet Expandable Coupon Row */}
      <div className="rounded-[20px] bg-[#1B1E27] overflow-hidden">
        <button
          type="button"
          onClick={() => {
            playClick();
            setCouponOpen((o) => !o);
          }}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/50 transition"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-[#F0B44C]">
            <Ticket className="w-4 h-4" strokeWidth={2.2} />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'ကူပွန်ကုဒ် ရှိပါသလား?' : 'Redeem a School or Promo Coupon'}
            </span>
          </span>
          {couponOpen ? (
            <ChevronUp className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
          )}
        </button>

        {couponOpen && (
          <form onSubmit={handleCoupon} className="px-5 pb-5 space-y-3">
            <div className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="KAIGO7FREE"
                className="flex-1 px-4 py-3 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm uppercase font-latin focus:border-[#F0B44C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={couponLoading || !couponCode.trim()}
                className="btn-tactile btn-gold px-5 min-h-[46px] rounded-xl text-xs font-bold cursor-pointer"
              >
                <span className={isMy ? 'font-my-heading' : ''}>
                  {couponLoading ? '...' : isMy ? 'အသုံးပြုမည်' : 'Redeem'}
                </span>
              </button>
            </div>
            {couponMsg && (
              <p
                className={`text-xs font-my-body ${
                  couponMsg.type === 'ok' ? 'text-[#28C295]' : 'text-[#FF8F8C]'
                }`}
              >
                {couponMsg.text}
              </p>
            )}
          </form>
        )}
      </div>

      {/* Quiet B2B School Note */}
      <div className="rounded-[20px] bg-[#1B1E27] p-4 flex items-start gap-3">
        <Building2 className="w-5 h-5 text-[#28C295] shrink-0 mt-0.5" strokeWidth={2.2} />
        <p className="font-my-body text-xs text-[#A1A6B4]">
          {isMy
            ? `ဂျပန်ဘာသာသင်တန်းကျောင်းများအတွက် ကျောင်းသား ၃၀ ဦးစာ JLPT / SSW ကုဒ်များကို တစ်လလျှင် ${formatMmk(settings.price_school_mmk || 600000)} ဖြင့် ဝယ်ယူနိုင်ပါသည်။`
            : `Japanese language schools can equip 30 students with JLPT / SSW codes for ${formatMmk(settings.price_school_mmk || 600000)}/month.`}
        </p>
      </div>

      {/* Student Order History */}
      {payments.length > 0 && (
        <div className="rounded-[24px] bg-[#1B1E27] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
              {isMy ? 'ငွေပေးချေမှု မှတ်တမ်း' : 'Your KBZPay Orders'}
            </h3>
            <button
              type="button"
              onClick={onPaymentSubmitted}
              className="text-xs font-bold text-[#28C295] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className={isMy ? 'font-my-heading' : ''}>{isMy ? 'ပြန်စစ်' : 'Refresh'}</span>
            </button>
          </div>
          <div className="space-y-2">
            {payments.map((p) => (
              <div
                key={p.order_code}
                className="p-3.5 rounded-2xl bg-[#0D0F14] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#F5F2EC] font-latin">{p.order_code}</span>
                  <span className="text-[#A1A6B4] ml-2 font-latin">Tx {p.kpay_tx_id}</span>
                  <div className="text-[#A1A6B4] mt-0.5 font-latin">
                    {formatMmk(p.amount_mmk)} ({p.plan_id})
                  </div>
                  {p.admin_note && (
                    <div className="text-[#F0B44C] font-my-body mt-0.5">{p.admin_note}</div>
                  )}
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-bold text-[11px] font-latin ${
                    p.status === 'approved'
                      ? 'bg-[#132A23] text-[#28C295]'
                      : p.status === 'rejected'
                        ? 'bg-[#2D151B] text-[#FF8F8C]'
                        : 'bg-[#F0B44C]/15 text-[#F0B44C]'
                  }`}
                >
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
