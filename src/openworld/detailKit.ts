// Reusable Japanese Urban Craft Detail Kit, Living Animated Setpieces & 12 Discovery Landmarks
// Used by all 5 expanded Open-World town chunks (Towns 1-5) so every corner of the 5x larger map
// feels hand-crafted, alive, deeply Japanese, and genuinely rewarding to explore!
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero Z-Fighting (OW_Y stack).

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, shade, type ToonKit } from '../components/kaigoVoxel';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from './worldMaterials';
import {
  OW_Y,
  type ColliderBox,
  type DiscoveryLandmarkDef,
  type OpenWorldTownId,
} from './worldTypes';

// ============================================================================
// 12 Interactive Sightseeing Discovery Landmarks across ALL 5 Expanded Towns!
// (4 FREE in expanded Town 1; 8 PRO across expanded Towns 2, 3, 4, 5)
// ============================================================================
export const DISCOVERY_LANDMARKS: readonly DiscoveryLandmarkDef[] = [
  // ---- TOWN 1 (FREE — 4 Sightseeing Stamps!) ----
  {
    id: 'lm_t1_mirror_lake',
    townId: 'town1',
    pos: [0, OW_Y.SIDEWALK, -44],
    nameMy: 'ချယ်ရီကြေးမုံရေကန် ရှုခင်းတံတား',
    nameEn: 'Sakura Mirror Lake Pier',
    nameJp: '桜鏡池・展望桟橋',
    vocabJp: '景色（けしき）',
    vocabReading: 'Keshiki',
    vocabMy: 'ရှုခင်း — ဂျပန်မှာ ရှုခင်းလှတာကို 景色がきれいですね လို့ ပြောပါတယ်။',
    vocabEn: 'Scenery / View — Say "Keshiki ga kirei desu ne" to admire a view in Japan.',
    cultureTipMy: 'ဂျပန်ရပ်ကွက်ပန်းခြံ ရေကန်တွေမှာ ငါးကြင်း (Koi) တွေကို ခွင့်ပြုချက်မရှိဘဲ အစာမကျွေးရပါဘူး။',
    cultureTipEn: 'In Japanese neighborhood ponds, always check signage before feeding koi fish.',
    accentHex: '#28C295',
    xpReward: 50,
    yenReward: 150,
  },
  {
    id: 'lm_t1_yatsuhashi',
    townId: 'town1',
    pos: [-42, OW_Y.SIDEWALK + 0.06, -28],
    nameMy: 'ယဆုဟရှိ ဇစ်ဇက်သစ်သားတံတား',
    nameEn: 'Yatsuhashi Zigzag Koi Bridge',
    nameJp: '八ツ橋・鯉の庭園',
    vocabJp: '散歩（さんぽ）',
    vocabReading: 'Sanpo',
    vocabMy: 'လမ်းလျှောက်ထွက်ခြင်း — ဘိုးဘွားတွေနဲ့ ပန်းခြံလမ်းလျှောက်ထွက်တာကို お散歩しましょう လို့ ဖိတ်ခေါ်ပါတယ်။',
    vocabEn: 'Stroll / Walk — In Kaigo care, invite elders outdoors with "Osanpo shimashou".',
    cultureTipMy: 'ဂျပန်ရိုးရာ ဇစ်ဇက်တံတားတွေဟာ လမ်းလျှောက်ရင်း ပန်းဥယျာဉ်ကို အေးဆေးကြည့်ရှုဖို့ တည်ဆောက်ထားတာပါ။',
    cultureTipEn: 'Traditional Yatsuhashi zigzag bridges slow your pace so you pause and appreciate every angle of the garden.',
    accentHex: '#F0B44C',
    xpReward: 50,
    yenReward: 150,
  },
  {
    id: 'lm_t1_morning_market',
    townId: 'town1',
    pos: [41, OW_Y.SIDEWALK, -22],
    nameMy: 'ကျိုတို မနက်ခင်းဈေးတန်း (Asaichi)',
    nameEn: 'Kyoto Morning Market Arcade',
    nameJp: '京都朝市・商店街',
    vocabJp: '商店街（しょうてんがい）',
    vocabReading: 'Shoutengai',
    vocabMy: 'ရပ်ကွက်ဈေးလမ်း — အမိုးပါတဲ့ ရိုးရာဈေးတန်းတွေမှာ ဈေးဝယ်ရင်း ဂျပန်နေ့စဉ်စကား လေ့ကျင့်နိုင်ပါတယ်။',
    vocabEn: 'Covered Shopping Street — Neighborhood shoutengai arcades are the heart of daily Japanese life.',
    cultureTipMy: 'ဂျပန်ဈေးဆိုင်တွေမှာ ပစ္စည်းကိုင်ကြည့်ပြီး ပြန်ထားရင် နေရာတကျ ပြန်တင်ပေးခြင်းက ယဉ်ကျေးမှုတစ်ခုပါ။',
    cultureTipEn: 'When browsing small neighborhood shops in Japan, always return items neatly to their shelf.',
    accentHex: '#E07A3A',
    xpReward: 50,
    yenReward: 150,
  },
  {
    id: 'lm_t1_sento_plaza',
    townId: 'town1',
    pos: [42, OW_Y.SIDEWALK, -54],
    nameMy: 'ရိုးရာ ရေပူစမ်းရေချိုးအိမ် (Sento)',
    nameEn: 'Traditional Sento Bathhouse Courtyard',
    nameJp: '昔ながらの銭湯',
    vocabJp: '入浴介助（にゅうよくかいじょ）',
    vocabReading: 'Nyuuyoku Kaijo',
    vocabMy: 'ရေချိုးကူညီစောင့်ရှောက်မှု — Kaigo စာမေးပွဲမှာ ရေအပူချိန် ၃၈–၄၀°C စစ်ဆေးရန် အမြဲမေးလေ့ရှိပါတယ်။',
    vocabEn: 'Bathing Assistance — Key Kaigo exam rule: always check bathwater temperature (38–40°C) before entry.',
    cultureTipMy: 'ဂျပန် Sento နှင့် Onsen တွေမှာ ရေကန်ထဲမဆင်းခင် ခန္ဓာကိုယ်ကို ဆပ်ပြာနဲ့ အရင်သန့်စင်ဆေးကြောရပါတယ်။',
    cultureTipEn: 'Always wash and rinse completely outside the tub before soaking in any Japanese sento or onsen.',
    accentHex: '#4FA8D8',
    xpReward: 50,
    yenReward: 150,
  },

  // ---- TOWN 2 (PRO — 2 Sightseeing Stamps!) ----
  {
    id: 'lm_t2_ferris_pier',
    townId: 'town2',
    pos: [274, OW_Y.SIDEWALK, 68.5],
    nameMy: 'ကျိုတိုပင်လယ်အော် ချားရဟတ်ဆိပ်ကမ်း',
    nameEn: 'Kyoto Bay Neon Ferris Pier',
    nameJp: '京都湾・観覧車埠頭',
    vocabJp: '営業時間（えいぎょうじかん）',
    vocabReading: 'Eigyou Jikan',
    vocabMy: 'ဆိုင်ဖွင့်ချိန် — စားသောက်ဆိုင် SSW ဝန်ထမ်းတွေ ဧည့်သည်မေးရင် 営業時間は〜です လို့ ဖြေရပါတယ်။',
    vocabEn: 'Business Hours — Essential Food Service Keigo when guests ask when you open or close.',
    cultureTipMy: 'ဂျပန်ဆိပ်ကမ်း ညဈေးတန်းတွေမှာ ပင်လယ်စာကို 4°C အောက် အအေးခန်းထဲမှာ HACCP စည်းမျဉ်းအတိုင်း သိမ်းဆည်းပါတယ်။',
    cultureTipEn: 'Harbor seafood stalls follow strict HACCP cold-chain storage below 4°C to prevent Vibrio bacteria.',
    accentHex: '#FF7058',
    xpReward: 65,
    yenReward: 200,
  },
  {
    id: 'lm_t2_matsuri_lighthouse',
    townId: 'town2',
    pos: [288, OW_Y.SIDEWALK, -34],
    nameMy: 'နွေရာသီပွဲတော်နှင့် မီးပြတိုက်ရှုခင်း',
    nameEn: 'Matsuri Festival & Lighthouse Overlook',
    nameJp: '夏祭り広場・灯台展望',
    vocabJp: 'いらっしゃいませ',
    vocabReading: 'Irasshaimase',
    vocabMy: 'ကြိုဆိုပါတယ် — ဂျပန်ဆိုင်တိုင်းမှာ ဧည့်သည်ဝင်လာတာနဲ့ မျက်နှာချင်းဆိုင်ပြုံးပြီး တက်ကြွစွာ နှုတ်ဆက်ရပါတယ်။',
    vocabEn: 'Welcome! — Greet every entering guest promptly with eye contact and a warm smile.',
    cultureTipMy: 'နွေရာသီ Matsuri ပွဲတော်တွေမှာ ယုကာတာ (Yukata) ဝတ်ဆင်ပြီး ဘယ်ဘက်အင်္ကျီခြမ်းကို အပေါ်တင်ဝတ်ရပါတယ်။',
    cultureTipEn: 'Always wrap the left side of a kimono or yukata over the right side (right-over-left is only for funerals).',
    accentHex: '#F0B44C',
    xpReward: 65,
    yenReward: 200,
  },

  // ---- TOWN 3 (PRO — 2 Sightseeing Stamps!) ----
  {
    id: 'lm_t3_onsen_garden',
    townId: 'town3',
    pos: [-252, OW_Y.SIDEWALK, 68.5],
    nameMy: 'ဟီနိုကီ ရေပူစမ်းဥယျာဉ်နှင့် စပါးခင်း',
    nameEn: 'Hinoki Onsen & Rice Terrace Valley',
    nameJp: '檜温泉庭園・棚田',
    vocabJp: '脱水予防（だっすいよぼう）',
    vocabReading: 'Dassui Yobou',
    vocabMy: 'ရေဓာတ်ခန်းခြောက်မှုကာကွယ်ခြင်း — ရေပူချိုးပြီးတိုင်း ဘိုးဘွားတွေကို ရေတိုက်ပေးရန် Kaigo မှာ အလွန်အရေးကြီးပါတယ်။',
    vocabEn: 'Dehydration Prevention — Always offer hydration to elderly residents before and after warm baths.',
    cultureTipMy: 'ရေပူစမ်းချိုးခန်းထဲမှာ ချော်လဲမှု (転倒) မဖြစ်အောင် လက်ရန်း (手すり) ကို အမြဲကိုင်စေရပါတယ်။',
    cultureTipEn: 'Preventing bathroom falls (tentou) with grab rails (tesuri) and non-slip mats is top priority in Kaigo.',
    accentHex: '#4FA8D8',
    xpReward: 65,
    yenReward: 200,
  },
  {
    id: 'lm_t3_botanical_dome',
    townId: 'town3',
    pos: [-215, OW_Y.SIDEWALK, 178],
    nameMy: 'ဖန်လုံအိမ် ကုထုံးဥယျာဉ် (Botanical Dome)',
    nameEn: 'Botanical Therapy Conservatory Dome',
    nameJp: '植物セラピー温室',
    vocabJp: 'リハビリテーション',
    vocabReading: 'Rihabiriteeshon',
    vocabMy: 'ပြန်လည်သန်စွမ်းရေးကုထုံး — သစ်ပင်စိုက်ခြင်း၊ လမ်းလျှောက်ခြင်းတို့က ဘိုးဘွားများ၏ မှတ်ဉာဏ်နှင့် လှုပ်ရှားမှုကို ကောင်းမွန်စေပါတယ်။',
    vocabEn: 'Rehabilitation — Horticultural therapy and gentle garden walks boost mobility and dementia well-being.',
    cultureTipMy: 'ဘီးတပ်ကုလားထိုင် (車いす) တွန်းတဲ့အခါ တောင်ဆင်းလမ်းမှာ နောက်ပြန်ဆင်းပေးရပါတယ် (Prometric မေးခွန်းဟောင်း!)။',
    cultureTipEn: 'Prometric classic rule: push wheelchairs BACKWARD when going down steep ramps so the resident never slides forward!',
    accentHex: '#28C295',
    xpReward: 65,
    yenReward: 200,
  },

  // ---- TOWN 4 (PRO — 2 Sightseeing Stamps!) ----
  {
    id: 'lm_t4_shinkansen_plaza',
    townId: 'town4',
    pos: [13.0, OW_Y.SIDEWALK, 314],
    nameMy: 'ရှင်ကန်ဆန် အမြန်ရထား တံတားရင်ပြင်',
    nameEn: 'Shinkansen Bullet-Train Viaduct Plaza',
    nameJp: '新幹線高架広場',
    vocabJp: '時間厳守（じかんげんしゅ）',
    vocabReading: 'Jikan Genshu',
    vocabMy: 'အချိန်တိကျခြင်း — ဂျပန်လုပ်ငန်းခွင်မှာ အလုပ်ချိန်မတိုင်ခင် ၁၀ မိနစ်ကြိုရောက်ခြင်းက အခြေခံစည်းကမ်းဖြစ်ပါတယ်။',
    vocabEn: 'Strict Punctuality — Arriving 10 minutes early before shift start is standard Japanese workplace etiquette.',
    cultureTipMy: 'ဂျပန်ရထားပေါ်မှာ ဖုန်းကို Manner Mode (အသံပိတ်) ထားရပြီး ဖုန်းမပြောရပါဘူး။',
    cultureTipEn: 'Set your phone to silent (Manner Mode) on Japanese trains and avoid voice calls inside carriages.',
    accentHex: '#6C8CE8',
    xpReward: 65,
    yenReward: 200,
  },
  {
    id: 'lm_t4_southwest_depot',
    townId: 'town4',
    pos: [-185, OW_Y.SIDEWALK, 338],
    nameMy: 'နေရောင်ခြည်စွမ်းအင် စက်မှုပန်းခြံ',
    nameEn: 'Solar Logistics & Civic River Park',
    nameJp: 'ソーラー物流公園',
    vocabJp: '整理・整頓（せいり・せいとん）',
    vocabReading: 'Seiri / Seiton',
    vocabMy: '5S စည်းကမ်း — ဂျပန်စက်ရုံ SSW မှာ မလိုတာဖယ် (整理)၊ နေရာတကျစီ (整頓) ကို နေ့စဉ်လိုက်နာရပါတယ်။',
    vocabEn: '5S Workplace Rule — Seiri (Sort) and Seiton (Set in Order) are tested in SSW Manufacturing exams.',
    cultureTipMy: 'စက်ရုံအလုပ်ခွင်မှာ အန္တရာယ်တစ်ခုခုတွေ့ရင် ချက်ချင်း သတင်းပို့ (報告・連絡・相談 = Ho-Ren-So) ရပါတယ်။',
    cultureTipEn: 'Ho-Ren-So (Report, Contact, Consult) immediately if you notice any machine or food safety hazard.',
    accentHex: '#38B6A8',
    xpReward: 65,
    yenReward: 200,
  },

  // ---- TOWN 5 (PRO — 2 Sightseeing Stamps!) ----
  {
    id: 'lm_t5_waterfall_bridge',
    townId: 'town5',
    pos: [232, 4.24, 212],
    nameMy: 'ဝါးတောရေတံခွန် နီညိုတံတား',
    nameEn: 'Bamboo Gorge Waterfall Bridge',
    nameJp: '竹林の滝・朱橋',
    vocabJp: '深呼吸（しんこきゅう）',
    vocabReading: 'Shinkokyuu',
    vocabMy: 'အသက်ပြင်းပြင်းရှူခြင်း — စာမေးပွဲခန်းထဲ စိတ်လှုပ်ရှားရင် 深呼吸しましょう လို့ ကိုယ့်ကိုယ်ကိုယ် အားပေးပါ။',
    vocabEn: 'Deep Breath — Calm exam nerves with a deep breath before your Prometric CBT or Keigo interview!',
    cultureTipMy: 'အာရာရှိယာမ ဝါးတောလို တိတ်ဆိတ်တဲ့ ဘုရားကျောင်းဝင်းတွေမှာ အသံတိုးတိုးပြောပြီး သန့်ရှင်းရေးထိန်းသိမ်းကြပါတယ်။',
    cultureTipEn: 'Keep voices soft and carry out all trash when visiting Kyoto temple groves and mountain shrines.',
    accentHex: '#E06060',
    xpReward: 80,
    yenReward: 250,
  },
  {
    id: 'lm_t5_coastal_observatory',
    townId: 'town5',
    pos: [298, 0.34, 344],
    nameMy: 'မေပယ်တောင်ကြား ပင်လယ်ရှုခင်းမျှော်စင်',
    nameEn: 'Crimson Maple Coastal Observatory',
    nameJp: '紅葉谷・海望台',
    vocabJp: '合格祈願（ごうかくきがん）',
    vocabReading: 'Goukaku Kigan',
    vocabMy: 'စာမေးပွဲအောင်မြင်ရန် ဆုတောင်းခြင်း — ဂျပန်နတ်ကွန်းတွေမှာ Ema သစ်သားပြားလေးပေါ် ရည်မှန်းချက်ရေးချိတ်ကြပါတယ်။',
    vocabEn: 'Prayer for Exam Success — Students write their exam goals on wooden Ema plaques at Japanese shrines.',
    cultureTipMy: 'နေ့စဉ် ၁၅ မိနစ် ပုံမှန်လေ့ကျင့်သူ ၉၀% ကျော်ဟာ Prometric SSW စာမေးပွဲကို ပထမအကြိမ်မှာပဲ အောင်မြင်ကြပါတယ်။',
    cultureTipEn: 'Consistent 15-minute daily drills build the muscle memory to pass Prometric SSW on your first attempt!',
    accentHex: '#F0B44C',
    xpReward: 80,
    yenReward: 250,
  },
];

