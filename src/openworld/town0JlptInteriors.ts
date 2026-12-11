// 5 Distinct Enterable 3D Interior Rooms for Town 0 JLPT N5–N1 Work-Visa University Campus
// - N5: Tatami Kana Dojo (N5 基礎道場)
// - N4: SSW Work-Ready Training & Shift Center (N4 実務センター)
// - N3: Kyoto Business Briefing Room (N3 職場ブリッジ館)
// - N2: Imperial Glass Corporate Boardroom (N2 企業タワー)
// - N1: Golden Arashiyama Master Executive Hall (N1 高度専門職・極)
// Every room features ONE unmistakable glowing emerald-gold Main Learning Spot dead-center in front of Sensei + dotted walkway + bobbing 3D downward beacon arrow + glowing Exit Doorway Mat!
// Surrounding desks, bookshelves, listening booth & exam terminal serve as rich classroom ambiance (zero scattered pad clutter).
// Strictly single-sided inward walls (zero GTA camera occlusion), strictly layered floor heights (zero Z-fighting),
// zero per-frame allocations in update(t), ZERO Unicode emojis, 100% NFC Burmese Unicode.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, createToonKit, shade, type ToonKit } from '../components/kaigoVoxel';
import {
  createBlockyWorldNpc,
  type BlockyNpcRig,
  type WorldMaterialPack,
} from './worldMaterials';
import type { BlockyNpcAppearance } from './worldTypes';
import type { Town0BoxCollider, Town0JlptLevel } from './towns/town0JlptCampus';

// ============================================================================
// Public Types & Return Contract
// ============================================================================
export type Town0JlptStationSkill =
  | 'overview'
  | 'reading'
  | 'writing'
  | 'listening'
  | 'speaking'
  | 'mock'
  | 'exit';

export interface Town0JlptInteriorStation {
  id: string;
  skill: Town0JlptStationSkill;
  x: number;
  z: number;
  radius: number;
  labelMy: string;
  labelJa: string;
  accentHex: string;
}

