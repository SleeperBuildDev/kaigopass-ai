// Dynamic Open-World Chunk Streamer, Pro Blockade Gatekeeper, Outdoor NPC Patrol AI,
// Fast-Travel Bus Stops & Sudden Live Pop-Up World Event Crowd Manager for KaigoPass AI.
// - True Dynamic Lazy Chunk Streaming via import('./towns/...') — ZERO chunks downloaded in Town 0!
// - Active Window: currentTown + immediate border neighbors only (disposes distant GPU memory!)
// - Free vs Pro Blockade Gatekeeper (Towns 0-1 FREE; Towns 2-5 PRO-ONLY with animated gates)
// - Sudden Live Pop-Up Events where 5-8 blocky NPCs visibly jog/gather & erupt in sakura celebration!
// - Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode.

import * as THREE from 'three';
import type { ToonKit } from '../components/kaigoVoxel';
import {
  TOWN_MAP,
  WORLD_PLAYABLE_BOUNDS,
  getTownAtPosition,
  getTownGroundY,
  isTownProOnly,
  type BlockyNpcAppearance,
  type BuildingDoorDef,
  type ColliderBox,
  type DiscoveryLandmarkDef,
  type OpenWorldTownId,
  type PopupEventDef,
  type ProBlockadeDef,
  type ProGateId,
  type TownBounds,
  type TownBuildResult,
  type TownId,
  type TownMeta,
  type WorldEdgeId,
  type WorldNpcDef,
} from './worldTypes';
import {
  QUALITY_PROFILES,
  type DeviceQualityProfile,
} from './deviceTier';
import {
  createWorldHorizonSystem,
  type WorldHorizonHandle,
} from './worldHorizon';
import { DISCOVERY_LANDMARKS } from './detailKit';
import { TOWN1_BOUTIQUE_POS, TOWN1_LEADERBOARD_POS } from './cosmeticsCatalog';
import type { LeaderboardEntry } from './leaderboardSeed';
import { updateTown1LeaderboardTower } from './town1Landmarks';
import {
  createBlockyWorldNpc,
  createWorldMaterials,
  type BlockyNpcPoseMode,
  type BlockyNpcRig,
  type WorldMaterialPack,
} from './worldMaterials';
import {
  PRO_BLOCKADES,
  getEventsForTown,
  getOutdoorNpcsForTown,
  getProBlockadeById,
  getProBlockadeForTown,
} from './worldContent';
import {
  playOpenWorldVoice,
  playOwCoinReward,
  playOwEventAlert,
  playOwGateBlocked,
  playOwGateUnlock,
  playOwTownArrival,
  preloadTownVoices,
} from './openWorldAudio';

// ============================================================================
// Public Snapshots & Callback Interfaces
// ============================================================================
export interface ActivePopupEventSnapshot {
  event: PopupEventDef;
  phase: 'gathering' | 'active' | 'celebrating';
  remainingSec: number;
  distanceToPlayer: number;
  gatheredCount: number;
  totalParticipants: number;
  playerInCircle: boolean;
}

export interface OpenWorldFrameState {
  currentTown: TownId;
  loadedTowns: OpenWorldTownId[];
  nearbyDoor: BuildingDoorDef | null;
  nearbyNpc: WorldNpcDef | null;
  nearbyBusStop: TownMeta | null;
  nearbyLandmark: DiscoveryLandmarkDef | null;
  nearBoutique: boolean;
  nearLeaderboard: boolean;
  activeEvent: ActivePopupEventSnapshot | null;
}

export interface OpenWorldManagerCallbacks {
  onTownChange?: (newTown: TownId, prevTown: TownId) => void;
  onLoadedTownsChange?: (loaded: OpenWorldTownId[]) => void;
  onTownChunkMounted?: (townId: OpenWorldTownId) => void;
  onNearbyDoorChange?: (door: BuildingDoorDef | null) => void;
  onNearbyNpcChange?: (npc: WorldNpcDef | null) => void;
  onNearbyBusStopChange?: (town: TownMeta | null) => void;
  onNearbyLandmarkChange?: (landmark: DiscoveryLandmarkDef | null) => void;
  onNearbyBoutiqueChange?: (near: boolean) => void;
  onNearbyLeaderboardChange?: (near: boolean) => void;
  onHitWorldBoundary?: (edge: WorldEdgeId) => void;
  onHitProBlockade?: (blockade: ProBlockadeDef) => void;
  onPopupEventStart?: (snapshot: ActivePopupEventSnapshot) => void;
  onPopupEventEnter?: (event: PopupEventDef) => void;
  onPopupEventEnd?: (event: PopupEventDef, passed: boolean) => void;
}

type TownBuildFn = (mats: WorldMaterialPack, toonKit: ToonKit) => TownBuildResult;

// ============================================================================
// Internal Runtime State Types
// ============================================================================
interface OutdoorNpcRuntime {
  def: WorldNpcDef;
  rig: BlockyNpcRig;
  homePos: THREE.Vector3;
  homeYaw: number;
  waypoints: ReadonlyArray<readonly [number, number]>;
  waypointIdx: number;
  waypointPause: number;
  celebrateTimer: number;
  eventTargetSlot: THREE.Vector3 | null;
  eventArrived: boolean;
  isTemporarySpectator: boolean;
}

interface LoadedTownEntry {
  townId: OpenWorldTownId;
  chunk: TownBuildResult;
  npcs: OutdoorNpcRuntime[];
}

interface CelebrationPetal {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  life: number;
  maxLife: number;
}

interface ActiveEventRuntime {
  event: PopupEventDef;
  phase: 'gathering' | 'active' | 'celebrating';
  elapsed: number;
  remainingSec: number;
  celebrationTimer: number;
  passed: boolean;
  modalTriggered: boolean;
  participants: OutdoorNpcRuntime[];
  tempSpectators: OutdoorNpcRuntime[];
  beaconGroup: THREE.Group;
  beaconRingMat: THREE.MeshBasicMaterial;
  beaconBeamMat: THREE.MeshBasicMaterial;
  beaconOwnedGeos: THREE.BufferGeometry[];
  beaconOwnedMats: THREE.Material[];
}

// ============================================================================
// Temporary Spectator Appearances (for rich 6-8 NPC Pop-Up Event Crowds!)
// ============================================================================
const SPECTATOR_TEMPLATES: readonly { nameMy: string; nameEn: string; accentHex: string; appearance: BlockyNpcAppearance }[] = [
  {
    nameMy: 'ရပ်ကွက်သား ကိုမင်း',
    nameEn: 'Neighbor Ko Min',
    accentHex: '#3D86C4',
    appearance: {
      kind: 'human',
      scale: 0.98,
      skinHex: '#E9BC94',
      hairHex: '#1F1B22',
      hairStyle: 'short',
      outfitStyle: 'longyi',
      topHex: '#EFE8DA',
      topAccentHex: '#3D86C4',
      bottomHex: '#2C5C4B',
      longyiPatternHex: '#E6B84C',
      shoeHex: '#5E3D28',
    },
  },
  {
    nameMy: 'ကျောင်းသူ Yui',
    nameEn: 'Student Yui',
    accentHex: '#E878A0',
    appearance: {
      kind: 'human',
      scale: 0.95,
      skinHex: '#F5CFB0',
      hairHex: '#281F26',
      hairStyle: 'ponytail',
      outfitStyle: 'student',
      topHex: '#2A3A58',
      topAccentHex: '#F2A2BA',
      bottomHex: '#313B52',
      shoeHex: '#6E4730',
      scarfHex: '#E85A68',
    },
  },
  {
    nameMy: 'ဆိုင်ဝန်ထမ်း Kenji',
    nameEn: 'Clerk Kenji',
    accentHex: '#28C295',
    appearance: {
      kind: 'human',
      scale: 1.0,
      skinHex: '#F0C5A2',
      hairHex: '#241D22',
      hairStyle: 'short',
      outfitStyle: 'konbini',
      topHex: '#FAF6EE',
      topAccentHex: '#28C295',
      bottomHex: '#2E3A4C',
      shoeHex: '#333642',
    },
  },
  {
    nameMy: 'မသူဇာ (SSW သင်တန်းသူ)',
    nameEn: 'Ma Thuzar (SSW Trainee)',
    accentHex: '#F0B44C',
    appearance: {
      kind: 'human',
      scale: 0.96,
      skinHex: '#E6B58E',
      hairHex: '#1C171E',
      hairStyle: 'bob',
      outfitStyle: 'casual',
      topHex: '#D86A54',
      topAccentHex: '#F5E8D0',
      bottomHex: '#2E3C56',
      shoeHex: '#EFEAE0',
      backpackHex: '#9C683E',
    },
  },
  {
    nameMy: 'အန်ကယ် Taro',
    nameEn: 'Uncle Taro',
    accentHex: '#8C6AB8',
    appearance: {
      kind: 'human',
      scale: 1.0,
      skinHex: '#ECC19E',
      hairHex: '#585560',
      hairStyle: 'short',
      outfitStyle: 'kimono',
      topHex: '#3C4F6E',
      topAccentHex: '#E8DEC8',
      bottomHex: '#2A364C',
      shoeHex: '#543A28',
      scarfHex: '#B87C38',
      mustache: true,
    },
  },
  {
    nameMy: 'သူနာပြုလေး Hana',
    nameEn: 'Nurse Hana',
    accentHex: '#4FA8D8',
    appearance: {
      kind: 'human',
      scale: 0.96,
      skinHex: '#F4CCA9',
      hairHex: '#2A2128',
      hairStyle: 'nurse_cap',
      outfitStyle: 'nurse',
      topHex: '#F6FAFA',
      topAccentHex: '#4FA8D8',
      bottomHex: '#DCE8EE',
      shoeHex: '#F5F7F9',
    },
  },
];