export function getLandmarksForTown(townId: OpenWorldTownId): DiscoveryLandmarkDef[] {
  return DISCOVERY_LANDMARKS.filter((lm) => lm.townId === townId);
}

// ============================================================================
// Reusable Japanese Micro-Detail Voxel Stampers
// ============================================================================

/** Concrete Japanese Utility Pole (電柱) with crossarms, cylindrical transformer & optional street light */
export function stampUtilityPole(
  vox: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;

  // Tapered concrete pole
  vox.cyl(x, y, y + 7.4, z, 0.14, '#8A909A', 8, 0.2);
  // Yellow/black safety warning collar near bottom
  vox.cyl(x, y + 0.9, y + 1.5, z, 0.21, '#F0B44C', 8);
  vox.cyl(x, y + 1.12, y + 1.28, z, 0.215, '#252932', 8);
  // Upper steel crossarms
  vox.box(x, y + 6.75, z, 1.85, 0.1, 0.1, '#4C5462', rotY);
  vox.box(x, y + 6.15, z, 1.55, 0.1, 0.1, '#4C5462', rotY);
  // White ceramic insulators
  for (const ix of [-0.75, 0, 0.75]) {
    vox.box(wx(ix, 0), y + 6.88, wz(ix, 0), 0.1, 0.18, 0.1, '#ECEEF2', rotY);
  }
  // Cylindrical pole transformer
  vox.cyl(wx(0.32, 0.12), y + 5.15, y + 5.95, wz(0.32, 0.12), 0.24, '#6E7784', 8);
  // Warm Japanese LED streetlight arm jutting out
  vox.box(wx(0, 0.55), y + 5.55, wz(0, 0.55), 0.08, 0.08, 1.15, '#525A68', rotY);
  glow.box(wx(0, 1.05), y + 5.46, wz(0, 1.05), 0.28, 0.12, 0.42, '#FFE6A8', rotY);
}

