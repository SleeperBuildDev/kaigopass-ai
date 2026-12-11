// Multi-Floor 3D Building Interior Engine for KaigoPass AI Open World
// - 14 Distinct Rich Interior Archetypes covering ALL 36+ buildings across Towns 1-5
// - Walkable 3D Staircases (1F -> 2F -> 3F -> 4F -> 5F) + Up/Down glowing trigger landings
// - Hidden Glowing Golden Kanji Scroll (+25 XP) on every floor
// - Indoor Blocky NPCs + SSW Situation Quest hooks + Live Time-of-Day Glowing Windows
// - Strict Zero Z-Fighting (OW_Y.INTERIOR_FLOOR = 0.00, OW_Y.INTERIOR_RUG = 0.032)
// - Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, shade, type ToonKit } from '../components/kaigoVoxel';
import {
  OW_Y,
  type BuildingDoorDef,
  type ColliderBox,
  type InteriorArchetype,
  type SituationQuestDef,
  type WorldNpcDef,
} from './worldTypes';
import {
  createBlockyWorldNpc,
  type BlockyNpcRig,
  type WorldMaterialPack,
} from './worldMaterials';
import {
  getNpcsForBuildingFloor,
  getQuestById,
  getQuestsForBuildingFloor,
} from './worldContent';
import {
  playOwCoinReward,
  playOwDoorEnter,
  playOwDoorExit,
  playOwStairClimb,
} from './openWorldAudio';
import {
  buildTown0JlptInterior,
  type Town0JlptInteriorResult,
  type Town0JlptInteriorStation,
  type Town0JlptStationSkill,
} from './town0JlptInteriors';
import type {
  Town0JlptBuildingMeta,
  Town0JlptLevel,
} from './towns/town0JlptCampus';

export type { Town0JlptInteriorStation, Town0JlptStationSkill };

// ============================================================================
// Public Types & Snapshots
// ============================================================================
export interface InteriorScrollDef {
  id: string;
  buildingId: string;
  floor: number;
  kanji: string;
  reading: string;
  meaningMy: string;
  meaningEn: string;
  xpReward: number;
  pos: readonly [number, number, number];
}

export type InteriorProximityAction =
  | { kind: 'exit'; labelMy: string; labelEn: string }
  | { kind: 'stair_up'; targetFloor: number; labelMy: string; labelEn: string }
  | { kind: 'stair_down'; targetFloor: number; labelMy: string; labelEn: string }
  | { kind: 'npc'; npc: WorldNpcDef; quest?: SituationQuestDef }
  | { kind: 'jlpt_station'; level: Town0JlptLevel; station: Town0JlptInteriorStation };

export interface InteriorStateSnapshot {
  active: boolean;
  building: BuildingDoorDef | null;
  floor: number;
  totalFloors: number;
  floorLabelMy: string;
  floorLabelEn: string;
  npcsOnFloor: WorldNpcDef[];
  questsOnFloor: SituationQuestDef[];
  hasScrollRemaining: boolean;
  nearbyNpc: WorldNpcDef | null;
  nearbyAction: InteriorProximityAction | null;
  jlptLevel?: Town0JlptLevel | null;
  jlptBuilding?: Town0JlptBuildingMeta | null;
  nearbyJlptStation?: Town0JlptInteriorStation | null;
}

export interface InteriorDaylight {
  skyHorizon: string;
  skyMid: string;
  lamps: number;
}

export interface InteriorUpdateResult {
  autoTransition?: {
    kind: 'stair_up' | 'stair_down' | 'exit';
    targetFloor?: number;
    spawnPos?: [number, number, number];
    spawnYaw?: number;
  };
  collectedScroll?: InteriorScrollDef;
  nearbyAction: InteriorProximityAction | null;
  nearbyNpc: WorldNpcDef | null;
  nearbyJlptStation?: Town0JlptInteriorStation | null;
}

export interface InteriorEngineCallbacks {
  onFloorChange?: (snapshot: InteriorStateSnapshot) => void;
  onCollectScroll?: (scroll: InteriorScrollDef) => void;
  onNearbyActionChange?: (action: InteriorProximityAction | null) => void;
  onNearbyNpcChange?: (npc: WorldNpcDef | null) => void;
  onNearbyJlptStationChange?: (
    station: Town0JlptInteriorStation | null,
    level: Town0JlptLevel | null,
  ) => void;
}

// ============================================================================
// Room Geometry Constants & Curated Kanji Scrolls (ZERO Emojis)
// ============================================================================
const ROOM_HALF_W = 5.75; // 11.5m inner width (12m outer)
const ROOM_HALF_D = 4.75; // 9.5m inner depth (10m outer)
const WALL_H = OW_Y.FLOOR_HEIGHT; // 3.6m
const PLAYER_INNER_MARGIN = 0.42;

interface KanjiScrollEntry {
  kanji: string;
  reading: string;
  meaningMy: string;
  meaningEn: string;
}

const KANJI_SCROLL_POOL: readonly KanjiScrollEntry[] = [
  { kanji: '介護', reading: 'Kaigo', meaningMy: 'သက်ကြီးရွယ်အို စောင့်ရှောက်ရေး', meaningEn: 'Nursing & Elderly Care' },
  { kanji: '移乗', reading: 'Ijou', meaningMy: 'ကုတင်နှင့် ဘီးတပ်ကုလားထိုင် ရွှေ့ပြောင်းခြင်း', meaningEn: 'Mobility Transfer' },
  { kanji: '衛生', reading: 'Eisei', meaningMy: 'တစ်ကိုယ်ရေနှင့် အစားအသောက် သန့်ရှင်းရေး', meaningEn: 'Hygiene & Sanitation' },
  { kanji: '敬語', reading: 'Keigo', meaningMy: 'ဂျပန်ယဉ်ကျေးသော ဂါရဝစကား', meaningEn: 'Polite Honorific Japanese' },
  { kanji: '記録', reading: 'Kiroku', meaningMy: 'တိကျသော လုပ်ငန်းမှတ်တမ်း', meaningEn: 'Care & Shift Records' },
  { kanji: '体温', reading: 'Taion', meaningMy: 'ခန္ဓာကိုယ် အပူချိန်', meaningEn: 'Body Temperature' },
  { kanji: '血圧', reading: 'Ketsuatsu', meaningMy: 'သွေးပေါင်ချိန်', meaningEn: 'Blood Pressure' },
  { kanji: '清潔', reading: 'Seiketsu', meaningMy: 'သန့်ရှင်းစင်ကြယ်မှု (5S)', meaningEn: 'Cleanliness (5S)' },
  { kanji: '確認', reading: 'Kakunin', meaningMy: 'သေချာစွာ စစ်ဆေးအတည်ပြုခြင်း', meaningEn: 'Verification & Safety Check' },
  { kanji: '安全', reading: 'Anzen', meaningMy: 'လုပ်ငန်းခွင် ဘေးအန္တရာယ်ကင်းရှင်းရေး', meaningEn: 'Workplace Safety' },
  { kanji: '食事', reading: 'Shokuji', meaningMy: 'အစားအသောက် ကျွေးမွေးစောင့်ရှောက်မှု', meaningEn: 'Meal Assistance' },
  { kanji: '入浴', reading: 'Nyuuyoku', meaningMy: 'ရေချိုးပေးခြင်း စောင့်ရှောက်မှု', meaningEn: 'Bathing Assistance' },
  { kanji: '排泄', reading: 'Haisetsu', meaningMy: 'အိမ်သာနှင့် သန့်စင်မှုကူညီခြင်း', meaningEn: 'Toileting Care' },
  { kanji: '服薬', reading: 'Fukuyaku', meaningMy: 'ဆေးသောက်ရန် 5R စစ်ဆေးကူညီမှု', meaningEn: 'Medication Assistance' },
  { kanji: '認知', reading: 'Ninchi', meaningMy: 'မှတ်ဉာဏ်စောင့်ရှောက်မှု (Dementia)', meaningEn: 'Cognition & Dementia Care' },
  { kanji: '消毒', reading: 'Shoudoku', meaningMy: 'ပိုးသတ်သန့်စင်ခြင်း', meaningEn: 'Disinfection' },
  { kanji: '温度', reading: 'Ondo', meaningMy: 'HACCP အပူချိန်ထိန်းသိမ်းမှု', meaningEn: 'HACCP Temperature Control' },
  { kanji: '冷蔵', reading: 'Reizou', meaningMy: '၁၀ ဒီဂရီအောက် အအေးခန်းသိမ်းဆည်းမှု', meaningEn: 'Chilled Storage (<=10C)' },
  { kanji: '加熱', reading: 'Kanetsu', meaningMy: 'အတွင်းပိုင်းကျက်အောင် အပူပေးချက်ပြုတ်မှု', meaningEn: 'Core Heat Cooking' },
  { kanji: '履歴', reading: 'Rireki', meaningMy: 'JIS ကိုယ်ရေးရာဇဝင်', meaningEn: 'Resume / History' },
  { kanji: '面接', reading: 'Mensetsu', meaningMy: 'SSW အလုပ်အင်တာဗျူး', meaningEn: 'Job Interview' },
  { kanji: '尊厳', reading: 'Songen', meaningMy: 'လူ့ဂုဏ်သိက္ခာ လေးစားထိန်းသိမ်းခြင်း', meaningEn: 'Preserving Human Dignity' },
  { kanji: '感謝', reading: 'Kansha', meaningMy: 'ကျေးဇူးတင် ဝမ်းမြောက်ခြင်း', meaningEn: 'Gratitude' },
  { kanji: '合格', reading: 'Goukaku', meaningMy: 'Prometric စာမေးပွဲ အောင်မြင်ခြင်း', meaningEn: 'Exam Pass Victory' },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ============================================================================
// Crisp Interior Signage Canvas Helper (NFC Burmese + English + JP, 0 Emojis)
// ============================================================================
function createInteriorLabelMaterial(
  mainText: string,
  subText: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
  width = 384,
  height = 128,
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(4, 4, width - 8, height - 8, 16);
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textHex;
    ctx.font = '700 32px "MM Khyay", "MM Sanpya", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(mainText, width * 0.5, subText ? height * 0.38 : height * 0.5, width - 34);

    if (subText) {
      ctx.fillStyle = borderHex;
      ctx.font = '700 22px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(subText, width * 0.5, height * 0.74, width - 34);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  ownedTex.push(tex);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: tex,
    emissiveIntensity: 0.34,
    roughness: 0.6,
    metalness: 0.05,
  });
  ownedMats.push(mat);
  return mat;
}

// ============================================================================
// Internal Floor Build Context
// ============================================================================
interface StairTriggerZone {
  kind: 'up' | 'down';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  targetFloor: number;
  padMat: THREE.MeshStandardMaterial;
}

interface StairRampBounds {
  minX: number;
  maxX: number;
  startZ: number; // ground entry (+Z)
  endZ: number; // top landing (-Z)
  topY: number;
}

interface BuiltInteriorFloor {
  group: THREE.Group;
  colliders: ColliderBox[];
  npcs: Array<{ def: WorldNpcDef; rig: BlockyNpcRig; homePos: THREE.Vector3; homeYaw: number }>;
  hitMeshes: THREE.Object3D[];
  windowMaterials: THREE.MeshStandardMaterial[];
  lampMaterials: THREE.MeshStandardMaterial[];
  steamRings: THREE.Mesh[];
  stairTriggers: StairTriggerZone[];
  stairRamp: StairRampBounds | null;
  exitPadMat: THREE.MeshStandardMaterial;
  scroll: InteriorScrollDef | null;
  scrollGroup: THREE.Group | null;
  scrollCollected: boolean;
  ceilingLight: THREE.PointLight;
  sparkleParticles: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
  }>;
  dispose: () => void;
}

// ============================================================================
// InteriorEngine Class
// ============================================================================
export class InteriorEngine {
  public readonly group: THREE.Group;

  private readonly mats: WorldMaterialPack;
  private readonly toonKit: ToonKit;
  private readonly callbacks: InteriorEngineCallbacks;

  private currentBuilding: BuildingDoorDef | null = null;
  private currentFloor = 1;
  private builtFloor: BuiltInteriorFloor | null = null;
  private jlptInterior: Town0JlptInteriorResult | null = null;
  private jlptBuildingMeta: Town0JlptBuildingMeta | null = null;
  private lastJlptStationId: string | null = null;
  private collectedScrollIds = new Set<string>();
  private talkingNpcId: string | null = null;
  private stairCooldown = 0;
  private entryExitCooldown = 0;
  private lastActionKey = '';
  private lastNearbyNpcId: string | null = null;

  constructor(
    mats: WorldMaterialPack,
    toonKit: ToonKit,
    callbacks: InteriorEngineCallbacks = {},
  ) {
    this.mats = mats;
    this.toonKit = toonKit;
    this.callbacks = callbacks;

    this.group = new THREE.Group();
    this.group.name = 'OpenWorldInteriorRoot';
    this.group.visible = false;
  }

  public isActive(): boolean {
    return (this.currentBuilding !== null && this.builtFloor !== null) || this.jlptInterior !== null;
  }

  public isJlptInterior(): boolean {
    return this.jlptInterior !== null;
  }

  public getJlptBuildingMeta(): Town0JlptBuildingMeta | null {
    return this.jlptBuildingMeta;
  }

  public getJlptStations(): readonly Town0JlptInteriorStation[] {
    return this.jlptInterior?.stations ?? [];
  }

  public getCurrentBuilding(): BuildingDoorDef | null {
    return this.currentBuilding;
  }

  public getCurrentFloor(): number {
    return this.currentFloor;
  }

  public getRoomBounds(): { minX: number; maxX: number; minZ: number; maxZ: number; ceilingY: number } {
    if (this.jlptInterior) {
      const b = this.jlptInterior.bounds;
      return {
        minX: b.minX,
        maxX: b.maxX,
        minZ: b.minZ,
        maxZ: b.maxZ,
        ceilingY: 3.78,
      };
    }
    return {
      minX: -ROOM_HALF_W + 0.35,
      maxX: ROOM_HALF_W - 0.35,
      minZ: -ROOM_HALF_D + 0.35,
      maxZ: ROOM_HALF_D - 0.35,
      ceilingY: WALL_H - 0.25,
    };
  }