// ============================================================================
// Pure Static-Literal Dynamic Imports (Guarantees 5 Separate Lazy Vite Chunks!)
// ============================================================================
async function importTownBuilder(townId: OpenWorldTownId): Promise<TownBuildFn> {
  switch (townId) {
    case 'town1': {
      const m = await import('./towns/town1Riverside');
      return m.buildTown1Riverside ?? (m as unknown as { build: TownBuildFn }).build;
    }
    case 'town2': {
      const m = await import('./towns/town2NeonMarket');
      return m.buildTown2NeonMarket ?? (m as unknown as { build: TownBuildFn }).build;
    }
    case 'town3': {
      const m = await import('./towns/town3CareVillage');
      return m.buildTown3CareVillage ?? (m as unknown as { build: TownBuildFn }).build;
    }
    case 'town4': {
      const m = await import('./towns/town4DowntownHQ');
      return m.buildTown4DowntownHQ ?? (m as unknown as { build: TownBuildFn }).build;
    }
    case 'town5': {
      const m = await import('./towns/town5PagodaMountain');
      return m.buildTown5PagodaMountain ?? (m as unknown as { build: TownBuildFn }).build;
    }
  }
}

const ALL_OPEN_TOWNS: readonly OpenWorldTownId[] = ['town1', 'town2', 'town3', 'town4', 'town5'];

function distanceToBounds(px: number, pz: number, b: TownBounds): number {
  const dx = px < b.minX ? b.minX - px : px > b.maxX ? px - b.maxX : 0;
  const dz = pz < b.minZ ? b.minZ - pz : pz > b.maxZ ? pz - b.maxZ : 0;
  return Math.hypot(dx, dz);
}

// ============================================================================
// OpenWorldManager Class
// ============================================================================
export class OpenWorldManager {
  public readonly rootGroup: THREE.Group;
  public readonly mats: WorldMaterialPack;

  private readonly toonKit: ToonKit;
  private readonly callbacks: OpenWorldManagerCallbacks;
  private readonly ownsMats: boolean;
  private readonly horizon: WorldHorizonHandle;

  private loaded = new Map<OpenWorldTownId, LoadedTownEntry>();
  private loading = new Set<OpenWorldTownId>();
  private currentTown: TownId = 'town0';
  private isPro = false;
  private pausedForInterior = false;
  private disposed = false;

  // Device-Spec-Adaptive Streaming Profile
  private qualityProfile: DeviceQualityProfile = QUALITY_PROFILES.high;
  private preloadTimer = 0.42;
  private sortedTowns: Array<{ id: OpenWorldTownId; dist: number }> = ALL_OPEN_TOWNS.map((id) => ({
    id,
    dist: 0,
  }));
  private farTickAccum = 0;

  // Tracking & Debounce
  private talkingNpcId: string | null = null;
  private lastNearbyDoorId: string | null = null;
  private lastNearbyNpcId: string | null = null;
  private lastNearbyBusTown: TownId | null = null;
  private lastNearbyLandmarkId: string | null = null;
  private lastNearBoutique = false;
  private lastNearLeaderboard = false;
  private blockadeCooldowns = new Map<ProGateId, number>();
  private blockadeLatched = new Set<ProGateId>();
  private boundaryCooldowns = new Map<WorldEdgeId, number>();
  private lastPlayerX = 0;
  private lastPlayerZ = 0;

  // Sudden Pop-Up World Event Engine
  private activeEvent: ActiveEventRuntime | null = null;
  private nextEventCountdown = 18.0; // First live event fires ~18s after entering Town 1!
  private hasEnteredOpenWorld = false;
  private lastEventId: string | null = null;
  private celebrationPetals: CelebrationPetal[] = [];
  private sharedPetalGeo: THREE.BufferGeometry;

  constructor(
    toonKit: ToonKit,
    options?: {
      mats?: WorldMaterialPack;
      maxAnisotropy?: number;
      isPro?: boolean;
      qualityProfile?: DeviceQualityProfile;
      callbacks?: OpenWorldManagerCallbacks;
    },
  ) {
    this.toonKit = toonKit;
    this.callbacks = options?.callbacks ?? {};
    this.isPro = Boolean(options?.isPro);
    if (options?.qualityProfile) {
      this.qualityProfile = options.qualityProfile;
    }
    this.preloadTimer = Math.max(0.12, this.qualityProfile.preloadDelayMs / 1000);

    if (options?.mats) {
      this.mats = options.mats;
      this.ownsMats = false;
    } else {
      this.mats = createWorldMaterials(options?.maxAnisotropy ?? 4);
      this.ownsMats = true;
    }

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'KaigoPassOpenWorldRoot';

    // Continuing infinite horizon, 4 diegetic outer world barriers & distant town proxy LODs
    this.horizon = createWorldHorizonSystem(this.mats, this.toonKit);
    this.horizon.setInOpenWorld(false);
    this.rootGroup.add(this.horizon.group);

    // Lightweight reusable diamond petal geometry for event celebrations
    this.sharedPetalGeo = new THREE.BoxGeometry(0.14, 0.03, 0.11);
  }

  // ==========================================================================
  // Public Getters & State Setters
  // ==========================================================================
  public getLoadedTowns(): OpenWorldTownId[] {
    return Array.from(this.loaded.keys());
  }

  public getLoadingTowns(): OpenWorldTownId[] {
    return Array.from(this.loading.keys());
  }

  public getCurrentTown(): TownId {
    return this.currentTown;
  }

  public getCurrentTownMeta(): TownMeta {
    return TOWN_MAP[this.currentTown];
  }

  public getProStatus(): boolean {
    return this.isPro;
  }

  public setProStatus(isPro: boolean): void {
    const unlockedNow = !this.isPro && isPro;
    this.isPro = isPro;
    this.blockadeLatched.clear();
    this.blockadeCooldowns.clear();

    for (const entry of this.loaded.values()) {
      entry.chunk.blockadeGate?.setOpen(isPro);
      if (unlockedNow) {
        for (const npc of entry.npcs) {
          if (npc.def.proGateId) {
            npc.celebrateTimer = 3.8;
          }
        }
      }
    }

    if (unlockedNow) {
      playOwGateUnlock();
    }
  }

  public setQualityProfile(profile: DeviceQualityProfile): void {
    this.qualityProfile = profile;
    this.preloadTimer = Math.min(this.preloadTimer, Math.max(0.06, profile.preloadDelayMs / 1000));
    if (!this.disposed && !this.pausedForInterior) {
      this.updateStreamingWindow(this.lastPlayerX, this.lastPlayerZ, 0);
    }
  }

