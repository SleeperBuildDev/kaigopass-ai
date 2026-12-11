import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BUILDING_SPECS,
  KYOTO,
  VoxelBuilder,
  buildTownBuildings,
  createStudentAvatar,
  createToonKit,
  createTwilightBackdrop,
  drawBuildingSignCanvas,
  jitter,
  type BuildingId,
  type BuiltBuilding,
} from './kaigoVoxel';
import {
  blendPalettes,
  getPaletteForMode,
  type DayPeriodMode,
  type DaytimePalette,
  type ResolvedDayPeriod,
} from './kaigoDaytime';
import { buildTownProps, type TownPropsBundle } from './kaigoProps';
import { playBirdChirp, playStep } from '../lib/gameAudio';
import {
  buildTownNpcs,
  type NpcDialogueLine,
  type NpcProfile,
  type TownNpcsBundle,
} from './kaigoNpcs';
import {
  type BuildingDoorDef,
  type DiscoveryLandmarkDef,
  type PopupEventDef,
  type ProBlockadeDef,
  type TownId,
  type WorldEdgeId,
  type WorldNpcDef,
} from '../openworld/worldTypes';
import {
  detectHardwareTier,
  isMobileDevice,
  resolveQualityProfile,
  type DeviceQualityProfile,
  type DeviceQualityTier,
  type GraphicsQualityMode,
} from '../openworld/deviceTier';
import { OpenWorldManager } from '../openworld/openWorldManager';
import { InteriorEngine, type InteriorScrollDef } from '../openworld/interiorEngine';
import {
  TOWN0_EXPANDED_BOUNDS,
  TOWN0_JLPT_BUILDINGS,
  buildTown0JlptCampus,
  type Town0JlptBuildingMeta,
  type Town0JlptCampusBuildResult,
  type Town0JlptLevel,
} from '../openworld/towns/town0JlptCampus';
import type {
  Town0JlptInteriorStation,
  Town0JlptStationSkill,
} from '../openworld/town0JlptInteriors';
import { DEFAULT_EQUIPPED_OUTFIT } from '../openworld/cosmeticsCatalog';
import type { LeaderboardEntry } from '../openworld/leaderboardSeed';
import {
  DEFAULT_ROOM_CODE,
  type DuelEvent,
  type MultiplayerStatus,
} from '../openworld/multiplayerClient';
import {
  createAvatarCosmeticController,
  type AvatarCosmeticController,
} from '../openworld/avatarEffects';
import {
  SocialMultiplayerWorld,
  createPlayerChatBubbleHelper,
  type ChatMessageEvent,
  type JoinableDancePrompt,
  type NearbySocialPrompt,
  type OnlineMultiplayerState,
  type PlayerChatBubbleHandle,
  type SocialPlayerIdentity,
  type SocialPlayerTarget,
} from '../openworld/ambientCompanions';
import type {
  ActiveInteriorState,
  CameraViewMode,
  LivePopupEventState,
  TravelSpeedMode,
} from './OpenWorldHud';

export type {
  BuildingId,
  DayPeriodMode,
  ResolvedDayPeriod,
  NpcProfile,
  NpcDialogueLine,
  SocialPlayerIdentity,
  OnlineMultiplayerState,
  SocialPlayerTarget,
  JoinableDancePrompt,
  MultiplayerStatus,
  ChatMessageEvent,
  NearbySocialPrompt,
  Town0JlptBuildingMeta,
  Town0JlptLevel,
  Town0JlptInteriorStation,
  Town0JlptStationSkill,
};

export interface EmoteCommand {
  seq: number;
  emoteId: string;
}

export interface TrophyCommand {
  seq: number;
}

export interface DuelOutboundCommand {
  seq: number;
  kind: 'invite' | 'accept' | 'score';
  targetId?: string;
  duelId: string;
  seed?: number;
  score?: number;
  done?: boolean;
}
export type WorldStation = 'home' | BuildingId;

export interface WorldEffectSignal {
  type: 'correct' | 'wrong' | 'levelup';
  seq: number;
}

export interface WalkTargetCommand {
  building: BuildingId;
  autoEnter: boolean;
  seq: number;
}

export interface OpenWorldCommand {
  type:
    | 'enter_door'
    | 'exit_interior'
    | 'switch_floor'
    | 'fast_travel'
    | 'teleport_to_pos'
    | 'reconnect_multiplayer'
    | 'walk_south_to_openworld'
    | 'walk_to_jlpt'
    | 'enter_jlpt_interior'
    | 'guide_to_event'
    | 'complete_event'
    | 'trigger_event_now'
    | 'send_chat';
  door?: BuildingDoorDef;
  jlptLevel?: Town0JlptLevel;
  autoEnter?: boolean;
  floor?: number;
  townId?: TownId;
  x?: number;
  z?: number;
  passed?: boolean;
  eventId?: string;
  text?: string;
  seq: number;
}

export interface PlayerMapSnapshot {
  x: number;
  z: number;
  heading: number;
  nearbyBuilding: BuildingId | null;
  currentTown?: TownId;
  inInterior?: boolean;
}

export interface KaigoWorld3DProps {
  activeStation: WorldStation;
  lang: 'my' | 'en';
  level: number;
  litLanterns?: number;
  recommendedBuilding?: BuildingId;
  dayPeriod?: DayPeriodMode;
  activeNpcId?: string | null;
  activeOpenNpcId?: string | null;
  isPro?: boolean;
  cameraMode?: CameraViewMode;
  speedMode?: TravelSpeedMode;
  graphicsMode?: GraphicsQualityMode;
  collectedScrollIds?: ReadonlySet<string>;
  effectSignal: WorldEffectSignal | null;
  walkCommand?: WalkTargetCommand | null;
  openWorldCommand?: OpenWorldCommand | null;
  interactive?: boolean;
  /** Pause 3D WebGL loop completely when opaque full-screen modals cover the screen (saves battery & phone heat!) */
  renderPaused?: boolean;
  onEnterBuilding?: (building: BuildingId) => void;
  onNearbyBuildingChange?: (building: BuildingId | null) => void;
  onPlayerMove?: (snap: PlayerMapSnapshot) => void;
  onSelectStation?: (station: WorldStation) => void;
  onDayPeriodResolved?: (p: ResolvedDayPeriod) => void;
  onTalkNpc?: (npc: NpcProfile) => void;
  onNearbyNpcChange?: (npc: NpcProfile | null) => void;
  // Open-World & Multi-Floor Interior Callbacks
  onTownChange?: (townId: TownId, prevTown: TownId) => void;
  onEffectiveCameraChange?: (cam: 'birdseye' | 'gta') => void;
  onNearbyOpenDoorChange?: (door: BuildingDoorDef | null) => void;
  onNearbyOpenNpcChange?: (npc: WorldNpcDef | null) => void;
  onTalkOpenNpc?: (npc: WorldNpcDef) => void;
  onInteriorChange?: (interior: ActiveInteriorState | null) => void;
  onCollectScroll?: (scroll: InteriorScrollDef) => void;
  onHitProBlockade?: (blockade: ProBlockadeDef) => void;
  onLiveEventUpdate?: (live: LivePopupEventState | null) => void;
  onOpenEventChallenge?: (event: PopupEventDef) => void;
  onResolvedQualityTier?: (tier: DeviceQualityTier) => void;
  onHitWorldBoundary?: (edge: WorldEdgeId) => void;
  onNearbyLandmarkChange?: (landmark: DiscoveryLandmarkDef | null) => void;
  // Phase 2 Multiplayer, Cosmetics, Emotes, Boutique, Sky Leaderboard & 1v1 Quiz Duel
  playerIdentity?: SocialPlayerIdentity;
  equippedOutfitId?: string;
  previewOutfitId?: string | null;
  emoteCommand?: EmoteCommand | null;
  trophyCommand?: TrophyCommand | null;
  roomCode?: string;
  duelOutbound?: DuelOutboundCommand | null;
  leaderboardEntries?: readonly LeaderboardEntry[];
  onOnlineStateChange?: (state: OnlineMultiplayerState) => void;
  onNearbyBoutiqueChange?: (near: boolean) => void;
  onNearbyLeaderboardChange?: (near: boolean) => void;
  onNearbyJoinableDanceChange?: (dance: JoinableDancePrompt | null) => void;
  onTapSocialPlayer?: (player: SocialPlayerTarget) => void;
  onIncomingDuelEvent?: (evt: DuelEvent) => void;
  vpnWarningAcknowledged?: boolean;
  onApproachTown1Gate?: () => void;
  onRemoteChat?: (msg: ChatMessageEvent) => void;
  onNearbySocialTargetChange?: (nearby: NearbySocialPrompt | null) => void;
  // Expanded Town 0 JLPT N5-N1 Campus & 3D Interior Station Callbacks
  onNearbyJlptDoorChange?: (door: Town0JlptBuildingMeta | null) => void;
  onNearbyJlptStationChange?: (
    station: Town0JlptInteriorStation | null,
    level: Town0JlptLevel | null,
  ) => void;
  onSelectJlptStation?: (
    level: Town0JlptLevel,
    skill: Exclude<Town0JlptStationSkill, 'exit'>,
  ) => void;
}

// ============================================================================
// Town 0 Navigation & Collision (A* Pathfinding + Expanded JLPT Campus + South Road Opening!)
// ============================================================================
type Obstacle =
  | { type: 'box'; minX: number; maxX: number; minZ: number; maxZ: number }
  | { type: 'circle'; x: number; z: number; r: number };

// Expanded Town 0 envelope includes JLPT N5-N1 University Campus (N/W/E) & South Road (x: -1.85..1.85, z up to 20.5)
const TOWN_BOUNDS = {
  minX: TOWN0_EXPANDED_BOUNDS.minX,
  maxX: TOWN0_EXPANDED_BOUNDS.maxX,
  minZ: TOWN0_EXPANDED_BOUNDS.minZ,
  maxZ: TOWN0_EXPANDED_BOUNDS.maxZ,
};
const NAV_CELL = 0.48;
const PLAYER_RADIUS = 0.36;
const WALK_SPEED = 4.7;
const SPRINT_SPEED = 7.4;
const BIKE_SPEED = 10.6;
const INTERIOR_WALK_SPEED = 4.1;

// 6 Progress-Lit Stepping-Stone Toro Lanterns along Main Sakura Avenue curbs
const TORO_LANTERN_POSITIONS: ReadonlyArray<[number, number]> = [
  [-2.15, -4.2],
  [2.15, -4.2],
  [-2.15, -1.6],
  [2.15, -1.6],
  [-2.15, 6.8],
  [2.15, 6.8],
];

// 28 deterministic screen-space falling pink Sakura petals (zero per-render allocations!)
const SCREEN_SAKURA_PETALS: ReadonlyArray<{
  left: string;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  color: string;
  opacity: number;
}> = Array.from({ length: 28 }, (_, i) => {
  const colors = ['#FFB7CE', '#FFD6E4', '#F59AB7', '#FFE4EE', '#F088AA'];
  return {
    left: `${(i * 37 + 5) % 98}%`,
    size: 10 + (i % 5) * 2.4,
    duration: 7.4 + (i % 7) * 1.25,
    delay: -((i * 1.37) % 12),
    sway: 36 + (i % 6) * 18,
    color: colors[i % colors.length],
    opacity: 0.72 + (i % 3) * 0.1,
  };
});

const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

function hitsObstacle(obstacles: readonly Obstacle[], x: number, z: number, radius: number): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.type === 'circle') {
      const dx = x - o.x;
      const dz = z - o.z;
      const rr = o.r + radius;
      if (dx * dx + dz * dz < rr * rr) return true;
    } else {
      const qx = Math.max(o.minX, Math.min(x, o.maxX));
      const qz = Math.max(o.minZ, Math.min(z, o.maxZ));
      const dx = x - qx;
      const dz = z - qz;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
  }
  return false;
}

interface TownNavigator {
  pos: THREE.Vector2;
  vel: THREE.Vector2;
  heading: number;
  speed: number;
  isAutoWalking: boolean;
  goTo: (tx: number, tz: number, onDone?: (arrived: boolean) => void) => void;
  stop: () => void;
  update: (dt: number, stick: THREE.Vector2 | null) => number;
}

function createTownNavigator(obstacles: readonly Obstacle[], startX: number, startZ: number): TownNavigator {
  const b = TOWN_BOUNDS;
  const cols = Math.ceil((b.maxX - b.minX) / NAV_CELL) + 1;
  const rows = Math.ceil((b.maxZ - b.minZ) / NAV_CELL) + 1;
  const blocked = new Uint8Array(cols * rows);

  const cx = (i: number) => b.minX + i * NAV_CELL;
  const cz = (j: number) => b.minZ + j * NAV_CELL;

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      blocked[j * cols + i] = hitsObstacle(obstacles, cx(i), cz(j), PLAYER_RADIUS + 0.05) ? 1 : 0;
    }
  }

  const pos = new THREE.Vector2(startX, startZ);
  const vel = new THREE.Vector2();
  const desired = new THREE.Vector2();
  const tmp = new THREE.Vector2();

  let heading = 0; // faces +Z initially to greet the player
  let speed = 0;
  let path: THREE.Vector2[] | null = null;
  let pathIdx = 0;
  let onArrive: ((arrived: boolean) => void) | null = null;
  let stuckTimer = 0;

  const cellOf = (x: number, z: number): [number, number] => [
    THREE.MathUtils.clamp(Math.round((x - b.minX) / NAV_CELL), 0, cols - 1),
    THREE.MathUtils.clamp(Math.round((z - b.minZ) / NAV_CELL), 0, rows - 1),
  ];

  const nearestFree = (i: number, j: number): [number, number] => {
    if (!blocked[j * cols + i]) return [i, j];
    for (let r = 1; r < 14; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          const ni = i + di;
          const nj = j + dj;
          if (ni >= 0 && nj >= 0 && ni < cols && nj < rows && !blocked[nj * cols + ni]) {
            return [ni, nj];
          }
        }
      }
    }
    return [i, j];
  };

  const clearLine = (a: THREE.Vector2, c: THREE.Vector2): boolean => {
    const dist = a.distanceTo(c);
    const steps = Math.ceil(dist / (NAV_CELL * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (hitsObstacle(obstacles, a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t, PLAYER_RADIUS + 0.03)) {
        return false;
      }
    }
    return true;
  };

  const smoothPath = (pts: THREE.Vector2[]): THREE.Vector2[] => {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    let k = 0;
    while (k < pts.length - 1) {
      let far = k + 1;
      for (let m = pts.length - 1; m > k + 1; m--) {
        if (clearLine(pts[k], pts[m])) {
          far = m;
          break;
        }
      }
      out.push(pts[far]);
      k = far;
    }
    return out;
  };

  const astar = (sx: number, sz: number, tx: number, tz: number): THREE.Vector2[] | null => {
    const [si, sj] = nearestFree(...cellOf(sx, sz));
    const [ti, tj] = nearestFree(...cellOf(tx, tz));
    const startIdx = si + sj * cols;
    const goalIdx = ti + tj * cols;

    const total = cols * rows;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const open: number[] = [startIdx];
    inOpen[startIdx] = 1;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(ti - si, tj - sj);

    while (open.length > 0) {
      let best = 0;
      for (let k = 1; k < open.length; k++) {
        if (fScore[open[k]] < fScore[open[best]]) best = k;
      }
      const cur = open[best];
      open.splice(best, 1);
      inOpen[cur] = 0;
      if (cur === goalIdx) break;
      closed[cur] = 1;

      const ci = cur % cols;
      const cj = (cur / cols) | 0;

      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
          const n = ni + nj * cols;
          if (blocked[n] || closed[n]) continue;
          if (di !== 0 && dj !== 0 && (blocked[ci + di + cj * cols] || blocked[ci + (cj + dj) * cols])) {
            continue;
          }
          const nextG = gScore[cur] + (di !== 0 && dj !== 0 ? 1.414 : 1);
          if (nextG < gScore[n]) {
            gScore[n] = nextG;
            cameFrom[n] = cur;
            fScore[n] = nextG + Math.hypot(ti - ni, tj - nj);
            if (!inOpen[n]) {
              open.push(n);
              inOpen[n] = 1;
            }
          }
        }
      }
    }

    if (cameFrom[goalIdx] === -1 && goalIdx !== startIdx) return null;

    const pts: THREE.Vector2[] = [];
    for (let c = goalIdx; c !== -1; c = cameFrom[c]) {
      pts.push(new THREE.Vector2(cx(c % cols), cz((c / cols) | 0)));
    }
    pts.reverse();
    if (!hitsObstacle(obstacles, tx, tz, PLAYER_RADIUS)) {
      pts[pts.length - 1] = new THREE.Vector2(tx, tz);
    }
    return smoothPath(pts);
  };

  return {
    pos,
    vel,
    get heading() {
      return heading;
    },
    set heading(h: number) {
      heading = wrapAngle(h);
    },
    get speed() {
      return speed;
    },
    get isAutoWalking() {
      return path !== null;
    },
    goTo(tx, tz, onDone) {
      const clampedX = THREE.MathUtils.clamp(tx, b.minX + 0.3, b.maxX - 0.3);
      const clampedZ = THREE.MathUtils.clamp(tz, b.minZ + 0.3, b.maxZ - 0.3);
      if (Math.hypot(clampedX - pos.x, clampedZ - pos.y) < 0.38) {
        path = null;
        onArrive = null;
        onDone?.(true);
        return;
      }
      path = astar(pos.x, pos.y, clampedX, clampedZ);
      pathIdx = 1;
      onArrive = onDone ?? null;
      stuckTimer = 0;
      if (!path) {
        const cb = onArrive;
        onArrive = null;
        cb?.(false);
      } else if (path.length < 2) {
        path = null;
        const cb = onArrive;
        onArrive = null;
        cb?.(true);
      }
    },
    stop() {
      path = null;
      onArrive = null;
      stuckTimer = 0;
    },
    update(dt, stick) {
      desired.set(0, 0);

      if (stick && stick.lengthSq() > 0.003) {
        path = null;
        onArrive = null;
        desired.set(stick.x, -stick.y); // screen up = north (-Z)
        if (desired.lengthSq() > 1) desired.normalize();
        desired.multiplyScalar(WALK_SPEED);
      } else if (path) {
        const waypoint = path[pathIdx];
        tmp.subVectors(waypoint, pos);
        const dist = tmp.length();
        const isLast = pathIdx === path.length - 1;

        if (dist < (isLast ? 0.18 : 0.38)) {
          if (isLast) {
            path = null;
            const cb = onArrive;
            onArrive = null;
            cb?.(true);
          } else {
            pathIdx++;
          }
        } else {
          const slow = isLast ? Math.min(1, dist / 0.78) : 1;
          desired.copy(tmp).divideScalar(dist).multiplyScalar(WALK_SPEED * Math.max(0.42, slow));
        }
      }

      const k = 1 - Math.exp(-dt * 12);
      vel.x += (desired.x - vel.x) * k;
      vel.y += (desired.y - vel.y) * k;

      const nx = pos.x + vel.x * dt;
      const nz = pos.y + vel.y * dt;

      if (!hitsObstacle(obstacles, nx, pos.y, PLAYER_RADIUS)) pos.x = nx;
      else vel.x *= 0.2;

      if (!hitsObstacle(obstacles, pos.x, nz, PLAYER_RADIUS)) pos.y = nz;
      else vel.y *= 0.2;

      pos.x = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      pos.y = THREE.MathUtils.clamp(pos.y, b.minZ, b.maxZ);

      speed = vel.length();

      if (path && speed < 0.08 && desired.lengthSq() > 0.04) {
        stuckTimer += dt;
        if (stuckTimer > 0.55) {
          stuckTimer = 0;
          path = null;
          const cb = onArrive;
          onArrive = null;
          cb?.(true);
        }
      } else {
        stuckTimer = 0;
      }

      if (speed > 0.15) {
        const targetHeading = Math.atan2(vel.x, vel.y);
        let diff = targetHeading - heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        heading = wrapAngle(heading + diff * (1 - Math.exp(-dt * 14)));
      }

      return speed;
    },
  };
}

