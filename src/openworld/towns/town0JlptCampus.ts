// Expanded Town 0 — Japanese Work-Visa University Campus (JLPT N5–N1)
// 5 Unique, Iconic, Enterable 3D JLPT Buildings + West Academic & East Career Wings + Grand Northern Promenade
// Strictly layered horizontal surfaces (y = 0.01 / 0.02 / 0.03) — ZERO Z-fighting!
// Strictly contained inside x: -20.6..+20.6, z: -20.6..+20.4 — ZERO overlap with existing Town 0 structures OR Town 1!
// Mobile-optimized (merged VoxelBuilder batches + InstancedMesh props + shared WorldMaterialPack, 0 per-frame allocations).
// Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, jitter, shade, type ToonKit } from '../../components/kaigoVoxel';
import type { WorldMaterialPack } from '../worldMaterials';

// ============================================================================
// Public Types & Metadata Contracts (Single Source of Truth for Integrator & Minimap!)
// ============================================================================
export type Town0JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type Town0JlptBuildingId = 'jlpt_n5' | 'jlpt_n4' | 'jlpt_n3' | 'jlpt_n2' | 'jlpt_n1';

export interface Town0BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Town0JlptBuildingMeta {
  id: Town0JlptBuildingId;
  level: Town0JlptLevel;
  trackCode: Town0JlptBuildingId;
  nameMy: string;
  nameJa: string;
  subtitleMy: string;
  accentHex: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  returnX: number;
  returnZ: number;
  returnYaw: number;
  bounds: Town0BoxCollider;
  minimapColor: string;
}

export interface Town0JlptDoorTrigger {
  id: Town0JlptBuildingId;
  level: Town0JlptLevel;
  x: number;
  z: number;
  radius: number;
  labelMy: string;
  labelJa: string;
}

export interface Town0JlptCampusBuildResult {
  group: THREE.Group;
  colliders: Town0BoxCollider[];
  doorTriggers: Town0JlptDoorTrigger[];
  animatedMeshes: THREE.Object3D[];
  hitMeshes: THREE.Object3D[];
  update: (t: number) => void;
  dispose: () => void;
}

// ============================================================================
// Expanded Town 0 Playable Bounds (100% Clear of Town 1 Expansion Walls at |x|=21.1, z=-21.1, z=20.42!)
// ============================================================================
export const TOWN0_EXPANDED_BOUNDS = {
  minX: -20.5,
  maxX: 20.5,
  minZ: -20.5,
  maxZ: 21.2,
  cameraLookMinX: -14.2,
  cameraLookMaxX: 14.2,
  cameraLookMinZ: -14.4,
  cameraLookMaxZ: 15.2,
  town0BoxHalfX: 21.0,
  town0BoxMinZ: -20.9,
  town0BoxMaxZ: 20.4,
} as const;

// ============================================================================
// All 5 Iconic Enterable JLPT Campus Buildings (West -> East Progression: N5 -> N4 -> N3 -> N2 -> N1)
// Positioned cleanly along the Grand Northern University Terrace (z: -20.30..-16.80), facing South (+Z)
// ============================================================================
export const TOWN0_JLPT_BUILDINGS: readonly Town0JlptBuildingMeta[] = [
  {
    id: 'jlpt_n5',
    level: 'N5',
    trackCode: 'jlpt_n5',
    nameMy: 'N5 အခြေခံ ဂျပန်စာ ဒိုဂျို',
    nameJa: 'N5 基礎道場',
    subtitleMy: 'Kana၊ နေ့စဉ်စကားနှင့် ဂျပန်ခရီးစဉ် အခြေခံ',
    accentHex: '#F48FB1',
    x: -16.8,
    z: -18.55,
    doorX: -16.8,
    doorZ: -16.28,
    returnX: -16.8,
    returnZ: -14.7,
    returnYaw: 0,
    bounds: { minX: -19.05, maxX: -14.55, minZ: -20.3, maxZ: -16.8 },
    minimapColor: '#F48FB1',
  },
  {
    id: 'jlpt_n4',
    level: 'N4',
    trackCode: 'jlpt_n4',
    nameMy: 'N4 SSW လုပ်ငန်းခွင်စင်တာ',
    nameJa: 'N4 実務センター',
    subtitleMy: 'SSW / JFT-Basic အလုပ်ဝင် လက်တွေ့ဂျပန်စာ',
    accentHex: '#28C295',
    x: -8.9,
    z: -18.55,
    doorX: -8.9,
    doorZ: -16.28,
    returnX: -8.9,
    returnZ: -14.7,
    returnYaw: 0,
    bounds: { minX: -11.3, maxX: -6.5, minZ: -20.3, maxZ: -16.8 },
    minimapColor: '#28C295',
  },
  {
    id: 'jlpt_n3',
    level: 'N3',
    trackCode: 'jlpt_n3',
    nameMy: 'N3 လုပ်ငန်းခွင် တံတားခန်းမ',
    nameJa: 'N3 職場ブリッジ館',
    subtitleMy: '特定技能2号 နှင့် ဂျပန်လုပ်ငန်းခွင် စီမံခန့်ခွဲမှု',
    accentHex: '#F0A442',
    x: 0.0,
    z: -18.55,
    doorX: 0.0,
    doorZ: -16.28,
    returnX: 0.0,
    returnZ: -14.7,
    returnYaw: 0,
    bounds: { minX: -2.45, maxX: 2.45, minZ: -20.3, maxZ: -16.8 },
    minimapColor: '#F0A442',
  },
  {
    id: 'jlpt_n2',
    level: 'N2',
    trackCode: 'jlpt_n2',
    nameMy: 'N2 ကုမ္ပဏီ မှန်တာဝါ',
    nameJa: 'N2 企業タワー',
    subtitleMy: '技人国 / 正社員 အင်ဂျင်နီယာနှင့် ရုံးဝန်ထမ်းဗီဇာ',
    accentHex: '#4F9BF0',
    x: 8.9,
    z: -18.55,
    doorX: 8.9,
    doorZ: -16.28,
    returnX: 8.9,
    returnZ: -14.7,
    returnYaw: 0,
    bounds: { minX: 6.5, maxX: 11.3, minZ: -20.3, maxZ: -16.8 },
    minimapColor: '#4F9BF0',
  },
  {
    id: 'jlpt_n1',
    level: 'N1',
    trackCode: 'jlpt_n1',
    nameMy: 'N1 အဆင့်မြင့်ပညာရှင် ရွှေနန်းဆောင်',
    nameJa: 'N1 高度専門職・極',
    subtitleMy: 'HSP +15 အမှတ်နှင့် အမြင့်ဆုံး ဂျပန်စာကျွမ်းကျင်မှု',
    accentHex: '#E5534B',
    x: 16.8,
    z: -18.55,
    doorX: 16.8,
    doorZ: -16.28,
    returnX: 16.8,
    returnZ: -14.7,
    returnYaw: 0,
    bounds: { minX: 14.45, maxX: 19.15, minZ: -20.3, maxZ: -16.8 },
    minimapColor: '#E5534B',
  },
];

// ============================================================================
// Strict Zero-Z-Fighting Discrete Elevation Stack (Town 0 groundMesh is at y = -0.02)
// ============================================================================
const CAMPUS_Y = {
  GARDEN_BED: 0.01,
  ROAD_DECK: 0.02,
  PLINTH_PAD: 0.03,
  DOOR_RIM: 0.042,
  DOOR_MAT: 0.054,
  DOOR_RING: 0.064,
} as const;

// Pre-allocated scratch transforms so update(t) allocates ZERO objects per frame!
const _dummy = new THREE.Object3D();
const _euler = new THREE.Euler();

// ============================================================================
// Canvas Helpers (NFC Burmese + Crisp JP Typography, ZERO Emojis)
// ============================================================================
function drawRoundedBox(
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

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ownedTex: THREE.Texture[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  ownedTex.push(tex);
  return tex;
}

function createBuildingSignMaterial(
  opts: {
    badge: string;
    titleJa: string;
    titleMy: string;
    bgTop: string;
    bgBottom: string;
    borderHex: string;
    accentHex: string;
    textHex?: string;
  },
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  const tex = makeCanvasTexture(
    512,
    192,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 6, 0, h - 6);
      grad.addColorStop(0, opts.bgTop);
      grad.addColorStop(1, opts.bgBottom);
      drawRoundedBox(ctx, 6, 6, w - 12, h - 12, 20);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 8;
      ctx.strokeStyle = opts.borderHex;
      ctx.stroke();

      drawRoundedBox(ctx, 16, 16, w - 32, h - 32, 12);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(245, 206, 118, 0.48)';
      ctx.stroke();

      // Corner gold studs
      ctx.fillStyle = '#F5C451';
      for (const [cx, cy] of [
        [28, 28],
        [w - 28, 28],
        [28, h - 28],
        [w - 28, h - 28],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top badge pill
      drawRoundedBox(ctx, 136, 22, w - 272, 34, 17);
      ctx.fillStyle = opts.accentHex;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#121520';
      ctx.font = '800 19px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      ctx.fillText(opts.badge.normalize('NFC'), w * 0.5, 40, w - 290);

      // Main Japanese building title
      ctx.fillStyle = opts.textHex ?? '#FAF4E8';
      ctx.font = '800 40px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(opts.titleJa.normalize('NFC'), w * 0.5, 96, w - 60);

      // Burmese subtitle (generous clearance, NFC)
      ctx.fillStyle = '#F5D282';
      ctx.font = '700 25px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillText(opts.titleMy.normalize('NFC'), w * 0.5, 148, w - 60);
    },
    ownedTex,
  );

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: tex,
    emissiveIntensity: 0.42,
    roughness: 0.48,
    metalness: 0.08,
  });
  ownedMats.push(mat);
  return mat;
}