  public getSnapshot(playerX = 0, playerZ = 3.15): InteriorStateSnapshot {
    if (this.jlptInterior && this.jlptBuildingMeta) {
      const meta = this.jlptBuildingMeta;
      const syntheticBuilding: BuildingDoorDef = {
        id: meta.id,
        townId: 'town0',
        nameMy: meta.nameMy,
        nameEn: `${meta.level} ${meta.nameJa}`,
        nameJp: meta.nameJa,
        interiorArchetype: 'library_dojo',
        floors: 1,
        floorLabelsMy: [meta.subtitleMy],
        floorLabelsEn: [meta.nameJa],
        doorPos: [meta.doorX, 0, meta.doorZ],
        exitPos: [meta.returnX, 0, meta.returnZ],
        footprint: {
          cx: meta.x,
          cz: meta.z,
          halfW: (meta.bounds.maxX - meta.bounds.minX) * 0.5,
          halfD: (meta.bounds.maxZ - meta.bounds.minZ) * 0.5,
        },
        facingY: meta.returnYaw,
        accentHex: meta.accentHex,
        roofHex: meta.accentHex,
        wallHex: '#1B1E27',
      };
      const nearbyJlptStation = this.findNearbyJlptStation(playerX, playerZ);
      const nearbyAction = this.getNearbyAction(playerX, playerZ);
      return {
        active: true,
        building: syntheticBuilding,
        floor: 1,
        totalFloors: 1,
        floorLabelMy: meta.subtitleMy,
        floorLabelEn: meta.nameJa,
        npcsOnFloor: [],
        questsOnFloor: [],
        hasScrollRemaining: false,
        nearbyNpc: null,
        nearbyAction,
        jlptLevel: meta.level,
        jlptBuilding: meta,
        nearbyJlptStation,
      };
    }

    const b = this.currentBuilding;
    if (!b || !this.builtFloor) {
      return {
        active: false,
        building: null,
        floor: 1,
        totalFloors: 1,
        floorLabelMy: '',
        floorLabelEn: '',
        npcsOnFloor: [],
        questsOnFloor: [],
        hasScrollRemaining: false,
        nearbyNpc: null,
        nearbyAction: null,
        jlptLevel: null,
        jlptBuilding: null,
        nearbyJlptStation: null,
      };
    }

    const idx = Math.max(0, Math.min(b.floors - 1, this.currentFloor - 1));
    const nearbyNpc = this.findNearbyNpc(playerX, playerZ);
    const nearbyAction = this.getNearbyAction(playerX, playerZ);

    return {
      active: true,
      building: b,
      floor: this.currentFloor,
      totalFloors: b.floors,
      floorLabelMy: b.floorLabelsMy[idx] ?? `${this.currentFloor} ထပ်`,
      floorLabelEn: b.floorLabelsEn[idx] ?? `${this.currentFloor}F`,
      npcsOnFloor: this.builtFloor.npcs.map((n) => n.def),
      questsOnFloor: getQuestsForBuildingFloor(b.id, this.currentFloor),
      hasScrollRemaining: Boolean(this.builtFloor.scroll && !this.builtFloor.scrollCollected),
      nearbyNpc,
      nearbyAction,
      jlptLevel: null,
      jlptBuilding: null,
      nearbyJlptStation: null,
    };
  }

  public enterJlptBuilding(
    meta: Town0JlptBuildingMeta,
  ): { spawnPos: [number, number, number]; spawnYaw: number } {
    this.unmountCurrentFloor();
    this.unmountJlptInterior();

    this.currentBuilding = null;
    this.currentFloor = 1;
    this.talkingNpcId = null;
    this.stairCooldown = 0.5;
    this.entryExitCooldown = 1.05;
    this.lastActionKey = '';
    this.lastNearbyNpcId = null;
    this.lastJlptStationId = null;

    this.jlptBuildingMeta = meta;
    this.jlptInterior = buildTown0JlptInterior(meta.level, this.mats, this.toonKit);
    this.group.add(this.jlptInterior.group);
    this.group.visible = true;
    playOwDoorEnter();

    const spawnPos: [number, number, number] = [
      this.jlptInterior.spawn.x,
      OW_Y.INTERIOR_FLOOR,
      this.jlptInterior.spawn.z,
    ];
    const spawnYaw = this.jlptInterior.spawn.yaw;
    this.callbacks.onFloorChange?.(this.getSnapshot(spawnPos[0], spawnPos[2]));
    return { spawnPos, spawnYaw };
  }

  public enterBuilding(
    building: BuildingDoorDef,
    floor = 1,
    collectedScrolls?: ReadonlySet<string>,
  ): { spawnPos: [number, number, number]; spawnYaw: number } {
    this.unmountJlptInterior();
    this.jlptBuildingMeta = null;
    this.lastJlptStationId = null;
    if (collectedScrolls) {
      collectedScrolls.forEach((id) => this.collectedScrollIds.add(id));
    }

    const clampedFloor = Math.max(1, Math.min(building.floors, Math.round(floor)));
    this.currentBuilding = building;
    this.currentFloor = clampedFloor;
    this.talkingNpcId = null;
    this.stairCooldown = 0.9;
    this.entryExitCooldown = 1.05;
    this.lastActionKey = '';
    this.lastNearbyNpcId = null;

    this.mountFloor(building, clampedFloor);
    this.group.visible = true;
    playOwDoorEnter();

    const spawnPos: [number, number, number] = [0, OW_Y.INTERIOR_FLOOR, 3.05];
    const spawnYaw = Math.PI; // face North into the room
    this.callbacks.onFloorChange?.(this.getSnapshot(spawnPos[0], spawnPos[2]));
    return { spawnPos, spawnYaw };
  }

  public goToFloor(
    targetFloor: number,
    via: 'stair_up' | 'stair_down' | 'hud' = 'hud',
  ): { spawnPos: [number, number, number]; spawnYaw: number } | null {
    const b = this.currentBuilding;
    if (!b) return null;

    const clamped = Math.max(1, Math.min(b.floors, Math.round(targetFloor)));
    if (clamped === this.currentFloor) return null;

    const goingUp = clamped > this.currentFloor;
    this.currentFloor = clamped;
    this.talkingNpcId = null;
    this.stairCooldown = 1.15;
    this.entryExitCooldown = 0.65;
    this.lastActionKey = '';
    this.lastNearbyNpcId = null;

    this.mountFloor(b, clamped);
    playOwStairClimb(goingUp ? 'up' : 'down');

    // Place player cleanly beside the staircase landing (never directly on a trigger pad!)
    let spawnPos: [number, number, number];
    let spawnYaw: number;
    if (via === 'stair_up') {
      spawnPos = [2.65, OW_Y.INTERIOR_FLOOR, 2.25];
      spawnYaw = -Math.PI * 0.72;
    } else if (via === 'stair_down') {
      spawnPos = [2.65, OW_Y.INTERIOR_FLOOR, 1.85];
      spawnYaw = Math.PI;
    } else {
      spawnPos = [0, OW_Y.INTERIOR_FLOOR, 2.95];
      spawnYaw = Math.PI;
    }

    this.callbacks.onFloorChange?.(this.getSnapshot(spawnPos[0], spawnPos[2]));
    return { spawnPos, spawnYaw };
  }

  public exitBuilding(): { exitPos: [number, number, number]; exitYaw: number; wasJlpt?: boolean } | null {
    if (this.jlptInterior && this.jlptBuildingMeta) {
      const meta = this.jlptBuildingMeta;
      const exitPos: [number, number, number] = [meta.returnX, 0, meta.returnZ];
      const exitYaw = meta.returnYaw;

      this.unmountJlptInterior();
      this.jlptBuildingMeta = null;
      this.currentBuilding = null;
      this.currentFloor = 1;
      this.talkingNpcId = null;
      this.group.visible = false;
      this.lastActionKey = '';
      this.lastNearbyNpcId = null;
      this.lastJlptStationId = null;

      playOwDoorExit();
      this.callbacks.onNearbyActionChange?.(null);
      this.callbacks.onNearbyNpcChange?.(null);
      this.callbacks.onNearbyJlptStationChange?.(null, null);
      this.callbacks.onFloorChange?.(this.getSnapshot());
      return { exitPos, exitYaw, wasJlpt: true };
    }

    const b = this.currentBuilding;
    if (!b) return null;

    const exitPos: [number, number, number] = [b.exitPos[0], b.exitPos[1], b.exitPos[2]];
    const exitYaw = b.facingY;

    this.unmountCurrentFloor();
    this.currentBuilding = null;
    this.currentFloor = 1;
    this.talkingNpcId = null;
    this.group.visible = false;
    this.lastActionKey = '';
    this.lastNearbyNpcId = null;

    playOwDoorExit();
    this.callbacks.onNearbyActionChange?.(null);
    this.callbacks.onNearbyNpcChange?.(null);
    this.callbacks.onFloorChange?.(this.getSnapshot());
    return { exitPos, exitYaw, wasJlpt: false };
  }

  public setTalkingNpc(npcId: string | null): void {
    this.talkingNpcId = npcId;
  }

  public getNpcPortrait(npcId: string): string | undefined {
    const found = this.builtFloor?.npcs.find((n) => n.def.id === npcId);
    return found?.rig.portraitDataUrl;
  }

  public getHitMeshes(): THREE.Object3D[] {
    if (this.jlptInterior) return this.jlptInterior.hitMeshes;
    return this.builtFloor?.hitMeshes ?? [];
  }

  public getFloorHeightAt(x: number, z: number): number {
    if (this.jlptInterior) return OW_Y.INTERIOR_FLOOR;
    const ramp = this.builtFloor?.stairRamp;
    if (!ramp) return OW_Y.INTERIOR_FLOOR;
    if (x >= ramp.minX && x <= ramp.maxX && z <= ramp.startZ + 0.15 && z >= ramp.endZ - 0.9) {
      if (z <= ramp.endZ) return ramp.topY;
      const t = (ramp.startZ - z) / Math.max(0.01, ramp.startZ - ramp.endZ);
      const clampedT = Math.max(0, Math.min(1, t));
      // Gentle stepped rise matching the 11 physical treads
      const steps = 11;
      const stepped = Math.round(clampedT * steps) / steps;
      return OW_Y.INTERIOR_FLOOR + stepped * ramp.topY;
    }
    return OW_Y.INTERIOR_FLOOR;
  }

  public resolveMovement(
    curX: number,
    curZ: number,
    nextX: number,
    nextZ: number,
    playerRadius = 0.36,
  ): { x: number; y: number; z: number } {
    if (this.jlptInterior) {
      const jb = this.jlptInterior.bounds;
      let rx = THREE.MathUtils.clamp(nextX, jb.minX, jb.maxX);
      let rz = THREE.MathUtils.clamp(nextZ, jb.minZ, jb.maxZ);
      const hitsJlptBox = (x: number, z: number): boolean => {
        const cols = this.jlptInterior!.colliders;
        for (let i = 0; i < cols.length; i += 1) {
          const c = cols[i];
          const qx = Math.max(c.minX, Math.min(x, c.maxX));
          const qz = Math.max(c.minZ, Math.min(z, c.maxZ));
          const dx = x - qx;
          const dz = z - qz;
          if (dx * dx + dz * dz < playerRadius * playerRadius) return true;
        }
        return false;
      };
      if (hitsJlptBox(rx, curZ)) rx = curX;
      if (hitsJlptBox(rx, rz)) rz = curZ;
      return { x: rx, y: OW_Y.INTERIOR_FLOOR, z: rz };
    }

    const bf = this.builtFloor;
    const minX = -ROOM_HALF_W + PLAYER_INNER_MARGIN;
    const maxX = ROOM_HALF_W - PLAYER_INNER_MARGIN;
    const minZ = -ROOM_HALF_D + PLAYER_INNER_MARGIN;
    const maxZ = ROOM_HALF_D - PLAYER_INNER_MARGIN;

    let rx = THREE.MathUtils.clamp(nextX, minX, maxX);
    let rz = THREE.MathUtils.clamp(nextZ, minZ, maxZ);

    if (bf) {
      // Prevent walking laterally through the staircase railing from the center of the room
      const ramp = bf.stairRamp;
      if (ramp) {
        const wasOnStair = curX >= ramp.minX - 0.1 && curZ <= ramp.startZ && curZ >= ramp.endZ - 0.9;
        const railZOverlap = rz < ramp.startZ - 0.12 && rz > ramp.endZ - 0.85;
        if (!wasOnStair && railZOverlap && rx > ramp.minX - 0.28) {
          rx = Math.min(rx, ramp.minX - 0.28);
        }
      }

      if (this.hitsFloorCollider(bf.colliders, rx, curZ, playerRadius)) {
        rx = curX;
      }
      if (this.hitsFloorCollider(bf.colliders, rx, rz, playerRadius)) {
        rz = curZ;
      }
    }

    const ry = this.getFloorHeightAt(rx, rz);
    return { x: rx, y: ry, z: rz };
  }

  public findNearbyJlptStation(playerX: number, playerZ: number): Town0JlptInteriorStation | null {
    const ji = this.jlptInterior;
    if (!ji) return null;
    let best: Town0JlptInteriorStation | null = null;
    let bestD = Infinity;
    for (let i = 0; i < ji.stations.length; i += 1) {
      const st = ji.stations[i];
      const d = Math.hypot(playerX - st.x, playerZ - st.z);
      if (d <= st.radius && d < bestD) {
        bestD = d;
        best = st;
      }
    }
    return best;
  }

  public findNearbyNpc(playerX: number, playerZ: number, radius = 2.55): WorldNpcDef | null {
    const bf = this.builtFloor;
    if (!bf) return null;
    let best: WorldNpcDef | null = null;
    let bestD = radius;
    for (const item of bf.npcs) {
      const d = Math.hypot(playerX - item.rig.root.position.x, playerZ - item.rig.root.position.z);
      if (d < bestD) {
        bestD = d;
        best = item.def;
      }
    }
    return best;
  }

  public getNearbyAction(playerX: number, playerZ: number): InteriorProximityAction | null {
    if (this.jlptInterior) {
      const st = this.findNearbyJlptStation(playerX, playerZ);
      if (!st) return null;
      if (st.skill === 'exit') {
        return {
          kind: 'exit',
          labelMy: st.labelMy,
          labelEn: 'Exit to Town 0',
        };
      }
      return {
        kind: 'jlpt_station',
        level: this.jlptInterior.level,
        station: st,
      };
    }

    const bf = this.builtFloor;
    if (!bf) return null;

    // 1. Check Stair Triggers first (both top landing and base of ascending flight!)
    for (const st of bf.stairTriggers) {
      if (Math.abs(playerX - st.x) <= st.halfW + 0.65 && Math.abs(playerZ - st.z) <= st.halfD + 0.65) {
        if (st.kind === 'up') {
          return {
            kind: 'stair_up',
            targetFloor: st.targetFloor,
            labelMy: `${st.targetFloor} ထပ်သို့ တက်မည်`,
            labelEn: `Go Up to ${st.targetFloor}F`,
          };
        }
        return {
          kind: 'stair_down',
          targetFloor: st.targetFloor,
          labelMy: `${st.targetFloor} ထပ်သို့ ဆင်းမည်`,
          labelEn: `Go Down to ${st.targetFloor}F`,
        };
      }
    }
    if (bf.stairRamp && this.currentBuilding && this.currentFloor < this.currentBuilding.floors) {
      if (playerX >= 3.55 && playerZ >= 1.55 && playerZ <= 3.55) {
        const nextF = this.currentFloor + 1;
        return {
          kind: 'stair_up',
          targetFloor: nextF,
          labelMy: `${nextF} ထပ်သို့ တက်မည်`,
          labelEn: `Go Up to ${nextF}F`,
        };
      }
    }

    // 2. Check Indoor NPC proximity
    const npc = this.findNearbyNpc(playerX, playerZ, 2.55);
    if (npc) {
      return {
        kind: 'npc',
        npc,
        quest: npc.questId ? getQuestById(npc.questId) : undefined,
      };
    }

    // 3. Check South Exit Door pad proximity
    if (Math.abs(playerX) <= 1.35 && playerZ >= 3.45) {
      return {
        kind: 'exit',
        labelMy: 'အပြင်ထွက်မည်',
        labelEn: 'Exit Outside',
      };
    }

    return null;
  }

