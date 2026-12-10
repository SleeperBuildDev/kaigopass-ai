// KaigoPass AI — Blocky Avatar Outfit Skinning, 5 Legendary 3D Aura VFX,
// 14 Emotes (6 Full 3D Legendary World-VFX Spectacles) & 3D Duel Victory Trophy.
// Attaches cleanly to BOTH local createStudentAvatar AND remote/companion blocky avatars.
// Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode, mobile-fast & leak-free.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, shade, type ToonKit } from '../components/kaigoVoxel';
import {
  DEFAULT_EQUIPPED_OUTFIT,
  getEmoteById,
  getOutfitById,
  type EmoteDef,
  type OutfitDef,
} from './cosmeticsCatalog';

export interface StudentAvatarRigParts {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  baseTorsoMesh: THREE.Object3D | null;
  baseArmLMesh: THREE.Object3D | null;
  baseArmRMesh: THREE.Object3D | null;
  baseLegLMesh: THREE.Object3D | null;
  baseLegRMesh: THREE.Object3D | null;
}

export function extractStudentRigParts(root: THREE.Group): StudentAvatarRigParts | null {
  const bodyPivot = root.children.find((c) => c instanceof THREE.Group) as THREE.Group | undefined;
  if (!bodyPivot || bodyPivot.children.length < 3) return null;

  const torsoGroup = bodyPivot.children[0] as THREE.Group | undefined;
  const legL = bodyPivot.children[1] as THREE.Group | undefined;
  const legR = bodyPivot.children[2] as THREE.Group | undefined;
  if (!torsoGroup || !legL || !legR || torsoGroup.children.length < 4) return null;

  const baseTorsoMesh = torsoGroup.children[0] ?? null;
  const headGroup = torsoGroup.children[1] as THREE.Group | undefined;
  const armL = torsoGroup.children[2] as THREE.Group | undefined;
  const armR = torsoGroup.children[3] as THREE.Group | undefined;
  if (!headGroup || !armL || !armR) return null;

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    armL,
    armR,
    legL,
    legR,
    baseTorsoMesh,
    baseArmLMesh: armL.children[0] ?? null,
    baseArmRMesh: armR.children[0] ?? null,
    baseLegLMesh: legL.children[0] ?? null,
    baseLegRMesh: legR.children[0] ?? null,
  };
}

interface OwnedResources {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  texs: THREE.Texture[];
}

function disposeResources(res: OwnedResources): void {
  for (const g of res.geos) g.dispose();
  for (const m of res.mats) m.dispose();
  for (const t of res.texs) t.dispose();
  res.geos.length = 0;
  res.mats.length = 0;
  res.texs.length = 0;
}

