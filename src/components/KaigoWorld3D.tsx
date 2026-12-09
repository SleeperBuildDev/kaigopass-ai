import React, { useEffect, useRef, useState } from 'react';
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

export type { BuildingId, DayPeriodMode, ResolvedDayPeriod, NpcProfile, NpcDialogueLine };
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

export interface PlayerMapSnapshot {
  x: number;
  z: number;
  heading: number;
  nearbyBuilding: BuildingId | null;
}

export interface KaigoWorld3DProps {
  activeStation: WorldStation;
  lang: 'my' | 'en';
  level: number;
  litLanterns?: number;
  recommendedBuilding?: BuildingId;
  dayPeriod?: DayPeriodMode;
  activeNpcId?: string | null;
  effectSignal: WorldEffectSignal | null;
  walkCommand?: WalkTargetCommand | null;
  interactive?: boolean;
  onEnterBuilding?: (building: BuildingId) => void;
  onNearbyBuildingChange?: (building: BuildingId | null) => void;
  onPlayerMove?: (snap: PlayerMapSnapshot) => void;
  onSelectStation?: (station: WorldStation) => void;
  onDayPeriodResolved?: (p: ResolvedDayPeriod) => void;
  onTalkNpc?: (npc: NpcProfile) => void;
  onNearbyNpcChange?: (npc: NpcProfile | null) => void;
}

// ============================================================================
// Town Navigation & Collision (Maya nav.js A* + smooth per-axis sliding)
// ============================================================================
type Obstacle =
  | { type: 'box'; minX: number; maxX: number; minZ: number; maxZ: number }
  | { type: 'circle'; x: number; z: number; r: number };

const TOWN_BOUNDS = { minX: -17.0, maxX: 17.0, minZ: -13.5, maxZ: 16.0 };
const NAV_CELL = 0.48;
const PLAYER_RADIUS = 0.36;
const WALK_SPEED = 4.7;

// 6 Progress-Lit Stepping-Stone Toro Lanterns along Main Sakura Avenue curbs (zero overlap with props/NPCs!)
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
    left: `${((i * 37 + 5) % 98)}%`,
    size: 10 + (i % 5) * 2.4,
    duration: 7.4 + (i % 7) * 1.25,
    delay: -((i * 1.37) % 12),
    sway: 36 + (i % 6) * 18,
    color: colors[i % colors.length],
    opacity: 0.72 + (i % 3) * 0.1,
  };
});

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
      heading = h;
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
        heading += diff * (1 - Math.exp(-dt * 14));
      }

      return speed;
    },
  };
}

// ============================================================================
// Procedural Textures & Petal Geometry Helpers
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
  // Authentic notched heart-shaped sakura blossom petal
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

function clampLit(litLanterns: number | undefined, level: number): number {
  const raw = typeof litLanterns === 'number' && Number.isFinite(litLanterns) ? litLanterns : level;
  return Math.min(6, Math.max(1, Math.round(raw)));
}