  public update(
    dt: number,
    t: number,
    playerX: number,
    playerZ: number,
    daylight?: InteriorDaylight,
  ): InteriorUpdateResult {
    if (this.jlptInterior && this.jlptBuildingMeta) {
      if (this.entryExitCooldown > 0) this.entryExitCooldown = Math.max(0, this.entryExitCooldown - dt);
      this.jlptInterior.update(t);

      let autoTransition: InteriorUpdateResult['autoTransition'];
      if (this.entryExitCooldown <= 0 && Math.abs(playerX) <= 0.95 && playerZ >= 4.32) {
        autoTransition = { kind: 'exit' };
      }

      const nearbyJlptStation = this.findNearbyJlptStation(playerX, playerZ);
      const nearbyAction = this.getNearbyAction(playerX, playerZ);

      const stId = nearbyJlptStation?.id ?? null;
      if (stId !== this.lastJlptStationId) {
        this.lastJlptStationId = stId;
        this.callbacks.onNearbyJlptStationChange?.(nearbyJlptStation, this.jlptInterior.level);
      }

      const actionKey = nearbyAction
        ? nearbyAction.kind === 'jlpt_station'
          ? `jlpt:${nearbyAction.station.id}`
          : nearbyAction.kind
        : '';
      if (actionKey !== this.lastActionKey) {
        this.lastActionKey = actionKey;
        this.callbacks.onNearbyActionChange?.(nearbyAction);
      }

      return {
        autoTransition,
        nearbyAction,
        nearbyNpc: null,
        nearbyJlptStation,
      };
    }

    const bf = this.builtFloor;
    if (!bf || !this.currentBuilding) {
      return { nearbyAction: null, nearbyNpc: null };
    }

    if (this.stairCooldown > 0) this.stairCooldown = Math.max(0, this.stairCooldown - dt);
    if (this.entryExitCooldown > 0) this.entryExitCooldown = Math.max(0, this.entryExitCooldown - dt);

    // 1. Update live Time-of-Day Glowing Windows
    if (daylight) {
      const winColor = new THREE.Color(daylight.skyHorizon).lerp(new THREE.Color(daylight.skyMid), 0.35);
      const emissiveStrength = 0.48 + (1 - Math.min(1, daylight.lamps)) * 0.32;
      for (const wm of bf.windowMaterials) {
        wm.color.copy(winColor);
        wm.emissive.copy(winColor);
        wm.emissiveIntensity = emissiveStrength;
      }
      const lampBoost = 0.52 + daylight.lamps * 0.48;
      for (const lm of bf.lampMaterials) {
        lm.emissiveIntensity = lampBoost;
      }
      bf.ceilingLight.intensity = 1.65 + daylight.lamps * 0.65;
    }

    // 2. Animate Kitchen / Tea Steam Rings
    for (let i = 0; i < bf.steamRings.length; i += 1) {
      const ring = bf.steamRings[i];
      const phase = (t * 0.65 + i * 0.33) % 1;
      ring.position.y = (ring.userData.baseY as number) + phase * 0.72;
      const sc = 0.55 + phase * 0.9;
      ring.scale.set(sc, sc, sc);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - phase) * 0.35;
    }

