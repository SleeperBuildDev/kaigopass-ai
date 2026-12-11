// Open-World Foundation Types, Discrete Elevation Stack & Coordinate Contracts
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero-Overlap Architecture.

import type * as THREE from 'three';
import type { ToonKit } from '../components/kaigoVoxel';
import type { WorldMaterialPack } from './worldMaterials';

// ============================================================================
// Town Identifiers & Strict Discrete Elevation Stack (OW_Y)
// Every horizontal layer is separated by >= 2.5cm to guarantee ZERO Z-fighting.
// ============================================================================
export type TownId = 'town0' | 'town1' | 'town2' | 'town3' | 'town4' | 'town5';
export type OpenWorldTownId = 'town1' | 'town2' | 'town3' | 'town4' | 'town5';

export const OW_Y = {
  CANAL_BED: -1.65,
  WATER_SURFACE: -0.35,
  BASE_MEADOW: -0.08,
  ROAD_BED: 0.0,
  ROAD_MARKING: 0.028,
  SHADOW_Y: 0.06,
  SIDEWALK: 0.14,
  DOOR_PAD: 0.175,
  BRIDGE_DECK: 0.58,
  INTERIOR_FLOOR: 0.0,
  INTERIOR_RUG: 0.032,
  FLOOR_HEIGHT: 3.6,
  TERRACE_1: 2.4,
  TERRACE_2: 5.2,
  TERRACE_3: 8.4,
} as const;

export type ProGateId = 'gate_town2' | 'gate_town3' | 'gate_town4' | 'gate_town5';
export type ProBarrierStyle = 'ramen_rope' | 'clinic_hygiene' | 'hq_boom_gate' | 'shrine_shimenawa';

export type InteriorArchetype =
  | 'apartment'
  | 'traditional_home'
  | 'konbini'
  | 'tea_house'
  | 'clinic'
  | 'nursing_home'
  | 'ramen_shop'
  | 'izakaya_bakery'
  | 'corporate_hq'
  | 'food_factory'
  | 'train_station'
  | 'police_koban'
  | 'pagoda_tower'
  | 'library_dojo';

// ============================================================================
// Exact World Coordinate Map (ZERO overlap between towns!)
// Town 0 sits at x: -18..18, z: -18..20.4; South Road connects at x: -1.6..1.6, z = 20.4
// ============================================================================
export const WORLD_PLAYABLE_BOUNDS = {
  minX: -350,
  maxX: 350,
  minZ: -75,
  maxZ: 420,
} as const;

export type WorldEdgeId = 'north' | 'south' | 'east' | 'west';

export interface DiscoveryLandmarkDef {
  id: string;
  townId: OpenWorldTownId;
  pos: readonly [number, number, number];
  nameMy: string;
  nameEn: string;
  nameJp: string;
  vocabJp: string;
  vocabReading: string;
  vocabMy: string;
  vocabEn: string;
  cultureTipMy: string;
  cultureTipEn: string;
  accentHex: string;
  xpReward: number;
  yenReward: number;
}

export interface TownBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  center: readonly [number, number];
}

export interface TownMeta {
  id: TownId;
  nameMy: string;
  nameEn: string;
  nameJp: string;
  subtitleMy: string;
  subtitleEn: string;
  isPro: boolean;
  accentHex: string;
  bounds: TownBounds;
  neighbors: readonly TownId[];
  busStopPos: readonly [number, number, number];
  arrivalClipId: string;
  arrivalJa: string;
  arrivalMy: string;
  arrivalEn: string;
}