export interface Town0JlptInteriorResult {
  level: Town0JlptLevel;
  group: THREE.Group;
  spawn: { x: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  colliders: Town0BoxCollider[];
  stations: Town0JlptInteriorStation[];
  hitMeshes: THREE.Object3D[];
  update: (t: number) => void;
  dispose: () => void;
}

// ============================================================================
// Room Dimensions & Strict Zero-Z-Fighting Y Layers
// ============================================================================
const ROOM_HALF_W = 6.2; // 12.4m wide
const ROOM_HALF_D = 5.2; // 10.4m deep
const WALL_H = 4.0;

const INT_Y = {
  FLOOR: 0.0,
  RUG: 0.024,
  WALKWAY_BASE: 0.032,
  PAD_RIM: 0.042,
  PAD_TOP: 0.056,
  PAD_DECAL: 0.064,
  PAD_RING: 0.072,
  PAD_PULSE: 0.078,
} as const;

// ============================================================================
// Level-Specific Architectural Theme Profiles
// ============================================================================
interface LevelInteriorTheme {
  level: Town0JlptLevel;
  deskHallJa: string;
  roomTitleJa: string;
  roomTitleMy: string;
  accentHex: string;
  wallHex: string;
  wainscotHex: string;
  trimHex: string;
  ceilingHex: string;
  rugHex: string;
  rugBorderHex: string;
  deskTopHex: string;
  deskBaseHex: string;
  lampGlowHex: string;
  lightHex: string;
  boardHeader: string;
  boardLines: readonly string[];
  boardBg: string;
  senseiNameJa: string;
  senseiAppearance: BlockyNpcAppearance;
  assistantAppearance: BlockyNpcAppearance;
}

const LEVEL_THEMES: Readonly<Record<Town0JlptLevel, LevelInteriorTheme>> = {
  N5: {
    level: 'N5',
    deskHallJa: 'N5 基礎道場',
    roomTitleJa: 'N5 基礎道場 · かなと日常会話',
    roomTitleMy: 'N5 အခြေခံ ဂျပန်စာ ဒိုဂျိုခန်းမ',
    accentHex: '#F48FB1',
    wallHex: '#F2E7D8',
    wainscotHex: '#A67247',
    trimHex: '#5C3B24',
    ceilingHex: '#8C6240',
    rugHex: '#9E384E',
    rugBorderHex: '#F4C46A',
    deskTopHex: '#C58E5C',
    deskBaseHex: '#5C3B24',
    lampGlowHex: '#FFE4A6',
    lightHex: '#FFF0D6',
    boardHeader: 'あいうえお · カタカナ · N5 基礎',
    boardLines: [
      'あ い う え お   か き く け こ',
      'はじめまして。よろしくお願いします。',
      'おはようございます · ありがとうございます',
      '時間・数字・買い物・駅の基本フレーズ',
    ],
    boardBg: '#281C24',
    senseiNameJa: 'ケンジ先生',
    senseiAppearance: {
      kind: 'human',
      scale: 1.04,
      skinHex: '#F3CAA6',
      hairHex: '#28222B',
      hairStyle: 'short',
      outfitStyle: 'kimono',
      topHex: '#2E4570',
      topAccentHex: '#F6EDE0',
      bottomHex: '#233454',
      scarfHex: '#F0B44C',
      shoeHex: '#5C3B24',
      glasses: true,
    },
    assistantAppearance: {
      kind: 'human',
      scale: 0.94,
      skinHex: '#F4CCA9',
      hairHex: '#251D24',
      hairStyle: 'ponytail',
      outfitStyle: 'student',
      topHex: '#D86C94',
      topAccentHex: '#FAF3E8',
      bottomHex: '#2D3750',
      shoeHex: '#634028',
    },
  },
  N4: {
    level: 'N4',
    deskHallJa: 'N4 実務センター',
    roomTitleJa: 'N4 実務センター · SSW / JFT',
    roomTitleMy: 'N4 SSW လုပ်ငန်းခွင်နှင့် JFT စင်တာ',
    accentHex: '#28C295',
    wallHex: '#EEF4F2',
    wainscotHex: '#218B6E',
    trimHex: '#2B3B48',
    ceilingHex: '#DCE5E8',
    rugHex: '#1D7C64',
    rugBorderHex: '#7EF0CB',
    deskTopHex: '#E8ECEF',
    deskBaseHex: '#2E4050',
    lampGlowHex: '#DFFCF3',
    lightHex: '#F2FFF9',
    boardHeader: 'シフト表 · SSW 5S · JFT-BASIC',
    boardLines: [
      '整理 (Seiri) · 整頓 (Seiton) · 清掃 (Seisou)',
      '早番 07:00  |  日勤 09:00  |  夜勤 17:00',
      '介護・外食・製造・建設 現場コミュニケーション',
      '安全確認・報連相・丁寧語トレーニング',
    ],
    boardBg: '#12292E',
    senseiNameJa: 'アオイ指導員',
    senseiAppearance: {
      kind: 'human',
      scale: 1.0,
      skinHex: '#F2C8A4',
      hairHex: '#241F26',
      hairStyle: 'bob',
      outfitStyle: 'nurse',
      topHex: '#F4FAF8',
      topAccentHex: '#28C295',
      bottomHex: '#2B424E',
      shoeHex: '#EAEFF0',
      glasses: true,
      clipboard: true,
    },
    assistantAppearance: {
      kind: 'human',
      scale: 0.96,
      skinHex: '#E8BC94',
      hairHex: '#1E1A22',
      hairStyle: 'short',
      outfitStyle: 'konbini',
      topHex: '#265468',
      topAccentHex: '#28C295',
      bottomHex: '#233242',
      shoeHex: '#333A46',
    },
  },
  N3: {
    level: 'N3',
    deskHallJa: 'N3 職場ブリッジ館',
    roomTitleJa: 'N3 職場ブリッジ館 · 特定技能2号',
    roomTitleMy: 'N3 ဂျပန်လုပ်ငန်းခွင် တံတားခန်းမ',
    accentHex: '#F0A442',
    wallHex: '#EFE3CE',
    wainscotHex: '#924436',
    trimHex: '#4E3222',
    ceilingHex: '#7A5438',
    rugHex: '#324868',
    rugBorderHex: '#F0A442',
    deskTopHex: '#BA8454',
    deskBaseHex: '#472E1E',
    lampGlowHex: '#FFDA8C',
    lightHex: '#FFF2DA',
    boardHeader: '報連相 · 特定技能2号 · 職場マネジメント',
    boardLines: [
      '報告 (Report) · 連絡 (Contact) · 相談 (Consult)',
      'シフト調整・クレーム対応・品質改善ミーティング',
      '敬語（尊敬語・謙譲語・丁寧語）実践演習',
      '職場トラブル解決・チームリーダー面接対策',
    ],
    boardBg: '#271B14',
    senseiNameJa: 'タカハシ主任',
    senseiAppearance: {
      kind: 'human',
      scale: 1.03,
      skinHex: '#F0C49E',
      hairHex: '#322A2A',
      hairStyle: 'short',
      outfitStyle: 'suit',
      topHex: '#3E4C66',
      topAccentHex: '#F0A442',
      bottomHex: '#293242',
      shoeHex: '#3A2820',
      glasses: true,
      mustache: true,
    },
    assistantAppearance: {
      kind: 'human',
      scale: 0.95,
      skinHex: '#F3CAA6',
      hairHex: '#2A2024',
      hairStyle: 'bob',
      outfitStyle: 'casual',
      topHex: '#C25A42',
      topAccentHex: '#FAF0DE',
      bottomHex: '#2E3648',
      shoeHex: '#5A3A28',
      clipboard: true,
    },
  },
  N2: {
    level: 'N2',
    deskHallJa: 'N2 企業タワー',
    roomTitleJa: 'N2 企業タワー · 技人国 / 正社員',
    roomTitleMy: 'N2 ဂျပန်ကုမ္ပဏီ ရုံးဝန်ထမ်း အစည်းအဝေးခန်း',
    accentHex: '#4F9BF0',
    wallHex: '#1A2944',
    wainscotHex: '#132036',
    trimHex: '#D8AB4C',
    ceilingHex: '#152238',
    rugHex: '#1F3A68',
    rugBorderHex: '#F0C058',
    deskTopHex: '#283854',
    deskBaseHex: '#141D30',
    lampGlowHex: '#DCEEFF',
    lightHex: '#EBF5FF',
    boardHeader: 'JLPT N2 · 技人国 / 正社員採用ボード',
    boardLines: [
      'ビジネスメール・企画書・稟議書ライティング',
      'IT / 貿易 / 営業 / 総合職 採用面接シミュレーション',
      '論説文読解・データ要約・会議プレゼンテーション',
      '年俸交渉・キャリア設計・敬語ビジネスプロトコル',
    ],
    boardBg: '#0E1A30',
    senseiNameJa: 'サトウ人事部長',
    senseiAppearance: {
      kind: 'human',
      scale: 1.04,
      skinHex: '#F1C7A2',
      hairHex: '#20222A',
      hairStyle: 'slick_exec',
      outfitStyle: 'suit',
      topHex: '#1E283C',
      topAccentHex: '#4F9BF0',
      bottomHex: '#161E2E',
      shoeHex: '#181B24',
      glasses: true,
    },
    assistantAppearance: {
      kind: 'human',
      scale: 0.97,
      skinHex: '#F3CAA6',
      hairHex: '#24202A',
      hairStyle: 'ponytail',
      outfitStyle: 'suit',
      topHex: '#2A3C5E',
      topAccentHex: '#F0C058',
      bottomHex: '#1F2C46',
      shoeHex: '#222634',
      clipboard: true,
    },
  },
  N1: {
    level: 'N1',
    deskHallJa: 'N1 高度専門職・極',
    roomTitleJa: 'N1 高度専門職・極 · 役員室',
    roomTitleMy: 'N1 အဆင့်မြင့်ပညာရှင် ရွှေနန်းဆောင် ခန်းမ',
    accentHex: '#F5C451',
    wallHex: '#1E1A28',
    wainscotHex: '#7D1F24',
    trimHex: '#E8B64C',
    ceilingHex: '#181420',
    rugHex: '#8E2026',
    rugBorderHex: '#F5C451',
    deskTopHex: '#32191E',
    deskBaseHex: '#1A1116',
    lampGlowHex: '#FFE8A4',
    lightHex: '#FFF0CE',
    boardHeader: 'N1 高度専門職・極 · HSP +15 POINTS',
    boardLines: [
      '高度人材ポイント制 +15点 · 最短1年永住ルート',
      '契約法務・経営戦略・新聞社説クリティカル読解',
      '役員最終面接・折衝交渉・高度な敬語運用',
      '総合模擬試験 (言語知識・読解・聴解 170分)',
    ],
    boardBg: '#2B1116',
    senseiNameJa: '黒田総長',
    senseiAppearance: {
      kind: 'human',
      scale: 1.06,
      skinHex: '#F0C5A0',
      hairHex: '#C6C8D2',
      hairStyle: 'slick_exec',
      outfitStyle: 'kimono',
      topHex: '#231D2B',
      topAccentHex: '#F5C451',
      bottomHex: '#1A1622',
      scarfHex: '#C83632',
      shoeHex: '#221B1E',
      glasses: true,
      mustache: true,
    },
    assistantAppearance: {
      kind: 'shiba',
      scale: 1.05,
      skinHex: '#D98A46',
      hairHex: '#F8EFE0',
      hairStyle: 'shiba',
      outfitStyle: 'suit',
      topHex: '#23293A',
      topAccentHex: '#D83B35',
      bottomHex: '#23293A',
      shoeHex: '#F8EFE0',
      managerMode: true,
    },
  },
};

// ============================================================================
// Canvas Texture Helpers (NFC Burmese + Crisp JP, ZERO Emojis)
// ============================================================================
function drawRoundedRect(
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

function createCanvasMat(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
  emissiveIntensity = 0.45,
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  ownedTex.push(tex);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: tex,
    emissiveIntensity,
    roughness: 0.5,
    metalness: 0.06,
  });
  ownedMats.push(mat);
  return mat;
}

function createStationPlaqueMaterial(
  labelJa: string,
  labelMy: string,
  accentHex: string,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  return createCanvasMat(
    512,
    160,
    (ctx, w, h) => {
      drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 20);
      ctx.fillStyle = '#141928';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = accentHex;
      ctx.stroke();

      drawRoundedRect(ctx, 16, 16, w - 32, h - 32, 12);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF5EA';
      ctx.font = '800 36px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(labelJa.normalize('NFC'), w * 0.5, 58, w - 48);

      ctx.fillStyle = accentHex;
      ctx.font = '700 26px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillText(labelMy.normalize('NFC'), w * 0.5, 114, w - 48);
    },
    ownedTex,
    ownedMats,
    0.58,
  );
}

function createMainStudyPadMaterial(
  level: Town0JlptLevel,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  return createCanvasMat(
    512,
    512,
    (ctx, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = w * 0.48;

      const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, r);
      grad.addColorStop(0, '#2AE0A9');
      grad.addColorStop(0.42, '#189B74');
      grad.addColorStop(0.82, '#0C5140');
      grad.addColorStop(1, '#082E26');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Double gold-and-mint concentric sanctuary rings
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#F5C451';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(110, 231, 200, 0.78)';
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(cx, cy, r - 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 8 golden compass diamonds around the perimeter
      ctx.fillStyle = '#FFE08A';
      for (let i = 0; i < 8; i += 1) {
        const ang = (i * Math.PI) / 4;
        const dx = cx + Math.cos(ang) * (r - 24);
        const dy = cy + Math.sin(ang) * (r - 24);
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(ang);
        ctx.fillRect(-5, -5, 10, 10);
        ctx.restore();
      }

      // Central golden circular Play emblem (pure Canvas geometry, ZERO Unicode emojis!)
      ctx.beginPath();
      ctx.arc(cx, cy - 68, 46, 0, Math.PI * 2);
      ctx.fillStyle = '#F5C451';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFF7D6';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 90);
      ctx.lineTo(cx + 24, cy - 68);
      ctx.lineTo(cx - 12, cy - 46);
      ctx.closePath();
      ctx.fillStyle = '#082B22';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFBF0';
      ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('START', cx, cy + 16, w - 120);

      ctx.fillStyle = '#FFE499';
      ctx.font = '700 32px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillText('စတင်သင်ယူမယ်'.normalize('NFC'), cx, cy + 72, w - 104);

      drawRoundedRect(ctx, cx - 84, cy + 108, 168, 40, 20);
      ctx.fillStyle = 'rgba(8, 28, 22, 0.82)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#6EE7C8';
      ctx.stroke();
      ctx.fillStyle = '#6EE7C8';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`JLPT ${level}`, cx, cy + 129);
    },
    ownedTex,
    ownedMats,
    0.72,
  );
}

