// KaigoPass AI — Kyoto Open-World Cosmetics, Emotes & KP Gems Catalog
// Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode.

export type OutfitTier = 'free' | 'coins' | 'gems' | 'pro_exclusive';

export type OutfitAuraKind =
  | 'none'
  | 'sakura_vortex'
  | 'neon_cyber'
  | 'kitsune_spirit'
  | 'golden_sensei'
  | 'mochi_vip';

export type OutfitAccessoryTag =
  | 'none'
  | 'longyi_sash'
  | 'student_collar'
  | 'konbini_apron'
  | 'yukata_obi'
  | 'kaigo_badge'
  | 'ramen_hachimaki'
  | 'sakura_shogun_armor'
  | 'cyber_visor_collar'
  | 'kitsune_mask_tails'
  | 'golden_sensei_haori'
  | 'mochi_vip_tux';

export interface OutfitPalette {
  topHex: string;
  topAccentHex: string;
  bottomHex: string;
  shoeHex: string;
  trimHex: string;
  auraPrimaryHex: string;
  auraSecondaryHex: string;
}

export interface OutfitDef {
  id: string;
  nameEn: string;
  nameMy: string;
  nameJp: string;
  descEn: string;
  descMy: string;
  tier: OutfitTier;
  priceCoins: number;
  priceGems: number;
  proIncluded?: boolean;
  aura: OutfitAuraKind;
  auraLabelEn: string;
  auraLabelMy: string;
  accessoryTag: OutfitAccessoryTag;
  badgeLabel: string;
  palette: OutfitPalette;
}

export type EmoteTier = 'free' | 'coins' | 'gems' | 'pro_exclusive';

export type EmoteVfxKind =
  | 'none'
  | 'huss_grind_flame'
  | 'sakura_tornado'
  | 'golden_torii'
  | 'neon_boombox_dance'
  | 'giant_mochi_summon'
  | 'lightning_kanji_slash';

export type EmoteAnimKind =
  | 'wave'
  | 'bow'
  | 'cheer'
  | 'study_sit'
  | 'thumbs_up'
  | 'fist_pump'
  | 'tea_sip'
  | 'spin'
  | 'flame_charge'
  | 'tornado_cast'
  | 'ascend'
  | 'boombox_dance'
  | 'summon'
  | 'kanji_slash';

export interface EmoteDef {
  id: string;
  nameEn: string;
  nameMy: string;
  nameJp: string;
  descEn: string;
  descMy: string;
  bubbleJa: string;
  bubbleMy: string;
  tier: EmoteTier;
  priceCoins: number;
  priceGems: number;
  proIncluded?: boolean;
  anim: EmoteAnimKind;
  vfx: EmoteVfxKind;
  durationSec: number;
  joinableDance?: boolean;
  accentHex: string;
  badgeLabel: string;
}

export interface GemPackDef {
  id: 'gems_500' | 'gems_1200' | 'gems_2800';
  gems: number;
  priceMmk: number;
  nameEn: string;
  nameMy: string;
  badgeEn?: string;
  badgeMy?: string;
  bonusPct?: number;
  accentHex: string;
}

// ============================================================================
// Landmark Interaction Positions in Town 1 (Single Source of Truth)
// ============================================================================
export const TOWN1_BOUTIQUE_POS = [14.5, 0, 25.5] as const;
export const TOWN1_LEADERBOARD_POS = [-14.5, 0, 25.5] as const;

// ============================================================================
// Starter Defaults & Pro Perks
// ============================================================================
export const DEFAULT_EQUIPPED_OUTFIT = 'starter_trainee' as const;

export const DEFAULT_OWNED_OUTFITS = [
  'starter_trainee',
  'myanmar_longyi',
  'kyoto_student',
] as const;

export const DEFAULT_OWNED_EMOTES = [
  'wave',
  'bow',
  'cheer',
  'study_sit',
  'thumbs_up',
] as const;

export const PRO_BONUS_GEMS = 300;
export const PRO_INCLUDED_OUTFITS = ['golden_sensei'] as const;
export const PRO_INCLUDED_EMOTES = ['golden_torii'] as const;