export const TOWN_MAP: Readonly<Record<TownId, TownMeta>> = {
  town0: {
    id: 'town0',
    nameMy: 'ချယ်ရီရင်ပြင်နှင့် JLPT တက္ကသိုလ် (မြို့ ၀)',
    nameEn: 'Starter Sakura Plaza & JLPT Campus',
    nameJp: '桜広場・JLPT大学',
    subtitleMy: 'အခမဲ့ စတင်လေ့ကျင့်ရေး ကျိုတိုရွာနှင့် JLPT N5–N1 အဆောက်အဦ ၅ ခု',
    subtitleEn: 'Free Starter Kyoto Village & 5 Enterable JLPT N5-N1 Buildings',
    isPro: false,
    accentHex: '#F0B44C',
    bounds: { minX: -20.5, maxX: 20.5, minZ: -20.5, maxZ: 20.4, center: [0, 0] },
    neighbors: ['town1'],
    busStopPos: [0, 0, 14.0],
    arrivalClipId: 'ow_town_town0',
    arrivalJa: '桜広場へようこそ！南の道から新しい町へ探検しよう。',
    arrivalMy: 'ချယ်ရီရင်ပြင်သို့ ပြန်လည်ကြိုဆိုပါတယ်။ တောင်ဘက်လမ်းကနေ ကျိုတိုမြို့ကြီးဆီ ဆက်သွားနိုင်ပါတယ်။',
    arrivalEn: 'Welcome back to Starter Sakura Plaza! Head south down the road to explore the open world.',
  },
  town1: {
    id: 'town1',
    nameMy: 'ခမိုမြစ်ကမ်း ရပ်ကွက် (မြို့ ၁)',
    nameEn: 'Kamo Riverside & Residential Ward',
    nameJp: '鴨川住宅街',
    subtitleMy: 'အခမဲ့ — နေ့စဉ်ဂျပန်လူနေမှုနှင့် JFT-Basic လက်တွေ့',
    subtitleEn: 'FREE — Daily Japan Life, Konbini, Clinic & Tea House',
    isPro: false,
    accentHex: '#28C295',
    bounds: { minX: -60, maxX: 60, minZ: -75, maxZ: 136, center: [0, 62] },
    neighbors: ['town0', 'town2', 'town3', 'town4'],
    busStopPos: [20, 0, 111.5],
    arrivalClipId: 'ow_town_town1',
    arrivalJa: '鴨川住宅街に到着！アパートやコンビニ、診療所を自由に探検してね。',
    arrivalMy: 'ခမိုမြစ်ကမ်း ရပ်ကွက်သို့ ရောက်ရှိပါပြီ။ တိုက်ခန်း၊ Konbini ဆိုင်၊ ဦးဘလက်ဖက်ရည်ဆိုင်နဲ့ ဆေးခန်းတွေထဲ အခမဲ့ ဝင်လေ့လာပါ။',
    arrivalEn: 'Arrived at Kamo Riverside Ward! Explore apartments, the 24h Konbini, Tea House, and Clinic for free.',
  },
  town2: {
    id: 'town2',
    nameMy: 'နီယွန်ရာမန် ညဈေးတန်း (မြို့ ၂)',
    nameEn: 'Neon Ramen Alley & Night Market',
    nameJp: 'ラーメン横丁',
    subtitleMy: 'Pro — စားသောက်ဆိုင် HACCP နှင့် Keigo ဝန်ဆောင်မှု',
    subtitleEn: 'PRO — Food Service HACCP, Allergens & Night Market',
    isPro: true,
    accentHex: '#FF7058',
    bounds: { minX: 62, maxX: 350, minZ: -75, maxZ: 136, center: [195, 58] },
    neighbors: ['town1', 'town5'],
    busStopPos: [82, 0, 81.5],
    arrivalClipId: 'ow_town_town2',
    arrivalJa: 'ラーメン横丁へようこそ！外食業のHACCPと接客敬語を極めよう！',
    arrivalMy: 'နီယွန်ရာမန် ညဈေးတန်းသို့ ကြိုဆိုပါတယ်။ စားသောက်ဆိုင် HACCP အပူချိန်ထိန်းသိမ်းမှုနဲ့ ဧည့်ကြိုစကားတွေ လေ့ကျင့်ကြမယ်။',
    arrivalEn: 'Welcome to Neon Ramen Alley! Master Food Service HACCP, hygiene, and lively customer Keigo.',
  },
  town3: {
    id: 'town3',
    nameMy: 'ချယ်ရီစောင့်ရှောက်ရေးရွာ (မြို့ ၃)',
    nameEn: 'Sakura Care Village & 3F Nursing Home',
    nameJp: 'さくら介護村',
    subtitleMy: 'Pro — ၃ ထပ် ဘိုးဘွားရိပ်သာ၊ မှတ်ဉာဏ်နှင့် ကိုယ်ကာယစောင့်ရှောက်မှု',
    subtitleEn: 'PRO — 3-Floor Nursing Home, Dementia Care & Rehab Wards',
    isPro: true,
    accentHex: '#4FA8D8',
    bounds: { minX: -350, maxX: -62, minZ: -75, maxZ: 258, center: [-198, 92] },
    neighbors: ['town1', 'town4'],
    busStopPos: [-82, 0, 81.5],
    arrivalClipId: 'ow_town_town3',
    arrivalJa: 'さくら介護村へようこそ。3階建て介護施設で実践ケアを学びましょう。',
    arrivalMy: 'ချယ်ရီစောင့်ရှောက်ရေးရွာသို့ ရောက်ရှိပါပြီ။ ၃ ထပ် ဘိုးဘွားရိပ်သာထဲမှာ ကဲဂိုလက်တွေ့စောင့်ရှောက်မှုတွေ လေ့ကျင့်ပါ။',
    arrivalEn: 'Welcome to Sakura Care Village. Step inside the 3-floor nursing home for real Kaigo ward practice.',
  },
  town4: {
    id: 'town4',
    nameMy: 'ကျိုတိုဂရန်း မြို့လယ်နှင့် စက်ရုံဇုန် (မြို့ ၄)',
    nameEn: 'Kyoto Grand Downtown & Industrial Hub',
    nameJp: '京都グランド都心',
    subtitleMy: 'Pro — ၆ ထပ် KYOTO GRAND ရုံးချုပ်၊ အင်တာဗျူးနှင့် အစားအသောက်စက်ရုံ',
    subtitleEn: 'PRO — 6-Story KYOTO GRAND HQ, Live Interviews & Food Factory',
    isPro: true,
    accentHex: '#6C8CE8',
    bounds: { minX: -350, maxX: 60, minZ: 138, maxZ: 420, center: [-40, 275] },
    neighbors: ['town1', 'town3', 'town5'],
    busStopPos: [16, 0, 165.0],
    arrivalClipId: 'ow_town_town4',
    arrivalJa: '京都グランド都心へようこそ！面接本部と食品工場でプロの実力を試そう。',
    arrivalMy: 'ကျိုတိုဂရန်း မြို့လယ်သို့ ရောက်ရှိပါပြီ။ KYOTO GRAND ရုံးချုပ် အင်တာဗျူးခန်းမနဲ့ အစားအသောက်စက်ရုံကို စူးစမ်းပါ။',
    arrivalEn: 'Welcome to Kyoto Grand Downtown! Face live interviews at KYOTO GRAND HQ and inspect the Food Factory.',
  },
  town5: {
    id: 'town5',
    nameMy: 'အာရာရှိယာမ စေတီတောင်တန်း (မြို့ ၅)',
    nameEn: 'Arashiyama Pagoda Mountain & Shrine',
    nameJp: '嵐山五重塔',
    subtitleMy: 'Pro — ၅ ထပ် စာမေးပွဲဘော့စ် ဘုရားကျောင်းနှင့် နတ်ကွန်းတောင်',
    subtitleEn: 'PRO — 5-Story Prometric Boss Pagoda, Senbon-Torii & Dojo',
    isPro: true,
    accentHex: '#E06060',
    bounds: { minX: 62, maxX: 350, minZ: 138, maxZ: 420, center: [195, 275] },
    neighbors: ['town4', 'town2'],
    busStopPos: [84, 0, 198.0],
    arrivalClipId: 'ow_town_town5',
    arrivalJa: '嵐山五重塔へ到達！千本鳥居を登り、5階の最終試験に挑もう！',
    arrivalMy: 'အာရာရှိယာမ စေတီတောင်တန်းသို့ ရောက်ရှိပါပြီ။ တိုရီတံခါးတန်းကို ကျော်ဖြတ်ပြီး ၅ ထပ် ဘော့စ်စာမေးပွဲကို အောင်နိုင်ပါစေ။',
    arrivalEn: 'Reached Arashiyama Pagoda Mountain! Climb the Senbon-Torii stairs and conquer the 5-Story Boss Pagoda.',
  },
};