// ============================================================================
// Main Walkable 3D Kyoto Study Town Component
// ============================================================================
export function KaigoWorld3D({
  activeStation,
  lang,
  level,
  litLanterns,
  recommendedBuilding = 'exam',
  dayPeriod = 'auto',
  activeNpcId = null,
  effectSignal,
  walkCommand,
  interactive = true,
  onEnterBuilding,
  onNearbyBuildingChange,
  onPlayerMove,
  onSelectStation,
  onDayPeriodResolved,
  onTalkNpc,
  onNearbyNpcChange,
}: KaigoWorld3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const joyRingRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);

  const activeStationRef = useRef<WorldStation>(activeStation);
  const langRef = useRef<'my' | 'en'>(lang);
  const interactiveRef = useRef<boolean>(interactive);
  const litLanternsRef = useRef<number>(clampLit(litLanterns, level));
  const recommendedRef = useRef<BuildingId>(recommendedBuilding);
  const dayPeriodRef = useRef<DayPeriodMode>(dayPeriod);
  const activeNpcIdRef = useRef<string | null>(activeNpcId);

  const onEnterRef = useRef<typeof onEnterBuilding>(onEnterBuilding);
  const onNearbyRef = useRef<typeof onNearbyBuildingChange>(onNearbyBuildingChange);
  const onMoveRef = useRef<typeof onPlayerMove>(onPlayerMove);
  const onSelectRef = useRef<typeof onSelectStation>(onSelectStation);
  const onPeriodResolvedRef = useRef<typeof onDayPeriodResolved>(onDayPeriodResolved);
  const onTalkNpcRef = useRef<typeof onTalkNpc>(onTalkNpc);
  const onNearbyNpcRef = useRef<typeof onNearbyNpcChange>(onNearbyNpcChange);

  const lastEffectSeqRef = useRef<number>(-1);
  const lastWalkSeqRef = useRef<number>(-1);
  const triggerEffectRef = useRef<((type: WorldEffectSignal['type']) => void) | null>(null);
  const triggerWalkRef = useRef<((cmd: WalkTargetCommand) => void) | null>(null);
  const syncPauseRef = useRef<(() => void) | null>(null);
  const refreshSignsRef = useRef<(() => void) | null>(null);
  const syncDaytimeRef = useRef<(() => void) | null>(null);
  const syncTalkingNpcRef = useRef<((id: string | null) => void) | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [overlayLook, setOverlayLook] = useState<DaytimePalette>(() => getPaletteForMode(dayPeriod));

  useEffect(() => {
    activeStationRef.current = activeStation;
    syncPauseRef.current?.();
  }, [activeStation]);

  useEffect(() => {
    langRef.current = lang;
    refreshSignsRef.current?.();
  }, [lang]);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    litLanternsRef.current = clampLit(litLanterns, level);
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
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let timer: THREE.Timer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let propsBundle: TownPropsBundle | null = null;
    let npcsBundle: TownNpcsBundle | null = null;
    let disposed = false;

    const cleanupListeners: Array<() => void> = [];
    const extraTextures: THREE.Texture[] = [];
    const toonKit = createToonKit();

    try {
      const initW = Math.max(container.clientWidth, 320);
      const initH = Math.max(container.clientHeight, 320);
      const initDpr = Math.min(window.devicePixelRatio || 1, 2.25);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(initDpr);
      renderer.setSize(initW, initH, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      toonKit.setOutlineResolution(initW * initDpr, initH * initDpr);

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
      let lastEmittedPeriod: ResolvedDayPeriod | null = null;
      let clockRecheckTimer = 30;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(currentPalette.fogColor);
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
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -22;
      sun.shadow.camera.right = 22;
      sun.shadow.camera.top = 24;
      sun.shadow.camera.bottom = -22;
      sun.shadow.camera.near = 2.0;
      sun.shadow.camera.far = 72;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.04;
      scene.add(hemi, sun, sun.target);

      const backdrop = createTwilightBackdrop();
      scene.add(backdrop.group);
      extraTextures.push(...backdrop.textures);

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
        // Painterly soft moss/meadow dapple tiles (tinted cleanly by daytime.groundTint!)
        for (let i = 0; i < 420; i++) {
          const sx = ((i * 73) % 256);
          const sy = ((i * 139) % 256);
          const sw = 4 + (i % 7);
          const sh = 3 + (i % 5);
          gCtx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 238, 0.14)' : 'rgba(18, 42, 32, 0.12)';
          gCtx.fillRect(sx, sy, sw, sh);
        }
        // Subtle tiny fallen sakura petals & grass tufts on the lawn
        for (let i = 0; i < 42; i++) {
          const px = ((i * 97 + 19) % 252);
          const py = ((i * 163 + 41) % 252);
          gCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 206, 224, 0.32)' : 'rgba(220, 245, 210, 0.22)';
          gCtx.fillRect(px, py, 3, 2);
        }
      }
      const grassTex = new THREE.CanvasTexture(grassCanvas);
      grassTex.colorSpace = THREE.SRGBColorSpace;
      grassTex.wrapS = THREE.RepeatWrapping;
      grassTex.wrapT = THREE.RepeatWrapping;
      grassTex.repeat.set(20, 20);
      grassTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      extraTextures.push(grassTex);

      const groundMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(currentPalette.groundTint),
        map: grassTex,
        gradientMap: toonKit.gradientTex,
      });
      const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.set(0, -0.02, 2);
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);

      // Separate FLAT floor geometry (outline: false -> ZERO back-face Z-fighting on mobile GPUs!)
      const townFlat = new VoxelBuilder();
      const townStatic = new VoxelBuilder();
      const townGlow = new VoxelBuilder();

      // Helper for non-overlapping orthogonal stone streets (flanking curbs NEVER overlap under cobbles!)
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
          // Flanking stone curbs left & right (completely disjoint from inner cobbles!)
          townFlat.box(x0 - curbW * 0.5, 0.014, cz, curbW, 0.028, d, KYOTO.stoneLight);
          townFlat.box(x1 + curbW * 0.5, 0.014, cz, curbW, 0.028, d, KYOTO.stoneLight);
        } else {
          // Flanking stone curbs north & south
          townFlat.box(cx, 0.014, z0 - curbW * 0.5, w, 0.028, curbW, KYOTO.stoneLight);
          townFlat.box(cx, 0.014, z1 + curbW * 0.5, w, 0.028, curbW, KYOTO.stoneLight);
        }
        // Dark-stone mortar bedding beneath cobble courses so crisp dark joints show instead of grass slivers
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

      // A) Disjoint Main North-South Sakura Avenue Segments (ZERO overlap with Plaza or Cross Streets!)
      addOrthogonalRoad(-1.6, -7.55, 1.6, -0.92, 'z', 10);  // Exam Hall front straight to Sakura Plaza north edge
      addOrthogonalRoad(-1.6, 5.92, 1.6, 10.2, 'z', 34);    // Sakura Plaza south edge to South Cross Street north edge
      addOrthogonalRoad(-1.6, 12.8, 1.6, 20.4, 'z', 48);    // South Cross Street south edge through Gate Pillars into meadow
      // B) Disjoint North Cross Street (split cleanly left & right of Sakura Plaza!)
      addOrthogonalRoad(-14.2, 1.1, -3.42, 3.9, 'x', 60);
      addOrthogonalRoad(3.42, 1.1, 14.2, 3.9, 'x', 85);
      // C) Unbroken South Cross Street (Main Ave stops cleanly at z=10.2 and resumes at z=12.8!)
      addOrthogonalRoad(-14.2, 10.2, 14.2, 12.8, 'x', 110);

      // D) 4 Dedicated Side Building Entry Aprons (flush with cross street edge — ZERO overlap!)
      addOrthogonalRoad(-11.8, -1.05, -9.4, 1.08, 'z', 165);    // Keigo Dojo apron
      addOrthogonalRoad(9.4, -1.05, 11.8, 1.08, 'z', 180);      // Kanji Library apron
      addOrthogonalRoad(-11.6, 8.65, -9.2, 10.18, 'z', 195);    // Career Office apron
      addOrthogonalRoad(9.2, 8.65, 11.6, 10.18, 'z', 210);      // Tokyo Ticket Gate apron

      // E) Central Sakura Welcome Plaza (0, 0, 2.5) — Cleanly Stepped Inlaid Mosaic (NO outlines -> ZERO Z-fighting!)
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

      // F) Northern & Southern Vermilion Kyoto Torii Gates framing Main Sakura Avenue!
      const addVermilionTorii = (tz: number, scale = 1.0) => {
        for (const sx of [-2.25 * scale, 2.25 * scale]) {
          townStatic.cyl(sx, 0, 0.58 * scale, tz, 0.32 * scale, KYOTO.charred, 8, 0.26 * scale);
          townStatic.cyl(sx, 0.52 * scale, 5.0 * scale, tz, 0.22 * scale, KYOTO.vermilion, 10, 0.19 * scale);
        }
        townStatic.box(0, 4.05 * scale, tz, 6.1 * scale, 0.28 * scale, 0.24 * scale, KYOTO.vermilion);
        townStatic.box(0, 5.0 * scale, tz, 6.7 * scale, 0.26 * scale, 0.4 * scale, KYOTO.vermilion);
        townStatic.box(0, 5.26 * scale, tz, 7.25 * scale, 0.26 * scale, 0.54 * scale, KYOTO.charred);
        townStatic.box(-3.6 * scale, 5.44 * scale, tz, 0.44 * scale, 0.22 * scale, 0.56 * scale, KYOTO.charred);
        townStatic.box(3.6 * scale, 5.44 * scale, tz, 0.44 * scale, 0.22 * scale, 0.56 * scale, KYOTO.charred);
        townStatic.box(0, 4.55 * scale, tz, 0.62 * scale, 0.78 * scale, 0.18 * scale, KYOTO.gold);
        townStatic.box(0, 4.55 * scale, tz, 0.46 * scale, 0.62 * scale, 0.22 * scale, KYOTO.charred);
      };
      addVermilionTorii(-14.6, 1.04); // Northern shrine gate framing Mt. Fuji behind Exam Hall (Southern Torii lives in kaigoProps)

      // G) 6 Progress-Lit Stepping-Stone Toro Lantern Bodies along Main Sakura Avenue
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
      scene.add(townFlatMesh);

      const townStaticMesh = townStatic.mesh(toonKit, { outline: true, px: 1.4 });
      townStaticMesh.castShadow = true;
      townStaticMesh.receiveShadow = true;
      scene.add(townStaticMesh);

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
      // 3. Build 5 Walk-In Buildings + 90+ Village Props + 7 Talkable NPCs
      // ------------------------------------------------------------------
      const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const builtBuildings: BuiltBuilding[] = buildTownBuildings(toonKit, townGlow, langRef.current);
      const buildingTapTargets: THREE.Object3D[] = [];
      for (const b of builtBuildings) {
        b.signTexture.anisotropy = maxAniso;
        enableSolidShadows(b.group);
        scene.add(b.group);
        buildingTapTargets.push(b.hitMesh, b.padDisc);
      }

      // Single merged warm shoji/lantern glow mesh (modulated smoothly by daytime.windows!)
      const townGlowMesh = townGlow.mesh(toonKit, { outline: false, unlit: true });
      const townWindowMat = toonKit.glowMat;
      townWindowMat.transparent = true;
      scene.add(townGlowMesh);

      // 180+ Rich Japanese Village Props (Koi pond, bridge, bamboo tea garden, stalls, vending machines, southern meadow, sparrows!)
      propsBundle = buildTownProps(toonKit, playBirdChirp);
      enableSolidShadows(propsBundle.group);
      scene.add(propsBundle.group);

      // 7 Talkable Animated Blocky 3D NPCs (Sensei Sato, Ko Aung, Chef Takahashi, Ma Hnin, Tanaka, Obaa Yuki, Mochi Shiba!)
      npcsBundle = buildTownNpcs(toonKit);
      enableSolidShadows(npcsBundle.group);
      scene.add(npcsBundle.group);
      syncTalkingNpcRef.current = (id) => {
        npcsBundle?.setTalkingNpc(id);
      };
      if (activeNpcIdRef.current) {
        npcsBundle.setTalkingNpc(activeNpcIdRef.current);
      }

      // Refresh Burmese/English wooden signboards once WOFF2 fonts load
      const refreshSigns = () => {
        for (const b of builtBuildings) {
          drawBuildingSignCanvas(b.signCanvas, b.spec, langRef.current);
          b.signTexture.needsUpdate = true;
        }
      };
      refreshSignsRef.current = refreshSigns;
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (!disposed) refreshSigns();
        });
      }

      // ------------------------------------------------------------------
      // 4. Dynamic 6 Toro Lantern Flames, Halos & Warm Ground Light Pools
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
        scene?.add(core);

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
        scene?.add(haloSprite);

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
        scene?.add(pool);

        return { coreMat, haloMat, haloSprite, poolMat, glow: initLit };
      });

      // ------------------------------------------------------------------
      // 5. Bobbing Golden 3D Quest Beacon + Tap-to-Walk Target Ring
      // ------------------------------------------------------------------
      const questVox = new VoxelBuilder();
      questVox.box(0, 0.34, 0, 0.24, 0.36, 0.24, KYOTO.gold);
      questVox.box(0, 0.08, 0, 0.54, 0.18, 0.26, KYOTO.gold);
      questVox.box(0, -0.09, 0, 0.32, 0.16, 0.22, '#FFE092');
      questVox.box(0, -0.22, 0, 0.14, 0.12, 0.16, '#FFF1C2');
      const questBeacon = questVox.mesh(toonKit, { outline: true, px: 1.8 });
      questBeacon.raycast = () => {};
      scene.add(questBeacon);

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
      scene.add(tapRing);
      let tapRingLife = 0;

      // ------------------------------------------------------------------
      // 6. Playable Student Trainee Avatar + Unified Obstacle Navigation
      // ------------------------------------------------------------------
      const avatar = createStudentAvatar(toonKit);
      enableSolidShadows(avatar.root);
      scene.add(avatar.root);

      const obstacles: Obstacle[] = [
        // 5 building collision boxes
        ...BUILDING_SPECS.map<Obstacle>((b) => ({
          type: 'box',
          minX: b.x - b.halfW - 0.12,
          maxX: b.x + b.halfW + 0.12,
          minZ: b.z - b.halfD - 0.12,
          maxZ: b.z + b.halfD + 0.12,
        })),
        // 6 Toro lantern posts along Main Avenue
        ...TORO_LANTERN_POSITIONS.map<Obstacle>(([lx, lz]) => ({ type: 'circle', x: lx, z: lz, r: 0.32 })),
        // All 180 village prop colliders (pond, stalls, vending machines, trees, Southern Torii, bus stop, bikes!)
        ...propsBundle.colliders.map<Obstacle>((c) => ({
          type: 'box',
          minX: c.x0,
          maxX: c.x1,
          minZ: c.z0,
          maxZ: c.z1,
        })),
      ];

      // Spawn right on Sakura Mosaic Plaza at (0, 3.2) — clear unobstructed walking in every direction!
      const navigator = createTownNavigator(obstacles, 0, 3.2);
      avatar.root.position.set(navigator.pos.x, 0, navigator.pos.y);
      avatar.root.rotation.y = navigator.heading;

      // ------------------------------------------------------------------
      // 7. 260 Lush Swirling 3D Pink Sakura Petals + 48 Celebration Sparkles
      // ------------------------------------------------------------------
      const petalCount = 260;
      const petalGeo = createSakuraPetalGeometry();
      const petalMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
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
          s.x = navigator.pos.x + Math.cos(ang) * 0.2;
          s.y = 0.95 + Math.random() * 0.4;
          s.z = navigator.pos.y + Math.sin(ang) * 0.2;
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

      // ------------------------------------------------------------------
      // 8. Apply 4-Cycle Daytime Palette smoothly to entire 3D Scene
      // ------------------------------------------------------------------
      const applyDaytimeToScene = (p: DaytimePalette, elapsed: number) => {
        if (!scene || !renderer) return;
        renderer.toneMappingExposure = p.exposure;
        scene.background = new THREE.Color(p.fogColor);
        sceneFog.color.set(p.fogColor);
        sceneFog.density = p.fogDensity;

        sun.color.set(p.sunColor);
        sun.intensity = p.sunIntensity;
        sun.position.set(...p.sunDir).normalize().multiplyScalar(28);

        hemi.color.set(p.hemiSky);
        hemi.groundColor.set(p.hemiGround);
        hemi.intensity = p.hemiIntensity;

        groundMat.color.set(p.groundTint);

        backdrop.skyMat.uniforms.uZenith.value.set(p.skyZenith);
        backdrop.skyMat.uniforms.uMid.value.set(p.skyMid);
        backdrop.skyMat.uniforms.uHorizon.value.set(p.skyHorizon);
        backdrop.skyMat.uniforms.uAmber.value.set(p.skyGlow);
        backdrop.skyMat.uniforms.uBelow.value.set(p.skyBelow);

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

        backdrop.moonGroup.visible = p.moon > 0.02;
        backdrop.moonDiscMat.opacity = p.moon;
        backdrop.moonHaloMat.opacity = p.moon * (0.82 + Math.sin(elapsed * 0.7) * 0.06);

        // Position sun disc harmoniously in northern sky (east in morning, left-high in afternoon, west-low in evening)
        const sunX = (p.glareXPercent - 50) * 0.56;
        const sunY = p.period === 'afternoon' ? 14.5 : p.period === 'morning' ? 11.2 : 9.4;
        backdrop.sunGroup.position.set(sunX, sunY, -56);
        backdrop.sunGroup.visible = p.sunDisc > 0.02;
        backdrop.sunDiscMat.opacity = p.sunDisc;
        backdrop.sunHaloMat.opacity = p.sunDisc * (0.84 + Math.sin(elapsed * 0.9) * 0.06);

        // Warm building shoji glow intensifies naturally at sunset & night, subtle warm interior by day
        townWindowMat.opacity = 0.52 + p.windows * 0.48;
      };

      const syncDaytimeTarget = () => {
        targetPalette = getPaletteForMode(dayPeriodRef.current);
        setOverlayLook(targetPalette);
        if (targetPalette.period !== lastEmittedPeriod) {
          lastEmittedPeriod = targetPalette.period;
          onPeriodResolvedRef.current?.(targetPalette.period);
        }
      };
      syncDaytimeRef.current = syncDaytimeTarget;
      syncDaytimeTarget();
      applyDaytimeToScene(currentPalette, 0);

      // ------------------------------------------------------------------
      // 9. Responsive Kyoto Diorama Follow Camera (Desktop & Mobile Retina HD!)
      //    near=1.2 gives mobile GPUs 6x higher Z-buffer precision (ZERO Z-fighting!)
      // ------------------------------------------------------------------
      const initPortrait = initW / initH < 1;
      const camera = new THREE.PerspectiveCamera(initPortrait ? 43 : 47, initW / initH, 1.2, 160);
      const camCurPos = new THREE.Vector3();
      const camCurLook = new THREE.Vector3();
      const camDesPos = new THREE.Vector3();
      const camDesLook = new THREE.Vector3();

      const computeFollowCamera = (snapInstant: boolean) => {
        const aspect = camera.aspect;
        const portrait = aspect < 1;
        const desiredFov = portrait ? 43 : 47;
        if (Math.abs(camera.fov - desiredFov) > 0.1) {
          camera.fov = desiredFov;
          camera.updateProjectionMatrix();
        }

        const tiltRad = THREE.MathUtils.degToRad(portrait ? 22.5 : 18.2);
        const targetWidth = portrait ? 10.8 : 20.6;
        const vfov = THREE.MathUtils.degToRad(camera.fov);
        const hfov = 2 * Math.atan(Math.tan(vfov * 0.5) * aspect);
        const distW = (targetWidth * 0.5) / Math.tan(hfov * 0.5);
        const distH = ((portrait ? 12.8 : 11.6) * 0.5) / Math.tan(vfov * 0.5);
        const dist = portrait ? Math.max(distW, distH) : Math.max(16.0, Math.min(distW, 18.6));

        const leadX = THREE.MathUtils.clamp(navigator.vel.x * 0.28, -1.1, 1.1);
        const leadZ = THREE.MathUtils.clamp(navigator.vel.y * 0.26, -1.1, 1.1);

        camDesLook.set(
          THREE.MathUtils.clamp(navigator.pos.x + leadX, -10.8, 10.8),
          portrait ? 1.25 : 1.72,
          THREE.MathUtils.clamp(navigator.pos.y + leadZ - (portrait ? 1.45 : 2.1), -8.6, 11.2),
        );
        camDesPos.set(
          camDesLook.x,
          camDesLook.y + Math.sin(tiltRad) * dist,
          camDesLook.z + Math.cos(tiltRad) * dist,
        );

        if (snapInstant) {
          camCurPos.copy(camDesPos);
          camCurLook.copy(camDesLook);
          camera.position.copy(camCurPos);
          camera.lookAt(camCurLook);
        }
      };
      computeFollowCamera(true);

      // ------------------------------------------------------------------
      // 10. Silky Mobile Floating Joystick + Tap NPC/Building/Ground + WASD
      // ------------------------------------------------------------------
      const touchStick = new THREE.Vector2();
      const keyStick = new THREE.Vector2();
      const combinedStick = new THREE.Vector2();
      const heldKeys = new Set<string>();
      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const npcPosVec = new THREE.Vector3();

      let activePointerId: number | null = null;
      let startX = 0;
      let startY = 0;
      let startTime = 0;
      let isDragging = false;
      const JOY_RADIUS = 56;

      let currentNearbyBuilding: BuildingId | null = null;
      let currentNearbyNpcId: string | null = null;
      let currentNearbyNpcProfile: NpcProfile | null = null;

      const enterBuilding = (id: BuildingId) => {
        if (onEnterRef.current) {
          onEnterRef.current(id);
        } else {
          onSelectRef.current?.(id);
        }
      };

      const walkToBuilding = (id: BuildingId, autoEnter: boolean) => {
        const spec = BUILDING_SPECS.find((b) => b.id === id);
        if (!spec) return;
        tapRing.position.set(spec.padX, 0.045, spec.padZ);
        tapRingLife = 1.0;
        navigator.goTo(spec.padX, spec.padZ, (arrived) => {
          if (arrived) {
            navigator.heading = Math.PI; // face north into building doorway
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

        // Stand politely 1.65m in front of the NPC along the vector toward the player
        const dx = navigator.pos.x - npcPosVec.x;
        const dz = navigator.pos.y - npcPosVec.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = 1.65;

        if (dist <= 2.15) {
          navigator.stop();
          navigator.heading = Math.atan2(npcPosVec.x - navigator.pos.x, npcPosVec.z - navigator.pos.y);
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
              navigator.heading = Math.atan2(npcPosVec.x - navigator.pos.x, npcPosVec.z - navigator.pos.y);
            }
            npcsBundle.setTalkingNpc(npcId);
            onTalkNpcRef.current?.(profile);
          }
        });
      };

      const hideJoystick = () => {
        activePointerId = null;
        isDragging = false;
        touchStick.set(0, 0);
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

        // 1) Check NPC tap hits first!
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

        // 2) Check Building / Doorway Pad tap hits second!
        const bHits = raycaster.intersectObjects(buildingTapTargets, false);
        for (const hit of bHits) {
          const bId = hit.object.userData?.buildingId as BuildingId | undefined;
          if (bId) {
            walkToBuilding(bId, true);
            return;
          }
        }

        // 3) Ground tap -> place golden target ring and walk there smoothly via A*
        const groundHits = raycaster.intersectObject(groundMesh, false);
        if (groundHits.length > 0) {
          const pt = groundHits[0].point;
          const tx = THREE.MathUtils.clamp(pt.x, TOWN_BOUNDS.minX + 0.4, TOWN_BOUNDS.maxX - 0.4);
          const tz = THREE.MathUtils.clamp(pt.z, TOWN_BOUNDS.minZ + 0.4, TOWN_BOUNDS.maxZ - 0.4);
          tapRing.position.set(tx, 0.045, tz);
          tapRingLife = 1.0;
          navigator.goTo(tx, tz);
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        if (!interactiveRef.current || activeStationRef.current !== 'home') return;
        if (activePointerId !== null) return;
        activePointerId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic event rejection
        }
        startX = e.clientX;
        startY = e.clientY;
        startTime = e.timeStamp;
        isDragging = false;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerId !== activePointerId) return;
        if (activeStationRef.current !== 'home') {
          hideJoystick();
          return;
        }
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const len = Math.hypot(dx, dy);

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
          touchStick.set(dx / JOY_RADIUS, -dy / JOY_RADIUS);
          if (touchStick.length() > 1) touchStick.normalize();
          if (touchStick.length() < 0.12) touchStick.set(0, 0);
        }
      };

      const onPointerEnd = (e: PointerEvent) => {
        if (e.pointerId !== activePointerId) return;
        const wasTap = !isDragging && e.timeStamp - startTime < 320;
        const tapX = e.clientX;
        const tapY = e.clientY;
        hideJoystick();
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
      canvas.addEventListener('touchmove', onTouchMovePrevent, { passive: false });
      canvas.addEventListener('contextmenu', onContextMenu);
      cleanupListeners.push(() => {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerEnd);
        canvas.removeEventListener('pointercancel', onPointerEnd);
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

        if (MOVE_KEYS[e.code]) {
          heldKeys.add(e.code);
          e.preventDefault();
          return;
        }
        if (e.repeat) return;
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
          if (targetEl?.closest?.('button, a')) return;
          if (currentNearbyBuilding) {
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
        hideJoystick();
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
      // 11. ResizeObserver (syncs camera aspect + screen-space outline px)
      // ------------------------------------------------------------------
      const handleResize = () => {
        if (!renderer || !container) return;
        const nextW = Math.max(container.clientWidth, 240);
        const nextH = Math.max(container.clientHeight, 180);
        const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(dpr);
        renderer.setSize(nextW, nextH, false);
        toonKit.setOutlineResolution(nextW * dpr, nextH * dpr);
      };

      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
      window.addEventListener('resize', handleResize, { passive: true });
      cleanupListeners.push(() => window.removeEventListener('resize', handleResize));

      // ------------------------------------------------------------------
      // 12. Battery-Safe Animation Loop (THREE.Timer, pauses inside buildings)
      // ------------------------------------------------------------------
      timer = new THREE.Timer();
      timer.connect(document);

      let lastReportedX = Number.NaN;
      let lastReportedZ = Number.NaN;
      let lastReportedHeading = Number.NaN;
      let moveEmitCooldown = 0;
      let stepDistAccum = 0;
      let stepFoot: 'L' | 'R' = 'L';

      const tickFrame = (timestamp: number) => {
        if (!timer || !renderer || !scene) return;
        timer.update(timestamp);
        const dt = Math.min(Math.max(timer.getDelta(), 0.001), 0.05);
        const elapsed = timer.getElapsed();

        // 1) Smooth 4-Cycle Daytime Interpolation & Clock Auto-Refresh
        clockRecheckTimer -= dt;
        if (clockRecheckTimer <= 0) {
          clockRecheckTimer = 30;
          if (dayPeriodRef.current === 'auto') {
            syncDaytimeTarget();
          }
        }
        const dayBlend = 1 - Math.exp(-dt * 2.4);
        currentPalette = blendPalettes(currentPalette, targetPalette, dayBlend, targetPalette.period);
        applyDaytimeToScene(currentPalette, elapsed);

        // 2) Combine keyboard + floating touch joystick input
        keyStick.set(0, 0);
        heldKeys.forEach((code) => {
          const v = MOVE_KEYS[code];
          if (v) {
            keyStick.x += v[0];
            keyStick.y += v[1];
          }
        });
        if (keyStick.lengthSq() > 0) {
          combinedStick.copy(keyStick).normalize();
        } else {
          combinedStick.copy(touchStick);
        }

        // 3) Update student trainee movement & walk animation + rhythmic cobblestone footsteps
        const spd = navigator.update(dt, combinedStick.lengthSq() > 0.001 ? combinedStick : null);
        avatar.root.position.set(navigator.pos.x, 0, navigator.pos.y);
        avatar.root.rotation.y = navigator.heading;
        avatar.update(dt, spd, elapsed);
        if (spd > 0.28) {
          stepDistAccum += spd * dt;
          if (stepDistAccum >= 0.88) {
            stepDistAccum = 0;
            stepFoot = stepFoot === 'L' ? 'R' : 'L';
            playStep(stepFoot);
          }
        } else {
          stepDistAccum = 0.45;
        }

        // 4) Update 90+ Village Props (swimming Koi, steam, bamboo sway, butterflies, road sparrows, lamps)
        propsBundle?.update(dt, elapsed, navigator.pos.x, navigator.pos.y, currentPalette.lamps);

        // 5) Update 7 Talkable 3D NPCs & detect nearby NPC within 2.3m
        npcsBundle?.update(dt, elapsed, navigator.pos.x, navigator.pos.y);
        const nearNpc = npcsBundle?.findNearbyNpc(navigator.pos.x, navigator.pos.y, 2.35) ?? null;
        const nearNpcId = nearNpc?.id ?? null;
        if (nearNpcId !== currentNearbyNpcId) {
          currentNearbyNpcId = nearNpcId;
          currentNearbyNpcProfile = nearNpc;
          onNearbyNpcRef.current?.(nearNpc);
        }

        // 6) Check proximity to all 5 building doorway pads
        let nearestBuilding: BuildingId | null = null;
        let nearestDist = 2.15;
        for (let i = 0; i < BUILDING_SPECS.length; i++) {
          const b = BUILDING_SPECS[i];
          const d = Math.hypot(navigator.pos.x - b.padX, navigator.pos.y - b.padZ);
          if (d < nearestDist) {
            nearestDist = d;
            nearestBuilding = b.id;
          }
        }
        if (nearestBuilding !== currentNearbyBuilding) {
          currentNearbyBuilding = nearestBuilding;
          onNearbyRef.current?.(nearestBuilding);
        }

        // Throttled Minimap snapshot
        moveEmitCooldown -= dt;
        const moved =
          Math.abs(navigator.pos.x - lastReportedX) > 0.04 ||
          Math.abs(navigator.pos.y - lastReportedZ) > 0.04 ||
          Math.abs(navigator.heading - lastReportedHeading) > 0.06;
        if (moveEmitCooldown <= 0 && (moved || Number.isNaN(lastReportedX))) {
          moveEmitCooldown = 0.06;
          lastReportedX = navigator.pos.x;
          lastReportedZ = navigator.pos.y;
          lastReportedHeading = navigator.heading;
          onMoveRef.current?.({
            x: navigator.pos.x,
            z: navigator.pos.y,
            heading: navigator.heading,
            nearbyBuilding: currentNearbyBuilding,
          });
        }

        // 7) Smooth Diorama Follow Camera
        computeFollowCamera(false);
        const camK = 1 - Math.exp(-dt * 6.0);
        camCurPos.lerp(camDesPos, camK);
        camCurLook.lerp(camDesLook, camK);
        camera.position.copy(camCurPos);
        camera.lookAt(camCurLook);

        // 8) Animate Sky Drift, Twinkling Night Stars, Doorway Pads & Quest Beacon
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

        // 9) Progress-Lit 6 Toro Stepping-Stone Lanterns (brightest in evening & night!)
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

        // 10) 260 Lush Swirling 3D Pink Sakura Petals across the whole village
        const gust = Math.sin(elapsed * 0.55) * 0.25;
        for (let i = 0; i < petalCount; i++) {
          const p = petals[i];
          p.x += (p.vx + gust + Math.sin(elapsed * 1.3 + p.phase) * 0.22) * dt;
          p.y += (p.vy + Math.cos(elapsed * 1.8 + p.phase) * 0.08) * dt;
          p.z += (p.vz + Math.cos(elapsed * 0.95 + p.phase) * 0.16) * dt;
          p.rx += dt * p.spinX;
          p.ry += dt * p.spinY;
          p.rz += dt * p.spinZ;

          if (p.y < 0.06 || p.x > 19) {
            p.x = -19 + Math.random() * 28;
            p.y = 6.5 + Math.random() * 5.0;
            p.z = -14 + Math.random() * 30;
          }
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx, p.ry, p.rz);
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          petalInst.setMatrixAt(i, dummy.matrix);
        }
        petalInst.instanceMatrix.needsUpdate = true;

        // 11) 48 Celebration Sparkles around Student Avatar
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

        renderer.render(scene, camera);
      };

      const syncPause = () => {
        if (!renderer) return;
        const isTownActive = activeStationRef.current === 'home';
        if (isTownActive) {
          handleResize();
          renderer.setAnimationLoop(tickFrame);
        } else {
          heldKeys.clear();
          hideJoystick();
          navigator.stop();
          renderer.setAnimationLoop(null);
        }
      };
      syncPauseRef.current = syncPause;
      syncPause();
    } catch {
      setWebglFailed(true);
    }

    return () => {
      disposed = true;
      triggerEffectRef.current = null;
      triggerWalkRef.current = null;
      syncPauseRef.current = null;
      refreshSignsRef.current = null;
      syncDaytimeRef.current = null;
      syncTalkingNpcRef.current = null;

      cleanupListeners.forEach((fn) => fn());
      resizeObserver?.disconnect();

      if (renderer) renderer.setAnimationLoop(null);
      if (timer) {
        timer.disconnect();
        timer.dispose();
      }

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
      ? 'ကျိုတိုလေ့လာရေးမြို့ ၃D မြေပုံ — လမ်းလျှောက်၍ အဆောက်အဦများနှင့် ဇာတ်ကောင်များထံ သွားရောက်ပါ'
      : 'Kyoto Study Town 3D Walkable Map — walk around, talk with characters, and enter buildings';

  const isTownVisible = activeStation === 'home';
  const showSunGlare = isTownVisible && overlayLook.glareOpacity > 0.04;
  const beamAngle = overlayLook.glareXPercent > 50 ? -28 : 26;

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background: `linear-gradient(180deg, ${overlayLook.skyZenith} 0%, ${overlayLook.skyMid} 44%, ${overlayLook.skyHorizon} 74%, #1A1E29 100%)`,
      }}
    >
      {webglFailed ? (
        /* Graceful no-GPU interactive Kyoto Town fallback (zero emojis!) */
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

          {/* True Diagonal Optical Sun Glare: Soft Volumetric Golden Sunbeams + Lower-Opposite Quadrant Lens Bokeh (ZERO second sun!) */}
          {showSunGlare && (
            <div
              className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-700"
              style={{ opacity: overlayLook.glareOpacity }}
              aria-hidden="true"
            >
              {/* Volumetric diagonal golden sunbeams radiating cleanly from the single 3D sky sun */}
              <div
                className="absolute w-[18vmax] h-[96vmax] origin-top sun-glare-breathe"
                style={{
                  left: `${overlayLook.glareXPercent}%`,
                  top: `${overlayLook.glareYPercent - 10}%`,
                  transform: `translateX(-50%) rotate(${beamAngle}deg)`,
                  background: `linear-gradient(180deg, ${overlayLook.glareColor}2A 0%, ${overlayLook.glareColor}0E 48%, transparent 100%)`,
                  filter: 'blur(18px)',
                  mixBlendMode: 'screen',
                }}
              />
              <div
                className="absolute w-[10vmax] h-[86vmax] origin-top"
                style={{
                  left: `${overlayLook.glareXPercent + (overlayLook.glareXPercent > 50 ? -5 : 5)}%`,
                  top: `${overlayLook.glareYPercent - 8}%`,
                  transform: `translateX(-50%) rotate(${beamAngle + (beamAngle > 0 ? 12 : -12)}deg)`,
                  background: `linear-gradient(180deg, rgba(255,248,226,0.2) 0%, ${overlayLook.glareColor}08 58%, transparent 100%)`,
                  filter: 'blur(14px)',
                  mixBlendMode: 'screen',
                }}
              />
              {/* True cinema lens-axis optical flare ghosts (in center & lower-opposite quadrant, far from sun disc!) */}
              {[1.06, 1.36, 1.62].map((s, idx) => {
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
                      mixBlendMode: 'screen',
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

          {/* Lush Foreground Falling Pink Sakura Petals drifting gently across the whole screen */}
          {isTownVisible && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-[15]" aria-hidden="true">
              {SCREEN_SAKURA_PETALS.map((petal, idx) => (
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

          {/* Floating Thumb Joystick (appears wherever user drags on canvas) */}
          <div ref={joyRingRef} className="joy-ring" aria-hidden="true">
            <div ref={joyKnobRef} className="joy-knob" />
          </div>
        </>
      )}
    </div>
  );
}

export default KaigoWorld3D;