function createSenseiDeskSignMaterial(
  deskHallJa: string,
  ownedTex: THREE.Texture[],
  ownedMats: THREE.Material[],
): THREE.MeshStandardMaterial {
  return createCanvasMat(
    640,
    176,
    (ctx, w, h) => {
      const bg = ctx.createLinearGradient(0, 6, 0, h - 6);
      bg.addColorStop(0, '#0E2D26');
      bg.addColorStop(1, '#0A191B');
      drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 22);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#28C295';
      ctx.stroke();

      drawRoundedRect(ctx, 16, 16, w - 32, h - 32, 14);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.72)';
      ctx.stroke();

      // Left emerald-gold vector play badge (ZERO emojis)
      ctx.beginPath();
      ctx.arc(68, h * 0.5, 32, 0, Math.PI * 2);
      ctx.fillStyle = '#28C295';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFE499';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(59, h * 0.5 - 15);
      ctx.lineTo(84, h * 0.5);
      ctx.lineTo(59, h * 0.5 + 15);
      ctx.closePath();
      ctx.fillStyle = '#07221B';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFDF5';
      ctx.font = '700 31px "MM Khyay", "MM Sanpya", "Plus Jakarta Sans", sans-serif';
      ctx.fillText('စတင်သင်ယူမယ် · START LESSON'.normalize('NFC'), w * 0.5 + 32, 62, w - 140);

      ctx.fillStyle = '#F5C451';
      ctx.font = '800 30px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(deskHallJa.normalize('NFC'), w * 0.5 + 32, 122, w - 140);
    },
    ownedTex,
    ownedMats,
    0.76,
  );
}