/** Sagging overhead power line wire between two poles */
export function stampOverheadWire(
  vox: VoxelBuilder,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  sag = 0.55,
): void {
  const segs = 5;
  for (let i = 0; i < segs; i += 1) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const px = x1 + (x2 - x1) * tm;
    const pz = z1 + (z2 - z1) * tm;
    const sagAmt = Math.sin(tm * Math.PI) * sag;
    const py = y1 + (y2 - y1) * tm - sagAmt;
    const dx = (x2 - x1) / segs;
    const dz = (z2 - z1) / segs;
    const segLen = Math.hypot(dx, dz) + 0.08;
    const yaw = Math.atan2(dx, dz);
    vox.box(px, py, pz, 0.045, 0.045, segLen, '#262B36', yaw);
  }
}

/** Iconic Lit Japanese Drink Vending Machine (自動販売機) */
export function stampVendingMachine(
  vox: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  rotY: number,
  bodyHex = '#D9443A',
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;

  vox.box(x, y + 1.02, z, 1.15, 2.04, 0.72, bodyHex, rotY);
  vox.box(x, y + 2.08, z, 1.18, 0.08, 0.76, shade(bodyHex, 0.78), rotY);
  // Glowing glass drink display window
  glow.box(wx(0, 0.365), y + 1.42, wz(0, 0.365), 0.94, 0.86, 0.04, '#F5FAFF', rotY);
  // Colorful rows of mini drink cans inside the window
  const rowCols = ['#FF6B58', '#28C295', '#4FA8D8', '#F0B44C'];
  for (let r = 0; r < 3; r += 1) {
    vox.box(wx(0, 0.388), y + 1.14 + r * 0.27, wz(0, 0.388), 0.86, 0.07, 0.03, rowCols[r % rowCols.length], rotY);
  }
  // Dark pickup dispenser tray at bottom + glowing coin return slot
  vox.box(wx(0, 0.365), y + 0.44, wz(0, 0.365), 0.86, 0.34, 0.05, '#222630', rotY);
  glow.box(wx(0.32, 0.37), y + 0.82, wz(0.32, 0.37), 0.14, 0.14, 0.04, '#66F0B8', rotY);
}