function createDirectorySignMaterial(
  directionLabel: string,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  const tex = makeCanvasTexture(
    768,
    320,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 8, 0, h - 8);
      grad.addColorStop(0, '#182034');
      grad.addColorStop(1, '#101524');
      drawRoundedBox(ctx, 8, 8, w - 16, h - 16, 24);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 8;
      ctx.strokeStyle = '#F0B44C';
      ctx.stroke();

      drawRoundedBox(ctx, 20, 20, w - 40, h - 40, 16);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(240, 180, 76, 0.42)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Title in NFC Burmese + JP
      ctx.fillStyle = '#FFF6E2';
      ctx.font = '700 32px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillText('JLPT N5–N1 ဂျပန်အလုပ်အကိုင် တက္ကသိုလ်'.normalize('NFC'), w * 0.5, 68, w - 68);

      ctx.fillStyle = '#F5C451';
      ctx.font = '700 22px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(directionLabel.normalize('NFC'), w * 0.5, 114, w - 68);

      // Divider
      ctx.strokeStyle = 'rgba(240, 180, 76, 0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(46, 144);
      ctx.lineTo(w - 46, 144);
      ctx.stroke();

      // 5 Color-Coded Level Chips
      const chips: ReadonlyArray<{ lv: string; jp: string; col: string }> = [
        { lv: 'N5', jp: '基礎道場', col: '#F48FB1' },
        { lv: 'N4', jp: '実務SSW', col: '#28C295' },
        { lv: 'N3', jp: '職場館', col: '#F0A442' },
        { lv: 'N2', jp: '企業タワー', col: '#4F9BF0' },
        { lv: 'N1', jp: '高度・極', col: '#E5534B' },
      ];
      const chipW = 128;
      const gap = 12;
      const totalW = chips.length * chipW + (chips.length - 1) * gap;
      const startX = (w - totalW) * 0.5;
      chips.forEach((c, i) => {
        const cx = startX + i * (chipW + gap);
        drawRoundedBox(ctx, cx, 166, chipW, 112, 14);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = c.col;
        ctx.stroke();

        drawRoundedBox(ctx, cx + 18, 178, chipW - 36, 36, 10);
        ctx.fillStyle = c.col;
        ctx.fill();
        ctx.fillStyle = '#111520';
        ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(c.lv, cx + chipW * 0.5, 197);

        ctx.fillStyle = '#F5F2EC';
        ctx.font = '700 20px "Noto Sans JP", sans-serif';
        ctx.fillText(c.jp, cx + chipW * 0.5, 246, chipW - 12);
      });
    },
    ownedTex,
  );

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: tex,
    emissiveIntensity: 0.45,
    roughness: 0.46,
    metalness: 0.06,
  });
  ownedMats.push(mat);
  return mat;
}

function createArchwaySignMaterial(
  titleJa: string,
  titleMy: string,
  accentHex: string,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  const tex = makeCanvasTexture(
    512,
    144,
    (ctx, w, h) => {
      drawRoundedBox(ctx, 6, 6, w - 12, h - 12, 16);
      ctx.fillStyle = '#191D2D';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = accentHex;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF4E8';
      ctx.font = '800 32px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(titleJa.normalize('NFC'), w * 0.5, 50, w - 44);

      ctx.fillStyle = '#F5D282';
      ctx.font = '700 24px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillText(titleMy.normalize('NFC'), w * 0.5, 102, w - 44);
    },
    ownedTex,
  );
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: tex,
    emissiveIntensity: 0.4,
    roughness: 0.5,
  });
  ownedMats.push(mat);
  return mat;
}

function createN5StartBeaconMaterial(
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  const tex = makeCanvasTexture(
    512,
    152,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);

      const grad = ctx.createLinearGradient(0, 8, 0, h - 8);
      grad.addColorStop(0, '#1BB88B');
      grad.addColorStop(1, '#0B5E48');
      drawRoundedBox(ctx, 8, 8, w - 16, h - 16, 42);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 8;
      ctx.strokeStyle = '#6EE7C8';
      ctx.stroke();

      drawRoundedBox(ctx, 18, 18, w - 36, h - 36, 32);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.86)';
      ctx.stroke();

      // Top golden badge pill: START HERE · STEP 1
      drawRoundedBox(ctx, 118, 22, w - 236, 36, 18);
      ctx.fillStyle = '#F5C451';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#111520';
      ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('START HERE · STEP 1', w * 0.5, 41, w - 252);

      // Main crisp NFC Burmese + Latin headline
      ctx.fillStyle = '#FFFDF7';
      ctx.font = '700 32px "MM Khyay", "MM Sanpya", "Plus Jakarta Sans", sans-serif';
      ctx.fillText('STEP 1 · အစမှစမယ် (START)'.normalize('NFC'), w * 0.5, 102, w - 56);
    },
    ownedTex,
  );
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: tex,
    emissiveIntensity: 0.68,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.36,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  ownedMats.push(mat);
  return mat;
}

// ============================================================================
// Reusable Architectural Detail Stampers (Building Roofs, Windows, Door Gaps)
// ============================================================================
function addCurvedKawaraRoof(
  v: VoxelBuilder,
  cx: number,
  yBase: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  tileHex: string,
  trimHex: string,
  seed: number,
): void {
  const layers = 4;
  for (let i = 0; i < layers; i += 1) {
    const t = i / (layers - 1);
    const w = width * (1 - t * 0.34);
    const d = depth * (1 - t * 0.38);
    const y = yBase + i * (height / layers);
    const h = height / layers + 0.04;
    v.box(cx, y + h * 0.5, cz, w, h, d, shade(tileHex, 0.94 + t * 0.1));

    const ribs = Math.max(4, Math.round(w / 0.56));
    const step = (w - 0.24) / ribs;
    for (let r = 0; r < ribs; r += 1) {
      const rx = cx - (w - 0.24) * 0.5 + (r + 0.5) * step;
      v.box(rx, y + h * 0.55, cz + d * 0.5 + 0.03, step * 0.48, h * 0.62, 0.07, jitter(tileHex, 0.07, seed + i * 13 + r));
    }
  }
  // Eave fascia + upturned Japanese corner finials
  v.box(cx, yBase + 0.05, cz, width + 0.18, 0.12, depth + 0.18, trimHex);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      v.box(
        cx + sx * (width * 0.5 + 0.09),
        yBase + 0.16,
        cz + sz * (depth * 0.5 + 0.07),
        0.24,
        0.16,
        0.24,
        trimHex,
      );
    }
  }
  const ridgeW = width * 0.64;
  v.box(cx, yBase + height + 0.12, cz, ridgeW, 0.2, 0.26, shade(tileHex, 0.78));
  for (const sx of [-1, 1]) {
    v.box(cx + sx * (ridgeW * 0.5 + 0.09), yBase + height + 0.22, cz, 0.2, 0.24, 0.28, KYOTO.gold);
  }
}

function addFramedWindow(
  v: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  frameHex: string,
  glowHex: string,
): void {
  glow.box(x, y, z + 0.02, w - 0.08, h - 0.08, 0.04, glowHex);
  v.box(x, y + h * 0.5, z + 0.05, w + 0.12, 0.07, 0.1, frameHex);
  v.box(x, y - h * 0.5, z + 0.05, w + 0.14, 0.08, 0.12, frameHex);
  v.box(x - w * 0.5, y, z + 0.05, 0.07, h, 0.1, frameHex);
  v.box(x + w * 0.5, y, z + 0.05, 0.07, h, 0.1, frameHex);
  v.box(x, y, z + 0.055, 0.045, h, 0.04, frameHex);
  v.box(x, y, z + 0.055, w, 0.045, 0.04, frameHex);
}

function addPorchLantern(
  v: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  glowHex = '#FFE099',
  frameHex: string = KYOTO.charred,
): void {
  v.box(x, y + 0.2, z + 0.08, 0.05, 0.05, 0.2, frameHex);
  v.box(x, y + 0.13, z + 0.16, 0.22, 0.05, 0.22, frameHex);
  v.box(x, y - 0.15, z + 0.16, 0.2, 0.05, 0.2, frameHex);
  glow.box(x, y - 0.01, z + 0.16, 0.16, 0.22, 0.16, glowHex);
}

/** Adds U-shaped solid building colliders leaving a clean 1.50m open doorway alcove in front */
function pushDoorwayGapColliders(
  colliders: Town0BoxCollider[],
  meta: Town0JlptBuildingMeta,
): void {
  const { minX, maxX, minZ, maxZ } = meta.bounds;
  const doorHalfGap = 0.78; // 1.56m wide open entrance alcove!
  const alcoveDepth = 0.55;
  // Main solid rear/core body
  colliders.push({
    minX,
    maxX,
    minZ,
    maxZ: maxZ - alcoveDepth,
  });
  // Left front wing beside doorway
  colliders.push({
    minX,
    maxX: meta.doorX - doorHalfGap,
    minZ: maxZ - alcoveDepth,
    maxZ,
  });
  // Right front wing beside doorway
  colliders.push({
    minX: meta.doorX + doorHalfGap,
    maxX,
    minZ: maxZ - alcoveDepth,
    maxZ,
  });
}