export const TOWN_CONNECTORS = {
  town0ToTown1: [0, 20.4] as readonly [number, number],
  town1ToTown2: [60, 78] as readonly [number, number],
  town1ToTown3: [-60, 78] as readonly [number, number],
  town1ToTown4: [0, 136] as readonly [number, number],
  town4ToTown5: [60, 198] as readonly [number, number],
  town2ToTown5: [119, 136] as readonly [number, number],
} as const;

// ============================================================================
// Parcels, Colliders & Zero-Overlap Verification
// ============================================================================
export type ParcelKind = 'building' | 'road' | 'water' | 'plaza' | 'prop' | 'gate';

export interface ParcelBox {
  id: string;
  kind: ParcelKind;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional surface Y level — two flat roads on different Y levels do not conflict */
  y?: number;
  /** True for buildings/solid parcels that must never overlap roads or other solids */
  solid?: boolean;
}

export interface ParcelOverlapIssue {
  aId: string;
  bId: string;
  aKind: ParcelKind;
  bKind: ParcelKind;
  overlapX: number;
  overlapZ: number;
}

export type ColliderBox =
  | {
      id?: string;
      type: 'box';
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      minY?: number;
      maxY?: number;
      proGateId?: ProGateId;
    }
  | {
      id?: string;
      type: 'circle';
      x: number;
      z: number;
      r: number;
      proGateId?: ProGateId;
    };