// ============================================================================
// Main Builder: buildTown0JlptInterior(level, mats, toonKit?)
// ============================================================================
export function buildTown0JlptInterior(
  level: Town0JlptLevel,
  mats: WorldMaterialPack,
  providedToonKit?: ToonKit,
): Town0JlptInteriorResult {
  const theme = LEVEL_THEMES[level];
  const group = new THREE.Group();
  group.name = `Town0JlptInterior_${level}`;

  const ownsToonKit = !providedToonKit;
  const toonKit = providedToonKit ?? createToonKit();

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];
  const colliders: Town0BoxCollider[] = [];
  const hitMeshes: THREE.Object3D[] = [];
  const padMats: THREE.MeshStandardMaterial[] = [];
  const ringMats: THREE.MeshBasicMaterial[] = [];
  const walkwayStepMats: THREE.MeshBasicMaterial[] = [];
  const pulseRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; offset: number }> = [];
  let mainBeaconGroup: THREE.Group | null = null;
  const npcRigs: Array<{ rig: BlockyNpcRig; homeYaw: number; role: 'sensei' | 'assistant' }> = [];
  let n1GoldenCrest: THREE.Group | null = null;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // ==========================================================================
  // 1. FLOOR, CARPET RUNNER & SINGLE-SIDED INWARD WALLS (Zero Z-Fight, Zero Camera Block!)
  // ==========================================================================
  const floorMat =
    level === 'N5'
      ? mats.tatamiFloor
      : level === 'N4'
        ? mats.clinicTile
        : level === 'N3'
          ? mats.woodFloor
          : level === 'N2'
            ? mats.wetCobblestone
            : mats.yakisugiWood;

  const floorMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(ROOM_HALF_W * 2 + 0.5, 0.18, ROOM_HALF_D * 2 + 0.5)),
    floorMat,
  );
  floorMesh.position.set(0, INT_Y.FLOOR - 0.09, 0);
  floorMesh.receiveShadow = true;
  floorMesh.raycast = () => {};
  group.add(floorMesh);

  // Decorative Central Rug / Runner strictly at y = 0.024 (2.4cm above floor!)
  const rugBorderMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.rugBorderHex, roughness: 0.78 }),
  );
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.rugHex, roughness: 0.88 }),
  );
  const rugBorder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 0.012, 6.2)), rugBorderMat);
  rugBorder.position.set(0, INT_Y.RUG - 0.012, 0.35);
  rugBorder.receiveShadow = true;
  rugBorder.raycast = () => {};
  group.add(rugBorder);

  const rugInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.15, 0.014, 5.85)), rugMat);
  rugInner.position.set(0, INT_Y.RUG - 0.007, 0.35);
  rugInner.receiveShadow = true;
  rugInner.raycast = () => {};
  group.add(rugInner);

  // Single-sided inward walls (FrontSide only -> South wall transparent from outside so GTA camera never clips!)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.wallHex,
      roughness: 0.86,
      metalness: level === 'N2' ? 0.14 : 0.02,
      side: THREE.FrontSide,
    }),
  );
  const wainscotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.wainscotHex,
      roughness: 0.78,
      metalness: level === 'N1' || level === 'N2' ? 0.16 : 0.03,
      side: THREE.FrontSide,
    }),
  );
  const ceilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.ceilingHex,
      roughness: 0.9,
      side: THREE.FrontSide,
    }),
  );

  const addInwardPlane = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rotY: number,
    mat: THREE.Material,
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    m.raycast = () => {};
    group.add(m);
    return m;
  };

  // Main upper walls
  addInwardPlane(ROOM_HALF_W * 2, WALL_H, 0, WALL_H * 0.5, -ROOM_HALF_D, 0, wallMat);
  addInwardPlane(ROOM_HALF_W * 2, WALL_H, 0, WALL_H * 0.5, ROOM_HALF_D, Math.PI, wallMat);
  addInwardPlane(ROOM_HALF_D * 2, WALL_H, -ROOM_HALF_W, WALL_H * 0.5, 0, Math.PI / 2, wallMat);
  addInwardPlane(ROOM_HALF_D * 2, WALL_H, ROOM_HALF_W, WALL_H * 0.5, 0, -Math.PI / 2, wallMat);

  // Lower wainscoting band (3cm inward so zero z-fight!)
  const wainH = 1.15;
  addInwardPlane(ROOM_HALF_W * 2, wainH, 0, wainH * 0.5, -ROOM_HALF_D + 0.03, 0, wainscotMat);
  addInwardPlane(ROOM_HALF_W * 2, wainH, 0, wainH * 0.5, ROOM_HALF_D - 0.03, Math.PI, wainscotMat);
  addInwardPlane(ROOM_HALF_D * 2, wainH, -ROOM_HALF_W + 0.03, wainH * 0.5, 0, Math.PI / 2, wainscotMat);
  addInwardPlane(ROOM_HALF_D * 2, wainH, ROOM_HALF_W - 0.03, wainH * 0.5, 0, -Math.PI / 2, wainscotMat);

  // Downward-facing ceiling plane
  const ceilMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(ROOM_HALF_W * 2, ROOM_HALF_D * 2)), ceilMat);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.set(0, WALL_H, 0);
  ceilMesh.raycast = () => {};
  group.add(ceilMesh);

  // ==========================================================================
  // 2. ARCHITECTURAL TRIM, THEMED NORTH WALL BACKDROP, WINDOWS & CEILING LAMPS
  // ==========================================================================
  const roomVox = new VoxelBuilder();
  const glowVox = new VoxelBuilder();

  // Corner pillars & ceiling rafters (North/West/East only on South corners so camera stays 100% clear)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      roomVox.box(
        sx * (ROOM_HALF_W - 0.12),
        WALL_H * 0.5,
        sz * (ROOM_HALF_D - 0.12),
        0.24,
        WALL_H,
        0.24,
        theme.trimHex,
      );
    }
  }
  for (const rz of [-3.4, -1.1, 1.2, 3.4]) {
    roomVox.box(0, WALL_H - 0.1, rz, ROOM_HALF_W * 2 - 0.25, 0.16, 0.18, theme.trimHex);
  }
  // North/West/East baseboard & wainscot cap rail
  roomVox.box(0, 1.18, -ROOM_HALF_D + 0.06, ROOM_HALF_W * 2 - 0.2, 0.09, 0.12, theme.trimHex);
  roomVox.box(-ROOM_HALF_W + 0.06, 1.18, 0, 0.12, 0.09, ROOM_HALF_D * 2 - 0.2, theme.trimHex);
  roomVox.box(ROOM_HALF_W - 0.06, 1.18, 0, 0.12, 0.09, ROOM_HALF_D * 2 - 0.2, theme.trimHex);

  // Side Glowing Atmospheric Windows (West & East walls)
  const addWallWindow = (x: number, y: number, z: number, w: number, h: number, rotY: number) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const wx = (lx: number, lz: number) => x + lx * c + lz * s;
    const wz = (lx: number, lz: number) => z - lx * s + lz * c;
    glowVox.box(wx(0, 0.05), y, wz(0, 0.05), w, h, 0.04, level === 'N2' ? '#70B2EE' : theme.lampGlowHex, rotY);
    roomVox.box(wx(0, 0.08), y + h * 0.5, wz(0, 0.08), w + 0.16, 0.09, 0.1, theme.trimHex, rotY);
    roomVox.box(wx(0, 0.08), y - h * 0.5, wz(0, 0.08), w + 0.16, 0.09, 0.12, theme.trimHex, rotY);
    roomVox.box(wx(0, 0.09), y, wz(0, 0.09), 0.05, h, 0.06, theme.trimHex, rotY);
    roomVox.box(wx(0, 0.09), y, wz(0, 0.09), w, 0.05, 0.06, theme.trimHex, rotY);
  };
  addWallWindow(-ROOM_HALF_W + 0.02, 2.32, -0.8, 2.2, 1.45, Math.PI / 2);
  addWallWindow(ROOM_HALF_W - 0.02, 2.32, -0.8, 2.2, 1.45, -Math.PI / 2);

  // North Wall Hero Feature: Unique per JLPT Level!
  if (level === 'N2') {
    // N2 Panoramic Imperial Kyoto-Tokyo Twilight Skyline Window behind HR Director!
    const skyMat = createCanvasMat(
      768,
      256,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#132448');
        g.addColorStop(0.55, '#2E5288');
        g.addColorStop(1, '#F29F68');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // City skyline tower silhouettes + illuminated office window dots
        const towers = [
          [40, 110, 62],
          [114, 155, 76],
          [202, 128, 58],
          [274, 175, 84],
          [372, 140, 66],
          [454, 185, 92],
          [560, 132, 68],
          [642, 160, 80],
        ];
        for (const [tx, th, tw] of towers) {
          ctx.fillStyle = '#121E36';
          ctx.fillRect(tx, h - th, tw, th);
          ctx.fillStyle = '#FFE49E';
          for (let wy = h - th + 12; wy < h - 14; wy += 16) {
            for (let wx = tx + 8; wx < tx + tw - 10; wx += 14) {
              if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 7, 8);
            }
          }
        }
        // Subtle brushed-gold header bar
        ctx.fillStyle = 'rgba(14, 24, 46, 0.78)';
        ctx.fillRect(160, 14, w - 320, 44);
        ctx.strokeStyle = '#F0C058';
        ctx.lineWidth = 3;
        ctx.strokeRect(160, 14, w - 320, 44);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#F8E7B4';
        ctx.font = '800 24px "Noto Sans JP", sans-serif';
        ctx.fillText(theme.boardHeader, w * 0.5, 37);
      },
      ownedTex,
      ownedMats,
      0.7,
    );
    const skyPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.6, 1.74)), skyMat);
    skyPlane.position.set(0, 2.49, -ROOM_HALF_D + 0.08);
    skyPlane.raycast = () => {};
    group.add(skyPlane);
    roomVox.box(0, 3.41, -ROOM_HALF_D + 0.1, 8.85, 0.1, 0.14, '#F0C058');
    roomVox.box(0, 1.57, -ROOM_HALF_D + 0.1, 8.85, 0.1, 0.14, '#F0C058');
  } else if (level === 'N1') {
    // N1 Grand Backlit Golden Arashiyama Folding Screen (金屏風) + Floating 3D Golden Crest!
    const screenMat = createCanvasMat(
      768,
      288,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#D49E32');
        g.addColorStop(0.5, '#F5CE6E');
        g.addColorStop(1, '#C48C26');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Folding screen panel creases
        ctx.strokeStyle = 'rgba(90, 52, 16, 0.45)';
        ctx.lineWidth = 4;
        for (let i = 1; i < 6; i += 1) {
          ctx.beginPath();
          ctx.moveTo((w / 6) * i, 0);
          ctx.lineTo((w / 6) * i, h);
          ctx.stroke();
        }
        // Stylized ink-gold Arashiyama mountain silhouette
        ctx.fillStyle = 'rgba(72, 26, 28, 0.32)';
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(150, 120);
        ctx.lineTo(310, 210);
        ctx.lineTo(480, 95);
        ctx.lineTo(640, 195);
        ctx.lineTo(w, 130);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // Central Crimson-Lacquer Master Emblem Plaque
        drawRoundedRect(ctx, 114, 40, w - 228, h - 80, 18);
        ctx.fillStyle = '#2B1015';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#F5C451';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#F5C451';
        ctx.font = '800 32px "Noto Sans JP", sans-serif';
        ctx.fillText(theme.boardHeader, w * 0.5, 92, w - 260);
        ctx.fillStyle = '#FAF2E2';
        ctx.font = '700 20px "Noto Sans JP", sans-serif';
        theme.boardLines.slice(0, 3).forEach((ln, idx) => {
          ctx.fillText(ln, w * 0.5, 140 + idx * 34, w - 268);
        });
      },
      ownedTex,
      ownedMats,
      0.56,
    );
    const screenPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.8, 1.74)), screenMat);
    screenPlane.position.set(0, 2.49, -ROOM_HALF_D + 0.08);
    screenPlane.raycast = () => {};
    group.add(screenPlane);
    roomVox.box(0, 3.41, -ROOM_HALF_D + 0.12, 8.1, 0.1, 0.16, '#C83632');
    roomVox.box(0, 1.57, -ROOM_HALF_D + 0.12, 8.1, 0.1, 0.16, '#C83632');

    // Twin golden floor torches flanking the North Sanctuary (positioned cleanly outside center screen text!)
    for (const tx of [-2.85, 2.85]) {
      roomVox.cyl(tx, 0, 1.48, -4.45, 0.1, '#261418', 8);
      roomVox.box(tx, 1.52, -4.45, 0.34, 0.08, 0.34, KYOTO.gold);
      glowVox.box(tx, 1.74, -4.45, 0.24, 0.34, 0.24, '#FFE89E');
    }

    // Rotating 3D Golden Master Crest framed cleanly on the East torch pedestal (zero overlap with center screen!)
    const crestG = new THREE.Group();
    crestG.position.set(2.85, 2.38, -4.45);
    const cMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F5C451',
        emissive: new THREE.Color('#E8A228'),
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.65,
      }),
    );
    const oct = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), cMat);
    const tor = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.032, 8, 20)), cMat);
    crestG.add(oct, tor);
    group.add(crestG);
    n1GoldenCrest = crestG;
  } else {
    // N5 / N4 / N3 Grand Classroom Teaching Board / Scroll Wall on North Wall (bottom y=1.62 cleanly above Sensei!)
    const boardMat = createCanvasMat(
      768,
      320,
      (ctx, w, h) => {
        drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 18);
        ctx.fillStyle = theme.boardBg;
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = theme.accentHex;
        ctx.stroke();

        // Top header bar
        drawRoundedRect(ctx, 26, 24, w - 52, 54, 12);
        ctx.fillStyle = theme.accentHex;
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#121520';
        ctx.font = '800 28px "Noto Sans JP", sans-serif';
        ctx.fillText(theme.boardHeader.normalize('NFC'), w * 0.5, 52, w - 80);

        // Lesson lines
        ctx.fillStyle = '#FAF5EC';
        ctx.font = '700 24px "Noto Sans JP", "MM Khyay", sans-serif';
        theme.boardLines.forEach((line, idx) => {
          ctx.fillText(line.normalize('NFC'), w * 0.5, 118 + idx * 48, w - 76);
        });
      },
      ownedTex,
      ownedMats,
      0.5,
    );
    const boardPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.2, 1.74)), boardMat);
    boardPlane.position.set(0, 2.49, -ROOM_HALF_D + 0.08);
    boardPlane.raycast = () => {};
    group.add(boardPlane);
    roomVox.box(0, 3.41, -ROOM_HALF_D + 0.1, 6.42, 0.1, 0.14, theme.trimHex);
    roomVox.box(0, 1.57, -ROOM_HALF_D + 0.1, 6.42, 0.1, 0.16, theme.trimHex);
  }

  // Room Title Banner mounted cleanly above the North Wall board and below the 4.0m ceiling
  const roomBannerMat = createStationPlaqueMaterial(
    theme.roomTitleJa,
    theme.roomTitleMy,
    theme.accentHex,
    ownedTex,
    ownedMats,
  );
  const roomBanner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 0.44)), roomBannerMat);
  roomBanner.position.set(0, 3.71, -ROOM_HALF_D + 0.18);
  roomBanner.raycast = () => {};
  group.add(roomBanner);

  // Mobile-Friendly Warm Interior PointLight + 3 Hanging Ceiling Lamps
  const ceilingLight = new THREE.PointLight(theme.lightHex, 2.05, 22, 1.25);
  ceilingLight.position.set(0, WALL_H - 0.5, 0);
  group.add(ceilingLight);

  const lampHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: mats.haloTexture,
      color: new THREE.Color(theme.lampGlowHex),
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (const [lx, lz] of [
    [-2.8, -1.6],
    [2.8, -1.6],
    [0, 1.6],
  ] as const) {
    const isModern = level === 'N4' || level === 'N2';
    roomVox.box(lx, WALL_H - 0.18, lz, 0.05, 0.36, 0.05, theme.trimHex);
    glowVox.box(lx, WALL_H - 0.42, lz, isModern ? 1.25 : 0.48, isModern ? 0.12 : 0.38, isModern ? 0.38 : 0.48, theme.lampGlowHex);
    const sp = new THREE.Sprite(lampHaloMat);
    sp.position.set(lx, WALL_H - 0.48, lz);
    sp.scale.set(2.1, 2.1, 1);
    sp.raycast = () => {};
    group.add(sp);
  }

  // ==========================================================================
  // 3. ONLY TWO STATIONS: MAIN LEARNING SPOT (DEAD-CENTER) + EXIT DOORWAY
  //    All 4 corner setups remain as rich classroom ambiance (ZERO scattered pads!)
  // ==========================================================================
  const stations: Town0JlptInteriorStation[] = [
    {
      id: 'main_lesson',
      skill: 'overview',
      x: 0,
      z: -0.65,
      radius: 2.15,
      labelMy: 'သင်ခန်းစာ စတင်မယ် (Duolingo)',
      labelJa: 'レッスン開始',
      accentHex: '#28C295',
    },
    {
      id: 'exit',
      skill: 'exit',
      x: 0,
      z: 4.48,
      radius: 1.15,
      labelMy: 'အပြင်ထွက်မယ်',
      labelJa: '出口 · Town 0',
      accentHex: '#E5534B',
    },
  ];

  // --- THE ONE UNMISTAKABLE MAIN LEARNING SPOT (x = 0, z = -0.65) + GLOWING DOTTED WALKWAY ---
  {
    const spotX = 0;
    const spotZ = -0.65;

    // 3a. Sleek glowing dotted carpet walkway straight from entrance spawn (0, 3.05) -> Main Learning Spot (0, -0.65)
    const walkwayRunnerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0D362C',
        emissive: new THREE.Color('#136A53'),
        emissiveIntensity: 0.36,
        roughness: 0.72,
      }),
    );
    const walkwayRunner = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.06, 0.012, 2.42)),
      walkwayRunnerMat,
    );
    walkwayRunner.position.set(0, INT_Y.WALKWAY_BASE - 0.006, 1.98);
    walkwayRunner.receiveShadow = true;
    walkwayRunner.raycast = () => {};
    group.add(walkwayRunner);

    const walkwayTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F5C451',
        emissive: new THREE.Color('#E8A828'),
        emissiveIntensity: 0.45,
        roughness: 0.45,
      }),
    );
    for (const tx of [-0.5, 0.5]) {
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.014, 2.42)), walkwayTrimMat);
      trim.position.set(tx, INT_Y.WALKWAY_BASE - 0.002, 1.98);
      trim.raycast = () => {};
      group.add(trim);
    }

    // 5 animated glowing stepping beacons guiding player eyes straight forward from spawn to the Main Learning Spot
    const stepDotGeo = trackGeo(new THREE.CircleGeometry(0.14, 20));
    const stepZList = [2.98, 2.5, 2.02, 1.54, 1.06];
    for (let i = 0; i < stepZList.length; i += 1) {
      const dotMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#6EE7C8' : '#F5C451',
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      walkwayStepMats.push(dotMat);
      const dot = new THREE.Mesh(stepDotGeo, dotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(0, INT_Y.PAD_RIM, stepZList[i]);
      dot.raycast = () => {};
      group.add(dot);
    }

    // 3b. Large Glowing Emerald-and-Gold Circular Floor Carpet / Holo-Pad (radius ~1.35m)
    const rimMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.44, 1.48, 0.014, 40)),
      walkwayTrimMat,
    );
    rimMesh.position.set(spotX, INT_Y.PAD_RIM - 0.007, spotZ);
    rimMesh.raycast = () => {};
    group.add(rimMesh);

    const mainPadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#20B88D',
        emissive: new THREE.Color('#28C295'),
        emissiveIntensity: 0.65,
        roughness: 0.36,
        metalness: 0.14,
      }),
    );
    padMats.push(mainPadMat);
    const mainPad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.35, 1.35, 0.016, 40)),
      mainPadMat,
    );
    mainPad.position.set(spotX, INT_Y.PAD_TOP - 0.008, spotZ);
    mainPad.userData.jlptStationId = 'main_lesson';
    mainPad.userData.jlptStationSkill = 'overview';
    mainPad.userData.jlptLevel = level;
    group.add(mainPad);
    hitMeshes.push(mainPad);

    // Crisp circular floor graphic decal (START / စတင်သင်ယူမယ် + golden play crest)
    const decalMat = createMainStudyPadMaterial(level, ownedTex, ownedMats);
    const decalMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.32, 40)), decalMat);
    decalMesh.rotation.x = -Math.PI / 2;
    decalMesh.position.set(spotX, INT_Y.PAD_DECAL, spotZ);
    decalMesh.userData.jlptStationId = 'main_lesson';
    decalMesh.userData.jlptStationSkill = 'overview';
    decalMesh.userData.jlptLevel = level;
    group.add(decalMesh);
    hitMeshes.push(decalMesh);

    // Static golden-emerald halo ring hugging the pad edge
    const mainRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#F5C451',
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ringMats.push(mainRingMat);
    const mainRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.35, 1.45, 44)), mainRingMat);
    mainRing.rotation.x = -Math.PI / 2;
    mainRing.position.set(spotX, INT_Y.PAD_RING, spotZ);
    mainRing.raycast = () => {};
    group.add(mainRing);

    // 2 Staggered Animated Expanding Pulse Rings (smooth emerald-gold ripple outward!)
    const pulseGeo = trackGeo(new THREE.RingGeometry(1.26, 1.39, 44));
    for (let i = 0; i < 2; i += 1) {
      const pRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: i === 0 ? '#28C295' : '#F5C451',
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const pRing = new THREE.Mesh(pulseGeo, pRingMat);
      pRing.rotation.x = -Math.PI / 2;
      pRing.position.set(spotX, INT_Y.PAD_PULSE + i * 0.003, spotZ);
      pRing.raycast = () => {};
      group.add(pRing);
      pulseRings.push({ mesh: pRing, mat: pRingMat, offset: i * 0.5 });
    }

    // Subtle soft glowing emerald perimeter curtain hugging the carpet base (0.28m tall)
    const auraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#28C295',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const auraMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.37, 1.37, 0.28, 40, 1, true)),
      auraMat,
    );
    auraMesh.position.set(spotX, INT_Y.PAD_TOP + 0.14, spotZ);
    auraMesh.raycast = () => {};
    group.add(auraMesh);

    // 3c. Crisp Animated Bobbing 3D Downward Beacon Arrow / Diamond hovering cleanly above pad (zero overlap with Sensei or North chalkboard!)
    const beaconG = new THREE.Group();
    beaconG.position.set(spotX, 1.26, spotZ + 0.12);

    const arrowGoldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F5C451',
        emissive: new THREE.Color('#F0A824'),
        emissiveIntensity: 0.78,
        roughness: 0.22,
        metalness: 0.52,
      }),
    );
    const arrowEmeraldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#28C295',
        emissive: new THREE.Color('#28C295'),
        emissiveIntensity: 0.82,
        roughness: 0.22,
        metalness: 0.3,
      }),
    );

    const arrowCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.19, 0.28, 6)), arrowGoldMat);
    arrowCone.rotation.x = Math.PI; // points straight DOWN onto the Main Learning Spot!
    arrowCone.position.set(0, -0.11, 0);
    arrowCone.raycast = () => {};
    beaconG.add(arrowCone);

    const arrowShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 6)), arrowEmeraldMat);
    arrowShaft.position.set(0, 0.1, 0);
    arrowShaft.raycast = () => {};
    beaconG.add(arrowShaft);

    const arrowDiamond = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), arrowEmeraldMat);
    arrowDiamond.position.set(0, 0.26, 0);
    arrowDiamond.raycast = () => {};
    beaconG.add(arrowDiamond);

    const arrowHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.022, 8, 24)), arrowGoldMat);
    arrowHalo.rotation.x = Math.PI / 2;
    arrowHalo.position.set(0, 0.05, 0);
    arrowHalo.raycast = () => {};
    beaconG.add(arrowHalo);

    // Forgiving invisible tap hitbox on the floating beacon arrow
    const beaconHit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.75, 0.85, 0.75)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    beaconHit.userData.jlptStationId = 'main_lesson';
    beaconHit.userData.jlptStationSkill = 'overview';
    beaconHit.userData.jlptLevel = level;
    beaconG.add(beaconHit);
    hitMeshes.push(beaconHit);

    group.add(beaconG);
    mainBeaconGroup = beaconG;
  }

  // ==========================================================================
  // 4. PURE VISUAL CLASSROOM AMBIANCE + SENSEI DESK SIGNBOARD + EXIT DOORWAY
  // ==========================================================================

  // --- AMBIANCE CORNER 1: READING & GRAMMAR DESK + BOOKSHELF (West-South: desk x=-4.45, z=0.95) ---
  {
    const dx = -4.45;
    const dz = 0.95;
    roomVox.box(dx, 0.78, dz, 1.35, 0.09, 1.85, theme.deskTopHex);
    for (const [ox, oz] of [[-0.58, -0.82], [0.58, -0.82], [-0.58, 0.82], [0.58, 0.82]]) {
      roomVox.box(dx + ox, 0.38, dz + oz, 0.09, 0.76, 0.09, theme.deskBaseHex);
    }
    roomVox.box(dx + 0.1, 0.85, dz + 0.15, 0.52, 0.05, 0.68, '#FAF5EA');
    roomVox.box(dx + 0.1, 0.86, dz + 0.15, 0.03, 0.06, 0.68, '#3B4254');
    roomVox.box(dx - 0.25, 0.92, dz - 0.52, 0.34, 0.18, 0.26, '#3D86C4');
    roomVox.box(dx - 0.25, 1.06, dz - 0.52, 0.3, 0.12, 0.24, '#E5534B');
    roomVox.box(dx - 0.25, 1.16, dz - 0.52, 0.28, 0.1, 0.22, '#28C295');
    roomVox.cyl(dx - 0.32, 0.82, 1.32, dz + 0.58, 0.04, KYOTO.charred, 6);
    glowVox.box(dx - 0.18, 1.32, dz + 0.58, 0.26, 0.18, 0.24, '#FFE6A0');
    roomVox.box(-5.88, 1.05, dz, 0.42, 2.1, 1.9, theme.deskBaseHex);
    const bCols = ['#E5534B', '#28C295', '#F0B44C', '#4F9BF0', '#F48FB1'];
    for (let s = 0; s < 3; s += 1) {
      for (let b = 0; b < 6; b += 1) {
        roomVox.box(-5.74, 0.52 + s * 0.55, dz - 0.68 + b * 0.27, 0.22, 0.34, 0.16, bCols[(s + b) % bCols.length]);
      }
    }
    colliders.push({ minX: -6.15, maxX: -3.72, minZ: -0.05, maxZ: 1.95 });
  }

  // --- AMBIANCE CORNER 2: KANA / KANJI WRITING DESK (West-North: desk x=-4.15, z=-2.55) ---
  {
    const dx = -4.15;
    const dz = -2.55;
    roomVox.box(dx, 0.78, dz, 1.85, 0.09, 1.22, theme.deskTopHex);
    for (const [ox, oz] of [[-0.82, -0.52], [0.82, -0.52], [-0.82, 0.52], [0.82, 0.52]]) {
      roomVox.box(dx + ox, 0.38, dz + oz, 0.09, 0.76, 0.09, theme.deskBaseHex);
    }
    glowVox.box(dx, 0.84, dz + 0.04, 0.78, 0.04, 0.62, '#FFF8E8');
    roomVox.box(dx - 0.62, 0.86, dz - 0.22, 0.26, 0.08, 0.34, '#242834');
    roomVox.cyl(dx + 0.62, 0.82, 1.14, dz - 0.22, 0.07, KYOTO.vermilion, 7);
    roomVox.cyl(dx + 0.62, 1.14, 1.38, dz - 0.22, 0.025, KYOTO.woodLight, 5);
    const kanjiScreenMat = createCanvasMat(
      256,
      192,
      (ctx, w, h) => {
        ctx.fillStyle = '#191D2B';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#F48FB1';
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.strokeStyle = 'rgba(244,143,177,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 16);
        ctx.lineTo(w * 0.5, h - 16);
        ctx.moveTo(16, h * 0.5);
        ctx.lineTo(w - 16, h * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFF7EA';
        ctx.font = '800 104px "Noto Sans JP", sans-serif';
        const sampleChar = level === 'N5' ? 'あ' : level === 'N4' ? '働' : level === 'N3' ? '職' : level === 'N2' ? '企' : '極';
        ctx.fillText(sampleChar, w * 0.5, h * 0.54);
      },
      ownedTex,
      ownedMats,
      0.65,
    );
    const kScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.84, 0.62)), kanjiScreenMat);
    kScreen.position.set(dx, 1.24, dz - 0.45);
    kScreen.rotation.y = 0.24;
    kScreen.raycast = () => {};
    group.add(kScreen);
    colliders.push({ minX: -5.18, maxX: -3.12, minZ: -3.25, maxZ: -1.85 });
  }

  // --- SENSEI PODIUM DESK (North Center: x=0, z=-3.35) + CRYSTAL-CLEAR FRONT APRON SIGNBOARD ---
  {
    const dx = 0;
    const dz = -3.35;
    // Sleek 0.68m table so Sensei's full head, face & upper outfit are 100% visible above the desk!
    roomVox.box(dx, 0.31, dz, 2.58, 0.62, 0.86, theme.deskBaseHex);
    roomVox.box(dx, 0.65, dz, 2.74, 0.06, 0.98, theme.deskTopHex);
    // Raised wooden instructor dais behind desk (+0.18m) elevating Sensei cleanly into view
    roomVox.box(dx, 0.09, -4.18, 1.72, 0.18, 0.96, theme.trimHex);
    roomVox.box(dx, 0.185, -4.18, 1.56, 0.02, 0.82, theme.deskTopHex);
    roomVox.cyl(dx - 0.88, 0.68, 0.9, dz + 0.16, 0.024, '#252A36', 6);
    roomVox.box(dx - 0.88, 0.92, dz + 0.2, 0.08, 0.07, 0.11, '#3D4556');
    roomVox.box(dx + 0.78, 0.71, dz + 0.12, 0.44, 0.05, 0.32, '#FAF5E8');

    colliders.push({ minX: -1.52, maxX: 1.52, minZ: -4.55, maxZ: -2.75 });

    // Glowing front apron signboard: "စတင်သင်ယူမယ် · START LESSON" + Level Hall Name (tap-clickable -> overview!)
    const deskSignMat = createSenseiDeskSignMaterial(theme.deskHallJa, ownedTex, ownedMats);
    const deskSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.28, 0.56)), deskSignMat);
    deskSign.position.set(0, 0.36, dz + 0.48);
    deskSign.userData.jlptStationId = 'main_lesson';
    deskSign.userData.jlptStationSkill = 'overview';
    deskSign.userData.jlptLevel = level;
    group.add(deskSign);
    hitMeshes.push(deskSign);

    // Forgiving invisible tap hitbox across the entire Sensei desk
    const deskHit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.78, 0.88, 1.06)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    deskHit.position.set(dx, 0.44, dz);
    deskHit.userData.jlptStationId = 'main_lesson';
    deskHit.userData.jlptStationSkill = 'overview';
    deskHit.userData.jlptLevel = level;
    group.add(deskHit);
    hitMeshes.push(deskHit);
  }

  // --- AMBIANCE CORNER 3: DUAL-TRACK LISTENING BOOTH (East-South: booth x=+4.45, z=0.95) ---
  {
    const dx = 4.45;
    const dz = 0.95;
    roomVox.box(dx + 0.65, 1.15, dz, 0.18, 2.3, 2.05, '#253244');
    roomVox.box(dx, 1.15, dz - 0.98, 1.4, 2.3, 0.16, '#253244');
    roomVox.box(dx, 2.28, dz, 1.48, 0.14, 2.1, '#1E2838');
    for (let r = 0; r < 4; r += 1) {
      roomVox.box(dx + 0.52, 0.68 + r * 0.36, dz, 0.06, 0.22, 1.72, '#28C295');
    }
    roomVox.box(dx, 0.78, dz, 1.12, 0.09, 1.72, theme.deskTopHex);
    roomVox.box(dx, 0.38, dz, 0.96, 0.74, 1.56, theme.deskBaseHex);
    roomVox.cyl(dx - 0.15, 0.82, 1.16, dz + 0.45, 0.03, '#D4DCE6', 6);
    roomVox.box(dx - 0.15, 1.16, dz + 0.45, 0.28, 0.05, 0.08, '#28C295');
    roomVox.box(dx - 0.28, 1.06, dz + 0.45, 0.09, 0.16, 0.14, '#242A38');
    roomVox.box(dx - 0.02, 1.06, dz + 0.45, 0.09, 0.16, 0.14, '#242A38');
    const audioMat = createCanvasMat(
      256,
      160,
      (ctx, w, h) => {
        ctx.fillStyle = '#0F1C26';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#28C295';
        ctx.lineWidth = 5;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#28C295';
        ctx.font = '800 20px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DUAL-TRACK 聴解', w * 0.5, 32);
        for (let i = 0; i < 14; i += 1) {
          const bh = 24 + ((i * 29 + 11) % 62);
          ctx.fillStyle = i % 2 === 0 ? '#28C295' : '#60A5FA';
          ctx.fillRect(22 + i * 15, h - 22 - bh, 9, bh);
        }
      },
      ownedTex,
      ownedMats,
      0.7,
    );
    const audioScr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.92, 0.58)), audioMat);
    audioScr.position.set(dx + 0.42, 1.38, dz - 0.15);
    audioScr.rotation.y = -Math.PI / 2;
    audioScr.raycast = () => {};
    group.add(audioScr);
    colliders.push({ minX: 3.72, maxX: 6.15, minZ: -0.1, maxZ: 2.02 });
  }

  // --- AMBIANCE CORNER 4: TIMED JLPT MOCK EXAM TERMINAL (East-North: kiosk x=+4.15, z=-2.55) ---
  {
    const dx = 4.15;
    const dz = -2.55;
    roomVox.box(dx, 0.78, dz, 1.85, 0.09, 1.22, theme.deskTopHex);
    roomVox.box(dx, 0.38, dz, 1.68, 0.74, 1.05, theme.deskBaseHex);
    roomVox.box(dx - 0.88, 1.28, dz - 0.05, 0.09, 0.96, 1.15, '#253044');
    roomVox.box(dx + 0.88, 1.28, dz - 0.05, 0.09, 0.96, 1.15, '#253044');
    roomVox.box(dx, 1.28, dz - 0.56, 1.84, 0.96, 0.09, '#253044');
    roomVox.box(dx, 0.85, dz + 0.24, 0.62, 0.04, 0.24, '#242A36');
    glowVox.box(dx, 1.82, dz - 0.54, 1.56, 0.1, 0.1, '#E5534B');

    const examScrMat = createCanvasMat(
      256,
      160,
      (ctx, w, h) => {
        ctx.fillStyle = '#181422';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#E5534B';
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FF7B72';
        ctx.font = '800 24px "Noto Sans JP", sans-serif';
        ctx.fillText(`JLPT ${level} 模擬試験`, w * 0.5, 42);
        ctx.fillStyle = '#FFE08A';
        ctx.font = '800 44px "Plus Jakarta Sans", monospace';
        ctx.fillText('45:00', w * 0.5, 94);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('TIMED MOCK CBT', w * 0.5, 134);
      },
      ownedTex,
      ownedMats,
      0.72,
    );
    const examScr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.06, 0.66)), examScrMat);
    examScr.position.set(dx, 1.26, dz - 0.45);
    examScr.rotation.y = -0.18;
    examScr.raycast = () => {};
    group.add(examScr);
    colliders.push({ minX: 3.12, maxX: 5.18, minZ: -3.25, maxZ: -1.85 });
  }

  // --- GLOWING EXIT DOORWAY MAT (South Center: door z=+5.2, pad z=+4.48) ---
  {
    const doorPanelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: shade(theme.trimHex, 1.2), roughness: 0.72, side: THREE.FrontSide }),
    );
    const doorFrameMat = trackMat(
      new THREE.MeshStandardMaterial({ color: theme.trimHex, roughness: 0.72, side: THREE.FrontSide }),
    );
    const handleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: KYOTO.gold, roughness: 0.35, metalness: 0.55, side: THREE.FrontSide }),
    );
    // All single-sided inward planes facing -Z so camera pulled back past South wall NEVER clips!
    addInwardPlane(1.82, 2.42, 0, 1.21, ROOM_HALF_D - 0.036, Math.PI, doorPanelMat);
    addInwardPlane(0.18, 2.6, -0.98, 1.3, ROOM_HALF_D - 0.062, Math.PI, doorFrameMat);
    addInwardPlane(0.18, 2.6, 0.98, 1.3, ROOM_HALF_D - 0.062, Math.PI, doorFrameMat);
    addInwardPlane(2.16, 0.18, 0, 2.54, ROOM_HALF_D - 0.062, Math.PI, doorFrameMat);
    addInwardPlane(0.08, 0.24, 0.62, 1.18, ROOM_HALF_D - 0.085, Math.PI, handleMat);

    const exitRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.012, 0.96)), mats.darkMetal);
    exitRim.position.set(0, INT_Y.PAD_RIM - 0.006, 4.48);
    exitRim.raycast = () => {};
    group.add(exitRim);

    const exitPadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E5534B',
        emissive: new THREE.Color('#E5534B'),
        emissiveIntensity: 0.54,
        roughness: 0.42,
        metalness: 0.1,
      }),
    );
    padMats.push(exitPadMat);
    const exitPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.014, 0.78)), exitPadMat);
    exitPad.position.set(0, INT_Y.PAD_TOP - 0.007, 4.48);
    exitPad.userData.jlptStationId = 'exit';
    exitPad.userData.jlptStationSkill = 'exit';
    exitPad.userData.jlptLevel = level;
    group.add(exitPad);
    hitMeshes.push(exitPad);

    const exitRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#E5534B',
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ringMats.push(exitRingMat);
    const exitRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.74, 0.85, 28)), exitRingMat);
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, INT_Y.PAD_RING, 4.48);
    exitRing.raycast = () => {};
    group.add(exitRing);

    const exitPlaqueMat = createStationPlaqueMaterial(
      '出口 · Town 0',
      'အပြင်ထွက်မယ်',
      '#E5534B',
      ownedTex,
      ownedMats,
    );
    const exitPlaque = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.72, 0.52)), exitPlaqueMat);
    exitPlaque.position.set(0, 2.94, ROOM_HALF_D - 0.11);
    exitPlaque.rotation.y = Math.PI;
    exitPlaque.userData.jlptStationId = 'exit';
    exitPlaque.userData.jlptStationSkill = 'exit';
    exitPlaque.userData.jlptLevel = level;
    group.add(exitPlaque);
    hitMeshes.push(exitPlaque);
  }

  // ==========================================================================
  // 5. ANIMATED BLOCKY SENSEI / INTERVIEWER + ASSISTANT NPCs
  // ==========================================================================
  const senseiRig = createBlockyWorldNpc(
    {
      id: `jlpt_${level.toLowerCase()}_sensei`,
      accentHex: theme.accentHex,
      appearance: theme.senseiAppearance,
    },
    toonKit,
  );
  // Stands atop the +0.18m wooden dais so Sensei's full face & shoulders rise clearly over the 0.68m desk;
  // tapping Sensei opens the Duolingo Lesson Path ('overview') cleanly!
  senseiRig.root.position.set(0, 0.195, -4.18);
  senseiRig.root.rotation.y = 0; // faces South (+Z) toward entering player!
  senseiRig.setBeaconVisible(false);
  senseiRig.hitMesh.userData.jlptStationId = 'main_lesson';
  senseiRig.hitMesh.userData.jlptStationSkill = 'overview';
  senseiRig.hitMesh.userData.jlptLevel = level;
  group.add(senseiRig.root);
  hitMeshes.push(senseiRig.hitMesh);
  npcRigs.push({ rig: senseiRig, homeYaw: 0, role: 'sensei' });

  const assistantRig = createBlockyWorldNpc(
    {
      id: `jlpt_${level.toLowerCase()}_assistant`,
      accentHex: theme.accentHex,
      appearance: theme.assistantAppearance,
    },
    toonKit,
  );
  // Classroom ambiance assistant (competing overhead beacon disabled so only the center Main Learning Spot shines!)
  assistantRig.root.position.set(-3.95, INT_Y.FLOOR, -3.85);
  assistantRig.root.rotation.y = 0.28;
  assistantRig.setBeaconVisible(false);
  assistantRig.hitMesh.userData.jlptStationId = 'main_lesson';
  assistantRig.hitMesh.userData.jlptStationSkill = 'overview';
  assistantRig.hitMesh.userData.jlptLevel = level;
  group.add(assistantRig.root);
  hitMeshes.push(assistantRig.hitMesh);
  colliders.push({ minX: -4.35, maxX: -3.55, minZ: -4.25, maxZ: -3.45 });
  npcRigs.push({ rig: assistantRig, homeYaw: 0.28, role: 'assistant' });

  // ==========================================================================
  // 6. FINALIZE MERGED ROOM FURNITURE & GLOW VOXELS (Only 2 Draw Calls!)
  // ==========================================================================
  const roomMesh = roomVox.mesh(toonKit, { outline: true, px: 1.3 });
  trackGeo(roomMesh.geometry);
  roomMesh.castShadow = true;
  roomMesh.receiveShadow = true;
  roomMesh.raycast = () => {};
  group.add(roomMesh);

  const glowMesh = glowVox.mesh(toonKit, { outline: false, unlit: true });
  trackGeo(glowMesh.geometry);
  glowMesh.raycast = () => {};
  group.add(glowMesh);

  // ==========================================================================
  // 7. ZERO-ALLOCATION UPDATE LOOP
  // ==========================================================================
  let lastT = -1;

  const update = (t: number): void => {
    const dt = lastT < 0 ? 0.016 : Math.min(0.08, Math.max(0.001, t - lastT));
    lastT = t;

    // 1. Pulse glowing Main Learning Spot & Exit mats/rings
    for (let i = 0; i < padMats.length; i += 1) {
      const wave = 0.5 + 0.5 * Math.sin(t * 3.2 + i * 0.9);
      padMats[i].emissiveIntensity = 0.48 + wave * 0.42;
      ringMats[i].opacity = 0.58 + wave * 0.36;
    }

    // 2. Forward-chasing glow wave along dotted entrance walkway -> Main Learning Spot
    for (let i = 0; i < walkwayStepMats.length; i += 1) {
      const chase = 0.5 + 0.5 * Math.sin(t * 4.4 - i * 0.85);
      walkwayStepMats[i].opacity = 0.34 + chase * 0.62;
    }

    // 3. Expanding emerald-gold pulse rings radiating from the Main Learning Spot
    for (let i = 0; i < pulseRings.length; i += 1) {
      const pr = pulseRings[i];
      const phase = (t * 0.62 + pr.offset) % 1;
      const sc = 1.0 + phase * 0.52;
      pr.mesh.scale.set(sc, sc, 1);
      const fade = 1 - phase;
      pr.mat.opacity = fade * fade * 0.82;
    }

    // 4. Crisp bobbing & spinning 3D downward beacon arrow hovering cleanly above pad at y = 1.26
    if (mainBeaconGroup) {
      mainBeaconGroup.position.y = 1.26 + Math.sin(t * 2.8) * 0.06;
      mainBeaconGroup.rotation.y = t * 1.35;
    }

    // 5. Animate Sensei / Interviewer & Assistant blocky NPCs (waving, nodding, blinking!)
    for (let i = 0; i < npcRigs.length; i += 1) {
      const item = npcRigs[i];
      const cycle = (t + i * 2.5) % 7.5;
      const mode = item.role === 'sensei'
        ? (cycle < 2.2 ? 'wave' : cycle < 5.0 ? 'talk' : 'idle')
        : (cycle < 1.8 ? 'wave' : 'idle');
      item.rig.setExpression(mode === 'wave' || mode === 'talk' ? 'happy' : 'normal');
      item.rig.updatePose(mode, t, dt);
    }

    // 6. Rotate N1 Golden Master Crest if present
    if (n1GoldenCrest) {
      n1GoldenCrest.rotation.y = t * 1.1;
      n1GoldenCrest.position.y = 2.38 + Math.sin(t * 2.4) * 0.06;
    }
  };

  // Prime poses on frame 0
  update(0);

  const dispose = (): void => {
    group.removeFromParent();
    for (let i = 0; i < npcRigs.length; i += 1) {
      npcRigs[i].rig.dispose();
    }
    for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i += 1) ownedTex[i].dispose();
    if (ownsToonKit) {
      toonKit.dispose();
    }
  };

  return {
    level,
    group,
    spawn: { x: 0, z: 3.05, yaw: Math.PI },
    bounds: {
      minX: -ROOM_HALF_W + 0.45,
      maxX: ROOM_HALF_W - 0.45,
      minZ: -ROOM_HALF_D + 0.45,
      maxZ: ROOM_HALF_D - 0.45,
    },
    colliders,
    stations,
    hitMeshes,
    update,
    dispose,
  };
}