// ============================================================================
// 12 Outfits: 3 FREE + 4 COINS (¥) + 5 LEGENDARY GEM / PRO AURA
// ============================================================================
export const OUTFIT_CATALOG: readonly OutfitDef[] = [
  // --- 3 FREE Starter Outfits (aura: 'none') ---
  {
    id: 'starter_trainee',
    nameEn: 'Kyoto SSW Trainee',
    nameMy: 'ကျိုတို စတင်လေ့ကျင့်သူ ဝတ်စုံ',
    nameJp: '見習い研修生',
    descEn: 'Clean everyday Kyoto study jacket worn by newly arrived SSW trainees.',
    descMy: 'ဂျပန် SSW စတင်လေ့ကျင့်သူများအတွက် သပ်ရပ်သော နေ့စဉ်ဂျာကင်ဝတ်စုံ။',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Standard',
    auraLabelMy: 'သာမန်',
    accessoryTag: 'none',
    badgeLabel: 'FREE',
    palette: {
      topHex: '#2F5D8C',
      topAccentHex: '#F2E7D3',
      bottomHex: '#283244',
      shoeHex: '#1E232E',
      trimHex: '#EAB354',
      auraPrimaryHex: '#2F5D8C',
      auraSecondaryHex: '#F2E7D3',
    },
  },
  {
    id: 'myanmar_longyi',
    nameEn: 'Myanmar Heritage Longyi',
    nameMy: 'မြန်မာ ရိုးရာလုံချည်နှင့် တိုက်ပုံ',
    nameJp: 'ミャンマー伝統ロンジー',
    descEn: 'Proud crisp shirt paired with an emerald-and-gold traditional Myanmar longyi.',
    descMy: 'မြန်မာ့ဂုဏ်ဆောင် မြစိမ်းရောင်နှင့် ရွှေအနားကွပ် ရိုးရာလုံချည်ဝတ်စုံ။',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Standard',
    auraLabelMy: 'သာမန်',
    accessoryTag: 'longyi_sash',
    badgeLabel: 'FREE',
    palette: {
      topHex: '#F6F2EA',
      topAccentHex: '#E6B655',
      bottomHex: '#1E6B52',
      shoeHex: '#4E3524',
      trimHex: '#D8A23C',
      auraPrimaryHex: '#1E6B52',
      auraSecondaryHex: '#E6B655',
    },
  },
  {
    id: 'kyoto_student',
    nameEn: 'Kyoto Academy Uniform',
    nameMy: 'ကျိုတို ဂျပန်စာကျောင်းသား ဝတ်စုံ',
    nameJp: '京都学院制服',
    descEn: 'Classic navy Japanese language academy blazer with crisp cream collar.',
    descMy: 'ကျိုတို ဂျပန်ဘာသာစကားကျောင်းသားများ ဝတ်ဆင်သော နက်ပြာရောင် ယူနီဖောင်း။',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Standard',
    auraLabelMy: 'သာမန်',
    accessoryTag: 'student_collar',
    badgeLabel: 'FREE',
    palette: {
      topHex: '#1F2C4A',
      topAccentHex: '#F5EFE2',
      bottomHex: '#313B52',
      shoeHex: '#2B201B',
      trimHex: '#C9475B',
      auraPrimaryHex: '#1F2C4A',
      auraSecondaryHex: '#C9475B',
    },
  },

  // --- 4 COINS (¥) Outfits (stylish everyday uniforms, aura: 'none') ---
  {
    id: 'konbini_clerk',
    nameEn: 'Konbini Shift Uniform',
    nameMy: '၂၄ နာရီ Konbini ဝန်ထမ်းဝတ်စုံ',
    nameJp: 'コンビニ制服',
    descEn: 'Fresh emerald-stripe convenience store apron ready for JFT daily dialogue.',
    descMy: '၂၄ နာရီ Konbini ဆိုင်လက်တွေ့ ဝန်ဆောင်မှုအတွက် မြစိမ်းစင်း ဝန်ထမ်းဝတ်စုံ။',
    tier: 'coins',
    priceCoins: 450,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Clean Everyday',
    auraLabelMy: 'နေ့စဉ် စတိုင်',
    accessoryTag: 'konbini_apron',
    badgeLabel: 'COINS',
    palette: {
      topHex: '#1E9E7A',
      topAccentHex: '#F6F9F8',
      bottomHex: '#253140',
      shoeHex: '#1D222A',
      trimHex: '#F28B3C',
      auraPrimaryHex: '#1E9E7A',
      auraSecondaryHex: '#F28B3C',
    },
  },
  {
    id: 'sakura_yukata',
    nameEn: 'Kamo Sakura Yukata',
    nameMy: 'ခမိုမြစ်ကမ်း ချယ်ရီ ယူကာတာ',
    nameJp: '鴨川桜ゆかた',
    descEn: 'Graceful Kyoto summer yukata in soft sakura blossom pink and deep indigo obi.',
    descMy: 'ခမိုမြစ်ကမ်း ညနေခင်းလမ်းလျှောက်ရန် သင့်တော်သော ချယ်ရီပန်းရောင် ယူကာတာ။',
    tier: 'coins',
    priceCoins: 800,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Clean Everyday',
    auraLabelMy: 'နေ့စဉ် စတိုင်',
    accessoryTag: 'yukata_obi',
    badgeLabel: 'COINS',
    palette: {
      topHex: '#E59BB0',
      topAccentHex: '#334678',
      bottomHex: '#D88AA2',
      shoeHex: '#5C3A28',
      trimHex: '#F5DCE4',
      auraPrimaryHex: '#E59BB0',
      auraSecondaryHex: '#334678',
    },
  },
  {
    id: 'kaigo_scrubs',
    nameEn: 'Pro Kaigo Care Scrubs',
    nameMy: 'ကဲဂို သူနာပြု လုပ်ငန်းခွင်ဝတ်စုံ',
    nameJp: '介護プロスクラブ',
    descEn: 'Breathable sky-teal Japanese nursing care scrubs with clinical name badge.',
    descMy: 'ဂျပန်ဘိုးဘွားရိပ်သာ လုပ်ငန်းခွင်တွင် ဝတ်ဆင်သော မိုးပြာရောင် ကဲဂိုဝတ်စုံ။',
    tier: 'coins',
    priceCoins: 950,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Clean Everyday',
    auraLabelMy: 'နေ့စဉ် စတိုင်',
    accessoryTag: 'kaigo_badge',
    badgeLabel: 'COINS',
    palette: {
      topHex: '#3A8FC2',
      topAccentHex: '#F4F8FB',
      bottomHex: '#254D70',
      shoeHex: '#EDF2F7',
      trimHex: '#22C59B',
      auraPrimaryHex: '#3A8FC2',
      auraSecondaryHex: '#22C59B',
    },
  },
  {
    id: 'ramen_happi',
    nameEn: 'Ramen Alley Happi',
    nameMy: 'ရာမန် ညဈေးတန်း ဟတ်ပီဝတ်စုံ',
    nameJp: 'ラーメン横丁法被',
    descEn: 'Bold vermilion-and-charcoal ramen festival coat with crisp chef headband.',
    descMy: 'နီယွန်ရာမန် ညဈေးတန်း စားဖိုမှူးစတိုင် ကြက်သွေးရောင် ဟတ်ပီဝတ်စုံနှင့် ခေါင်းစည်း။',
    tier: 'coins',
    priceCoins: 1200,
    priceGems: 0,
    aura: 'none',
    auraLabelEn: 'Clean Everyday',
    auraLabelMy: 'နေ့စဉ် စတိုင်',
    accessoryTag: 'ramen_hachimaki',
    badgeLabel: 'COINS',
    palette: {
      topHex: '#C4383E',
      topAccentHex: '#F7EDE2',
      bottomHex: '#23262F',
      shoeHex: '#2E231D',
      trimHex: '#F0B44C',
      auraPrimaryHex: '#C4383E',
      auraSecondaryHex: '#F0B44C',
    },
  },

  // --- 5 LEGENDARY GEM / PRO AURA Outfits (Spectacular 3D Aura VFX!) ---
  {
    id: 'sakura_shogun',
    nameEn: 'Sakura Shogun Armor',
    nameMy: 'ချယ်ရီ ရှိုဂန် စစ်သူကြီးချပ်ဝတ်',
    nameJp: '桜将軍の甲冑',
    descEn: 'Crimson-and-forged-gold Kyoto samurai armor surrounded by an orbiting pink sakura vortex and golden halo.',
    descMy: 'ပတ္တမြားနီနှင့် ရွှေချပ်ဝတ်တန်ဆာအပြင် ချယ်ရီပွင့်ဝဲဂယက်နှင့် ရွှေရောင်အလင်းဝိုင်း 3D Aura ပါဝင်သည်။',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 450,
    aura: 'sakura_vortex',
    auraLabelEn: 'Sakura Petal Vortex + Gold Halo',
    auraLabelMy: 'ချယ်ရီပွင့်ဝဲဂယက် + ရွှေအလင်းဝိုင်း',
    accessoryTag: 'sakura_shogun_armor',
    badgeLabel: 'LEGENDARY',
    palette: {
      topHex: '#9E1B32',
      topAccentHex: '#F5C451',
      bottomHex: '#261422',
      shoeHex: '#3B1C26',
      trimHex: '#FF8FB8',
      auraPrimaryHex: '#FF7EB6',
      auraSecondaryHex: '#FFD166',
    },
  },
  {
    id: 'cyber_neon_ramen',
    nameEn: 'Cyber Neon Streetwear',
    nameMy: 'ဆိုက်ဘာ နီယွန် တိုကျိုစတိုင်',
    nameJp: 'サイバーネオン',
    descEn: 'Obsidian Tokyo techwear with glowing cyan visor, dual tilted neon hologram rings, and electric footstep sparks.',
    descMy: 'အနက်ရောင် တိုကျိုနီယွန်ဂျာကင်၊ လင်းလက်နေသော Cyan မျက်မှန်နှင့် လှည့်ပတ်နေသည့် 3D ဟိုလိုဂရမ်ကွင်းများ။',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 500,
    aura: 'neon_cyber',
    auraLabelEn: 'Dual Neon Hologram Rings + Sparks',
    auraLabelMy: 'နီယွန်ဟိုလိုဂရမ်ကွင်း ၂ ထပ် + လျှပ်စီးမီးပွား',
    accessoryTag: 'cyber_visor_collar',
    badgeLabel: 'LEGENDARY',
    palette: {
      topHex: '#121826',
      topAccentHex: '#00F0FF',
      bottomHex: '#0D111C',
      shoeHex: '#1E2740',
      trimHex: '#FF2E97',
      auraPrimaryHex: '#00F0FF',
      auraSecondaryHex: '#FF2E97',
    },
  },
  {
    id: 'celestial_kitsune',
    nameEn: 'Celestial Kitsune Spirit',
    nameMy: 'နတ်မြေခွေး ခီဆုနဲ မင်္ဂလာဝတ်စုံ',
    nameJp: '天界の狐巫女',
    descEn: 'Sacred white-and-gold Kyoto shrine robe with side kitsune mask, twin glowing spirit tails, and orbiting kitsunebi orbs.',
    descMy: 'အဖြူနှင့်ရွှေ နတ်ကွန်းဝတ်ရုံ၊ မြေခွေးမျက်နှာဖုံး၊ လင်းလက်သောအမြီးနှစ်ခွနှင့် အပြာရွှေမီးလုံး Aura။',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 600,
    aura: 'kitsune_spirit',
    auraLabelEn: 'Twin Spirit Tails + Kitsunebi Fire Orbs',
    auraLabelMy: 'အလင်းအမြီးနှစ်ခွ + ခီဆုနဲ မီးလုံး ၄ လုံး',
    accessoryTag: 'kitsune_mask_tails',
    badgeLabel: 'LEGENDARY',
    palette: {
      topHex: '#F9F6EE',
      topAccentHex: '#E0443E',
      bottomHex: '#C92E32',
      shoeHex: '#4A2024',
      trimHex: '#F6C956',
      auraPrimaryHex: '#4CC9F0',
      auraSecondaryHex: '#FFD166',
    },
  },
  {
    id: 'golden_sensei',
    nameEn: 'Golden Sensei Haori',
    nameMy: 'ရွှေဆရာကြီး ဟာအိုရီ ဝတ်ရုံ',
    nameJp: '黄金先生の羽織',
    descEn: 'Imperial white-and-gold Kyoto Grand Sensei haori with rising golden sparkles and 3 orbiting glowing paper lanterns. Free for Pro members!',
    descMy: 'ရွှေရောင်အလင်းပွင့်များနှင့် မီးပုံးလေး ၃ လုံး လှည့်ပတ်နေသော ဆရာကြီးဝတ်ရုံ။ Pro အဖွဲ့ဝင်များ အခမဲ့ရရှိမည်။',
    tier: 'pro_exclusive',
    priceCoins: 0,
    priceGems: 550,
    proIncluded: true,
    aura: 'golden_sensei',
    auraLabelEn: 'Rising Gold Sparkles + 3 Orbiting Lanterns',
    auraLabelMy: 'ရွှေအလင်းမှုန်များ + လှည့်ပတ်မီးပုံး ၃ လုံး',
    accessoryTag: 'golden_sensei_haori',
    badgeLabel: 'PRO BONUS',
    palette: {
      topHex: '#FAF5E6',
      topAccentHex: '#EAB354',
      bottomHex: '#232C44',
      shoeHex: '#3D2B1F',
      trimHex: '#FFE082',
      auraPrimaryHex: '#F5C451',
      auraSecondaryHex: '#FFF3C4',
    },
  },
  {
    id: 'mochi_vip_suit',
    nameEn: 'Manager Mochi VIP Tuxedo',
    nameMy: 'မန်နေဂျာ မိုချီ VIP တပ်ဆီဒို',
    nameJp: 'もち店長VIPタキシード',
    descEn: 'Velvet midnight tuxedo tailored with 24k gold lapels, Manager Mochi gold crest pin, and sparkling golden coin trail.',
    descMy: 'အနက်ရောင် ကတ္တီပါ VIP ဝတ်စုံ၊ ရွှေစင် မိုချီတံဆိပ်နှင့် ခြေလှမ်းတိုင်း ရွှေဒင်္ဂါးအလင်းတန်း Aura။',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 750,
    aura: 'mochi_vip',
    auraLabelEn: 'Floating Gold Coins + VIP Sparkle Trail',
    auraLabelMy: 'ရွှေဒင်္ဂါးအလင်းပွင့် + VIP ခြေရာအလင်းတန်း',
    accessoryTag: 'mochi_vip_tux',
    badgeLabel: 'LEGENDARY',
    palette: {
      topHex: '#15192B',
      topAccentHex: '#F7C948',
      bottomHex: '#101320',
      shoeHex: '#0B0D14',
      trimHex: '#FFE38A',
      auraPrimaryHex: '#FFD54F',
      auraSecondaryHex: '#FF9E2C',
    },
  },
];