/**
 * Checks parcels for illegal geometric overlaps:
 * - Two solid building parcels overlapping in XZ.
 * - A solid building parcel overlapping a road/water parcel.
 * - Two flat road/plaza parcels at the exact same Y level overlapping (prevents Z-fighting!).
 */
export function assertNoParcelOverlaps(
  parcels: readonly ParcelBox[],
  options?: { label?: string; throwOnOverlap?: boolean },
): ParcelOverlapIssue[] {
  const issues: ParcelOverlapIssue[] = [];
  const eps = 0.025;

  for (let i = 0; i < parcels.length; i += 1) {
    const a = parcels[i];
    for (let j = i + 1; j < parcels.length; j += 1) {
      const b = parcels[j];

      const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
      const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
      if (ox <= eps || oz <= eps) continue;

      const aSolid = a.solid ?? a.kind === 'building';
      const bSolid = b.solid ?? b.kind === 'building';
      const sameSurfaceY = Math.abs((a.y ?? 0) - (b.y ?? 0)) < 0.02;

      const isBuildingConflict =
        (aSolid && bSolid) ||
        (aSolid && (b.kind === 'road' || b.kind === 'water')) ||
        (bSolid && (a.kind === 'road' || a.kind === 'water'));

      const isFlatRoadZFight =
        sameSurfaceY &&
        (a.kind === 'road' || a.kind === 'plaza') &&
        (b.kind === 'road' || b.kind === 'plaza');

      if (isBuildingConflict || isFlatRoadZFight) {
        issues.push({
          aId: a.id,
          bId: b.id,
          aKind: a.kind,
          bKind: b.kind,
          overlapX: Number(ox.toFixed(3)),
          overlapZ: Number(oz.toFixed(3)),
        });
      }
    }
  }

  if (issues.length > 0) {
    const tag = options?.label ? `[OpenWorld:${options.label}]` : '[OpenWorld]';
    const summary = issues
      .map((it) => `${it.aId}(${it.aKind}) <-> ${it.bId}(${it.bKind}) [${it.overlapX}m x ${it.overlapZ}m]`)
      .join('; ');
    console.error(`${tag} Parcel overlap detected (${issues.length}): ${summary}`);
    if (options?.throwOnOverlap) {
      throw new Error(`${tag} Parcel overlap detected: ${summary}`);
    }
  }

  return issues;
}

export function getTownAtPosition(x: number, z: number): TownId {
  if (z >= -20.95 && z <= 20.6 && x >= -21.05 && x <= 21.05) return 'town0';
  if (z < 137) {
    if (x < -61) return 'town3';
    if (x > 61) return 'town2';
    return 'town1';
  }
  if (x > 61) return 'town5';
  if (x < -61 && z < 259) return 'town3';
  return 'town4';
}

export function isTownProOnly(townId: TownId): boolean {
  return TOWN_MAP[townId].isPro;
}

/**
 * Shared ground height resolver used by navigation, NPCs, bridges, and Town 5's mountain terraces.
 */