/** Iconic Red Japanese Postbox (郵便ポスト) */
export function stampPostbox(vox: VoxelBuilder, x: number, y: number, z: number, rotY = 0): void {
  vox.cyl(x, y, y + 0.65, z, 0.11, '#3A404D', 8);
  vox.box(x, y + 1.02, z, 0.56, 0.78, 0.44, '#D93B32', rotY);
  vox.box(x, y + 1.44, z, 0.62, 0.1, 0.5, '#B82E26', rotY);
  vox.box(x, y + 1.24, z, 0.38, 0.06, 0.46, '#1E222B', rotY);
}

/** Japanese Bicycle Parking Rack with 3 Parked Mamachari Bicycles */
export function stampBikeRack(vox: VoxelBuilder, x: number, y: number, z: number, rotY = 0): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;

  vox.box(x, y + 0.05, z, 3.2, 0.1, 1.35, '#8A919C', rotY);
  const bikeColors = ['#28C295', '#E65C50', '#4F8AD8'];
  for (let i = -1; i <= 1; i += 1) {
    const bx = i * 0.95;
    // Front & rear wheels
    vox.box(wx(bx, -0.45), y + 0.36, wz(bx, -0.45), 0.1, 0.58, 0.58, '#262A34', rotY);
    vox.box(wx(bx, 0.45), y + 0.36, wz(bx, 0.45), 0.1, 0.58, 0.58, '#262A34', rotY);
    // Frame + seat + handlebars + basket
    vox.box(wx(bx, 0), y + 0.56, wz(bx, 0), 0.1, 0.12, 0.96, bikeColors[i + 1], rotY);
    vox.box(wx(bx, -0.22), y + 0.82, wz(bx, -0.22), 0.22, 0.1, 0.26, '#4A382B', rotY);
    vox.box(wx(bx, 0.42), y + 0.92, wz(bx, 0.42), 0.46, 0.08, 0.08, '#C8D0DC', rotY);
    vox.box(wx(bx, 0.58), y + 0.78, wz(bx, 0.58), 0.32, 0.24, 0.28, '#B88A52', rotY);
  }
}

/** Traditional Wooden Park Bench + Potted Hydrangea Planter */
export function stampBenchAndPlanter(vox: VoxelBuilder, x: number, y: number, z: number, rotY = 0): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;

  // Wooden slatted bench
  vox.box(x, y + 0.44, z, 1.9, 0.1, 0.56, KYOTO.wood, rotY);
  vox.box(wx(0, -0.22), y + 0.78, wz(0, -0.22), 1.9, 0.38, 0.09, KYOTO.wood, rotY);
  vox.box(wx(-0.78, 0), y + 0.22, wz(-0.78, 0), 0.14, 0.44, 0.52, '#343A46', rotY);
  vox.box(wx(0.78, 0), y + 0.22, wz(0.78, 0), 0.14, 0.44, 0.52, '#343A46', rotY);
  // Cedar flower planter beside bench
  vox.box(wx(1.45, 0), y + 0.28, wz(1.45, 0), 0.72, 0.56, 0.62, KYOTO.woodDark, rotY);
  vox.box(wx(1.45, 0), y + 0.66, wz(1.45, 0), 0.64, 0.32, 0.54, '#3D7A4E', rotY);
  vox.box(wx(1.36, 0.08), y + 0.84, wz(1.36, 0.08), 0.24, 0.18, 0.24, '#F4A6C2', rotY);
  vox.box(wx(1.56, -0.08), y + 0.82, wz(1.56, -0.08), 0.24, 0.18, 0.24, '#7FB6E8', rotY);
}

/** Wooden Japanese Festival Yatai Stall (Takoyaki / Matcha / Taiyaki) */
export function stampYataiStall(
  vox: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  rotY: number,
  awningHex: string,
  lanternHex = '#FF7648',
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;

  // Counter body
  vox.box(x, y + 0.55, z, 3.6, 1.1, 1.85, KYOTO.wood, rotY);
  vox.box(x, y + 1.12, z, 3.8, 0.1, 2.05, '#E8D8BC', rotY);
  // 4 corner posts + slanted fabric awning
  for (const [px, pz] of [[-1.65, -0.8], [1.65, -0.8], [-1.65, 0.8], [1.65, 0.8]]) {
    vox.box(wx(px, pz), y + 1.5, wz(px, pz), 0.14, 3.0, 0.14, KYOTO.woodDark, rotY);
  }
  vox.box(x, y + 2.95, z, 4.15, 0.24, 2.45, awningHex, rotY);
  // Noren cloth curtain strip along front top
  for (let i = -2; i <= 2; i += 1) {
    vox.box(wx(i * 0.68, 0.94), y + 2.52, wz(i * 0.68, 0.94), 0.58, 0.56, 0.06, shade(awningHex, 0.84), rotY);
  }
  // Glowing red/warm hanging chochin lanterns!
  for (const lx of [-1.25, 1.25]) {
    glow.cyl(wx(lx, 1.02), y + 2.1, y + 2.62, wz(lx, 1.02), 0.22, lanternHex, 8);
  }
  // Interior warm counter light
  glow.box(wx(0, 0.2), y + 2.7, wz(0, 0.2), 2.8, 0.12, 0.24, '#FFE5A4', rotY);
}