    // 3. Pulse Exit & Stair Glowing Trigger Pads
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.6);
    bf.exitPadMat.emissiveIntensity = 0.4 + pulse * 0.45;
    for (const st of bf.stairTriggers) {
      st.padMat.emissiveIntensity = 0.45 + pulse * 0.5;
    }

    // 4. Animate Indoor Blocky NPCs (turn toward player when close!)
    for (const item of bf.npcs) {
      const dx = playerX - item.rig.root.position.x;
      const dz = playerZ - item.rig.root.position.z;
      const dist = Math.hypot(dx, dz);
      const isTalking = this.talkingNpcId === item.def.id;
      const targetYaw = dist < 3.4 || isTalking ? Math.atan2(dx, dz) : item.homeYaw;
      let diff = targetYaw - item.rig.root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      item.rig.root.rotation.y += diff * (1 - Math.exp(-dt * 7));

      const mode = isTalking ? 'talk' : dist < 2.2 ? 'wave' : 'idle';
      item.rig.setExpression(isTalking || dist < 2.2 ? 'happy' : 'normal');
      item.rig.updatePose(mode, t, dt);
    }

    // 5. Animate Hidden Golden Kanji Scroll & Check Collection (+25 XP)
    let collectedScroll: InteriorScrollDef | undefined;
    if (bf.scroll && bf.scrollGroup && !bf.scrollCollected) {
      bf.scrollGroup.rotation.y = t * 1.55;
      bf.scrollGroup.position.y = 0.92 + Math.sin(t * 3.1) * 0.12;

      const sd = Math.hypot(playerX - bf.scroll.pos[0], playerZ - bf.scroll.pos[2]);
      if (sd < 1.48) {
        bf.scrollCollected = true;
        bf.scrollGroup.visible = false;
        this.collectedScrollIds.add(bf.scroll.id);
        collectedScroll = bf.scroll;
        this.spawnScrollCelebrationBurst(bf, bf.scroll.pos[0], 1.0, bf.scroll.pos[2]);
        playOwCoinReward();
        this.callbacks.onCollectScroll?.(bf.scroll);
        this.callbacks.onFloorChange?.(this.getSnapshot(playerX, playerZ));
      }
    }

    // 6. Animate Golden Scroll Collection Sparkles
    for (let i = bf.sparkleParticles.length - 1; i >= 0; i -= 1) {
      const p = bf.sparkleParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        bf.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        bf.sparkleParticles.splice(i, 1);
        continue;
      }
      const prog = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * (1 - prog * 0.5) * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(Math.max(0.01, Math.sin(prog * Math.PI) * 1.1));
    }

    // 7. Auto Walkable Staircase & South Exit Trigger Checks
    let autoTransition: InteriorUpdateResult['autoTransition'];
    if (this.stairCooldown <= 0) {
      for (const st of bf.stairTriggers) {
        if (Math.abs(playerX - st.x) <= st.halfW && Math.abs(playerZ - st.z) <= st.halfD) {
          const res = this.goToFloor(st.targetFloor, st.kind === 'up' ? 'stair_up' : 'stair_down');
          if (res) {
            autoTransition = {
              kind: st.kind === 'up' ? 'stair_up' : 'stair_down',
              targetFloor: st.targetFloor,
              spawnPos: res.spawnPos,
              spawnYaw: res.spawnYaw,
            };
          }
          break;
        }
      }
    }

    if (!autoTransition && this.entryExitCooldown <= 0) {
      if (Math.abs(playerX) <= 1.05 && playerZ >= 4.02) {
        autoTransition = { kind: 'exit' };
      }
    }

    // 8. Proximity Action & NPC Change Callbacks
    const nearbyNpc = this.findNearbyNpc(playerX, playerZ);
    const nearbyAction = this.getNearbyAction(playerX, playerZ);

    const npcId = nearbyNpc?.id ?? null;
    if (npcId !== this.lastNearbyNpcId) {
      this.lastNearbyNpcId = npcId;
      this.callbacks.onNearbyNpcChange?.(nearbyNpc);
    }

    const actionKey = nearbyAction
      ? nearbyAction.kind === 'npc'
        ? `npc:${nearbyAction.npc.id}`
        : nearbyAction.kind === 'jlpt_station'
          ? `jlpt:${nearbyAction.station.id}`
          : nearbyAction.kind === 'exit'
            ? 'exit'
            : `${nearbyAction.kind}:${nearbyAction.targetFloor}`
      : '';
    if (actionKey !== this.lastActionKey) {
      this.lastActionKey = actionKey;
      this.callbacks.onNearbyActionChange?.(nearbyAction);
    }

    return { autoTransition, collectedScroll, nearbyAction, nearbyNpc };
  }

  public dispose(): void {
    this.unmountCurrentFloor();
    this.unmountJlptInterior();
    this.jlptBuildingMeta = null;
    this.currentBuilding = null;
    this.group.visible = false;
  }

  // ============================================================================
  // Private Floor Mounting, Archetype Room Builder & Collision Helpers
  // ============================================================================
  private unmountJlptInterior(): void {
    if (!this.jlptInterior) return;
    this.group.remove(this.jlptInterior.group);
    this.jlptInterior.dispose();
    this.jlptInterior = null;
  }

  private unmountCurrentFloor(): void {
    if (!this.builtFloor) return;
    this.group.remove(this.builtFloor.group);
    this.builtFloor.dispose();
    this.builtFloor = null;
  }

  private hitsFloorCollider(colliders: readonly ColliderBox[], x: number, z: number, r: number): boolean {
    for (let i = 0; i < colliders.length; i += 1) {
      const c = colliders[i];
      if (c.type === 'circle') {
        const dx = x - c.x;
        const dz = z - c.z;
        const rr = c.r + r;
        if (dx * dx + dz * dz < rr * rr) return true;
      } else {
        const qx = Math.max(c.minX, Math.min(x, c.maxX));
        const qz = Math.max(c.minZ, Math.min(z, c.maxZ));
        const dx = x - qx;
        const dz = z - qz;
        if (dx * dx + dz * dz < r * r) return true;
      }
    }
    return false;
  }

  private spawnScrollCelebrationBurst(bf: BuiltInteriorFloor, x: number, y: number, z: number): void {
    for (let i = 0; i < 16; i += 1) {
      const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#F4C65E' : '#FFF1C2',
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const ang = (i / 16) * Math.PI * 2;
      const spd = 1.4 + (i % 4) * 0.45;
      bf.group.add(mesh);
      bf.sparkleParticles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 1.9 + (i % 3) * 0.65,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.95 + (i % 3) * 0.18,
      });
    }
  }

  private mountFloor(building: BuildingDoorDef, floor: number): void {
    this.unmountCurrentFloor();
    const built = this.buildInteriorFloor(building, floor);
    this.builtFloor = built;
    this.group.add(built.group);
  }

  private buildInteriorFloor(building: BuildingDoorDef, floor: number): BuiltInteriorFloor {
    const group = new THREE.Group();
    const ownedGeos: THREE.BufferGeometry[] = [];
    const ownedMats: THREE.Material[] = [];
    const ownedTex: THREE.Texture[] = [];
    const colliders: ColliderBox[] = [];
    const hitMeshes: THREE.Object3D[] = [];
    const windowMaterials: THREE.MeshStandardMaterial[] = [];
    const lampMaterials: THREE.MeshStandardMaterial[] = [];
    const steamRings: THREE.Mesh[] = [];
    const stairTriggers: StairTriggerZone[] = [];
    let stairRamp: StairRampBounds | null = null;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      ownedGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      ownedMats.push(m);
      return m;
    };

    const arch = building.interiorArchetype;
    const isRooftop = arch === 'apartment' && floor === 3 && building.floors >= 3;
    const isCorporatePenthouse = arch === 'corporate_hq' && floor === 4;
    const isCleanClinical = arch === 'clinic' || arch === 'food_factory' || arch === 'konbini';
    const isTraditionalTatami =
      arch === 'traditional_home' ||
      (arch === 'ramen_shop' && floor >= 2) ||
      (arch === 'library_dojo' && building.id.includes('dojo'));

    const floorNpcDefs = getNpcsForBuildingFloor(building.id, floor);

    const safeAddBoxCollider = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      // Never overlap an NPC standing position or the player's South spawn clearing!
      if (minX < 0.9 && maxX > -0.9 && minZ < 4.1 && maxZ > 2.35) return;
      for (const npc of floorNpcDefs) {
        if (npc.location.kind !== 'indoor') continue;
        const [nx, , nz] = npc.location.localPos;
        if (nx > minX - 0.55 && nx < maxX + 0.55 && nz > minZ - 0.55 && nz < maxZ + 0.55) {
          return;
        }
      }
      colliders.push({ type: 'box', minX, maxX, minZ, maxZ });
    };

    // ------------------------------------------------------------------
    // 1. Floor Slab (top strictly at OW_Y.INTERIOR_FLOOR = 0.00, ZERO Z-fight!)
    // ------------------------------------------------------------------
    const floorMat = isRooftop
      ? this.mats.concrete
      : isCleanClinical
        ? this.mats.clinicTile
        : isTraditionalTatami
          ? this.mats.tatamiFloor
          : arch === 'corporate_hq' && floor === 1
            ? this.mats.sidewalkTile
            : this.mats.woodFloor;

    const floorGeo = trackGeo(new THREE.BoxGeometry(ROOM_HALF_W * 2 + 0.5, 0.18, ROOM_HALF_D * 2 + 0.5));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(0, OW_Y.INTERIOR_FLOOR - 0.09, 0);
    floorMesh.receiveShadow = true;
    group.add(floorMesh);

    // ------------------------------------------------------------------
    // 2. Single-Sided Inward Walls (Camera NEVER clips/occludes from outside!)
    // ------------------------------------------------------------------
    const wallPalette = this.getArchetypeWallColors(arch, floor, building);
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: wallPalette.wall,
        roughness: 0.88,
        metalness: 0.02,
        side: THREE.FrontSide,
      }),
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: wallPalette.trim,
        roughness: 0.72,
        metalness: 0.06,
      }),
    );

    const activeWallH = isRooftop ? 1.18 : WALL_H;

    const addInwardWall = (w: number, h: number, x: number, y: number, z: number, rotY: number) => {
      const geo = trackGeo(new THREE.PlaneGeometry(w, h));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.receiveShadow = true;
      group.add(mesh);
    };

    // North wall (faces +Z)
    addInwardWall(ROOM_HALF_W * 2, activeWallH, 0, activeWallH * 0.5, -ROOM_HALF_D, 0);
    // South wall (faces -Z)
    addInwardWall(ROOM_HALF_W * 2, activeWallH, 0, activeWallH * 0.5, ROOM_HALF_D, Math.PI);
    // West wall (faces +X)
    addInwardWall(ROOM_HALF_D * 2, activeWallH, -ROOM_HALF_W, activeWallH * 0.5, 0, Math.PI / 2);
    // East wall (faces -X)
    addInwardWall(ROOM_HALF_D * 2, activeWallH, ROOM_HALF_W, activeWallH * 0.5, 0, -Math.PI / 2);

    // Downward-facing ceiling plane (skipped on open-air 3F Rooftop Terrace!)
    if (!isRooftop) {
      const ceilMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: wallPalette.ceiling,
          roughness: 0.9,
          side: THREE.FrontSide,
        }),
      );
      const ceilGeo = trackGeo(new THREE.PlaneGeometry(ROOM_HALF_W * 2, ROOM_HALF_D * 2));
      const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
      ceilMesh.rotation.x = Math.PI / 2;
      ceilMesh.position.set(0, WALL_H, 0);
      group.add(ceilMesh);
    }

    // Perimeter timber/stone baseboards (South baseboard is single-sided inward so pulled-back GTA camera is 100% unobstructed!)
    const archTrim = new VoxelBuilder();
    const bw = ROOM_HALF_W * 2;
    const bd = ROOM_HALF_D * 2;
    archTrim.box(0, 0.09, -ROOM_HALF_D + 0.04, bw, 0.18, 0.08, wallPalette.trim);
    archTrim.box(-ROOM_HALF_W + 0.04, 0.09, 0, 0.08, 0.18, bd, wallPalette.trim);
    archTrim.box(ROOM_HALF_W - 0.04, 0.09, 0, 0.08, 0.18, bd, wallPalette.trim);

    const southBaseGeo = trackGeo(new THREE.PlaneGeometry(bw, 0.18));
    const southBase = new THREE.Mesh(southBaseGeo, trimMat);
    southBase.position.set(0, 0.09, ROOM_HALF_D - 0.025);
    southBase.rotation.y = Math.PI;
    group.add(southBase);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        archTrim.box(
          sx * (ROOM_HALF_W - 0.1),
          activeWallH * 0.5,
          sz * (ROOM_HALF_D - 0.1),
          0.22,
          activeWallH,
          0.22,
          wallPalette.trim,
        );
      }
    }
    if (!isRooftop) {
      // Exposed ceiling rafters
      for (const rz of [-3.2, -1.1, 1.1, 3.2]) {
        archTrim.box(0, WALL_H - 0.09, rz, bw - 0.2, 0.14, 0.16, wallPalette.trim);
      }
    } else {
      // Rooftop parapet cap rail
      archTrim.box(0, activeWallH + 0.05, -ROOM_HALF_D, bw + 0.1, 0.1, 0.22, KYOTO.stoneLight);
      archTrim.box(0, activeWallH + 0.05, ROOM_HALF_D, bw + 0.1, 0.1, 0.22, KYOTO.stoneLight);
      archTrim.box(-ROOM_HALF_W, activeWallH + 0.05, 0, 0.22, 0.1, bd + 0.1, KYOTO.stoneLight);
      archTrim.box(ROOM_HALF_W, activeWallH + 0.05, 0, 0.22, 0.1, bd + 0.1, KYOTO.stoneLight);
    }

    const trimMesh = archTrim.mesh(this.toonKit, { outline: false });
    ownedGeos.push(trimMesh.geometry);
    group.add(trimMesh);

    // ------------------------------------------------------------------
    // 3. Glowing Sky-Synced Windows & Ceiling Lamps
    // ------------------------------------------------------------------
    const addGlowingWindow = (x: number, y: number, z: number, w: number, h: number, rotY = 0) => {
      const wg = new THREE.Group();
      wg.position.set(x, y, z);
      wg.rotation.y = rotY;

      const paneMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#A8D4EE',
          emissive: new THREE.Color('#9EC8E8'),
          emissiveIntensity: 0.65,
          roughness: 0.35,
          metalness: 0.05,
        }),
      );
      windowMaterials.push(paneMat);

      const paneGeo = trackGeo(new THREE.PlaneGeometry(w, h));
      const pane = new THREE.Mesh(paneGeo, paneMat);
      pane.position.z = 0.06;
      wg.add(pane);

      const frameVb = new VoxelBuilder();
      frameVb.box(0, h * 0.5 + 0.04, 0.07, w + 0.18, 0.09, 0.12, wallPalette.trim);
      frameVb.box(0, -h * 0.5 - 0.04, 0.07, w + 0.18, 0.09, 0.14, wallPalette.trim);
      frameVb.box(-w * 0.5 - 0.04, 0, 0.07, 0.09, h + 0.12, 0.12, wallPalette.trim);
      frameVb.box(w * 0.5 + 0.04, 0, 0.07, 0.09, h + 0.12, 0.12, wallPalette.trim);
      frameVb.box(0, 0, 0.08, 0.05, h, 0.04, wallPalette.trim);
      frameVb.box(0, 0, 0.08, w, 0.05, 0.04, wallPalette.trim);
      const fm = frameVb.mesh(this.toonKit, { outline: false });
      ownedGeos.push(fm.geometry);
      wg.add(fm);

      group.add(wg);
    };

    if (isCorporatePenthouse) {
      // Manager Mochi Executive Penthouse Panoramic Kyoto Skyline Window!
      addGlowingWindow(0, 1.95, -ROOM_HALF_D + 0.02, 9.2, 2.55, 0);
      // City skyline pagoda & skyscraper silhouettes inside window frame
      const skyVb = new VoxelBuilder();
      const towers: Array<[number, number, number]> = [
        [-3.6, 1.1, 0.7],
        [-2.5, 1.65, 0.85],
        [-1.3, 1.25, 0.65],
        [1.4, 1.5, 0.72],
        [2.6, 1.85, 0.9],
        [3.7, 1.2, 0.62],
      ];
      for (const [tx, th, tw] of towers) {
        skyVb.box(tx, 0.72 + th * 0.5, -ROOM_HALF_D + 0.1, tw, th, 0.03, '#25324C');
      }
      const skyMesh = skyVb.mesh(this.toonKit, { outline: false });
      ownedGeos.push(skyMesh.geometry);
      group.add(skyMesh);
    } else if (!isRooftop) {
      addGlowingWindow(-3.65, 2.02, -ROOM_HALF_D + 0.02, 1.85, 1.4, 0);
      addGlowingWindow(3.05, 2.02, -ROOM_HALF_D + 0.02, 1.75, 1.4, 0);
      addGlowingWindow(-ROOM_HALF_W + 0.02, 2.02, -0.4, 2.1, 1.4, Math.PI / 2);
    }

    // Warm Ceiling Lamps + Mobile-Friendly PointLight
    const ceilingLight = new THREE.PointLight('#FFF1D6', 1.9, 18, 1.3);
    ceilingLight.position.set(0, WALL_H - 0.55, 0);
    group.add(ceilingLight);

    const lampPositions: Array<[number, number]> = isRooftop
      ? [
          [-4.2, -3.2],
          [0, -3.2],
          [3.6, -3.2],
        ]
      : [
          [-2.3, -1.5],
          [2.1, -1.5],
          [0, 1.8],
        ];
    for (const [lx, lz] of lampPositions) {
      const lampY = isRooftop ? 2.65 : WALL_H - 0.34;
      const lampMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF3CF',
          emissive: new THREE.Color(isCleanClinical ? '#E6F9FF' : '#FFD180'),
          emissiveIntensity: 0.85,
          roughness: 0.3,
        }),
      );
      lampMaterials.push(lampMat);

      const shadeGeo = trackGeo(
        isCleanClinical ? new THREE.BoxGeometry(1.1, 0.1, 0.35) : new THREE.BoxGeometry(0.46, 0.42, 0.46),
      );
      const lampMesh = new THREE.Mesh(shadeGeo, lampMat);
      lampMesh.position.set(lx, lampY, lz);
      group.add(lampMesh);

      if (!isRooftop && !isCleanClinical) {
        const cordGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.34, 0.04));
        const cord = new THREE.Mesh(cordGeo, trimMat);
        cord.position.set(lx, lampY + 0.24, lz);
        group.add(cord);
      }

      const haloMat = trackMat(
        new THREE.SpriteMaterial({
          map: this.mats.haloTexture,
          color: isCleanClinical ? '#DFF8FF' : '#FFCE7A',
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(lx, lampY - 0.06, lz);
      halo.scale.set(2.1, 2.1, 1);
      group.add(halo);
    }

    // ------------------------------------------------------------------
    // 4. South Exit Doorway & Glowing Exit Pad (Single-Sided Inward for Camera Clearance!)
    // ------------------------------------------------------------------
    const doorPanelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: shade(wallPalette.trim, 1.18),
        roughness: 0.72,
        metalness: 0.05,
        side: THREE.FrontSide,
      }),
    );
    const doorFrameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: wallPalette.trim,
        roughness: 0.72,
        metalness: 0.05,
        side: THREE.FrontSide,
      }),
    );
    const doorHandleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: KYOTO.gold,
        roughness: 0.35,
        metalness: 0.55,
        side: THREE.FrontSide,
      }),
    );
    const addSouthInwardPlane = (w: number, h: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const geo = trackGeo(new THREE.PlaneGeometry(w, h));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.PI;
      group.add(mesh);
    };
    // Layered >= 2.5cm inside South wall (ROOM_HALF_D) facing -Z only -> ZERO z-fighting & ZERO camera blocking from +Z!
    addSouthInwardPlane(1.74, 2.34, 0, 1.18, ROOM_HALF_D - 0.032, doorPanelMat);
    addSouthInwardPlane(0.18, 2.52, -0.95, 1.26, ROOM_HALF_D - 0.06, doorFrameMat);
    addSouthInwardPlane(0.18, 2.52, 0.95, 1.26, ROOM_HALF_D - 0.06, doorFrameMat);
    addSouthInwardPlane(2.08, 0.18, 0, 2.48, ROOM_HALF_D - 0.06, doorFrameMat);
    addSouthInwardPlane(0.08, 0.22, 0.58, 1.15, ROOM_HALF_D - 0.086, doorHandleMat);

    const exitPadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#28C295',
        emissive: new THREE.Color('#28C295'),
        emissiveIntensity: 0.65,
        roughness: 0.45,
      }),
    );
    // Strict non-overlapping floor pad: bottom 0.008 -> top 0.036
    const exitPadGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.028, 0.85));
    const exitPad = new THREE.Mesh(exitPadGeo, exitPadMat);
    exitPad.position.set(0, 0.022, 4.18);
    exitPad.userData.interiorAction = 'exit';
    hitMeshes.push(exitPad);
    group.add(exitPad);

    const exitSignMat = createInteriorLabelMaterial(
      'ထွက်ပေါက်',
      'EXIT  |  出口',
      '#1A2825',
      '#28C295',
      '#F5F8F6',
      ownedTex,
      ownedMats,
    );
    const exitSignGeo = trackGeo(new THREE.PlaneGeometry(1.65, 0.55));
    const exitSign = new THREE.Mesh(exitSignGeo, exitSignMat);
    exitSign.position.set(0, 2.86, ROOM_HALF_D - 0.12);
    exitSign.rotation.y = Math.PI;
    group.add(exitSign);

    // ------------------------------------------------------------------
    // 5. Walkable Multi-Floor 3D Staircases (for every building.floors > 1)
    // ------------------------------------------------------------------
    if (building.floors > 1) {
      const stairStyle =
        arch === 'pagoda_tower'
          ? { tread: KYOTO.vermilionDeep, stringer: KYOTO.vermilion, rail: KYOTO.gold }
          : isCleanClinical || arch === 'corporate_hq' || arch === 'nursing_home' || arch === 'train_station'
            ? { tread: '#7A8392', stringer: '#2F3644', rail: '#D4DCE6' }
            : { tread: KYOTO.woodLight, stringer: KYOTO.woodDark, rail: KYOTO.wood };

      const hasUp = floor < building.floors;
      const hasDown = floor > 1;

      if (hasUp) {
        // Real walkable 11-step 3D staircase along East wall (x: 4.15..5.55, z: +2.1 -> -1.6)
        const sv = new VoxelBuilder();
        const stepCount = 11;
        const startZ = 2.1;
        const endZ = -1.6;
        const topY = 2.38;
        const stepDepth = (startZ - endZ) / stepCount;
        const stepRise = topY / stepCount;

        for (let s = 0; s < stepCount; s += 1) {
          const sy = (s + 1) * stepRise;
          const sz = startZ - (s + 0.5) * stepDepth;
          // Solid riser + overhanging tread
          sv.box(4.85, sy * 0.5, sz, 1.38, sy, stepDepth * 0.96, s % 2 === 0 ? stairStyle.tread : shade(stairStyle.tread, 0.94));
          sv.box(4.85, sy + 0.025, sz + 0.03, 1.42, 0.05, stepDepth + 0.04, stairStyle.stringer);
        }

        // Elevated upper landing deck at North end of stairs
        sv.box(4.85, topY * 0.5, -2.35, 1.44, topY, 1.45, stairStyle.stringer);
        sv.box(4.85, topY + 0.03, -2.35, 1.48, 0.06, 1.48, stairStyle.tread);

        // Inner guardrail balusters & slanted handrail along x = 4.12
        for (let b = 0; b <= 5; b += 1) {
          const t = b / 5;
          const bz = startZ - t * (startZ - endZ);
          const by = t * topY;
          sv.box(4.12, by + 0.46, bz, 0.07, 0.92, 0.07, stairStyle.rail);
        }
        sv.box(4.12, topY + 0.46, -2.95, 0.07, 0.92, 0.07, stairStyle.rail);
        sv.boxRot(4.12, topY * 0.5 + 0.92, (startZ + endZ) * 0.5, 0.09, 0.08, 4.45, stairStyle.rail, 0.56, 0, 0);
        sv.box(4.12, topY + 0.92, -2.3, 0.09, 0.08, 1.4, stairStyle.rail);

        const stairMesh = sv.mesh(this.toonKit, { outline: true, px: 1.35 });
        ownedGeos.push(stairMesh.geometry);
        group.add(stairMesh);

        stairRamp = { minX: 4.12, maxX: 5.58, startZ, endZ, topY };

        // Glowing UP Landing Trigger at top of stairs + glowing step-on guide pad at base!
        const upPadMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#F0B44C',
            emissive: new THREE.Color('#F0B44C'),
            emissiveIntensity: 0.75,
            roughness: 0.4,
          }),
        );
        const topPadGeo = trackGeo(new THREE.BoxGeometry(1.2, 0.03, 1.05));
        const topPad = new THREE.Mesh(topPadGeo, upPadMat);
        topPad.position.set(4.85, topY + 0.085, -2.35);
        topPad.userData.interiorAction = 'stair_up';
        hitMeshes.push(topPad);
        group.add(topPad);

        const baseGuideGeo = trackGeo(new THREE.BoxGeometry(1.25, 0.026, 0.72));
        const baseGuide = new THREE.Mesh(baseGuideGeo, upPadMat);
        baseGuide.position.set(4.85, 0.021, 2.68);
        baseGuide.userData.interiorAction = 'stair_up';
        hitMeshes.push(baseGuide);
        group.add(baseGuide);

        stairTriggers.push({
          kind: 'up',
          x: 4.85,
          z: -2.35,
          halfW: 0.72,
          halfD: 0.72,
          targetFloor: floor + 1,
          padMat: upPadMat,
        });

        const upSignMat = createInteriorLabelMaterial(
          `အပေါ်ထပ် (${floor + 1}F)`,
          `UP TO ${floor + 1}F`,
          '#261E14',
          '#F0B44C',
          '#FFF5DF',
          ownedTex,
          ownedMats,
        );
        const upSignGeo = trackGeo(new THREE.PlaneGeometry(1.5, 0.52));
        const upSign = new THREE.Mesh(upSignGeo, upSignMat);
        upSign.position.set(4.85, 2.25, 2.48);
        group.add(upSign);
      }

      if (hasDown) {
        // Place DOWN stairwell landing cleanly on West-South nook if we also have UP stairs,
        // or on East side if this is the top floor!
        const downX = hasUp ? -4.75 : 4.75;
        const downZ = hasUp ? 2.85 : 2.1;

        const dv = new VoxelBuilder();
        // Framed stairwell recess + brass railing + 3 visible descending steps
        dv.box(downX, 0.02, downZ, 1.48, 0.03, 1.48, stairStyle.stringer);
        dv.box(downX, 0.45, downZ - 0.74, 1.5, 0.9, 0.08, stairStyle.rail);
        dv.box(downX + (hasUp ? -0.74 : 0.74), 0.45, downZ, 0.08, 0.9, 1.5, stairStyle.rail);
        const downFrame = dv.mesh(this.toonKit, { outline: true, px: 1.3 });
        ownedGeos.push(downFrame.geometry);
        group.add(downFrame);

        const downPadMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#4FA8D8',
            emissive: new THREE.Color('#4FA8D8'),
            emissiveIntensity: 0.7,
            roughness: 0.4,
          }),
        );
        const downPadGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.026, 1.18));
        const downPad = new THREE.Mesh(downPadGeo, downPadMat);
        downPad.position.set(downX, 0.052, downZ);
        downPad.userData.interiorAction = 'stair_down';
        hitMeshes.push(downPad);
        group.add(downPad);

        stairTriggers.push({
          kind: 'down',
          x: downX,
          z: downZ,
          halfW: 0.68,
          halfD: 0.68,
          targetFloor: floor - 1,
          padMat: downPadMat,
        });

        const downSignMat = createInteriorLabelMaterial(
          `အောက်ထပ် (${floor - 1}F)`,
          `DOWN TO ${floor - 1}F`,
          '#152330',
          '#4FA8D8',
          '#EEF7FF',
          ownedTex,
          ownedMats,
        );
        const downSignGeo = trackGeo(new THREE.PlaneGeometry(1.5, 0.52));
        const downSign = new THREE.Mesh(downSignGeo, downSignMat);
        downSign.position.set(downX, 1.75, downZ - 0.68);
        group.add(downSign);
      }
    }

    // ------------------------------------------------------------------
    // 6. Rich Archetype-Specific Interior Furniture (ALL 14 Archetypes!)
    // ------------------------------------------------------------------
    this.populateArchetypeRoom({
      arch,
      building,
      floor,
      group,
      ownedGeos,
      ownedMats,
      ownedTex,
      steamRings,
      safeAddBoxCollider,
      hasEastStairs: building.floors > 1,
    });

    // ------------------------------------------------------------------
    // 7. Spawn Indoor Blocky NPCs assigned to (building.id, floor)
    // ------------------------------------------------------------------
    const npcs: BuiltInteriorFloor['npcs'] = [];
    for (const def of floorNpcDefs) {
      if (def.location.kind !== 'indoor') continue;
      const rig = createBlockyWorldNpc(def, this.toonKit);
      let [lx, ly, lz] = def.location.localPos;
      // Seat Manager Mochi proudly on his raised plush red executive chair behind his 4F desk!
      if (isCorporatePenthouse && def.id === 't4_manager_mochi') {
        lx = 0;
        ly = 0.56;
        lz = -2.35;
      }
      rig.root.position.set(lx, ly + OW_Y.INTERIOR_FLOOR, lz);
      rig.root.rotation.y = def.location.homeYaw;
      rig.setBeaconVisible(true, def.questId ? 'quest' : 'chat');
      group.add(rig.root);
      hitMeshes.push(rig.hitMesh);
      npcs.push({
        def,
        rig,
        homePos: new THREE.Vector3(lx, ly, lz),
        homeYaw: def.location.homeYaw,
      });
    }

    // ------------------------------------------------------------------
    // 8. Hidden Glowing Golden Kanji Scroll Collectible (+25 XP)
    // ------------------------------------------------------------------
    const scrollId = `scroll_${building.id}_f${floor}`;
    const h = stableHash(scrollId);
    const kEntry = KANJI_SCROLL_POOL[h % KANJI_SCROLL_POOL.length];

    // Candidate clear floor nooks (guaranteed away from stairs & spawn)
    const nookCandidates: ReadonlyArray<[number, number]> = [
      [-4.45, -3.55],
      [2.55, -3.55],
      [-4.45, -0.4],
      [2.65, 0.45],
      [-2.85, 2.45],
    ];
    let scrollX = -4.45;
    let scrollZ = -3.55;
    for (let i = 0; i < nookCandidates.length; i += 1) {
      const [cx, cz] = nookCandidates[(h + i) % nookCandidates.length];
      if (!this.hitsFloorCollider(colliders, cx, cz, 0.55)) {
        const nearNpc = npcs.some((n) => Math.hypot(n.homePos.x - cx, n.homePos.z - cz) < 1.35);
        if (!nearNpc) {
          scrollX = cx;
          scrollZ = cz;
          break;
        }
      }
    }

    const scrollDef: InteriorScrollDef = {
      id: scrollId,
      buildingId: building.id,
      floor,
      kanji: kEntry.kanji,
      reading: kEntry.reading,
      meaningMy: kEntry.meaningMy,
      meaningEn: kEntry.meaningEn,
      xpReward: 25,
      pos: [scrollX, OW_Y.INTERIOR_FLOOR, scrollZ],
    };

    const alreadyCollected = this.collectedScrollIds.has(scrollId);
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(scrollX, 0.92, scrollZ);
    scrollGroup.visible = !alreadyCollected;

    const scVb = new VoxelBuilder();
    scVb.box(0, 0, 0, 0.18, 0.58, 0.18, '#F6E8C4');
    scVb.box(0, 0.31, 0, 0.24, 0.08, 0.24, KYOTO.gold);
    scVb.box(0, -0.31, 0, 0.24, 0.08, 0.24, KYOTO.gold);
    scVb.box(0, 0, 0, 0.21, 0.09, 0.21, KYOTO.vermilion);
    const scMesh = scVb.mesh(this.toonKit, { outline: true, px: 1.4 });
    ownedGeos.push(scMesh.geometry);
    scrollGroup.add(scMesh);

    const scrollHaloMat = trackMat(
      new THREE.SpriteMaterial({
        map: this.mats.haloTexture,
        color: '#FFE08A',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const scrollHalo = new THREE.Sprite(scrollHaloMat);
    scrollHalo.scale.set(1.35, 1.35, 1);
    scrollGroup.add(scrollHalo);

    const kanjiBadgeMat = createInteriorLabelMaterial(
      kEntry.kanji,
      '+25 XP',
      '#2B1F10',
      '#F0B44C',
      '#FFF6DC',
      ownedTex,
      ownedMats,
      192,
      128,
    );
    const kanjiBadgeGeo = trackGeo(new THREE.PlaneGeometry(0.68, 0.44));
    const kanjiBadge = new THREE.Mesh(kanjiBadgeGeo, kanjiBadgeMat);
    kanjiBadge.position.set(0, 0.62, 0);
    scrollGroup.add(kanjiBadge);
    group.add(scrollGroup);

    const sparkleParticles: BuiltInteriorFloor['sparkleParticles'] = [];

    return {
      group,
      colliders,
      npcs,
      hitMeshes,
      windowMaterials,
      lampMaterials,
      steamRings,
      stairTriggers,
      stairRamp,
      exitPadMat,
      scroll: scrollDef,
      scrollGroup,
      scrollCollected: alreadyCollected,
      ceilingLight,
      sparkleParticles,
      dispose: () => {
        for (const n of npcs) n.rig.dispose();
        for (const p of sparkleParticles) {
          p.mesh.geometry.dispose();
          (p.mesh.material as THREE.Material).dispose();
        }
        for (const g of ownedGeos) g.dispose();
        for (const m of ownedMats) m.dispose();
        for (const tex of ownedTex) tex.dispose();
      },
    };
  }

  private getArchetypeWallColors(
    arch: InteriorArchetype,
    floor: number,
    building: BuildingDoorDef,
  ): { wall: string; trim: string; ceiling: string } {
    switch (arch) {
      case 'clinic':
      case 'food_factory':
        return { wall: '#ECF3F2', trim: '#3D646E', ceiling: '#F6FAFA' };
      case 'nursing_home':
        return { wall: '#F2EDE2', trim: '#7A5B42', ceiling: '#F7F3EA' };
      case 'konbini':
        return { wall: '#F5F2EA', trim: '#287A62', ceiling: '#FFFFFF' };
      case 'ramen_shop':
        return { wall: floor === 1 ? '#42312B' : '#E7DAC2', trim: '#2A1E1B', ceiling: '#332522' };
      case 'izakaya_bakery':
        return building.id.includes('bakery')
          ? { wall: '#F2E7D3', trim: '#78482B', ceiling: '#F8F1E3' }
          : { wall: '#46332D', trim: '#2B1F1B', ceiling: '#342420' };
      case 'corporate_hq':
        return floor === 4
          ? { wall: '#243146', trim: '#C9963C', ceiling: '#1A2334' }
          : { wall: '#E4E8EE', trim: '#2A3A54', ceiling: '#EEF2F7' };
      case 'pagoda_tower':
        return { wall: floor === 5 ? '#5E1F1E' : '#3B2326', trim: '#C73B35', ceiling: '#2A181A' };
      case 'train_station':
      case 'police_koban':
        return { wall: '#E5E8EC', trim: '#2D3C54', ceiling: '#F0F2F5' };
      case 'tea_house':
        return { wall: '#EBDCC2', trim: '#6B4226', ceiling: '#D8C4A3' };
      case 'library_dojo':
        return { wall: '#EAE0CC', trim: '#5C3C24', ceiling: '#DFD2BA' };
      default:
        return { wall: '#EDE3CF', trim: '#6E482D', ceiling: '#F5EFE2' };
    }
  }

  private populateArchetypeRoom(ctx: {
    arch: InteriorArchetype;
    building: BuildingDoorDef;
    floor: number;
    group: THREE.Group;
    ownedGeos: THREE.BufferGeometry[];
    ownedMats: THREE.Material[];
    ownedTex: THREE.Texture[];
    steamRings: THREE.Mesh[];
    safeAddBoxCollider: (minX: number, maxX: number, minZ: number, maxZ: number) => void;
    hasEastStairs: boolean;
  }): void {
    const {
      arch,
      building,
      floor,
      group,
      ownedGeos,
      ownedMats,
      ownedTex,
      steamRings,
      safeAddBoxCollider,
    } = ctx;

    const v = new VoxelBuilder();
    const flat = new VoxelBuilder();
    const glow = new VoxelBuilder();

    // Strict OW_Y.INTERIOR_RUG = 0.032 top (bottom at 0.006, disjoint border strips, outline: false -> ZERO Z-fighting!)
    const addRug = (cx: number, cz: number, w: number, d: number, mainHex: string, borderHex: string) => {
      const b = Math.min(0.16, w * 0.15, d * 0.15);
      const iw = Math.max(0.2, w - b * 2);
      const id = Math.max(0.2, d - b * 2);
      const y = OW_Y.INTERIOR_RUG - 0.013; // 0.019 -> bottom 0.006, top 0.032
      const h = 0.026;
      flat.box(cx, y, cz, iw, h, id, mainHex);
      flat.box(cx, y, cz - (id + b) * 0.5, w, h, b, borderHex);
      flat.box(cx, y, cz + (id + b) * 0.5, w, h, b, borderHex);
      flat.box(cx - (iw + b) * 0.5, y, cz, b, h, id, borderHex);
      flat.box(cx + (iw + b) * 0.5, y, cz, b, h, id, borderHex);
    };

    const addSteamAt = (x: number, y: number, z: number) => {
      for (let i = 0; i < 3; i += 1) {
        const rGeo = new THREE.RingGeometry(0.08, 0.18, 12);
        ownedGeos.push(rGeo);
        const rMat = new THREE.MeshBasicMaterial({
          color: '#FFFFFF',
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        ownedMats.push(rMat);
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, y + i * 0.22, z);
        ring.userData.baseY = y;
        group.add(ring);
        steamRings.push(ring);
      }
    };

    const addWallPlaque = (
      main: string,
      sub: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      bg: string,
      border: string,
      text: string,
      rotY = 0,
    ) => {
      const pMat = createInteriorLabelMaterial(main, sub, bg, border, text, ownedTex, ownedMats);
      const pGeo = new THREE.PlaneGeometry(w, h);
      ownedGeos.push(pGeo);
      const pMesh = new THREE.Mesh(pGeo, pMat);
      pMesh.position.set(x, y, z);
      pMesh.rotation.y = rotY;
      group.add(pMesh);
    };

    const addPottedPlant = (x: number, z: number) => {
      v.box(x, 0.22, z, 0.44, 0.44, 0.44, '#8A4E34');
      v.box(x, 0.46, z, 0.48, 0.06, 0.48, '#A66244');
      v.cyl(x, 0.46, 0.95, z, 0.06, KYOTO.woodDark, 6);
      v.box(x, 1.12, z, 0.62, 0.42, 0.62, '#3D7E4E');
      v.box(x + 0.14, 1.38, z - 0.08, 0.44, 0.3, 0.44, '#569A64');
      safeAddBoxCollider(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
    };

    const addChair = (x: number, z: number, facing: 'n' | 's' | 'e' | 'w', seatHex: string = KYOTO.wood) => {
      v.box(x, 0.46, z, 0.46, 0.07, 0.46, seatHex);
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.18, 0.18]) {
          v.box(x + lx, 0.22, z + lz, 0.06, 0.44, 0.06, KYOTO.woodDark);
        }
      }
      const bx = facing === 'e' ? -0.2 : facing === 'w' ? 0.2 : 0;
      const bz = facing === 's' ? -0.2 : facing === 'n' ? 0.2 : 0;
      const bw = facing === 'n' || facing === 's' ? 0.46 : 0.07;
      const bd = facing === 'e' || facing === 'w' ? 0.46 : 0.07;
      v.box(x + bx, 0.72, z + bz, bw, 0.48, bd, seatHex);
    };

    // -------------------- ALL 14 ARCHETYPES --------------------
    if (arch === 'apartment') {
      if (floor === 1) {
        // 1F Lobby, Mailboxes, Getabako Shoe Rack, Notice Board
        addRug(0, 0.6, 3.6, 2.4, '#3D648A', '#F0B44C');
        // Wall of brass apartment mailboxes on West wall
        v.box(-5.35, 1.25, -1.6, 0.42, 1.5, 2.4, '#5A4A3E');
        for (let r = 0; r < 3; r += 1) {
          for (let c = 0; c < 4; c += 1) {
            v.box(-5.11, 0.8 + r * 0.42, -2.45 + c * 0.56, 0.06, 0.3, 0.44, '#C9A258');
          }
        }
        safeAddBoxCollider(-5.65, -5.0, -2.9, -0.3);
        // Reception / parcel shelf on North wall
        v.box(0, 0.5, -4.1, 3.2, 1.0, 0.85, KYOTO.wood);
        v.box(0, 1.04, -4.1, 3.3, 0.08, 0.92, KYOTO.woodLight);
        v.box(-0.9, 1.26, -4.1, 0.52, 0.36, 0.42, '#C89E6A'); // parcel box
        safeAddBoxCollider(-1.7, 1.7, -4.6, -3.55);
        addWallPlaque(building.nameMy, '1F LOBBY & MAILBOXES', 0, 2.2, -ROOM_HALF_D + 0.08, 2.4, 0.72, '#1F2A3E', '#F0B44C', '#FAF4E8');
        addPottedPlant(-4.6, 1.3);
      } else if (floor === 2) {
        // 2F Aung's 3 AM Study Room: Bed, Study Desk + Glowing Laptop + Bookshelf + Calendar!
        addRug(-0.2, 0.5, 3.4, 2.4, '#4B7299', '#D9C8A9');
        // Bed along West wall
        v.box(-4.35, 0.28, -2.6, 2.2, 0.46, 1.4, KYOTO.woodDark);
        v.box(-4.35, 0.58, -2.6, 2.08, 0.22, 1.3, '#FAF5EC');
        v.box(-4.05, 0.64, -2.6, 1.45, 0.16, 1.28, '#2F5480'); // navy duvet
        v.box(-5.05, 0.72, -2.6, 0.46, 0.16, 0.74, '#F5F0E6'); // pillow
        safeAddBoxCollider(-5.55, -3.15, -3.4, -1.8);
        // Study Desk at North wall (behind Aung's spot)
        v.box(-0.6, 0.4, -4.05, 2.4, 0.8, 0.95, KYOTO.wood);
        v.box(-0.6, 0.83, -4.05, 2.5, 0.07, 1.02, KYOTO.woodLight);
        // Glowing Laptop + SSW Open Textbook + Mug + Desk Lamp!
        v.box(-0.75, 0.9, -4.12, 0.62, 0.04, 0.42, '#2B3242');
        glow.box(-0.75, 1.1, -4.3, 0.6, 0.36, 0.04, '#88D4FF');
        v.box(0.05, 0.9, -4.02, 0.44, 0.07, 0.32, '#EFE6D4');
        v.box(-1.45, 1.0, -4.15, 0.14, 0.32, 0.14, '#E8C56B');
        glow.box(-1.45, 1.24, -4.15, 0.24, 0.18, 0.24, '#FFE6A0');
        safeAddBoxCollider(-1.95, 0.75, -4.65, -3.45);
        // Tall SSW Bookshelf
        v.box(2.05, 1.1, -4.25, 1.35, 2.2, 0.56, KYOTO.woodDark);
        const bookCols = ['#C7463E', '#3578B0', '#2E9E72', '#E0A440', '#6E5296'];
        for (let shelf = 0; shelf < 4; shelf += 1) {
          for (let bk = 0; bk < 6; bk += 1) {
            v.box(1.52 + bk * 0.2, 0.42 + shelf * 0.48, -4.16, 0.14, 0.34, 0.26, bookCols[(shelf + bk) % bookCols.length]);
          }
        }
        safeAddBoxCollider(1.3, 2.8, -4.65, -3.85);
        addWallPlaque('မနက် ၃ နာရီ စာကျက်ဇယား', 'SSW EXAM COUNTDOWN', -0.6, 2.15, -ROOM_HALF_D + 0.08, 2.1, 0.72, '#1A2438', '#4FA8D8', '#F6FAFF');
      } else {
        // 3F Rooftop Laundry Terrace & Kanji Study Nook
        addRug(-0.8, 0.4, 3.6, 2.5, '#5E7C6B', '#D4C6A8');
        // Washing Machine on West wall
        v.box(-4.85, 0.55, -2.8, 0.9, 1.1, 0.85, '#EAECEF');
        v.box(-4.85, 0.55, -2.35, 0.48, 0.48, 0.06, '#394D64');
        safeAddBoxCollider(-5.4, -4.3, -3.35, -2.25);
        // Clothesline poles & hanging bright shirts!
        v.cyl(-4.4, 0, 2.1, -0.5, 0.05, '#5C6470', 6);
        v.cyl(-0.6, 0, 2.1, -0.5, 0.05, '#5C6470', 6);
        v.box(-2.5, 2.04, -0.5, 3.8, 0.03, 0.03, '#D0D6DE');
        const shirtCols = ['#4682C2', '#E8685C', '#FAF5EC', '#38B288'];
        shirtCols.forEach((col, i) => {
          v.box(-3.6 + i * 0.76, 1.66, -0.5, 0.48, 0.62, 0.06, col);
        });
        // Study bench & Kanji whiteboard
        v.box(0.5, 0.4, -3.85, 2.2, 0.08, 0.75, KYOTO.woodLight);
        v.box(-0.4, 0.2, -3.85, 0.12, 0.4, 0.65, KYOTO.woodDark);
        v.box(1.4, 0.2, -3.85, 0.12, 0.4, 0.65, KYOTO.woodDark);
        safeAddBoxCollider(-0.7, 1.7, -4.3, -3.4);
        addWallPlaque('ခေါင်မိုးထပ် ကန်ဂျီလေ့ကျင့်ခန်း', '3F ROOFTOP KANJI TERRACE', 0.5, 2.05, -ROOM_HALF_D + 0.08, 2.5, 0.72, '#22283A', '#F0B44C', '#FAF4E8');
      }
    } else if (arch === 'traditional_home') {
      if (floor === 1) {
        // 1F Tatami Living Room: Chabudai tea table, zabuton cushions, tokonoma scroll alcove
        addRug(0, 0.2, 4.4, 3.2, '#A7B574', '#334C3A');
        // Low Chabudai wooden tea table
        v.box(0, 0.36, 0.2, 1.75, 0.09, 1.25, '#7A4929');
        for (const lx of [-0.72, 0.72]) {
          for (const lz of [-0.48, 0.48]) {
            v.box(lx, 0.18, 0.2 + lz, 0.09, 0.34, 0.09, KYOTO.woodDark);
          }
        }
        // Ceramic teapot + 2 matcha cups
        v.cyl(0.15, 0.41, 0.62, 0.2, 0.14, '#364A42', 10);
        v.cyl(-0.25, 0.41, 0.52, 0.08, 0.07, '#E8DFCC', 8);
        v.cyl(-0.18, 0.41, 0.52, 0.38, 0.07, '#E8DFCC', 8);
        addSteamAt(0.15, 0.68, 0.2);
        // 4 Zabuton cushions around table
        v.box(-1.25, 0.08, 0.2, 0.56, 0.09, 0.56, '#A63A38');
        v.box(1.25, 0.08, 0.2, 0.56, 0.09, 0.56, '#A63A38');
        v.box(0, 0.08, 1.15, 0.56, 0.09, 0.56, '#3B5D7A');
        safeAddBoxCollider(-0.95, 0.95, -0.5, 0.9);
        // Tokonoma alcove at North wall
        v.box(0.5, 0.12, -4.15, 3.4, 0.24, 0.95, KYOTO.woodDark);
        v.cyl(1.65, 0.24, 0.74, -4.1, 0.15, '#30544C', 10);
        v.box(1.65, 0.92, -4.1, 0.38, 0.32, 0.32, KYOTO.sakura);
        addWallPlaque('和敬清寂', 'HARMONY & RESPECT', 0.4, 2.05, -ROOM_HALF_D + 0.08, 1.1, 1.55, '#F5ECD8', '#6B4226', '#241B18');
        safeAddBoxCollider(-1.25, 2.25, -4.65, -3.6);
      } else {
        // 2F/3F Futon Bedroom + Tansu Chest + Andon Lamp + Byobu Folding Screen
        addRug(-0.4, -0.3, 4.2, 3.0, '#A5B272', '#354F3C');
        // Plush Japanese Futon
        v.box(-2.4, 0.12, -1.8, 1.65, 0.16, 2.25, '#F5EFE4');
        v.box(-2.4, 0.22, -1.55, 1.58, 0.12, 1.55, floor >= 3 ? '#B23E38' : '#3E5F8A');
        v.box(-2.4, 0.26, -2.65, 0.68, 0.14, 0.36, '#FAF6EE');
        safeAddBoxCollider(-3.3, -1.5, -3.0, -0.6);
        // Tansu Wooden Chest of Drawers
        v.box(1.4, 0.78, -4.1, 1.85, 1.56, 0.75, '#683E24');
        for (let d = 0; d < 3; d += 1) {
          v.box(1.4, 0.34 + d * 0.46, -3.7, 1.58, 0.34, 0.06, '#875332');
          v.box(1.4, 0.34 + d * 0.46, -3.65, 0.22, 0.06, 0.05, '#221C1A');
        }
        safeAddBoxCollider(0.4, 2.4, -4.55, -3.65);
        // Glowing Andon Floor Lamp
        v.box(-0.7, 0.45, -3.85, 0.34, 0.88, 0.34, KYOTO.woodDark);
        glow.box(-0.7, 0.52, -3.85, 0.28, 0.62, 0.28, KYOTO.shojiGlow);
        // Golden Byobu Folding Screen along West wall
        v.box(-5.2, 0.95, 0.2, 0.12, 1.85, 2.2, '#E6C26A');
        v.box(-5.15, 0.95, 0.2, 0.04, 1.72, 2.04, '#F5DFA2');
      }
    } else if (arch === 'konbini') {
      // Bright 24h Konbini: Checkout Register, Hot Food Case, 3 Stocked Aisles, Cold Drink Coolers!
      // Checkout Counter & Register (North-Center, cleanly in front of clerk at z=-2.5!)
      v.box(0, 0.5, -1.55, 3.8, 1.0, 0.72, '#F2EEE6');
      v.box(0, 1.04, -1.55, 3.9, 0.08, 0.78, '#28A87E');
      // POS Monitor + Nikuman Hot Food Case
      v.box(-0.9, 1.32, -1.55, 0.52, 0.44, 0.32, '#28303E');
      glow.box(-0.9, 1.34, -1.38, 0.42, 0.28, 0.03, '#7CE0FF');
      v.box(1.05, 1.34, -1.55, 0.85, 0.52, 0.5, '#E8A844');
      glow.box(1.05, 1.34, -1.28, 0.72, 0.38, 0.04, '#FFE29A');
      safeAddBoxCollider(-1.95, 1.95, -1.95, -1.15);

      // Cold Drink Refrigerated Cooler Wall along West wall
      v.box(-5.25, 1.15, -0.5, 0.75, 2.25, 4.6, '#2E3A4A');
      glow.box(-4.84, 1.25, -0.5, 0.06, 1.72, 4.2, '#C8F4FF');
      const drinkCols = ['#E84A4A', '#3BA8E0', '#38B872', '#F0B840', '#965CE0'];
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          v.box(-4.95, 0.55 + r * 0.42, -2.35 + c * 0.52, 0.2, 0.26, 0.26, drinkCols[(r + c) % drinkCols.length]);
        }
      }
      safeAddBoxCollider(-5.68, -4.8, -2.9, 1.9);

      // 2 Stocked Shopping Gondola Aisles (South-West & East-Center)
      const shelfColors = ['#F27A4A', '#56B882', '#F0C44A', '#5C8CE0', '#E86C88'];
      for (const gx of [-2.4, 2.55]) {
        v.box(gx, 0.72, 1.15, 0.82, 1.44, 2.55, '#EAE6DC');
        v.box(gx, 1.48, 1.15, 0.88, 0.09, 2.6, '#E87A35');
        for (let s = 0; s < 3; s += 1) {
          for (let k = 0; k < 5; k += 1) {
            const col = shelfColors[(s + k + (gx > 0 ? 2 : 0)) % shelfColors.length];
            v.box(gx + 0.36, 0.42 + s * 0.38, 0.15 + k * 0.48, 0.18, 0.24, 0.3, col);
            v.box(gx - 0.36, 0.42 + s * 0.38, 0.15 + k * 0.48, 0.18, 0.24, 0.3, col);
          }
        }
        safeAddBoxCollider(gx - 0.5, gx + 0.5, -0.22, 2.52);
      }

      addWallPlaque('၂၄ နာရီ Konbini', '24H CONVENIENCE STORE', 0, 2.55, -ROOM_HALF_D + 0.08, 3.2, 0.72, '#1A3E36', '#28C295', '#FFFFFF');
    } else if (arch === 'tea_house') {
      // Burmese-Kyoto Tea House: Tea Counter + Steaming Kettle + Wood Tea Tables + Hanging Lanterns
      addRug(0, 0.65, 4.4, 2.9, '#9C4838', '#E8B852');
      if (floor === 1) {
        // Tea Bar Counter (cleanly in front of U Ba / Tea Master at z = -2.4)
        v.box(0, 0.5, -1.5, 4.2, 1.0, 0.75, '#6B4226');
        v.box(0, 1.04, -1.5, 4.32, 0.08, 0.84, '#A87042');
        // Steaming copper tea kettle + tea canisters
        v.cyl(-0.85, 1.08, 1.46, -1.5, 0.2, '#C87838', 10);
        addSteamAt(-0.85, 1.54, -1.5);
        for (let c = 0; c < 4; c += 1) {
          v.cyl(0.45 + c * 0.36, 1.08, 1.38, -1.52, 0.1, c % 2 === 0 ? '#2E6E52' : '#B84238', 8);
        }
        safeAddBoxCollider(-2.15, 2.15, -1.95, -1.08);
        // 2 Burmese-Kyoto Wood Tea Tables + Stools
        for (const tx of [-2.55, 1.95]) {
          v.box(tx, 0.74, 1.2, 1.3, 0.09, 1.05, '#9A633A');
          v.box(tx, 0.36, 1.2, 0.22, 0.72, 0.22, '#5E381E');
          v.cyl(tx, 0.79, 0.92, 1.2, 0.11, '#E8DFCE', 8);
          addChair(tx - 0.88, 1.2, 'e', '#7C4B2B');
          addChair(tx + 0.88, 1.2, 'w', '#7C4B2B');
          safeAddBoxCollider(tx - 0.72, tx + 0.72, 0.62, 1.78);
        }
        addWallPlaque(building.nameMy, 'LAPYET YAY & MATCHA', 0, 2.55, -ROOM_HALF_D + 0.08, 2.8, 0.72, '#2B1B14', '#F0B44C', '#FFF5E0');
      } else {
        // 2F Balcony Lounge
        for (const lx of [-2.4, 1.4]) {
          v.box(lx, 0.42, -0.6, 1.55, 0.1, 1.05, '#8A5430');
          v.box(lx - 0.6, 0.2, -0.6, 0.12, 0.4, 0.8, '#54321C');
          v.box(lx + 0.6, 0.2, -0.6, 0.12, 0.4, 0.8, '#54321C');
          v.box(lx, 0.12, 0.25, 0.6, 0.12, 0.6, '#C85240');
          v.box(lx, 0.12, -1.45, 0.6, 0.12, 0.6, '#3B6A58');
          safeAddBoxCollider(lx - 0.82, lx + 0.82, -1.15, -0.05);
        }
        addPottedPlant(-4.6, -3.5);
        addWallPlaque('၂ ထပ် မြစ်ကမ်းကြည့် နားနေခန်း', '2F SCENIC TEA LOUNGE', 0, 2.45, -ROOM_HALF_D + 0.08, 2.8, 0.68, '#261A14', '#E8A846', '#FFF5DF');
      }
    } else if (arch === 'clinic') {
      // Clinic / Pharmacy / Rehab Studio: Reception, Exam Bed, Vital Monitor, Medicine Cabinet
      if (floor === 1) {
        // Reception Desk (East-North)
        v.box(0.7, 0.5, -1.45, 2.8, 1.0, 0.72, '#F4F8F7');
        v.box(0.7, 1.04, -1.45, 2.9, 0.08, 0.78, '#35A7B8');
        v.box(0.1, 1.28, -1.45, 0.48, 0.36, 0.16, '#263442');
        glow.box(0.1, 1.3, -1.36, 0.4, 0.26, 0.03, '#72F0C8');
        safeAddBoxCollider(-0.75, 2.15, -1.88, -1.05);
        // Medical Exam Bed along West wall
        v.box(-4.2, 0.46, -1.4, 2.1, 0.24, 1.05, '#D8EAE8');
        v.box(-4.2, 0.62, -1.4, 2.02, 0.12, 0.98, '#FAFDFC');
        v.box(-5.0, 0.72, -1.4, 0.36, 0.12, 0.68, '#A6D6DE');
        for (const bx of [-5.0, -3.4]) {
          for (const bz of [-1.8, -1.0]) {
            v.box(bx, 0.22, bz, 0.08, 0.44, 0.08, '#80949E');
          }
        }
        // Vital Signs Monitor Tower beside exam bed!
        v.box(-2.85, 0.72, -2.25, 0.48, 1.42, 0.44, '#DDE6E8');
        glow.box(-2.85, 1.18, -2.01, 0.38, 0.28, 0.04, '#36E88A');
        safeAddBoxCollider(-5.35, -2.55, -2.55, -0.82);
        // Medicine Cabinet on North-West
        v.box(-3.9, 1.1, -4.25, 1.75, 2.2, 0.62, '#E6F0EE');
        glow.box(-3.9, 1.45, -3.92, 1.42, 1.05, 0.04, '#D6F6F2');
        safeAddBoxCollider(-4.85, -2.95, -4.65, -3.85);
        // Waiting Bench near South-West
        v.box(-2.6, 0.44, 1.6, 1.9, 0.1, 0.56, '#35A7B8');
        v.box(-3.3, 0.22, 1.6, 0.12, 0.44, 0.48, '#7A8C94');
        v.box(-1.9, 0.22, 1.6, 0.12, 0.44, 0.48, '#7A8C94');
        safeAddBoxCollider(-3.6, -1.6, 1.28, 1.92);
        addWallPlaque(building.nameMy, 'VITAL SIGNS & MEDICAL CARE', 0, 2.55, -ROOM_HALF_D + 0.08, 2.8, 0.72, '#F4FAF9', '#2A8C96', '#16383C');
      } else {
        // 2F Consultation & Infection Control Room
        v.box(-1.6, 0.42, -3.4, 2.2, 0.84, 0.9, '#EBF3F2');
        v.box(-1.6, 0.87, -3.4, 2.3, 0.06, 0.96, '#35A7B8');
        safeAddBoxCollider(-2.8, -0.4, -3.95, -2.85);
        // PPE Infection Control Cart + Handwash Station
        v.box(1.75, 0.55, -2.5, 1.1, 1.08, 0.65, '#FFFFFF');
        v.box(1.5, 1.2, -2.5, 0.36, 0.22, 0.34, '#4FA8D8'); // glove box
        v.box(2.0, 1.2, -2.5, 0.24, 0.28, 0.24, '#28C295'); // alcohol sanitizer
        safeAddBoxCollider(1.15, 2.35, -2.9, -2.1);
        addWallPlaque('ပိုးမွှားကာကွယ်ရေးနှင့် 5R စစ်ဆေးမှု', 'INFECTION CONTROL & 5R', 0, 2.45, -ROOM_HALF_D + 0.08, 3.0, 0.72, '#F2FAF8', '#28A884', '#163A32');
      }
    } else if (arch === 'nursing_home') {
      // Continuous safety wooden wall handrails on ALL nursing home floors!
      v.box(0, 0.92, -ROOM_HALF_D + 0.14, ROOM_HALF_W * 1.85, 0.08, 0.08, KYOTO.wood);
      v.box(-ROOM_HALF_W + 0.14, 0.92, 0, 0.08, 0.08, ROOM_HALF_D * 1.8, KYOTO.wood);

      if (floor === 1) {
        // 1F Bright Dining & Reception Hall
        addRug(0, 0.4, 4.6, 3.2, '#D9C8A6', '#4FA8D8');
        v.box(-2.0, 0.5, -3.6, 2.6, 1.0, 0.75, '#EFE9DC');
        v.box(-2.0, 1.04, -3.6, 2.7, 0.08, 0.82, '#4FA8D8');
        safeAddBoxCollider(-3.35, -0.65, -4.05, -3.15);
        // 2 Elder Dining Tables with accessible spacing
        for (const [tx, tz] of [
          [-2.2, 0.9],
          [1.6, 0.9],
        ]) {
          v.cyl(tx, 0.72, 0.8, tz, 0.78, KYOTO.woodLight, 14);
          v.cyl(tx, 0, 0.72, tz, 0.14, KYOTO.woodDark, 8);
          addChair(tx - 0.95, tz, 'e', '#4FA8D8');
          addChair(tx + 0.95, tz, 'w', '#4FA8D8');
          safeAddBoxCollider(tx - 0.82, tx + 0.82, tz - 0.82, tz + 0.82);
        }
        addWallPlaque('၁ ထပ် ထမင်းစားခန်းမနှင့် ဧည့်ကြို', '1F NURSING DINING & RECEPTION', 0, 2.55, -ROOM_HALF_D + 0.08, 3.2, 0.72, '#F4F8FA', '#4FA8D8', '#1C3548');
      } else if (floor === 2) {
        // 2F Dementia & Mobility Care Ward: 2 Care Beds + Wheelchair + Orientation Calendar!
        for (const bx of [-3.7, 1.95]) {
          v.box(bx, 0.36, -0.4, 2.1, 0.3, 1.15, '#D4DFDF');
          v.box(bx, 0.58, -0.4, 2.02, 0.18, 1.08, '#FBF9F4');
          v.box(bx + 0.22, 0.66, -0.4, 1.42, 0.12, 1.06, '#6CA6D4'); // care blanket
          // Side safety rails
          v.box(bx, 0.82, 0.14, 1.25, 0.07, 0.05, '#B6C4CA');
          v.box(bx, 0.82, -0.94, 1.25, 0.07, 0.05, '#B6C4CA');
          safeAddBoxCollider(bx - 1.12, bx + 1.12, -1.05, 0.25);
        }
        // Parked Blocky Wheelchair near center-west
        v.box(-1.6, 0.48, 1.45, 0.62, 0.08, 0.58, '#2C3D52');
        v.box(-1.6, 0.82, 1.16, 0.62, 0.62, 0.08, '#2C3D52');
        v.cyl(-1.95, 0.04, 0.62, 1.45, 0.28, '#3B424E', 10);
        v.cyl(-1.25, 0.04, 0.62, 1.45, 0.28, '#3B424E', 10);
        safeAddBoxCollider(-2.08, -1.12, 1.05, 1.85);
        addWallPlaque('၂ ထပ် မှတ်ဉာဏ်နှင့် ရွေ့လျားစောင့်ရှောက်ဆောင်', '2F DEMENTIA & DAKKEN-CHAKKAN WARD', 0, 2.55, -ROOM_HALF_D + 0.08, 3.4, 0.72, '#F4F8FA', '#3D8CC4', '#1A3044');
      } else {
        // 3F Nurse Station & Rehab Parallel Bars!
        v.box(1.5, 0.5, -3.55, 2.8, 1.0, 0.75, '#EEF3F5');
        v.box(1.5, 1.04, -3.55, 2.9, 0.08, 0.82, '#28C295');
        glow.box(1.2, 1.32, -3.45, 0.45, 0.3, 0.04, '#66F0BE');
        safeAddBoxCollider(0.05, 2.95, -4.0, -3.1);
        // Rehab Parallel Walking Bars on West side!
        addRug(-3.0, 0.2, 3.4, 1.4, '#5A9A84', '#2F6654');
        for (const pz of [-0.42, 0.82]) {
          v.box(-3.0, 0.92, pz, 3.1, 0.07, 0.07, '#D4DCE4');
          for (const px of [-4.4, -3.0, -1.6]) {
            v.box(px, 0.46, pz, 0.08, 0.92, 0.08, '#6B7A88');
          }
        }
        safeAddBoxCollider(-4.55, -1.45, -0.52, -0.32);
        safeAddBoxCollider(-4.55, -1.45, 0.72, 0.92);
        addWallPlaque('၃ ထပ် သူနာပြုဌာနနှင့် REHAB', '3F NURSE STATION & REHAB GYM', 0, 2.55, -ROOM_HALF_D + 0.08, 3.2, 0.72, '#F2FAF8', '#28C295', '#173A32');
      }
    } else if (arch === 'ramen_shop') {
      if (floor === 1) {
        // 1F Steaming Ramen Counter + 5 Red Stools + HACCP Chart + Bleach Sanitation Sink!
        v.box(-0.3, 0.52, -1.35, 5.2, 1.04, 0.78, '#543522');
        v.box(-0.3, 1.08, -1.35, 5.34, 0.09, 0.88, '#A66F42');
        // Steaming broth pots behind counter
        for (const px of [-1.8, 1.2]) {
          v.cyl(px, 0.92, 1.45, -3.55, 0.32, '#B6BEC8', 12);
          addSteamAt(px, 1.54, -3.55);
        }
        // Stainless 2-basin HACCP sanitation & bleach sink (West wall)
        v.box(-4.85, 0.5, -2.5, 1.0, 1.0, 2.2, '#C0CAD4');
        v.box(-4.85, 1.02, -2.1, 0.65, 0.08, 0.75, '#788898');
        v.box(-4.85, 1.02, -3.0, 0.65, 0.08, 0.75, '#788898');
        v.box(-4.85, 1.18, -1.55, 0.2, 0.32, 0.2, '#FAF548'); // sodium hypochlorite bleach bottle
        safeAddBoxCollider(-5.45, -4.25, -3.7, -1.3);
        // 5 Iconic Red Counter Stools in front of counter
        for (let s = 0; s < 5; s += 1) {
          const sx = -2.3 + s * 1.0;
          v.cyl(sx, 0, 0.56, -0.58, 0.06, '#2B2B32', 8);
          v.cyl(sx, 0.56, 0.68, -0.58, 0.24, '#C83B35', 10);
        }
        safeAddBoxCollider(-2.95, 2.35, -1.8, -0.35);
        // Red kitchen Noren banners hanging above counter
        for (let n = 0; n < 4; n += 1) {
          v.box(-1.8 + n * 1.05, 2.55, -1.4, 0.86, 0.72, 0.05, '#B82E2A');
        }
        addWallPlaque('HACCP 10-60C အပူချိန်စစ်ဆေးဇယား', 'HACCP & NOROVIRUS 85C/90s', -0.3, 2.65, -ROOM_HALF_D + 0.08, 3.2, 0.72, '#1E1618', '#FF6B4A', '#FFF4E6');
      } else {
        // 2F Tatami Ramen Dining Hall
        addRug(-0.4, 0.2, 4.8, 3.4, '#9DAA6B', '#3A4F3C');
        for (const tx of [-2.0, 1.2]) {
          v.box(tx, 0.36, 0.2, 1.6, 0.09, 1.15, '#784828');
          v.box(tx - 0.6, 0.18, 0.2, 0.1, 0.34, 0.9, '#4D2C16');
          v.box(tx + 0.6, 0.18, 0.2, 0.1, 0.34, 0.9, '#4D2C16');
          v.box(tx, 0.08, 1.05, 0.54, 0.09, 0.54, '#C73B35');
          v.box(tx, 0.08, -0.65, 0.54, 0.09, 0.54, '#C73B35');
          safeAddBoxCollider(tx - 0.85, tx + 0.85, -0.45, 0.85);
        }
        addWallPlaque('၂ ထပ် တာတာမီစားသောက်ခန်း', '2F TATAMI DINING', 0, 2.5, -ROOM_HALF_D + 0.08, 2.6, 0.68, '#281B18', '#F0B44C', '#FFF5E0');
      }
    } else if (arch === 'izakaya_bakery') {
      const isBakery = building.id.includes('bakery');
      if (isBakery) {
        // Golden Bakery Glass Display Cases, Bread Racks & 2F Oven Prep
        v.box(0, 0.52, -1.3, 4.2, 1.04, 0.82, '#E8DCC6');
        glow.box(0, 1.18, -1.02, 3.9, 0.52, 0.36, '#FFE8B6');
        // Golden loaves & pastries inside display
        for (let b = 0; b < 6; b += 1) {
          v.box(-1.5 + b * 0.6, 1.12, -1.15, 0.36, 0.2, 0.28, b % 2 === 0 ? '#D48A3E' : '#C26C32');
        }
        safeAddBoxCollider(-2.15, 2.15, -1.78, -0.82);
        // Side bread rack
        v.box(-4.65, 0.95, 0.2, 0.85, 1.9, 2.6, '#7C4E2E');
        safeAddBoxCollider(-5.15, -4.15, -1.15, 1.55);
        addWallPlaque(building.nameMy, floor === 1 ? 'FRESH KYOTO BAKERY' : '2F OVEN & FIFO PREP', 0, 2.55, -ROOM_HALF_D + 0.08, 3.0, 0.72, '#2B1F16', '#E8B654', '#FFF7E6');
      } else {
        // Lantern Izakaya Pub Counter, Bottle Shelves & Wooden Booths
        addRug(0, 0.8, 4.4, 2.5, '#7A2E2A', '#F0A840');
        v.box(-0.3, 0.52, -1.25, 4.6, 1.04, 0.75, '#4A2E22');
        v.box(-0.3, 1.08, -1.25, 4.72, 0.08, 0.84, '#925B36');
        safeAddBoxCollider(-2.65, 2.05, -1.68, -0.82);
        // Back wall bottle & lantern display
        v.box(0, 1.4, -4.35, 4.2, 1.9, 0.45, '#38221A');
        for (let b = 0; b < 8; b += 1) {
          v.cyl(-1.75 + b * 0.5, 1.35, 1.72, -4.25, 0.06, b % 2 === 0 ? '#2E784E' : '#C88432', 6);
        }
        safeAddBoxCollider(-2.2, 2.2, -4.65, -4.0);
        // Wooden booth table on South-West
        v.box(-3.1, 0.74, 1.25, 1.5, 0.09, 1.0, '#784828');
        v.box(-3.1, 0.36, 1.25, 0.2, 0.72, 0.2, '#4A2C18');
        safeAddBoxCollider(-3.9, -2.3, 0.7, 1.8);
        addWallPlaque(building.nameMy, floor === 1 ? 'IZAKAYA COUNTER' : '2F BANQUET LOUNGE', 0, 2.55, -ROOM_HALF_D + 0.08, 2.9, 0.72, '#241514', '#F0A840', '#FFF4DE');
      }
    } else if (arch === 'corporate_hq') {
      if (floor === 1) {
        // 1F Grand Corporate Lobby
        addRug(0, 0.5, 4.8, 3.2, '#1F3452', '#F0B44C');
        v.box(0, 0.54, -2.2, 4.2, 1.08, 0.9, '#222F46');
        v.box(0, 1.12, -2.2, 4.34, 0.09, 0.98, '#D9A74A');
        safeAddBoxCollider(-2.2, 2.2, -2.72, -1.68);
        // Sleek waiting sofas on West
        v.box(-4.2, 0.38, 0.6, 0.95, 0.46, 2.6, '#2E3A4E');
        v.box(-4.6, 0.74, 0.6, 0.24, 0.65, 2.6, '#222B3B');
        safeAddBoxCollider(-4.78, -3.65, -0.75, 1.95);
        addPottedPlant(-4.5, -3.5);
        addPottedPlant(2.8, -3.5);
        addWallPlaque('KYOTO GRAND HQ', 'CORPORATE LOBBY  |  1F', 0, 2.55, -ROOM_HALF_D + 0.08, 3.4, 0.78, '#142034', '#F0B44C', '#FFFFFF');
      } else if (floor === 2) {
        // 2F Executive Interview Boardroom!
        addRug(0, 0.2, 5.2, 3.6, '#24354F', '#C89B42');
        // Long polished conference table (cleanly south of interviewer at z = -2.4)
        v.box(0, 0.76, -0.2, 4.4, 0.11, 1.85, '#59331E');
        v.box(-1.6, 0.36, -0.2, 0.24, 0.72, 1.2, '#361E12');
        v.box(1.6, 0.36, -0.2, 0.24, 0.72, 1.2, '#361E12');
        for (const cx of [-1.4, 0, 1.4]) {
          addChair(cx, 1.05, 'n', '#232B3A');
          addChair(cx, -1.45, 's', '#232B3A');
        }
        safeAddBoxCollider(-2.28, 2.28, -1.2, 0.85);
        addWallPlaque('SSW အင်တာဗျူး ဘုတ်အဖွဲ့ခန်းမ', '2F EXECUTIVE INTERVIEW BOARDROOM', 0, 2.55, -ROOM_HALF_D + 0.08, 3.6, 0.78, '#16243A', '#F0B44C', '#F8FAFF');
      } else if (floor === 3) {
        // 3F Staff Kitchen & Dishwashing Bay!
        v.box(-2.8, 0.5, -2.8, 3.0, 1.0, 1.0, '#C2CCD6'); // stainless prep table
        v.box(-2.8, 1.04, -2.8, 3.08, 0.06, 1.06, '#DCE4EC');
        safeAddBoxCollider(-4.38, -1.22, -3.35, -2.25);
        // Commercial Dishwasher Hood on West wall
        v.box(-4.8, 0.95, 0.3, 1.05, 1.9, 1.8, '#AEB8C4');
        glow.box(-4.26, 1.38, 0.3, 0.04, 0.22, 0.44, '#4AE89C');
        safeAddBoxCollider(-5.4, -4.2, -0.65, 1.25);
        // Staff break dining table
        v.box(1.1, 0.74, 0.8, 1.8, 0.09, 1.1, '#A47248');
        v.box(1.1, 0.36, 0.8, 0.2, 0.72, 0.2, '#3B424E');
        safeAddBoxCollider(0.15, 2.05, 0.2, 1.4);
        addWallPlaque('၃ ထပ် ဝန်ထမ်းမီးဖိုနှင့် ပန်းကန်ဆေးခန်း', '3F STAFF KITCHEN & DISHWASHING BAY', 0, 2.55, -ROOM_HALF_D + 0.08, 3.5, 0.72, '#1E2D3D', '#35B89A', '#F2FAFF');
      } else {
        // 4F MANAGER MOCHI SHIBA'S EXECUTIVE PENTHOUSE!!
        addRug(0, 0.35, 5.4, 3.8, '#7A2024', '#F0B44C');
        // Grand Walnut Executive Desk (0.86m top so seated Manager Mochi's suit, red tie & smiling face shine heroically above!)
        v.box(0, 0.4, -1.25, 3.4, 0.8, 1.1, '#4A2817');
        v.box(0, 0.83, -1.25, 3.58, 0.06, 1.22, '#6B3C22');
        v.box(0, 0.42, -0.68, 3.1, 0.66, 0.05, '#2E180E');
        // Crisp Golden MANAGER MOCHI Desk Nameplate prominently across front of desk (zero overlap with Mochi's tie/face!)
        addWallPlaque('MANAGER MOCHI', 'EXECUTIVE DIRECTOR', 0, 0.62, -0.635, 1.56, 0.38, '#1E1814', '#F0B44C', '#FFF4D2');
        // Raised Plush Red Leather Executive Boss Chair flush underneath & behind Manager Mochi ([0, 0.56, -2.35])!
        v.box(0, 0.05, -2.35, 0.74, 0.1, 0.74, '#343B48');
        v.cyl(0, 0.1, 0.44, -2.35, 0.11, '#586274', 8);
        v.box(0, 0.5, -2.35, 0.92, 0.12, 0.82, '#9E2424'); // seat top strictly at y = 0.56
        v.box(-0.44, 0.7, -2.35, 0.1, 0.28, 0.72, '#7D1B1B');
        v.box(0.44, 0.7, -2.35, 0.1, 0.28, 0.72, '#7D1B1B');
        v.box(-0.44, 0.86, -2.35, 0.12, 0.05, 0.74, KYOTO.gold);
        v.box(0.44, 0.86, -2.35, 0.12, 0.05, 0.74, KYOTO.gold);
        v.box(0, 1.18, -2.75, 0.92, 1.24, 0.16, '#9E2424'); // high executive backrest framing Mochi
        v.box(0, 1.82, -2.75, 0.96, 0.07, 0.18, KYOTO.gold);
        safeAddBoxCollider(-1.82, 1.82, -1.9, -0.6);
        // Gold Award Trophy Shelf on West wall
        v.box(-5.1, 1.1, -0.6, 0.7, 2.2, 2.6, '#3D2316');
        for (let t = 0; t < 4; t += 1) {
          v.cyl(-4.95, 1.32, 1.68, -1.4 + t * 0.62, 0.1, KYOTO.gold, 8);
        }
        safeAddBoxCollider(-5.5, -4.68, -1.95, 0.75);
      }
    } else if (arch === 'food_factory') {
      if (floor === 1) {
        // 1F Hygienic White-Tiled Food Line, Stainless Conveyor, CCP Temp Panel, Handwash Station
        v.box(-0.6, 0.48, 0.25, 5.4, 0.96, 1.05, '#BCC6D0');
        v.box(-0.6, 0.99, 0.25, 5.3, 0.06, 0.82, '#2B3644'); // conveyor belt
        for (let tr = 0; tr < 6; tr += 1) {
          v.box(-2.8 + tr * 0.88, 1.09, 0.25, 0.52, 0.14, 0.44, tr % 2 === 0 ? '#E87A4A' : '#3AB882');
        }
        safeAddBoxCollider(-3.35, 2.15, -0.35, 0.85);
        // CCP Temperature & Metal Detector Control Panel
        v.box(-4.85, 1.1, -2.5, 0.85, 2.1, 1.6, '#D2DCE2');
        glow.box(-4.38, 1.48, -2.5, 0.05, 0.68, 1.1, '#44EB9B');
        safeAddBoxCollider(-5.38, -4.35, -3.35, -1.65);
        // Handwash & Air-Shower Sanitizer Station
        v.box(2.2, 0.52, -3.75, 1.8, 1.04, 0.75, '#DCE6EC');
        safeAddBoxCollider(1.25, 3.15, -4.2, -3.3);
        addWallPlaque('HACCP CCP ထုတ်လုပ်ရေးလိုင်း', 'METAL DETECTOR & 5S HYGIENE', 0, 2.55, -ROOM_HALF_D + 0.08, 3.5, 0.72, '#EFF7F6', '#35B89A', '#133630');
      } else {
        // 2F Quality Control & 5S Lab
        v.box(-1.2, 0.5, -1.8, 3.6, 1.0, 1.05, '#D4E0E6');
        v.box(-2.1, 1.24, -1.8, 0.34, 0.42, 0.34, '#364A5E'); // microscope
        glow.box(-0.2, 1.22, -1.8, 0.55, 0.34, 0.12, '#6CE8C4'); // lab monitor
        safeAddBoxCollider(-3.05, 0.65, -2.4, -1.2);
        addWallPlaque('5S အရည်အသွေးဓာတ်ခွဲခန်း', '整理・整頓・清掃・清潔・躾', 0, 2.55, -ROOM_HALF_D + 0.08, 3.4, 0.72, '#EFF7F6', '#2E98A8', '#14333C');
      }
    } else if (arch === 'train_station') {
      if (floor === 1) {
        // 1F Automatic IC Ticket Gates, Route Map Board, Waiting Benches, Ticket Machine
        for (const gx of [-1.8, -0.4, 1.0]) {
          v.box(gx, 0.5, 0.3, 0.28, 1.0, 1.45, '#CBD4DF');
          glow.box(gx, 1.02, 0.95, 0.2, 0.05, 0.22, '#2CE896');
          v.box(gx + 0.34, 0.56, 0.3, 0.34, 0.52, 0.06, '#E05248'); // gate flap
          safeAddBoxCollider(gx - 0.18, gx + 0.18, -0.45, 1.05);
        }
        // Ticket Vending Machine along West wall
        v.box(-4.95, 1.05, -0.8, 0.82, 2.05, 1.85, '#33527A');
        glow.box(-4.51, 1.28, -0.8, 0.05, 0.72, 1.35, '#A8E4FF');
        safeAddBoxCollider(-5.42, -4.48, -1.78, 0.18);
        // Platform waiting bench
        v.box(-3.2, 0.44, 2.1, 2.0, 0.1, 0.58, '#4E94D4');
        safeAddBoxCollider(-4.25, -2.15, 1.75, 2.45);
        addWallPlaque(building.nameMy, 'KYOTO ROUTE MAP & TICKET GATES', 0, 2.45, -ROOM_HALF_D + 0.08, 3.6, 0.82, '#1A2D46', '#4E94D4', '#F4FAFF');
      } else {
        // 2F Station Master Control Office
        v.box(-0.5, 0.48, -2.4, 3.4, 0.96, 0.95, '#3A4A62');
        glow.box(-0.5, 1.24, -2.5, 1.6, 0.48, 0.12, '#88DCFF');
        safeAddBoxCollider(-2.25, 1.25, -2.92, -1.88);
        addWallPlaque('ဘူတာရုံမှူး ထိန်းချုပ်ခန်း', '2F STATION MASTER OFFICE', 0, 2.5, -ROOM_HALF_D + 0.08, 3.0, 0.72, '#1A2A42', '#F0B44C', '#F8FAFF');
      }
    } else if (arch === 'police_koban') {
      // 1F Duty Desk, Town Map Wall, Lost & Found Board | 2F Briefing Room
      v.box(-0.4, 0.5, -1.35, 3.6, 1.0, 0.75, '#D8DCE2');
      v.box(-0.4, 1.04, -1.35, 3.7, 0.08, 0.82, '#2B3A54');
      safeAddBoxCollider(-2.25, 1.45, -1.78, -0.92);
      // Lost & Found Shelf on West wall
      v.box(-4.95, 1.0, -0.6, 0.72, 2.0, 2.4, '#6E4B32');
      safeAddBoxCollider(-5.38, -4.52, -1.85, 0.65);
      addWallPlaque(
        floor === 1 ? building.nameMy : '၂ ထပ် စစ်ဆေးရေးနှင့် ညှိနှိုင်းခန်း',
        floor === 1 ? 'KOBAN DUTY DESK & TOWN MAP' : '2F BRIEFING & INSPECTION',
        0,
        2.45,
        -ROOM_HALF_D + 0.08,
        3.4,
        0.82,
        '#1A2438',
        '#E5534B',
        '#FFF8F6',
      );
    } else if (arch === 'pagoda_tower') {
      // Dramatic Crimson-Pillar Lantern Shrine Chambers growing grander 1F -> 5F!
      addRug(0, 0.25, 2.6, 6.2, '#A82624', '#F0B44C');
      // 4 Iconic Vermilion Lacquer Shrine Pillars
      for (const px of [-3.6, 2.8]) {
        for (const pz of [-2.8, 1.4]) {
          v.cyl(px, 0, WALL_H, pz, 0.26, '#C73B35', 10);
          v.box(px, 0.14, pz, 0.68, 0.28, 0.68, '#281B1E');
          v.box(px, WALL_H - 0.18, pz, 0.68, 0.22, 0.68, KYOTO.gold);
          safeAddBoxCollider(px - 0.36, px + 0.36, pz - 0.36, pz + 0.36);
        }
      }
      // Golden Banners & Floor Boss Altar / Podium (Grandest on 5F!)
      const podiumH = floor >= 5 ? 0.42 : 0.22;
      v.box(0, podiumH * 0.5, -3.55, floor >= 5 ? 4.4 : 3.2, podiumH, 1.55, '#541E1C');
      v.box(0, podiumH + 0.04, -3.55, floor >= 5 ? 4.5 : 3.3, 0.08, 1.62, KYOTO.gold);
      // Twin Glowing Golden Shrine Braziers
      for (const bx of [-1.85, 1.85]) {
        v.cyl(bx, 0, 0.92, -3.15, 0.2, '#2B2124', 8);
        glow.box(bx, 1.08, -3.15, 0.28, 0.28, 0.28, '#FFD266');
      }
      safeAddBoxCollider(-2.2, 2.2, -4.4, -3.05);
      addWallPlaque(
        floor === 5 ? '၅ ထပ် PROMETRIC မဟာဘော့စ်' : `${floor} ထပ် စေတီစမ်းသပ်ခန်း`,
        floor === 5 ? '5F GRANDMASTER BOSS SUMMIT' : `PAGODA CHAMBER ${floor}F`,
        0,
        2.5,
        -ROOM_HALF_D + 0.08,
        3.5,
        0.82,
        '#361214',
        '#F0B44C',
        '#FFF6DC',
      );
    } else {
      // 'library_dojo' — Tall Bookshelves + Study Tables OR Tatami Keigo Dojo!
      const isDojo = building.id.includes('dojo');
      if (isDojo) {
        addRug(-0.2, 0.2, 5.2, 4.2, '#A2B06F', '#2E4A38');
        // Grand Keigo Calligraphy Scroll Altar at North wall
        v.box(0, 0.28, -3.95, 3.2, 0.56, 0.95, KYOTO.woodDark);
        safeAddBoxCollider(-1.65, 1.65, -4.48, -3.45);
        // Practice Zazen Cushions
        for (const cx of [-2.0, 0, 2.0]) {
          v.box(cx, 0.08, 0.85, 0.62, 0.1, 0.62, '#2E4A78');
        }
        addWallPlaque('敬語道場', 'BAMBOO KEIGO DOJO', 0, 2.35, -ROOM_HALF_D + 0.08, 2.6, 0.82, '#F6EDD9', '#B37B24', '#221814');
      } else {
        addRug(-0.3, 0.5, 4.2, 2.8, '#2F5A54', '#E8B852');
        // 3 Tall Oak Bookshelves filled with colorful books!
        const bCols = ['#C7463E', '#3578B0', '#2E9E72', '#E0A440', '#7B54A4'];
        for (const bx of [-4.95, -2.55]) {
          v.box(bx, 1.15, -3.85, 1.8, 2.3, 0.62, '#5E3B22');
          for (let sh = 0; sh < 4; sh += 1) {
            for (let k = 0; k < 7; k += 1) {
              v.box(bx - 0.72 + k * 0.24, 0.42 + sh * 0.48, -3.72, 0.16, 0.34, 0.28, bCols[(sh + k) % bCols.length]);
            }
          }
          safeAddBoxCollider(bx - 0.95, bx + 0.95, -4.25, -3.45);
        }
        // Quiet Study Tables with Green Banker Lamps
        for (const tx of [-2.4, 1.25]) {
          v.box(tx, 0.74, 0.9, 1.65, 0.09, 1.0, '#8A5A36');
          v.box(tx - 0.65, 0.36, 0.9, 0.12, 0.72, 0.8, '#54351E');
          v.box(tx + 0.65, 0.36, 0.9, 0.12, 0.72, 0.8, '#54351E');
          glow.box(tx, 1.04, 0.9, 0.3, 0.2, 0.22, '#4AE09A'); // banker lamp
          addChair(tx, 1.65, 'n', '#5A3A24');
          safeAddBoxCollider(tx - 0.88, tx + 0.88, 0.35, 1.45);
        }
        addWallPlaque(building.nameMy, `FLOOR ${floor}F  |  KANJI & SSW ARCHIVE`, 0, 2.55, -ROOM_HALF_D + 0.08, 3.2, 0.72, '#1D2D2A', '#28C295', '#F4FAF8');
      }
    }

    const flatMesh = flat.mesh(this.toonKit, { outline: false });
    ownedGeos.push(flatMesh.geometry);
    flatMesh.receiveShadow = true;
    group.add(flatMesh);

    const solidMesh = v.mesh(this.toonKit, { outline: true, px: 1.35 });
    ownedGeos.push(solidMesh.geometry);
    solidMesh.receiveShadow = true;
    solidMesh.castShadow = true;
    group.add(solidMesh);

    const glowMesh = glow.mesh(this.toonKit, { outline: false, unlit: true });
    ownedGeos.push(glowMesh.geometry);
    group.add(glowMesh);
  }
}

export default InteriorEngine;