// ============================================================================
// Main Builder: buildTown0JlptCampus(mats, toonKit?)
// ============================================================================
export function buildTown0JlptCampus(
  mats: WorldMaterialPack,
  toonKit?: ToonKit,
): Town0JlptCampusBuildResult {
  const group = new THREE.Group();
  group.name = 'Town0JlptUniversityCampus';

  const colliders: Town0BoxCollider[] = [];
  const doorTriggers: Town0JlptDoorTrigger[] = [];
  const animatedMeshes: THREE.Object3D[] = [];
  const hitMeshes: THREE.Object3D[] = [];

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // Shared vertex-colored materials (uses toonKit when supplied, or clean matte PBR when called with mats alone)
  const solidVoxMat = toonKit
    ? toonKit.vertexToonMat
    : trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.82,
          metalness: 0.04,
        }),
      );
  const glowVoxMat = toonKit
    ? toonKit.glowMat
    : trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          vertexColors: true,
          toneMapped: false,
        }),
      );

  const flatVox = new VoxelBuilder();
  const staticVox = new VoxelBuilder();
  const glowVox = new VoxelBuilder();

  // Helper to place strictly non-overlapping scaled-UV slabs at exact CAMPUS_Y heights
  const addGroundSlab = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    topY: number,
    mat: THREE.Material,
    thickness = 0.008,
    uvScale = 0.24,
  ) => {
    const w = Math.max(0.05, maxX - minX);
    const d = Math.max(0.05, maxZ - minZ);
    const geo = trackGeo(new THREE.BoxGeometry(w, thickness, d));
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i += 1) {
      if (Math.abs(norm.getY(i)) > 0.5) {
        uv.setXY(i, uv.getX(i) * w * uvScale, uv.getY(i) * d * uvScale);
      }
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((minX + maxX) * 0.5, topY - thickness * 0.5, (minZ + maxZ) * 0.5);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh;
  };

  // ==========================================================================
  // 1. STRICTLY DISJOINT CAMPUS COURTYARDS, AVENUES & GARDEN BORDERS
  //    Layer 1 (y = 0.01): Decorative stone/gravel garden borders
  //    Layer 2 (y = 0.02): Paved West/East Sakura Boulevards & Grand Northern Promenade
  //    Layer 3 (y = 0.03): Raised building stone aprons & N1 Zen gravel courtyard
  //    ZERO overlap with existing Town 0 roads (which end at |x|=14.2 and z=-7.55)!
  // ==========================================================================

  // Layer 1 (y = 0.010): Outer garden gravel borders flanking the campus terrace (clear of roads!)
  addGroundSlab(-20.9, -19.95, -13.4, 14.0, CAMPUS_Y.GARDEN_BED, mats.zenGravel, 0.008, 0.28);
  addGroundSlab(19.95, 20.9, -13.4, 14.0, CAMPUS_Y.GARDEN_BED, mats.zenGravel, 0.008, 0.28);
  // Pocket garden strips between buildings (z: -20.5..-16.35)
  for (const [gx0, gx1] of [
    [-14.55, -11.3],
    [-6.5, -2.45],
    [2.45, 6.5],
    [11.3, 14.45],
  ] as const) {
    addGroundSlab(gx0, gx1, -20.45, -16.35, CAMPUS_Y.GARDEN_BED, mats.zenGravel, 0.008, 0.32);
  }

  // Layer 2 (y = 0.020): Disjoint Paved University Avenue Network
  // 2a. Grand Northern JLPT University Promenade (x: -20.0..+20.0, z: -16.25..-13.40)
  addGroundSlab(-20.0, 20.0, -16.25, -13.4, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.26);
  // 2b. West Academic Sakura Avenue (x: -19.9..-17.1, z: -13.38..+13.40)
  addGroundSlab(-19.9, -17.1, -13.38, 13.4, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.26);
  // 2c. East Career Sakura Avenue (x: +17.1..+19.9, z: -13.38..+13.40)
  addGroundSlab(17.1, 19.9, -13.38, 13.4, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.26);
  // 2d. 4 Disjoint Connectors bridging existing Town 0 Cross Streets (|x|=14.2) through fence gaps (|x|=16.2) to Avenues (|x|=17.1)!
  addGroundSlab(-17.08, -14.24, 1.12, 3.88, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.28);
  addGroundSlab(-17.08, -14.24, 10.22, 12.78, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.28);
  addGroundSlab(14.24, 17.08, 1.12, 3.88, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.28);
  addGroundSlab(14.24, 17.08, 10.22, 12.78, CAMPUS_Y.ROAD_DECK, mats.sidewalkTile, 0.01, 0.28);

  // Subtle decorative stone curb borders & stepping tiles in flatVox (y = 0.024..0.032)
  flatVox.boxMin(-20.05, 0.012, -13.42, 20.05, 0.034, -13.28, KYOTO.stoneLight); // South curb of Grand Promenade
  flatVox.boxMin(-17.14, 0.012, -13.36, -17.02, 0.034, 0.96, KYOTO.stoneLight);
  flatVox.boxMin(-17.14, 0.012, 4.04, -17.02, 0.034, 10.06, KYOTO.stoneLight);
  flatVox.boxMin(17.02, 0.012, -13.36, 17.14, 0.034, 0.96, KYOTO.stoneLight);
  flatVox.boxMin(17.02, 0.012, 4.04, 17.14, 0.034, 10.06, KYOTO.stoneLight);

  // Protective colliders around the existing Northern Vermilion Torii pillars at (±2.34, -14.6)
  colliders.push(
    { minX: -2.68, maxX: -2.0, minZ: -14.94, maxZ: -14.26 },
    { minX: 2.0, maxX: 2.68, minZ: -14.94, maxZ: -14.26 },
  );

  // ==========================================================================
  // 2. ALL 5 COMPLETELY DISTINCT, ICONIC, ENTERABLE JLPT BUILDINGS (N5..N1)
  // ==========================================================================
  const doorPadMats: THREE.MeshStandardMaterial[] = [];
  const doorRingMats: THREE.MeshBasicMaterial[] = [];
  let n5StartBeacon: THREE.Group | null = null;
  let n1FloatingCrest: THREE.Group | null = null;

  for (const meta of TOWN0_JLPT_BUILDINGS) {
    const cx = meta.x;
    const cz = meta.z;
    const halfW = (meta.bounds.maxX - meta.bounds.minX) * 0.5;
    const halfD = (meta.bounds.maxZ - meta.bounds.minZ) * 0.5;

    // Register U-shaped collider with open doorway gap so player walks right up to the glowing mat!
    pushDoorwayGapColliders(colliders, meta);

    // Register doorway interaction trigger
    doorTriggers.push({
      id: meta.id,
      level: meta.level,
      x: meta.doorX,
      z: meta.doorZ,
      radius: 1.42,
      labelMy: `${meta.nameMy} ထဲဝင်မယ်`,
      labelJa: `${meta.nameJa} に入る`,
    });

    // Layer 3 (y = 0.030): Building Foundation Terrace Apron
    addGroundSlab(
      meta.bounds.minX - 0.18,
      meta.bounds.maxX + 0.18,
      meta.bounds.minZ - 0.15,
      meta.bounds.maxZ + 0.35,
      CAMPUS_Y.PLINTH_PAD,
      meta.level === 'N1' ? mats.zenGravel : mats.concrete,
      0.012,
      0.3,
    );

    // Invisible forgiving tap hitbox for mobile & desktop click-to-walk
    const hitGeo = trackGeo(new THREE.BoxGeometry(halfW * 2.15, 5.8, halfD * 2.35));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(cx, 2.8, cz + 0.4);
    hitMesh.userData.jlptBuildingId = meta.id;
    hitMesh.userData.jlptLevel = meta.level;
    group.add(hitMesh);
    hitMeshes.push(hitMesh);

    // Glowing Golden Entrance Mat + Dark Frame + Pulsing Accent Ring (strictly layered y = 0.042 / 0.054 / 0.064!)
    const rimGeo = trackGeo(new THREE.BoxGeometry(1.96, 0.012, 1.08));
    const rimMesh = new THREE.Mesh(rimGeo, mats.darkMetal);
    rimMesh.position.set(meta.doorX, CAMPUS_Y.DOOR_RIM - 0.006, meta.doorZ);
    rimMesh.raycast = () => {};
    group.add(rimMesh);

    const padMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#F5CC70').lerp(new THREE.Color(meta.accentHex), 0.28),
        emissive: new THREE.Color('#F0B44C'),
        emissiveIntensity: 0.56,
        roughness: 0.42,
        metalness: 0.15,
      }),
    );
    doorPadMats.push(padMat);
    const padGeo = trackGeo(new THREE.BoxGeometry(1.74, 0.014, 0.88));
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(meta.doorX, CAMPUS_Y.DOOR_MAT - 0.007, meta.doorZ);
    padMesh.userData.jlptBuildingId = meta.id;
    padMesh.userData.jlptLevel = meta.level;
    group.add(padMesh);
    hitMeshes.push(padMesh);
    animatedMeshes.push(padMesh);

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(meta.accentHex),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    doorRingMats.push(ringMat);
    const ringGeo = trackGeo(new THREE.RingGeometry(0.92, 1.08, 28));
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(meta.doorX, CAMPUS_Y.DOOR_RING, meta.doorZ);
    ringMesh.raycast = () => {};
    group.add(ringMesh);

    // ------------------------------------------------------------------------
    // BUILDING 1: JLPT N5 — N5 基礎道場 (Sakura Kana & Survival Dojo)
    // Warm cedar wood, sakura-pink curved kawara roof, glowing N5 基礎 roof sign + あいう noren curtains, warm porch lanterns
    // ------------------------------------------------------------------------
    if (meta.level === 'N5') {
      // Stone base + cedar tatami porch deck + wide entry step
      staticVox.boxMin(cx - 2.22, 0.03, cz - 1.72, cx + 2.22, 0.34, cz + 1.62, KYOTO.stoneDark);
      staticVox.boxMin(cx - 2.15, 0.34, cz + 0.92, cx + 2.15, 0.44, cz + 1.66, KYOTO.woodDark);
      staticVox.boxMin(cx - 0.92, 0.03, cz + 1.62, cx + 0.92, 0.2, cz + 1.92, KYOTO.woodLight);

      // Warm cedar wood dojo body + horizontal timber clapboard ribs
      staticVox.boxMin(cx - 2.1, 0.44, cz - 1.56, cx + 2.1, 2.75, cz + 0.98, '#B87C4C');
      for (let py = 0.78; py <= 2.48; py += 0.38) {
        staticVox.box(cx, py, cz + 1.0, 4.24, 0.045, 0.05, KYOTO.woodDark);
      }
      // 4 Cedar veranda pillars + sakura-trimmed lintel beam
      for (const px of [-2.05, -0.82, 0.82, 2.05]) {
        staticVox.box(cx + px, 1.6, cz + 1.58, 0.16, 2.36, 0.16, KYOTO.woodDark);
        staticVox.box(cx + px, 0.48, cz + 1.58, 0.28, 0.12, 0.28, KYOTO.charred);
      }
      staticVox.box(cx, 2.72, cz + 1.58, 4.35, 0.16, 0.18, KYOTO.woodDark);

      // Warm glowing dojo shoji doorway & flanking windows
      addFramedWindow(staticVox, glowVox, cx, 1.48, cz + 0.99, 1.38, 1.82, KYOTO.shojiFrame, '#FFE8AE');
      addFramedWindow(staticVox, glowVox, cx - 1.44, 1.68, cz + 0.99, 0.88, 1.05, KYOTO.shojiFrame, '#FFE6A4');
      addFramedWindow(staticVox, glowVox, cx + 1.44, 1.68, cz + 0.99, 0.88, 1.05, KYOTO.shojiFrame, '#FFE6A4');

      // Warm glowing porch lanterns flanking the open doorway
      addPorchLantern(staticVox, glowVox, cx - 0.84, 2.04, cz + 1.6, '#FFD786');
      addPorchLantern(staticVox, glowVox, cx + 0.84, 2.04, cz + 1.6, '#FFD786');

      // Iconic 3-Panel 「あ」「い」「う」 Sakura-Indigo Noren Curtains!
      staticVox.box(cx, 2.52, cz + 1.6, 1.68, 0.06, 0.08, KYOTO.goldDeep);
      const norenChars = ['あ', 'い', 'う'];
      const norenGeo = trackGeo(new THREE.PlaneGeometry(0.46, 0.66));
      for (let i = 0; i < 3; i += 1) {
        const ch = norenChars[i];
        const nTex = makeCanvasTexture(
          128,
          184,
          (ctx, w, h) => {
            ctx.fillStyle = i === 1 ? '#D86C94' : '#324878';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = '#F7C6D9';
            ctx.lineWidth = 6;
            ctx.strokeRect(5, 5, w - 10, h - 10);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFF8F0';
            ctx.font = '800 84px "Noto Sans JP", sans-serif';
            ctx.fillText(ch, w * 0.5, h * 0.54);
          },
          ownedTex,
        );
        const nMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: nTex,
            emissive: new THREE.Color('#FFF2F6'),
            emissiveMap: nTex,
            emissiveIntensity: 0.22,
            roughness: 0.78,
            side: THREE.DoubleSide,
          }),
        );
        const nm = new THREE.Mesh(norenGeo, nMat);
        nm.position.set(cx + (i - 1) * 0.52, 2.16, cz + 1.64);
        nm.raycast = () => {};
        group.add(nm);
      }

      // Signature Sakura-Pink Curved Kawara Roof!
      addCurvedKawaraRoof(staticVox, cx, 2.78, cz + 0.02, 5.1, 4.15, 1.45, '#D46E94', '#F5ACC1', 501);

      // Glowing Roof Sign: N5 基礎道場 (mounted cleanly ahead of sakura kawara eaves with timber brackets!)
      for (const bx of [-1.0, 1.0]) {
        staticVox.box(cx + bx, 3.24, cz + 2.16, 0.09, 0.09, 0.44, KYOTO.charred);
      }
      const signMat = createBuildingSignMaterial(
        {
          badge: 'STEP 1 · START HERE',
          titleJa: 'N5 基礎道場',
          titleMy: '0% မှစပြီး ဂျပန်စာ အခြေခံ',
          bgTop: '#2B1828',
          bgBottom: '#19101E',
          borderHex: '#F48FB1',
          accentHex: '#28C295',
        },
        ownedTex,
        ownedMats,
      );
      const signMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.0, 1.12)), signMat);
      signMesh.position.set(cx, 3.24, cz + 2.4);
      signMesh.rotation.x = -0.08;
      signMesh.userData.jlptBuildingId = meta.id;
      signMesh.userData.jlptLevel = meta.level;
      group.add(signMesh);
      hitMeshes.push(signMesh);

      // Glowing Emerald "STEP 1 · အစမှစမယ် (START)" Floating Beacon cleanly above N5 sign & roof eaves (zero clipping!)
      const startBeaconG = new THREE.Group();
      startBeaconG.position.set(cx, 4.72, cz + 2.48);

      const startPillMat = createN5StartBeaconMaterial(ownedTex, ownedMats);
      const startPill = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.74, 0.8)), startPillMat);
      startPill.rotation.x = -0.1;
      startPill.userData.jlptBuildingId = meta.id;
      startPill.userData.jlptLevel = meta.level;
      startBeaconG.add(startPill);
      hitMeshes.push(startPill);

      const startPointerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#F5C451',
          emissive: new THREE.Color('#F0A824'),
          emissiveIntensity: 0.78,
          roughness: 0.24,
          metalness: 0.45,
        }),
      );
      const startPointer = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.24, 4)), startPointerMat);
      startPointer.rotation.x = Math.PI; // points straight down onto N5 基礎道場
      startPointer.position.set(0, -0.52, 0.04);
      startPointer.raycast = () => {};
      startBeaconG.add(startPointer);

      group.add(startBeaconG);
      n5StartBeacon = startBeaconG;
      animatedMeshes.push(startBeaconG);
    }

    // ------------------------------------------------------------------------
    // BUILDING 2: JLPT N4 — N4 実務センター (SSW Work-Ready Center)
    // Crisp jade-teal & cream modern Japanese training hall, glass entrance canopy, illuminated N4 · SSW / JFT fascia sign, shift-board window graphics
    // ------------------------------------------------------------------------
    else if (meta.level === 'N4') {
      // Clean granite plinth + low modern front steps
      staticVox.boxMin(cx - 2.38, 0.03, cz - 1.72, cx + 2.38, 0.28, cz + 1.56, '#7C8690');
      staticVox.boxMin(cx - 1.0, 0.03, cz + 1.56, cx + 1.0, 0.14, cz + 1.88, '#A6B2BC');

      // Crisp cream plaster + jade-teal vertical architectural panels
      staticVox.boxMin(cx - 2.28, 0.28, cz - 1.6, cx + 2.28, 3.85, cz + 1.38, '#F2EFE6');
      staticVox.boxMin(cx - 2.34, 0.28, cz + 1.18, cx - 1.78, 3.85, cz + 1.46, '#1E9B78');
      staticVox.boxMin(cx + 1.78, 0.28, cz + 1.18, cx + 2.34, 3.85, cz + 1.46, '#1E9B78');
      // Jade-teal roof cornice fascia band
      staticVox.box(cx, 3.92, cz - 0.08, 4.92, 0.34, 3.42, '#1A7D64');
      staticVox.box(cx, 4.18, cz - 0.08, 4.65, 0.22, 3.15, '#2C3D4C');
      // Rooftop training center AC unit
      staticVox.box(cx + 1.4, 4.55, cz - 0.6, 0.85, 0.56, 0.52, '#D8DEE6');
      staticVox.box(cx + 1.4, 4.55, cz - 0.32, 0.42, 0.36, 0.05, '#3A4452');

      // Modern Automatic Glass Sliding Entrance Door
      staticVox.boxMin(cx - 0.82, 0.28, cz + 1.36, cx + 0.82, 2.34, cz + 1.48, '#2C3A48');
      glowVox.box(cx, 1.32, cz + 1.44, 1.36, 1.88, 0.04, '#DDFBF2');
      staticVox.box(cx, 1.32, cz + 1.48, 0.05, 1.9, 0.05, '#28C295');

      // Translucent Glass Entrance Canopy with Stainless Struts!
      const canopyMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#AEEFE0',
          emissive: new THREE.Color('#28C295'),
          emissiveIntensity: 0.2,
          transparent: true,
          opacity: 0.62,
          roughness: 0.18,
          metalness: 0.22,
        }),
      );
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 0.09, 1.05)), canopyMat);
      canopy.position.set(cx, 2.52, cz + 1.88);
      canopy.rotation.x = 0.08;
      canopy.raycast = () => {};
      group.add(canopy);
      staticVox.box(cx - 1.15, 2.52, cz + 1.88, 0.08, 0.12, 1.06, '#DCE4EC');
      staticVox.box(cx + 1.15, 2.52, cz + 1.88, 0.08, 0.12, 1.06, '#DCE4EC');
      staticVox.box(cx, 2.5, cz + 2.38, 2.46, 0.1, 0.08, '#28C295');

      // Glowing Shift-Board Window Graphic on Left Showcase Window + Care/JFT Window on Right!
      const shiftTex = makeCanvasTexture(
        256,
        192,
        (ctx, w, h) => {
          ctx.fillStyle = '#12262E';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#28C295';
          ctx.lineWidth = 6;
          ctx.strokeRect(4, 4, w - 8, h - 8);
          ctx.fillStyle = '#28C295';
          ctx.fillRect(14, 14, w - 28, 34);
          ctx.fillStyle = '#0F1B22';
          ctx.font = '800 20px "Noto Sans JP", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('シフト表 · SSW 5S', w * 0.5, 31);
          const rows = ['早番 07:00 介護', '日勤 09:00 調理', '遅番 13:00 工場', '夜勤 17:00 確認'];
          ctx.textAlign = 'left';
          ctx.font = '700 18px "Noto Sans JP", sans-serif';
          rows.forEach((line, idx) => {
            const ry = 68 + idx * 30;
            ctx.fillStyle = idx % 2 === 0 ? 'rgba(40,194,149,0.22)' : 'rgba(255,255,255,0.08)';
            ctx.fillRect(16, ry - 12, w - 32, 24);
            ctx.fillStyle = '#E8FBF5';
            ctx.fillText(line, 24, ry + 1);
          });
        },
        ownedTex,
      );
      const shiftMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: shiftTex,
          emissive: new THREE.Color('#FFFFFF'),
          emissiveMap: shiftTex,
          emissiveIntensity: 0.52,
          roughness: 0.35,
        }),
      );
      const shiftWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 0.74)), shiftMat);
      shiftWin.position.set(cx - 1.38, 1.56, cz + 1.44);
      shiftWin.raycast = () => {};
      group.add(shiftWin);

      // Right modern showcase window & 2F sunlit classroom strip windows
      addFramedWindow(staticVox, glowVox, cx + 1.38, 1.56, cz + 1.4, 0.92, 0.92, '#2C3D4C', '#E4FAF4');
      addFramedWindow(staticVox, glowVox, cx - 1.15, 3.05, cz + 1.4, 1.12, 0.76, '#2C3D4C', '#FFF2C8');
      addFramedWindow(staticVox, glowVox, cx + 1.15, 3.05, cz + 1.4, 1.12, 0.76, '#2C3D4C', '#FFF2C8');

      // Warm jade porch bollards
      addPorchLantern(staticVox, glowVox, cx - 1.02, 2.15, cz + 1.44, '#70F5CB', '#2C3D4C');
      addPorchLantern(staticVox, glowVox, cx + 1.02, 2.15, cz + 1.44, '#70F5CB', '#2C3D4C');

      // Illuminated Fascia Marquee: N4 · SSW / JFT
      const signMat = createBuildingSignMaterial(
        {
          badge: 'JLPT N4 · SSW / JFT-BASIC',
          titleJa: 'N4 実務センター',
          titleMy: 'SSW လုပ်ငန်းခွင် ဂျပန်စာစင်တာ',
          bgTop: '#12292E',
          bgBottom: '#0D1C22',
          borderHex: '#28C295',
          accentHex: '#28C295',
        },
        ownedTex,
        ownedMats,
      );
      const signMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.35, 1.16)), signMat);
      signMesh.position.set(cx, 3.98, cz + 1.78);
      signMesh.rotation.x = -0.06;
      signMesh.userData.jlptBuildingId = meta.id;
      group.add(signMesh);
      hitMeshes.push(signMesh);
    }

    // ------------------------------------------------------------------------
    // BUILDING 3: JLPT N3 — N3 職場ブリッジ館 (Kyoto Bridge Business Annex)
    // Rich warm brick & timber 2-story academy with amber glowing windows, N3 · 特定技能2号 roof crest, stone steps
    // ------------------------------------------------------------------------
    else if (meta.level === 'N3') {
      // Stepped Kyoto stone base + wide welcoming granite stairs
      staticVox.boxMin(cx - 2.42, 0.03, cz - 1.72, cx + 2.42, 0.42, cz + 1.54, KYOTO.stoneDark);
      staticVox.boxMin(cx - 1.15, 0.03, cz + 1.54, cx + 1.15, 0.28, cz + 1.82, KYOTO.stone);
      staticVox.boxMin(cx - 1.05, 0.03, cz + 1.82, cx + 1.05, 0.14, cz + 2.02, KYOTO.stoneLight);

      // 1F Warm Terracotta Brick Facade + Stone Quoins
      staticVox.boxMin(cx - 2.32, 0.42, cz - 1.6, cx + 2.32, 2.48, cz + 1.4, '#9E4B3B');
      for (const qx of [-2.3, 2.3]) {
        for (let qy = 0.64; qy <= 2.32; qy += 0.34) {
          staticVox.box(cx + qx, qy, cz + 1.4, 0.22, 0.22, 0.22, '#D6C8B2');
        }
      }
      // Mid-story timber cornice belt
      staticVox.box(cx, 2.52, cz - 0.08, 4.9, 0.2, 3.24, KYOTO.woodDark);

      // 2F Kyoto Machiya Timber & Warm Cream Plaster Academy Floor
      staticVox.boxMin(cx - 2.26, 2.62, cz - 1.54, cx + 2.26, 4.02, cz + 1.34, '#EADCC4');
      for (const tx of [-2.22, -1.1, 0, 1.1, 2.22]) {
        staticVox.box(cx + tx, 3.32, cz + 1.36, 0.14, 1.42, 0.12, KYOTO.woodDark);
      }

      // Arched-style framed timber double doors + warm amber windows (1F & 2F)
      staticVox.boxMin(cx - 0.84, 0.42, cz + 1.38, cx + 0.84, 2.32, cz + 1.52, KYOTO.woodDark);
      glowVox.box(cx - 0.36, 1.54, cz + 1.52, 0.52, 1.24, 0.04, '#FFD68A');
      glowVox.box(cx + 0.36, 1.54, cz + 1.52, 0.52, 1.24, 0.04, '#FFD68A');
      staticVox.box(cx, 1.38, cz + 1.53, 0.08, 1.85, 0.06, KYOTO.gold);

      addFramedWindow(staticVox, glowVox, cx - 1.58, 1.55, cz + 1.42, 0.92, 1.05, KYOTO.woodDark, '#FFCF7A');
      addFramedWindow(staticVox, glowVox, cx + 1.58, 1.55, cz + 1.42, 0.92, 1.05, KYOTO.woodDark, '#FFCF7A');
      addFramedWindow(staticVox, glowVox, cx - 1.58, 3.34, cz + 1.36, 0.86, 0.84, KYOTO.woodDark, '#FFE29C');
      addFramedWindow(staticVox, glowVox, cx - 0.52, 3.34, cz + 1.36, 0.8, 0.84, KYOTO.woodDark, '#FFE29C');
      addFramedWindow(staticVox, glowVox, cx + 0.52, 3.34, cz + 1.36, 0.8, 0.84, KYOTO.woodDark, '#FFE29C');
      addFramedWindow(staticVox, glowVox, cx + 1.58, 3.34, cz + 1.36, 0.86, 0.84, KYOTO.woodDark, '#FFE29C');

      addPorchLantern(staticVox, glowVox, cx - 0.96, 2.02, cz + 1.46, '#FFD27A', KYOTO.woodDark);
      addPorchLantern(staticVox, glowVox, cx + 0.96, 2.02, cz + 1.46, '#FFD27A', KYOTO.woodDark);

      // Sweeping dark slate kawara roof + golden N3 · 特定技能2号 roof crest
      addCurvedKawaraRoof(staticVox, cx, 4.02, cz - 0.08, 5.25, 3.85, 1.15, '#3B4258', '#F0A442', 303);
      staticVox.box(cx, 5.42, cz - 0.08, 0.9, 0.36, 0.16, KYOTO.gold);

      const signMat = createBuildingSignMaterial(
        {
          badge: 'JLPT N3 · 特定技能2号',
          titleJa: 'N3 職場ブリッジ館',
          titleMy: 'လုပ်ငန်းခွင်နှင့် စီးပွားရေး တံတားခန်းမ',
          bgTop: '#2E1E16',
          bgBottom: '#1C130E',
          borderHex: '#F0A442',
          accentHex: '#F0A442',
        },
        ownedTex,
        ownedMats,
      );
      const signMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.35, 1.14)), signMat);
      signMesh.position.set(cx, 2.66, cz + 1.72);
      signMesh.rotation.x = -0.06;
      signMesh.userData.jlptBuildingId = meta.id;
      group.add(signMesh);
      hitMeshes.push(signMesh);
    }

    // ------------------------------------------------------------------------
    // BUILDING 4: JLPT N2 — N2 企業タワー (Imperial Glass Corporate Tower)
    // Sleek cobalt-navy glass & brushed-gold 3-story executive tower, illuminated N2 · 技人国 / 正社員 marquee, corporate red-carpet entry
    // ------------------------------------------------------------------------
    else if (meta.level === 'N2') {
      // Polished dark granite corporate plinth + Royal Red-Carpet Entry!
      staticVox.boxMin(cx - 2.38, 0.03, cz - 1.72, cx + 2.38, 0.28, cz + 1.56, '#273144');
      // Red carpet runner extending cleanly onto plinth apron (y = 0.044)
      flatVox.boxMin(cx - 0.68, 0.03, cz + 1.48, cx + 0.68, 0.044, cz + 2.02, '#C8343A');
      flatVox.boxMin(cx - 0.74, 0.03, cz + 1.48, cx - 0.68, 0.046, cz + 2.02, KYOTO.gold);
      flatVox.boxMin(cx + 0.68, 0.03, cz + 1.48, cx + 0.74, 0.046, cz + 2.02, KYOTO.gold);

      // 3-Story Cobalt-Navy Curtain-Wall Tower (sleek executive silhouette!)
      const towerGeo = trackGeo(new THREE.BoxGeometry(4.56, 5.15, 2.98));
      const towerMesh = new THREE.Mesh(towerGeo, mats.glassCurtainWall);
      towerMesh.position.set(cx, 0.28 + 2.575, cz - 0.08);
      towerMesh.castShadow = true;
      towerMesh.receiveShadow = true;
      towerMesh.raycast = () => {};
      group.add(towerMesh);

      // Brushed-gold vertical executive corner pilasters & 3 floor slab bands
      for (const gx of [-2.28, -0.92, 0.92, 2.28]) {
        staticVox.box(cx + gx, 2.86, cz + 1.42, 0.16, 5.18, 0.16, '#1E2D4A');
        staticVox.box(cx + gx, 2.86, cz + 1.48, 0.06, 5.14, 0.06, '#E8BA54');
      }
      for (const fy of [1.95, 3.65, 5.38]) {
        staticVox.box(cx, fy, cz - 0.08, 4.78, 0.18, 3.18, '#1B2A48');
        staticVox.box(cx, fy + 0.06, cz + 1.52, 4.82, 0.055, 0.06, '#F0C058');
      }
      // Executive sky-crown illuminated parapet + spire fins
      staticVox.box(cx, 5.62, cz - 0.08, 3.85, 0.38, 2.45, '#15233E');
      glowVox.box(cx, 5.62, cz + 1.16, 3.4, 0.12, 0.06, '#7CC4FF');

      // Double Revolving-Style Executive Glass Lobby Portal + Brushed-Gold Awning
      staticVox.boxMin(cx - 0.88, 0.28, cz + 1.38, cx + 0.88, 2.28, cz + 1.54, '#1B2840');
      glowVox.box(cx, 1.26, cz + 1.5, 1.48, 1.82, 0.04, '#D2EBFF');
      staticVox.box(cx, 2.34, cz + 1.72, 2.36, 0.14, 0.64, '#182640');
      staticVox.box(cx, 2.42, cz + 2.02, 2.4, 0.06, 0.08, '#F0C058');

      // Executive stanchion lamps flanking red carpet
      for (const sx of [-1.05, 1.05]) {
        staticVox.cyl(cx + sx, 0.28, 1.45, cz + 1.66, 0.06, '#26324A', 8);
        glowVox.box(cx + sx, 1.58, cz + 1.66, 0.18, 0.22, 0.18, '#FFE8B0');
      }

      // Illuminated Corporate Marquee: N2 · 技人国 / 正社員
      const signMat = createBuildingSignMaterial(
        {
          badge: 'JLPT N2 · 技人国 / 正社員',
          titleJa: 'N2 企業タワー',
          titleMy: 'ဂျပန်ကုမ္ပဏီ ရုံးဝန်ထမ်း တာဝါ',
          bgTop: '#10203E',
          bgBottom: '#0A1428',
          borderHex: '#F0C058',
          accentHex: '#60A5FA',
        },
        ownedTex,
        ownedMats,
      );
      const signMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 1.14)), signMat);
      signMesh.position.set(cx, 3.68, cz + 1.66);
      signMesh.userData.jlptBuildingId = meta.id;
      group.add(signMesh);
      hitMeshes.push(signMesh);
    }

    // ------------------------------------------------------------------------
    // BUILDING 5: JLPT N1 — N1 高度専門職・極 (Golden Arashiyama Master Pavilion)
    // Grand crimson-lacquer & gold 2-tier traditional-modern pavilion with zen stone entry, floating golden N1 · HSP +15 crest, twin golden torii-inspired gate lamps!
    // ------------------------------------------------------------------------
    else {
      // Grand tiered obsidian & gold-trimmed Zen stone platform
      staticVox.boxMin(cx - 2.32, 0.03, cz - 1.72, cx + 2.32, 0.36, cz + 1.56, '#2D2832');
      staticVox.boxMin(cx - 2.36, 0.34, cz - 1.76, cx + 2.36, 0.42, cz + 1.6, KYOTO.goldDeep);
      staticVox.boxMin(cx - 1.08, 0.03, cz + 1.56, cx + 1.08, 0.22, cz + 1.9, '#6C6874');

      // Tier 1 Grand Crimson-Lacquer & Gold Pavilion Body
      staticVox.boxMin(cx - 2.1, 0.42, cz - 1.52, cx + 2.1, 2.75, cz + 1.18, '#8E2428');
      staticVox.boxMin(cx - 2.02, 2.28, cz - 1.46, cx + 2.02, 2.74, cz + 1.24, '#F5E8D2');
      // 4 Imperial Crimson & Gold Pillars across front veranda
      for (const px of [-2.08, -0.88, 0.88, 2.08]) {
        staticVox.cyl(cx + px, 0.42, 2.8, cz + 1.46, 0.14, '#C83632', 10, 0.125);
        staticVox.box(cx + px, 0.48, cz + 1.46, 0.3, 0.12, 0.3, KYOTO.gold);
        staticVox.box(cx + px, 2.72, cz + 1.46, 0.24, 0.1, 0.24, KYOTO.gold);
      }
      staticVox.box(cx, 2.76, cz + 1.46, 4.46, 0.18, 0.22, '#C83632');
      staticVox.box(cx, 2.6, cz + 1.46, 2.05, 0.1, 0.18, KYOTO.gold);

      // Radiant Golden Shoji Portal & Flanking Lattice Windows
      staticVox.boxMin(cx - 0.8, 0.42, cz + 1.18, cx + 0.8, 2.34, cz + 1.3, '#2B1518');
      glowVox.box(cx, 1.38, cz + 1.28, 1.36, 1.76, 0.04, '#FFE599');
      staticVox.box(cx, 1.38, cz + 1.32, 0.07, 1.78, 0.05, KYOTO.gold);
      addFramedWindow(staticVox, glowVox, cx - 1.46, 1.52, cz + 1.2, 0.84, 1.02, '#2B1518', '#FFE496');
      addFramedWindow(staticVox, glowVox, cx + 1.46, 1.52, cz + 1.2, 0.84, 1.02, '#2B1518', '#FFE496');

      // Tier 1 Sweeping Lacquer & Gold Roof
      addCurvedKawaraRoof(staticVox, cx, 2.8, cz - 0.04, 5.1, 4.0, 0.96, '#27293A', KYOTO.gold, 101);

      // Tier 2 Elevated Golden Master Sanctuary
      staticVox.boxMin(cx - 1.42, 3.74, cz - 1.0, cx + 1.42, 4.86, cz + 0.82, '#A6282C');
      for (const sx of [-1.42, 1.42]) {
        staticVox.box(cx + sx, 4.3, cz + 0.84, 0.15, 1.12, 0.15, KYOTO.gold);
      }
      addFramedWindow(staticVox, glowVox, cx, 4.3, cz + 0.84, 1.85, 0.72, '#2A1418', '#FFEEB2');

      // Tier 2 Crown Pagoda Roof + Golden Finial Spire
      addCurvedKawaraRoof(staticVox, cx, 4.84, cz - 0.06, 3.65, 2.75, 0.86, '#232638', '#F5C451', 107);
      staticVox.cyl(cx, 5.8, 6.26, cz - 0.06, 0.07, KYOTO.gold, 8, 0.02);

      // Twin Golden Torii-Inspired Gate Lamps flanking the Zen Stone Entry!
      for (const sx of [-1.48, 1.48]) {
        const lx = cx + sx;
        const lz = cz + 2.02;
        staticVox.box(lx, 0.14, lz, 0.42, 0.22, 0.42, '#2D2832');
        staticVox.cyl(lx - 0.12, 0.24, 1.66, lz, 0.05, '#C83632', 6);
        staticVox.cyl(lx + 0.12, 0.24, 1.66, lz, 0.05, '#C83632', 6);
        staticVox.box(lx, 1.66, lz, 0.56, 0.09, 0.14, '#C83632'); // torii kasagi beam
        staticVox.box(lx, 1.76, lz, 0.64, 0.07, 0.18, KYOTO.gold); // golden cap
        glowVox.box(lx, 1.28, lz, 0.18, 0.34, 0.18, '#FFE89E');
      }

      // Floating Golden 「N1 · HSP +15」 Crest Hovering Above the Master Pavilion!
      const crestGroup = new THREE.Group();
      crestGroup.position.set(cx, 6.55, cz + 0.1);
      const diamondGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
      const diamondMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#F5C451',
          emissive: new THREE.Color('#F0A830'),
          emissiveIntensity: 0.72,
          roughness: 0.24,
          metalness: 0.65,
        }),
      );
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.scale.set(1.0, 1.35, 0.45);
      crestGroup.add(diamond);

      const haloRingGeo = trackGeo(new THREE.TorusGeometry(0.62, 0.045, 8, 24));
      const haloRing = new THREE.Mesh(haloRingGeo, diamondMat);
      crestGroup.add(haloRing);
      group.add(crestGroup);
      n1FloatingCrest = crestGroup;
      animatedMeshes.push(crestGroup);

      // Glowing Tier 1 Sign: N1 高度専門職・極 (mounted cleanly ahead of Tier 1 kawara eaves with brackets!)
      for (const bx of [-1.05, 1.05]) {
        staticVox.box(cx + bx, 3.16, cz + 2.04, 0.09, 0.09, 0.44, KYOTO.charred);
      }
      const signMat = createBuildingSignMaterial(
        {
          badge: 'JLPT N1 · HSP +15 POINTS',
          titleJa: 'N1 高度専門職・極',
          titleMy: 'အဆင့်မြင့်ပညာရှင် ရွှေနန်းဆောင်',
          bgTop: '#331116',
          bgBottom: '#1C090D',
          borderHex: '#F5C451',
          accentHex: '#F5C451',
        },
        ownedTex,
        ownedMats,
      );
      const signMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.3, 1.14)), signMat);
      signMesh.position.set(cx, 3.16, cz + 2.28);
      signMesh.rotation.x = -0.08;
      signMesh.userData.jlptBuildingId = meta.id;
      group.add(signMesh);
      hitMeshes.push(signMesh);
    }
  }

  // ==========================================================================
  // 3. WEST ACADEMIC & EAST CAREER CAMPUS ARCHWAYS (Fit Existing Fence Gaps at x = ±16.2, z = 2.5!)
  // ==========================================================================
  const archwaySpecs: ReadonlyArray<{
    x: number;
    z: number;
    titleJa: string;
    titleMy: string;
    accent: string;
  }> = [
    {
      x: -16.2,
      z: 2.5,
      titleJa: 'JLPT N5・N4 学術ゲート',
      titleMy: 'အနောက်ဘက် ဂျပန်စာ တက္ကသိုလ်ဝင်ပေါက်',
      accent: '#F48FB1',
    },
    {
      x: 16.2,
      z: 2.5,
      titleJa: 'JLPT N3–N1 キャリアゲート',
      titleMy: 'အရှေ့ဘက် အလုပ်အကိုင် တက္ကသိုလ်ဝင်ပေါက်',
      accent: '#F0B44C',
    },
  ];

  for (const arch of archwaySpecs) {
    const zL = arch.z - 1.62;
    const zR = arch.z + 1.62;
    // Twin cedar-and-vermilion archway pillars (3.0m clear opening!)
    for (const pz of [zL, zR]) {
      staticVox.box(arch.x, 0.16, pz, 0.36, 0.32, 0.36, KYOTO.stoneDark);
      staticVox.cyl(arch.x, 0.32, 3.65, pz, 0.14, KYOTO.woodDark, 8, 0.125);
      staticVox.box(arch.x, 3.65, pz, 0.28, 0.14, 0.28, KYOTO.gold);
      // Warm hanging lantern on pillar
      glowVox.box(arch.x, 2.72, pz + (pz < arch.z ? 0.28 : -0.28), 0.18, 0.28, 0.18, '#FFE299');
      colliders.push({
        minX: arch.x - 0.24,
        maxX: arch.x + 0.24,
        minZ: pz - 0.24,
        maxZ: pz + 0.24,
      });
    }
    // Overhead crossbeam & tiled Kyoto mini-roof (clear at y = 3.55m!)
    staticVox.box(arch.x, 3.58, arch.z, 0.26, 0.22, 3.72, KYOTO.woodDark);
    staticVox.box(arch.x, 3.84, arch.z, 0.72, 0.2, 4.1, KYOTO.roof);
    staticVox.box(arch.x, 4.02, arch.z, 0.34, 0.14, 3.9, KYOTO.goldDeep);

    // Double-sided readable archway header sign (facing both inward & outward along X!)
    const aMat = createArchwaySignMaterial(arch.titleJa, arch.titleMy, arch.accent, ownedTex, ownedMats);
    const aGeo = trackGeo(new THREE.PlaneGeometry(2.75, 0.78));
    const faceA = new THREE.Mesh(aGeo, aMat);
    faceA.position.set(arch.x + 0.16, 3.22, arch.z);
    faceA.rotation.y = Math.PI / 2;
    faceA.raycast = () => {};
    group.add(faceA);

    const faceB = new THREE.Mesh(aGeo, aMat);
    faceB.position.set(arch.x - 0.16, 3.22, arch.z);
    faceB.rotation.y = -Math.PI / 2;
    faceB.raycast = () => {};
    group.add(faceB);
  }

  // ==========================================================================
  // 4. BURMESE + JAPANESE CAMPUS DIRECTORY SIGNBOARDS
  //    "JLPT N5–N1 ဂျပန်အလုပ်အကိုင် တက္ကသိုလ်"
  // ==========================================================================
  const addDirectorySignpost = (
    x: number,
    z: number,
    rotY: number,
    directionLabel: string,
    doubleSided = false,
  ) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const wx = (lx: number, lz: number) => x + lx * c + lz * s;
    const wz = (lx: number, lz: number) => z - lx * s + lz * c;

    for (const sx of [-0.95, 0.95]) {
      staticVox.box(wx(sx, 0), 0.14, wz(sx, 0), 0.24, 0.28, 0.24, KYOTO.stoneDark, rotY);
      staticVox.box(wx(sx, 0), 1.38, wz(sx, 0), 0.12, 2.24, 0.12, KYOTO.woodDark, rotY);
    }
    staticVox.box(x, 1.88, z, 2.28, 0.98, 0.12, KYOTO.charred, rotY);
    staticVox.box(x, 2.48, z, 2.52, 0.16, 0.44, KYOTO.roof, rotY);
    staticVox.box(x, 2.6, z, 2.46, 0.08, 0.16, KYOTO.gold, rotY);

    const dMat = createDirectorySignMaterial(directionLabel, ownedTex, ownedMats);
    const dGeo = trackGeo(new THREE.PlaneGeometry(2.14, 0.88));
    const front = new THREE.Mesh(dGeo, dMat);
    front.position.set(wx(0, 0.072), 1.88, wz(0, 0.072));
    front.rotation.y = rotY;
    front.raycast = () => {};
    group.add(front);

    if (doubleSided) {
      const back = new THREE.Mesh(dGeo, dMat);
      back.position.set(wx(0, -0.072), 1.88, wz(0, -0.072));
      back.rotation.y = rotY + Math.PI;
      back.raycast = () => {};
      group.add(back);
    }

    const hw = Math.abs(c) * 1.12 + Math.abs(s) * 0.28;
    const hd = Math.abs(s) * 1.12 + Math.abs(c) * 0.28;
    colliders.push({
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
    });
  };

  // 1) Grand Northern Promenade Directory Board (flanking the Northern Torii, facing South +Z!)
  addDirectorySignpost(-4.5, -13.55, 0, '← STEP 1: N5 · N4   |   N3   |   N2 · N1 →', true);
  // 2) West Academic Avenue Directory Board (facing East directly into West Archway!)
  addDirectorySignpost(-20.28, 2.5, Math.PI / 2, 'NORTH ↑  N5 · N4 · N3 · N2 · N1', false);
  // 3) East Career Avenue Directory Board (facing West directly into East Archway!)
  addDirectorySignpost(20.28, 2.5, -Math.PI / 2, 'NORTH ↑  N1 · N2 · N3 · N4 · N5', false);

  // ==========================================================================
  // 5. CAMPUS BENCHES, GARDEN FLOWER BORDERS, INSTANCED SAKURA TREES & LANTERNS
  // ==========================================================================
  // 5a. 6 Campus Wooden Benches tucked in inter-building pocket gardens & avenue edges
  const benchSpecs: ReadonlyArray<[number, number, number]> = [
    [-12.9, -16.65, 0],
    [-4.5, -16.65, 0],
    [4.5, -16.65, 0],
    [12.9, -16.65, 0],
    [-20.22, -5.2, Math.PI / 2],
    [20.22, -5.2, -Math.PI / 2],
  ];
  for (const [bx, bz, yaw] of benchSpecs) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const wx = (lx: number, lz: number) => bx + lx * c + lz * s;
    const wz = (lx: number, lz: number) => bz - lx * s + lz * c;
    staticVox.box(bx, 0.38, bz, 1.3, 0.08, 0.44, KYOTO.woodLight, yaw);
    staticVox.box(wx(0, -0.18), 0.62, wz(0, -0.18), 1.3, 0.28, 0.07, KYOTO.wood, yaw);
    staticVox.box(wx(-0.5, 0), 0.2, wz(-0.5, 0), 0.1, 0.38, 0.4, KYOTO.charred, yaw);
    staticVox.box(wx(0.5, 0), 0.2, wz(0.5, 0), 0.1, 0.38, 0.4, KYOTO.charred, yaw);
    const hw = Math.abs(c) * 0.68 + Math.abs(s) * 0.26;
    const hd = Math.abs(s) * 0.68 + Math.abs(c) * 0.26;
    colliders.push({ minX: bx - hw, maxX: bx + hw, minZ: bz - hd, maxZ: bz + hd });
  }

  // 5b. Raised Stone Garden Flower Borders between buildings & along boulevards
  const planterSpecs: ReadonlyArray<[number, number, number, number, string, string]> = [
    [-12.9, -19.8, 2.2, 0.72, '#F5A6C0', '#8CA8E8'],
    [-4.5, -19.8, 2.4, 0.72, '#28C295', '#F5C451'],
    [4.5, -19.8, 2.4, 0.72, '#F0A442', '#F5A6C0'],
    [12.9, -19.8, 2.2, 0.72, '#60A5FA', '#F5C451'],
    [-20.28, -1.6, 0.62, 2.1, '#F5A6C0', '#B296E6'],
    [20.28, -1.6, 0.62, 2.1, '#F5C451', '#F5A6C0'],
    [-20.28, 6.8, 0.62, 2.1, '#8CA8E8', '#F5A6C0'],
    [20.28, 6.8, 0.62, 2.1, '#28C295', '#F5C451'],
  ];
  for (let i = 0; i < planterSpecs.length; i += 1) {
    const [fx, fz, fw, fd, c1, c2] = planterSpecs[i];
    staticVox.box(fx, 0.14, fz, fw, 0.28, fd, KYOTO.stoneLight);
    staticVox.box(fx, 0.24, fz, fw - 0.16, 0.12, fd - 0.16, '#5A3F2D');
    const nx = Math.max(1, Math.round(fw / 0.52));
    const nz = Math.max(1, Math.round(fd / 0.52));
    for (let ix = 0; ix < nx; ix += 1) {
      for (let iz = 0; iz < nz; iz += 1) {
        const px = nx > 1 ? fx - (fw - 0.36) * 0.5 + (ix / (nx - 1)) * (fw - 0.36) : fx;
        const pz = nz > 1 ? fz - (fd - 0.36) * 0.5 + (iz / (nz - 1)) * (fd - 0.36) : fz;
        staticVox.box(px, 0.38, pz, 0.22, 0.18, 0.22, '#3C7E52');
        staticVox.box(px, 0.5, pz, 0.16, 0.12, 0.16, (ix + iz) % 2 === 0 ? c1 : c2);
      }
    }
    colliders.push({
      minX: fx - fw * 0.5,
      maxX: fx + fw * 0.5,
      minZ: fz - fd * 0.5,
      maxZ: fz + fd * 0.5,
    });
  }

  // 5c. 10 Instanced Campus Sakura Trees (Trunks in staticVox + 1 InstancedMesh Canopy = 1 extra draw call!)
  const sakuraTreeSpecs: ReadonlyArray<[number, number, number]> = [
    [-12.9, -18.35, 0.94],
    [-4.5, -18.35, 0.96],
    [4.5, -18.35, 0.96],
    [12.9, -18.35, 0.94],
    [-20.22, -10.8, 0.84],
    [-20.22, -7.8, 0.82],
    [-20.22, 9.2, 0.84],
    [20.22, -10.8, 0.84],
    [20.22, -7.8, 0.82],
    [20.22, 9.2, 0.84],
  ];
  for (const [tx, tz, sc] of sakuraTreeSpecs) {
    staticVox.cyl(tx, 0.02, 1.85 * sc, tz, 0.18 * sc, KYOTO.woodDark, 7, 0.12 * sc);
    staticVox.box(tx, 0.16, tz, 0.56 * sc, 0.26, 0.56 * sc, KYOTO.stoneDark);
    colliders.push({
      minX: tx - 0.28 * sc,
      maxX: tx + 0.28 * sc,
      minZ: tz - 0.28 * sc,
      maxZ: tz + 0.28 * sc,
    });
  }

  const crownVox = new VoxelBuilder();
  crownVox.box(0, 0, 0, 1.78, 0.94, 1.68, KYOTO.sakura);
  crownVox.box(0.46, 0.3, 0.22, 1.08, 0.72, 1.02, KYOTO.sakuraLight);
  crownVox.box(-0.48, 0.2, -0.2, 1.04, 0.68, 1.06, KYOTO.sakuraDeep);
  crownVox.box(0.04, 0.62, -0.04, 1.12, 0.54, 1.04, KYOTO.sakuraLight);
  const crownGeo = trackGeo(crownVox.geometry());
  const sakuraCanopyInst = new THREE.InstancedMesh(crownGeo, solidVoxMat, sakuraTreeSpecs.length);
  sakuraCanopyInst.castShadow = true;
  sakuraCanopyInst.receiveShadow = true;
  sakuraCanopyInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sakuraCanopyInst.raycast = () => {};
  group.add(sakuraCanopyInst);
  animatedMeshes.push(sakuraCanopyInst);

  // 5d. 14 Campus Stone Toro Lanterns + Warm Additive Halo Sprites
  const lanternPositions: ReadonlyArray<[number, number]> = [
    [-19.75, -13.55],
    [-13.9, -13.55],
    [-6.1, -13.55],
    [6.1, -13.55],
    [13.9, -13.55],
    [19.75, -13.55],
    [-16.85, -9.2],
    [-16.85, -2.5],
    [-16.85, 6.8],
    [-16.85, 13.35],
    [16.85, -9.2],
    [16.85, -2.5],
    [16.85, 6.8],
    [16.85, 13.35],
  ];

  const haloMat = trackMat(
    new THREE.SpriteMaterial({
      map: mats.haloTexture,
      color: new THREE.Color('#FFCA6E'),
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  const haloSprites: THREE.Sprite[] = [];
  for (const [lx, lz] of lanternPositions) {
    staticVox.cyl(lx, 0.02, 0.22, lz, 0.24, KYOTO.stoneDark, 6, 0.2);
    staticVox.cyl(lx, 0.22, 0.82, lz, 0.095, KYOTO.stone, 6, 0.085);
    staticVox.cyl(lx, 0.82, 0.94, lz, 0.22, KYOTO.stoneLight, 6, 0.16);
    glowVox.box(lx, 1.1, lz, 0.17, 0.24, 0.17, '#FFE29A');
    staticVox.cyl(lx, 1.24, 1.46, lz, 0.36, KYOTO.roof, 6, 0.09);
    staticVox.box(lx, 1.5, lz, 0.09, 0.09, 0.09, KYOTO.gold);

    const sp = new THREE.Sprite(haloMat);
    sp.position.set(lx, 1.12, lz);
    sp.scale.set(1.35, 1.35, 1);
    sp.raycast = () => {};
    group.add(sp);
    haloSprites.push(sp);

    colliders.push({
      minX: lx - 0.26,
      maxX: lx + 0.26,
      minZ: lz - 0.26,
      maxZ: lz + 0.26,
    });
  }

  // ==========================================================================
  // 6. FINALIZE MERGED VOXEL GEOMETRY BATCHES (Only 3 Draw Calls for All Static + Glow!)
  // ==========================================================================
  const flatGeo = trackGeo(flatVox.geometry());
  const flatMesh = new THREE.Mesh(flatGeo, solidVoxMat);
  flatMesh.receiveShadow = true;
  flatMesh.castShadow = false;
  flatMesh.raycast = () => {};
  group.add(flatMesh);

  const staticMesh = toonKit
    ? staticVox.mesh(toonKit, { outline: true, px: 1.45 })
    : new THREE.Mesh(staticVox.geometry(), solidVoxMat);
  trackGeo(staticMesh.geometry);
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  staticMesh.raycast = () => {};
  group.add(staticMesh);

  const glowGeo = trackGeo(glowVox.geometry());
  const glowMesh = new THREE.Mesh(glowGeo, glowVoxMat);
  glowMesh.raycast = () => {};
  group.add(glowMesh);

  // ==========================================================================
  // 7. ZERO-ALLOCATION FRAME UPDATE LOOP
  // ==========================================================================
  const update = (t: number): void => {
    // 1. Gently sway all 10 instanced sakura canopies
    for (let i = 0; i < sakuraTreeSpecs.length; i += 1) {
      const [tx, tz, sc] = sakuraTreeSpecs[i];
      _euler.set(
        Math.cos(t * 0.9 + i * 1.1) * 0.032,
        i * 0.9 + Math.sin(t * 0.55 + i) * 0.025,
        Math.sin(t * 1.12 + i * 0.85) * 0.038,
      );
      _dummy.position.set(tx, 2.08 * sc, tz);
      _dummy.rotation.copy(_euler);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      sakuraCanopyInst.setMatrixAt(i, _dummy.matrix);
    }
    sakuraCanopyInst.instanceMatrix.needsUpdate = true;

    // 2. Pulse glowing golden entrance mats & level accent rings
    for (let i = 0; i < doorPadMats.length; i += 1) {
      const wave = 0.5 + 0.5 * Math.sin(t * 3.1 + i * 0.8);
      doorPadMats[i].emissiveIntensity = 0.44 + wave * 0.34;
      doorRingMats[i].opacity = 0.54 + wave * 0.38;
    }

    // 3. Soft warm lantern halo breath
    haloMat.opacity = 0.38 + Math.sin(t * 2.4) * 0.06;

    // 4. Floating glowing emerald STEP 1 START HERE beacon above N5 基礎道場
    if (n5StartBeacon) {
      n5StartBeacon.position.y = 4.72 + Math.sin(t * 2.6) * 0.1;
    }

    // 5. Floating golden N1 · HSP +15 master crest rotation & levitation
    if (n1FloatingCrest) {
      n1FloatingCrest.position.y = 6.55 + Math.sin(t * 2.2) * 0.14;
      n1FloatingCrest.rotation.y = t * 1.15;
    }
  };

  // Prime instanced matrices at t = 0 so first frame renders crisply!
  update(0);

  const dispose = (): void => {
    group.removeFromParent();
    for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i += 1) ownedTex[i].dispose();
  };

  return {
    group,
    colliders,
    doorTriggers,
    animatedMeshes,
    hitMeshes,
    update,
    dispose,
  };
}