/** Japanese Stylized Cedar / Sakura / Maple Tree */
export function stampScenicTree(
  vox: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  kind: 'sakura' | 'pine' | 'maple' | 'bamboo',
  scale = 1.0,
): void {
  if (kind === 'bamboo') {
    for (const [ox, oz, h] of [[-0.35, -0.25, 8.2], [0.28, -0.15, 9.4], [-0.08, 0.32, 7.6], [0.42, 0.26, 8.8]]) {
      vox.cyl(x + ox * scale, y, y + h * scale, z + oz * scale, 0.11 * scale, '#568D47', 6, 0.14 * scale);
      vox.box(x + ox * scale, y + h * scale * 0.86, z + oz * scale, 1.3 * scale, 0.55 * scale, 1.3 * scale, '#6AA654');
    }
    return;
  }
  if (kind === 'pine') {
    vox.cyl(x, y, y + 2.4 * scale, z, 0.22 * scale, KYOTO.woodDark, 6, 0.34 * scale);
    vox.cyl(x, y + 2.1 * scale, y + 4.8 * scale, z, 0.35 * scale, '#2E5B40', 7, 2.0 * scale);
    vox.cyl(x, y + 4.0 * scale, y + 6.5 * scale, z, 0.22 * scale, '#3B6E4C', 7, 1.45 * scale);
    vox.cyl(x, y + 5.7 * scale, y + 7.6 * scale, z, 0.08 * scale, '#4A7F56', 7, 0.9 * scale);
    return;
  }
  const crownHex = kind === 'sakura' ? '#F5A9C4' : '#D95338';
  const crownHi = kind === 'sakura' ? '#FFD2E3' : '#EB7E40';
  vox.cyl(x, y, y + 2.5 * scale, z, 0.24 * scale, '#5E4434', 6, 0.34 * scale);
  vox.box(x, y + 3.4 * scale, z, 3.2 * scale, 1.9 * scale, 3.2 * scale, crownHex);
  vox.box(x + 0.5 * scale, y + 4.35 * scale, z - 0.3 * scale, 2.2 * scale, 1.35 * scale, 2.2 * scale, crownHi);
  vox.box(x - 0.8 * scale, y + 3.1 * scale, z + 0.6 * scale, 1.8 * scale, 1.2 * scale, 1.8 * scale, crownHex);
}

/** Crisp UV-scaled rectangular horizontal slab so textures NEVER stretch on wide expansion zones */
export function addScaledUvSlab(
  group: THREE.Group,
  ownedGeos: THREE.BufferGeometry[],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  topY: number,
  mat: THREE.Material,
  thickness = 0,
  uvScale = 0.16,
): THREE.Mesh {
  const w = Math.max(0.05, maxX - minX);
  const d = Math.max(0.05, maxZ - minZ);
  let mesh: THREE.Mesh;
  if (thickness > 0) {
    const geo = new THREE.BoxGeometry(w, thickness, d);
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i += 1) {
      const ny = norm.getY(i);
      if (Math.abs(ny) > 0.5) {
        uv.setXY(i, uv.getX(i) * w * uvScale, uv.getY(i) * d * uvScale);
      } else {
        uv.setXY(i, uv.getX(i) * Math.max(w, d) * uvScale * 0.5, uv.getY(i) * thickness * uvScale);
      }
    }
    uv.needsUpdate = true;
    ownedGeos.push(geo);
    mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((minX + maxX) * 0.5, topY - thickness * 0.5, (minZ + maxZ) * 0.5);
  } else {
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * w * uvScale, uv.getY(i) * d * uvScale);
    }
    uv.needsUpdate = true;
    ownedGeos.push(geo);
    mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((minX + maxX) * 0.5, topY, (minZ + maxZ) * 0.5);
  }
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  group.add(mesh);
  return mesh;
}

/** Rooftop / Wall-Side Japanese AC Condenser Unit (室外機) with fan grille & piping */
export function stampRooftopACUnit(
  vox: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 1.0,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;
  vox.box(x, y + 0.55 * scale, z, 1.45 * scale, 1.1 * scale, 0.85 * scale, '#D8DEE6', rotY);
  vox.box(x, y + 1.14 * scale, z, 1.52 * scale, 0.08 * scale, 0.92 * scale, '#9AA4B2', rotY);
  vox.box(wx(-0.24 * scale, 0.44 * scale), y + 0.58 * scale, wz(-0.24 * scale, 0.44 * scale), 0.7 * scale, 0.7 * scale, 0.06 * scale, '#3B4352', rotY);
  vox.box(wx(0.45 * scale, 0.44 * scale), y + 0.62 * scale, wz(0.45 * scale, 0.44 * scale), 0.34 * scale, 0.48 * scale, 0.05 * scale, '#B4BEC9', rotY);
}

/** Japanese Festival / District Vertical Street Banner Pole (のぼり旗) */
export function stampStreetBannerPole(
  vox: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  bannerHex: string,
  rotY = 0,
  accentHex = '#FAF3E0',
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wx = (lx: number, lz: number) => x + lx * c + lz * s;
  const wz = (lx: number, lz: number) => z - lx * s + lz * c;

  vox.box(x, y + 0.16, z, 0.46, 0.32, 0.46, '#3D4452', rotY);
  vox.cyl(x, y + 0.3, y + 3.85, z, 0.05, '#D8DCE2', 6);
  vox.box(wx(0.44, 0), y + 3.74, wz(0.44, 0), 0.92, 0.06, 0.06, '#D8DCE2', rotY);
  vox.box(wx(0.46, 0), y + 2.52, wz(0.46, 0), 0.78, 2.32, 0.05, bannerHex, rotY);
  glow.box(wx(0.46, 0.035), y + 2.65, wz(0.46, 0.035), 0.34, 1.55, 0.02, accentHex, rotY);
  glow.box(wx(0.46, -0.035), y + 2.65, wz(0.46, -0.035), 0.34, 1.55, 0.02, accentHex, rotY);
}