// ============================================================================
// 14 Emotes: 5 FREE + 3 COINS (¥) + 6 LEGENDARY GEM / PRO VFX
// ============================================================================
export const EMOTE_CATALOG: readonly EmoteDef[] = [
  // --- 5 FREE Emotes (vfx: 'none') ---
  {
    id: 'wave',
    nameEn: 'Friendly Wave',
    nameMy: 'လက်ပြနှုတ်ဆက်',
    nameJp: '手を振る',
    descEn: 'Greet fellow Myanmar-Japan SSW trainees across Kyoto.',
    descMy: 'ကျိုတိုမြို့ထဲရှိ သူငယ်ချင်းများကို ဖော်ရွေစွာ လက်ပြနှုတ်ဆက်မည်။',
    bubbleJa: 'こんにちは！',
    bubbleMy: 'မင်္ဂလာပါ!',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    anim: 'wave',
    vfx: 'none',
    durationSec: 2.8,
    accentHex: '#28C295',
    badgeLabel: 'FREE',
  },
  {
    id: 'bow',
    nameEn: 'Polite Japanese Bow',
    nameMy: 'ယဉ်ကျေးစွာ ဦးညွှတ်နှုတ်ဆက်',
    nameJp: '丁寧なお辞儀',
    descEn: 'Authentic 30-degree workplace Ojigi bow for SSW etiquette.',
    descMy: 'ဂျပန်လုပ်ငန်းခွင် ယဉ်ကျေးမှုအတိုင်း ၃၀ ဒီဂရီ ဦးညွှတ်နှုတ်ဆက်မည်။',
    bubbleJa: 'よろしくお願いします！',
    bubbleMy: 'ကျေးဇူးပြု၍ ကူညီပါ!',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    anim: 'bow',
    vfx: 'none',
    durationSec: 2.8,
    accentHex: '#5FA8D3',
    badgeLabel: 'FREE',
  },
  {
    id: 'cheer',
    nameEn: 'Victory Jump Cheer',
    nameMy: 'အောင်ပွဲခံ ခုန်ပေါက်အားပေး',
    nameJp: '応援ジャンプ',
    descEn: 'Celebrate passing a Prometric mock test or quiz duel.',
    descMy: 'စာမေးပွဲအောင်မြင်မှုနှင့် ပြိုင်ပွဲအနိုင်ရမှုကို ခုန်ပေါက်ဂုဏ်ပြုမည်။',
    bubbleJa: 'やったー！',
    bubbleMy: 'အောင်မြင်ပြီ!',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    anim: 'cheer',
    vfx: 'none',
    durationSec: 2.8,
    accentHex: '#F0B44C',
    badgeLabel: 'FREE',
  },
  {
    id: 'study_sit',
    nameEn: 'Focus Study Sit',
    nameMy: 'ထိုင်၍ စာကျက်မုဒ်',
    nameJp: '集中勉強モード',
    descEn: 'Sit peacefully anywhere in Kyoto to review Kanji and Keigo.',
    descMy: 'ကျိုတိုမြို့ထဲ ဘယ်နေရာမဆို အေးချမ်းစွာထိုင်၍ ကန်ဂျီကျက်မည်။',
    bubbleJa: '勉強中…',
    bubbleMy: 'စာကျက်နေတယ်...',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    anim: 'study_sit',
    vfx: 'none',
    durationSec: 4.0,
    accentHex: '#8FA7D6',
    badgeLabel: 'FREE',
  },
  {
    id: 'thumbs_up',
    nameEn: 'Nice Job Thumbs Up',
    nameMy: 'အရမ်းကောင်းတယ် လက်မထောင်',
    nameJp: 'いいね！',
    descEn: 'Give quick encouragement after a Keigo practice or duel.',
    descMy: 'သူငယ်ချင်းများကို အားပေးလက်မထောင်ပြမည်။',
    bubbleJa: '最高です！',
    bubbleMy: 'အရမ်းကောင်းတယ်!',
    tier: 'free',
    priceCoins: 0,
    priceGems: 0,
    anim: 'thumbs_up',
    vfx: 'none',
    durationSec: 2.6,
    accentHex: '#22C59B',
    badgeLabel: 'FREE',
  },

  // --- 3 COINS (¥) Emotes (vfx: 'none') ---
  {
    id: 'ganbatte_pump',
    nameEn: 'Ganbatte Fist Pump',
    nameMy: 'ကြိုးစားမယ် လက်သီးဆုပ်အားပေး',
    nameJp: 'がんばろう！',
    descEn: 'Energetic double fist pump to fire up your study session.',
    descMy: 'စိတ်ဓာတ်တက်ကြွစေမည့် လက်သီးဆုပ် အားပေးဟန်ပန်။',
    bubbleJa: 'がんばろう！',
    bubbleMy: 'အတူတူ ကြိုးစားကြမယ်!',
    tier: 'coins',
    priceCoins: 350,
    priceGems: 0,
    anim: 'fist_pump',
    vfx: 'none',
    durationSec: 3.0,
    accentHex: '#FF7B54',
    badgeLabel: 'COINS',
  },
  {
    id: 'tea_sip',
    nameEn: 'Kyoto Matcha Sip',
    nameMy: 'ကျိုတို လက်ဖက်ရည်သောက်ဟန်',
    nameJp: 'お茶で一息',
    descEn: 'Relax with a calming cup of Kyoto green tea or Myanmar lahpet-yay.',
    descMy: 'ကျိုတိုလက်ဖက်ရည်ကြမ်း အေးအေးဆေးဆေး သောက်သုံးဟန်။',
    bubbleJa: 'ホッと一息',
    bubbleMy: 'ခဏနားပြီး လက်ဖက်ရည်သောက်မယ်',
    tier: 'coins',
    priceCoins: 500,
    priceGems: 0,
    anim: 'tea_sip',
    vfx: 'none',
    durationSec: 3.4,
    accentHex: '#4BB584',
    badgeLabel: 'COINS',
  },
  {
    id: 'kanji_spin',
    nameEn: 'Kanji Master Spin',
    nameMy: 'ကန်ဂျီ ကျွမ်းကျင် လှည့်ကွက်',
    nameJp: '漢字スピン',
    descEn: 'Stylish 360-degree celebratory spin after nailing tough Kanji.',
    descMy: 'ခက်ခဲသော ကန်ဂျီများ ဖြေနိုင်ပြီးနောက် စတိုင်ကျကျ ၃၆၀ ဒီဂရီ လှည့်ပြမည်။',
    bubbleJa: '漢字マスター！',
    bubbleMy: 'ကန်ဂျီ ကျွမ်းကျင်သူ!',
    tier: 'coins',
    priceCoins: 700,
    priceGems: 0,
    anim: 'spin',
    vfx: 'none',
    durationSec: 3.0,
    accentHex: '#6C8CE8',
    badgeLabel: 'COINS',
  },

  // --- 6 LEGENDARY GEM / PRO VFX Emotes ---
  {
    id: 'huss_grind_flame',
    nameEn: '3 AM Huss Huss Huss Grind Aura',
    nameMy: 'မနက် ၃ နာရီ Huss Huss Huss မီးတောက်စွမ်းအား',
    nameJp: '午前3時ハスハス炎オーラ',
    descEn: 'Unleash an erupting golden fire pillar, rotating glowing Kanji energy rings, and overhead HUSS! HUSS! HUSS! banner.',
    descMy: 'ရွှေရောင်မီးတိုင်ကြီး၊ လှည့်ပတ်နေသော ကန်ဂျီစွမ်းအားကွင်းများနှင့် HUSS! HUSS! HUSS! အလင်းတန်း ထွက်ပေါ်မည်။',
    bubbleJa: 'ハス！ハス！ハス！',
    bubbleMy: 'HUSS! HUSS! HUSS!',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 350,
    anim: 'flame_charge',
    vfx: 'huss_grind_flame',
    durationSec: 5.0,
    accentHex: '#FF9F1C',
    badgeLabel: 'LEGENDARY',
  },
  {
    id: 'sakura_tornado',
    nameEn: 'Senbon-Sakura 6m Tornado',
    nameMy: 'ချယ်ရီပွင့် ၆ မီတာ လေဆင်နှာမောင်း',
    nameJp: '千本桜6mトルネード',
    descEn: 'Summon a towering 6-meter swirling pink cherry blossom tornado visible across Kamo Riverside.',
    descMy: 'ခမိုမြစ်ကမ်းတစ်ခွင်လုံးမှ မြင်နိုင်သော ၆ မီတာအကျယ် ချယ်ရီပွင့် လေဆင်နှာမောင်းကြီး ဆင့်ခေါ်မည်။',
    bubbleJa: '千本桜の嵐！',
    bubbleMy: 'ချယ်ရီပွင့် မုန်တိုင်းကြီး!',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 450,
    anim: 'tornado_cast',
    vfx: 'sakura_tornado',
    durationSec: 5.2,
    accentHex: '#FF7EB6',
    badgeLabel: 'LEGENDARY',
  },
  {
    id: 'golden_torii',
    nameEn: 'Golden Torii Ascension 合格',
    nameMy: 'ရွှေတိုရီ ဂုဏ်ပြုအလင်းတန်း 合格',
    nameJp: '黄金鳥居・絶対合格',
    descEn: 'Raise a shimmering golden Kyoto Torii gate with a heavenly sky beam and glowing 合格 crest. Free for Pro members!',
    descMy: 'ရွှေတိုရီတံခါးကြီးနှင့် ကောင်းကင်အလင်းတန်းအောက် 合格 တံဆိပ်ထွက်ပေါ်မည်။ Pro အဖွဲ့ဝင်များ အခမဲ့ရရှိမည်။',
    bubbleJa: '絶対合格！',
    bubbleMy: 'စာမေးပွဲ ကျိန်းသေအောင်မယ် 合格!',
    tier: 'pro_exclusive',
    priceCoins: 0,
    priceGems: 450,
    proIncluded: true,
    anim: 'ascend',
    vfx: 'golden_torii',
    durationSec: 5.5,
    accentHex: '#EAB354',
    badgeLabel: 'PRO BONUS',
  },
  {
    id: 'neon_boombox_dance',
    nameEn: 'Neon Boombox Matsuri Dance',
    nameMy: 'နီယွန် Boombox ပွဲတော်အက',
    nameJp: 'ネオン祭りダンス',
    descEn: 'Drop a glowing 3D Neon Boombox with pulsing beat rings and party spotlights. Nearby players within 8m can tap Join Dance!',
    descMy: '3D နီယွန် Boombox ချပြီး မီးရောင်စုံဖြင့် ကခုန်မည်။ ၈ မီတာအတွင်းရှိ သူငယ်ချင်းများ Join Dance ဖြင့် အတူကနိုင်သည်။',
    bubbleJa: '一緒に踊ろう！',
    bubbleMy: 'အတူတူ ကကြမယ်!',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 500,
    anim: 'boombox_dance',
    vfx: 'neon_boombox_dance',
    durationSec: 8.0,
    joinableDance: true,
    accentHex: '#00F0FF',
    badgeLabel: 'LEGENDARY',
  },
  {
    id: 'giant_mochi_summon',
    nameEn: 'Giant Manager Mochi Summon',
    nameMy: 'မန်နေဂျာ မိုချီ ဧရာမဆင့်ခေါ်မှု',
    nameJp: '巨大もち店長召喚',
    descEn: 'Summon a giant fluffy golden voxel Manager Mochi Shiba Inu spinning joyfully in golden confetti.',
    descMy: 'ရွှေစက္ကူပွင့်များကြား ပျော်ရွှင်စွာလှည့်ပတ်နေသော ဧရာမ မန်နေဂျာမိုချီ ရှီဘခွေးလေးကို ဆင့်ခေါ်မည်။',
    bubbleJa: 'もち店長召喚！',
    bubbleMy: 'မန်နေဂျာ မိုချီ ရောက်လာပြီ!',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 600,
    anim: 'summon',
    vfx: 'giant_mochi_summon',
    durationSec: 5.5,
    accentHex: '#FFB74D',
    badgeLabel: 'LEGENDARY',
  },
  {
    id: 'lightning_kanji_slash',
    nameEn: 'Lightning Kanji Slash 一閃',
    nameMy: 'လျှပ်စီး ကန်ဂျီဓားချက် 一閃',
    nameJp: '雷撃漢字一閃',
    descEn: 'Charge electric blue lightning rings and unleash a luminous mid-air crescent Kanji slash arc.',
    descMy: 'အပြာရောင် လျှပ်စီးစက်ကွင်းများ စုစည်း၍ လေထဲတွင် တောက်ပသော ကန်ဂျီဓားချက် ထုတ်လွှတ်မည်။',
    bubbleJa: '漢字一閃！',
    bubbleMy: 'လျှပ်စီး ကန်ဂျီဓားချက် 一閃!',
    tier: 'gems',
    priceCoins: 0,
    priceGems: 650,
    anim: 'kanji_slash',
    vfx: 'lightning_kanji_slash',
    durationSec: 4.8,
    accentHex: '#38BDF8',
    badgeLabel: 'LEGENDARY',
  },
];