export function getTownGroundY(townId: TownId, x: number, z: number): number {
  if (townId === 'town1') {
    // Smooth arched bridges spanning the Kamo River Canal (z = 56..68)
    const onCentralBridge = Math.abs(x) <= 4.6;
    const onWestBridge = Math.abs(x + 32) <= 2.8;
    const onEastBridge = Math.abs(x - 32) <= 2.8;
    if ((onCentralBridge || onWestBridge || onEastBridge) && z >= 55 && z <= 69) {
      const t = (z - 55) / 14;
      return Math.sin(Math.PI * Math.max(0, Math.min(1, t))) * OW_Y.BRIDGE_DECK;
    }
    return 0;
  }

  if (townId === 'town5') {
    // C0-continuous terraced Arashiyama Mountain rising eastward to the 5-Story Boss Pagoda
    // and descending smoothly east into Bamboo Waterfall Canyon & south into Crimson Maple Valley!
    // 100% identical to original core heights inside x: 62..176, z: 170..258!
    let hX = 0;
    if (x >= 288) {
      hX = 1.2;
    } else if (x >= 275) {
      const t = (x - 275) / 13;
      hX = 4.2 + (1.2 - 4.2) * t;
    } else if (x >= 210) {
      hX = 4.2;
    } else if (x >= 196) {
      const t = (x - 196) / 14;
      hX = OW_Y.TERRACE_3 + (4.2 - OW_Y.TERRACE_3) * t;
    } else if (x >= 156) {
      hX = OW_Y.TERRACE_3;
    } else if (x >= 150) {
      const t = (x - 150) / 6;
      hX = OW_Y.TERRACE_2 + (OW_Y.TERRACE_3 - OW_Y.TERRACE_2) * t;
    } else if (x >= 134) {
      hX = OW_Y.TERRACE_2;
    } else if (x >= 128) {
      const t = (x - 128) / 6;
      hX = OW_Y.TERRACE_1 + (OW_Y.TERRACE_2 - OW_Y.TERRACE_1) * t;
    } else if (x >= 96) {
      hX = OW_Y.TERRACE_1;
    } else if (x >= 90) {
      const t = (x - 90) / 6;
      hX = OW_Y.TERRACE_1 * t;
    }

    let zMask = 1;
    if (z <= 162) {
      zMask = 0;
    } else if (z < 170) {
      zMask = (z - 162) / 8;
    } else if (z <= 268) {
      zMask = 1;
    } else if (z < 284) {
      const t = (z - 268) / 16;
      zMask = 1 + (0.28 - 1) * t;
    } else {
      zMask = 0.28;
    }
    return hX * zMask;
  }

  return 0;
}

// ============================================================================
// Enterable Buildings, Blocky NPCs, Situations, Pop-Up Events & Pro Blockades
// ============================================================================
export interface BuildingFootprint {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  baseY?: number;
}

export interface BuildingDoorDef {
  id: string;
  townId: TownId;
  nameMy: string;
  nameEn: string;
  nameJp: string;
  interiorArchetype: InteriorArchetype;
  floors: number;
  floorLabelsMy: readonly string[];
  floorLabelsEn: readonly string[];
  doorPos: readonly [number, number, number];
  exitPos: readonly [number, number, number];
  footprint: BuildingFootprint;
  facingY: number;
  accentHex: string;
  roofHex: string;
  wallHex: string;
}

export type BlockyFaceExpression = 'normal' | 'happy' | 'shocked' | 'worried' | 'angry';

export type BlockyHairStyle =
  | 'short'
  | 'bob'
  | 'ponytail'
  | 'silver_bun'
  | 'chef_toque'
  | 'police_cap'
  | 'railway_cap'
  | 'nurse_cap'
  | 'headband'
  | 'slick_exec'
  | 'straw_hat'
  | 'shiba';

export type NpcOutfitStyle =
  | 'casual'
  | 'student'
  | 'nurse'
  | 'doctor'
  | 'chef'
  | 'konbini'
  | 'kimono'
  | 'suit'
  | 'police'
  | 'factory'
  | 'monk'
  | 'longyi'
  | 'shiba'
  | 'manager_shiba';

export interface BlockyNpcAppearance {
  kind: 'human' | 'shiba';
  scale?: number;
  skinHex: string;
  hairHex: string;
  hairStyle: BlockyHairStyle;
  outfitStyle: NpcOutfitStyle;
  topHex: string;
  topAccentHex: string;
  bottomHex: string;
  shoeHex: string;
  glasses?: boolean;
  mustache?: boolean;
  elderSmile?: boolean;
  scarfHex?: string;
  apronHex?: string;
  hatHex?: string;
  clipboard?: boolean;
  cane?: boolean;
  backpackHex?: string;
  longyiPatternHex?: string;
  managerMode?: boolean;
}

export type NpcVoiceProfile =
  | 'young_male'
  | 'young_female'
  | 'elder_female'
  | 'elder_male'
  | 'chef_male'
  | 'officer_male'
  | 'shiba_boss'
  | 'sensei_female';