/** Overhead Hanging Chochin Lantern String spanning between two world points */
export function stampLanternString(
  vox: VoxelBuilder,
  glow: VoxelBuilder,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  count = 6,
  palette: readonly string[] = ['#FF6848', '#FFE08A', '#FF8A52', '#FFF2BC'],
  sag = 0.65,
): void {
  stampOverheadWire(vox, x1, y1, z1, x2, y2, z2, sag);
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const lx = x1 + (x2 - x1) * t;
    const lz = z1 + (z2 - z1) * t;
    const ly = y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * sag;
    const col = palette[i % palette.length];
    vox.cyl(lx, ly - 0.14, ly, lz, 0.02, '#222630', 5);
    glow.cyl(lx, ly - 0.64, ly - 0.16, lz, 0.22, col, 8);
    vox.cyl(lx, ly - 0.18, ly - 0.12, lz, 0.14, '#242832', 6);
    vox.cyl(lx, ly - 0.68, ly - 0.62, lz, 0.14, '#242832', 6);
  }
}

/** Crisp White Zebra Crosswalk at exact OW_Y.ROAD_MARKING (ZERO z-fighting!) */
export function stampCrosswalk(
  vox: VoxelBuilder,
  cx: number,
  cz: number,
  roadWidth: number,
  bandLen: number,
  roadAxis: 'x' | 'z',
  y = OW_Y.ROAD_MARKING,
): void {
  const stripeW = 0.48;
  const gap = 0.96;
  const count = Math.max(3, Math.floor((roadWidth - 1.2) / gap));
  const span = (count - 1) * gap;
  for (let i = 0; i < count; i += 1) {
    const off = -span * 0.5 + i * gap;
    if (roadAxis === 'z') {
      vox.box(cx + off, y - 0.004, cz, stripeW, 0.012, bandLen, '#EAE7DF');
    } else {
      vox.box(cx, y - 0.004, cz + off, bandLen, 0.012, stripeW, '#EAE7DF');
    }
  }
}

/** Authentic Kyoto Street Lamp or Carved Stone Garden Toro Lantern */
export function stampKyotoLampPost(
  vox: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  style: 'street' | 'toro' | 'modern' = 'street',
): void {
  if (style === 'toro') {
    vox.cyl(x, y, y + 0.26, z, 0.36, KYOTO.stoneDark, 6);
    vox.cyl(x, y + 0.26, y + 1.05, z, 0.15, KYOTO.stone, 6, 0.13);
    vox.cyl(x, y + 1.05, y + 1.22, z, 0.32, KYOTO.stoneLight, 6);
    glow.box(x, y + 1.42, z, 0.26, 0.36, 0.26, '#FFE296');
    vox.cyl(x, y + 1.62, y + 1.96, z, 0.52, KYOTO.roof, 6, 0.12);
    return;
  }
  if (style === 'modern') {
    vox.cyl(x, y, y + 4.8, z, 0.09, '#3A4354', 7, 0.13);
    vox.box(x + 0.45, y + 4.78, z, 1.05, 0.12, 0.24, '#3A4354');
    glow.box(x + 0.72, y + 4.68, z, 0.56, 0.09, 0.2, '#E4F2FF');
    return;
  }
  vox.cyl(x, y, y + 0.36, z, 0.22, '#2B303C', 6);
  vox.cyl(x, y + 0.36, y + 3.85, z, 0.08, '#2C323E', 6, 0.07);
  vox.box(x, y + 4.02, z, 0.42, 0.12, 0.42, '#2B303C');
  glow.box(x, y + 4.24, z, 0.32, 0.36, 0.32, '#FFE49E');
  vox.box(x, y + 4.48, z, 0.56, 0.14, 0.56, KYOTO.roof);
}

// ============================================================================
// Animated Interactive Discovery Stamp Pedestals (Built inside each town!)
// ============================================================================
export interface AnimatedStampHandle {
  update: (t: number, lamps: number) => void;
  dispose: () => void;
}