function makeBubbleTexture(
  lineTop: string,
  lineBottom: string,
  accentHex: string,
  isBanner = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isBanner ? 512 : 420;
  canvas.height = isBanner ? 128 : 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    const r = isBanner ? 24 : 26;

    ctx.clearRect(0, 0, w, h);

    // Dark Kyoto glass capsule
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (isBanner) {
      grad.addColorStop(0, 'rgba(38, 16, 10, 0.94)');
      grad.addColorStop(0.5, 'rgba(62, 26, 12, 0.96)');
      grad.addColorStop(1, 'rgba(38, 16, 10, 0.94)');
    } else {
      grad.addColorStop(0, 'rgba(16, 20, 32, 0.92)');
      grad.addColorStop(1, 'rgba(24, 30, 46, 0.92)');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 20, r);
    ctx.fill();

    ctx.lineWidth = isBanner ? 5 : 4;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    // Pointer triangle on speech bubbles
    if (!isBanner) {
      ctx.fillStyle = 'rgba(20, 25, 39, 0.94)';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 12, h - 13);
      ctx.lineTo(w * 0.5 + 12, h - 13);
      ctx.lineTo(w * 0.5, h - 2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isBanner) {
      ctx.font = '800 44px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#FFF4CC';
      ctx.fillText(lineTop, w * 0.5, h * 0.48);
    } else {
      ctx.font = '700 28px "Noto Sans JP", sans-serif';
      ctx.fillStyle = '#FFF7E4';
      ctx.fillText(lineTop, w * 0.5, 40);

      ctx.font = '700 22px "Noto Sans Myanmar", "Padauk", sans-serif';
      ctx.fillStyle = accentHex;
      ctx.fillText(lineBottom, w * 0.5, 74);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function makeKanjiCrestTexture(kanji: string, primaryHex: string, bgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grd = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grd.addColorStop(0, bgHex);
    grd.addColorStop(0.7, 'rgba(20, 24, 38, 0.72)');
    grd.addColorStop(1, 'rgba(20, 24, 38, 0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Noto Sans JP", serif';
    ctx.fillStyle = '#FFFDF5';
    ctx.fillText(kanji, 128, 132);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

interface AuraRuntime {
  group: THREE.Group;
  res: OwnedResources;
  update: (dt: number, t: number, speed: number) => void;
}

interface ActiveEmoteRuntime {
  def: EmoteDef;
  elapsed: number;
  vfxGroup: THREE.Group;
  bubbleSprite: THREE.Sprite;
  res: OwnedResources;
  updateVfx: (dt: number, t: number, progress: number) => void;
}

interface VictoryTrophyRuntime {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  res: OwnedResources;
  trophyPivot: THREE.Group;
  sparkles: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
  }>;
}

export interface AvatarCosmeticController {
  getOutfitId: () => string;
  applyOutfit: (outfitId: string) => void;
  triggerEmote: (emoteId: string) => void;
  stopEmote: () => void;
  getActiveEmoteId: () => string | null;
  isHostingJoinableDance: () => boolean;
  triggerVictoryTrophy: () => void;
  update: (dt: number, t: number, moveSpeed: number) => void;
  dispose: () => void;
}

export function createAvatarCosmeticController(
  avatarRoot: THREE.Group,
  toonKit: ToonKit,
  options?: { bubbleOffsetY?: number; initialOutfitId?: string },
): AvatarCosmeticController {
  const parts = extractStudentRigParts(avatarRoot);
  const bubbleOffsetY = options?.bubbleOffsetY ?? 1.98;

  // Dedicated anchor groups mounted onto the rig skeleton
  const outfitTorsoAnchor = new THREE.Group();
  const outfitHeadAnchor = new THREE.Group();
  const outfitArmLAnchor = new THREE.Group();
  const outfitArmRAnchor = new THREE.Group();
  const outfitLegLAnchor = new THREE.Group();
  const outfitLegRAnchor = new THREE.Group();
  const auraAnchor = new THREE.Group();
  const vfxAnchor = new THREE.Group();

  if (parts) {
    parts.torsoGroup.add(outfitTorsoAnchor);
    parts.headGroup.add(outfitHeadAnchor);
    parts.armL.add(outfitArmLAnchor);
    parts.armR.add(outfitArmRAnchor);
    parts.legL.add(outfitLegLAnchor);
    parts.legR.add(outfitLegRAnchor);
  }
  avatarRoot.add(auraAnchor);
  avatarRoot.add(vfxAnchor);

  const outfitRes: OwnedResources = { geos: [], mats: [], texs: [] };
  let currentOutfitId: string = DEFAULT_EQUIPPED_OUTFIT;
  let currentAura: AuraRuntime | null = null;
  let activeEmote: ActiveEmoteRuntime | null = null;
  let victoryTrophy: VictoryTrophyRuntime | null = null;
  let kitsuneTailL: THREE.Group | null = null;
  let kitsuneTailR: THREE.Group | null = null;

  const setBaseMeshesVisible = (visible: boolean) => {
    if (!parts) return;
    if (parts.baseTorsoMesh) parts.baseTorsoMesh.visible = visible;
    if (parts.baseArmLMesh) parts.baseArmLMesh.visible = visible;
    if (parts.baseArmRMesh) parts.baseArmRMesh.visible = visible;
    if (parts.baseLegLMesh) parts.baseLegLMesh.visible = visible;
    if (parts.baseLegRMesh) parts.baseLegRMesh.visible = visible;
  };

  const clearOutfitMeshes = () => {
    outfitTorsoAnchor.clear();
    outfitHeadAnchor.clear();
    outfitArmLAnchor.clear();
    outfitArmRAnchor.clear();
    outfitLegLAnchor.clear();
    outfitLegRAnchor.clear();
    kitsuneTailL = null;
    kitsuneTailR = null;
    disposeResources(outfitRes);
  };

  const clearAura = () => {
    if (!currentAura) return;
    auraAnchor.remove(currentAura.group);
    disposeResources(currentAura.res);
    currentAura = null;
  };

  const clearEmote = () => {
    if (!activeEmote) return;
    vfxAnchor.remove(activeEmote.vfxGroup);
    vfxAnchor.remove(activeEmote.bubbleSprite);
    disposeResources(activeEmote.res);
    activeEmote = null;
  };

  const clearTrophy = () => {
    if (!victoryTrophy) return;
    vfxAnchor.remove(victoryTrophy.group);
    disposeResources(victoryTrophy.res);
    victoryTrophy = null;
  };

  const addVoxMesh = (
    anchor: THREE.Group,
    vox: VoxelBuilder,
    opts?: { outline?: boolean; unlit?: boolean; px?: number },
  ): THREE.Mesh => {
    const m = vox.mesh(toonKit, {
      outline: opts?.outline ?? true,
      unlit: opts?.unlit ?? false,
      px: opts?.px ?? 1.5,
    });
    m.raycast = () => {};
    outfitRes.geos.push(m.geometry);
    anchor.add(m);
    return m;
  };

  // ==========================================================================
  // 1. Build Styled Blocky Outfit Geometry & Accessories (12 Outfits)
  // ==========================================================================
  const buildOutfitGeometry = (def: OutfitDef) => {
    clearOutfitMeshes();
    if (!parts) return;

    if (def.id === DEFAULT_EQUIPPED_OUTFIT) {
      setBaseMeshesVisible(true);
      return;
    }

    setBaseMeshesVisible(false);
    const p = def.palette;

    // --- Torso ---
    const tv = new VoxelBuilder();
    const tGlow = new VoxelBuilder();
    let hasTorsoGlow = false;

    tv.box(0, 0.17, 0, 0.35, 0.35, 0.23, p.topHex);

    switch (def.accessoryTag) {
      case 'longyi_sash':
        tv.box(0, 0.2, 0.112, 0.08, 0.26, 0.025, p.topAccentHex);
        tv.box(0, 0.33, 0.01, 0.24, 0.06, 0.22, p.topHex);
        tv.box(0.08, 0.24, 0.122, 0.055, 0.025, 0.02, p.trimHex);
        tv.box(0.08, 0.16, 0.122, 0.055, 0.025, 0.02, p.trimHex);
        tv.box(0, 0.02, 0, 0.37, 0.07, 0.25, p.trimHex); // golden waist sash
        break;

      case 'student_collar':
        tv.box(0, 0.22, 0.112, 0.14, 0.24, 0.025, p.topAccentHex);
        tv.box(0, 0.33, 0.01, 0.36, 0.075, 0.25, p.topAccentHex); // sailor/academy collar
        tv.box(0, 0.24, 0.128, 0.09, 0.11, 0.025, p.trimHex); // crimson ribbon tie
        tv.box(0, 0.18, -0.16, 0.24, 0.26, 0.11, '#3B2820'); // neat school satchel
        break;

      case 'konbini_apron':
        tv.box(0, 0.24, 0, 0.365, 0.06, 0.242, p.topAccentHex);
        tv.box(0, 0.17, 0, 0.365, 0.045, 0.242, p.trimHex);
        tv.box(0, 0.08, 0.122, 0.32, 0.22, 0.03, p.topHex); // konbini waist apron
        tv.box(0.09, 0.28, 0.124, 0.07, 0.04, 0.02, '#FFFFFF'); // name tag
        break;

      case 'yukata_obi':
        tv.box(0, 0.23, 0.114, 0.13, 0.2, 0.028, p.trimHex); // crossed yukata collar
        tv.box(0, 0.09, 0, 0.38, 0.12, 0.26, p.topAccentHex); // deep indigo obi
        tv.box(0, 0.11, -0.16, 0.24, 0.16, 0.1, p.topAccentHex); // back obi bow
        break;

      case 'kaigo_badge':
        tv.box(0, 0.25, 0.112, 0.12, 0.15, 0.025, p.topAccentHex); // V-neck scrub
        tv.box(-0.09, 0.12, 0.12, 0.09, 0.09, 0.02, p.topAccentHex); // pocket
        tv.box(0.09, 0.24, 0.124, 0.07, 0.055, 0.02, '#FFFFFF'); // clinical badge
        tv.box(0.09, 0.24, 0.134, 0.04, 0.018, 0.01, p.trimHex);
        break;

      case 'ramen_hachimaki':
        tv.box(0, 0.19, 0.112, 0.1, 0.3, 0.03, p.topAccentHex); // happi inner lapel
        tv.box(0, 0.07, 0, 0.37, 0.08, 0.25, p.trimHex); // golden happi belt
        tv.box(0, 0.18, -0.124, 0.18, 0.18, 0.02, p.topAccentHex); // back crest circle
        break;

      case 'sakura_shogun_armor':
        // Layered Crimson-and-Gold Kyoto Samurai Breastplate (Do) + Tassets + Cape!
        tv.box(0, 0.2, 0, 0.39, 0.32, 0.27, p.topHex);
        tv.box(0, 0.28, 0.142, 0.34, 0.05, 0.03, p.topAccentHex); // gold chest plate trim
        tv.box(0, 0.18, 0.142, 0.32, 0.045, 0.03, p.topAccentHex);
        tv.box(0, 0.09, 0.142, 0.3, 0.045, 0.03, p.topAccentHex);
        tv.box(0, 0.34, 0, 0.36, 0.07, 0.26, p.bottomHex); // armored gorget
        // Flowing crimson samurai cape on back
        tv.boxRot(0, 0.06, -0.18, 0.38, 0.44, 0.04, '#7E1226', 0.18, 0, 0);
        tGlow.box(0, 0.23, 0.158, 0.09, 0.09, 0.02, p.trimHex); // glowing sakura emblem
        hasTorsoGlow = true;
        break;

      case 'cyber_visor_collar':
        // Obsidian Tokyo Techwear + Raised Neon Cyber Collar!
        tv.box(0, 0.18, 0, 0.37, 0.35, 0.25, p.topHex);
        tv.box(0, 0.35, -0.02, 0.4, 0.12, 0.28, '#1B243A'); // high cyber collar
        tGlow.box(0, 0.38, -0.02, 0.42, 0.035, 0.295, p.topAccentHex); // glowing cyan collar rim
        tGlow.box(0, 0.18, 0.132, 0.04, 0.28, 0.02, p.topAccentHex); // glowing zipper line
        tGlow.box(0.11, 0.22, 0.132, 0.06, 0.03, 0.02, p.trimHex); // magenta badge
        tGlow.box(0, 0.2, -0.134, 0.22, 0.04, 0.02, p.trimHex); // back neon bar
        hasTorsoGlow = true;
        break;

      case 'kitsune_mask_tails':
        // Sacred White & Crimson Shrine Robe + Gold Obi!
        tv.box(0, 0.19, 0.118, 0.15, 0.24, 0.03, p.topAccentHex); // crimson shrine collar
        tv.box(0, 0.08, 0, 0.39, 0.12, 0.27, p.trimHex); // gold obi
        tv.box(0, 0.1, -0.16, 0.24, 0.16, 0.1, p.topAccentHex); // crimson back bow
        tGlow.box(0, 0.08, 0.145, 0.12, 0.06, 0.02, '#FFF3B0'); // glowing spirit clasp
        hasTorsoGlow = true;

        // Twin Glowing Spirit Tails attached to torso back!
        for (const side of [-1, 1] as const) {
          const tailPivot = new THREE.Group();
          tailPivot.position.set(side * 0.12, 0.05, -0.14);
          const tailV = new VoxelBuilder();
          tailV.boxRot(side * 0.06, 0.16, -0.18, 0.14, 0.42, 0.14, '#FFFDF6', -0.62, side * 0.28, 0);
          const tailG = new VoxelBuilder();
          tailG.boxRot(side * 0.1, 0.34, -0.32, 0.16, 0.2, 0.16, side > 0 ? p.auraPrimaryHex : p.auraSecondaryHex, -0.62, side * 0.28, 0);
          addVoxMesh(tailPivot, tailV, { outline: true, px: 1.3 });
          addVoxMesh(tailPivot, tailG, { outline: false, unlit: true });
          outfitTorsoAnchor.add(tailPivot);
          if (side === 1) kitsuneTailL = tailPivot;
          else kitsuneTailR = tailPivot;
        }
        break;

      case 'golden_sensei_haori':
        // Imperial White-and-Gold Haori Cloak + Gold Cord Clasp!
        tv.box(0, 0.17, 0, 0.39, 0.36, 0.27, p.topHex);
        tv.box(0, 0.18, 0.136, 0.12, 0.32, 0.03, p.bottomHex); // dark inner kimono
        tv.box(-0.1, 0.18, 0.142, 0.06, 0.34, 0.025, p.topAccentHex); // gold haori lapel L
        tv.box(0.1, 0.18, 0.142, 0.06, 0.34, 0.025, p.topAccentHex); // gold haori lapel R
        tv.box(0, 0.01, 0, 0.4, 0.05, 0.28, p.topAccentHex); // gold bottom border
        tGlow.box(0, 0.22, 0.155, 0.14, 0.04, 0.025, p.trimHex); // glowing gold cord clasp
        hasTorsoGlow = true;
        break;

      case 'mochi_vip_tux':
        // Velvet Midnight Tuxedo + 24k Gold Lapels + Gold Mochi Pin!
        tv.box(0, 0.17, 0, 0.37, 0.36, 0.24, p.topHex);
        tv.box(0, 0.21, 0.12, 0.13, 0.26, 0.025, '#FAF8F2'); // crisp white shirt
        tv.box(-0.085, 0.22, 0.128, 0.05, 0.24, 0.025, p.topAccentHex); // gold lapel
        tv.box(0.085, 0.22, 0.128, 0.05, 0.24, 0.025, p.topAccentHex);
        tv.box(0, 0.3, 0.138, 0.11, 0.045, 0.025, p.topAccentHex); // gold bowtie
        tGlow.box(0.11, 0.26, 0.136, 0.055, 0.055, 0.022, p.trimHex); // glowing Mochi VIP gold pin!
        hasTorsoGlow = true;
        break;

      default:
        tv.box(0, 0.18, 0.115, 0.12, 0.24, 0.025, p.topAccentHex);
        break;
    }

    addVoxMesh(outfitTorsoAnchor, tv, { outline: true, px: 1.6 });
    if (hasTorsoGlow) {
      addVoxMesh(outfitTorsoAnchor, tGlow, { outline: false, unlit: true });
    }

    // --- Head Accessories (Helmet Crest / Cyber Visor / Kitsune Mask / Hachimaki / Sensei Crest) ---
    const hv = new VoxelBuilder();
    const hGlow = new VoxelBuilder();
    let hasHeadSolid = false;
    let hasHeadGlow = false;

    if (def.accessoryTag === 'ramen_hachimaki') {
      hv.box(0, 0.38, 0, 0.47, 0.075, 0.46, '#FAF6EE');
      hv.box(0, 0.38, 0.235, 0.12, 0.055, 0.025, p.topHex);
      hasHeadSolid = true;
    } else if (def.accessoryTag === 'sakura_shogun_armor') {
      // Forged-Gold Samurai Kabuto Brow Band + Twin Golden Crescent Horns!
      hv.box(0, 0.4, 0, 0.48, 0.09, 0.47, p.topHex);
      hv.box(0, 0.41, 0.24, 0.44, 0.05, 0.04, p.topAccentHex);
      hv.boxRot(-0.14, 0.56, 0.24, 0.055, 0.24, 0.035, p.topAccentHex, 0, 0, 0.58);
      hv.boxRot(0.14, 0.56, 0.24, 0.055, 0.24, 0.035, p.topAccentHex, 0, 0, -0.58);
      hGlow.box(0, 0.48, 0.255, 0.09, 0.09, 0.03, p.trimHex);
      hasHeadSolid = true;
      hasHeadGlow = true;
    } else if (def.accessoryTag === 'cyber_visor_collar') {
      // Sleek Glowing Cyan Cyber Visor + Neon Ear Pods!
      hv.box(0, 0.23, 0.215, 0.44, 0.1, 0.045, '#111624');
      hv.box(-0.24, 0.22, 0.02, 0.06, 0.12, 0.12, '#1A2236');
      hv.box(0.24, 0.22, 0.02, 0.06, 0.12, 0.12, '#1A2236');
      hGlow.box(0, 0.23, 0.236, 0.39, 0.062, 0.022, p.topAccentHex);
      hGlow.box(-0.265, 0.22, 0.02, 0.02, 0.07, 0.07, p.trimHex);
      hGlow.box(0.265, 0.22, 0.02, 0.02, 0.07, 0.07, p.trimHex);
      hasHeadSolid = true;
      hasHeadGlow = true;
    } else if (def.accessoryTag === 'kitsune_mask_tails') {
      // Iconic White & Crimson Kitsune Fox Mask worn stylishly on side of head!
      hv.boxRot(0.21, 0.44, 0.12, 0.22, 0.2, 0.07, '#FAF6EE', -0.25, 0.45, -0.35);
      hv.boxRot(0.15, 0.56, 0.11, 0.07, 0.12, 0.05, '#FAF6EE', -0.25, 0.45, -0.35);
      hv.boxRot(0.27, 0.54, 0.14, 0.07, 0.12, 0.05, '#FAF6EE', -0.25, 0.45, -0.35);
      hGlow.boxRot(0.22, 0.44, 0.16, 0.14, 0.04, 0.02, p.topAccentHex, -0.25, 0.45, -0.35);
      hasHeadSolid = true;
      hasHeadGlow = true;
    } else if (def.accessoryTag === 'golden_sensei_haori') {
      hv.box(0, 0.41, 0, 0.47, 0.06, 0.46, p.topAccentHex);
      hGlow.box(0, 0.43, 0.24, 0.11, 0.07, 0.025, p.trimHex);
      hasHeadSolid = true;
      hasHeadGlow = true;
    } else if (def.accessoryTag === 'mochi_vip_tux') {
      // Sleek Miniature Golden Crown Pin / VIP Shades!
      hv.box(0, 0.23, 0.215, 0.39, 0.085, 0.035, '#111420');
      hGlow.box(0, 0.23, 0.232, 0.37, 0.02, 0.015, p.topAccentHex);
      hasHeadSolid = true;
      hasHeadGlow = true;
    }

    if (hasHeadSolid) addVoxMesh(outfitHeadAnchor, hv, { outline: true, px: 1.35 });
    if (hasHeadGlow) addVoxMesh(outfitHeadAnchor, hGlow, { outline: false, unlit: true });

    // --- Articulated Arms (with Armored Pauldrons / Wide Yukata Sleeves / Neon Trim) ---
    const buildStyledArm = (side: -1 | 1, anchor: THREE.Group) => {
      const av = new VoxelBuilder();
      const wideSleeve =
        def.accessoryTag === 'yukata_obi' ||
        def.accessoryTag === 'kitsune_mask_tails' ||
        def.accessoryTag === 'golden_sensei_haori';
      av.box(0, -0.1, 0, wideSleeve ? 0.145 : 0.115, 0.22, wideSleeve ? 0.155 : 0.115, p.topHex);
      av.box(0, -0.22, 0, wideSleeve ? 0.14 : 0.11, 0.045, wideSleeve ? 0.15 : 0.11, p.topAccentHex);
      av.box(0, -0.275, 0, 0.095, 0.085, 0.095, KYOTO.skin);

      if (def.accessoryTag === 'sakura_shogun_armor') {
        // Layered Samurai Shoulder Pauldrons (Sode)!
        av.box(side * 0.03, 0.01, 0, 0.17, 0.09, 0.18, p.topHex);
        av.box(side * 0.04, 0.055, 0, 0.18, 0.03, 0.19, p.topAccentHex);
        av.box(side * 0.04, -0.04, 0, 0.17, 0.03, 0.18, p.topAccentHex);
      }
      addVoxMesh(anchor, av, { outline: true, px: 1.4 });

      if (def.accessoryTag === 'cyber_visor_collar') {
        const ag = new VoxelBuilder();
        ag.box(side * 0.06, -0.12, 0, 0.02, 0.18, 0.035, p.topAccentHex);
        addVoxMesh(anchor, ag, { outline: false, unlit: true });
      }
    };
    buildStyledArm(1, outfitArmLAnchor);
    buildStyledArm(-1, outfitArmRAnchor);

    // --- Articulated Legs (Longyi wrap / Yukata skirt / Armored Greaves / Trousers) ---
    const isLongyi = def.accessoryTag === 'longyi_sash';
    const isRobe = def.accessoryTag === 'yukata_obi' || def.accessoryTag === 'kitsune_mask_tails';
    const buildStyledLeg = (anchor: THREE.Group) => {
      const lv = new VoxelBuilder();
      if (isLongyi || isRobe) {
        lv.box(0, -0.17, 0, 0.165, 0.34, 0.18, p.bottomHex);
        lv.box(0, -0.11, 0.093, 0.16, 0.035, 0.012, p.trimHex);
        lv.box(0, -0.24, 0.093, 0.16, 0.035, 0.012, p.trimHex);
        lv.box(0, -0.365, 0.02, 0.14, 0.09, 0.19, p.shoeHex);
      } else {
        lv.box(0, -0.16, 0, 0.14, 0.32, 0.145, p.bottomHex);
        if (def.accessoryTag === 'sakura_shogun_armor') {
          lv.box(0, -0.14, 0.076, 0.13, 0.18, 0.025, p.topAccentHex); // gold greave plate
        }
        lv.box(0, -0.36, 0.025, 0.148, 0.11, 0.205, p.shoeHex);
      }
      addVoxMesh(anchor, lv, { outline: true, px: 1.4 });
    };
    buildStyledLeg(outfitLegLAnchor);
    buildStyledLeg(outfitLegRAnchor);
  };

  // ==========================================================================
  // 2. Build 5 Live 3D Legendary Outfit Auras (ONLY on Gem / Pro Outfits!)
  // ==========================================================================
  const buildOutfitAura = (def: OutfitDef) => {
    clearAura();
    if (def.aura === 'none') return;

    const group = new THREE.Group();
    const res: OwnedResources = { geos: [], mats: [], texs: [] };
    const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
      res.geos.push(g);
      return g;
    };
    const trackM = <T extends THREE.Material>(m: T): T => {
      res.mats.push(m);
      return m;
    };

    if (def.aura === 'sakura_vortex') {
      // Orbiting Pink Sakura Petals + Warm Rotating Golden Back Halo!
      const haloGeo = trackG(new THREE.TorusGeometry(0.48, 0.032, 8, 28));
      const haloMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#FFD166',
          transparent: true,
          opacity: 0.85,
          toneMapped: false,
        }),
      );
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, 1.05, -0.26);
      halo.raycast = () => {};
      group.add(halo);

      const petalGeo = trackG(new THREE.BoxGeometry(0.11, 0.022, 0.085));
      const petalMat = trackM(new THREE.MeshBasicMaterial({ color: '#FF85B8', toneMapped: false }));
      const petals: THREE.Mesh[] = [];
      for (let i = 0; i < 16; i += 1) {
        const m = new THREE.Mesh(petalGeo, petalMat);
        m.raycast = () => {};
        group.add(m);
        petals.push(m);
      }

      auraAnchor.add(group);
      currentAura = {
        group,
        res,
        update: (_dt, t) => {
          halo.rotation.z = t * 1.4;
          haloMat.opacity = 0.68 + Math.sin(t * 3.4) * 0.2;
          for (let i = 0; i < petals.length; i += 1) {
            const ang = t * 2.2 + (i / petals.length) * Math.PI * 2;
            const yProg = ((t * 0.42 + i / petals.length) % 1 + 1) % 1;
            const rad = 0.56 + Math.sin(yProg * Math.PI) * 0.34;
            petals[i].position.set(Math.cos(ang) * rad, 0.14 + yProg * 1.52, Math.sin(ang) * rad);
            petals[i].rotation.set(t * 2.4 + i, ang, t * 1.8);
          }
        },
      };
      return;
    }

    if (def.aura === 'neon_cyber') {
      // Dual Tilted Rotating Neon Cyan/Magenta Hologram Rings + Footstep Sparks!
      const ringGeo1 = trackG(new THREE.TorusGeometry(0.76, 0.026, 8, 32));
      const ringGeo2 = trackG(new THREE.TorusGeometry(0.66, 0.024, 8, 32));
      const cyanMat = trackM(
        new THREE.MeshBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.9, toneMapped: false }),
      );
      const magMat = trackM(
        new THREE.MeshBasicMaterial({ color: '#FF2E97', transparent: true, opacity: 0.88, toneMapped: false }),
      );
      const ring1 = new THREE.Mesh(ringGeo1, cyanMat);
      ring1.position.y = 0.78;
      ring1.rotation.x = Math.PI * 0.36;
      ring1.raycast = () => {};
      const ring2 = new THREE.Mesh(ringGeo2, magMat);
      ring2.position.y = 0.78;
      ring2.rotation.x = -Math.PI * 0.34;
      ring2.raycast = () => {};
      group.add(ring1, ring2);

      const sparkGeo = trackG(new THREE.OctahedronGeometry(0.055, 0));
      const sparks: Array<{ mesh: THREE.Mesh; phase: number }> = [];
      for (let i = 0; i < 12; i += 1) {
        const m = new THREE.Mesh(sparkGeo, i % 2 === 0 ? cyanMat : magMat);
        m.raycast = () => {};
        group.add(m);
        sparks.push({ mesh: m, phase: i / 12 });
      }

      auraAnchor.add(group);
      currentAura = {
        group,
        res,
        update: (_dt, t, speed) => {
          ring1.rotation.z = t * 2.2;
          ring1.rotation.y = t * 1.1;
          ring2.rotation.z = -t * 2.6;
          ring2.rotation.y = -t * 1.3;
          const moveBoost = Math.min(1, speed / 3.5);
          for (let i = 0; i < sparks.length; i += 1) {
            const s = sparks[i];
            const p = ((t * (0.9 + moveBoost * 1.4) + s.phase) % 1 + 1) % 1;
            const ang = s.phase * Math.PI * 2 + t * 2.0;
            const trailZ = -p * (0.28 + moveBoost * 0.95);
            s.mesh.position.set(Math.cos(ang) * 0.36, 0.1 + p * 0.45, Math.sin(ang) * 0.25 + trailZ);
            s.mesh.scale.setScalar((1 - p) * (0.65 + moveBoost * 0.8));
          }
        },
      };
      return;
    }

    if (def.aura === 'kitsune_spirit') {
      // 4 Orbiting Blue-Gold Kitsunebi Spirit Fire Orbs + Sacred Ground Ring!
      const orbGeo = trackG(new THREE.OctahedronGeometry(0.11, 1));
      const blueMat = trackM(new THREE.MeshBasicMaterial({ color: '#4CC9F0', toneMapped: false }));
      const goldMat = trackM(new THREE.MeshBasicMaterial({ color: '#FFD166', toneMapped: false }));
      const orbs: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i += 1) {
        const m = new THREE.Mesh(orbGeo, i % 2 === 0 ? blueMat : goldMat);
        m.raycast = () => {};
        group.add(m);
        orbs.push(m);
      }

      const footRing = new THREE.Mesh(
        trackG(new THREE.RingGeometry(0.56, 0.66, 28)),
        trackM(
          new THREE.MeshBasicMaterial({
            color: '#4CC9F0',
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
          }),
        ),
      );
      footRing.rotation.x = -Math.PI / 2;
      footRing.position.y = 0.085;
      footRing.raycast = () => {};
      group.add(footRing);

      auraAnchor.add(group);
      currentAura = {
        group,
        res,
        update: (_dt, t) => {
          footRing.rotation.z = t * 1.2;
          for (let i = 0; i < orbs.length; i += 1) {
            const ang = t * 1.9 + (i / orbs.length) * Math.PI * 2;
            orbs[i].position.set(
              Math.cos(ang) * 0.72,
              0.92 + Math.sin(t * 3.5 + i * 1.6) * 0.24,
              Math.sin(ang) * 0.72,
            );
            orbs[i].rotation.y = t * 3.0;
            orbs[i].scale.setScalar(0.85 + Math.sin(t * 5 + i) * 0.2);
          }
        },
      };
      return;
    }

    if (def.aura === 'golden_sensei') {
      // 3 Orbiting Mini Glowing Kyoto Paper Lanterns + Rising Golden Sparkles!
      const lanternGeo = trackG(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 8));
      const capGeo = trackG(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 8));
      const lanternMat = trackM(new THREE.MeshBasicMaterial({ color: '#FFE082', toneMapped: false }));
      const capMat = trackM(new THREE.MeshBasicMaterial({ color: '#2B2430', toneMapped: false }));
      const lanterns: THREE.Group[] = [];
      for (let i = 0; i < 3; i += 1) {
        const lg = new THREE.Group();
        const body = new THREE.Mesh(lanternGeo, lanternMat);
        const top = new THREE.Mesh(capGeo, capMat);
        top.position.y = 0.11;
        const bot = new THREE.Mesh(capGeo, capMat);
        bot.position.y = -0.11;
        body.raycast = () => {};
        top.raycast = () => {};
        bot.raycast = () => {};
        lg.add(body, top, bot);
        group.add(lg);
        lanterns.push(lg);
      }

      const sparkGeo = trackG(new THREE.OctahedronGeometry(0.055, 0));
      const sparkMat = trackM(new THREE.MeshBasicMaterial({ color: '#F5C451', toneMapped: false }));
      const sparkles: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i += 1) {
        const m = new THREE.Mesh(sparkGeo, sparkMat);
        m.raycast = () => {};
        group.add(m);
        sparkles.push(m);
      }

      auraAnchor.add(group);
      currentAura = {
        group,
        res,
        update: (_dt, t) => {
          for (let i = 0; i < lanterns.length; i += 1) {
            const ang = t * 1.45 + (i / 3) * Math.PI * 2;
            lanterns[i].position.set(
              Math.cos(ang) * 0.72,
              1.12 + Math.sin(t * 2.6 + i * 2.1) * 0.14,
              Math.sin(ang) * 0.72,
            );
          }
          for (let i = 0; i < sparkles.length; i += 1) {
            const p = ((t * 0.55 + i / sparkles.length) % 1 + 1) % 1;
            const ang = i * 2.3 + t * 0.9;
            sparkles[i].position.set(Math.cos(ang) * 0.52, 0.12 + p * 1.55, Math.sin(ang) * 0.52);
            sparkles[i].scale.setScalar(Math.sin(p * Math.PI) * 0.95);
            sparkles[i].rotation.y = t * 4;
          }
        },
      };
      return;
    }

    if (def.aura === 'mochi_vip') {
      // Floating Spinning Gold Coins + VIP Golden Sparkle Footstep Trail!
      const coinGeo = trackG(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 10));
      const coinMat = trackM(new THREE.MeshBasicMaterial({ color: '#FFD54F', toneMapped: false }));
      const glowMat = trackM(new THREE.MeshBasicMaterial({ color: '#FF9E2C', toneMapped: false }));
      const coins: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i += 1) {
        const m = new THREE.Mesh(coinGeo, i % 3 === 0 ? glowMat : coinMat);
        m.rotation.z = Math.PI * 0.5;
        m.raycast = () => {};
        group.add(m);
        coins.push(m);
      }

      const vipRing = new THREE.Mesh(
        trackG(new THREE.RingGeometry(0.58, 0.7, 28)),
        trackM(
          new THREE.MeshBasicMaterial({
            color: '#FFD54F',
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
          }),
        ),
      );
      vipRing.rotation.x = -Math.PI / 2;
      vipRing.position.y = 0.085;
      vipRing.raycast = () => {};
      group.add(vipRing);

      auraAnchor.add(group);
      currentAura = {
        group,
        res,
        update: (_dt, t, speed) => {
          vipRing.rotation.z = -t * 1.5;
          const moveBoost = Math.min(1, speed / 3.5);
          for (let i = 0; i < coins.length; i += 1) {
            const p = ((t * (0.6 + moveBoost * 0.8) + i / coins.length) % 1 + 1) % 1;
            const ang = t * 1.8 + (i / coins.length) * Math.PI * 2;
            const trailZ = -p * moveBoost * 0.9;
            coins[i].position.set(
              Math.cos(ang) * (0.58 - moveBoost * 0.16),
              0.18 + p * 1.42,
              Math.sin(ang) * 0.52 + trailZ,
            );
            coins[i].rotation.y = t * 5.2 + i;
            coins[i].scale.setScalar(Math.sin(p * Math.PI) * 1.05);
          }
        },
      };
    }
  };

  // ==========================================================================
  // 3. Emote Playback + 6 FULL 3D LEGENDARY WORLD-VFX SPECTACLES
  // ==========================================================================
  const triggerEmote = (emoteId: string) => {
    const def = getEmoteById(emoteId);
    if (!def) return;
    clearEmote();

    const res: OwnedResources = { geos: [], mats: [], texs: [] };
    const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
      res.geos.push(g);
      return g;
    };
    const trackM = <T extends THREE.Material>(m: T): T => {
      res.mats.push(m);
      return m;
    };
    const trackT = <T extends THREE.Texture>(tex: T): T => {
      res.texs.push(tex);
      return tex;
    };

    // Crisp Floating Japanese + Burmese Speech Bubble above head
    const bubbleTex = trackT(makeBubbleTexture(def.bubbleJa, def.bubbleMy, def.accentHex, false));
    const bubbleMat = trackM(
      new THREE.SpriteMaterial({
        map: bubbleTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const bubbleSprite = new THREE.Sprite(bubbleMat);
    bubbleSprite.position.set(0, bubbleOffsetY, 0);
    bubbleSprite.scale.set(2.05, 0.56, 1);
    bubbleSprite.raycast = () => {};
    vfxAnchor.add(bubbleSprite);

    const vfxGroup = new THREE.Group();
    vfxAnchor.add(vfxGroup);

    let updateVfx: (dt: number, t: number, progress: number) => void = () => {};

    if (def.vfx === 'huss_grind_flame') {
      // Erupting Golden Fire Pillar + Dual Rotating Energy Rings + Overhead "HUSS! HUSS! HUSS!" Banner
      const pillarMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#FF9F1C',
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const pillar = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.95, 1.35, 5.4, 16, 1, true)), pillarMat);
      pillar.position.y = 2.7;
      pillar.raycast = () => {};
      vfxGroup.add(pillar);

      const coreMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#FFF2A6',
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const core = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.45, 0.72, 4.6, 12, 1, true)), coreMat);
      core.position.y = 2.3;
      core.raycast = () => {};
      vfxGroup.add(core);

      const ringMat = trackM(
        new THREE.MeshBasicMaterial({ color: '#FFD166', transparent: true, opacity: 0.9, toneMapped: false }),
      );
      const ringA = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.45, 0.055, 8, 32)), ringMat);
      ringA.rotation.x = Math.PI * 0.5;
      ringA.position.y = 0.55;
      ringA.raycast = () => {};
      const ringB = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.18, 0.045, 8, 32)), ringMat);
      ringB.rotation.x = Math.PI * 0.42;
      ringB.position.y = 1.65;
      ringB.raycast = () => {};
      vfxGroup.add(ringA, ringB);

      const bannerTex = trackT(makeBubbleTexture('HUSS! HUSS! HUSS!', '', '#FF9F1C', true));
      const bannerMat = trackM(
        new THREE.SpriteMaterial({ map: bannerTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      const banner = new THREE.Sprite(bannerMat);
      banner.position.set(0, 3.35, 0);
      banner.scale.set(3.2, 0.82, 1);
      banner.raycast = () => {};
      vfxGroup.add(banner);

      const emberGeo = trackG(new THREE.OctahedronGeometry(0.1, 0));
      const embers: THREE.Mesh[] = [];
      for (let i = 0; i < 20; i += 1) {
        const m = new THREE.Mesh(emberGeo, i % 2 === 0 ? ringMat : pillarMat);
        m.raycast = () => {};
        vfxGroup.add(m);
        embers.push(m);
      }

      updateVfx = (_dt, t, prog) => {
        const fade = prog < 0.12 ? prog / 0.12 : prog > 0.82 ? (1 - prog) / 0.18 : 1;
        pillarMat.opacity = 0.36 * fade + Math.sin(t * 14) * 0.06 * fade;
        coreMat.opacity = 0.28 * fade;
        pillar.rotation.y = t * 4.5;
        core.rotation.y = -t * 6.0;
        ringA.rotation.z = t * 4.2;
        ringB.rotation.z = -t * 5.0;
        ringB.rotation.y = t * 2.0;
        banner.position.y = 3.35 + Math.sin(t * 7) * 0.14;
        bannerMat.opacity = fade;
        for (let i = 0; i < embers.length; i += 1) {
          const ep = ((t * 1.3 + i / embers.length) % 1 + 1) % 1;
          const ang = t * 4.2 + i * 1.1;
          const r = 1.15 - ep * 0.35;
          embers[i].position.set(Math.cos(ang) * r, 0.2 + ep * 4.8, Math.sin(ang) * r);
          embers[i].scale.setScalar((1 - ep) * 1.2 * fade);
        }
      };
    } else if (def.vfx === 'sakura_tornado') {
      // Towering 6m Wide Swirling Pink Cherry Blossom Tornado!
      const ribbonMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#FFB7D5',
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const funnel = new THREE.Mesh(trackG(new THREE.CylinderGeometry(2.85, 0.9, 5.8, 18, 1, true)), ribbonMat);
      funnel.position.y = 2.9;
      funnel.raycast = () => {};
      vfxGroup.add(funnel);

      const petalGeo = trackG(new THREE.BoxGeometry(0.18, 0.03, 0.14));
      const pMatA = trackM(new THREE.MeshBasicMaterial({ color: '#FF7EB6', toneMapped: false }));
      const pMatB = trackM(new THREE.MeshBasicMaterial({ color: '#FFD6E8', toneMapped: false }));
      const petals: THREE.Mesh[] = [];
      for (let i = 0; i < 48; i += 1) {
        const m = new THREE.Mesh(petalGeo, i % 2 === 0 ? pMatA : pMatB);
        m.raycast = () => {};
        vfxGroup.add(m);
        petals.push(m);
      }

      updateVfx = (_dt, t, prog) => {
        const fade = prog < 0.12 ? prog / 0.12 : prog > 0.84 ? (1 - prog) / 0.16 : 1;
        funnel.rotation.y = t * 5.2;
        funnel.scale.set(fade, fade, fade);
        ribbonMat.opacity = 0.34 * fade;
        for (let i = 0; i < petals.length; i += 1) {
          const ep = ((t * 0.72 + i / petals.length) % 1 + 1) % 1;
          const ang = t * 6.4 + i * 0.95;
          const rad = (0.85 + ep * 2.15) * fade; // spans full 6m diameter at top!
          petals[i].position.set(Math.cos(ang) * rad, 0.25 + ep * 5.6, Math.sin(ang) * rad);
          petals[i].rotation.set(t * 4 + i, ang, t * 3);
          petals[i].scale.setScalar(Math.sin(ep * Math.PI) * 1.25 * fade + 0.25);
        }
      };
    } else if (def.vfx === 'golden_torii') {
      // Shimmering Golden Kyoto Torii Gate + Heavenly Sky Light Beam + Floating 合格 Crest!
      const toriiVox = new VoxelBuilder();
      toriiVox.cyl(-1.45, 0, 3.3, -1.1, 0.15, '#F5C451', 10);
      toriiVox.cyl(1.45, 0, 3.3, -1.1, 0.15, '#F5C451', 10);
      toriiVox.box(0, 2.65, -1.1, 3.7, 0.22, 0.2, '#EAB354');
      toriiVox.box(0, 3.35, -1.1, 4.35, 0.26, 0.34, '#FFE082');
      toriiVox.box(0, 3.55, -1.1, 4.7, 0.16, 0.42, '#C88D2A');
      const toriiMesh = toriiVox.mesh(toonKit, { outline: false, unlit: true });
      toriiMesh.raycast = () => {};
      res.geos.push(toriiMesh.geometry);
      vfxGroup.add(toriiMesh);

      const beamMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#FFE58F',
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const beam = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.35, 1.85, 16, 16, 1, true)), beamMat);
      beam.position.y = 8.0;
      beam.raycast = () => {};
      vfxGroup.add(beam);

      const crestTex = trackT(makeKanjiCrestTexture('合格', '#FFD166', 'rgba(234, 179, 84, 0.55)'));
      const crestMat = trackM(
        new THREE.SpriteMaterial({ map: crestTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      const crest = new THREE.Sprite(crestMat);
      crest.position.set(0, 4.25, -1.0);
      crest.scale.set(1.65, 1.65, 1);
      crest.raycast = () => {};
      vfxGroup.add(crest);

      updateVfx = (_dt, t, prog) => {
        const rise = Math.min(1, prog / 0.18);
        const fade = prog > 0.84 ? (1 - prog) / 0.16 : 1;
        toriiMesh.scale.set(1, rise * fade, 1);
        beamMat.opacity = (0.2 + Math.sin(t * 5) * 0.06) * fade;
        beam.rotation.y = t * 1.4;
        crest.position.y = 4.2 + Math.sin(t * 3.8) * 0.18;
        crestMat.opacity = fade;
      };
    } else if (def.vfx === 'neon_boombox_dance') {
      // Glowing 3D Neon Boombox on ground + Pulsing Beat Rings + Party Spotlights!
      const bbVox = new VoxelBuilder();
      bbVox.box(0, 0.32, 0.95, 0.96, 0.48, 0.34, '#181E30');
      bbVox.box(0, 0.62, 0.95, 0.66, 0.08, 0.08, '#323C58'); // handle
      bbVox.box(-0.32, 0.58, 0.95, 0.08, 0.14, 0.08, '#323C58');
      bbVox.box(0.32, 0.58, 0.95, 0.08, 0.14, 0.08, '#323C58');
      const bbMesh = bbVox.mesh(toonKit, { outline: true, px: 1.4 });
      bbMesh.raycast = () => {};
      res.geos.push(bbMesh.geometry);
      vfxGroup.add(bbMesh);

      const bbGlow = new VoxelBuilder();
      bbGlow.cyl(-0.27, 0.16, 0.48, 1.13, 0.14, '#00F0FF', 12);
      bbGlow.cyl(0.27, 0.16, 0.48, 1.13, 0.14, '#FF2E97', 12);
      bbGlow.box(0, 0.32, 1.13, 0.24, 0.16, 0.03, '#FFD166');
      const bbGlowMesh = bbGlow.mesh(toonKit, { outline: false, unlit: true });
      bbGlowMesh.raycast = () => {};
      res.geos.push(bbGlowMesh.geometry);
      vfxGroup.add(bbGlowMesh);

      const beatMatA = trackM(
        new THREE.MeshBasicMaterial({
          color: '#00F0FF',
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const beatMatB = trackM(
        new THREE.MeshBasicMaterial({
          color: '#FF2E97',
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const beatRingA = new THREE.Mesh(trackG(new THREE.RingGeometry(0.9, 1.08, 32)), beatMatA);
      beatRingA.rotation.x = -Math.PI / 2;
      beatRingA.position.y = 0.095;
      beatRingA.raycast = () => {};
      const beatRingB = new THREE.Mesh(trackG(new THREE.RingGeometry(0.9, 1.08, 32)), beatMatB);
      beatRingB.rotation.x = -Math.PI / 2;
      beatRingB.position.y = 0.1;
      beatRingB.raycast = () => {};
      vfxGroup.add(beatRingA, beatRingB);

      const spotMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#00F0FF',
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const spotL = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.1, 4.5, 12, 1, true)), spotMat);
      spotL.position.set(-1.1, 2.25, 0.4);
      spotL.rotation.z = -0.35;
      spotL.raycast = () => {};
      const spotR = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.1, 4.5, 12, 1, true)), spotMat);
      spotR.position.set(1.1, 2.25, 0.4);
      spotR.rotation.z = 0.35;
      spotR.raycast = () => {};
      vfxGroup.add(spotL, spotR);

      updateVfx = (_dt, t, prog) => {
        const fade = prog > 0.88 ? (1 - prog) / 0.12 : 1;
        const beat = Math.abs(Math.sin(t * 7.8));
        bbMesh.scale.set(1 + beat * 0.08, 1 + beat * 0.12, 1 + beat * 0.08);
        bbGlowMesh.scale.copy(bbMesh.scale);

        const pA = (t * 1.4) % 1;
        const pB = (t * 1.4 + 0.5) % 1;
        beatRingA.scale.setScalar(0.5 + pA * 3.1);
        beatMatA.opacity = (1 - pA) * 0.72 * fade;
        beatRingB.scale.setScalar(0.5 + pB * 3.1);
        beatMatB.opacity = (1 - pB) * 0.68 * fade;

        spotL.rotation.z = -0.35 + Math.sin(t * 3.6) * 0.25;
        spotR.rotation.z = 0.35 - Math.sin(t * 3.6) * 0.25;
        spotMat.opacity = (0.14 + beat * 0.1) * fade;
      };
    } else if (def.vfx === 'giant_mochi_summon') {
      // Giant 2.2m Tall Fluffy Golden Voxel Manager Mochi Shiba Inu + Golden Confetti!
      const mochiGroup = new THREE.Group();
      mochiGroup.position.set(0, 0, -1.65);

      const mv = new VoxelBuilder();
      // Giant Shiba body + Executive Manager Mochi charcoal suit & red tie!
      mv.box(0, 0.72, 0, 1.12, 1.05, 1.24, '#E09248');
      mv.box(0, 0.68, 0.48, 0.78, 0.85, 0.32, '#FAF2E2');
      mv.box(0, 0.76, 0.02, 1.2, 0.76, 1.18, '#23293A'); // executive suit vest
      mv.box(0, 0.84, 0.62, 0.44, 0.58, 0.1, '#FAF8F4'); // white dress shirt
      mv.box(0, 0.74, 0.68, 0.16, 0.56, 0.08, '#D83B35'); // iconic red tie
      // Giant adorable Shiba head & pointed ears
      mv.box(0, 1.62, 0.16, 1.16, 0.98, 1.08, '#E09248');
      mv.box(0, 1.46, 0.64, 0.68, 0.44, 0.36, '#FAF2E2'); // snout
      mv.box(0, 1.54, 0.83, 0.2, 0.14, 0.1, '#1E1A22'); // nose
      mv.box(-0.28, 1.72, 0.71, 0.14, 0.14, 0.05, '#1B1822'); // happy eyes
      mv.box(0.28, 1.72, 0.71, 0.14, 0.14, 0.05, '#1B1822');
      mv.box(-0.38, 2.22, 0.18, 0.32, 0.42, 0.22, '#E09248'); // ear L
      mv.box(0.38, 2.22, 0.18, 0.32, 0.42, 0.22, '#E09248'); // ear R
      mv.box(0, 1.1, -0.78, 0.36, 0.58, 0.36, '#FAF2E2'); // fluffy curled tail!
      const mochiMesh = mv.mesh(toonKit, { outline: true, px: 1.8 });
      mochiMesh.raycast = () => {};
      res.geos.push(mochiMesh.geometry);
      mochiGroup.add(mochiMesh);
      vfxGroup.add(mochiGroup);

      const confGeo = trackG(new THREE.BoxGeometry(0.14, 0.03, 0.14));
      const confMatA = trackM(new THREE.MeshBasicMaterial({ color: '#FFD166', toneMapped: false }));
      const confMatB = trackM(new THREE.MeshBasicMaterial({ color: '#FF9E2C', toneMapped: false }));
      const confs: THREE.Mesh[] = [];
      for (let i = 0; i < 24; i += 1) {
        const m = new THREE.Mesh(confGeo, i % 2 === 0 ? confMatA : confMatB);
        m.raycast = () => {};
        vfxGroup.add(m);
        confs.push(m);
      }

      updateVfx = (_dt, t, prog) => {
        const pop = prog < 0.14 ? Math.sin((prog / 0.14) * Math.PI * 0.5) * 1.08 : prog > 0.85 ? (1 - prog) / 0.15 : 1;
        mochiGroup.scale.setScalar(Math.max(0.01, pop));
        mochiGroup.rotation.y = t * 2.8;
        mochiGroup.position.y = Math.abs(Math.sin(t * 6.5)) * 0.36;

        for (let i = 0; i < confs.length; i += 1) {
          const ep = ((t * 0.85 + i / confs.length) % 1 + 1) % 1;
          const ang = t * 3.0 + i * 1.3;
          confs[i].position.set(
            Math.cos(ang) * (1.2 + ep * 0.9),
            2.9 - ep * 2.6,
            -1.4 + Math.sin(ang) * (1.2 + ep * 0.9),
          );
          confs[i].rotation.set(t * 5, t * 4, i);
          confs[i].scale.setScalar(pop);
        }
      };
    } else if (def.vfx === 'lightning_kanji_slash') {
      // Electric Blue Lightning Charge Rings + Dramatic Mid-Air Crescent Slash Arc + 一閃 Sprite!
      const boltMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const slashMat = trackM(
        new THREE.MeshBasicMaterial({
          color: '#E0F7FF',
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const ringA = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.1, 0.04, 8, 28)), boltMat);
      ringA.rotation.x = Math.PI * 0.5;
      ringA.position.y = 0.85;
      ringA.raycast = () => {};
      const ringB = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.45, 0.035, 8, 28)), boltMat);
      ringB.rotation.x = Math.PI * 0.32;
      ringB.position.y = 1.2;
      ringB.raycast = () => {};
      vfxGroup.add(ringA, ringB);

      // Luminous Crescent Slash Arc sweeping horizontally across front!
      const slashArc = new THREE.Mesh(
        trackG(new THREE.RingGeometry(1.2, 2.35, 24, 1, -Math.PI * 0.38, Math.PI * 0.76)),
        slashMat,
      );
      slashArc.rotation.x = -Math.PI * 0.44;
      slashArc.position.set(0, 1.15, 0.4);
      slashArc.raycast = () => {};
      vfxGroup.add(slashArc);

      const crestTex = trackT(makeKanjiCrestTexture('一閃', '#38BDF8', 'rgba(56, 189, 248, 0.62)'));
      const crestMat = trackM(
        new THREE.SpriteMaterial({ map: crestTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      const crest = new THREE.Sprite(crestMat);
      crest.position.set(0, 2.9, 0.5);
      crest.scale.set(1.7, 1.7, 1);
      crest.raycast = () => {};
      vfxGroup.add(crest);

      updateVfx = (_dt, t, prog) => {
        const fade = prog > 0.82 ? (1 - prog) / 0.18 : 1;
        ringA.rotation.z = t * 8;
        ringB.rotation.z = -t * 9;
        ringB.rotation.y = t * 4;
        const slashProg = THREE.MathUtils.clamp((prog - 0.16) / 0.34, 0, 1);
        slashArc.rotation.z = -1.4 + slashProg * 2.8;
        slashArc.scale.setScalar(0.6 + slashProg * 0.9);
        slashMat.opacity = (prog > 0.14 ? Math.sin(Math.min(1, (prog - 0.14) / 0.65) * Math.PI) : 0) * 0.95;
        boltMat.opacity = (0.65 + Math.sin(t * 24) * 0.25) * fade;
        crestMat.opacity = prog > 0.2 ? fade : prog / 0.2;
        crest.scale.setScalar(1.4 + Math.sin(t * 10) * 0.14);
      };
    }

    activeEmote = {
      def,
      elapsed: 0,
      vfxGroup,
      bubbleSprite,
      res,
      updateVfx,
    };
  };

  // ==========================================================================
  // 4. 3D Golden Duel Victory Trophy Celebration (4.5s)
  // ==========================================================================
  const triggerVictoryTrophy = () => {
    clearTrophy();
    const res: OwnedResources = { geos: [], mats: [], texs: [] };
    const group = new THREE.Group();
    const trophyPivot = new THREE.Group();
    trophyPivot.position.set(0, 2.25, 0);
    group.add(trophyPivot);

    const tv = new VoxelBuilder();
    tv.cyl(0, -0.32, -0.22, 0, 0.26, '#3B2818', 10); // wooden base
    tv.cyl(0, -0.22, -0.04, 0, 0.08, '#F5C451', 10); // stem
    tv.cyl(0, -0.04, 0.34, 0, 0.14, '#FFD54F', 12, 0.28); // golden chalice cup
    tv.box(-0.28, 0.16, 0, 0.12, 0.22, 0.06, '#EAB354'); // handle L
    tv.box(0.28, 0.16, 0, 0.12, 0.22, 0.06, '#EAB354'); // handle R
    const cupMesh = tv.mesh(toonKit, { outline: false, unlit: true });
    cupMesh.raycast = () => {};
    res.geos.push(cupMesh.geometry);
    trophyPivot.add(cupMesh);

    const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
    const goldMat = new THREE.MeshBasicMaterial({ color: '#FFD54F', toneMapped: false });
    const pinkMat = new THREE.MeshBasicMaterial({ color: '#FF92BC', toneMapped: false });
    res.geos.push(sparkGeo);
    res.mats.push(goldMat, pinkMat);

    const sparkles: VictoryTrophyRuntime['sparkles'] = [];
    for (let i = 0; i < 24; i += 1) {
      const ang = (i / 24) * Math.PI * 2;
      const spd = 0.8 + (i % 4) * 0.32;
      const m = new THREE.Mesh(sparkGeo, i % 2 === 0 ? goldMat : pinkMat);
      m.position.set(0, 2.2, 0);
      m.raycast = () => {};
      group.add(m);
      sparkles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.2 + (i % 3) * 0.55,
        vz: Math.sin(ang) * spd,
      });
    }

    vfxAnchor.add(group);
    victoryTrophy = {
      group,
      elapsed: 0,
      duration: 4.5,
      res,
      trophyPivot,
      sparkles,
    };
  };

  // ==========================================================================
  // 5. Per-Frame Body Emote Pose + Aura + World-VFX + Trophy Update
  // ==========================================================================
  const applyEmoteBodyPose = (def: EmoteDef, t: number, moveSpeed: number) => {
    if (!parts || moveSpeed > 1.2) return;
    const { bodyPivot, torsoGroup, headGroup, armL, armR, legL, legR } = parts;

    switch (def.anim) {
      case 'wave':
        armL.rotation.x = -2.45;
        armL.rotation.z = 0.3 + Math.sin(t * 10.5) * 0.34;
        armR.rotation.x = 0.08;
        armR.rotation.z = -0.1;
        headGroup.rotation.z = Math.sin(t * 5.2) * 0.08;
        break;

      case 'bow': {
        const dip = Math.sin(Math.min(1, activeEmote!.elapsed / 1.4) * Math.PI);
        torsoGroup.rotation.x = 0.55 * dip;
        headGroup.rotation.x = 0.25 * dip;
        armL.rotation.x = 0.15 * dip;
        armR.rotation.x = 0.15 * dip;
        break;
      }

      case 'cheer':
      case 'fist_pump': {
        const hop = Math.abs(Math.sin(t * 9.5)) * 0.26;
        bodyPivot.position.y = hop;
        armL.rotation.x = -2.65 + Math.sin(t * 12) * 0.26;
        armR.rotation.x = -2.65 - Math.sin(t * 12) * 0.26;
        armL.rotation.z = 0.32;
        armR.rotation.z = -0.32;
        break;
      }

      case 'study_sit':
        bodyPivot.position.y = -0.22;
        legL.rotation.x = -1.32;
        legR.rotation.x = -1.32;
        torsoGroup.rotation.x = 0.16;
        headGroup.rotation.x = 0.22 + Math.sin(t * 2.2) * 0.05;
        armL.rotation.x = -0.78;
        armR.rotation.x = -0.78;
        break;

      case 'thumbs_up':
        armR.rotation.x = -1.55;
        armR.rotation.z = -0.25;
        headGroup.rotation.y = Math.sin(t * 3.5) * 0.12;
        break;

      case 'tea_sip':
        armR.rotation.x = -1.25 - Math.sin(t * 2.8) * 0.28;
        armR.rotation.z = 0.35;
        headGroup.rotation.x = -0.06 + Math.sin(t * 2.8) * 0.08;
        break;

      case 'spin':
        bodyPivot.rotation.y = activeEmote!.elapsed * Math.PI * 2.4;
        armL.rotation.z = 1.25;
        armR.rotation.z = -1.25;
        bodyPivot.position.y = Math.abs(Math.sin(t * 6)) * 0.14;
        break;

      case 'flame_charge':
        bodyPivot.position.y = 0.08 + Math.sin(t * 16) * 0.04;
        torsoGroup.rotation.x = -0.14;
        armL.rotation.x = -2.1 + Math.sin(t * 14) * 0.18;
        armR.rotation.x = -2.1 - Math.sin(t * 14) * 0.18;
        armL.rotation.z = 0.55;
        armR.rotation.z = -0.55;
        break;

      case 'tornado_cast':
      case 'ascend':
        bodyPivot.position.y = 0.22 + Math.sin(t * 4.5) * 0.1;
        armL.rotation.x = -2.45;
        armR.rotation.x = -2.45;
        armL.rotation.z = 0.45;
        armR.rotation.z = -0.45;
        break;

      case 'boombox_dance':
        bodyPivot.position.y = Math.abs(Math.sin(t * 7.8)) * 0.18;
        torsoGroup.rotation.z = Math.sin(t * 3.9) * 0.16;
        armL.rotation.x = -1.4 + Math.sin(t * 7.8) * 0.85;
        armR.rotation.x = -1.4 - Math.sin(t * 7.8) * 0.85;
        armL.rotation.z = 0.45;
        armR.rotation.z = -0.45;
        legL.rotation.x = Math.sin(t * 7.8) * 0.38;
        legR.rotation.x = -Math.sin(t * 7.8) * 0.38;
        break;

      case 'summon':
        armL.rotation.x = -2.2;
        armR.rotation.x = -2.2;
        armL.rotation.z = 0.25 + Math.sin(t * 6) * 0.18;
        armR.rotation.z = -0.25 - Math.sin(t * 6) * 0.18;
        bodyPivot.position.y = Math.abs(Math.sin(t * 6)) * 0.14;
        break;

      case 'kanji_slash': {
        const swing = THREE.MathUtils.clamp((activeEmote!.elapsed - 0.6) * 4.5, 0, 1);
        torsoGroup.rotation.y = -0.65 + swing * 1.4;
        armR.rotation.x = -1.65;
        armR.rotation.z = -0.8 + swing * 1.6;
        break;
      }
    }
  };

  const applyOutfit = (outfitId: string) => {
    const def = getOutfitById(outfitId);
    if (def.id === currentOutfitId && (def.id === DEFAULT_EQUIPPED_OUTFIT || outfitTorsoAnchor.children.length > 0)) {
      return;
    }
    currentOutfitId = def.id;
    buildOutfitGeometry(def);
    buildOutfitAura(def);
  };

  if (options?.initialOutfitId) {
    applyOutfit(options.initialOutfitId);
  }

  return {
    getOutfitId: () => currentOutfitId,
    applyOutfit,
    triggerEmote,
    stopEmote: clearEmote,
    getActiveEmoteId: () => activeEmote?.def.id ?? null,
    isHostingJoinableDance: () => Boolean(activeEmote?.def.joinableDance),
    triggerVictoryTrophy,
    update(dt, t, moveSpeed) {
      // Gentle kitsune spirit tail sway
      if (kitsuneTailL && kitsuneTailR) {
        const wag = Math.sin(t * 4.2 + moveSpeed * 0.6) * 0.16;
        kitsuneTailL.rotation.y = wag;
        kitsuneTailR.rotation.y = -wag;
      }

      if (currentAura) {
        currentAura.update(dt, t, moveSpeed);
      }

      // Reset bodyPivot spin, torso yaw & head tilt cleanly when not emoting
      if (parts && !activeEmote) {
        parts.bodyPivot.rotation.y = 0;
        parts.torsoGroup.rotation.y = 0;
        parts.headGroup.rotation.z = 0;
      }

      if (activeEmote) {
        activeEmote.elapsed += dt;
        const prog = activeEmote.elapsed / Math.max(0.5, activeEmote.def.durationSec);
        if (prog >= 1) {
          if (parts) {
            parts.bodyPivot.rotation.y = 0;
            parts.torsoGroup.rotation.y = 0;
            parts.headGroup.rotation.z = 0;
          }
          clearEmote();
        } else {
          // Non-VFX sitting emote cancels gently if player runs away
          if (activeEmote.def.anim === 'study_sit' && moveSpeed > 1.8) {
            clearEmote();
          } else {
            applyEmoteBodyPose(activeEmote.def, t, moveSpeed);
            activeEmote.bubbleSprite.position.y = bubbleOffsetY + Math.sin(t * 4.4) * 0.06;
            activeEmote.updateVfx(dt, t, prog);
          }
        }
      }

      if (victoryTrophy) {
        victoryTrophy.elapsed += dt;
        const p = victoryTrophy.elapsed / victoryTrophy.duration;
        if (p >= 1) {
          clearTrophy();
        } else {
          const fade = p < 0.12 ? p / 0.12 : p > 0.8 ? (1 - p) / 0.2 : 1;
          victoryTrophy.trophyPivot.rotation.y = t * 3.4;
          victoryTrophy.trophyPivot.position.y = 2.28 + Math.sin(t * 4.6) * 0.12;
          victoryTrophy.trophyPivot.scale.setScalar(Math.max(0.01, fade));

          for (let i = 0; i < victoryTrophy.sparkles.length; i += 1) {
            const s = victoryTrophy.sparkles[i];
            const sp = ((victoryTrophy.elapsed * 0.85 + i * 0.04) % 1 + 1) % 1;
            s.mesh.position.set(s.vx * sp * 1.4, 2.2 + s.vy * sp - 1.3 * sp * sp, s.vz * sp * 1.4);
            s.mesh.rotation.y = t * 5;
            s.mesh.scale.setScalar(Math.sin(sp * Math.PI) * fade);
          }
        }
      }
    },
    dispose() {
      clearEmote();
      clearTrophy();
      clearAura();
      clearOutfitMeshes();
      setBaseMeshesVisible(true);
      if (parts) {
        parts.torsoGroup.remove(outfitTorsoAnchor);
        parts.headGroup.remove(outfitHeadAnchor);
        parts.armL.remove(outfitArmLAnchor);
        parts.armR.remove(outfitArmRAnchor);
        parts.legL.remove(outfitLegLAnchor);
        parts.legR.remove(outfitLegRAnchor);
      }
      avatarRoot.remove(auraAnchor);
      avatarRoot.remove(vfxAnchor);
    },
  };
}