// ============================================================================
// KP Gems Top-Up Packs (KBZPay Myanmar)
// ============================================================================
export const GEM_PACKS: readonly GemPackDef[] = [
  {
    id: 'gems_500',
    gems: 500,
    priceMmk: 5000,
    nameEn: '500 KP Gems Starter Pack',
    nameMy: 'KP Gems ၅၀၀ ထုပ်',
    accentHex: '#38BDF8',
  },
  {
    id: 'gems_1200',
    gems: 1200,
    priceMmk: 10000,
    nameEn: '1,200 KP Gems Value Pack',
    nameMy: 'KP Gems ၁,၂၀၀ ထုပ်',
    badgeEn: 'Best Value',
    badgeMy: 'အတန်ဆုံး',
    bonusPct: 20,
    accentHex: '#EAB354',
  },
  {
    id: 'gems_2800',
    gems: 2800,
    priceMmk: 20000,
    nameEn: '2,800 KP Gems Legend Pack',
    nameMy: 'KP Gems ၂,၈၀၀ ထုပ်',
    badgeEn: 'Legend Pack',
    badgeMy: 'Legend ထုပ်',
    bonusPct: 40,
    accentHex: '#E64860',
  },
];

// ============================================================================
// Lookup & Ownership Helpers
// ============================================================================
const OUTFIT_MAP = new Map<string, OutfitDef>(OUTFIT_CATALOG.map((o) => [o.id, o]));
const EMOTE_MAP = new Map<string, EmoteDef>(EMOTE_CATALOG.map((e) => [e.id, e]));
const GEM_PACK_MAP = new Map<string, GemPackDef>(GEM_PACKS.map((p) => [p.id, p]));