export function mountTownDiscoveryLandmarks(
  townId: OpenWorldTownId,
  group: THREE.Group,
  mats: WorldMaterialPack,
  colliders: ColliderBox[],
): AnimatedStampHandle {
  const list = getLandmarksForTown(townId);
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedSigns: ShopSignBundle[] = [];
  const gems: Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; baseY: number; phase: number }> = [];

  const postGeo = new THREE.BoxGeometry(0.62, 1.28, 0.62);
  const capGeo = new THREE.BoxGeometry(0.84, 0.14, 0.84);
  const gemGeo = new THREE.OctahedronGeometry(0.42, 0);
  const ringGeo = new THREE.RingGeometry(1.15, 1.48, 28);
  const signGeo = new THREE.PlaneGeometry(1.75, 0.72);
  ownedGeos.push(postGeo, capGeo, gemGeo, ringGeo, signGeo);

  list.forEach((lm, idx) => {
    const [lx, ly, lz] = lm.pos;
    const post = new THREE.Mesh(postGeo, mats.yakisugiWood);
    post.position.set(lx, ly + 0.64, lz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(capGeo, mats.goldTrim);
    cap.position.set(lx, ly + 1.34, lz);
    group.add(cap);

    const gemMat = new THREE.MeshBasicMaterial({
      color: lm.accentHex,
      toneMapped: false,
    });
    ownedMats.push(gemMat);
    const gem = new THREE.Mesh(gemGeo, gemMat);
    gem.position.set(lx, ly + 2.25, lz);
    group.add(gem);

    const ringMat = new THREE.MeshBasicMaterial({
      color: lm.accentHex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    ownedMats.push(ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lx, ly + 0.045, lz);
    group.add(ring);

    const sign = createShopSignCanvas({
      titleJp: lm.nameJp,
      titleMy: lm.nameMy,
      titleEn: 'STAMP SPOT',
      accentHex: lm.accentHex,
      style: 'wood',
    });
    ownedSigns.push(sign);
    const signMesh = new THREE.Mesh(signGeo, sign.material);
    signMesh.position.set(lx, ly + 1.02, lz + 0.34);
    group.add(signMesh);
    const signBack = new THREE.Mesh(signGeo, sign.material);
    signBack.position.set(lx, ly + 1.02, lz - 0.34);
    signBack.rotation.y = Math.PI;
    group.add(signBack);

    colliders.push({ type: 'circle', x: lx, z: lz, r: 0.55, id: `col_${lm.id}` });
    gems.push({ mesh: gem, ring, baseY: ly + 2.25, phase: idx * 1.1 });
  });

  return {
    update(t: number, lamps: number) {
      for (const g of gems) {
        g.mesh.position.y = g.baseY + Math.sin(t * 2.6 + g.phase) * 0.22;
        g.mesh.rotation.y = t * 1.6 + g.phase;
        const sc = 0.94 + Math.sin(t * 3.1 + g.phase) * 0.09;
        g.ring.scale.setScalar(sc);
        (g.ring.material as THREE.MeshBasicMaterial).opacity = 0.36 + lamps * 0.35 + Math.sin(t * 2.5) * 0.08;
      }
    },
    dispose() {
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}

// ============================================================================
// Animated Living Setpieces (Moving Kei-Truck, Shinkansen Bullet Train, Ferris Wheel!)
// ============================================================================
export interface AnimatedVehicleHandle {
  update: (t: number, lamps: number) => void;
  dispose: () => void;
}

/** Builds a cute blocky Japanese White Kei-Truck or Kyoto Taxi that cruises along a straight patrol segment */
export function createCruisingKeiVehicle(
  group: THREE.Group,
  toonKit: ToonKit,
  opts: {
    axis: 'x' | 'z';
    fixedCoord: number;
    minCoord: number;
    maxCoord: number;
    y?: number;
    speed?: number;
    phase?: number;
    bodyHex?: string;
    isTaxi?: boolean;
  },
): AnimatedVehicleHandle {
  const v = new VoxelBuilder();
  const gl = new VoxelBuilder();
  const body = opts.bodyHex ?? '#F2EFEA';
  // Blocky Japanese Kei-Truck / Compact Taxi body facing +Z
  v.box(0, 0.72, 0.85, 1.55, 1.05, 1.35, body); // cab
  v.box(0, 0.96, 1.54, 1.32, 0.52, 0.08, '#3B5676'); // windshield
  if (opts.isTaxi) {
    v.box(0, 0.68, -0.55, 1.56, 0.96, 1.55, body);
    gl.box(0, 1.34, 0.25, 0.46, 0.18, 0.22, '#FFD24C'); // roof taxi lantern!
  } else {
    v.box(0, 0.56, -0.78, 1.58, 0.52, 1.95, '#E4DED4'); // flatbed sides
    v.box(0, 0.88, -0.78, 1.2, 0.52, 1.35, '#C88D4B'); // cargo boxes!
  }
  // 4 Wheels
  for (const [wx, wz] of [[-0.78, 0.92], [0.78, 0.92], [-0.78, -1.05], [0.78, -1.05]]) {
    v.box(wx, 0.28, wz, 0.24, 0.54, 0.54, '#222630');
  }
  // Headlights (+Z) & Taillights (-Z)
  gl.box(-0.54, 0.52, 1.56, 0.26, 0.18, 0.08, '#FFF5C2');
  gl.box(0.54, 0.52, 1.56, 0.26, 0.18, 0.08, '#FFF5C2');
  gl.box(-0.54, 0.52, -1.78, 0.26, 0.16, 0.08, '#FF4B42');
  gl.box(0.54, 0.52, -1.78, 0.26, 0.16, 0.08, '#FF4B42');

  const wrap = new THREE.Group();
  const bodyMesh = v.mesh(toonKit, { outline: false });
  bodyMesh.castShadow = true;
  const glowMesh = gl.mesh(toonKit, { outline: false, unlit: true });
  wrap.add(bodyMesh, glowMesh);
  group.add(wrap);

  const y = opts.y ?? OW_Y.ROAD_BED;
  const speed = opts.speed ?? 7.5;
  const span = Math.max(4, opts.maxCoord - opts.minCoord);
  const phase = opts.phase ?? 0;

  return {
    update(t: number) {
      const cycle = ((t * speed + phase) % (span * 2) + span * 2) % (span * 2);
      const forward = cycle <= span;
      const coord = forward ? opts.minCoord + cycle : opts.maxCoord - (cycle - span);
      if (opts.axis === 'z') {
        wrap.position.set(opts.fixedCoord + (forward ? -1.4 : 1.4), y, coord);
        wrap.rotation.y = forward ? 0 : Math.PI;
      } else {
        wrap.position.set(coord, y, opts.fixedCoord + (forward ? 1.4 : -1.4));
        wrap.rotation.y = forward ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
    },
    dispose() {
      bodyMesh.geometry.dispose();
      glowMesh.geometry.dispose();
    },
  };
}

/** Live Animated 5-Car Shinkansen N700S Bullet Train streaking along an elevated viaduct! */
export function createAnimatedShinkansen(
  group: THREE.Group,
  toonKit: ToonKit,
  opts: { z: number; y: number; minX: number; maxX: number },
): AnimatedVehicleHandle {
  const v = new VoxelBuilder();
  const gl = new VoxelBuilder();
  const cars = 5;
  const carLen = 14.5;
  for (let c = 0; c < cars; c += 1) {
    const cx = (c - 2) * (carLen + 0.55);
    v.box(cx, 1.85, 0, carLen, 3.1, 3.2, '#F4F7FA');
    // Signature Shinkansen cobalt-blue aerodynamic stripe
    v.box(cx, 1.32, 1.63, carLen + 0.04, 0.34, 0.06, '#1D5BB8');
    v.box(cx, 1.32, -1.63, carLen + 0.04, 0.34, 0.06, '#1D5BB8');
    // Glowing passenger windows
    for (let w = -5; w <= 5; w += 2) {
      gl.box(cx + w * 1.15, 2.08, 1.64, 1.35, 0.68, 0.06, '#D8F2FF');
      gl.box(cx + w * 1.15, 2.08, -1.64, 1.35, 0.68, 0.06, '#D8F2FF');
    }
  }
  // Aerodynamic tapered nose cones on both ends
  const endX = 2.5 * (carLen + 0.55);
  for (const dir of [-1, 1]) {
    v.box(dir * (endX + 1.8), 1.45, 0, 3.8, 2.1, 2.8, '#F4F7FA');
    v.box(dir * (endX + 4.0), 1.05, 0, 2.4, 1.25, 2.1, '#F4F7FA');
    gl.box(dir * (endX + 5.2), 1.05, 0, 0.25, 0.42, 1.2, dir > 0 ? '#FFF8D0' : '#FF4842');
  }

  const wrap = new THREE.Group();
  const mBody = v.mesh(toonKit, { outline: false });
  const mGlow = gl.mesh(toonKit, { outline: false, unlit: true });
  wrap.add(mBody, mGlow);
  group.add(wrap);

  const span = opts.maxX - opts.minX;
  const speed = 52; // Fast smooth bullet train!

  return {
    update(t: number) {
      const cyc = ((t * speed) % (span * 2) + span * 2) % (span * 2);
      const goEast = cyc <= span;
      const x = goEast ? opts.minX + cyc : opts.maxX - (cyc - span);
      wrap.position.set(x, opts.y, opts.z + (goEast ? 2.1 : -2.1));
      wrap.rotation.y = goEast ? 0 : Math.PI;
    },
    dispose() {
      mBody.geometry.dispose();
      mGlow.geometry.dispose();
    },
  };
}

/** Giant Illuminated Rotating Harbor Ferris Wheel (Visible from 1 km across Kyoto Bay!) */
export function createGiantFerrisWheel(
  group: THREE.Group,
  toonKit: ToonKit,
  x: number,
  y: number,
  z: number,
  radius = 22,
): AnimatedVehicleHandle {
  const supportVox = new VoxelBuilder();
  const hubY = y + radius + 8;
  // Sturdy A-frame twin steel legs with angled bracing + boarding terrace
  const legH = hubY - y + 1.2;
  for (const side of [-4.4, 4.4]) {
    supportVox.boxRot(x + side, y + legH * 0.5, z - 4.4, 1.25, legH + 1.8, 1.25, '#DCE4EE', 0.24, 0, 0);
    supportVox.boxRot(x + side, y + legH * 0.5, z + 4.4, 1.25, legH + 1.8, 1.25, '#DCE4EE', -0.24, 0, 0);
    supportVox.box(x + side, hubY, z, 1.8, 2.4, 4.4, '#C4CFD9');
    supportVox.box(x + side, y + legH * 0.38, z, 0.9, 0.9, 10.6, '#BCC7D4');
  }
  supportVox.box(x, y + 0.5, z, 14.5, 1.0, 21.0, '#4E5868'); // boarding deck
  supportVox.box(x, y + 1.06, z - 10.2, 14.5, 0.14, 0.35, '#F0B44C');
  supportVox.box(x, y + 1.06, z + 10.2, 14.5, 0.14, 0.35, '#F0B44C');
  const supportMesh = supportVox.mesh(toonKit, { outline: false });
  supportMesh.castShadow = true;
  supportMesh.receiveShadow = true;
  group.add(supportMesh);

  // Rotating Wheel Rim + Real Radial Spokes + 16 Colorful Glowing Gondolas
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(x, hubY, z);
  const rimGlow = new VoxelBuilder();
  const gondolaCount = 16;
  const gondolaColors = ['#FF6B78', '#F0B44C', '#4CE0C6', '#72A8FF'];
  const gondolas: THREE.Group[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const spokeGeo = new THREE.CylinderGeometry(0.16, 0.16, radius * 2, 6);
  const crossRodGeo = new THREE.CylinderGeometry(0.14, 0.14, 5.0, 6);
  const torusGeo = new THREE.TorusGeometry(radius, 0.48, 8, 32);
  const innerTorusGeo = new THREE.TorusGeometry(radius * 0.64, 0.24, 6, 24);
  ownedGeos.push(spokeGeo, crossRodGeo, torusGeo, innerTorusGeo);
  const torusMat = new THREE.MeshStandardMaterial({ color: '#F0F4FA', roughness: 0.4, metalness: 0.3 });
  ownedMats.push(torusMat);

  // 8 full-diameter radial spokes on each hoop (16 radial arms per side!)
  for (let i = 0; i < gondolaCount / 2; i += 1) {
    const a = (i / (gondolaCount / 2)) * Math.PI;
    for (const sx of [-2.4, 2.4]) {
      const sp = new THREE.Mesh(spokeGeo, torusMat);
      sp.position.x = sx;
      sp.rotation.x = a;
      wheelGroup.add(sp);
    }
  }

  for (let i = 0; i < gondolaCount; i += 1) {
    const a = (i / gondolaCount) * Math.PI * 2;
    const py = Math.sin(a) * radius;
    const pz = Math.cos(a) * radius;
    rimGlow.box(-2.4, py, pz, 0.45, 1.2, 1.2, gondolaColors[i % gondolaColors.length]);
    rimGlow.box(2.4, py, pz, 0.45, 1.2, 1.2, gondolaColors[(i + 1) % gondolaColors.length]);
    // Horizontal cross-rod holding each gondola between the two hoops
    const rod = new THREE.Mesh(crossRodGeo, torusMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, py, pz);
    wheelGroup.add(rod);
  }
  // Outer & inner wheel hoops
  for (const sx of [-2.4, 2.4]) {
    const hoop = new THREE.Mesh(torusGeo, torusMat);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.x = sx;
    wheelGroup.add(hoop);
    const innerHoop = new THREE.Mesh(innerTorusGeo, torusMat);
    innerHoop.rotation.y = Math.PI / 2;
    innerHoop.position.x = sx;
    wheelGroup.add(innerHoop);
  }
  const hubGeo = new THREE.CylinderGeometry(2.6, 2.6, 6.2, 16);
  ownedGeos.push(hubGeo);
  const hubMat = new THREE.MeshBasicMaterial({ color: '#FFD670', toneMapped: false });
  ownedMats.push(hubMat);
  const hubMesh = new THREE.Mesh(hubGeo, hubMat);
  hubMesh.rotation.z = Math.PI / 2;
  wheelGroup.add(hubMesh);

  const rimGlowMesh = rimGlow.mesh(toonKit, { outline: false, unlit: true });
  wheelGroup.add(rimGlowMesh);

  const cabGeo = new THREE.BoxGeometry(2.8, 2.8, 2.6);
  const winGeo = new THREE.BoxGeometry(2.92, 1.2, 1.9);
  ownedGeos.push(cabGeo, winGeo);
  const winMat = new THREE.MeshBasicMaterial({ color: '#FFF5CC', toneMapped: false });
  ownedMats.push(winMat);

  for (let i = 0; i < gondolaCount; i += 1) {
    const a = (i / gondolaCount) * Math.PI * 2;
    const gWrap = new THREE.Group();
    gWrap.position.set(0, Math.sin(a) * radius, Math.cos(a) * radius);
    const cMat = new THREE.MeshStandardMaterial({
      color: gondolaColors[i % gondolaColors.length],
      roughness: 0.5,
    });
    ownedMats.push(cMat);
    const cab = new THREE.Mesh(cabGeo, cMat);
    cab.position.y = -1.6;
    const win = new THREE.Mesh(winGeo, winMat);
    win.position.y = -1.45;
    gWrap.add(cab, win);
    wheelGroup.add(gWrap);
    gondolas.push(gWrap);
  }

  group.add(wheelGroup);

  return {
    update(t: number) {
      const rot = t * 0.16;
      wheelGroup.rotation.x = rot;
      // Keep every passenger gondola hanging straight upright!
      for (const g of gondolas) {
        g.rotation.x = -rot;
      }
    },
    dispose() {
      supportMesh.geometry.dispose();
      rimGlowMesh.geometry.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