// ============================================================================
// Procedural Textures, Bicycle Attachment & Petal Geometry Helpers
// ============================================================================
function createHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(48, 48, 2, 48, 48, 48);
    grad.addColorStop(0, 'rgba(255, 245, 214, 0.96)');
    grad.addColorStop(0.28, 'rgba(245, 190, 96, 0.58)');
    grad.addColorStop(0.65, 'rgba(240, 152, 68, 0.16)');
    grad.addColorStop(1, 'rgba(240, 152, 68, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSakuraPetalGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    0.0, 0.0, 0.095,
    0.062, 0.016, 0.018,
    0.032, 0.01, -0.075,
    0.0, 0.005, -0.048,
    -0.032, 0.01, -0.075,
    -0.062, 0.016, 0.018,
    0.0, -0.009, 0.006,
  ]);
  const indices = [
    0, 1, 6,
    1, 2, 6,
    2, 3, 6,
    3, 4, 6,
    4, 5, 6,
    5, 0, 6,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createMamachariBikeMesh(toonKit: ReturnType<typeof createToonKit>): THREE.Group {
  const bikeGroup = new THREE.Group();
  const v = new VoxelBuilder();
  // Front & rear wheels (+Z is forward for avatar!)
  v.box(0, 0.27, 0.54, 0.07, 0.5, 0.5, '#252934');
  v.box(0, 0.27, 0.54, 0.08, 0.3, 0.3, '#CBD4DF');
  v.box(0, 0.27, -0.46, 0.07, 0.5, 0.5, '#252934');
  v.box(0, 0.27, -0.46, 0.08, 0.3, 0.3, '#CBD4DF');
  // Mint-Jade Mamachari frame + stem + handlebars + golden basket
  v.box(0, 0.44, 0.04, 0.08, 0.09, 0.92, '#28C295');
  v.box(0, 0.68, 0.44, 0.08, 0.56, 0.08, '#28C295');
  v.box(0, 0.94, 0.42, 0.54, 0.07, 0.07, '#DCE3EC');
  v.box(0, 0.72, -0.14, 0.16, 0.08, 0.24, '#6A4228'); // saddle
  v.box(0, 0.78, 0.66, 0.34, 0.24, 0.24, '#C89848'); // front basket
  const mesh = v.mesh(toonKit, { outline: true, px: 1.4 });
  mesh.raycast = () => {};
  bikeGroup.add(mesh);
  bikeGroup.visible = false;
  return bikeGroup;
}

interface VpnSignpostHandle {
  group: THREE.Group;
  frameMesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
  redraw: () => void;
  dispose: () => void;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawVpnSignCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Dark Kyoto lacquer signboard panel with thin golden frame
  drawRoundedRectPath(ctx, 6, 6, w - 12, h - 12, 22);
  const bgGrad = ctx.createLinearGradient(0, 6, 0, h - 6);
  bgGrad.addColorStop(0, '#1B2030');
  bgGrad.addColorStop(1, '#121521');
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#F0B44C';
  ctx.stroke();

  // Inner thin golden hairline
  drawRoundedRectPath(ctx, 16, 16, w - 32, h - 32, 15);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(240, 180, 76, 0.45)';
  ctx.stroke();

  // Decorative Kyoto corner gold studs
  ctx.fillStyle = '#F0B44C';
  for (const [cx, cy] of [
    [30, 30],
    [w - 30, 30],
    [30, h - 30],
    [w - 30, h - 30],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top emerald multiplayer pill badge
  drawRoundedRectPath(ctx, 52, 28, w - 104, 48, 24);
  ctx.fillStyle = 'rgba(40, 194, 149, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(40, 194, 149, 0.68)';
  ctx.stroke();

  // Crisp glowing emerald live dot
  ctx.beginPath();
  ctx.arc(82, 52, 10, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40, 194, 149, 0.30)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(82, 52, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#28C295';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#38E0AD';
  ctx.fillText('LIVE MULTIPLAYER • TOWN 1', w * 0.5 + 14, 53, w - 165);

  // Subtle horizontal golden divider
  ctx.beginPath();
  ctx.moveTo(46, 98);
  ctx.lineTo(w - 46, 98);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(240, 180, 76, 0.38)';
  ctx.stroke();

  // Main NFC Burmese VPN headline in luminous Kyoto gold (generous vertical clearance)
  const mainLabel = 'VPN ဖွင့်ထားပါ!'.normalize('NFC');
  ctx.font = '700 46px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#F7CE76';
  ctx.fillText(mainLabel, w * 0.5, 168, w - 64);

  ctx.restore();
}

function createVpnWarningSignpost(toonKit: ReturnType<typeof createToonKit>): VpnSignpostHandle {
  const group = new THREE.Group();
  group.name = 'Town0VpnWarningSignpost';
  // Mounted right beside Town 0 South Road (clear of |x|<=1.85 corridor, z=15.8 gate pillar, z=17.2 boulder, z=18.9 toro lantern & shrub)
  group.position.set(2.65, 0, 17.85);

  const v = new VoxelBuilder();
  // Twin basalt plinths & cedar standing posts
  for (const sx of [-0.56, 0.56]) {
    v.box(sx, 0.11, 0, 0.2, 0.22, 0.2, KYOTO.stoneDark);
    v.box(sx, 1.13, 0, 0.1, 1.82, 0.1, KYOTO.woodDark);
  }
  // Horizontal cedar support beams
  v.box(0, 0.5, 0, 1.12, 0.09, 0.08, KYOTO.wood);
  v.box(0, 1.28, 0, 1.26, 0.07, 0.1, KYOTO.wood);
  // Dark wooden signboard backing + golden trim bars
  v.box(0, 1.64, 0, 1.3, 0.68, 0.09, KYOTO.charred);
  v.box(0, 1.99, 0, 1.34, 0.04, 0.11, KYOTO.gold);
  v.box(0, 1.29, 0, 1.34, 0.04, 0.11, KYOTO.gold);
  // Traditional Kyoto gabled dark-tiled mini-roof with golden ridge & finials
  v.box(0, 2.05, 0, 1.42, 0.08, 0.16, KYOTO.woodDark);
  v.box(0, 2.13, 0, 1.48, 0.09, 0.34, KYOTO.roof);
  v.box(0, 2.21, 0, 1.42, 0.08, 0.22, KYOTO.roof);
  v.box(0, 2.27, 0, 1.46, 0.055, 0.1, KYOTO.gold);
  v.box(-0.74, 2.3, 0, 0.07, 0.08, 0.1, KYOTO.gold);
  v.box(0.74, 2.3, 0, 0.07, 0.08, 0.1, KYOTO.gold);

  const frameMesh = v.mesh(toonKit, { outline: true, px: 1.4 });
  frameMesh.raycast = () => {};
  group.add(frameMesh);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  drawVpnSignCanvas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const faceGeo = new THREE.PlaneGeometry(1.22, 0.61);
  const faceMat = new THREE.MeshBasicMaterial({
    map: texture,
    toneMapped: false,
  });

  // North face (-Z): faces players walking south from Town 0 toward Town 1
  const northFace = new THREE.Mesh(faceGeo, faceMat);
  northFace.position.set(0, 1.64, -0.052);
  northFace.rotation.y = Math.PI;
  northFace.raycast = () => {};
  group.add(northFace);

  // South face (+Z): also crisp and readable from Town 0 Bird's-Eye camera looking North!
  const southFace = new THREE.Mesh(faceGeo, faceMat);
  southFace.position.set(0, 1.64, 0.052);
  southFace.raycast = () => {};
  group.add(southFace);

  return {
    group,
    frameMesh,
    texture,
    redraw: () => {
      drawVpnSignCanvas(canvas);
      texture.needsUpdate = true;
    },
    dispose: () => {
      group.removeFromParent();
      frameMesh.geometry.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      texture.dispose();
    },
  };
}

function clampLit(litLanterns: number | undefined, level: number): number {
  const raw = typeof litLanterns === 'number' && Number.isFinite(litLanterns) ? litLanterns : level;
  return Math.min(6, Math.max(1, Math.round(raw)));
}

// ============================================================================
// Main Walkable 3D Kyoto Study Town + 6-Town Streamed Open World Component
// ============================================================================
export function KaigoWorld3D({
  activeStation,
  lang,
  level,
  litLanterns,
  recommendedBuilding = 'exam',
  dayPeriod = 'auto',
  activeNpcId = null,
  activeOpenNpcId = null,
  isPro = false,
  cameraMode = 'auto',
  speedMode = 'walk',
  graphicsMode = 'auto',
  collectedScrollIds,
  effectSignal,
  walkCommand,
  openWorldCommand,
  interactive = true,
  renderPaused = false,
  onEnterBuilding,
  onNearbyBuildingChange,
  onPlayerMove,
  onSelectStation,
  onDayPeriodResolved,
  onTalkNpc,
  onNearbyNpcChange,
  onTownChange,
  onEffectiveCameraChange,
  onNearbyOpenDoorChange,
  onNearbyOpenNpcChange,
  onTalkOpenNpc,
  onInteriorChange,
  onCollectScroll,
  onHitProBlockade,
  onLiveEventUpdate,
  onOpenEventChallenge,
  onResolvedQualityTier,
  onHitWorldBoundary,
  onNearbyLandmarkChange,
  playerIdentity,
  equippedOutfitId = DEFAULT_EQUIPPED_OUTFIT,
  previewOutfitId = null,
  emoteCommand = null,
  trophyCommand = null,
  roomCode = DEFAULT_ROOM_CODE,
  duelOutbound = null,
  leaderboardEntries,
  onOnlineStateChange,
  onNearbyBoutiqueChange,
  onNearbyLeaderboardChange,
  onNearbyJoinableDanceChange,
  onTapSocialPlayer,
  onIncomingDuelEvent,
  vpnWarningAcknowledged = false,
  onApproachTown1Gate,
  onRemoteChat,
  onNearbySocialTargetChange,
  onNearbyJlptDoorChange,
  onNearbyJlptStationChange,
  onSelectJlptStation,
}: KaigoWorld3DProps) {
  const rootWrapRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const joyRingRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const lockedJoyBaseRef = useRef<HTMLDivElement | null>(null);
  const lockedJoyKnobRef = useRef<HTMLDivElement | null>(null);

  const activeStationRef = useRef<WorldStation>(activeStation);
  const langRef = useRef<'my' | 'en'>(lang);
  const interactiveRef = useRef<boolean>(interactive);
  const renderPausedRef = useRef<boolean>(renderPaused);
  const litLanternsRef = useRef<number>(clampLit(litLanterns, level));
  const recommendedRef = useRef<BuildingId>(recommendedBuilding);
  const dayPeriodRef = useRef<DayPeriodMode>(dayPeriod);
  const activeNpcIdRef = useRef<string | null>(activeNpcId);
  const activeOpenNpcIdRef = useRef<string | null>(activeOpenNpcId);
  const isProRef = useRef<boolean>(isPro);
  const cameraModeRef = useRef<CameraViewMode>(cameraMode);
  const speedModeRef = useRef<TravelSpeedMode>(speedMode);
  const graphicsModeRef = useRef<GraphicsQualityMode>(graphicsMode);
  const collectedScrollIdsRef = useRef<ReadonlySet<string>>(collectedScrollIds ?? new Set());
  const levelRef = useRef<number>(level);
  const playerIdentityRef = useRef<SocialPlayerIdentity | undefined>(playerIdentity);
  const equippedOutfitIdRef = useRef<string>(equippedOutfitId);
  const previewOutfitIdRef = useRef<string | null>(previewOutfitId);
  const roomCodeRef = useRef<string>(roomCode);
  const leaderboardEntriesRef = useRef<readonly LeaderboardEntry[] | undefined>(leaderboardEntries);

  const onEnterRef = useRef<typeof onEnterBuilding>(onEnterBuilding);
  const onNearbyRef = useRef<typeof onNearbyBuildingChange>(onNearbyBuildingChange);
  const onMoveRef = useRef<typeof onPlayerMove>(onPlayerMove);
  const onSelectRef = useRef<typeof onSelectStation>(onSelectStation);
  const onPeriodResolvedRef = useRef<typeof onDayPeriodResolved>(onDayPeriodResolved);
  const onTalkNpcRef = useRef<typeof onTalkNpc>(onTalkNpc);
  const onNearbyNpcRef = useRef<typeof onNearbyNpcChange>(onNearbyNpcChange);
  const onTownChangeRef = useRef<typeof onTownChange>(onTownChange);
  const onEffectiveCameraRef = useRef<typeof onEffectiveCameraChange>(onEffectiveCameraChange);
  const onNearbyOpenDoorRef = useRef<typeof onNearbyOpenDoorChange>(onNearbyOpenDoorChange);
  const onNearbyOpenNpcRef = useRef<typeof onNearbyOpenNpcChange>(onNearbyOpenNpcChange);
  const onTalkOpenNpcRef = useRef<typeof onTalkOpenNpc>(onTalkOpenNpc);
  const onInteriorChangeRef = useRef<typeof onInteriorChange>(onInteriorChange);
  const onCollectScrollRef = useRef<typeof onCollectScroll>(onCollectScroll);
  const onHitProBlockadeRef = useRef<typeof onHitProBlockade>(onHitProBlockade);
  const onLiveEventUpdateRef = useRef<typeof onLiveEventUpdate>(onLiveEventUpdate);
  const onOpenEventChallengeRef = useRef<typeof onOpenEventChallenge>(onOpenEventChallenge);
  const onResolvedQualityTierRef = useRef<typeof onResolvedQualityTier>(onResolvedQualityTier);
  const onHitWorldBoundaryRef = useRef<typeof onHitWorldBoundary>(onHitWorldBoundary);
  const onNearbyLandmarkChangeRef = useRef<typeof onNearbyLandmarkChange>(onNearbyLandmarkChange);
  const onOnlineStateChangeRef = useRef<typeof onOnlineStateChange>(onOnlineStateChange);
  const onNearbyBoutiqueChangeRef = useRef<typeof onNearbyBoutiqueChange>(onNearbyBoutiqueChange);
  const onNearbyLeaderboardChangeRef = useRef<typeof onNearbyLeaderboardChange>(onNearbyLeaderboardChange);
  const onNearbyJoinableDanceChangeRef = useRef<typeof onNearbyJoinableDanceChange>(onNearbyJoinableDanceChange);
  const onTapSocialPlayerRef = useRef<typeof onTapSocialPlayer>(onTapSocialPlayer);
  const onIncomingDuelEventRef = useRef<typeof onIncomingDuelEvent>(onIncomingDuelEvent);
  const vpnWarningAcknowledgedRef = useRef<boolean>(vpnWarningAcknowledged);
  const onApproachTown1GateRef = useRef<typeof onApproachTown1Gate>(onApproachTown1Gate);
  const onRemoteChatRef = useRef<typeof onRemoteChat>(onRemoteChat);
  const onNearbySocialTargetChangeRef = useRef<typeof onNearbySocialTargetChange>(onNearbySocialTargetChange);
  const onNearbyJlptDoorRef = useRef<typeof onNearbyJlptDoorChange>(onNearbyJlptDoorChange);
  const onNearbyJlptStationRef = useRef<typeof onNearbyJlptStationChange>(onNearbyJlptStationChange);
  const onSelectJlptStationRef = useRef<typeof onSelectJlptStation>(onSelectJlptStation);

  const lastEffectSeqRef = useRef<number>(-1);
  const lastWalkSeqRef = useRef<number>(-1);
  const lastOwCmdSeqRef = useRef<number>(-1);
  const lastEmoteSeqRef = useRef<number>(-1);
  const lastTrophySeqRef = useRef<number>(-1);
  const lastDuelSeqRef = useRef<number>(-1);
  const triggerEffectRef = useRef<((type: WorldEffectSignal['type']) => void) | null>(null);
  const triggerWalkRef = useRef<((cmd: WalkTargetCommand) => void) | null>(null);
  const triggerOwCmdRef = useRef<((cmd: OpenWorldCommand) => void) | null>(null);
  const syncPauseRef = useRef<(() => void) | null>(null);
  const refreshSignsRef = useRef<(() => void) | null>(null);
  const syncDaytimeRef = useRef<(() => void) | null>(null);
  const syncTalkingNpcRef = useRef<((id: string | null) => void) | null>(null);
  const syncTalkingOpenNpcRef = useRef<((id: string | null) => void) | null>(null);
  const syncProStatusRef = useRef<((pro: boolean) => void) | null>(null);
  const syncGraphicsModeRef = useRef<(() => void) | null>(null);
  const syncOutfitRef = useRef<(() => void) | null>(null);
  const syncPlayerIdentityRef = useRef<(() => void) | null>(null);
  const syncRoomCodeRef = useRef<((code: string) => void) | null>(null);
  const syncLeaderboardRef = useRef<((entries: readonly LeaderboardEntry[]) => void) | null>(null);
  const triggerEmoteRef = useRef<((emoteId: string) => void) | null>(null);
  const triggerTrophyRef = useRef<(() => void) | null>(null);
  const triggerDuelOutboundRef = useRef<((cmd: DuelOutboundCommand) => void) | null>(null);

  // Locked Joystick shared stick ref (multi-touch isolated from canvas orbit!)
  const lockedStickRef = useRef<{ x: number; y: number; pointerId: number | null }>({
    x: 0,
    y: 0,
    pointerId: null,
  });

  const [webglFailed, setWebglFailed] = useState(false);
  const [overlayLook, setOverlayLook] = useState<DaytimePalette>(() => getPaletteForMode(dayPeriod));
  const [showLockedJoy, setShowLockedJoy] = useState(false);
  const [inInteriorRender, setInInteriorRender] = useState(false);
  const [isMobileClient] = useState<boolean>(() => isMobileDevice());

  useEffect(() => {
    activeStationRef.current = activeStation;
    syncPauseRef.current?.();
  }, [activeStation]);

  useEffect(() => {
    renderPausedRef.current = renderPaused;
    syncPauseRef.current?.();
  }, [renderPaused]);

  useEffect(() => {
    langRef.current = lang;
    refreshSignsRef.current?.();
  }, [lang]);

  const resetLockedJoy = useCallback(() => {
    lockedStickRef.current.x = 0;
    lockedStickRef.current.y = 0;
    lockedStickRef.current.pointerId = null;
    if (lockedJoyKnobRef.current) lockedJoyKnobRef.current.style.transform = '';
  }, []);

  useEffect(() => {
    interactiveRef.current = interactive;
    if (!interactive || !showLockedJoy || activeStation !== 'home') {
      resetLockedJoy();
    }
  }, [interactive, showLockedJoy, activeStation, resetLockedJoy]);

  useEffect(() => {
    const onGlobalPointerEnd = (e: PointerEvent) => {
      if (lockedStickRef.current.pointerId === e.pointerId) {
        resetLockedJoy();
      }
    };
    window.addEventListener('pointerup', onGlobalPointerEnd, true);
    window.addEventListener('pointercancel', onGlobalPointerEnd, true);
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd, true);
      window.removeEventListener('pointercancel', onGlobalPointerEnd, true);
    };
  }, [resetLockedJoy]);

  useEffect(() => {
    litLanternsRef.current = clampLit(litLanterns, level);
    levelRef.current = level;
    syncPlayerIdentityRef.current?.();
  }, [litLanterns, level]);

  useEffect(() => {
    recommendedRef.current = recommendedBuilding;
  }, [recommendedBuilding]);

  useEffect(() => {
    dayPeriodRef.current = dayPeriod;
    syncDaytimeRef.current?.();
  }, [dayPeriod]);

  useEffect(() => {
    activeNpcIdRef.current = activeNpcId;
    syncTalkingNpcRef.current?.(activeNpcId);
  }, [activeNpcId]);

  useEffect(() => {
    activeOpenNpcIdRef.current = activeOpenNpcId;
    syncTalkingOpenNpcRef.current?.(activeOpenNpcId);
  }, [activeOpenNpcId]);

  useEffect(() => {
    isProRef.current = isPro;
    syncProStatusRef.current?.(isPro);
    syncPlayerIdentityRef.current?.();
  }, [isPro]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    speedModeRef.current = speedMode;
  }, [speedMode]);

  useEffect(() => {
    graphicsModeRef.current = graphicsMode;
    syncGraphicsModeRef.current?.();
  }, [graphicsMode]);

  useEffect(() => {
    if (collectedScrollIds) {
      collectedScrollIdsRef.current = collectedScrollIds;
    }
  }, [collectedScrollIds]);

  useEffect(() => {
    onEnterRef.current = onEnterBuilding;
  }, [onEnterBuilding]);

  useEffect(() => {
    onNearbyRef.current = onNearbyBuildingChange;
  }, [onNearbyBuildingChange]);

  useEffect(() => {
    onMoveRef.current = onPlayerMove;
  }, [onPlayerMove]);

  useEffect(() => {
    onSelectRef.current = onSelectStation;
  }, [onSelectStation]);

  useEffect(() => {
    onPeriodResolvedRef.current = onDayPeriodResolved;
  }, [onDayPeriodResolved]);

  useEffect(() => {
    onTalkNpcRef.current = onTalkNpc;
  }, [onTalkNpc]);

  useEffect(() => {
    onNearbyNpcRef.current = onNearbyNpcChange;
  }, [onNearbyNpcChange]);

  useEffect(() => {
    onTownChangeRef.current = onTownChange;
  }, [onTownChange]);

  useEffect(() => {
    onEffectiveCameraRef.current = onEffectiveCameraChange;
  }, [onEffectiveCameraChange]);

  useEffect(() => {
    onNearbyOpenDoorRef.current = onNearbyOpenDoorChange;
  }, [onNearbyOpenDoorChange]);

  useEffect(() => {
    onNearbyOpenNpcRef.current = onNearbyOpenNpcChange;
  }, [onNearbyOpenNpcChange]);

  useEffect(() => {
    onTalkOpenNpcRef.current = onTalkOpenNpc;
  }, [onTalkOpenNpc]);

  useEffect(() => {
    onInteriorChangeRef.current = onInteriorChange;
  }, [onInteriorChange]);

  useEffect(() => {
    onCollectScrollRef.current = onCollectScroll;
  }, [onCollectScroll]);

  useEffect(() => {
    onHitProBlockadeRef.current = onHitProBlockade;
  }, [onHitProBlockade]);

  useEffect(() => {
    onLiveEventUpdateRef.current = onLiveEventUpdate;
  }, [onLiveEventUpdate]);

  useEffect(() => {
    onOpenEventChallengeRef.current = onOpenEventChallenge;
  }, [onOpenEventChallenge]);

  useEffect(() => {
    onResolvedQualityTierRef.current = onResolvedQualityTier;
  }, [onResolvedQualityTier]);

  useEffect(() => {
    onHitWorldBoundaryRef.current = onHitWorldBoundary;
  }, [onHitWorldBoundary]);

  useEffect(() => {
    onNearbyLandmarkChangeRef.current = onNearbyLandmarkChange;
  }, [onNearbyLandmarkChange]);

  useEffect(() => {
    onOnlineStateChangeRef.current = onOnlineStateChange;
  }, [onOnlineStateChange]);

  useEffect(() => {
    onNearbyBoutiqueChangeRef.current = onNearbyBoutiqueChange;
  }, [onNearbyBoutiqueChange]);

  useEffect(() => {
    onNearbyLeaderboardChangeRef.current = onNearbyLeaderboardChange;
  }, [onNearbyLeaderboardChange]);

  useEffect(() => {
    onNearbyJoinableDanceChangeRef.current = onNearbyJoinableDanceChange;
  }, [onNearbyJoinableDanceChange]);

  useEffect(() => {
    onTapSocialPlayerRef.current = onTapSocialPlayer;
  }, [onTapSocialPlayer]);

  useEffect(() => {
    onIncomingDuelEventRef.current = onIncomingDuelEvent;
  }, [onIncomingDuelEvent]);

  useEffect(() => {
    vpnWarningAcknowledgedRef.current = vpnWarningAcknowledged;
  }, [vpnWarningAcknowledged]);

  useEffect(() => {
    onApproachTown1GateRef.current = onApproachTown1Gate;
  }, [onApproachTown1Gate]);

  useEffect(() => {
    onRemoteChatRef.current = onRemoteChat;
  }, [onRemoteChat]);

  useEffect(() => {
    onNearbySocialTargetChangeRef.current = onNearbySocialTargetChange;
  }, [onNearbySocialTargetChange]);

  useEffect(() => {
    onNearbyJlptDoorRef.current = onNearbyJlptDoorChange;
  }, [onNearbyJlptDoorChange]);

  useEffect(() => {
    onNearbyJlptStationRef.current = onNearbyJlptStationChange;
  }, [onNearbyJlptStationChange]);

  useEffect(() => {
    onSelectJlptStationRef.current = onSelectJlptStation;
  }, [onSelectJlptStation]);

  useEffect(() => {
    playerIdentityRef.current = playerIdentity;
    syncPlayerIdentityRef.current?.();
  }, [playerIdentity]);

  useEffect(() => {
    equippedOutfitIdRef.current = equippedOutfitId;
    previewOutfitIdRef.current = previewOutfitId;
    syncOutfitRef.current?.();
  }, [equippedOutfitId, previewOutfitId]);

  useEffect(() => {
    roomCodeRef.current = roomCode;
    syncRoomCodeRef.current?.(roomCode);
  }, [roomCode]);

  useEffect(() => {
    leaderboardEntriesRef.current = leaderboardEntries;
    if (leaderboardEntries && leaderboardEntries.length > 0) {
      syncLeaderboardRef.current?.(leaderboardEntries);
    }
  }, [leaderboardEntries]);

  useEffect(() => {
    if (!emoteCommand || emoteCommand.seq === lastEmoteSeqRef.current) return;
    lastEmoteSeqRef.current = emoteCommand.seq;
    triggerEmoteRef.current?.(emoteCommand.emoteId);
  }, [emoteCommand]);

  useEffect(() => {
    if (!trophyCommand || trophyCommand.seq === lastTrophySeqRef.current) return;
    lastTrophySeqRef.current = trophyCommand.seq;
    triggerTrophyRef.current?.();
  }, [trophyCommand]);

  useEffect(() => {
    if (!duelOutbound || duelOutbound.seq === lastDuelSeqRef.current) return;
    lastDuelSeqRef.current = duelOutbound.seq;
    triggerDuelOutboundRef.current?.(duelOutbound);
  }, [duelOutbound]);

  useEffect(() => {
    if (!effectSignal || effectSignal.seq === lastEffectSeqRef.current) return;
    lastEffectSeqRef.current = effectSignal.seq;
    triggerEffectRef.current?.(effectSignal.type);
  }, [effectSignal]);

  useEffect(() => {
    if (!walkCommand || walkCommand.seq === lastWalkSeqRef.current) return;
    lastWalkSeqRef.current = walkCommand.seq;
    triggerWalkRef.current?.(walkCommand);
  }, [walkCommand]);

  useEffect(() => {
    if (!openWorldCommand || openWorldCommand.seq === lastOwCmdSeqRef.current) return;
    lastOwCmdSeqRef.current = openWorldCommand.seq;
    triggerOwCmdRef.current?.(openWorldCommand);
  }, [openWorldCommand]);

  // ============================================================================
  // Multi-Touch Safe Locked Virtual Joystick Handlers (Fixed bottom-left thumb zone!)
  // ============================================================================
  const LOCKED_JOY_MAX = 40;

  const updateLockedJoyFromClient = (clientX: number, clientY: number) => {
    const base = lockedJoyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    const k = len > LOCKED_JOY_MAX ? LOCKED_JOY_MAX / len : 1;
    const clampedX = dx * k;
    const clampedY = dy * k;
    if (lockedJoyKnobRef.current) {
      lockedJoyKnobRef.current.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
    }
    const nx = clampedX / LOCKED_JOY_MAX;
    const ny = -clampedY / LOCKED_JOY_MAX;
    if (Math.hypot(nx, ny) < 0.1) {
      lockedStickRef.current.x = 0;
      lockedStickRef.current.y = 0;
    } else {
      lockedStickRef.current.x = nx;
      lockedStickRef.current.y = ny;
    }
  };

  const handleLockedJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactiveRef.current || activeStationRef.current !== 'home') return;
    e.stopPropagation();
    if (lockedStickRef.current.pointerId !== null) return;
    lockedStickRef.current.pointerId = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    updateLockedJoyFromClient(e.clientX, e.clientY);
  };

  const handleLockedJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lockedStickRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    updateLockedJoyFromClient(e.clientX, e.clientY);
  };

  const handleLockedJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lockedStickRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    lockedStickRef.current.pointerId = null;
    lockedStickRef.current.x = 0;
    lockedStickRef.current.y = 0;
    if (lockedJoyKnobRef.current) {
      lockedJoyKnobRef.current.style.transform = '';
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let timer: THREE.Timer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let propsBundle: TownPropsBundle | null = null;
    let npcsBundle: TownNpcsBundle | null = null;
    let jlptCampus: Town0JlptCampusBuildResult | null = null;
    let owManager: OpenWorldManager | null = null;
    let interiorEngine: InteriorEngine | null = null;
    let localCosmetics: AvatarCosmeticController | null = null;
    let localChatBubble: PlayerChatBubbleHandle | null = null;
    let vpnSignpost: VpnSignpostHandle | null = null;
    let socialWorld: SocialMultiplayerWorld | null = null;
    let disposed = false;

    const cleanupListeners: Array<() => void> = [];
    const extraTextures: THREE.Texture[] = [];
    const toonKit = createToonKit();

    try {
      const initW = Math.max(container.clientWidth, 320);
      const initH = Math.max(container.clientHeight, 320);
      const isMobile = isMobileDevice();

      renderer = new THREE.WebGLRenderer({
        antialias: true, // Keeps full 24-bit mobile depth precision & eliminates jagged outline bleed on Android GPUs!
        alpha: false,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });

      const detectedTier: DeviceQualityTier = detectHardwareTier(renderer);
      let activeQualityProfile: DeviceQualityProfile = resolveQualityProfile(
        graphicsModeRef.current,
        detectedTier,
        isMobile,
      );
      let lastEmittedQualityTier: DeviceQualityTier | null = null;
      let thermalDprPenalty = 0;
      const computeEffectiveDpr = (profile: DeviceQualityProfile): number =>
        Math.max(1.0, Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap) - thermalDprPenalty);
      const initDpr = computeEffectiveDpr(activeQualityProfile);

      renderer.setPixelRatio(initDpr);
      renderer.setSize(initW, initH, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = activeQualityProfile.shadowMapSize > 0;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (isMobile) {
        // Static-architecture cached shadow map on mobile: re-bakes ONLY when player moves >= 1.8m or state changes!
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
      }

      const outlineScale = Math.max(initDpr, 1.75);
      toonKit.setOutlineResolution(initW * outlineScale, initH * outlineScale);

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'none';
      canvas.style.cursor = 'pointer';
      container.appendChild(canvas);

      const handleContextLost = (ev: Event) => ev.preventDefault();
      canvas.addEventListener('webglcontextlost', handleContextLost, false);
      cleanupListeners.push(() => canvas.removeEventListener('webglcontextlost', handleContextLost, false));

      // ------------------------------------------------------------------
      // 1. Scene, 4-Cycle Dynamic Lighting & Sky/Fuji/Sun/Moon Backdrop
      // ------------------------------------------------------------------
      let currentPalette: DaytimePalette = getPaletteForMode(dayPeriodRef.current);
      let targetPalette: DaytimePalette = { ...currentPalette };
      let paletteBlendTime = 0;
      let lastEmittedPeriod: ResolvedDayPeriod | null = null;
      let clockRecheckTimer = 30;
      let lastAppliedInInterior = false;
      let lastAppliedInOpenWorld = false;
      let shadowDirty = true;
      let shadowLastX = Number.NaN;
      let shadowLastZ = Number.NaN;
      let shadowFrameSkip = 0;

      scene = new THREE.Scene();
      const sceneBgColor = new THREE.Color(currentPalette.fogColor);
      scene.background = sceneBgColor;
      const sceneFog = new THREE.FogExp2(currentPalette.fogColor, currentPalette.fogDensity);
      scene.fog = sceneFog;

      const hemi = new THREE.HemisphereLight(
        new THREE.Color(currentPalette.hemiSky),
        new THREE.Color(currentPalette.hemiGround),
        currentPalette.hemiIntensity,
      );
      const sun = new THREE.DirectionalLight(
        new THREE.Color(currentPalette.sunColor),
        currentPalette.sunIntensity,
      );
      sun.position.set(...currentPalette.sunDir).normalize().multiplyScalar(28);
      sun.target.position.set(0, 0, 2);
      sun.castShadow = activeQualityProfile.shadowMapSize > 0;
      const initShadowSize = Math.max(256, activeQualityProfile.shadowMapSize || 512);
      sun.shadow.mapSize.set(initShadowSize, initShadowSize);
      sun.shadow.camera.left = -activeQualityProfile.shadowFrustum;
      sun.shadow.camera.right = activeQualityProfile.shadowFrustum;
      sun.shadow.camera.top = activeQualityProfile.shadowFrustum;
      sun.shadow.camera.bottom = -activeQualityProfile.shadowFrustum;
      sun.shadow.camera.near = 2.0;
      sun.shadow.camera.far = Math.max(96, activeQualityProfile.shadowFrustum * 2.6);
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.04;
      scene.add(hemi, sun, sun.target);

      const backdrop = createTwilightBackdrop();
      const backdropFuji = backdrop.group.children[4] ?? null;
      const backdropFarHill = backdrop.group.children[5] ?? null;
      const backdropNearHill = backdrop.group.children[6] ?? null;
      // Scale sky dome & stars dynamically to activeQualityProfile.skyRadius so distant mountains/ocean NEVER clip!
      const initSkyScale = activeQualityProfile.skyRadius / 105;
      if (backdrop.group.children[0]) {
        backdrop.group.children[0].scale.setScalar(initSkyScale);
      }
      backdrop.starsMesh.scale.setScalar(initSkyScale);
      backdrop.starsMat.size = 0.56 * initSkyScale;
      scene.add(backdrop.group);
      extraTextures.push(...backdrop.textures);

      // Dedicated Town 0 Root Group (toggled cleanly when stepping inside a 3D Interior!)
      const town0Group = new THREE.Group();
      town0Group.name = 'Town0SakuraPlaza';
      scene.add(town0Group);

      // ------------------------------------------------------------------
      // 2. Textured Kyoto Meadow Ground + Zero-Z-Fighting Disjoint Stone Roads
      // ------------------------------------------------------------------
      const grassCanvas = document.createElement('canvas');
      grassCanvas.width = 256;
      grassCanvas.height = 256;
      const gCtx = grassCanvas.getContext('2d');
      if (gCtx) {
        gCtx.fillStyle = '#FFFFFF';
        gCtx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 420; i++) {
          const sx = (i * 73) % 256;
          const sy = (i * 139) % 256;
          const sw = 4 + (i % 7);
          const sh = 3 + (i % 5);
          gCtx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 238, 0.14)' : 'rgba(18, 42, 32, 0.12)';
          gCtx.fillRect(sx, sy, sw, sh);
        }
        for (let i = 0; i < 42; i++) {
          const px = (i * 97 + 19) % 252;
          const py = (i * 163 + 41) % 252;
          gCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 206, 224, 0.32)' : 'rgba(220, 245, 210, 0.22)';
          gCtx.fillRect(px, py, 3, 2);
        }
      }
      const grassTex = new THREE.CanvasTexture(grassCanvas);
      grassTex.colorSpace = THREE.SRGBColorSpace;
      grassTex.wrapS = THREE.RepeatWrapping;
      grassTex.wrapT = THREE.RepeatWrapping;
      grassTex.repeat.set(10, 10);
      grassTex.anisotropy = Math.min(activeQualityProfile.maxAnisotropy, renderer.capabilities.getMaxAnisotropy());
      extraTextures.push(grassTex);

      const groundMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(currentPalette.groundTint),
        map: grassTex,
        gradientMap: toonKit.gradientTex,
      });
      // Trimmed cleanly to x: -22..22, z: -22..20.4 so ZERO z-fighting with Town 1's NW Park, NE Market & Mirror Lake!
      const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(44, 42.4), groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.set(0, -0.02, -0.8);
      groundMesh.receiveShadow = true;
      town0Group.add(groundMesh);

      // Permanently hidden: worldHorizon + Town 1 proxy LOD already cover south cleanly with zero z-fighting!
      const southPlaceholderMeadow = new THREE.Mesh(new THREE.PlaneGeometry(44, 24), groundMat);
      southPlaceholderMeadow.rotation.x = -Math.PI / 2;
      southPlaceholderMeadow.position.set(0, -0.1, 32.42);
      southPlaceholderMeadow.receiveShadow = true;
      southPlaceholderMeadow.raycast = () => {};
      southPlaceholderMeadow.visible = false;
      town0Group.add(southPlaceholderMeadow);

      const townFlat = new VoxelBuilder();
      const townStatic = new VoxelBuilder();
      const townGlow = new VoxelBuilder();

      const addOrthogonalRoad = (
        x0: number,
        z0: number,
        x1: number,
        z1: number,
        along: 'x' | 'z',
        seedBase: number,
      ) => {
        const w = Math.abs(x1 - x0);
        const d = Math.abs(z1 - z0);
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;
        const curbW = 0.14;
        if (along === 'z') {
          townFlat.box(x0 - curbW * 0.5, 0.014, cz, curbW, 0.028, d, KYOTO.stoneLight);
          townFlat.box(x1 + curbW * 0.5, 0.014, cz, curbW, 0.028, d, KYOTO.stoneLight);
        } else {
          townFlat.box(cx, 0.014, z0 - curbW * 0.5, w, 0.028, curbW, KYOTO.stoneLight);
          townFlat.box(cx, 0.014, z1 + curbW * 0.5, w, 0.028, curbW, KYOTO.stoneLight);
        }
        townFlat.boxMin(x0, -0.004, z0, x1, 0.012, z1, KYOTO.stoneDark);
        const len = along === 'z' ? d : w;
        const courses = Math.max(2, Math.round(len / 0.92));
        for (let i = 0; i < courses; i++) {
          const t0 = i / courses;
          const t1 = (i + 1) / courses;
          const col = jitter(KYOTO.stone, 0.075, seedBase + i * 7);
          if (along === 'z') {
            townFlat.boxMin(x0 + 0.02, 0.012, z0 + d * t0 + 0.025, x1 - 0.02, 0.038, z0 + d * t1 - 0.025, col);
          } else {
            townFlat.boxMin(x0 + w * t0 + 0.025, 0.012, z0 + 0.02, x0 + w * t1 - 0.025, 0.038, z1 - 0.02, col);
          }
        }
      };

      // Disjoint Town 0 Road Network (South Road connects straight to z = 20.4 -> Town 1!)
      addOrthogonalRoad(-1.6, -7.55, 1.6, -0.92, 'z', 10);
      addOrthogonalRoad(-1.6, 5.92, 1.6, 10.2, 'z', 34);
      addOrthogonalRoad(-1.6, 12.8, 1.6, 20.4, 'z', 48);
      addOrthogonalRoad(-14.2, 1.1, -3.42, 3.9, 'x', 60);
      addOrthogonalRoad(3.42, 1.1, 14.2, 3.9, 'x', 85);
      addOrthogonalRoad(-14.2, 10.2, 14.2, 12.8, 'x', 110);

      addOrthogonalRoad(-11.8, -1.05, -9.4, 1.08, 'z', 165);
      addOrthogonalRoad(9.4, -1.05, 11.8, 1.08, 'z', 180);
      addOrthogonalRoad(-11.6, 8.65, -9.2, 10.18, 'z', 195);
      addOrthogonalRoad(9.2, 8.65, 11.6, 10.18, 'z', 210);

      // Central Sakura Welcome Plaza (0, 0, 2.5)
      const plazaZ = 2.5;
      townFlat.cyl(0, 0.0, 0.036, plazaZ, 3.44, KYOTO.stoneLight, 20);
      townFlat.cyl(0, 0.036, 0.048, plazaZ, 3.06, KYOTO.stone, 20);
      townFlat.cyl(0, 0.048, 0.058, plazaZ, 2.2, KYOTO.stoneDark, 20);
      townFlat.cyl(0, 0.058, 0.068, plazaZ, 1.54, KYOTO.plasterWarm, 20);
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(ang) * 0.72;
        const pz = plazaZ + Math.sin(ang) * 0.72;
        townFlat.box(px, 0.073, pz, 0.56, 0.01, 0.56, KYOTO.sakuraDeep, -ang);
        townFlat.box(px * 0.88, 0.081, plazaZ + Math.sin(ang) * 0.63, 0.34, 0.008, 0.34, KYOTO.sakura, -ang);
      }
      townFlat.cyl(0, 0.068, 0.088, plazaZ, 0.34, KYOTO.gold, 12);

      // Northern Vermilion Torii Gate framing Mt. Fuji & the Northern JLPT University Promenade
      // Raised +1.4m overhead clearance (same pillar footprint ±2.34) so N3's facade & sign shine cleanly underneath!
      const addVermilionTorii = (tz: number, scale = 1.0) => {
        const extraH = 1.4;
        for (const sx of [-2.25 * scale, 2.25 * scale]) {
          townStatic.cyl(sx, 0, 0.58 * scale, tz, 0.32 * scale, KYOTO.charred, 8, 0.26 * scale);
          townStatic.cyl(sx, 0.52 * scale, 5.0 * scale + extraH, tz, 0.22 * scale, KYOTO.vermilion, 10, 0.19 * scale);
        }
        townStatic.box(0, 4.05 * scale + extraH, tz, 6.1 * scale, 0.28 * scale, 0.24 * scale, KYOTO.vermilion);
        townStatic.box(0, 5.0 * scale + extraH, tz, 6.7 * scale, 0.26 * scale, 0.4 * scale, KYOTO.vermilion);
        townStatic.box(0, 5.26 * scale + extraH, tz, 7.25 * scale, 0.26 * scale, 0.54 * scale, KYOTO.charred);
        townStatic.box(-3.6 * scale, 5.44 * scale + extraH, tz, 0.44 * scale, 0.22 * scale, 0.56 * scale, KYOTO.charred);
        townStatic.box(3.6 * scale, 5.44 * scale + extraH, tz, 0.44 * scale, 0.22 * scale, 0.56 * scale, KYOTO.charred);
        townStatic.box(0, 4.55 * scale + extraH, tz, 0.62 * scale, 0.78 * scale, 0.18 * scale, KYOTO.gold);
        townStatic.box(0, 4.55 * scale + extraH, tz, 0.46 * scale, 0.62 * scale, 0.22 * scale, KYOTO.charred);
      };
      addVermilionTorii(-14.6, 1.04);

      // Subtle Golden Ground Chevron Guides along the South Road (z = 17.4, 18.8, 20.0) inviting players south!
      for (const gz of [17.4, 18.8, 19.95]) {
        townGlow.box(0, 0.044, gz, 0.86, 0.008, 0.22, '#FFE08A');
      }

      // 6 Progress-Lit Stepping-Stone Toro Lantern Bodies
      for (const [lx, lz] of TORO_LANTERN_POSITIONS) {
        townStatic.cyl(lx, 0, 0.2, lz, 0.3, KYOTO.stoneDark, 6, 0.24);
        townStatic.cyl(lx, 0.2, 0.72, lz, 0.11, KYOTO.stone, 6, 0.095);
        townStatic.cyl(lx, 0.72, 0.86, lz, 0.26, KYOTO.stoneLight, 6, 0.18);
        for (const [ox, oz] of [[-0.12, -0.12], [0.12, -0.12], [0.12, 0.12], [-0.12, 0.12]]) {
          townStatic.box(lx + ox, 1.04, lz + oz, 0.045, 0.32, 0.045, KYOTO.stoneDark);
        }
        townStatic.cyl(lx, 1.2, 1.44, lz, 0.42, KYOTO.roof, 6, 0.1);
        townStatic.box(lx, 1.49, lz, 0.11, 0.11, 0.11, KYOTO.gold);
      }

      const townFlatMesh = townFlat.mesh(toonKit, { outline: false });
      townFlatMesh.receiveShadow = true;
      townFlatMesh.castShadow = false;
      town0Group.add(townFlatMesh);

      const townStaticMesh = townStatic.mesh(toonKit, { outline: true, px: 1.4 });
      townStaticMesh.castShadow = true;
      townStaticMesh.receiveShadow = true;
      town0Group.add(townStaticMesh);

      const enableSolidShadows = (rootObj: THREE.Object3D) => {
        rootObj.traverse((child) => {
          if (child instanceof THREE.Mesh && !child.userData?.isOutline) {
            const mat = child.material as THREE.Material | undefined;
            if (mat && mat.visible !== false && !mat.transparent && mat instanceof THREE.MeshToonMaterial) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          }
        });
      };

      // ------------------------------------------------------------------
      // 3. Build Town 0: 5 Walk-In Buildings + 180+ Props + 7 NPCs (100% Intact!)
      // ------------------------------------------------------------------
      const maxAniso = Math.min(activeQualityProfile.maxAnisotropy, renderer.capabilities.getMaxAnisotropy());
      const builtBuildings: BuiltBuilding[] = buildTownBuildings(toonKit, townGlow, langRef.current);
      const buildingTapTargets: THREE.Object3D[] = [];
      for (const b of builtBuildings) {
        b.signTexture.anisotropy = maxAniso;
        enableSolidShadows(b.group);
        town0Group.add(b.group);
        buildingTapTargets.push(b.hitMesh, b.padDisc);
      }

      const townGlowMesh = townGlow.mesh(toonKit, { outline: false, unlit: true });
      const townWindowMat = toonKit.glowMat;
      townWindowMat.transparent = true;
      town0Group.add(townGlowMesh);

      propsBundle = buildTownProps(toonKit, playBirdChirp);
      enableSolidShadows(propsBundle.group);
      town0Group.add(propsBundle.group);

      vpnSignpost = createVpnWarningSignpost(toonKit);
      enableSolidShadows(vpnSignpost.frameMesh);
      town0Group.add(vpnSignpost.group);
      extraTextures.push(vpnSignpost.texture);

      npcsBundle = buildTownNpcs(toonKit);
      enableSolidShadows(npcsBundle.group);
      town0Group.add(npcsBundle.group);
      syncTalkingNpcRef.current = (id) => {
        npcsBundle?.setTalkingNpc(id);
      };
      if (activeNpcIdRef.current) {
        npcsBundle.setTalkingNpc(activeNpcIdRef.current);
      }

      const refreshSigns = () => {
        for (const b of builtBuildings) {
          drawBuildingSignCanvas(b.signCanvas, b.spec, langRef.current);
          b.signTexture.needsUpdate = true;
        }
        vpnSignpost?.redraw();
      };
      refreshSignsRef.current = refreshSigns;
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (!disposed) refreshSigns();
        });
      }

      // ------------------------------------------------------------------
      // 4. Mount Streamed 6-Town OpenWorldManager & Multi-Floor InteriorEngine
      // ------------------------------------------------------------------
      let currentOpenTown: TownId = 'town0';
      let currentNearbyBuilding: BuildingId | null = null;
      let currentNearbyNpcId: string | null = null;
      let currentNearbyNpcProfile: NpcProfile | null = null;
      let currentNearbyOpenDoor: BuildingDoorDef | null = null;
      let currentNearbyOpenNpc: WorldNpcDef | null = null;
      let currentNearbyJlptDoor: Town0JlptBuildingMeta | null = null;
      let currentNearbyJlptStation: Town0JlptInteriorStation | null = null;
      let lastInteriorSig = '';

      const emitInteriorState = (px: number, pz: number) => {
        if (!interiorEngine || !interiorEngine.isActive()) {
          if (lastInteriorSig !== '') {
            lastInteriorSig = '';
            setInInteriorRender(false);
            onInteriorChangeRef.current?.(null);
          }
          return;
        }
        const snap = interiorEngine.getSnapshot(px, pz);
        if (!snap.active || !snap.building) return;
        const nearbyStair: 'up' | 'down' | null =
          snap.nearbyAction?.kind === 'stair_up'
            ? 'up'
            : snap.nearbyAction?.kind === 'stair_down'
              ? 'down'
              : null;
        const nearExitDoor = snap.nearbyAction?.kind === 'exit';
        const jlptStId = snap.nearbyJlptStation?.id ?? '';
        const sig = `${snap.building.id}|${snap.floor}|${snap.hasScrollRemaining ? 1 : 0}|${nearbyStair ?? ''}|${nearExitDoor ? 1 : 0}|${snap.jlptLevel ?? ''}|${jlptStId}`;
        if (sig !== lastInteriorSig) {
          lastInteriorSig = sig;
          setInInteriorRender(true);
          onInteriorChangeRef.current?.({
            building: snap.building,
            floor: snap.floor,
            totalFloors: snap.totalFloors,
            hasScrollUncollected: snap.hasScrollRemaining,
            nearbyStair,
            nearExitDoor,
            jlptLevel: snap.jlptLevel ?? undefined,
            jlptSubtitleMy: snap.jlptBuilding?.subtitleMy,
            nearbyJlptStation: snap.nearbyJlptStation ?? null,
          });
        }
      };

      owManager = new OpenWorldManager(toonKit, {
        maxAnisotropy: Math.min(activeQualityProfile.maxAnisotropy, maxAniso),
        isPro: isProRef.current,
        qualityProfile: activeQualityProfile,
        callbacks: {
          onTownChunkMounted: () => {
            shadowDirty = true;
          },
          onTownChange: (newTown, prevTown) => {
            currentOpenTown = newTown;
            onTownChangeRef.current?.(newTown, prevTown);
          },
          onNearbyDoorChange: (door) => {
            currentNearbyOpenDoor = door;
            onNearbyOpenDoorRef.current?.(door);
          },
          onNearbyNpcChange: (npc) => {
            if (!interiorEngine?.isActive()) {
              currentNearbyOpenNpc = npc;
              onNearbyOpenNpcRef.current?.(npc);
            }
          },
          onNearbyLandmarkChange: (landmark) => {
            if (!interiorEngine?.isActive()) {
              onNearbyLandmarkChangeRef.current?.(landmark);
            }
          },
          onNearbyBoutiqueChange: (near) => {
            if (!interiorEngine?.isActive()) {
              onNearbyBoutiqueChangeRef.current?.(near);
            }
          },
          onNearbyLeaderboardChange: (near) => {
            if (!interiorEngine?.isActive()) {
              onNearbyLeaderboardChangeRef.current?.(near);
            }
          },
          onHitWorldBoundary: (edge) => {
            onHitWorldBoundaryRef.current?.(edge);
          },
          onHitProBlockade: (blockade) => {
            onHitProBlockadeRef.current?.(blockade);
          },
          onPopupEventEnter: (evt) => {
            onOpenEventChallengeRef.current?.(evt);
          },
        },
      });
      scene.add(owManager.rootGroup);
      if (leaderboardEntriesRef.current && leaderboardEntriesRef.current.length > 0) {
        owManager.updateLeaderboardEntries(leaderboardEntriesRef.current);
      }

      // Mount Expanded Town 0 3D JLPT N5-N1 Work-Visa University Campus directly into Town 0!
      jlptCampus = buildTown0JlptCampus(owManager.mats, toonKit);
      enableSolidShadows(jlptCampus.group);
      town0Group.add(jlptCampus.group);

      const resolveSelfIdentity = (): SocialPlayerIdentity => {
        const p = playerIdentityRef.current;
        if (p) return p;
        return {
          id: 'local_trainee',
          name: 'Kyoto Trainee',
          level: Math.max(1, levelRef.current),
          isPro: isProRef.current,
        };
      };

      socialWorld = new SocialMultiplayerWorld(
        toonKit,
        (x, z) => owManager?.getGroundY(x, z) ?? 0,
        {
          onOnlineStateChange: (st) => onOnlineStateChangeRef.current?.(st),
          onJoinableDanceChange: (dance) => {
            if (!interiorEngine?.isActive()) {
              onNearbyJoinableDanceChangeRef.current?.(dance);
            }
          },
          onDuelEvent: (evt) => onIncomingDuelEventRef.current?.(evt),
          onRemoteChat: (msg) => onRemoteChatRef.current?.(msg),
          onNearbySocialTargetChange: (nearby) => {
            if (!interiorEngine?.isActive()) {
              onNearbySocialTargetChangeRef.current?.(nearby);
            }
          },
        },
        {
          roomCode: roomCodeRef.current,
          isPointBlocked: (x, z, r) => owManager?.isPointBlockedForHuman(x, z, r) ?? false,
        },
      );
      socialWorld.setSelfIdentity(resolveSelfIdentity(), equippedOutfitIdRef.current);
      scene.add(socialWorld.rootGroup);

      syncLeaderboardRef.current = (entries) => {
        owManager?.updateLeaderboardEntries(entries);
      };
      syncRoomCodeRef.current = (code) => {
        socialWorld?.setRoomCode(code);
      };
      syncPlayerIdentityRef.current = () => {
        socialWorld?.setSelfIdentity(resolveSelfIdentity(), equippedOutfitIdRef.current);
      };
      triggerDuelOutboundRef.current = (cmd) => {
        if (!socialWorld) return;
        if (cmd.kind === 'invite' && cmd.targetId) {
          socialWorld.sendDuelInvite(cmd.targetId, cmd.duelId, cmd.seed ?? 1);
        } else if (cmd.kind === 'accept') {
          socialWorld.sendDuelAccept(cmd.duelId);
        } else if (cmd.kind === 'score') {
          socialWorld.sendDuelScore(cmd.duelId, cmd.score ?? 0, Boolean(cmd.done));
        }
      };

      interiorEngine = new InteriorEngine(owManager.mats, toonKit, {
        onCollectScroll: (scroll) => {
          onCollectScrollRef.current?.(scroll);
          fireCelebration('correct');
        },
        onNearbyNpcChange: (npc) => {
          if (interiorEngine?.isActive()) {
            currentNearbyOpenNpc = npc;
            onNearbyOpenNpcRef.current?.(npc);
          }
        },
        onNearbyJlptStationChange: (st, lv) => {
          if (interiorEngine?.isActive()) {
            currentNearbyJlptStation = st;
            onNearbyJlptStationRef.current?.(st, lv);
          }
        },
      });
      scene.add(interiorEngine.group);

      syncProStatusRef.current = (pro) => {
        owManager?.setProStatus(pro);
      };
      syncTalkingOpenNpcRef.current = (id) => {
        owManager?.setTalkingNpc(id);
        interiorEngine?.setTalkingNpc(id);
      };

      // ------------------------------------------------------------------
      // 5. Dynamic 6 Toro Lantern Flames, Halos & Warm Ground Light Pools
      // ------------------------------------------------------------------
      const haloTex = createHaloTexture();
      extraTextures.push(haloTex);

      interface ToroGlowItem {
        coreMat: THREE.MeshBasicMaterial;
        haloMat: THREE.SpriteMaterial;
        haloSprite: THREE.Sprite;
        poolMat: THREE.MeshBasicMaterial;
        glow: number;
      }

      const toroCoreGeo = new THREE.BoxGeometry(0.18, 0.26, 0.18);
      const toroPoolGeo = new THREE.PlaneGeometry(2.8, 2.8);
      const toroItems: ToroGlowItem[] = TORO_LANTERN_POSITIONS.map(([lx, lz], idx) => {
        const initLit = idx < litLanternsRef.current ? 1 : 0;
        const coreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(initLit ? '#FFD27A' : '#3C4256'),
          toneMapped: false,
        });
        const core = new THREE.Mesh(toroCoreGeo, coreMat);
        core.position.set(lx, 1.04, lz);
        core.raycast = () => {};
        town0Group.add(core);

        const haloMat = new THREE.SpriteMaterial({
          map: haloTex,
          color: 0xffc066,
          transparent: true,
          opacity: initLit ? 0.72 : 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const haloSprite = new THREE.Sprite(haloMat);
        haloSprite.position.set(lx, 1.06, lz);
        haloSprite.scale.setScalar(initLit ? 1.55 : 0.001);
        haloSprite.raycast = () => {};
        town0Group.add(haloSprite);

        const poolMat = new THREE.MeshBasicMaterial({
          map: haloTex,
          color: 0xffb95e,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const pool = new THREE.Mesh(toroPoolGeo, poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(lx, 0.054, lz);
        pool.raycast = () => {};
        town0Group.add(pool);

        return { coreMat, haloMat, haloSprite, poolMat, glow: initLit };
      });

      // ------------------------------------------------------------------
      // 6. Bobbing Golden 3D Quest Beacon + Tap-to-Walk Target Ring
      // ------------------------------------------------------------------
      const questVox = new VoxelBuilder();
      questVox.box(0, 0.34, 0, 0.24, 0.36, 0.24, KYOTO.gold);
      questVox.box(0, 0.08, 0, 0.54, 0.18, 0.26, KYOTO.gold);
      questVox.box(0, -0.09, 0, 0.32, 0.16, 0.22, '#FFE092');
      questVox.box(0, -0.22, 0, 0.14, 0.12, 0.16, '#FFF1C2');
      const questBeacon = questVox.mesh(toonKit, { outline: true, px: 1.8 });
      questBeacon.raycast = () => {};
      town0Group.add(questBeacon);

      const tapRingMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F0B44C'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const tapRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 28), tapRingMat);
      tapRing.rotation.x = -Math.PI / 2;
      tapRing.position.set(0, 0.092, 0);
      tapRing.raycast = () => {};
      town0Group.add(tapRing);
      let tapRingLife = 0;

      // ------------------------------------------------------------------
      // 7. Playable Student Trainee Avatar + Mamachari Bike + Unified Navigation
      // ------------------------------------------------------------------
      const avatar = createStudentAvatar(toonKit);
      // NEVER set receiveShadow = true on avatar (prevents self-shadow acne / backpack flicker!).
      // On mobile, avatar uses its crisp 40fps blobShadow so cached static shadows never ghost!
      if (!isMobile) {
        avatar.root.traverse((child) => {
          if (child instanceof THREE.Mesh && !child.userData?.isOutline) {
            const mat = child.material as THREE.Material | undefined;
            if (mat && mat.visible !== false && !mat.transparent && mat instanceof THREE.MeshToonMaterial) {
              child.castShadow = true;
              child.receiveShadow = false;
            }
          }
        });
      }
      const mamachariBike = createMamachariBikeMesh(toonKit);
      avatar.root.add(mamachariBike);
      localCosmetics = createAvatarCosmeticController(avatar.root, toonKit, {
        bubbleOffsetY: 2.02,
        initialOutfitId: previewOutfitIdRef.current ?? equippedOutfitIdRef.current,
      });
      localChatBubble = createPlayerChatBubbleHelper(avatar.root, true);
      scene.add(avatar.root);

      syncOutfitRef.current = () => {
        const displayOutfit = previewOutfitIdRef.current ?? equippedOutfitIdRef.current;
        localCosmetics?.applyOutfit(displayOutfit);
        socialWorld?.setSelfOutfit(equippedOutfitIdRef.current);
      };
      triggerEmoteRef.current = (emoteId) => {
        localCosmetics?.triggerEmote(emoteId);
        if (!previewOutfitIdRef.current) {
          socialWorld?.sendEmote(emoteId, playerPos.x, playerPos.z);
        }
      };
      triggerTrophyRef.current = () => {
        localCosmetics?.triggerVictoryTrophy();
        fireCelebration('levelup');
        socialWorld?.sendTrophy(resolveSelfIdentity().id);
      };

      const obstacles: Obstacle[] = [
        ...BUILDING_SPECS.map<Obstacle>((b) => ({
          type: 'box',
          minX: b.x - b.halfW - 0.12,
          maxX: b.x + b.halfW + 0.12,
          minZ: b.z - b.halfD - 0.12,
          maxZ: b.z + b.halfD + 0.12,
        })),
        ...TORO_LANTERN_POSITIONS.map<Obstacle>(([lx, lz]) => ({ type: 'circle', x: lx, z: lz, r: 0.32 })),
        ...propsBundle.colliders.map<Obstacle>((c) => ({
          type: 'box',
          minX: c.x0,
          maxX: c.x1,
          minZ: c.z0,
          maxZ: c.z1,
        })),
        // South Perimeter Fence flanking the open South Road Gateway (leaving x: -1.95..1.95 WIDE OPEN!)
        { type: 'box', minX: -21.2, maxX: -2.05, minZ: 15.5, maxZ: 21.3 },
        { type: 'box', minX: 2.05, maxX: 21.2, minZ: 15.5, maxZ: 21.3 },
        // Inner courtyard cedar fences (leaving wide Campus Archways z: 0.6..4.4 & South Cross z: 9.6..13.3 open!)
        { type: 'box', minX: -16.32, maxX: -4.4, minZ: -13.02, maxZ: -12.78 },
        { type: 'box', minX: 4.4, maxX: 16.32, minZ: -13.02, maxZ: -12.78 },
        { type: 'box', minX: -16.32, maxX: -16.08, minZ: -12.9, maxZ: 0.55 },
        { type: 'box', minX: -16.32, maxX: -16.08, minZ: 4.45, maxZ: 9.55 },
        { type: 'box', minX: -16.32, maxX: -16.08, minZ: 13.35, maxZ: 15.6 },
        { type: 'box', minX: 16.08, maxX: 16.32, minZ: -12.9, maxZ: 0.55 },
        { type: 'box', minX: 16.08, maxX: 16.32, minZ: 4.45, maxZ: 9.55 },
        { type: 'box', minX: 16.08, maxX: 16.32, minZ: 13.35, maxZ: 15.6 },
        // Expanded Town 0 JLPT N5-N1 Campus colliders (buildings, archways, signs, benches, sakura trees, lanterns)
        ...(jlptCampus
          ? jlptCampus.colliders.map<Obstacle>((c) => ({
              type: 'box',
              minX: c.minX,
              maxX: c.maxX,
              minZ: c.minZ,
              maxZ: c.maxZ,
            }))
          : []),
      ];

      const navigator = createTownNavigator(obstacles, 0, 3.2);
      const playerPos = new THREE.Vector3(0, 0, 3.2);
      const playerVel = new THREE.Vector2(0, 0);
      let playerHeading = 0;
      let playerSpeed = 0;
      // Optional open-world multi-waypoint auto-walk queue (used by "Explore South" & "Go to Event"!)
      let owAutoWaypoints: Array<[number, number]> = [];
      let owAutoOnArrive: (() => void) | null = null;

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.y = playerHeading;

      // ------------------------------------------------------------------
      // 8. 260 Lush Swirling 3D Pink Sakura Petals + 48 Celebration Sparkles
      // ------------------------------------------------------------------
      const petalCount = 260;
      const petalGeo = createSakuraPetalGeometry();
      const petalMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
      petalInst.count = Math.min(petalCount, activeQualityProfile.petalCount);
      petalInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      petalInst.raycast = () => {};
      scene.add(petalInst);

      const petalPalette = [
        new THREE.Color('#FFB7CE'),
        new THREE.Color('#FFD6E4'),
        new THREE.Color('#F59AB7'),
        new THREE.Color('#FFE5EE'),
        new THREE.Color('#EC86A8'),
      ];
      const petals = Array.from({ length: petalCount }, (_, i) => {
        petalInst.setColorAt(i, petalPalette[i % petalPalette.length]);
        return {
          x: (Math.random() - 0.5) * 38,
          y: 0.4 + Math.random() * 10.5,
          z: -14 + Math.random() * 32,
          vx: 0.35 + Math.random() * 0.52,
          vy: -(0.32 + Math.random() * 0.34),
          vz: 0.14 + (Math.random() - 0.5) * 0.28,
          rx: Math.random() * Math.PI * 2,
          ry: Math.random() * Math.PI * 2,
          rz: Math.random() * Math.PI * 2,
          spinX: 1.1 + Math.random() * 1.6,
          spinY: 0.9 + Math.random() * 1.4,
          spinZ: 1.3 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          scale: 0.9 + Math.random() * 0.95,
        };
      });
      if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;

      const sparkCount = 48;
      const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
      const sparkMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
      sparkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      sparkInst.raycast = () => {};
      scene.add(sparkInst);

      const dummy = new THREE.Object3D();
      const zeroScale = new THREE.Vector3(0, 0, 0);
      const sparks = Array.from({ length: sparkCount }, (_, i) => {
        dummy.position.set(0, -10, 0);
        dummy.scale.copy(zeroScale);
        dummy.updateMatrix();
        sparkInst.setMatrixAt(i, dummy.matrix);
        sparkInst.setColorAt(i, new THREE.Color('#F0B44C'));
        return { active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, baseScale: 1 };
      });
      sparkInst.instanceMatrix.needsUpdate = true;
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;

      const fireCelebration = (type: WorldEffectSignal['type']) => {
        if (type === 'wrong') return;
        avatar.celebrate();
        const isLevelUp = type === 'levelup';
        const cGold = new THREE.Color('#F0B44C');
        const cJade = new THREE.Color('#28C295');
        const cCream = new THREE.Color('#FFF2C8');

        for (let i = 0; i < sparkCount; i++) {
          const s = sparks[i];
          const ang = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
          const spd = (isLevelUp ? 1.55 : 1.05) + Math.random() * 1.1;
          s.active = true;
          s.x = playerPos.x + Math.cos(ang) * 0.2;
          s.y = playerPos.y + 0.95 + Math.random() * 0.4;
          s.z = playerPos.z + Math.sin(ang) * 0.2;
          s.vx = Math.cos(ang) * spd;
          s.vy = 1.9 + Math.random() * (isLevelUp ? 2.2 : 1.5);
          s.vz = Math.sin(ang) * spd;
          s.life = 0;
          s.maxLife = 0.85 + Math.random() * 0.65;
          s.baseScale = (isLevelUp ? 1.25 : 0.95) + Math.random() * 0.5;
          sparkInst.setColorAt(i, isLevelUp ? (i % 2 === 0 ? cGold : cCream) : i % 2 === 0 ? cJade : cGold);
        }
        if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
      };
      triggerEffectRef.current = fireCelebration;

      // Strict Town 0 local coordinate box helper (matches TOWN0_EXPANDED_BOUNDS cleanly inside Town 1 outer walls!)
      const isInTown0Box = (x: number, z: number): boolean =>
        Math.abs(x) <= TOWN0_EXPANDED_BOUNDS.town0BoxHalfX &&
        z >= TOWN0_EXPANDED_BOUNDS.town0BoxMinZ &&
        z <= TOWN0_EXPANDED_BOUNDS.town0BoxMaxZ;

      // ------------------------------------------------------------------
      // 9. Apply 4-Cycle Daytime Palette smoothly (Zero per-frame allocations!)
      // ------------------------------------------------------------------
      const applyDaytimeToScene = (
        p: DaytimePalette,
        elapsed: number,
        inInterior: boolean,
        forceFull = false,
      ) => {
        if (!scene || !renderer) return;
        const inOpenWorld = currentOpenTown !== 'town0' || !isInTown0Box(playerPos.x, playerPos.z);
        const modeChanged =
          forceFull || inInterior !== lastAppliedInInterior || inOpenWorld !== lastAppliedInOpenWorld;

        if (inInterior) {
          if (modeChanged) {
            renderer.toneMappingExposure = 1.06;
            sceneBgColor.set('#141722');
            sceneFog.color.set('#141722');
            sceneFog.density = 0.0018;
            sun.intensity = 0.65;
            hemi.intensity = 1.45;
            hemi.color.set('#FFF5E4');
            hemi.groundColor.set('#6E5D4E');
            lastAppliedInInterior = true;
            lastAppliedInOpenWorld = inOpenWorld;
            shadowDirty = true;
          }
          return;
        }

        if (modeChanged) {
          renderer.toneMappingExposure = p.exposure;
          sceneBgColor.set(p.fogColor);
          sceneFog.color.set(p.fogColor);
          // Scale open-world atmospheric fog dynamically by device quality tier while keeping Town 0 cozy!
          sceneFog.density = p.fogDensity * (inOpenWorld ? activeQualityProfile.fogDensityScale : 1.0);

          sun.color.set(p.sunColor);
          sun.intensity = p.sunIntensity;

          hemi.color.set(p.hemiSky);
          hemi.groundColor.set(p.hemiGround);
          hemi.intensity = p.hemiIntensity;

          groundMat.color.set(p.groundTint);

          backdrop.skyMat.uniforms.uZenith.value.set(p.skyZenith);
          backdrop.skyMat.uniforms.uMid.value.set(p.skyMid);
          backdrop.skyMat.uniforms.uHorizon.value.set(p.skyHorizon);
          backdrop.skyMat.uniforms.uAmber.value.set(p.skyGlow);
          backdrop.skyMat.uniforms.uBelow.value.set(p.skyBelow);

          // Keep Town 0's miniature Fuji & misty hills ONLY in Town 0 so they never slice Town 1's northern parks!
          const showTown0MiniBackdrop = !inOpenWorld;
          if (backdropFuji) backdropFuji.visible = showTown0MiniBackdrop;
          if (backdropFarHill) backdropFarHill.visible = showTown0MiniBackdrop;
          if (backdropNearHill) backdropNearHill.visible = showTown0MiniBackdrop;

          backdrop.fujiMat.uniforms.uSlopeDark.value.set(p.fujiSlopeDark);
          backdrop.fujiMat.uniforms.uSlopeLit.value.set(p.fujiSlopeLit);
          backdrop.fujiMat.uniforms.uSnowShadow.value.set(p.fujiSnowShadow);
          backdrop.fujiMat.uniforms.uSnowLit.value.set(p.fujiSnowLit);
          backdrop.fujiMat.uniforms.uMist.value.set(p.fujiMist);
          backdrop.fujiMat.uniforms.uLightDir.value.set(...p.sunDir).normalize();

          backdrop.farHillMat.color.set(p.farHill);
          backdrop.nearHillMat.color.set(p.nearHill);

          backdrop.starsMat.opacity = p.stars * 0.92;
          backdrop.starsMesh.visible = p.stars > 0.02;

          // Place Sun & Moon on the distant sky dome in Open World so they sit behind all mountains & buildings!
          const celestialScale = inOpenWorld ? Math.max(1, (activeQualityProfile.skyRadius * 0.72) / 58) : 1;
          backdrop.moonGroup.position.set(-14 * celestialScale, 12.2 * celestialScale, -56 * celestialScale);
          backdrop.moonGroup.scale.setScalar(celestialScale);
          backdrop.moonGroup.visible = p.moon > 0.02;
          backdrop.moonDiscMat.opacity = p.moon;

          const sunX = (p.glareXPercent - 50) * 0.56;
          const sunY = p.period === 'afternoon' ? 14.5 : p.period === 'morning' ? 11.2 : 9.4;
          backdrop.sunGroup.position.set(sunX * celestialScale, sunY * celestialScale, -56 * celestialScale);
          backdrop.sunGroup.scale.setScalar(celestialScale);
          backdrop.sunGroup.visible = p.sunDisc > 0.02;
          backdrop.sunDiscMat.opacity = p.sunDisc;

          townWindowMat.opacity = 0.52 + p.windows * 0.48;

          lastAppliedInInterior = false;
          lastAppliedInOpenWorld = inOpenWorld;
          shadowDirty = true;
        }

        // Lightweight celestial halo pulse (only when visible)
        if (backdrop.moonGroup.visible) {
          backdrop.moonHaloMat.opacity = p.moon * (0.82 + Math.sin(elapsed * 0.7) * 0.06);
        }
        if (backdrop.sunGroup.visible) {
          backdrop.sunHaloMat.opacity = p.sunDisc * (0.84 + Math.sin(elapsed * 0.9) * 0.06);
        }

        // Update directional shadow anchor cleanly (quantized on mobile to 1.8m for static-architecture cache — zero flicker!)
        if (inOpenWorld || playerPos.z > 16.5) {
          const sunDist = Math.max(32, activeQualityProfile.shadowFrustum * 1.25);
          const snap = isMobile ? 1.8 : 0.05;
          const sx = Math.round(playerPos.x / snap) * snap;
          const sz = Math.round(playerPos.z / snap) * snap;
          if (
            modeChanged ||
            Math.abs(sx - shadowLastX) >= (isMobile ? 1.75 : 0.05) ||
            Math.abs(sz - shadowLastZ) >= (isMobile ? 1.75 : 0.05)
          ) {
            shadowLastX = sx;
            shadowLastZ = sz;
            sun.target.position.set(sx, playerPos.y, sz);
            sun.position
              .set(...p.sunDir)
              .normalize()
              .multiplyScalar(sunDist)
              .add(sun.target.position);
            sun.target.updateMatrixWorld();
            shadowDirty = true;
          }
        } else if (modeChanged || shadowLastX !== 0 || shadowLastZ !== 2) {
          shadowLastX = 0;
          shadowLastZ = 2;
          sun.target.position.set(0, 0, 2);
          sun.position.set(...p.sunDir).normalize().multiplyScalar(28);
          sun.target.updateMatrixWorld();
          shadowDirty = true;
        }
      };

      const syncDaytimeTarget = () => {
        targetPalette = getPaletteForMode(dayPeriodRef.current);
        paletteBlendTime = 1.8;
        setOverlayLook(targetPalette);
        if (targetPalette.period !== lastEmittedPeriod) {
          lastEmittedPeriod = targetPalette.period;
          onPeriodResolvedRef.current?.(targetPalette.period);
        }
      };
      syncDaytimeRef.current = syncDaytimeTarget;
      syncDaytimeTarget();
      applyDaytimeToScene(currentPalette, 0, false, true);

      // ------------------------------------------------------------------
      // 10. Dual Camera Engine: Bird's-Eye Diorama <-> GTA Third-Person Over-the-Shoulder
      // ------------------------------------------------------------------
      const initPortrait = initW / initH < 1;
      const camera = new THREE.PerspectiveCamera(
        initPortrait ? 43 : 47,
        initW / initH,
        1.1,
        activeQualityProfile.cameraFar,
      );
      const camCurPos = new THREE.Vector3();
      const camCurLook = new THREE.Vector3();
      const camDesPos = new THREE.Vector3();
      const camDesLook = new THREE.Vector3();

      let effectiveCamera: 'birdseye' | 'gta' = 'birdseye';
      let lastEmittedEffectiveCamera: 'birdseye' | 'gta' = 'birdseye';
      // gtaYaw = PI means camera is behind avatar on -Z looking SOUTH (+Z) down Town 1 Grand Boulevard!
      let gtaYaw = Math.PI;
      let gtaPitch = 0.28; // clamped 0.14..0.72 rad -> ~2.8m height at 6.2m distance!

      // Continuous-Input Movement Basis Latch (eliminates perspective direction-flip across Town 0 <-> Town 1!)
      const latchedBasis: {
        active: boolean;
        sourceCam: 'birdseye' | 'gta';
        fwdX: number;
        fwdZ: number;
        rightX: number;
        rightZ: number;
      } = {
        active: false,
        sourceCam: 'birdseye',
        fwdX: 0,
        fwdZ: -1,
        rightX: 1,
        rightZ: 0,
      };

      const setBasisFromCam = (cam: 'birdseye' | 'gta') => {
        latchedBasis.sourceCam = cam;
        if (cam === 'gta') {
          latchedBasis.fwdX = -Math.sin(gtaYaw);
          latchedBasis.fwdZ = -Math.cos(gtaYaw);
          latchedBasis.rightX = Math.cos(gtaYaw);
          latchedBasis.rightZ = -Math.sin(gtaYaw);
        } else {
          latchedBasis.fwdX = 0;
          latchedBasis.fwdZ = -1;
          latchedBasis.rightX = 1;
          latchedBasis.rightZ = 0;
        }
      };

      const applyQualityProfile = (profile: DeviceQualityProfile) => {
        activeQualityProfile = profile;
        if (renderer && container) {
          const w = Math.max(container.clientWidth, 240);
          const h = Math.max(container.clientHeight, 180);
          const dpr = computeEffectiveDpr(profile);
          renderer.setPixelRatio(dpr);
          renderer.setSize(w, h, false);
          const oScale = Math.max(dpr, 1.75);
          toonKit.setOutlineResolution(w * oScale, h * oScale);
        }

        const skyScale = profile.skyRadius / 105;
        if (backdrop.group.children[0]) {
          backdrop.group.children[0].scale.setScalar(skyScale);
        }
        backdrop.starsMesh.scale.setScalar(skyScale);
        backdrop.starsMat.size = 0.56 * skyScale;

        const wantShadows = profile.shadowMapSize > 0;
        sun.castShadow = wantShadows;
        if (renderer) {
          renderer.shadowMap.enabled = wantShadows;
        }
        if (wantShadows) {
          sun.shadow.camera.left = -profile.shadowFrustum;
          sun.shadow.camera.right = profile.shadowFrustum;
          sun.shadow.camera.top = profile.shadowFrustum;
          sun.shadow.camera.bottom = -profile.shadowFrustum;
          sun.shadow.camera.far = Math.max(84, profile.shadowFrustum * 2.6);
          sun.shadow.camera.updateProjectionMatrix();
          // Texel-proportional shadow bias completely eliminates diagonal black acne stripes on walls!
          const texelSize = (profile.shadowFrustum * 2) / profile.shadowMapSize;
          sun.shadow.bias = -0.0012;
          sun.shadow.normalBias = Math.max(0.06, texelSize * 1.65);
          if (sun.shadow.mapSize.x !== profile.shadowMapSize) {
            sun.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
            if (sun.shadow.map) {
              sun.shadow.map.dispose();
              sun.shadow.map = null;
            }
          }
          shadowDirty = true;
          if (renderer) renderer.shadowMap.needsUpdate = true;
        }

        petalInst.count = Math.min(petalCount, profile.petalCount);

        const inInt = Boolean(interiorEngine?.isActive());
        const nextFar = inInt ? 80 : profile.cameraFar;
        if (Math.abs(camera.far - nextFar) > 1) {
          camera.far = nextFar;
          camera.updateProjectionMatrix();
        }

        owManager?.setQualityProfile(profile);
        applyDaytimeToScene(currentPalette, timer?.getElapsed() ?? 0, inInt, true);

        if (rootWrapRef.current) {
          rootWrapRef.current.dataset.graphicsTier = profile.tier;
          rootWrapRef.current.dataset.cameraFar = String(Math.round(camera.far));
          rootWrapRef.current.dataset.targetFps = String(profile.targetFps);
        }

        if (profile.tier !== lastEmittedQualityTier) {
          lastEmittedQualityTier = profile.tier;
          onResolvedQualityTierRef.current?.(profile.tier);
        }
      };

      syncGraphicsModeRef.current = () => {
        thermalDprPenalty = 0;
        applyQualityProfile(resolveQualityProfile(graphicsModeRef.current, detectedTier, isMobile));
      };
      applyQualityProfile(activeQualityProfile);

      const resolveEffectiveCamera = (): 'birdseye' | 'gta' => {
        if (interiorEngine?.isActive()) return 'gta';
        const mode = cameraModeRef.current;
        if (mode === 'gta') return 'gta';
        if (mode === 'birdseye') return 'birdseye';
        // Clean 6m hysteresis ONLY inside Town 0 corridor (|x| < 22.0, z >= -21.5):
        // Exploring Town 1's NW/NE parks (|x| >= 22) or Mirror Lake (z < -21.5) stays in GTA!
        const inTown0Corridor = Math.abs(playerPos.x) < 22.0 && playerPos.z >= -21.5;
        if (effectiveCamera === 'birdseye') {
          if (!inTown0Corridor || playerPos.z > 22.0) return 'gta';
          return 'birdseye';
        }
        if (inTown0Corridor && playerPos.z < 16.5) return 'birdseye';
        return 'gta';
      };

      const computeDesiredCamera = (snapInstant: boolean) => {
        const prevCam = effectiveCamera;
        effectiveCamera = resolveEffectiveCamera();
        const inInt = Boolean(interiorEngine?.isActive());

        if (effectiveCamera !== lastEmittedEffectiveCamera) {
          lastEmittedEffectiveCamera = effectiveCamera;
          const nextShowLockedJoy = effectiveCamera === 'gta' || inInt;
          if (!nextShowLockedJoy && (lockedStickRef.current.pointerId !== null || lockedStickRef.current.x !== 0 || lockedStickRef.current.y !== 0)) {
            // Leaving GTA for Town 0 Bird's-Eye unmounts the locked joystick mid-touch:
            // immediately release stick + latched basis so the avatar never keeps walking uncontrollably!
            lockedStickRef.current.x = 0;
            lockedStickRef.current.y = 0;
            lockedStickRef.current.pointerId = null;
            if (lockedJoyKnobRef.current) lockedJoyKnobRef.current.style.transform = '';
            latchedBasis.active = false;
          }
          setShowLockedJoy(nextShowLockedJoy);
          onEffectiveCameraRef.current?.(effectiveCamera);
          // When entering GTA from Town 0 Bird's-Eye, align camera cleanly behind avatar facing south!
          if (
            effectiveCamera === 'gta' &&
            prevCam === 'birdseye' &&
            !inInt &&
            playerPos.z > 21.5 &&
            Math.abs(playerPos.x) < 22.0
          ) {
            gtaYaw = Math.PI;
            gtaPitch = 0.28;
          }
        }

        const aspect = camera.aspect;
        const portrait = aspect < 1;

        const inTown0Now = !inInt && isInTown0Box(playerPos.x, playerPos.z);
        const northPromenadeBlend =
          effectiveCamera === 'birdseye' && inTown0Now
            ? THREE.MathUtils.clamp((-12.0 - playerPos.z) / 2.2, 0, 1)
            : 0;

        const baseBirdFov = portrait ? 43 : 47;
        const northBirdFov = portrait ? 58 : 54;
        const targetFov =
          effectiveCamera === 'gta'
            ? inInt
              ? portrait
                ? 56
                : 50
              : portrait
                ? 52
                : 50
            : THREE.MathUtils.lerp(baseBirdFov, northBirdFov, northPromenadeBlend);
        const targetNear = effectiveCamera === 'gta' || inInt ? (inInt ? 0.45 : 0.72) : 1.1;
        const targetFar = inInt ? 80 : activeQualityProfile.cameraFar;

        if (
          Math.abs(camera.fov - targetFov) > 0.1 ||
          Math.abs(camera.near - targetNear) > 0.01 ||
          Math.abs(camera.far - targetFar) > 1
        ) {
          camera.fov = targetFov;
          camera.near = targetNear;
          camera.far = targetFar;
          camera.updateProjectionMatrix();
        }

        if (effectiveCamera === 'gta') {
          const isBoutiquePreview = !inInt && Boolean(previewOutfitIdRef.current);
          if (isBoutiquePreview) {
            // Live 3D Try-On Dressing Room camera: frames full avatar + Legendary Aura in upper 42% viewport above drawer!
            const pDist = portrait ? 4.85 : 4.65;
            const frontX = Math.sin(playerHeading);
            const frontZ = Math.cos(playerHeading);
            camDesPos.set(
              playerPos.x + frontX * pDist,
              playerPos.y + (portrait ? 1.9 : 1.85),
              playerPos.z + frontZ * pDist,
            );
            camDesLook.set(playerPos.x, playerPos.y - 0.35, playerPos.z);
          } else {
            const dist = inInt ? (portrait ? 5.5 : 4.9) : portrait ? 6.6 : 6.1;
            const horiz = Math.cos(gtaPitch) * dist;
            const vert = Math.sin(gtaPitch) * dist;

            // Camera offset behind the avatar along gtaYaw
            const offX = Math.sin(gtaYaw) * horiz;
            const offZ = Math.cos(gtaYaw) * horiz;
            // Slight over-the-shoulder right offset + forward look-ahead
            const fwdX = -Math.sin(gtaYaw);
            const fwdZ = -Math.cos(gtaYaw);
            const rightX = Math.cos(gtaYaw);
            const rightZ = -Math.sin(gtaYaw);
            const shoulder = inInt ? 0.22 : 0.36;
            const lookAhead = inInt ? 2.1 : 1.75;

            camDesPos.set(
              playerPos.x + offX + rightX * shoulder,
              playerPos.y + 1.12 + vert,
              playerPos.z + offZ + rightZ * shoulder,
            );
            camDesLook.set(
              playerPos.x + fwdX * lookAhead + rightX * (shoulder * 0.45),
              playerPos.y + (inInt ? 1.32 : 1.52),
              playerPos.z + fwdZ * lookAhead + rightZ * (shoulder * 0.45),
            );

            // Inside a 3D building interior, keep camera cleanly below ceiling while allowing pullback past single-sided walls
            if (inInt && interiorEngine) {
              const rb = interiorEngine.getRoomBounds();
              camDesPos.x = THREE.MathUtils.clamp(camDesPos.x, rb.minX - 1.8, rb.maxX + 1.8);
              camDesPos.z = THREE.MathUtils.clamp(camDesPos.z, rb.minZ - 2.4, rb.maxZ + 2.4);
              camDesPos.y = THREE.MathUtils.clamp(camDesPos.y, 1.05, rb.ceilingY - 0.25);
            }
          }
        } else {
          // Familiar Crisp Town 0 Bird's-Eye View + Unobstructed Northern JLPT Promenade Framing!
          const baseTiltRad = THREE.MathUtils.degToRad(portrait ? 22.5 : 18.2);
          const targetWidth = portrait ? 10.8 : 20.6;
          const vfov = THREE.MathUtils.degToRad(camera.fov);
          const hfov = 2 * Math.atan(Math.tan(vfov * 0.5) * aspect);
          const distW = (targetWidth * 0.5) / Math.tan(hfov * 0.5);
          const distH = ((portrait ? 12.8 : 11.6) * 0.5) / Math.tan(vfov * 0.5);
          const baseDist = portrait ? Math.max(distW, distH) : Math.max(16.0, Math.min(distW, 18.6));

          const leadX = THREE.MathUtils.clamp(playerVel.x * 0.28, -1.1, 1.1);
          const leadZ = THREE.MathUtils.clamp(playerVel.y * 0.26, -1.1, 1.1);

          const inTown0 = isInTown0Box(playerPos.x, playerPos.z);
          const baseLookX = inTown0
            ? THREE.MathUtils.clamp(
                playerPos.x + leadX,
                TOWN0_EXPANDED_BOUNDS.cameraLookMinX,
                TOWN0_EXPANDED_BOUNDS.cameraLookMaxX,
              )
            : playerPos.x + leadX;
          const baseLookZ = inTown0
            ? THREE.MathUtils.clamp(
                playerPos.z + leadZ - (portrait ? 1.45 : 2.1),
                TOWN0_EXPANDED_BOUNDS.cameraLookMinZ,
                TOWN0_EXPANDED_BOUNDS.cameraLookMaxZ,
              )
            : playerPos.z + leadZ - (portrait ? 1.4 : 2.0);
          const baseLookY = playerPos.y + (portrait ? 1.25 : 1.72);
          const basePosY = baseLookY + Math.sin(baseTiltRad) * baseDist;
          const basePosZ = baseLookZ + Math.cos(baseTiltRad) * baseDist;

          if (northPromenadeBlend > 0.001) {
            // Smooth elevated Northern University Promenade framing clearing Exam Hall (z >= -12.125) completely!
            const northLookMaxX = portrait ? 16.8 : 15.8;
            const northLookX = THREE.MathUtils.clamp(playerPos.x + leadX, -northLookMaxX, northLookMaxX);
            const northLookY = playerPos.y + (portrait ? 2.0 : 1.85);
            const northLookZ = THREE.MathUtils.clamp(
              playerPos.z + leadZ - (portrait ? 1.65 : 1.55),
              -18.2,
              -17.4,
            );
            const northPosY = portrait ? 8.5 : 7.8;
            const northPosZ = portrait ? -10.8 : -11.1;

            const smoothT = northPromenadeBlend * northPromenadeBlend * (3 - 2 * northPromenadeBlend);
            camDesLook.set(
              THREE.MathUtils.lerp(baseLookX, northLookX, smoothT),
              THREE.MathUtils.lerp(baseLookY, northLookY, smoothT),
              THREE.MathUtils.lerp(baseLookZ, northLookZ, smoothT),
            );
            camDesPos.set(
              camDesLook.x,
              THREE.MathUtils.lerp(basePosY, northPosY, smoothT),
              THREE.MathUtils.lerp(basePosZ, northPosZ, smoothT),
            );
          } else {
            camDesLook.set(baseLookX, baseLookY, baseLookZ);
            camDesPos.set(camDesLook.x, basePosY, basePosZ);
          }
        }

        if (snapInstant) {
          camCurPos.copy(camDesPos);
          camCurLook.copy(camDesLook);
          camera.position.copy(camCurPos);
          camera.lookAt(camCurLook);
        }
      };
      computeDesiredCamera(true);

      // ------------------------------------------------------------------
      // 11. Multi-Floor Interior & Open-World Transition Helpers
      // ------------------------------------------------------------------
      const clearLockedStickImmediate = () => {
        lockedStickRef.current.x = 0;
        lockedStickRef.current.y = 0;
        lockedStickRef.current.pointerId = null;
        if (lockedJoyKnobRef.current) lockedJoyKnobRef.current.style.transform = '';
      };

      const enterJlptBuilding = (meta: Town0JlptBuildingMeta) => {
        if (!interiorEngine || !owManager) return;
        navigator.stop();
        clearLockedStickImmediate();
        latchedBasis.active = false;
        owAutoWaypoints = [];
        owAutoOnArrive = null;
        currentNearbyBuilding = null;
        onNearbyRef.current?.(null);
        currentNearbyNpcId = null;
        currentNearbyNpcProfile = null;
        onNearbyNpcRef.current?.(null);
        currentNearbyJlptDoor = null;
        onNearbyJlptDoorRef.current?.(null);
        currentNearbyOpenDoor = null;
        onNearbyOpenDoorRef.current?.(null);
        currentNearbyOpenNpc = null;
        onNearbyOpenNpcRef.current?.(null);
        currentNearbyJlptStation = null;
        onNearbyJlptStationRef.current?.(null, null);
        onNearbyLandmarkChangeRef.current?.(null);
        onNearbyBoutiqueChangeRef.current?.(false);
        onNearbyLeaderboardChangeRef.current?.(false);
        onNearbyJoinableDanceChangeRef.current?.(null);
        onNearbySocialTargetChangeRef.current?.(null);

        const { spawnPos, spawnYaw } = interiorEngine.enterJlptBuilding(meta);
        town0Group.visible = false;
        owManager.setPausedForInterior(true);
        socialWorld?.setPaused(true);
        backdrop.group.visible = false;
        petalInst.visible = false;
        mamachariBike.visible = false;

        playerPos.set(spawnPos[0], spawnPos[1], spawnPos[2]);
        playerVel.set(0, 0);
        playerHeading = wrapAngle(spawnYaw);
        gtaYaw = 0; // behind player on +Z looking North into the JLPT classroom!
        gtaPitch = 0.28;
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.y = playerHeading;
        setShowLockedJoy(true);
        computeDesiredCamera(true);
        emitInteriorState(playerPos.x, playerPos.z);
      };

      const enterOpenWorldDoor = (door: BuildingDoorDef) => {
        if (!interiorEngine || !owManager) return;
        navigator.stop();
        clearLockedStickImmediate();
        latchedBasis.active = false;
        owAutoWaypoints = [];
        owAutoOnArrive = null;
        currentNearbyOpenDoor = null;
        onNearbyOpenDoorRef.current?.(null);
        currentNearbyOpenNpc = null;
        onNearbyOpenNpcRef.current?.(null);
        onNearbyLandmarkChangeRef.current?.(null);
        onNearbyBoutiqueChangeRef.current?.(false);
        onNearbyLeaderboardChangeRef.current?.(false);
        onNearbyJoinableDanceChangeRef.current?.(null);
        onNearbySocialTargetChangeRef.current?.(null);
        const { spawnPos, spawnYaw } = interiorEngine.enterBuilding(
          door,
          1,
          collectedScrollIdsRef.current,
        );
        town0Group.visible = false;
        owManager.setPausedForInterior(true);
        socialWorld?.setPaused(true);
        backdrop.group.visible = false;
        petalInst.visible = false;
        mamachariBike.visible = false;

        playerPos.set(spawnPos[0], spawnPos[1], spawnPos[2]);
        playerVel.set(0, 0);
        playerHeading = wrapAngle(spawnYaw);
        gtaYaw = 0; // behind player on +Z looking North into the cozy interior!
        gtaPitch = 0.28;
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.y = playerHeading;
        setShowLockedJoy(true);
        computeDesiredCamera(true);
        emitInteriorState(playerPos.x, playerPos.z);
      };

      const exitOpenWorldInterior = () => {
        if (!interiorEngine || !owManager || !interiorEngine.isActive()) return;
        const res = interiorEngine.exitBuilding();
        clearLockedStickImmediate();
        latchedBasis.active = false;
        town0Group.visible = true;
        owManager.setPausedForInterior(false);
        socialWorld?.setPaused(false);
        backdrop.group.visible = true;
        petalInst.visible = true;
        currentNearbyOpenDoor = null;
        currentNearbyOpenNpc = null;
        currentNearbyJlptDoor = null;
        currentNearbyJlptStation = null;
        onNearbyOpenDoorRef.current?.(null);
        onNearbyOpenNpcRef.current?.(null);
        onNearbyJlptDoorRef.current?.(null);
        onNearbyJlptStationRef.current?.(null, null);

        if (res) {
          const gy = res.wasJlpt ? 0 : owManager.getGroundY(res.exitPos[0], res.exitPos[2]);
          playerPos.set(res.exitPos[0], gy, res.exitPos[2]);
          playerVel.set(0, 0);
          playerHeading = wrapAngle(res.exitYaw);
          if (res.wasJlpt || isInTown0Box(res.exitPos[0], res.exitPos[2])) {
            navigator.pos.set(res.exitPos[0], res.exitPos[2]);
            navigator.heading = playerHeading;
            currentOpenTown = 'town0';
          }
          // Place GTA camera smoothly behind player's facing direction
          gtaYaw = wrapAngle(res.exitYaw + Math.PI);
          gtaPitch = 0.28;
          avatar.root.position.copy(playerPos);
          avatar.root.rotation.y = playerHeading;
          computeDesiredCamera(true);
        }
        emitInteriorState(playerPos.x, playerPos.z);
      };

      const walkToJlptBuilding = (level: Town0JlptLevel, autoEnter: boolean) => {
        const meta = TOWN0_JLPT_BUILDINGS.find((m) => m.level === level);
        if (!meta) return;
        if (interiorEngine?.isActive()) {
          if (interiorEngine.getJlptBuildingMeta()?.level === level) return;
          exitOpenWorldInterior();
        }
        owAutoWaypoints = [];
        owAutoOnArrive = null;
        // If player is in Open World, return cleanly to Town 0 welcome plaza first!
        if (!isInTown0Box(playerPos.x, playerPos.z)) {
          clearLockedStickImmediate();
          latchedBasis.active = false;
          playerPos.set(0, 0, 2.5);
          navigator.pos.set(0, 2.5);
          currentOpenTown = 'town0';
          avatar.root.position.copy(playerPos);
          computeDesiredCamera(true);
        }
        tapRing.position.set(meta.doorX, 0.068, meta.doorZ);
        tapRingLife = 1.0;
        navigator.goTo(meta.doorX, meta.doorZ, (arrived) => {
          if (arrived) {
            navigator.heading = Math.PI;
            playerHeading = Math.PI;
            if (autoEnter && activeStationRef.current === 'home') {
              enterJlptBuilding(meta);
            }
          }
        });
      };

      const switchInteriorFloor = (targetFloor: number) => {
        if (!interiorEngine || !interiorEngine.isActive()) return;
        const res = interiorEngine.goToFloor(targetFloor, 'hud');
        if (res) {
          currentNearbyOpenNpc = null;
          onNearbyOpenNpcRef.current?.(null);
          playerPos.set(res.spawnPos[0], res.spawnPos[1], res.spawnPos[2]);
          playerVel.set(0, 0);
          playerHeading = wrapAngle(res.spawnYaw);
          gtaYaw = 0;
          avatar.root.position.copy(playerPos);
          avatar.root.rotation.y = playerHeading;
          computeDesiredCamera(true);
          emitInteriorState(playerPos.x, playerPos.z);
        }
      };

      triggerOwCmdRef.current = (cmd) => {
        if (!owManager || !interiorEngine) return;
        if (cmd.type === 'enter_door' && cmd.door) {
          enterOpenWorldDoor(cmd.door);
        } else if (cmd.type === 'exit_interior') {
          exitOpenWorldInterior();
        } else if (cmd.type === 'switch_floor' && typeof cmd.floor === 'number') {
          switchInteriorFloor(cmd.floor);
        } else if (cmd.type === 'fast_travel' && cmd.townId) {
          const targetTownId = cmd.townId;
          if (interiorEngine.isActive()) exitOpenWorldInterior();
          navigator.stop();
          owAutoWaypoints = [];
          owAutoOnArrive = null;
          void owManager.teleportToTown(targetTownId).then((res) => {
            if (disposed || res.blockedBy) return;
            latchedBasis.active = false;
            playerPos.set(res.pos[0], res.pos[1], res.pos[2]);
            playerVel.set(0, 0);
            playerHeading = wrapAngle(res.yaw);
            if (targetTownId === 'town0') {
              clearLockedStickImmediate();
              navigator.pos.set(res.pos[0], res.pos[2]);
              navigator.heading = playerHeading;
            } else {
              // Frame each town's signature hero landmark straight ahead on arrival!
              const arrivalYawMap: Record<Exclude<TownId, 'town0'>, number> = {
                town1: 0.42,
                town2: -Math.PI * 0.5,
                town3: Math.PI * 0.62,
                town4: Math.PI + 0.14,
                town5: -Math.PI * 0.5,
              };
              gtaYaw = wrapAngle(arrivalYawMap[targetTownId]);
              playerHeading = wrapAngle(gtaYaw + Math.PI);
              gtaPitch = 0.28;
            }
            avatar.root.position.copy(playerPos);
            avatar.root.rotation.y = playerHeading;
            computeDesiredCamera(true);
          });
        } else if (cmd.type === 'teleport_to_pos' && typeof cmd.x === 'number' && typeof cmd.z === 'number') {
          if (interiorEngine.isActive()) exitOpenWorldInterior();
          navigator.stop();
          owAutoWaypoints = [];
          owAutoOnArrive = null;
          const tx = cmd.x;
          const tz = cmd.z;
          const targetTown = (cmd.townId && cmd.townId !== 'town0' ? cmd.townId : 'town1') as Exclude<TownId, 'town0'>;
          void owManager.preloadTown(targetTown).then(() => {
            if (disposed) return;
            // Offset 1.8m beside friend so avatars stand face-to-face cleanly without overlapping!
            let spawnX = tx + 1.8;
            let spawnZ = tz;
            if (owManager?.isPointBlockedForHuman(spawnX, spawnZ, 0.4)) {
              spawnX = tx - 1.8;
            }
            if (owManager?.isPointBlockedForHuman(spawnX, spawnZ, 0.4)) {
              spawnX = tx;
              spawnZ = tz;
            }
            const sy = owManager?.getGroundY(spawnX, spawnZ) ?? 0;
            latchedBasis.active = false;
            playerPos.set(spawnX, sy, spawnZ);
            playerVel.set(0, 0);
            playerHeading = wrapAngle(Math.atan2(tx - spawnX, tz - spawnZ));
            gtaYaw = wrapAngle(playerHeading + Math.PI);
            gtaPitch = 0.28;
            avatar.root.position.copy(playerPos);
            avatar.root.rotation.y = playerHeading;
            shadowDirty = true;
            computeDesiredCamera(true);
          });
        } else if (cmd.type === 'reconnect_multiplayer') {
          socialWorld?.forceReconnect();
        } else if (cmd.type === 'walk_to_jlpt' && cmd.jlptLevel) {
          walkToJlptBuilding(cmd.jlptLevel, Boolean(cmd.autoEnter));
        } else if (cmd.type === 'enter_jlpt_interior' && cmd.jlptLevel) {
          const meta = TOWN0_JLPT_BUILDINGS.find((m) => m.level === cmd.jlptLevel);
          if (meta) enterJlptBuilding(meta);
        } else if (cmd.type === 'walk_south_to_openworld') {
          if (interiorEngine.isActive()) exitOpenWorldInterior();
          void owManager.preloadTown('town1');
          owAutoWaypoints = [];
          owAutoOnArrive = null;
          if (playerPos.z < 19.5) {
            navigator.goTo(0, 20.3, (arrived) => {
              if (arrived) {
                owAutoWaypoints = [[0, 25.5]];
              }
            });
          } else {
            owAutoWaypoints = [[0, 25.5]];
          }
        } else if (cmd.type === 'guide_to_event') {
          const ev = owManager.getActivePopupEvent();
          if (!ev) return;
          const [rx, , rz] = ev.event.rallyPos;
          const pts: Array<[number, number]> = [];
          // If approaching or crossing the Kamo River Canal in Town 1, route cleanly onto Central Bridge (0, 62)!
          if (
            currentOpenTown === 'town1' &&
            ((playerPos.z < 55 && rz >= 55) || (playerPos.z > 69 && rz <= 69))
          ) {
            pts.push([0, playerPos.z < 55 ? 52 : 72]);
            if ((playerPos.z < 55 && rz > 69) || (playerPos.z > 69 && rz < 55)) {
              pts.push([0, 62], [0, rz < 55 ? 52 : 72]);
            } else if (Math.hypot(rx, rz - 62) > 0.5) {
              pts.push([0, 62]);
            }
          }
          pts.push([rx, rz]);
          owAutoWaypoints = pts;
          owAutoOnArrive = () => {
            onOpenEventChallengeRef.current?.(ev.event);
          };
        } else if (cmd.type === 'complete_event') {
          owManager.completePopupEvent(Boolean(cmd.passed));
          if (cmd.passed) fireCelebration('levelup');
        } else if (cmd.type === 'trigger_event_now') {
          owManager.triggerPopupEventNow(cmd.eventId);
        } else if (cmd.type === 'send_chat' && typeof cmd.text === 'string') {
          const clean = cmd.text.normalize('NFC').trim();
          if (clean) {
            localChatBubble?.showMessage(clean);
            socialWorld?.sendChat(clean);
          }
        }
      };

      // ------------------------------------------------------------------
      // 12. Controls: Bird's-Eye Floating Drag/Tap + GTA Swipe-Anywhere Orbit + WASD
      // ------------------------------------------------------------------
      const birdTouchStick = new THREE.Vector2();
      const keyStick = new THREE.Vector2();
      const combinedStick = new THREE.Vector2();
      const heldKeys = new Set<string>();
      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const npcPosVec = new THREE.Vector3();

      let canvasPointerId: number | null = null;
      let startX = 0;
      let startY = 0;
      let lastOrbitX = 0;
      let lastOrbitY = 0;
      let startTime = 0;
      let isDragging = false;
      let dragMode: 'none' | 'bird_joy' | 'gta_orbit' = 'none';
      const JOY_RADIUS = 56;

      const enterBuilding = (id: BuildingId) => {
        if (onEnterRef.current) {
          onEnterRef.current(id);
        } else {
          onSelectRef.current?.(id);
        }
      };

      const walkToBuilding = (id: BuildingId, autoEnter: boolean) => {
        if (interiorEngine?.isActive()) exitOpenWorldInterior();
        owAutoWaypoints = [];
        const spec = BUILDING_SPECS.find((b) => b.id === id);
        if (!spec) return;
        // If player is deep in Open World (including Town 1 NW/NE parks!), return to Town 0 South Gate first
        if (!isInTown0Box(playerPos.x, playerPos.z)) {
          latchedBasis.active = false;
          playerPos.set(0, 0, 14.0);
          navigator.pos.set(0, 14.0);
          avatar.root.position.copy(playerPos);
        }
        tapRing.position.set(spec.padX, 0.045, spec.padZ);
        tapRingLife = 1.0;
        navigator.goTo(spec.padX, spec.padZ, (arrived) => {
          if (arrived) {
            navigator.heading = Math.PI;
            playerHeading = Math.PI;
            if (autoEnter && activeStationRef.current === 'home') {
              enterBuilding(id);
            }
          }
        });
      };
      triggerWalkRef.current = (cmd) => {
        walkToBuilding(cmd.building, cmd.autoEnter);
      };

      const walkToNpc = (npcId: string) => {
        if (!npcsBundle) return;
        const profile = npcsBundle.getProfile(npcId);
        if (!profile || !npcsBundle.getNpcPosition(npcId, npcPosVec)) return;

        const dx = navigator.pos.x - npcPosVec.x;
        const dz = navigator.pos.y - npcPosVec.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = 1.65;

        if (dist <= 2.15) {
          navigator.stop();
          navigator.heading = wrapAngle(Math.atan2(npcPosVec.x - navigator.pos.x, npcPosVec.z - navigator.pos.y));
          playerHeading = navigator.heading;
          npcsBundle.setTalkingNpc(npcId);
          onTalkNpcRef.current?.(profile);
          return;
        }

        const dirX = dist > 0.05 ? dx / dist : 0;
        const dirZ = dist > 0.05 ? dz / dist : 1;
        const tx = npcPosVec.x + dirX * stopDist;
        const tz = npcPosVec.z + dirZ * stopDist;

        tapRing.position.set(tx, 0.045, tz);
        tapRingLife = 1.0;

        navigator.goTo(tx, tz, (arrived) => {
          if (arrived && activeStationRef.current === 'home' && npcsBundle) {
            if (npcsBundle.getNpcPosition(npcId, npcPosVec)) {
              navigator.heading = wrapAngle(Math.atan2(npcPosVec.x - navigator.pos.x, npcPosVec.z - navigator.pos.y));
              playerHeading = navigator.heading;
            }
            npcsBundle.setTalkingNpc(npcId);
            onTalkNpcRef.current?.(profile);
          }
        });
      };

      const resetCanvasDrag = () => {
        canvasPointerId = null;
        isDragging = false;
        dragMode = 'none';
        birdTouchStick.set(0, 0);
        if (joyKnobRef.current) joyKnobRef.current.style.transform = '';
        joyRingRef.current?.classList.remove('on');
      };

      const handleTap = (clientX: number, clientY: number) => {
        if (!interactiveRef.current || activeStationRef.current !== 'home') return;
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        ndc.set(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(ndc, camera);

        // Inside 3D Building Interior: tap JLPT stations / Sensei OR Open-World indoor NPCs!
        if (interiorEngine?.isActive()) {
          const hits = raycaster.intersectObjects(interiorEngine.getHitMeshes(), true);
          for (const hit of hits) {
            let obj: THREE.Object3D | null = hit.object;
            while (obj) {
              const jlptSkill = obj.userData?.jlptStationSkill as Town0JlptStationSkill | undefined;
              const jlptLv = obj.userData?.jlptLevel as Town0JlptLevel | undefined;
              if (jlptSkill && jlptLv) {
                clearLockedStickImmediate();
                latchedBasis.active = false;
                if (jlptSkill === 'exit') {
                  exitOpenWorldInterior();
                } else {
                  onSelectJlptStationRef.current?.(jlptLv, jlptSkill);
                }
                return;
              }
              const id = obj.userData?.npcId as string | undefined;
              if (id) {
                const snap = interiorEngine.getSnapshot(playerPos.x, playerPos.z);
                const found = snap.npcsOnFloor.find((n) => n.id === id);
                if (found) {
                  interiorEngine.setTalkingNpc(found.id);
                  onTalkOpenNpcRef.current?.(found);
                  return;
                }
              }
              obj = obj.parent;
            }
          }
          return;
        }

        // Open-World Social Player / Ambient Companion Tap Hits (1v1 SSW Quiz Battle!)
        if (socialWorld && (!isInTown0Box(playerPos.x, playerPos.z) || currentOpenTown !== 'town0')) {
          const socialHits = raycaster.intersectObjects(socialWorld.getHitMeshes(), false);
          for (const hit of socialHits) {
            const socialId = hit.object.userData?.socialPlayerId as string | undefined;
            if (socialId) {
              const target = socialWorld.getSocialTargetById(socialId);
              if (target) {
                onTapSocialPlayerRef.current?.(target);
                return;
              }
            }
          }
        }

        // Open-World Outdoor NPC Tap Hits
        if (owManager && (!isInTown0Box(playerPos.x, playerPos.z) || playerPos.z > 16.0)) {
          const owHits = raycaster.intersectObjects(owManager.getHitMeshes(), true);
          for (const hit of owHits) {
            let obj: THREE.Object3D | null = hit.object;
            while (obj) {
              const id = obj.userData?.npcId as string | undefined;
              if (id) {
                const found = owManager.getLoadedOutdoorNpcs().find((n) => n.id === id);
                if (found) {
                  owManager.setTalkingNpc(found.id);
                  onTalkOpenNpcRef.current?.(found);
                  return;
                }
              }
              obj = obj.parent;
            }
          }
        }

        // Town 0 Tap Hits (NPCs -> Buildings -> Ground A* Walk)
        if (isInTown0Box(playerPos.x, playerPos.z)) {
          if (npcsBundle && npcsBundle.hitMeshes.length > 0) {
            const npcHits = raycaster.intersectObjects(npcsBundle.hitMeshes, true);
            for (const hit of npcHits) {
              let obj: THREE.Object3D | null = hit.object;
              while (obj) {
                const npcId = obj.userData?.npcId as string | undefined;
                if (npcId) {
                  walkToNpc(npcId);
                  return;
                }
                obj = obj.parent;
              }
            }
          }

          const bHits = raycaster.intersectObjects(buildingTapTargets, false);
          for (const hit of bHits) {
            const bId = hit.object.userData?.buildingId as BuildingId | undefined;
            if (bId) {
              walkToBuilding(bId, true);
              return;
            }
          }

          if (jlptCampus && jlptCampus.hitMeshes.length > 0) {
            const jHits = raycaster.intersectObjects(jlptCampus.hitMeshes, false);
            for (const hit of jHits) {
              const directLv = hit.object.userData?.jlptLevel as Town0JlptLevel | undefined;
              const byId = hit.object.userData?.jlptBuildingId as string | undefined;
              const lv = directLv ?? (byId ? TOWN0_JLPT_BUILDINGS.find((m) => m.id === byId)?.level : undefined);
              if (lv) {
                walkToJlptBuilding(lv, true);
                return;
              }
            }
          }

          if (effectiveCamera === 'birdseye') {
            const groundHits = raycaster.intersectObject(groundMesh, false);
            if (groundHits.length > 0) {
              const pt = groundHits[0].point;
              const tx = THREE.MathUtils.clamp(pt.x, TOWN_BOUNDS.minX + 0.4, TOWN_BOUNDS.maxX - 0.4);
              const tz = THREE.MathUtils.clamp(pt.z, TOWN_BOUNDS.minZ + 0.4, TOWN_BOUNDS.maxZ - 0.4);
              tapRing.position.set(tx, 0.045, tz);
              tapRingLife = 1.0;
              navigator.goTo(tx, tz);
            }
          }
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        if (!interactiveRef.current || activeStationRef.current !== 'home') return;
        if (e.pointerId === lockedStickRef.current.pointerId) return;
        if (canvasPointerId !== null) return;
        canvasPointerId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        startX = e.clientX;
        startY = e.clientY;
        lastOrbitX = e.clientX;
        lastOrbitY = e.clientY;
        startTime = e.timeStamp;
        isDragging = false;
        dragMode = effectiveCamera === 'gta' || interiorEngine?.isActive() ? 'gta_orbit' : 'bird_joy';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerId !== canvasPointerId) return;
        if (activeStationRef.current !== 'home') {
          resetCanvasDrag();
          return;
        }
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const len = Math.hypot(dx, dy);

        if (dragMode === 'gta_orbit') {
          if (!isDragging && len > 4) {
            isDragging = true;
          }
          if (isDragging) {
            const stepX = e.clientX - lastOrbitX;
            const stepY = e.clientY - lastOrbitY;
            gtaYaw = wrapAngle(gtaYaw - stepX * 0.0068);
            gtaPitch = THREE.MathUtils.clamp(gtaPitch + stepY * 0.0048, 0.14, 0.72);
            // Active GTA orbit unlatches any prior cross-camera basis so steering tracks the new view!
            latchedBasis.active = false;
          }
          lastOrbitX = e.clientX;
          lastOrbitY = e.clientY;
          return;
        }

        // Town 0 Bird's-Eye floating drag joystick
        if (!isDragging && len > 10) {
          isDragging = true;
          if (joyRingRef.current) {
            joyRingRef.current.style.left = `${startX}px`;
            joyRingRef.current.style.top = `${startY}px`;
            joyRingRef.current.classList.add('on');
          }
        }

        if (isDragging) {
          const k = len > JOY_RADIUS ? JOY_RADIUS / len : 1;
          if (joyKnobRef.current) {
            joyKnobRef.current.style.transform = `translate3d(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px, 0)`;
          }
          birdTouchStick.set(dx / JOY_RADIUS, -dy / JOY_RADIUS);
          if (birdTouchStick.length() > 1) birdTouchStick.normalize();
          if (birdTouchStick.length() < 0.12) birdTouchStick.set(0, 0);
        }
      };

      const onPointerEnd = (e: PointerEvent) => {
        if (e.pointerId !== canvasPointerId) return;
        const wasTap = !isDragging && e.timeStamp - startTime < 320;
        const tapX = e.clientX;
        const tapY = e.clientY;
        resetCanvasDrag();
        if (wasTap) handleTap(tapX, tapY);
      };

      const onTouchMovePrevent = (e: TouchEvent) => {
        if (activeStationRef.current === 'home' && e.cancelable) {
          e.preventDefault();
        }
      };
      const onContextMenu = (e: MouseEvent) => e.preventDefault();

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerEnd);
      canvas.addEventListener('pointercancel', onPointerEnd);
      canvas.addEventListener('lostpointercapture', onPointerEnd);
      canvas.addEventListener('touchmove', onTouchMovePrevent, { passive: false });
      canvas.addEventListener('contextmenu', onContextMenu);
      cleanupListeners.push(() => {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerEnd);
        canvas.removeEventListener('pointercancel', onPointerEnd);
        canvas.removeEventListener('lostpointercapture', onPointerEnd);
        canvas.removeEventListener('touchmove', onTouchMovePrevent);
        canvas.removeEventListener('contextmenu', onContextMenu);
      });

      const MOVE_KEYS: Record<string, [number, number]> = {
        KeyW: [0, 1],
        ArrowUp: [0, 1],
        KeyS: [0, -1],
        ArrowDown: [0, -1],
        KeyA: [-1, 0],
        ArrowLeft: [-1, 0],
        KeyD: [1, 0],
        ArrowRight: [1, 0],
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (!interactiveRef.current || activeStationRef.current !== 'home') return;
        const targetEl = e.target as HTMLElement | null;
        if (targetEl?.closest?.('input, textarea, select')) return;

        if (MOVE_KEYS[e.code] || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          heldKeys.add(e.code);
          if (MOVE_KEYS[e.code]) e.preventDefault();
          return;
        }
        if (e.repeat) return;
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
          if (targetEl?.closest?.('button, a')) return;
          if (interiorEngine?.isActive()) {
            const act = interiorEngine.getNearbyAction(playerPos.x, playerPos.z);
            if (act?.kind === 'jlpt_station') {
              e.preventDefault();
              clearLockedStickImmediate();
              latchedBasis.active = false;
              if (act.station.skill === 'exit') {
                exitOpenWorldInterior();
              } else {
                onSelectJlptStationRef.current?.(act.level, act.station.skill);
              }
            } else if (act?.kind === 'npc') {
              e.preventDefault();
              interiorEngine.setTalkingNpc(act.npc.id);
              onTalkOpenNpcRef.current?.(act.npc);
            } else if (act?.kind === 'stair_up' || act?.kind === 'stair_down') {
              e.preventDefault();
              switchInteriorFloor(act.targetFloor);
            } else if (act?.kind === 'exit') {
              e.preventDefault();
              exitOpenWorldInterior();
            }
            return;
          }
          if (currentNearbyJlptDoor) {
            e.preventDefault();
            enterJlptBuilding(currentNearbyJlptDoor);
          } else if (currentNearbyOpenDoor) {
            e.preventDefault();
            enterOpenWorldDoor(currentNearbyOpenDoor);
          } else if (currentNearbyOpenNpc) {
            e.preventDefault();
            owManager?.setTalkingNpc(currentNearbyOpenNpc.id);
            onTalkOpenNpcRef.current?.(currentNearbyOpenNpc);
          } else if (currentNearbyBuilding) {
            e.preventDefault();
            enterBuilding(currentNearbyBuilding);
          } else if (currentNearbyNpcProfile) {
            e.preventDefault();
            walkToNpc(currentNearbyNpcProfile.id);
          }
        }
      };

      const onKeyUp = (e: KeyboardEvent) => heldKeys.delete(e.code);
      const onBlur = () => {
        heldKeys.clear();
        resetCanvasDrag();
        lockedStickRef.current.pointerId = null;
        lockedStickRef.current.x = 0;
        lockedStickRef.current.y = 0;
        if (lockedJoyKnobRef.current) lockedJoyKnobRef.current.style.transform = '';
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      cleanupListeners.push(() => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      });

      // ------------------------------------------------------------------
      // 13. ResizeObserver
      // ------------------------------------------------------------------
      const handleResize = () => {
        if (!renderer || !container) return;
        const nextW = Math.max(container.clientWidth, 240);
        const nextH = Math.max(container.clientHeight, 180);
        const dpr = computeEffectiveDpr(activeQualityProfile);
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(dpr);
        renderer.setSize(nextW, nextH, false);
        const oScale = Math.max(dpr, 1.75);
        toonKit.setOutlineResolution(nextW * oScale, nextH * oScale);
      };

      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
      window.addEventListener('resize', handleResize, { passive: true });
      cleanupListeners.push(() => window.removeEventListener('resize', handleResize));

      // ------------------------------------------------------------------
      // 14. Main Battery & Thermal-Safe Animation Loop (FPS Capped on Mobile!)
      // ------------------------------------------------------------------
      timer = new THREE.Timer();
      timer.connect(document);

      let lastReportedX = Number.NaN;
      let lastReportedZ = Number.NaN;
      let lastReportedHeading = Number.NaN;
      let moveEmitCooldown = 0;
      let eventEmitCooldown = 0;
      let debugAttrCooldown = 0;
      let stepDistAccum = 0;
      let stepFoot: 'L' | 'R' = 'L';
      let lastEventLiveFlag = false;
      let lastRenderedMs = 0;
      let slowFrameStreak = 0;
      let lastVpnGatePromptElapsed = -10;

      const tickFrame = (timestamp: number) => {
        if (!timer || !renderer || !scene) return;

        // Thermal-safe mobile FPS pacing: skip extra 90Hz/120Hz vblanks cleanly before touching WebGL!
        const targetFps = activeQualityProfile.targetFps;
        if (targetFps < 58 && lastRenderedMs > 0) {
          const minIntervalMs = 1000 / targetFps - 1.5;
          if (timestamp - lastRenderedMs < minIntervalMs) {
            return;
          }
        }
        const frameGapMs = lastRenderedMs > 0 ? timestamp - lastRenderedMs : 16.7;
        lastRenderedMs = timestamp;

        // Auto mobile thermal governor: if sustained frames lag > 62ms on mobile, gently soften DPR once
        if (isMobile && thermalDprPenalty < 0.25) {
          if (frameGapMs > 62) {
            slowFrameStreak += 1;
            if (slowFrameStreak >= 48) {
              slowFrameStreak = 0;
              thermalDprPenalty = Math.min(0.25, thermalDprPenalty + 0.15);
              handleResize();
            }
          } else {
            slowFrameStreak = Math.max(0, slowFrameStreak - 1);
          }
        }

        timer.update(timestamp);
        const dt = Math.min(Math.max(timer.getDelta(), 0.001), 0.065);
        const elapsed = timer.getElapsed();
        const inInterior = Boolean(interiorEngine?.isActive());

        // 1) Smooth 4-Cycle Daytime Interpolation (ZERO allocations once converged!)
        clockRecheckTimer -= dt;
        if (clockRecheckTimer <= 0) {
          clockRecheckTimer = 30;
          if (dayPeriodRef.current === 'auto') {
            syncDaytimeTarget();
          }
        }
        let paletteUpdated = false;
        if (paletteBlendTime > 0) {
          paletteBlendTime -= dt;
          if (paletteBlendTime <= 0) {
            currentPalette = targetPalette;
          } else {
            const dayBlend = 1 - Math.exp(-dt * 2.6);
            currentPalette = blendPalettes(currentPalette, targetPalette, dayBlend, targetPalette.period);
          }
          paletteUpdated = true;
        }
        applyDaytimeToScene(currentPalette, elapsed, inInterior, paletteUpdated);

        // 2) Combine Keyboard + Locked Virtual Joystick + Bird's-Eye Drag Joystick
        keyStick.set(0, 0);
        heldKeys.forEach((code) => {
          const v = MOVE_KEYS[code];
          if (v) {
            keyStick.x += v[0];
            keyStick.y += v[1];
          }
        });
        const ls = lockedStickRef.current;
        if (keyStick.lengthSq() > 0) {
          combinedStick.copy(keyStick).normalize();
        } else if (ls.x * ls.x + ls.y * ls.y > 0.001) {
          combinedStick.set(ls.x, ls.y);
          if (combinedStick.length() > 1) combinedStick.normalize();
        } else {
          combinedStick.copy(birdTouchStick);
        }

        const hasManualInput = combinedStick.lengthSq() > 0.002 && interactiveRef.current;
        if (hasManualInput) {
          owAutoWaypoints = [];
          owAutoOnArrive = null;
        }

        // 3) Unified Movement Solver (Interior / Town 0 A* / Open World Camera-Aligned GTA)
        const shiftHeld = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');
        const activeTravelSpeed = inInterior
          ? INTERIOR_WALK_SPEED
          : speedModeRef.current === 'bike'
            ? BIKE_SPEED
            : speedModeRef.current === 'sprint' || shiftHeld
              ? SPRINT_SPEED
              : WALK_SPEED;

        mamachariBike.visible =
          !inInterior &&
          speedModeRef.current === 'bike' &&
          (!isInTown0Box(playerPos.x, playerPos.z) || playerPos.z > 19.0);

        // Update Continuous-Input Movement Basis Latch
        if (!hasManualInput || inInterior) {
          latchedBasis.active = false;
        } else if (!latchedBasis.active) {
          // Rising edge (false -> true) or unlatched by active GTA orbit: latch active camera basis
          latchedBasis.active = true;
          setBasisFromCam(effectiveCamera);
        } else if (effectiveCamera === latchedBasis.sourceCam) {
          // Same camera as latched source: live-update GTA yaw so orbiting while walking steers smoothly
          if (effectiveCamera === 'gta') {
            setBasisFromCam('gta');
          }
        }
        // Else: camera switched mid-stride (Town 0 <-> Town 1) -> KEEP latched fwd/right with ZERO flip!

        if (inInterior && interiorEngine) {
          let desX = 0;
          let desZ = 0;
          if (hasManualInput) {
            const fwdX = -Math.sin(gtaYaw);
            const fwdZ = -Math.cos(gtaYaw);
            const rightX = Math.cos(gtaYaw);
            const rightZ = -Math.sin(gtaYaw);
            desX = (fwdX * combinedStick.y + rightX * combinedStick.x) * activeTravelSpeed;
            desZ = (fwdZ * combinedStick.y + rightZ * combinedStick.x) * activeTravelSpeed;
          }
          const k = 1 - Math.exp(-dt * 13);
          playerVel.x += (desX - playerVel.x) * k;
          playerVel.y += (desZ - playerVel.y) * k;

          const res = interiorEngine.resolveMovement(
            playerPos.x,
            playerPos.z,
            playerPos.x + playerVel.x * dt,
            playerPos.z + playerVel.y * dt,
            PLAYER_RADIUS,
          );
          playerPos.set(res.x, res.y, res.z);
          playerSpeed = playerVel.length();
          if (playerSpeed > 0.15) {
            const th = Math.atan2(playerVel.x, playerVel.y);
            let diff = th - playerHeading;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            playerHeading = wrapAngle(playerHeading + diff * (1 - Math.exp(-dt * 14)));
          }

          const intRes = interiorEngine.update(dt, elapsed, playerPos.x, playerPos.z, {
            skyHorizon: currentPalette.skyHorizon,
            skyMid: currentPalette.skyMid,
            lamps: currentPalette.lamps,
          });
          if (intRes.autoTransition) {
            if (intRes.autoTransition.kind === 'exit') {
              exitOpenWorldInterior();
            } else if (intRes.autoTransition.spawnPos) {
              currentNearbyOpenNpc = null;
              onNearbyOpenNpcRef.current?.(null);
              playerPos.set(...intRes.autoTransition.spawnPos);
              playerVel.set(0, 0);
              playerHeading = wrapAngle(intRes.autoTransition.spawnYaw ?? Math.PI);
              computeDesiredCamera(true);
            }
          }
          emitInteriorState(playerPos.x, playerPos.z);
        } else if (isInTown0Box(playerPos.x, playerPos.z) && navigator.isAutoWalking && !hasManualInput) {
          // Town 0 A* Auto-Walk (e.g. tapping a building, NPC, or bottom dock)
          playerSpeed = navigator.update(dt, null);
          if (!vpnWarningAcknowledgedRef.current && navigator.pos.y >= 18.4) {
            navigator.pos.y = 18.3;
            navigator.vel.set(0, 0);
            navigator.stop();
            owAutoWaypoints = [];
            owAutoOnArrive = null;
            playerSpeed = 0;
            if (elapsed - lastVpnGatePromptElapsed >= 1.2) {
              lastVpnGatePromptElapsed = elapsed;
              onApproachTown1GateRef.current?.();
            }
          }
          playerPos.set(navigator.pos.x, 0, navigator.pos.y);
          playerVel.copy(navigator.vel);
          playerHeading = wrapAngle(navigator.heading);
        } else {
          navigator.stop();
          let desX = 0;
          let desZ = 0;

          if (hasManualInput) {
            desX = (latchedBasis.fwdX * combinedStick.y + latchedBasis.rightX * combinedStick.x) * activeTravelSpeed;
            desZ = (latchedBasis.fwdZ * combinedStick.y + latchedBasis.rightZ * combinedStick.x) * activeTravelSpeed;
          } else if (owAutoWaypoints.length > 0) {
            const [wx, wz] = owAutoWaypoints[0];
            const dx = wx - playerPos.x;
            const dz = wz - playerPos.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.85) {
              owAutoWaypoints.shift();
              if (owAutoWaypoints.length === 0 && owAutoOnArrive) {
                const cb = owAutoOnArrive;
                owAutoOnArrive = null;
                cb();
              }
            } else {
              const autoSpd = Math.max(activeTravelSpeed, 6.2);
              desX = (dx / d) * autoSpd;
              desZ = (dz / d) * autoSpd;
            }
          }

          const k = 1 - Math.exp(-dt * 12);
          playerVel.x += (desX - playerVel.x) * k;
          playerVel.y += (desZ - playerVel.y) * k;

          const curX = playerPos.x;
          const curZ = playerPos.z;
          const candX = curX + playerVel.x * dt;
          let candZ = curZ + playerVel.y * dt;

          // Pre-Town-1 Walk Border Intercept: pause right in front of 3D Kyoto VPN Signpost until acknowledged!
          if (
            curZ <= 20.4 &&
            isInTown0Box(curX, curZ) &&
            !vpnWarningAcknowledgedRef.current &&
            candZ >= 18.4
          ) {
            candZ = 18.3;
            if (playerVel.y > 0) playerVel.y = 0;
            navigator.stop();
            owAutoWaypoints = [];
            owAutoOnArrive = null;
            if (elapsed - lastVpnGatePromptElapsed >= 1.2) {
              lastVpnGatePromptElapsed = elapsed;
              onApproachTown1GateRef.current?.();
            }
          }

          // Stay strictly inside Town 0 unless walking South through the open South Road Gateway (|x| <= 2.05, candZ > 20.4)!
          const exitingSouthGate = candZ > 20.4 && Math.abs(curX) <= 2.05 && vpnWarningAcknowledgedRef.current;
          if (isInTown0Box(curX, curZ) && !exitingSouthGate) {
            // Inside Expanded Town 0 (|x| <= 20.5, -20.5 <= z <= 20.4) with open South Road corridor (|x| <= 1.85)
            let nx = THREE.MathUtils.clamp(candX, TOWN_BOUNDS.minX, TOWN_BOUNDS.maxX);
            let nz = THREE.MathUtils.clamp(candZ, TOWN_BOUNDS.minZ, 20.4);
            if (!vpnWarningAcknowledgedRef.current && nz >= 18.4) {
              nz = 18.3;
            }
            if (hitsObstacle(obstacles, nx, curZ, PLAYER_RADIUS)) {
              nx = curX;
              playerVel.x *= 0.2;
            }
            if (hitsObstacle(obstacles, nx, nz, PLAYER_RADIUS)) {
              nz = curZ;
              playerVel.y *= 0.2;
            }
            playerPos.set(nx, 0, nz);
            navigator.pos.set(nx, nz);
          } else if (owManager) {
            // Seamless crossing into/across 6-Town Open World (including Town 1 NW/NE parks & Mirror Lake!)
            let safeCandZ = candZ;
            if (curZ > 20.6 && candZ <= 20.72 && Math.abs(candX) > 2.05 && Math.abs(candX) <= 21.2) {
              // Keep Town 0 return aligned to the Grand Stone South Gateway & strictly > 20.6 (Town 0 border) without blocking NW/NE park avenues!
              safeCandZ = 20.72;
            }
            const res = owManager.resolveOutdoorMovement(curX, curZ, candX, safeCandZ, PLAYER_RADIUS);
            if (res.hitBlockade) {
              owAutoWaypoints = [];
              owAutoOnArrive = null;
            }
            playerPos.set(res.x, res.y, res.z);
            if (isInTown0Box(res.x, res.z)) {
              navigator.pos.set(res.x, res.z);
            }
          }

          playerSpeed = playerVel.length();
          if (playerSpeed > 0.15) {
            const th = Math.atan2(playerVel.x, playerVel.y);
            let diff = th - playerHeading;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            playerHeading = wrapAngle(playerHeading + diff * (1 - Math.exp(-dt * 14)));
            navigator.heading = playerHeading;
          }
        }

        // Update Student Avatar transform & walk animation
        avatar.root.position.set(
          playerPos.x,
          playerPos.y + (mamachariBike.visible ? 0.16 : 0),
          playerPos.z,
        );
        avatar.root.rotation.y = playerHeading;
        avatar.update(dt, mamachariBike.visible ? playerSpeed * 0.45 : playerSpeed, elapsed);
        localCosmetics?.update(dt, elapsed, playerSpeed);
        localChatBubble?.update(dt);

        if (playerSpeed > 0.28) {
          stepDistAccum += playerSpeed * dt;
          if (stepDistAccum >= (mamachariBike.visible ? 1.55 : 0.88)) {
            stepDistAccum = 0;
            stepFoot = stepFoot === 'L' ? 'R' : 'L';
            playStep(stepFoot);
          }
        } else {
          stepDistAccum = 0.45;
        }

        // 4) Update Outdoor Town 0 Props/NPCs/JLPT Campus + Streamed 6-Town OpenWorldManager
        if (!inInterior) {
          if (Math.abs(playerPos.x) < 42 && playerPos.z > -42 && playerPos.z < 46) {
            propsBundle?.update(dt, elapsed, playerPos.x, playerPos.z, currentPalette.lamps);
            npcsBundle?.update(dt, elapsed, playerPos.x, playerPos.z);
            jlptCampus?.update(elapsed);
          }

          const owState = owManager?.update(
            dt,
            elapsed,
            playerPos.x,
            playerPos.z,
            currentPalette.lamps,
            currentPalette.fogColor,
          );

          socialWorld?.update(
            dt,
            elapsed,
            playerPos.x,
            playerPos.y,
            playerPos.z,
            playerHeading,
            playerSpeed,
            mamachariBike.visible,
            currentOpenTown,
          );

          // Live Pop-Up Event HUD banner & compass updates (~6Hz to avoid React render thrash)
          eventEmitCooldown -= dt;
          const activeEvt = owState?.activeEvent ?? null;
          if (activeEvt) {
            if (eventEmitCooldown <= 0 || !lastEventLiveFlag) {
              eventEmitCooldown = 0.16;
              lastEventLiveFlag = true;
              const [rx, , rz] = activeEvt.event.rallyPos;
              const worldAng = Math.atan2(rx - playerPos.x, -(rz - playerPos.z));
              const camForwardAng = effectiveCamera === 'gta' ? -gtaYaw : 0;
              onLiveEventUpdateRef.current?.({
                event: activeEvt.event,
                remainingSec: activeEvt.remainingSec,
                distanceMeters: activeEvt.distanceToPlayer,
                bearingRad: worldAng - camForwardAng,
                inRallyZone: activeEvt.playerInCircle,
              });
            }
          } else if (lastEventLiveFlag) {
            lastEventLiveFlag = false;
            onLiveEventUpdateRef.current?.(null);
          }

          // Town 0 Nearby NPC & Doorway detection (only when inside Town 0!)
          const nearTown0Npc = isInTown0Box(playerPos.x, playerPos.z)
            ? (npcsBundle?.findNearbyNpc(playerPos.x, playerPos.z, 2.35) ?? null)
            : null;
          const nearTown0NpcId = nearTown0Npc?.id ?? null;
          if (nearTown0NpcId !== currentNearbyNpcId) {
            currentNearbyNpcId = nearTown0NpcId;
            currentNearbyNpcProfile = nearTown0Npc;
            onNearbyNpcRef.current?.(nearTown0Npc);
          }

          let nearestBuilding: BuildingId | null = null;
          if (isInTown0Box(playerPos.x, playerPos.z) && playerPos.z <= 19.0) {
            let nearestDist = 2.15;
            for (let i = 0; i < BUILDING_SPECS.length; i++) {
              const b = BUILDING_SPECS[i];
              const d = Math.hypot(playerPos.x - b.padX, playerPos.z - b.padZ);
              if (d < nearestDist) {
                nearestDist = d;
                nearestBuilding = b.id;
              }
            }
          }
          if (nearestBuilding !== currentNearbyBuilding) {
            currentNearbyBuilding = nearestBuilding;
            onNearbyRef.current?.(nearestBuilding);
          }

          // Town 0 Expanded JLPT N5-N1 Campus Doorway Proximity Detection
          let nearestJlpt: Town0JlptBuildingMeta | null = null;
          if (jlptCampus && isInTown0Box(playerPos.x, playerPos.z) && playerPos.z <= 19.0) {
            let bestJlptDist = Infinity;
            for (let i = 0; i < jlptCampus.doorTriggers.length; i++) {
              const trig = jlptCampus.doorTriggers[i];
              const d = Math.hypot(playerPos.x - trig.x, playerPos.z - trig.z);
              if (d <= trig.radius + 0.25 && d < bestJlptDist) {
                bestJlptDist = d;
                nearestJlpt = TOWN0_JLPT_BUILDINGS.find((m) => m.id === trig.id) ?? null;
              }
            }
          }
          if ((nearestJlpt?.id ?? null) !== (currentNearbyJlptDoor?.id ?? null)) {
            currentNearbyJlptDoor = nearestJlpt;
            onNearbyJlptDoorRef.current?.(nearestJlpt);
          }

          // Center Sky Dome cleanly on player in Open World (100% locked at 0,0,0 in Town 0!)
          if (currentOpenTown !== 'town0' || !isInTown0Box(playerPos.x, playerPos.z)) {
            backdrop.group.position.set(playerPos.x, 0, playerPos.z);
          } else {
            backdrop.group.position.set(0, 0, 0);
          }
        } else {
          if (currentNearbyBuilding !== null) {
            currentNearbyBuilding = null;
            onNearbyRef.current?.(null);
          }
          if (currentNearbyJlptDoor !== null) {
            currentNearbyJlptDoor = null;
            onNearbyJlptDoorRef.current?.(null);
          }
          if (currentNearbyNpcId !== null) {
            currentNearbyNpcId = null;
            currentNearbyNpcProfile = null;
            onNearbyNpcRef.current?.(null);
          }
        }

        // Throttled Minimap snapshot
        moveEmitCooldown -= dt;
        const moved =
          Math.abs(playerPos.x - lastReportedX) > 0.04 ||
          Math.abs(playerPos.z - lastReportedZ) > 0.04 ||
          Math.abs(wrapAngle(playerHeading - lastReportedHeading)) > 0.06;
        if (moveEmitCooldown <= 0 && (moved || Number.isNaN(lastReportedX))) {
          moveEmitCooldown = 0.06;
          lastReportedX = playerPos.x;
          lastReportedZ = playerPos.z;
          lastReportedHeading = playerHeading;
          onMoveRef.current?.({
            x: playerPos.x,
            z: playerPos.z,
            heading: playerHeading,
            nearbyBuilding: currentNearbyBuilding,
            currentTown: currentOpenTown,
            inInterior,
          });
        }

        // 5) Smooth Camera Glide (MathUtils.damp ~0.65s between Bird's-Eye and GTA!)
        computeDesiredCamera(false);
        const camLambda = effectiveCamera === 'gta' ? 6.2 : 5.4;
        camCurPos.x = THREE.MathUtils.damp(camCurPos.x, camDesPos.x, camLambda, dt);
        camCurPos.y = THREE.MathUtils.damp(camCurPos.y, camDesPos.y, camLambda, dt);
        camCurPos.z = THREE.MathUtils.damp(camCurPos.z, camDesPos.z, camLambda, dt);
        camCurLook.x = THREE.MathUtils.damp(camCurLook.x, camDesLook.x, camLambda + 1.2, dt);
        camCurLook.y = THREE.MathUtils.damp(camCurLook.y, camDesLook.y, camLambda + 1.2, dt);
        camCurLook.z = THREE.MathUtils.damp(camCurLook.z, camDesLook.z, camLambda + 1.2, dt);
        camera.position.copy(camCurPos);
        camera.lookAt(camCurLook);

        // Reflect lightweight live telemetry attributes on wrapper for QA & accessibility (~8Hz)
        debugAttrCooldown -= dt;
        if (debugAttrCooldown <= 0 && rootWrapRef.current) {
          debugAttrCooldown = 0.12;
          const el = rootWrapRef.current;
          el.dataset.cameraMode = effectiveCamera;
          el.dataset.cameraYaw = gtaYaw.toFixed(3);
          el.dataset.cameraPitch = gtaPitch.toFixed(3);
          el.dataset.playerX = playerPos.x.toFixed(2);
          el.dataset.playerZ = playerPos.z.toFixed(2);
          el.dataset.playerHeading = playerHeading.toFixed(3);
          el.dataset.currentTown = currentOpenTown;
          el.dataset.interiorActive = inInterior ? '1' : '0';
          el.dataset.interiorFloor = inInterior ? String(interiorEngine?.getCurrentFloor() ?? 1) : '0';
          el.dataset.jlptInteriorLevel = interiorEngine?.getJlptBuildingMeta()?.level ?? '';
          el.dataset.jlptStationCount = String(interiorEngine?.getJlptStations().length ?? 0);
          el.dataset.nearbyJlptDoor = currentNearbyJlptDoor?.id ?? '';
          el.dataset.nearbyJlptStation = currentNearbyJlptStation?.id ?? '';
          el.dataset.nearbyJlptSkill = currentNearbyJlptStation?.skill ?? '';
          el.dataset.loadedTowns = (owManager?.getLoadedTowns() ?? []).join(',');
          el.dataset.graphicsTier = activeQualityProfile.tier;
          el.dataset.cameraFar = String(Math.round(camera.far));
          el.dataset.moveBasisLatched =
            latchedBasis.active && effectiveCamera !== latchedBasis.sourceCam ? '1' : '0';
          const socialSnap = socialWorld?.getOnlineState();
          el.dataset.onlineStatus = socialSnap?.status ?? 'offline';
          el.dataset.onlineCount = String(socialSnap?.totalVisibleCount ?? 0);
          el.dataset.equippedOutfit = localCosmetics?.getOutfitId() ?? DEFAULT_EQUIPPED_OUTFIT;
          el.dataset.activeEmote = localCosmetics?.getActiveEmoteId() ?? '';
        }

        // 6) Animate Sky Drift, Stars, Town 0 Door Pads, Toro Lanterns & Petals (when outdoors)
        if (!inInterior) {
          backdrop.skyMat.uniforms.uTime.value = elapsed;
          if (backdrop.starsMesh.visible) {
            backdrop.starsMesh.rotation.y = elapsed * 0.004;
            for (let i = 0; i < backdrop.starPhases.length; i++) {
              const tw = 0.65 + 0.35 * Math.sin(elapsed * 1.7 + backdrop.starPhases[i]);
              backdrop.starColors[i * 3] = backdrop.starBaseColors[i * 3] * tw;
              backdrop.starColors[i * 3 + 1] = backdrop.starBaseColors[i * 3 + 1] * tw;
              backdrop.starColors[i * 3 + 2] = backdrop.starBaseColors[i * 3 + 2] * tw;
            }
            backdrop.starColorAttr.needsUpdate = true;
          }

          if (Math.abs(playerPos.x) < 42 && playerPos.z > -42 && playerPos.z < 42) {
            const recId = recommendedRef.current;
            for (const b of builtBuildings) {
              const isNear = currentNearbyBuilding === b.spec.id;
              const isRec = recId === b.spec.id;
              const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
              b.padRingMat.opacity = isNear ? 0.98 : isRec ? 0.65 + pulse * 0.32 : 0.45 + pulse * 0.16;
              b.padDiscMat.opacity = isNear ? 0.38 : isRec ? 0.24 + pulse * 0.14 : 0.14;
              if (isRec) {
                questBeacon.position.set(b.spec.padX, 2.1 + Math.sin(elapsed * 3.2) * 0.2, b.spec.padZ);
                questBeacon.rotation.y = elapsed * 1.6;
              }
            }

            if (tapRingLife > 0) {
              if (!navigator.isAutoWalking) {
                tapRingLife = Math.max(0, tapRingLife - dt * 3.2);
              }
              const pulseScale = 0.88 + Math.sin(elapsed * 8) * 0.14;
              tapRing.scale.setScalar(pulseScale);
              tapRingMat.opacity = tapRingLife * 0.85;
            } else if (tapRingMat.opacity !== 0) {
              tapRingMat.opacity = 0;
            }

            const litCount = litLanternsRef.current;
            const lampBoost = 0.42 + currentPalette.lamps * 0.58;
            for (let i = 0; i < toroItems.length; i++) {
              const item = toroItems[i];
              const target = i < litCount ? 1 : 0;
              item.glow = THREE.MathUtils.damp(item.glow, target, 4.2, dt);
              const flick = 0.92 + Math.sin(elapsed * 4.2 + i * 1.5) * 0.08;
              item.haloMat.opacity = item.glow * 0.78 * lampBoost * flick;
              item.haloSprite.scale.setScalar(item.glow > 0.02 ? 1.52 * item.glow * flick : 0.001);
              item.poolMat.opacity = item.glow * 0.42 * currentPalette.lamps * flick;
              item.coreMat.color.set(item.glow > 0.25 ? '#FFD47D' : '#3C4256');
            }
          }

          // Swirling 3D Pink Sakura Petals (mobile uses activeQualityProfile.petalCount to stay cool!)
          const activePetalCount = petalInst.count;
          const gust = Math.sin(elapsed * 0.55) * 0.25;
          const petalInOpenWorld = !isInTown0Box(playerPos.x, playerPos.z);
          const petalCenterX = petalInOpenWorld ? playerPos.x : 0;
          const petalCenterZ = petalInOpenWorld ? playerPos.z : 2;
          for (let i = 0; i < activePetalCount; i++) {
            const p = petals[i];
            p.x += (p.vx + gust + Math.sin(elapsed * 1.3 + p.phase) * 0.22) * dt;
            p.y += (p.vy + Math.cos(elapsed * 1.8 + p.phase) * 0.08) * dt;
            p.z += (p.vz + Math.cos(elapsed * 0.95 + p.phase) * 0.16) * dt;
            p.rx += dt * p.spinX;
            p.ry += dt * p.spinY;
            p.rz += dt * p.spinZ;

            if (
              p.y < playerPos.y + 0.06 ||
              Math.abs(p.x - petalCenterX) > 24 ||
              Math.abs(p.z - petalCenterZ) > 24
            ) {
              p.x = petalCenterX - 18 + Math.random() * 34;
              p.y = playerPos.y + 6.5 + Math.random() * 5.0;
              p.z = petalCenterZ - 16 + Math.random() * 32;
            }
            dummy.position.set(p.x, p.y, p.z);
            dummy.rotation.set(p.rx, p.ry, p.rz);
            dummy.scale.setScalar(p.scale);
            dummy.updateMatrix();
            petalInst.setMatrixAt(i, dummy.matrix);
          }
          petalInst.instanceMatrix.needsUpdate = true;
        }

        // 7) 48 Celebration Sparkles around Student Avatar
        let sparkDirty = false;
        for (let i = 0; i < sparkCount; i++) {
          const s = sparks[i];
          if (!s.active) continue;
          sparkDirty = true;
          s.life += dt;
          if (s.life >= s.maxLife) {
            s.active = false;
            dummy.position.set(0, -10, 0);
            dummy.scale.copy(zeroScale);
            dummy.updateMatrix();
            sparkInst.setMatrixAt(i, dummy.matrix);
            continue;
          }
          const t = s.life / s.maxLife;
          s.x += s.vx * dt;
          s.y += s.vy * (1 - t * 0.55) * dt;
          s.z += s.vz * dt;
          const sc = Math.max(0.001, s.baseScale * Math.sin(t * Math.PI));
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(s.life * 4, s.life * 3, 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          sparkInst.setMatrixAt(i, dummy.matrix);
        }
        if (sparkDirty) sparkInst.instanceMatrix.needsUpdate = true;

        // On mobile, re-bake static-architecture shadow map IMMEDIATELY whenever dirty (zero stale-shadow frames!)
        if (isMobile && renderer.shadowMap.enabled && shadowDirty) {
          renderer.shadowMap.needsUpdate = true;
          shadowDirty = false;
          shadowFrameSkip = 0;
        }

        renderer.render(scene, camera);

        // Publish lightweight read-only perf stats at ~8Hz alongside debug attributes
        if (debugAttrCooldown >= 0.11) {
          (window as unknown as { __kpRendererInfo?: Record<string, unknown> }).__kpRendererInfo = {
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            dpr: Number(renderer.getPixelRatio().toFixed(2)),
            targetFps: activeQualityProfile.targetFps,
            shadowMapSize: activeQualityProfile.shadowMapSize,
            isMobile,
            tier: activeQualityProfile.tier,
            loadedTowns: owManager?.getLoadedTowns() ?? [],
            petalCount: petalInst.count,
          };
        }
      };

      const syncPause = () => {
        if (!renderer) return;
        const isTownActive =
          activeStationRef.current === 'home' &&
          !renderPausedRef.current &&
          (typeof document === 'undefined' || !document.hidden);
        if (isTownActive) {
          handleResize();
          lastRenderedMs = 0;
          shadowDirty = true;
          renderer.setAnimationLoop(tickFrame);
        } else {
          heldKeys.clear();
          resetCanvasDrag();
          navigator.stop();
          owAutoWaypoints = [];
          renderer.setAnimationLoop(null);
        }
      };
      const onVisibilityChange = () => syncPause();
      document.addEventListener('visibilitychange', onVisibilityChange);
      cleanupListeners.push(() => document.removeEventListener('visibilitychange', onVisibilityChange));
      syncPauseRef.current = syncPause;
      syncPause();
    } catch {
      setWebglFailed(true);
    }

    return () => {
      disposed = true;
      triggerEffectRef.current = null;
      triggerWalkRef.current = null;
      triggerOwCmdRef.current = null;
      syncPauseRef.current = null;
      refreshSignsRef.current = null;
      syncDaytimeRef.current = null;
      syncTalkingNpcRef.current = null;
      syncTalkingOpenNpcRef.current = null;
      syncProStatusRef.current = null;
      syncGraphicsModeRef.current = null;
      syncOutfitRef.current = null;
      syncPlayerIdentityRef.current = null;
      syncRoomCodeRef.current = null;
      syncLeaderboardRef.current = null;
      triggerEmoteRef.current = null;
      triggerTrophyRef.current = null;
      triggerDuelOutboundRef.current = null;

      cleanupListeners.forEach((fn) => fn());
      resizeObserver?.disconnect();

      if (renderer) renderer.setAnimationLoop(null);
      if (timer) {
        timer.disconnect();
        timer.dispose();
      }

      localChatBubble?.dispose();
      localCosmetics?.dispose();
      vpnSignpost?.dispose();
      socialWorld?.dispose();
      interiorEngine?.dispose();
      jlptCampus?.dispose();
      owManager?.dispose();
      propsBundle?.dispose();
      npcsBundle?.dispose();
      toonKit.dispose();

      if (scene) {
        const geometries = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();
        const textures = new Set<THREE.Texture>(extraTextures);

        scene.traverse((obj) => {
          const mObj = obj as THREE.Mesh;
          if (mObj.geometry && typeof mObj.geometry.dispose === 'function') {
            geometries.add(mObj.geometry);
          }
          const mat = mObj.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => materials.add(m));
          } else if (mat) {
            materials.add(mat);
          }
        });

        materials.forEach((mat) => {
          const rec = mat as unknown as Record<string, unknown>;
          for (const key of Object.keys(rec)) {
            const val = rec[key];
            if (val instanceof THREE.Texture) textures.add(val);
          }
          mat.dispose();
        });
        geometries.forEach((g) => g.dispose());
        textures.forEach((t) => t.dispose());
      }

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  const ariaLabel =
    lang === 'my'
      ? 'ကျိုတိုလေ့လာရေးမြို့နှင့် ၆ မြို့ Open World ၃D မြေပုံ — လမ်းလျှောက်၍ အဆောက်အဦများနှင့် ဇာတ်ကောင်များထံ သွားရောက်ပါ'
      : 'Kyoto Study Town & 6-Town Open World 3D Map — walk around, enter multi-floor buildings, and talk with characters';

  const isTownVisible = activeStation === 'home';
  const showSunGlare = isTownVisible && !inInteriorRender && overlayLook.glareOpacity > 0.04;
  const beamAngle = overlayLook.glareXPercent > 50 ? -28 : 26;

  return (
    <div
      ref={rootWrapRef}
      data-testid="kaigo-world-3d"
      data-camera-mode="birdseye"
      data-current-town="town0"
      data-graphics-tier="high"
      data-camera-far="2400"
      data-move-basis-latched="0"
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background: `linear-gradient(180deg, ${overlayLook.skyZenith} 0%, ${overlayLook.skyMid} 44%, ${overlayLook.skyHorizon} 74%, #1A1E29 100%)`,
      }}
    >
      {webglFailed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 gap-4">
          <div className="text-center max-w-sm">
            <h2 className="font-my-display text-xl font-bold text-[#F5F2EC]">
              {lang === 'my' ? 'ကျိုတိုလေ့လာရေးမြို့' : 'Kyoto Study Town'}
            </h2>
            <p className="font-my-body text-sm text-[#A1A6B4] mt-1">
              {lang === 'my'
                ? 'လေ့ကျင့်လိုသော အဆောက်အဦကို ရွေးချယ်၍ ဝင်ရောက်ပါ'
                : 'Select a building below to step inside and start learning'}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full max-w-md">
            {BUILDING_SPECS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => (onEnterBuilding ? onEnterBuilding(b.id) : onSelectStation?.(b.id))}
                className="choice-tile px-3 py-3 text-left flex flex-col gap-1"
              >
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: b.accentHex }}
                />
                <span className="font-my-heading text-sm font-bold text-[#F5F2EC]">
                  {lang === 'my' ? b.titleMy : b.titleEn}
                </span>
                <span className="font-jp text-xs text-[#F0B44C]">{b.titleJp}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div
            ref={containerRef}
            className="absolute inset-0 w-full h-full"
            role="application"
            aria-label={ariaLabel}
          />

          {/* Volumetric Diagonal Sun Glare (outdoors only — zero CSS filter:blur for cool mobile GPUs!) */}
          {showSunGlare && (
            <div
              className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-700"
              style={{ opacity: overlayLook.glareOpacity * (isMobileClient ? 0.65 : 1) }}
              aria-hidden="true"
            >
              <div
                className={`absolute w-[24vmax] h-[96vmax] origin-top ${isMobileClient ? '' : 'sun-glare-breathe'}`}
                style={{
                  left: `${overlayLook.glareXPercent}%`,
                  top: `${overlayLook.glareYPercent - 10}%`,
                  transform: `translateX(-50%) rotate(${beamAngle}deg)`,
                  background: `radial-gradient(ellipse 50% 95% at 50% 0%, ${overlayLook.glareColor}28 0%, ${overlayLook.glareColor}0E 48%, transparent 78%)`,
                }}
              />
              {!isMobileClient && (
                <div
                  className="absolute w-[14vmax] h-[86vmax] origin-top"
                  style={{
                    left: `${overlayLook.glareXPercent + (overlayLook.glareXPercent > 50 ? -5 : 5)}%`,
                    top: `${overlayLook.glareYPercent - 8}%`,
                    transform: `translateX(-50%) rotate(${beamAngle + (beamAngle > 0 ? 12 : -12)}deg)`,
                    background: `radial-gradient(ellipse 50% 95% at 50% 0%, rgba(255,248,226,0.22) 0%, ${overlayLook.glareColor}0A 54%, transparent 78%)`,
                  }}
                />
              )}
              {!isMobileClient &&
                [1.06, 1.36, 1.62].map((s, idx) => {
                  const lx = overlayLook.glareXPercent + (50 - overlayLook.glareXPercent) * s;
                  const ly = overlayLook.glareYPercent + (50 - overlayLook.glareYPercent) * s;
                  const sz = idx === 1 ? 58 : idx === 0 ? 34 : 24;
                  const ringOpacity = idx === 1 ? 0.14 : 0.18;
                  return (
                    <div
                      key={idx}
                      className="absolute rounded-full"
                      style={{
                        left: `${lx}%`,
                        top: `${ly}%`,
                        width: `${sz}px`,
                        height: `${sz}px`,
                        marginLeft: `-${sz / 2}px`,
                        marginTop: `-${sz / 2}px`,
                        opacity: ringOpacity,
                        background: `radial-gradient(circle, transparent 58%, ${overlayLook.glareColor} 80%, rgba(255,214,232,0.85) 93%, transparent 100%)`,
                      }}
                    />
                  );
                })}
            </div>
          )}

          {/* Subtle Daytime Color Grade & Edge Vignette */}
          {isTownVisible && (
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-700"
              style={{
                background: `radial-gradient(ellipse 85% 75% at 50% 48%, transparent 56%, rgba(12, 13, 24, ${overlayLook.vignette.toFixed(2)}) 100%)`,
              }}
              aria-hidden="true"
            />
          )}

          {/* Foreground Falling Pink Sakura Petals (Desktop only — mobile uses fast 3D WebGL petals to prevent 28 DOM layers!) */}
          {isTownVisible && !inInteriorRender && !isMobileClient && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-[15]" aria-hidden="true">
              {SCREEN_SAKURA_PETALS.slice(0, 14).map((petal, idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  className="sakura-petal-overlay"
                  style={
                    {
                      left: petal.left,
                      width: `${petal.size}px`,
                      height: `${petal.size}px`,
                      animationDuration: `${petal.duration}s`,
                      animationDelay: `${petal.delay}s`,
                      opacity: petal.opacity,
                      '--sway': `${petal.sway}px`,
                    } as React.CSSProperties
                  }
                >
                  <path
                    d="M12 21 C6.5 16.5 3.5 11.2 5.2 6.4 C6.5 2.8 9.6 2.2 12 5.2 C14.4 2.2 17.5 2.8 18.8 6.4 C20.5 11.2 17.5 16.5 12 21 Z"
                    fill={petal.color}
                  />
                </svg>
              ))}
            </div>
          )}

          {/* Bird's-Eye Town 0 Floating Thumb Joystick */}
          <div ref={joyRingRef} className="joy-ring" aria-hidden="true">
            <div ref={joyKnobRef} className="joy-knob" />
          </div>

          {/* LOCKED Virtual Joystick in 1 Fixed Bottom-Left Thumb Zone (left: 18px, bottom: 96px) */}
          {isTownVisible && showLockedJoy && interactive && (
            <div
              ref={lockedJoyBaseRef}
              data-testid="locked-joystick"
              onPointerDown={handleLockedJoyDown}
              onPointerMove={handleLockedJoyMove}
              onPointerUp={handleLockedJoyEnd}
              onPointerCancel={handleLockedJoyEnd}
              onLostPointerCapture={handleLockedJoyEnd}
              aria-label={lang === 'my' ? 'လမ်းလျှောက်ရန် ဂျွိုင်းစတစ်' : 'Locked Movement Joystick'}
              style={{
                position: 'fixed',
                left: '18px',
                bottom: '96px',
                width: '116px',
                height: '116px',
                touchAction: 'none',
              }}
              className="z-30 rounded-full border-2 border-[#F0B44C]/65 bg-[#12141A]/82 sm:backdrop-blur-md shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing no-print"
            >
              {/* Subtle directional compass notches */}
              <span className="absolute top-2.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#F0B44C]/55 pointer-events-none" />
              <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#F5F2EC]/30 pointer-events-none" />
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#F5F2EC]/30 pointer-events-none" />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#F5F2EC]/30 pointer-events-none" />
              {/* Glowing Thumb Knob */}
              <div
                ref={lockedJoyKnobRef}
                className="w-12 h-12 rounded-full border-2 border-[#FFF8E8]/85 shadow-lg pointer-events-none will-change-transform"
                style={{
                  background:
                    'radial-gradient(circle at 35% 30%, #FFE09E 0%, #F0B44C 68%, #B87B1F 100%)',
                  boxShadow: '0 4px 16px rgba(240, 180, 76, 0.45)',
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default KaigoWorld3D;