  public getQualityProfile(): DeviceQualityProfile {
    return this.qualityProfile;
  }

  public setPausedForInterior(paused: boolean): void {
    this.pausedForInterior = paused;
    this.rootGroup.visible = !paused;
    if (paused) {
      this.lastNearbyDoorId = null;
      this.lastNearbyNpcId = null;
      this.lastNearbyBusTown = null;
      this.lastNearbyLandmarkId = null;
      this.lastNearBoutique = false;
      this.lastNearLeaderboard = false;
    }
  }

  public updateLeaderboardEntries(entries: readonly LeaderboardEntry[]): void {
    updateTown1LeaderboardTower(entries);
  }

  public setTalkingNpc(npcId: string | null): void {
    this.talkingNpcId = npcId;
  }

  public getNpcPortrait(npcId: string): string | undefined {
    for (const entry of this.loaded.values()) {
      const hit = entry.npcs.find((n) => n.def.id === npcId);
      if (hit) return hit.rig.portraitDataUrl;
    }
    return undefined;
  }

  public getHitMeshes(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const entry of this.loaded.values()) {
      for (const npc of entry.npcs) {
        out.push(npc.rig.hitMesh);
      }
    }
    return out;
  }

  public getNpcPosition(npcId: string, out: THREE.Vector3): boolean {
    for (const entry of this.loaded.values()) {
      const hit = entry.npcs.find((n) => n.def.id === npcId);
      if (hit) {
        out.copy(hit.rig.root.position);
        return true;
      }
    }
    return false;
  }

  public getLoadedDoors(): BuildingDoorDef[] {
    const doors: BuildingDoorDef[] = [];
    for (const entry of this.loaded.values()) {
      doors.push(...entry.chunk.doors);
    }
    return doors;
  }

  public getLoadedOutdoorNpcs(): WorldNpcDef[] {
    const list: WorldNpcDef[] = [];
    for (const entry of this.loaded.values()) {
      for (const npc of entry.npcs) {
        list.push(npc.def);
      }
    }
    return list;
  }

  public getGroundY(x: number, z: number): number {
    const townId = getTownAtPosition(x, z);
    if (townId !== 'town0') {
      const entry = this.loaded.get(townId);
      if (entry?.chunk.getTerrainY) {
        return entry.chunk.getTerrainY(x, z);
      }
    }
    return getTownGroundY(townId, x, z);
  }

  // ==========================================================================
  // Dynamic Lazy Chunk Streaming & Bus Fast-Travel
  // ==========================================================================
  public async preloadTown(townId: OpenWorldTownId): Promise<void> {
    if (this.disposed || this.loaded.has(townId) || this.loading.has(townId)) {
      return;
    }
    this.loading.add(townId);
    try {
      const buildFn = await importTownBuilder(townId);
      if (this.disposed) return;

      const chunk = buildFn(this.mats, this.toonKit);
      if (this.disposed) {
        chunk.dispose();
        return;
      }

      chunk.blockadeGate?.setOpen(this.isPro);
      this.rootGroup.add(chunk.group);

      // Spawn all outdoor blocky NPCs belonging to this town
      const outdoorDefs = getOutdoorNpcsForTown(townId);
      const npcs: OutdoorNpcRuntime[] = [];
      for (const def of outdoorDefs) {
        if (def.location.kind !== 'outdoor') continue;
        const rig = createBlockyWorldNpc(def, this.toonKit);
        const [ox, , oz] = def.location.pos;
        const oy = chunk.getTerrainY ? chunk.getTerrainY(ox, oz) : getTownGroundY(townId, ox, oz);
        rig.root.position.set(ox, oy, oz);
        rig.root.rotation.y = def.location.homeYaw;
        rig.setBeaconVisible(true, def.questId ? 'quest' : 'chat');
        this.rootGroup.add(rig.root);

        npcs.push({
          def,
          rig,
          homePos: new THREE.Vector3(ox, oy, oz),
          homeYaw: def.location.homeYaw,
          waypoints: def.location.waypoints ?? [],
          waypointIdx: 0,
          waypointPause: 0,
          celebrateTimer: 0,
          eventTargetSlot: null,
          eventArrived: false,
          isTemporarySpectator: false,
        });
      }

      this.loaded.set(townId, { townId, chunk, npcs });
      this.horizon.setTownFullLoaded(townId, true);
      preloadTownVoices(townId);
      this.callbacks.onTownChunkMounted?.(townId);
      this.callbacks.onLoadedTownsChange?.(this.getLoadedTowns());
    } catch (err) {
      console.error(`[OpenWorldManager] Failed to stream chunk ${townId}:`, err);
    } finally {
      this.loading.delete(townId);
    }
  }

  private unloadTown(townId: OpenWorldTownId): void {
    const entry = this.loaded.get(townId);
    if (!entry) return;

    if (this.activeEvent && this.activeEvent.event.townId === townId) {
      this.cleanupActiveEvent(false);
    }

    for (const npc of entry.npcs) {
      this.rootGroup.remove(npc.rig.root);
      npc.rig.dispose();
    }
    this.rootGroup.remove(entry.chunk.group);
    entry.chunk.dispose();
    this.loaded.delete(townId);
    this.horizon.setTownFullLoaded(townId, false);
    this.callbacks.onLoadedTownsChange?.(this.getLoadedTowns());
  }

  private updateStreamingWindow(playerX: number, playerZ: number, dt = 0): void {
    const profile = this.qualityProfile;
    const town = getTownAtPosition(playerX, playerZ);
    const delaySec = Math.max(0.1, profile.preloadDelayMs / 1000);

    // Distance from player to every open-world town, sorted nearest-first (reused array -> 0 GC!)
    const sorted = this.sortedTowns;
    for (let i = 0; i < ALL_OPEN_TOWNS.length; i += 1) {
      const id = ALL_OPEN_TOWNS[i];
      sorted[i].id = id;
      sorted[i].dist = distanceToBounds(playerX, playerZ, TOWN_MAP[id].bounds);
    }
    sorted.sort((a, b) => a.dist - b.dist);

    // 1. Immediate priority loads so walking across any border never hits an empty seam
    if (town !== 'town0') {
      if (!this.loaded.has(town) && !this.loading.has(town)) {
        void this.preloadTown(town);
      }
      for (const item of sorted) {
        if (item.dist <= 48 && !this.loaded.has(item.id) && !this.loading.has(item.id)) {
          if (profile.eagerPreloadAll || this.loaded.size + this.loading.size < profile.maxLoadedTowns) {
            void this.preloadTown(item.id);
          }
        }
      }
    } else if (playerZ > 10.0 && !this.loaded.has('town1') && !this.loading.has('town1')) {
      void this.preloadTown('town1');
    }

    // 2. Staggered device-spec-adaptive progressive preloading (1 chunk per preloadDelayMs)
    if (dt > 0) {
      this.preloadTimer -= dt;
    }
    if (this.preloadTimer <= 0) {
      let nextToLoad: OpenWorldTownId | null = null;
      // Keep Town 0 + Town 1 crisp without stalling on mobile: only preload Town 1 when player
      // approaches Town 0's south gate or is already in open world!
      if (profile.eagerPreloadAll) {
        // Ultra / High desktop: progressively preload ALL 5 towns in distance order (~1.3-2.1s total)
        const hit = sorted.find((it) => !this.loaded.has(it.id) && !this.loading.has(it.id));
        if (hit) nextToLoad = hit.id;
      } else if (this.loaded.size + this.loading.size < profile.maxLoadedTowns) {
        // Mobile / Medium / Low: preload Town 1 once heading south + nearby neighbors within fullDetailRadius
        const nearTown1Gate = town !== 'town0' || playerZ > 8.0;
        const hit = sorted.find(
          (it) =>
            !this.loaded.has(it.id) &&
            !this.loading.has(it.id) &&
            ((it.id === 'town1' && nearTown1Gate) || (town !== 'town0' && it.dist <= profile.fullDetailRadius)),
        );
        if (hit) nextToLoad = hit.id;
      }

      if (nextToLoad) {
        void this.preloadTown(nextToLoad);
        this.preloadTimer = delaySec;
      } else {
        this.preloadTimer = 0;
      }
    }

    // 3. Adaptive unloading for Medium/Low (distant unloaded towns stay visible via worldHorizon proxy LODs!)
    if (!profile.eagerPreloadAll || this.loaded.size > profile.maxLoadedTowns) {
      const protectedSet = new Set<OpenWorldTownId>();
      if (town !== 'town0') {
        protectedSet.add(town);
      } else {
        protectedSet.add('town1');
      }

      if (!profile.eagerPreloadAll) {
        for (const item of sorted) {
          if (this.loaded.has(item.id) && !protectedSet.has(item.id) && item.dist > profile.unloadRadius) {
            this.unloadTown(item.id);
          }
        }
      }

      if (this.loaded.size > profile.maxLoadedTowns) {
        for (let i = sorted.length - 1; i >= 0 && this.loaded.size > profile.maxLoadedTowns; i -= 1) {
          const id = sorted[i].id;
          if (this.loaded.has(id) && !protectedSet.has(id)) {
            this.unloadTown(id);
          }
        }
      }
    }
  }

  public async teleportToTown(
    townId: TownId,
  ): Promise<{ pos: [number, number, number]; yaw: number; blockedBy?: ProBlockadeDef }> {
    if (townId !== 'town0' && isTownProOnly(townId) && !this.isPro) {
      const blockade = getProBlockadeForTown(townId);
      if (blockade) {
        playOwGateBlocked();
        playOpenWorldVoice(blockade.voiceClipId, {
          townId: blockade.targetTownId,
          fallbackJa: blockade.reasonJa,
        });
        this.callbacks.onHitProBlockade?.(blockade);
        return {
          pos: [this.lastPlayerX, this.getGroundY(this.lastPlayerX, this.lastPlayerZ), this.lastPlayerZ],
          yaw: 0,
          blockedBy: blockade,
        };
      }
    }

    if (townId !== 'town0') {
      await this.preloadTown(townId);
    }

    const meta = TOWN_MAP[townId];
    const [bx, , bz] = meta.busStopPos;
    const by = this.getGroundY(bx, bz);

    const prevTown = this.currentTown;
    this.currentTown = townId;
    this.lastPlayerX = bx;
    this.lastPlayerZ = bz;
    this.horizon.setInOpenWorld(townId !== 'town0');
    this.updateStreamingWindow(bx, bz, 0);

    if (prevTown !== townId) {
      playOwTownArrival();
      this.callbacks.onTownChange?.(townId, prevTown);
    }

    return {
      pos: [bx, by, bz],
      yaw: townId === 'town0' ? Math.PI : 0,
    };
  }

  // ==========================================================================
  // Collision Detection & Free vs Pro Blockade Gatekeeper
  // ==========================================================================
  public hitsOpenWorldCollider(x: number, z: number, radius = 0.36): boolean {
    for (const entry of this.loaded.values()) {
      const cols = entry.chunk.colliders;
      for (let i = 0; i < cols.length; i += 1) {
        const c = cols[i];
        if (c.proGateId && this.isPro) continue;
        if (this.hitsSingleCollider(c, x, z, radius)) return true;
      }
    }
    return false;
  }

  /** Fast obstacle/water/boundary check for human-like virtual players so they never clip walls or canals */
  public isPointBlockedForHuman(x: number, z: number, radius = 0.44): boolean {
    if (
      x < WORLD_PLAYABLE_BOUNDS.minX + 4 ||
      x > WORLD_PLAYABLE_BOUNDS.maxX - 4 ||
      z < WORLD_PLAYABLE_BOUNDS.minZ + 4 ||
      z > WORLD_PLAYABLE_BOUNDS.maxZ - 4
    ) {
      return true;
    }
    // Keep online virtual players out of offline Town 0 expanded campus box!
    if (Math.abs(x) <= 22.0 && z >= -21.6 && z <= 21.6) {
      return true;
    }
    // Keep out of Kamo River Canal water outside the 3 bridges!
    if (z > 55.2 && z < 68.8 && x > -60 && x < 60) {
      const onCentralBridge = Math.abs(x) <= 3.7;
      const onWestBridge = Math.abs(x + 32) <= 2.05;
      const onEastBridge = Math.abs(x - 32) <= 2.05;
      if (!onCentralBridge && !onWestBridge && !onEastBridge) return true;
    }
    // Mirror Lake water body north of Town 0 (x: -20..20, z: -69..-24)
    if (Math.abs(x) < 20.5 && z > -70 && z < -23.5) {
      return true;
    }
    return this.hitsOpenWorldCollider(x, z, radius);
  }

  private hitsSingleCollider(c: ColliderBox, x: number, z: number, r: number): boolean {
    if (c.type === 'circle') {
      const dx = x - c.x;
      const dz = z - c.z;
      const rr = c.r + r;
      return dx * dx + dz * dz < rr * rr;
    }
    const qx = Math.max(c.minX, Math.min(x, c.maxX));
    const qz = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = x - qx;
    const dz = z - qz;
    return dx * dx + dz * dz < r * r;
  }

  private triggerProBlockade(blockade: ProBlockadeDef): void {
    const cd = this.blockadeCooldowns.get(blockade.id) ?? 0;
    if (cd > 0 || this.blockadeLatched.has(blockade.id)) return;

    this.blockadeCooldowns.set(blockade.id, 4.5);
    this.blockadeLatched.add(blockade.id);
    playOwGateBlocked();
    playOpenWorldVoice(blockade.voiceClipId, {
      townId: blockade.targetTownId,
      fallbackJa: blockade.reasonJa,
    });
    this.callbacks.onHitProBlockade?.(blockade);
  }

  private triggerWorldBoundary(edge: WorldEdgeId): void {
    const cd = this.boundaryCooldowns.get(edge) ?? 0;
    if (cd > 0) return;
    this.boundaryCooldowns.set(edge, 4.0);
    this.callbacks.onHitWorldBoundary?.(edge);
  }

  public resolveOutdoorMovement(
    curX: number,
    curZ: number,
    nextX: number,
    nextZ: number,
    playerRadius = 0.36,
  ): { x: number; y: number; z: number; hitBlockade: ProBlockadeDef | null; hitBoundary: WorldEdgeId | null } {
    // Clamp right against the 4 real diegetic perimeter walls/railings/tollgate in worldHorizon.ts
    const minX = WORLD_PLAYABLE_BOUNDS.minX + 2.5; // -347.5 (West Katsura River Parapet)
    const maxX = WORLD_PLAYABLE_BOUNDS.maxX - 2.5; // +347.5 (East Kyoto Bay Seawall)
    const minZ = WORLD_PLAYABLE_BOUNDS.minZ + 2.5; // -72.5  (North Alps Forest Fence)
    const maxZ = WORLD_PLAYABLE_BOUNDS.maxZ - 2.5; // +417.5 (South Expressway Toll Barrier)

    let hitBoundary: WorldEdgeId | null = null;
    if (nextZ < minZ) hitBoundary = 'north';
    else if (nextZ > maxZ) hitBoundary = 'south';
    else if (nextX < minX) hitBoundary = 'west';
    else if (nextX > maxX) hitBoundary = 'east';

    let tx = THREE.MathUtils.clamp(nextX, minX, maxX);
    let tz = THREE.MathUtils.clamp(nextZ, minZ, maxZ);
    if (hitBoundary) {
      this.triggerWorldBoundary(hitBoundary);
    }

    let hitBlockade: ProBlockadeDef | null = null;

    // 1. Strict Free vs Pro Blockade Gatekeeper across ENTIRE expanded Town 1 (Towns 0-1 FREE; Towns 2-5 PRO!)
    if (!this.isPro) {
      // Gate Town 2 (East border across entire expanded Town 1 z: -75..137 -> Neon Ramen Alley & Matsuri)
      if (tz >= WORLD_PLAYABLE_BOUNDS.minZ && tz <= 137.0 && tx > 58.2) {
        tx = Math.min(curX, 58.2);
        const gate = getProBlockadeById('gate_town2');
        if (gate) {
          hitBlockade = gate;
          this.triggerProBlockade(gate);
        }
      }
      // Gate Town 3 (West border across entire expanded Town 1 z: -75..137 -> Sakura Care Village)
      if (tz >= WORLD_PLAYABLE_BOUNDS.minZ && tz <= 137.0 && tx < -58.2) {
        tx = Math.max(curX, -58.2);
        const gate = getProBlockadeById('gate_town3');
        if (gate) {
          hitBlockade = gate;
          this.triggerProBlockade(gate);
        }
      }
      // Gate Town 4 (South border of Town 1 -> Kyoto Grand Downtown, x: -61..61, z > 134.2)
      if (tx >= -61.0 && tx <= 61.0 && tz > 134.2) {
        tz = Math.min(curZ, 134.2);
        const gate = getProBlockadeById('gate_town4');
        if (gate) {
          hitBlockade = gate;
          this.triggerProBlockade(gate);
        }
      }
      // Gate Town 5 (Arashiyama Pagoda Mountain, x > 58.2 && z > 134.2)
      if (tx > 58.2 && tz > 134.2) {
        if (curX <= 58.5) tx = Math.min(curX, 58.2);
        else tz = Math.min(curZ, 134.2);
        const gate = getProBlockadeById('gate_town5');
        if (gate) {
          hitBlockade = gate;
          this.triggerProBlockade(gate);
        }
      }
      // Southwest corner safeguard (x < -58.2 && z > 134.2)
      if (tx < -58.2 && tz > 134.2) {
        if (curX >= -58.5) tx = Math.max(curX, -58.2);
        else tz = Math.min(curZ, 134.2);
        const gate = getProBlockadeById('gate_town3');
        if (gate) {
          hitBlockade = gate;
          this.triggerProBlockade(gate);
        }
      }

      // Also check proximity <= triggerRadius (4.5m) of any Pro Blockade archway!
      if (!hitBlockade) {
        for (const blockade of PRO_BLOCKADES) {
          const d1 = Math.hypot(tx - blockade.pos[0], tz - blockade.pos[2]);
          const d2 = blockade.secondaryPos
            ? Math.hypot(tx - blockade.secondaryPos[0], tz - blockade.secondaryPos[2])
            : Infinity;
          const dist = Math.min(d1, d2);
          if (dist <= blockade.triggerRadius) {
            hitBlockade = blockade;
            this.triggerProBlockade(blockade);
            break;
          }
        }
      }
    }

    // 2. Smooth per-axis sliding against all loaded town colliders
    let rx = tx;
    let rz = curZ;
    if (this.hitsOpenWorldCollider(rx, rz, playerRadius)) {
      rx = curX;
    }
    rz = tz;
    if (this.hitsOpenWorldCollider(rx, rz, playerRadius)) {
      rz = curZ;
    }

    // Prevent entering Kamo Canal water outside the 3 bridges in Town 1
    if (rz > 55.8 && rz < 68.2 && rx > -60 && rx < 60) {
      const onCentralBridge = Math.abs(rx) <= 4.1;
      const onWestBridge = Math.abs(rx + 32) <= 2.35;
      const onEastBridge = Math.abs(rx - 32) <= 2.35;
      if (!onCentralBridge && !onWestBridge && !onEastBridge) {
        rz = curZ <= 62 ? Math.min(curZ, 55.6) : Math.max(curZ, 68.4);
      }
    }

    const ry = this.getGroundY(rx, rz);
    return { x: rx, y: ry, z: rz, hitBlockade, hitBoundary };
  }

  // ==========================================================================
  // Proximity Queries (Enterable Doors, Outdoor NPCs, Fast-Travel Bus Stops)
  // ==========================================================================
  public getNearbyDoor(playerX: number, playerZ: number, radius = 2.6): BuildingDoorDef | null {
    let best: BuildingDoorDef | null = null;
    let bestD = radius;
    for (const entry of this.loaded.values()) {
      for (const door of entry.chunk.doors) {
        const d = Math.hypot(playerX - door.doorPos[0], playerZ - door.doorPos[2]);
        if (d < bestD) {
          bestD = d;
          best = door;
        }
      }
    }
    return best;
  }

  public getNearbyNpc(playerX: number, playerZ: number, radius = 2.65): WorldNpcDef | null {
    let best: WorldNpcDef | null = null;
    let bestD = radius;
    for (const entry of this.loaded.values()) {
      for (const npc of entry.npcs) {
        const d = Math.hypot(playerX - npc.rig.root.position.x, playerZ - npc.rig.root.position.z);
        if (d < bestD) {
          bestD = d;
          best = npc.def;
        }
      }
    }
    return best;
  }

  public getNearbyBusStop(playerX: number, playerZ: number, radius = 3.2): TownMeta | null {
    let best: TownMeta | null = null;
    let bestD = radius;
    for (const townId of Object.keys(TOWN_MAP) as TownId[]) {
      if (townId === 'town0') continue;
      if (!this.loaded.has(townId)) continue;
      const meta = TOWN_MAP[townId];
      const d = Math.hypot(playerX - meta.busStopPos[0], playerZ - meta.busStopPos[2]);
      if (d < bestD) {
        bestD = d;
        best = meta;
      }
    }
    return best;
  }

  public getNearbyLandmark(playerX: number, playerZ: number, radius = 3.2): DiscoveryLandmarkDef | null {
    let best: DiscoveryLandmarkDef | null = null;
    let bestD = radius;
    for (let i = 0; i < DISCOVERY_LANDMARKS.length; i += 1) {
      const lm = DISCOVERY_LANDMARKS[i];
      if (!this.loaded.has(lm.townId)) continue;
      const d = Math.hypot(playerX - lm.pos[0], playerZ - lm.pos[2]);
      if (d < bestD) {
        bestD = d;
        best = lm;
      }
    }
    return best;
  }

  public isNearBoutique(playerX: number, playerZ: number, radius = 3.8): boolean {
    if (!this.loaded.has('town1')) return false;
    return Math.hypot(playerX - TOWN1_BOUTIQUE_POS[0], playerZ - TOWN1_BOUTIQUE_POS[2]) < radius;
  }

  public isNearLeaderboard(playerX: number, playerZ: number, radius = 3.8): boolean {
    if (!this.loaded.has('town1')) return false;
    return Math.hypot(playerX - TOWN1_LEADERBOARD_POS[0], playerZ - TOWN1_LEADERBOARD_POS[2]) < radius;
  }

  // ==========================================================================
  // Sudden Pop-Up World Events (NPC Gathering AI + Sakura Celebration!)
  // ==========================================================================
  public getActivePopupEvent(): ActivePopupEventSnapshot | null {
    if (!this.activeEvent) return null;
    return this.buildEventSnapshot(this.activeEvent, this.lastPlayerX, this.lastPlayerZ);
  }

  public triggerPopupEventNow(eventId?: string): ActivePopupEventSnapshot | null {
    if (this.pausedForInterior) return null;

    // Pick requested event or pick an event for the current loaded open-world town
    const candidateTown: OpenWorldTownId =
      this.currentTown !== 'town0' ? this.currentTown : this.loaded.has('town1') ? 'town1' : 'town1';
    const townEntry = this.loaded.get(candidateTown);
    if (!townEntry) return null;

    const events = getEventsForTown(candidateTown);
    if (events.length === 0) return null;

    let chosen: PopupEventDef | undefined;
    if (eventId) {
      chosen = events.find((e) => e.id === eventId);
    }
    if (!chosen) {
      const nonRepeat = events.filter((e) => e.id !== this.lastEventId);
      const pool = nonRepeat.length > 0 ? nonRepeat : events;
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }

    if (this.activeEvent) {
      this.cleanupActiveEvent(false);
    }

    this.lastEventId = chosen.id;
    const runtime = this.startPopupEvent(chosen, townEntry);
    this.activeEvent = runtime;

    const snap = this.buildEventSnapshot(runtime, this.lastPlayerX, this.lastPlayerZ);
    playOwEventAlert();
    playOpenWorldVoice(chosen.voiceClipIntro, {
      townId: chosen.townId,
      fallbackJa: chosen.introJa,
    });
    this.callbacks.onPopupEventStart?.(snap);
    return snap;
  }

  public completePopupEvent(passed: boolean): void {
    const ae = this.activeEvent;
    if (!ae) return;

    ae.passed = passed;
    ae.phase = 'celebrating';
    ae.celebrationTimer = passed ? 4.5 : 1.4;

    for (const npc of ae.participants) {
      if (passed) {
        npc.rig.setExpression('happy');
        npc.celebrateTimer = 4.5;
      } else {
        npc.rig.setExpression('normal');
      }
      npc.rig.setBeaconVisible(false);
    }

    if (passed) {
      playOwCoinReward();
      playOwGateUnlock();
      const [rx, ry, rz] = ae.event.rallyPos;
      this.spawnEventSakuraCelebration(rx, Math.max(ry, this.getGroundY(rx, rz)), rz);
    }
  }

  public dismissPopupEvent(): void {
    if (!this.activeEvent) return;
    this.cleanupActiveEvent(false);
  }

  private startPopupEvent(event: PopupEventDef, townEntry: LoadedTownEntry): ActiveEventRuntime {
    const [rx, , rz] = event.rallyPos;
    const ry = this.getGroundY(rx, rz);

    // 1. Gather listed outdoor NPCs in this town
    const participants: OutdoorNpcRuntime[] = [];
    const usedIds = new Set<string>();
    for (const pid of event.participantNpcIds) {
      const found = townEntry.npcs.find((n) => n.def.id === pid);
      if (found && !usedIds.has(pid)) {
        usedIds.add(pid);
        participants.push(found);
      }
    }

    // 2. Ensure 6-7 blocky NPCs ALWAYS visibly gather around the rally point!
    const targetCrowdSize = Math.max(6, Math.min(8, participants.length + 2));
    const tempSpectators: OutdoorNpcRuntime[] = [];
    let specIdx = 0;
    while (participants.length < targetCrowdSize) {
      const tpl = SPECTATOR_TEMPLATES[specIdx % SPECTATOR_TEMPLATES.length];
      specIdx += 1;
      const specId = `evt_spec_${event.id}_${specIdx}`;
      const dummyDef: WorldNpcDef = {
        id: specId,
        townId: event.townId,
        nameMy: tpl.nameMy,
        nameEn: tpl.nameEn,
        nameJp: tpl.nameEn,
        roleMy: 'ပွဲပါဝင်သူ',
        roleEn: 'Event Crowd',
        accentHex: tpl.accentHex,
        location: { kind: 'outdoor', pos: [rx, ry, rz], homeYaw: 0 },
        voiceProfile: 'young_male',
        greetingJa: 'イベントに参加しよう！',
        greetingReading: 'Ibento ni sanka shiyou!',
        greetingMy: 'ပွဲထဲ အတူပါဝင်ကြမယ်!',
        greetingEn: 'Let us join the live event together!',
        tipJa: '',
        tipMy: '',
        tipEn: '',
        voiceClipGreeting: '',
        voiceClipTip: '',
        appearance: tpl.appearance,
      };
      const rig = createBlockyWorldNpc(dummyDef, this.toonKit);

      // Spawn 11-15m away so players literally see them jogging into the crowd!
      const spawnAng = (specIdx / Math.max(1, targetCrowdSize)) * Math.PI * 2 + 0.35;
      const spawnDist = 11.5 + (specIdx % 3) * 1.8;
      let sx = rx + Math.cos(spawnAng) * spawnDist;
      let sz = rz + Math.sin(spawnAng) * spawnDist;
      // Keep bridge rescue spectators approaching cleanly along the North/South boulevard!
      if (event.id === 'evt_obaa_bridge_rescue') {
        sx = (specIdx % 2 === 0 ? -1.8 : 1.8) + (specIdx % 3) * 0.4;
        sz = specIdx % 2 === 0 ? 50.0 - specIdx * 1.2 : 74.0 + specIdx * 1.2;
      }
      const sy = this.getGroundY(sx, sz);
      rig.root.position.set(sx, sy, sz);
      rig.setBeaconVisible(true, 'event');
      this.rootGroup.add(rig.root);

      const rt: OutdoorNpcRuntime = {
        def: dummyDef,
        rig,
        homePos: new THREE.Vector3(sx, sy, sz),
        homeYaw: 0,
        waypoints: [],
        waypointIdx: 0,
        waypointPause: 0,
        celebrateTimer: 0,
        eventTargetSlot: null,
        eventArrived: false,
        isTemporarySpectator: true,
      };
      tempSpectators.push(rt);
      participants.push(rt);
    }

    // 3. Assign evenly-spaced lively circle slots around rallyPos!
    const total = participants.length;
    participants.forEach((npc, idx) => {
      const ang = (idx / total) * Math.PI * 2 + 0.2;
      const rad = event.id === 'evt_obaa_bridge_rescue' ? 2.45 : 2.75 + (idx % 2) * 0.55;
      const slotX = rx + Math.cos(ang) * rad;
      const slotZ = rz + Math.sin(ang) * rad;
      const slotY = this.getGroundY(slotX, slotZ);
      npc.eventTargetSlot = new THREE.Vector3(slotX, slotY, slotZ);
      npc.eventArrived = false;
      npc.rig.setBeaconVisible(true, 'event');
    });

    // 4. Create Glowing 3D Rally Beacon Ring + Rising Light Pillar (ZERO Z-fighting!)
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(rx, ry, rz);
    const beaconOwnedGeos: THREE.BufferGeometry[] = [];
    const beaconOwnedMats: THREE.Material[] = [];

    const ringGeo = new THREE.RingGeometry(event.rallyRadius - 0.35, event.rallyRadius, 36);
    beaconOwnedGeos.push(ringGeo);
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: '#FF6B4A',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    beaconOwnedMats.push(beaconRingMat);
    const ringMesh = new THREE.Mesh(ringGeo, beaconRingMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.055; // cleanly above road/bridge deck!
    beaconGroup.add(ringMesh);

    const beamGeo = new THREE.CylinderGeometry(0.18, 0.55, 8.5, 12, 1, true);
    beaconOwnedGeos.push(beamGeo);
    const beaconBeamMat = new THREE.MeshBasicMaterial({
      color: '#FFD166',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    beaconOwnedMats.push(beaconBeamMat);
    const beamMesh = new THREE.Mesh(beamGeo, beaconBeamMat);
    beamMesh.position.y = 4.3;
    beaconGroup.add(beamMesh);

    this.rootGroup.add(beaconGroup);

    return {
      event,
      phase: 'gathering',
      elapsed: 0,
      remainingSec: event.durationSec,
      celebrationTimer: 0,
      passed: false,
      modalTriggered: false,
      participants,
      tempSpectators,
      beaconGroup,
      beaconRingMat,
      beaconBeamMat,
      beaconOwnedGeos,
      beaconOwnedMats,
    };
  }

  private buildEventSnapshot(
    ae: ActiveEventRuntime,
    playerX: number,
    playerZ: number,
  ): ActivePopupEventSnapshot {
    const [rx, , rz] = ae.event.rallyPos;
    const dist = Math.hypot(playerX - rx, playerZ - rz);
    const gatheredCount = ae.participants.filter((p) => p.eventArrived).length;
    return {
      event: ae.event,
      phase: ae.phase,
      remainingSec: Math.max(0, Math.ceil(ae.remainingSec)),
      distanceToPlayer: Number(dist.toFixed(1)),
      gatheredCount,
      totalParticipants: ae.participants.length,
      playerInCircle: dist <= ae.event.rallyRadius,
    };
  }

  private cleanupActiveEvent(passed: boolean): void {
    const ae = this.activeEvent;
    if (!ae) return;
    this.activeEvent = null;

    // Release permanent NPCs back to their home spots & restore chat/quest beacons
    for (const npc of ae.participants) {
      npc.eventTargetSlot = null;
      npc.eventArrived = false;
      if (!npc.isTemporarySpectator) {
        npc.rig.setExpression('normal');
        npc.rig.setBeaconVisible(true, npc.def.questId ? 'quest' : 'chat');
      }
    }

    // Dispose temporary spectator rigs cleanly
    for (const spec of ae.tempSpectators) {
      this.rootGroup.remove(spec.rig.root);
      spec.rig.dispose();
    }

    // Dispose 3D rally beacon
    this.rootGroup.remove(ae.beaconGroup);
    for (const g of ae.beaconOwnedGeos) g.dispose();
    for (const m of ae.beaconOwnedMats) m.dispose();

    // Schedule next sudden live event 50-80s later!
    this.nextEventCountdown = 50 + Math.random() * 30;
    this.callbacks.onPopupEventEnd?.(ae.event, passed);
  }

  private spawnEventSakuraCelebration(x: number, y: number, z: number): void {
    const colors = ['#FFB7CE', '#FFD6E4', '#F0B44C', '#FFF1C2', '#F59AB7'];
    for (let i = 0; i < 42; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.sharedPetalGeo, mat);
      const ang = (i / 42) * Math.PI * 2 + Math.random() * 0.4;
      const rad = 0.6 + Math.random() * 2.8;
      mesh.position.set(x + Math.cos(ang) * rad, y + 0.8 + Math.random() * 1.4, z + Math.sin(ang) * rad);
      this.rootGroup.add(mesh);

      this.celebrationPetals.push({
        mesh,
        vx: Math.cos(ang) * (0.9 + Math.random() * 1.6),
        vy: 2.2 + Math.random() * 2.4,
        vz: Math.sin(ang) * (0.9 + Math.random() * 1.6),
        spinX: 3 + Math.random() * 5,
        spinY: 4 + Math.random() * 5,
        life: 0,
        maxLife: 2.4 + Math.random() * 1.5,
      });
    }
  }

  // ==========================================================================
  // Main Per-Frame Update Loop (Outdoor Streaming, NPCs, Blockades & Events)
  // ==========================================================================
  public update(
    dt: number,
    t: number,
    playerX: number,
    playerZ: number,
    lamps: number,
    fogHex?: string,
  ): OpenWorldFrameState {
    this.lastPlayerX = playerX;
    this.lastPlayerZ = playerZ;

    // Update world boundary toast cooldowns (zero alloc when idle)
    if (this.boundaryCooldowns.size > 0) {
      for (const [edge, cd] of this.boundaryCooldowns) {
        const next = cd - dt;
        if (next <= 0) this.boundaryCooldowns.delete(edge);
        else this.boundaryCooldowns.set(edge, next);
      }
    }

    // Update blockade cooldown timers & unlatch when player walks back > 6.5m
    if (this.blockadeCooldowns.size > 0) {
      for (const [gid, cd] of this.blockadeCooldowns) {
        const next = cd - dt;
        if (next <= 0) this.blockadeCooldowns.delete(gid);
        else this.blockadeCooldowns.set(gid, next);
      }
    }
    if (!this.isPro && this.blockadeLatched.size > 0) {
      for (const blockade of PRO_BLOCKADES) {
        if (!this.blockadeLatched.has(blockade.id)) continue;
        const d1 = Math.hypot(playerX - blockade.pos[0], playerZ - blockade.pos[2]);
        const d2 = blockade.secondaryPos
          ? Math.hypot(playerX - blockade.secondaryPos[0], playerZ - blockade.secondaryPos[2])
          : Infinity;
        if (Math.min(d1, d2) > 6.5) {
          this.blockadeLatched.delete(blockade.id);
        }
      }
    }

    if (this.pausedForInterior) {
      return {
        currentTown: this.currentTown,
        loadedTowns: this.getLoadedTowns(),
        nearbyDoor: null,
        nearbyNpc: null,
        nearbyBusStop: null,
        nearbyLandmark: null,
        nearBoutique: false,
        nearLeaderboard: false,
        activeEvent: null,
      };
    }

    // 1. Update Device-Adaptive Streaming Window & Detect Town Arrival Transitions
    this.updateStreamingWindow(playerX, playerZ, dt);
    const detectedTown = getTownAtPosition(playerX, playerZ);
    if (detectedTown !== this.currentTown) {
      const prev = this.currentTown;
      this.currentTown = detectedTown;
      if (detectedTown !== 'town0') {
        if (!this.hasEnteredOpenWorld) {
          this.hasEnteredOpenWorld = true;
          this.nextEventCountdown = 18.0; // First live event fires ~18s after entering Town 1!
        }
        playOwTownArrival();
        preloadTownVoices(detectedTown);
      }
      this.callbacks.onTownChange?.(detectedTown, prev);
    }

    // 2. Update Continuing Horizon + Shared Animated Water Shader + Distance-Gated Town Chunks & Gates
    this.horizon.setInOpenWorld(this.currentTown !== 'town0');
    this.horizon.update(t, lamps, fogHex);
    this.mats.updateWater(t, lamps);

    this.farTickAccum += dt;
    const runFarTick = this.farTickAccum >= 0.1; // 10Hz cadence for distant neighbors & distant NPCs
    const farDt = runFarTick ? this.farTickAccum : 0;
    if (runFarTick) this.farTickAccum = 0;

    const animRadius = this.qualityProfile.townAnimateRadius;
    for (const entry of this.loaded.values()) {
      const townDist = distanceToBounds(playerX, playerZ, TOWN_MAP[entry.townId].bounds);
      if (townDist <= 38) {
        entry.chunk.update(t, lamps, dt);
        entry.chunk.blockadeGate?.update(dt, t);
      } else if (townDist <= animRadius && runFarTick) {
        entry.chunk.update(t, lamps, farDt);
        entry.chunk.blockadeGate?.update(farDt, t);
      }
    }

    // 3. Update Outdoor Blocky NPCs (Full-rate nearby <= 42m, 10Hz mid-range <= 90m, idle beyond 90m!)
    const activeRallyCenter = this.activeEvent ? this.activeEvent.event.rallyPos : null;
    for (const entry of this.loaded.values()) {
      const townDist = distanceToBounds(playerX, playerZ, TOWN_MAP[entry.townId].bounds);
      if (townDist > 92) continue;
      for (const npc of entry.npcs) {
        const pos = npc.rig.root.position;
        const dx = playerX - pos.x;
        const dz = playerZ - pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= 1764 || npc.eventTargetSlot) {
          this.updateOutdoorNpc(npc, dt, t, playerX, playerZ, activeRallyCenter);
        } else if (dSq <= 8100 && runFarTick) {
          this.updateOutdoorNpc(npc, farDt, t, playerX, playerZ, activeRallyCenter);
        }
      }
    }
    if (this.activeEvent) {
      for (const spec of this.activeEvent.tempSpectators) {
        this.updateOutdoorNpc(spec, dt, t, playerX, playerZ, activeRallyCenter);
      }
    }

    // 4. Update Sudden Pop-Up World Event State Machine & Timer
    this.updatePopupEventEngine(dt, t, playerX, playerZ);

    // 5. Update Celebration Sakura Burst Particles
    for (let i = this.celebrationPetals.length - 1; i >= 0; i -= 1) {
      const p = this.celebrationPetals[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.rootGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.celebrationPetals.splice(i, 1);
        continue;
      }
      const prog = p.life / p.maxLife;
      p.vy -= 2.4 * dt; // gentle flutter gravity
      p.mesh.position.x += (p.vx + Math.sin(t * 3 + i) * 0.4) * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += (p.vz + Math.cos(t * 2.6 + i) * 0.4) * dt;
      p.mesh.rotation.x += p.spinX * dt;
      p.mesh.rotation.y += p.spinY * dt;
      p.mesh.scale.setScalar(Math.max(0.01, 1 - prog * 0.7));
    }

    // 6. Emit Debounced Proximity Callbacks (Enterable Doors, Outdoor NPCs, Bus Stops)
    const nearbyDoor = this.getNearbyDoor(playerX, playerZ);
    const doorId = nearbyDoor?.id ?? null;
    if (doorId !== this.lastNearbyDoorId) {
      this.lastNearbyDoorId = doorId;
      this.callbacks.onNearbyDoorChange?.(nearbyDoor);
    }

    const nearbyNpc = this.getNearbyNpc(playerX, playerZ);
    const npcId = nearbyNpc?.id ?? null;
    if (npcId !== this.lastNearbyNpcId) {
      this.lastNearbyNpcId = npcId;
      this.callbacks.onNearbyNpcChange?.(nearbyNpc);
    }

    const nearbyBusStop = this.getNearbyBusStop(playerX, playerZ);
    const busTown = nearbyBusStop?.id ?? null;
    if (busTown !== this.lastNearbyBusTown) {
      this.lastNearbyBusTown = busTown;
      this.callbacks.onNearbyBusStopChange?.(nearbyBusStop);
    }

    const nearbyLandmark = this.getNearbyLandmark(playerX, playerZ);
    const landmarkId = nearbyLandmark?.id ?? null;
    if (landmarkId !== this.lastNearbyLandmarkId) {
      this.lastNearbyLandmarkId = landmarkId;
      this.callbacks.onNearbyLandmarkChange?.(nearbyLandmark);
    }

    const nearBoutique = this.isNearBoutique(playerX, playerZ);
    if (nearBoutique !== this.lastNearBoutique) {
      this.lastNearBoutique = nearBoutique;
      this.callbacks.onNearbyBoutiqueChange?.(nearBoutique);
    }

    const nearLeaderboard = this.isNearLeaderboard(playerX, playerZ);
    if (nearLeaderboard !== this.lastNearLeaderboard) {
      this.lastNearLeaderboard = nearLeaderboard;
      this.callbacks.onNearbyLeaderboardChange?.(nearLeaderboard);
    }

    return {
      currentTown: this.currentTown,
      loadedTowns: this.getLoadedTowns(),
      nearbyDoor,
      nearbyNpc,
      nearbyBusStop,
      nearbyLandmark,
      nearBoutique,
      nearLeaderboard,
      activeEvent: this.activeEvent ? this.buildEventSnapshot(this.activeEvent, playerX, playerZ) : null,
    };
  }

  private updateOutdoorNpc(
    npc: OutdoorNpcRuntime,
    dt: number,
    t: number,
    playerX: number,
    playerZ: number,
    rallyCenter: readonly [number, number, number] | null,
  ): void {
    const pos = npc.rig.root.position;
    let pose: BlockyNpcPoseMode = 'idle';
    let targetYaw = npc.homeYaw;

    if (npc.celebrateTimer > 0) {
      npc.celebrateTimer = Math.max(0, npc.celebrateTimer - dt);
      pose = 'cheer';
      npc.rig.setExpression('happy');
      targetYaw = Math.atan2(playerX - pos.x, playerZ - pos.z);
    } else if (npc.eventTargetSlot && this.activeEvent) {
      // Marching / Jogging to Pop-Up Event Rally Circle!
      const dx = npc.eventTargetSlot.x - pos.x;
      const dz = npc.eventTargetSlot.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.26) {
        const jogSpeed = 2.95;
        const step = Math.min(dist, jogSpeed * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        pos.y = this.getGroundY(pos.x, pos.z);
        targetYaw = Math.atan2(dx, dz);
        pose = 'walk';
        npc.rig.setExpression(this.activeEvent.event.crowdPose === 'panic' ? 'worried' : 'happy');
      } else {
        npc.eventArrived = true;
        pose = this.activeEvent.event.crowdPose;
        if (rallyCenter) {
          targetYaw = Math.atan2(rallyCenter[0] - pos.x, rallyCenter[2] - pos.z);
        }
        npc.rig.setExpression(
          pose === 'panic' ? 'shocked' : pose === 'cheer' || pose === 'grind' || pose === 'wave' ? 'happy' : 'normal',
        );
      }
    } else if (this.talkingNpcId === npc.def.id) {
      pose = 'talk';
      targetYaw = Math.atan2(playerX - pos.x, playerZ - pos.z);
      npc.rig.setExpression('happy');
    } else {
      const distToPlayer = Math.hypot(playerX - pos.x, playerZ - pos.z);
      if (distToPlayer < 3.4) {
        targetYaw = Math.atan2(playerX - pos.x, playerZ - pos.z);
        pose = distToPlayer < 2.4 ? 'wave' : 'idle';
        npc.rig.setExpression(npc.def.proGateId && !this.isPro ? 'worried' : 'happy');
      } else if (npc.waypoints.length >= 2) {
        // Gentle town patrol along waypoints
        if (npc.waypointPause > 0) {
          npc.waypointPause -= dt;
          pose = 'idle';
        } else {
          const [wx, wz] = npc.waypoints[npc.waypointIdx];
          const dx = wx - pos.x;
          const dz = wz - pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.25) {
            npc.waypointIdx = (npc.waypointIdx + 1) % npc.waypoints.length;
            npc.waypointPause = 1.6;
          } else {
            const spd = 1.25;
            const step = Math.min(d, spd * dt);
            pos.x += (dx / d) * step;
            pos.z += (dz / d) * step;
            pos.y = this.getGroundY(pos.x, pos.z);
            targetYaw = Math.atan2(dx, dz);
            pose = 'walk';
          }
        }
        npc.rig.setExpression('normal');
      } else {
        // Return gently to homePos after an event ends
        const hdx = npc.homePos.x - pos.x;
        const hdz = npc.homePos.z - pos.z;
        const hd = Math.hypot(hdx, hdz);
        if (hd > 0.3) {
          const step = Math.min(hd, 2.0 * dt);
          pos.x += (hdx / hd) * step;
          pos.z += (hdz / hd) * step;
          pos.y = this.getGroundY(pos.x, pos.z);
          targetYaw = Math.atan2(hdx, hdz);
          pose = 'walk';
        } else {
          pose = 'idle';
          targetYaw = npc.homeYaw;
        }
        npc.rig.setExpression('normal');
      }
    }

    let diff = targetYaw - npc.rig.root.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    npc.rig.root.rotation.y += diff * (1 - Math.exp(-dt * 8));
    npc.rig.updatePose(pose, t, dt, pose === 'walk' ? 2.1 : 1.4);
  }

  private updatePopupEventEngine(dt: number, t: number, playerX: number, playerZ: number): void {
    const ae = this.activeEvent;
    if (ae) {
      ae.elapsed += dt;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      ae.beaconRingMat.opacity = 0.45 + pulse * 0.42;
      ae.beaconBeamMat.opacity = 0.14 + pulse * 0.18;

      if (ae.phase === 'celebrating') {
        ae.celebrationTimer -= dt;
        if (ae.celebrationTimer <= 0) {
          this.cleanupActiveEvent(ae.passed);
        }
        return;
      }

      ae.remainingSec -= dt;
      if (ae.remainingSec <= 0) {
        this.cleanupActiveEvent(false);
        return;
      }

      const arrivedCount = ae.participants.filter((p) => p.eventArrived).length;
      if (ae.phase === 'gathering' && arrivedCount >= Math.min(3, ae.participants.length)) {
        ae.phase = 'active';
      }

      const [rx, , rz] = ae.event.rallyPos;
      const dist = Math.hypot(playerX - rx, playerZ - rz);
      if (!ae.modalTriggered && dist <= ae.event.rallyRadius) {
        ae.modalTriggered = true;
        this.callbacks.onPopupEventEnter?.(ae.event);
      }
      return;
    }

    // No active event right now — count down while player is outdoors in an Open-World Town!
    if (this.currentTown !== 'town0' && this.loaded.has(this.currentTown)) {
      const townEvents = getEventsForTown(this.currentTown);
      if (townEvents.length > 0) {
        this.nextEventCountdown -= dt;
        if (this.nextEventCountdown <= 0) {
          this.triggerPopupEventNow();
        }
      }
    }
  }

  // ==========================================================================
  // Full GPU Cleanup
  // ==========================================================================
  public dispose(): void {
    this.disposed = true;
    if (this.activeEvent) {
      this.cleanupActiveEvent(false);
    }
    for (const p of this.celebrationPetals) {
      this.rootGroup.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.celebrationPetals = [];
    this.sharedPetalGeo.dispose();

    for (const townId of Array.from(this.loaded.keys())) {
      this.unloadTown(townId);
    }
    this.rootGroup.remove(this.horizon.group);
    this.horizon.dispose();
    if (this.ownsMats) {
      this.mats.dispose();
    }
  }
}

export default OpenWorldManager;