export function getOutfitById(id: string | null | undefined): OutfitDef {
  if (id && OUTFIT_MAP.has(id)) return OUTFIT_MAP.get(id)!;
  return OUTFIT_CATALOG[0];
}

export function getEmoteById(id: string | null | undefined): EmoteDef | undefined {
  if (!id) return undefined;
  return EMOTE_MAP.get(id);
}

export function getGemPackById(id: string | null | undefined): GemPackDef | undefined {
  if (!id) return undefined;
  return GEM_PACK_MAP.get(id);
}

export function isGemPackPlanId(planId: string | null | undefined): boolean {
  return Boolean(planId && GEM_PACK_MAP.has(planId));
}

export function isOutfitOwned(
  outfitId: string,
  ownedOutfits: readonly string[],
  isPro: boolean,
): boolean {
  const def = OUTFIT_MAP.get(outfitId);
  if (!def) return false;
  if (def.tier === 'free') return true;
  if (def.proIncluded && isPro) return true;
  return ownedOutfits.includes(outfitId);
}

export function isEmoteOwned(
  emoteId: string,
  ownedEmotes: readonly string[],
  isPro: boolean,
): boolean {
  const def = EMOTE_MAP.get(emoteId);
  if (!def) return false;
  if (def.tier === 'free') return true;
  if (def.proIncluded && isPro) return true;
  return ownedEmotes.includes(emoteId);
}