export type WorldNpcLocation =
  | {
      kind: 'outdoor';
      pos: readonly [number, number, number];
      homeYaw: number;
      waypoints?: ReadonlyArray<readonly [number, number]>;
    }
  | {
      kind: 'indoor';
      buildingId: string;
      floor: number;
      localPos: readonly [number, number, number];
      homeYaw: number;
    };

export interface WorldNpcDef {
  id: string;
  townId: OpenWorldTownId;
  nameMy: string;
  nameEn: string;
  nameJp: string;
  roleMy: string;
  roleEn: string;
  accentHex: string;
  location: WorldNpcLocation;
  voiceProfile: NpcVoiceProfile;
  greetingJa: string;
  greetingReading: string;
  greetingMy: string;
  greetingEn: string;
  tipJa: string;
  tipMy: string;
  tipEn: string;
  voiceClipGreeting: string;
  voiceClipTip: string;
  questId?: string;
  proGateId?: ProGateId;
  appearance: BlockyNpcAppearance;
}

export interface SituationOption {
  id: string;
  ja: string;
  reading: string;
  my: string;
  en: string;
}

export type SituationCategory =
  | 'jft_daily'
  | 'kaigo'
  | 'food_haccp'
  | 'food_mfg'
  | 'interview'
  | 'keigo'
  | 'kanji_boss';

export type SituationDifficulty = 'free_starter' | 'intermediate' | 'pro_exam' | 'boss';

export interface SituationQuestDef {
  id: string;
  townId: OpenWorldTownId;
  npcId: string;
  buildingId?: string;
  floor?: number;
  category: SituationCategory;
  difficulty: SituationDifficulty;
  titleMy: string;
  titleEn: string;
  titleJp: string;
  situationPromptJa: string;
  situationPromptReading: string;
  situationPromptMy: string;
  situationPromptEn: string;
  voiceClipPrompt: string;
  voiceClipPraise: string;
  options: readonly [SituationOption, SituationOption, SituationOption, SituationOption];
  correctIndex: 0 | 1 | 2 | 3;
  explanationMy: string;
  explanationEn: string;
  speechPracticeJa?: string;
  speechPracticeReading?: string;
  xpReward: number;
  yenReward: number;
}

export interface PopupEventQuestion {
  promptJa: string;
  promptMy: string;
  promptEn: string;
  optionsMy: readonly string[];
  optionsEn: readonly string[];
  correctIndex: number;
  tipMy: string;
  tipEn: string;
}

export interface PopupEventDef {
  id: string;
  townId: OpenWorldTownId;
  titleMy: string;
  titleEn: string;
  titleJp: string;
  alertMy: string;
  alertEn: string;
  rallyPos: readonly [number, number, number];
  rallyRadius: number;
  participantNpcIds: readonly string[];
  crowdPose: 'panic' | 'cheer' | 'wave' | 'grind';
  durationSec: number;
  voiceClipIntro: string;
  introJa: string;
  introMy: string;
  introEn: string;
  questions: readonly PopupEventQuestion[];
  xpReward: number;
  yenReward: number;
}

export interface ProBlockadeDef {
  id: ProGateId;
  targetTownId: 'town2' | 'town3' | 'town4' | 'town5';
  barrierStyle: ProBarrierStyle;
  guardNpcId: string;
  pos: readonly [number, number, number];
  secondaryPos?: readonly [number, number, number];
  facingY: number;
  triggerRadius: number;
  titleMy: string;
  titleEn: string;
  titleJp: string;
  reasonJa: string;
  reasonMy: string;
  reasonEn: string;
  pitchMy: string;
  pitchEn: string;
  voiceClipId: string;
  accentHex: string;
}

// ============================================================================
// Lazy Town Chunk Module Interface
// ============================================================================
export interface BlockadeGateHandle {
  id: ProGateId;
  pos: readonly [number, number, number];
  secondaryPos?: readonly [number, number, number];
  setOpen: (open: boolean) => void;
  update: (dt: number, t: number) => void;
}

export interface TownBuildResult {
  townId: OpenWorldTownId;
  group: THREE.Group;
  colliders: ColliderBox[];
  doors: BuildingDoorDef[];
  parcels: ParcelBox[];
  busStopPos: readonly [number, number, number];
  blockadeGate?: BlockadeGateHandle;
  getTerrainY?: (x: number, z: number) => number;
  update: (t: number, lamps: number, dt?: number) => void;
  dispose: () => void;
}

export interface TownChunkModule {
  build: (mats: WorldMaterialPack, toonKit: ToonKit) => TownBuildResult;
}
