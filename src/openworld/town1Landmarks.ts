// Town 1 Iconic Multiplayer Entrance Landmarks (FREE Flagship Hub):
// 1) Kyoto Style & Emote Boutique (East Entrance Plaza, interact at [14.5, 0, 25.5])
//    with glowing neon marquee + 3 LIVE rotating 3D Legendary Outfit Mannequins on glass pedestals!
// 2) Towering 36-Meter Sky-High 3D Leaderboard Monument (West Entrance Plaza, interact at [-14.5, 0, 25.5])
//    with 4-sided live dynamic CanvasTexture Sky-Obelisk rankings + Hero Top-3 3D Crown Podium!
// Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode, ZERO parcel overlaps, ZERO Z-fighting.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, type ToonKit } from '../components/kaigoVoxel';
import {
  TOWN1_BOUTIQUE_POS,
  TOWN1_LEADERBOARD_POS,
  getOutfitById,
  type OutfitDef,
} from './cosmeticsCatalog';
import {
  LEADERBOARD_SECTOR_LABELS,
  SEEDED_LEADERBOARD_PLAYERS,
  type LeaderboardEntry,
} from './leaderboardSeed';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from './worldMaterials';
import { OW_Y, type ColliderBox } from './worldTypes';
import { addScaledUvSlab, stampKyotoLampPost } from './detailKit';

export const BOUTIQUE_INTERACT_POS = TOWN1_BOUTIQUE_POS;
export const LEADERBOARD_INTERACT_POS = TOWN1_LEADERBOARD_POS;

export interface Town1LandmarksHandle {
  update: (t: number, lamps: number) => void;
  updateTopPlayers: (entries: readonly LeaderboardEntry[]) => void;
  boutiquePos: readonly [number, number, number];
  leaderboardPos: readonly [number, number, number];
  dispose: () => void;
}

// Active mounted landmark instance registry so openWorldManager / KaigoWorld3D / App
// can push live LeaderboardEntry[] updates directly onto the 36m 3D Sky Obelisk!
let activeLandmarksHandle: Town1LandmarksHandle | null = null;
let pendingLeaderboardEntries: readonly LeaderboardEntry[] | null = null;

export function updateTown1LeaderboardTower(entries: readonly LeaderboardEntry[]): void {
  pendingLeaderboardEntries = entries;
  if (activeLandmarksHandle) {
    activeLandmarksHandle.updateTopPlayers(entries);
  }
}

// ============================================================================
// Dynamic Sculpted Blocky Avatar Statue Builder (for Boutique Mannequins & Top-3 Heroes!)
// ============================================================================
interface AnimatedHeroAvatar {
  root: THREE.Group;
  bodyParts: {
    torsoMat: THREE.MeshStandardMaterial;
    accentMat: THREE.MeshStandardMaterial;
    legsMat: THREE.MeshStandardMaterial;
    shoeMat: THREE.MeshStandardMaterial;
    trimMat: THREE.MeshStandardMaterial;
  };
  accessoryGroup: THREE.Group;
  vfxGroup: THREE.Group;
  vfxUpdate: (t: number) => void;
  setOutfit: (outfitId: string) => void;
  dispose: () => void;
}

function createSculptedBlockyAvatar(
  initialOutfitId: string,
  scale: number,
  sharedGeos: {
    head: THREE.BoxGeometry;
    hair: THREE.BoxGeometry;
    eye: THREE.BoxGeometry;
    torso: THREE.BoxGeometry;
    arm: THREE.BoxGeometry;
    leg: THREE.BoxGeometry;
    shoe: THREE.BoxGeometry;
    sash: THREE.BoxGeometry;
    petal: THREE.BoxGeometry;
    orb: THREE.OctahedronGeometry;
    ring: THREE.TorusGeometry;
    tail: THREE.BoxGeometry;
    pauldron: THREE.BoxGeometry;
    visor: THREE.BoxGeometry;
    crest: THREE.BoxGeometry;
  },
): AnimatedHeroAvatar {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const ownedMats: THREE.Material[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F0C49E', roughness: 0.78 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: '#241E26', roughness: 0.82 }));
  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#1B1D24' }));
  const torsoMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2F5D8C', roughness: 0.62 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F2E7D3', roughness: 0.55 }));
  const legsMat = trackMat(new THREE.MeshStandardMaterial({ color: '#283244', roughness: 0.72 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E232E', roughness: 0.78 }));
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5C451',
      emissive: new THREE.Color('#B88420'),
      emissiveIntensity: 0.35,
      roughness: 0.36,
      metalness: 0.42,
    }),
  );

  // Legs & shoes (y = 0 .. 0.62)
  for (const sx of [-0.14, 0.14]) {
    const shoe = new THREE.Mesh(sharedGeos.shoe, shoeMat);
    shoe.position.set(sx, 0.08, 0.03);
    root.add(shoe);

    const leg = new THREE.Mesh(sharedGeos.leg, legsMat);
    leg.position.set(sx, 0.38, 0);
    leg.castShadow = true;
    root.add(leg);
  }

  // Torso + chest sash/collar trim (y = 0.64 .. 1.24)
  const torso = new THREE.Mesh(sharedGeos.torso, torsoMat);
  torso.position.set(0, 0.94, 0);
  torso.castShadow = true;
  root.add(torso);

  const sash = new THREE.Mesh(sharedGeos.sash, accentMat);
  sash.position.set(0, 0.76, 0);
  root.add(sash);

  // Arms slightly posed heroically
  const leftArm = new THREE.Mesh(sharedGeos.arm, torsoMat);
  leftArm.position.set(-0.34, 0.92, 0.02);
  leftArm.rotation.z = 0.14;
  leftArm.castShadow = true;
  root.add(leftArm);

  const rightArm = new THREE.Mesh(sharedGeos.arm, torsoMat);
  rightArm.position.set(0.34, 0.92, 0.02);
  rightArm.rotation.z = -0.14;
  rightArm.castShadow = true;
  root.add(rightArm);

  // Iconic blocky head + hair + expressive dark voxel eyes (y = 1.26 .. 1.72)
  const head = new THREE.Mesh(sharedGeos.head, skinMat);
  head.position.set(0, 1.48, 0);
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(sharedGeos.hair, hairMat);
  hair.position.set(0, 1.62, -0.02);
  root.add(hair);

  for (const ex of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(sharedGeos.eye, eyeMat);
    eye.position.set(ex, 1.48, 0.225);
    root.add(eye);
  }

  const accessoryGroup = new THREE.Group();
  const vfxGroup = new THREE.Group();
  root.add(accessoryGroup, vfxGroup);

  let activeVfxUpdater: (t: number) => void = () => {};
  let dynamicMats: THREE.Material[] = [];

  const clearDynamic = () => {
    while (accessoryGroup.children.length > 0) {
      accessoryGroup.remove(accessoryGroup.children[0]);
    }
    while (vfxGroup.children.length > 0) {
      vfxGroup.remove(vfxGroup.children[0]);
    }
    for (const m of dynamicMats) m.dispose();
    dynamicMats = [];
    activeVfxUpdater = () => {};
  };

  const applyOutfit = (outfitId: string) => {
    clearDynamic();
    const def: OutfitDef = getOutfitById(outfitId);
    torsoMat.color.set(def.palette.topHex);
    accentMat.color.set(def.palette.topAccentHex);
    legsMat.color.set(def.palette.bottomHex);
    shoeMat.color.set(def.palette.shoeHex);
    trimMat.color.set(def.palette.trimHex);
    trimMat.emissive.set(def.palette.auraPrimaryHex);
    trimMat.emissiveIntensity = def.aura === 'none' ? 0.1 : 0.45;

    const mkGlow = (hex: string, opacity = 1) => {
      const m = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: opacity < 1,
        opacity,
        toneMapped: false,
      });
      dynamicMats.push(m);
      return m;
    };

    if (def.accessoryTag === 'sakura_shogun_armor') {
      // Sculpted Crimson-Gold Samurai Pauldrons + Golden Kabuto Crescent Crest + Back Halo + Orbiting Sakura Petals!
      for (const sx of [-0.42, 0.42]) {
        const p = new THREE.Mesh(sharedGeos.pauldron, trimMat);
        p.position.set(sx, 1.18, 0);
        p.rotation.z = sx < 0 ? 0.22 : -0.22;
        accessoryGroup.add(p);
      }
      const crestL = new THREE.Mesh(sharedGeos.crest, trimMat);
      crestL.position.set(-0.14, 1.82, 0.16);
      crestL.rotation.z = 0.42;
      const crestR = new THREE.Mesh(sharedGeos.crest, trimMat);
      crestR.position.set(0.14, 1.82, 0.16);
      crestR.rotation.z = -0.42;
      accessoryGroup.add(crestL, crestR);

      const haloMat = mkGlow('#FFD166', 0.82);
      const backHalo = new THREE.Mesh(sharedGeos.ring, haloMat);
      backHalo.position.set(0, 1.25, -0.28);
      backHalo.scale.setScalar(0.85);
      vfxGroup.add(backHalo);

      const petalMat = mkGlow('#FF8FC0');
      const petals: THREE.Mesh[] = [];
      for (let i = 0; i < 7; i += 1) {
        const pt = new THREE.Mesh(sharedGeos.petal, petalMat);
        vfxGroup.add(pt);
        petals.push(pt);
      }
      activeVfxUpdater = (t: number) => {
        backHalo.rotation.z = t * 1.1;
        for (let i = 0; i < petals.length; i += 1) {
          const a = t * 2.2 + (i / petals.length) * Math.PI * 2;
          const r = 0.68 + Math.sin(t * 2.4 + i) * 0.12;
          petals[i].position.set(Math.cos(a) * r, 0.42 + ((t * 0.48 + i * 0.17) % 1.35), Math.sin(a) * r);
          petals[i].rotation.set(t * 2.1 + i, a, t * 1.6);
        }
      };
    } else if (def.accessoryTag === 'cyber_visor_collar') {
      // Glowing Cyan Cyber Visor + Neon Collar + Dual Tilted Counter-Rotating Cyan/Magenta Hologram Rings!
      const visorMat = mkGlow('#00F0FF');
      const visor = new THREE.Mesh(sharedGeos.visor, visorMat);
      visor.position.set(0, 1.49, 0.22);
      accessoryGroup.add(visor);

      const ringMat1 = mkGlow('#00F0FF', 0.88);
      const ringMat2 = mkGlow('#FF2E97', 0.85);
      const r1 = new THREE.Mesh(sharedGeos.ring, ringMat1);
      r1.position.set(0, 0.96, 0);
      r1.scale.setScalar(0.95);
      const r2 = new THREE.Mesh(sharedGeos.ring, ringMat2);
      r2.position.set(0, 0.96, 0);
      r2.scale.setScalar(0.76);
      vfxGroup.add(r1, r2);

      activeVfxUpdater = (t: number) => {
        r1.rotation.set(Math.PI * 0.36, t * 1.8, 0.3);
        r2.rotation.set(-Math.PI * 0.34, -t * 2.3, -0.35);
      };
    } else if (def.accessoryTag === 'kitsune_mask_tails') {
      // Side Kitsune Mask + Twin Glowing Spirit Tails + 4 Orbiting Blue-Gold Kitsunebi Orbs!
      const maskMat = mkGlow('#FFF7E6');
      const mask = new THREE.Mesh(sharedGeos.visor, maskMat);
      mask.position.set(0.24, 1.62, 0.06);
      mask.rotation.y = Math.PI * 0.42;
      accessoryGroup.add(mask);

      const tailMat = mkGlow('#FFE7A8', 0.92);
      const tailL = new THREE.Mesh(sharedGeos.tail, tailMat);
      tailL.position.set(-0.22, 0.72, -0.36);
      tailL.rotation.set(-0.45, -0.25, 0.32);
      const tailR = new THREE.Mesh(sharedGeos.tail, tailMat);
      tailR.position.set(0.22, 0.72, -0.36);
      tailR.rotation.set(-0.45, 0.25, -0.32);
      accessoryGroup.add(tailL, tailR);

      const orbBlue = mkGlow('#4CC9F0');
      const orbGold = mkGlow('#FFD166');
      const orbs: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i += 1) {
        const orb = new THREE.Mesh(sharedGeos.orb, i % 2 === 0 ? orbBlue : orbGold);
        vfxGroup.add(orb);
        orbs.push(orb);
      }
      activeVfxUpdater = (t: number) => {
        tailL.rotation.z = 0.32 + Math.sin(t * 3.0) * 0.14;
        tailR.rotation.z = -0.32 - Math.sin(t * 3.0 + 0.6) * 0.14;
        for (let i = 0; i < orbs.length; i += 1) {
          const a = t * 2.0 + (i / orbs.length) * Math.PI * 2;
          orbs[i].position.set(Math.cos(a) * 0.72, 1.0 + Math.sin(t * 2.8 + i * 1.4) * 0.28, Math.sin(a) * 0.72);
          orbs[i].rotation.y = t * 2.5;
        }
      };
    } else if (def.accessoryTag === 'golden_sensei_haori' || def.accessoryTag === 'mochi_vip_tux') {
      // Golden Sensei Orbiting Lanterns / Mochi VIP Sparkles
      const orbGold = mkGlow(def.palette.auraPrimaryHex);
      const orbs: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i += 1) {
        const orb = new THREE.Mesh(sharedGeos.orb, orbGold);
        vfxGroup.add(orb);
        orbs.push(orb);
      }
      activeVfxUpdater = (t: number) => {
        for (let i = 0; i < orbs.length; i += 1) {
          const a = t * 1.6 + (i / orbs.length) * Math.PI * 2;
          orbs[i].position.set(Math.cos(a) * 0.68, 0.95 + Math.sin(t * 2.4 + i) * 0.35, Math.sin(a) * 0.68);
          orbs[i].rotation.y = t * 2.0;
        }
      };
    }
  };

  applyOutfit(initialOutfitId);

  return {
    root,
    bodyParts: { torsoMat, accentMat, legsMat, shoeMat, trimMat },
    accessoryGroup,
    vfxGroup,
    vfxUpdate: (t: number) => activeVfxUpdater(t),
    setOutfit: applyOutfit,
    dispose() {
      clearDynamic();
      for (const m of ownedMats) m.dispose();
    },
  };
}

// ============================================================================
// ============================================================================
// High-Res Dynamic 36m Sky-Obelisk Leaderboard Canvas Texture Renderer
// Exact 1:3 aspect ratio (512x1536 -> 3.22m x 9.66m plane) for ZERO distortion!
// ============================================================================
function createSkyLeaderboardCanvas(): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  material: THREE.MeshStandardMaterial;
  redraw: (entries: readonly LeaderboardEntry[]) => void;
  dispose: () => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveIntensity: 0.78,
    roughness: 0.35,
    metalness: 0.12,
  });

  const redraw = (entries: readonly LeaderboardEntry[]) => {
    if (!ctx) return;
    const W = 512;
    const H = 1536;

    // Deep obsidian Kyoto night gradient background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0D1322');
    bg.addColorStop(0.45, '#131C30');
    bg.addColorStop(1, '#0B101D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Ornate 24k Gold double architectural frame
    ctx.strokeStyle = '#F0B44C';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.strokeStyle = 'rgba(240, 180, 76, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    // Header Banner
    const hdrGrad = ctx.createLinearGradient(28, 34, W - 28, 196);
    hdrGrad.addColorStop(0, '#2B1E14');
    hdrGrad.addColorStop(0.5, '#593A16');
    hdrGrad.addColorStop(1, '#2B1E14');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(28, 34, W - 56, 162);
    ctx.strokeStyle = '#F5C451';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 34, W - 56, 162);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE28A';
    ctx.font = '800 32px "Noto Sans JP", system-ui, sans-serif';
    ctx.fillText('KYOTO SKY RANKINGS', W * 0.5, 86);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 25px "Padauk", "Noto Sans Myanmar", system-ui, sans-serif';
    ctx.fillText('ကျိုတို ထိပ်တန်းစာရင်း မျှော်စင်', W * 0.5, 134);

    ctx.fillStyle = '#7CE8D0';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(`${entries.length}+ SSW TRAINEES • LIVE EXP`, W * 0.5, 176);

    // Top 10 Live Ranked Rows (generous vertical spacing for crystal-clear reading!)
    const top10 = entries.slice(0, 10);
    const startY = 222;
    const rowH = 114;

    top10.forEach((row, idx) => {
      const rank = row.rank ?? idx + 1;
      const y = startY + idx * rowH;

      const isTop1 = rank === 1;
      const isTop2 = rank === 2;
      const isTop3 = rank === 3;
      const rowFill = row.isSelf
        ? 'rgba(40, 194, 149, 0.28)'
        : isTop1
          ? 'rgba(245, 196, 81, 0.24)'
          : isTop2
            ? 'rgba(203, 213, 225, 0.16)'
            : isTop3
              ? 'rgba(217, 132, 76, 0.18)'
              : idx % 2 === 0
                ? 'rgba(255, 255, 255, 0.05)'
                : 'rgba(255, 255, 255, 0.02)';
      ctx.fillStyle = rowFill;
      ctx.fillRect(30, y, W - 60, rowH - 12);

      const borderCol = row.isSelf
        ? '#28C295'
        : isTop1
          ? '#F5C451'
          : isTop2
            ? '#CBD5E1'
            : isTop3
              ? '#D9844C'
              : 'rgba(255, 255, 255, 0.12)';
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = rank <= 3 || row.isSelf ? 3 : 1.5;
      ctx.strokeRect(30, y, W - 60, rowH - 12);

      // Rank Medal Badge
      ctx.fillStyle = isTop1 ? '#F5C451' : isTop2 ? '#DCE4F0' : isTop3 ? '#E09252' : '#26344D';
      ctx.fillRect(42, y + 18, 62, 66);
      ctx.textAlign = 'center';
      ctx.fillStyle = rank <= 3 ? '#151926' : '#E2E8F0';
      ctx.font = '800 28px system-ui, sans-serif';
      ctx.fillText(`#${rank}`, 73, y + 61);

      // Sector color accent pip
      const secColor = LEADERBOARD_SECTOR_LABELS[row.sector]?.colorHex ?? '#4FA8D8';
      ctx.fillStyle = secColor;
      ctx.fillRect(116, y + 20, 7, 62);

      // Player Name + LV + PRO
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px system-ui, sans-serif';
      const displayName = row.name.length > 15 ? `${row.name.slice(0, 14)}..` : row.name;
      ctx.fillText(displayName, 134, y + 48);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 18px system-ui, sans-serif';
      const tag = `LV ${row.level}  •  ${row.duelWins}W${row.isPro ? '  •  PRO' : ''}`;
      ctx.fillText(tag, 134, y + 80);

      // Right-aligned Glowing EXP
      ctx.textAlign = 'right';
      ctx.fillStyle = isTop1 ? '#FFE27A' : '#64E6C8';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillText(`${row.xp.toLocaleString()}`, W - 44, y + 52);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText('EXP', W - 44, y + 76);
    });

    // Bottom Callout Footer
    ctx.fillStyle = 'rgba(240, 180, 76, 0.16)';
    ctx.fillRect(30, H - 144, W - 60, 104);
    ctx.strokeStyle = '#F0B44C';
    ctx.lineWidth = 3;
    ctx.strokeRect(30, H - 144, W - 60, 104);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE6A0';
    ctx.font = '700 23px "Padauk", "Noto Sans Myanmar", system-ui, sans-serif';
    ctx.fillText('အဆင့်စာရင်းအပြည့်အစုံ ကြည့်ရန် ဝင်ပါ', W * 0.5, H - 96);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('TAP GOLDEN PAD TO VIEW FULL 112+ RANKINGS', W * 0.5, H - 58);

    texture.needsUpdate = true;
  };

  redraw(SEEDED_LEADERBOARD_PLAYERS);

  return {
    canvas,
    texture,
    material,
    redraw,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

// ============================================================================
// Upper 36m Sky-Obelisk Kyoto Crest Banner (Exact 1:2 aspect: 512x1024 -> 3.16m x 6.32m)
// ============================================================================
function createSkyCrestBanner(): {
  texture: THREE.CanvasTexture;
  material: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, '#1B1424');
    bg.addColorStop(0.5, '#0F182C');
    bg.addColorStop(1, '#1B1424');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 1024);

    ctx.strokeStyle = '#F5C451';
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, 480, 992);
    ctx.strokeStyle = 'rgba(40, 194, 149, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, 448, 960);

    // Ornate Gold Diamond Medallion
    ctx.save();
    ctx.translate(256, 290);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(245, 196, 81, 0.16)';
    ctx.fillRect(-105, -105, 210, 210);
    ctx.strokeStyle = '#F5C451';
    ctx.lineWidth = 6;
    ctx.strokeRect(-105, -105, 210, 210);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE488';
    ctx.font = '900 92px "Noto Sans JP", system-ui, sans-serif';
    ctx.fillText('合格', 256, 322);

    ctx.fillStyle = '#28C295';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('KAIGOPASS AI', 256, 510);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px system-ui, sans-serif';
    ctx.fillText('SKY TOWER', 256, 566);

    ctx.fillStyle = '#FFE28A';
    ctx.font = '700 30px "Padauk", "Noto Sans Myanmar", system-ui, sans-serif';
    ctx.fillText('ကျိုတို ထိပ်တန်းစာရင်း', 256, 650);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('KYOTO SSW LEGENDS', 256, 718);

    // Subtle geometric gold lattice footer bars
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i === 1 ? '#28C295' : '#F5C451';
      ctx.fillRect(96 + i * 24, 790 + i * 38, 320 - i * 48, 12);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveIntensity: 0.72,
    roughness: 0.35,
    metalness: 0.15,
  });

  return {
    texture,
    material,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

// ============================================================================
// Floating Hero Plaque Helper (Top 3 Statues & Mannequin Labels)
// ============================================================================
function createHeroPlaque(
  topText: string,
  bottomText: string,
  accentHex: string,
): {
  texture: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  redraw: (top: string, bottom: string) => void;
  dispose: () => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const redraw = (top: string, bottom: string) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 320, 112);
    ctx.fillStyle = 'rgba(13, 19, 34, 0.9)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 100, 16);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = accentHex;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(top.slice(0, 20), 160, 46);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px "Padauk", system-ui, sans-serif';
    ctx.fillText(bottom.slice(0, 24), 160, 84);
    texture.needsUpdate = true;
  };

  redraw(topText, bottomText);
  return {
    texture,
    material,
    redraw,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

// ============================================================================
// Public Mount: Town 1 Style Boutique + 36m Sky-High Leaderboard Monument
// ============================================================================
export function mountTown1Landmarks(
  group: THREE.Group,
  mats: WorldMaterialPack,
  toonKit: ToonKit,
  colliders: ColliderBox[],
): Town1LandmarksHandle {
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedSigns: ShopSignBundle[] = [];
  const ownedPlaques: Array<{ dispose: () => void }> = [];
  const avatars: AnimatedHeroAvatar[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const vox = new VoxelBuilder();
  const glow = new VoxelBuilder();

  const sharedAvatarGeos = {
    head: trackGeo(new THREE.BoxGeometry(0.44, 0.44, 0.44)),
    hair: trackGeo(new THREE.BoxGeometry(0.48, 0.2, 0.48)),
    eye: trackGeo(new THREE.BoxGeometry(0.06, 0.08, 0.03)),
    torso: trackGeo(new THREE.BoxGeometry(0.5, 0.6, 0.3)),
    arm: trackGeo(new THREE.BoxGeometry(0.16, 0.54, 0.18)),
    leg: trackGeo(new THREE.BoxGeometry(0.2, 0.5, 0.22)),
    shoe: trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.28)),
    sash: trackGeo(new THREE.BoxGeometry(0.53, 0.14, 0.33)),
    petal: trackGeo(new THREE.BoxGeometry(0.14, 0.03, 0.1)),
    orb: trackGeo(new THREE.OctahedronGeometry(0.1, 0)),
    ring: trackGeo(new THREE.TorusGeometry(0.76, 0.04, 6, 24)),
    tail: trackGeo(new THREE.BoxGeometry(0.14, 0.58, 0.14)),
    pauldron: trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.34)),
    visor: trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.08)),
    crest: trackGeo(new THREE.BoxGeometry(0.07, 0.28, 0.06)),
  };

  // ==========================================================================
  // 1. KYOTO STYLE & EMOTE BOUTIQUE (East Entrance Plaza, faces West -X onto Grand Blvd!)
  // ==========================================================================
  // Paved wet-cobblestone welcome link from Grand Blvd (x=4.2..10.2, z=21.6..25.0 — strictly north of apron_mochi!)
  addScaledUvSlab(group, ownedGeos, 4.2, 10.2, 21.6, 25.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);
  // Raised Granite & Gold Showcase Forecourt Plaza (x: 10.2..25.0, z: 21.4..28.8 at OW_Y.SIDEWALK)
  addScaledUvSlab(group, ownedGeos, 10.2, 25.0, 21.4, 28.8, OW_Y.SIDEWALK, mats.sidewalkTile, 0.16, 0.26);

  // Sleek Kyoto Glass & Yakisugi-Timber Boutique Storefront (x: 17.6..24.6, z: 21.6..28.6)
  const bCx = 21.1;
  const bCz = 25.1;
  const bY = OW_Y.SIDEWALK;
  vox.box(bCx, bY + 2.6, bCz, 6.8, 5.2, 7.0, '#1D2434');
  // Timber corner columns & warm gold moldings
  for (const sx of [-3.35, 3.35]) {
    for (const sz of [-3.45, 3.45]) {
      vox.box(bCx + sx, bY + 2.65, bCz + sz, 0.36, 5.3, 0.36, KYOTO.woodDark);
    }
  }
  vox.box(bCx, bY + 5.25, bCz, 7.2, 0.24, 7.4, KYOTO.gold);
  // Stepped Indigo Kawara Boutique Roof + Glowing Neon Crown Accent!
  vox.box(bCx, bY + 5.9, bCz, 8.2, 1.0, 8.4, '#2A334A');
  vox.box(bCx, bY + 6.75, bCz, 6.2, 0.85, 6.4, '#20283B');
  vox.box(bCx, bY + 7.35, bCz, 3.8, 0.45, 4.0, '#2A334A');
  glow.box(bCx - 3.65, bY + 5.25, bCz, 0.14, 0.18, 7.4, '#FF6B98');
  glow.box(bCx - 3.65, bY + 4.98, bCz, 0.14, 0.14, 7.4, '#00F0FF');

  // Illuminated Glass Storefront Bays facing West (-X) toward Central Grand Blvd!
  glow.box(17.68, bY + 2.2, bCz, 0.12, 3.4, 5.8, '#FFF0D0');
  vox.box(17.56, bY + 2.2, bCz - 1.9, 0.16, 3.5, 0.14, KYOTO.woodDark);
  vox.box(17.56, bY + 2.2, bCz + 1.9, 0.16, 3.5, 0.14, KYOTO.woodDark);
  // Interior glowing fashion silhouettes & boutique awning overhanging the pedestals!
  vox.box(16.6, bY + 3.85, bCz, 2.5, 0.24, 7.4, '#B82E42');
  vox.box(16.6, bY + 3.7, bCz, 2.6, 0.1, 7.5, KYOTO.gold);
  // Side showcase windows on North & South faces
  glow.box(bCx, bY + 2.2, 21.56, 4.4, 2.8, 0.12, '#FFE7BE');
  glow.box(bCx, bY + 2.2, 28.64, 4.4, 2.8, 0.12, '#FFE7BE');

  // Main Illuminated Boutique Neon Marquee Sign facing West (-X) straight toward Town 1 entrance!
  const marqueeSign = createShopSignCanvas({
    titleJp: '京都スタイル・エモート店',
    titleMy: 'ဖက်ရှင်နှင့် Emote ဆိုင်',
    titleEn: 'STYLE & EMOTE BOUTIQUE',
    accentHex: '#FF6B98',
    style: 'neon_horizontal',
    width: 640,
    height: 192,
  });
  ownedSigns.push(marqueeSign);
  const marqueeMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.55, 6.2)), marqueeSign.material);
  marqueeMesh.position.set(17.25, bY + 4.82, bCz);
  group.add(marqueeMesh);

  // Projecting Vertical Neon Blade Sign on North-West corner of Boutique!
  const bladeSign = createShopSignCanvas({
    titleJp: 'スタイル',
    titleMy: 'ဖက်ရှင်',
    accentHex: '#00F0FF',
    style: 'neon_vertical',
    width: 192,
    height: 448,
  });
  ownedSigns.push(bladeSign);
  const bladeMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 3.2, 0.2)), bladeSign.material);
  bladeMesh.position.set(17.2, bY + 4.3, 21.3);
  group.add(bladeMesh);

  // Boutique Solid Building Collider (leaves forecourt & interactive pad [14.5, 0, 25.5] 100% open!)
  colliders.push({
    id: 'col_town1_style_boutique',
    type: 'box',
    minX: 17.3,
    maxX: 24.9,
    minZ: 21.3,
    maxZ: 28.9,
  });

  // 3 LIVE ANIMATED 3D BLOCKY MANNEQUINS rotating on illuminated glass sidewalk pedestals!
  const mannequinSpecs: ReadonlyArray<{
    outfitId: string;
    z: number;
    accentHex: string;
    labelTop: string;
    labelBot: string;
  }> = [
    {
      outfitId: 'sakura_shogun',
      z: 22.7,
      accentHex: '#FF7EB6',
      labelTop: 'SAKURA SHOGUN',
      labelBot: 'ချယ်ရီ ရှိုဂန်',
    },
    {
      outfitId: 'cyber_neon_ramen',
      z: 25.1,
      accentHex: '#00F0FF',
      labelTop: 'CYBER NEON',
      labelBot: 'ဆိုက်ဘာ နီယွန်',
    },
    {
      outfitId: 'celestial_kitsune',
      z: 27.5,
      accentHex: '#FFD166',
      labelTop: 'CELESTIAL KITSUNE',
      labelBot: 'နတ်မြေခွေး ခီဆုနဲ',
    },
  ];

  const pedCylGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.72, 0.56, 16));
  const pedGlowRingGeo = trackGeo(new THREE.TorusGeometry(0.64, 0.055, 8, 24));
  const pedGlassGeo = trackGeo(new THREE.CylinderGeometry(0.74, 0.74, 2.25, 16, 1, true));
  const pedGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#BCEEFF',
      transparent: true,
      opacity: 0.16,
      roughness: 0.1,
      metalness: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const plaqueGeo = trackGeo(new THREE.PlaneGeometry(1.55, 0.54));

  const mannequins: Array<{ avatar: AnimatedHeroAvatar; basePhase: number }> = [];
  mannequinSpecs.forEach((spec, idx) => {
    const mx = 16.2;
    const mz = spec.z;

    const ped = new THREE.Mesh(pedCylGeo, mats.yakisugiWood);
    ped.position.set(mx, bY + 0.28, mz);
    ped.castShadow = true;
    ped.receiveShadow = true;
    group.add(ped);

    const ringMat = trackMat(new THREE.MeshBasicMaterial({ color: spec.accentHex, toneMapped: false }));
    const ring = new THREE.Mesh(pedGlowRingGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(mx, bY + 0.56, mz);
    group.add(ring);

    const glassCase = new THREE.Mesh(pedGlassGeo, pedGlassMat);
    glassCase.position.set(mx, bY + 1.68, mz);
    glassCase.raycast = () => {};
    group.add(glassCase);

    const av = createSculptedBlockyAvatar(spec.outfitId, 0.94, sharedAvatarGeos);
    av.root.position.set(mx, bY + 0.58, mz);
    av.root.rotation.y = -Math.PI / 2;
    group.add(av.root);
    avatars.push(av);
    mannequins.push({ avatar: av, basePhase: idx * 2.1 });

    const plaque = createHeroPlaque(spec.labelTop, spec.labelBot, spec.accentHex);
    ownedPlaques.push(plaque);
    const pm = new THREE.Mesh(plaqueGeo, plaque.material);
    pm.position.set(mx - 0.12, bY + 2.95, mz);
    pm.rotation.y = -Math.PI / 2;
    group.add(pm);

    colliders.push({ id: `col_boutique_ped_${idx}`, type: 'circle', x: mx, z: mz, r: 0.72 });
  });

  // Glowing Golden Interactive Entry Pad at exact BOUTIQUE_INTERACT_POS [14.5, 0, 25.5]!
  const padGeo = trackGeo(new THREE.CylinderGeometry(1.18, 1.28, 0.05, 24));
  const padRingGeo = trackGeo(new THREE.RingGeometry(1.26, 1.56, 32));
  const boutiquePadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFE08A',
      emissive: new THREE.Color('#FF6B98'),
      emissiveIntensity: 0.65,
      roughness: 0.35,
    }),
  );
  const boutiquePad = new THREE.Mesh(padGeo, boutiquePadMat);
  boutiquePad.position.set(BOUTIQUE_INTERACT_POS[0], OW_Y.DOOR_PAD - 0.025, BOUTIQUE_INTERACT_POS[2]);
  group.add(boutiquePad);

  const boutiqueRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FF7EB6',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const boutiqueRing = new THREE.Mesh(padRingGeo, boutiqueRingMat);
  boutiqueRing.rotation.x = -Math.PI / 2;
  boutiqueRing.position.set(BOUTIQUE_INTERACT_POS[0], OW_Y.DOOR_PAD + 0.015, BOUTIQUE_INTERACT_POS[2]);
  group.add(boutiqueRing);

  // ==========================================================================
  // 2. TOWERING 36-METER SKY-HIGH 3D LEADERBOARD MONUMENT (West Entrance Plaza!)
  // ==========================================================================
  // Paved wet-cobblestone ceremonial approach from Grand Blvd (x=-10.2..-4.2, z=21.8..26.5 — clear of North Gate!)
  addScaledUvSlab(group, ownedGeos, -10.2, -4.2, 21.8, 26.5, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);
  // Grand Stepped Marble & Gold Ceremonial Plaza (x: -25.4..-10.2, z: 21.4..28.8 at OW_Y.SIDEWALK)
  addScaledUvSlab(group, ownedGeos, -25.4, -10.2, 21.4, 28.8, OW_Y.SIDEWALK, mats.sidewalkTile, 0.16, 0.24);

  const obX = -21.2;
  const obZ = 25.0;
  const obBaseY = OW_Y.SIDEWALK;

  // Grand Stepped Circular Marble & Gold Monument Base Podium (r = 3.5 -> 2.9 -> 2.4)
  vox.cyl(obX, obBaseY, obBaseY + 0.36, obZ, 3.55, '#EAE4D8', 16);
  vox.cyl(obX, obBaseY + 0.36, obBaseY + 0.44, obZ, 3.62, KYOTO.gold, 16);
  vox.cyl(obX, obBaseY + 0.44, obBaseY + 0.88, obZ, 2.95, '#DFD8CA', 16);
  vox.cyl(obX, obBaseY + 0.88, obBaseY + 0.98, obZ, 3.02, KYOTO.gold, 16);
  vox.cyl(obX, obBaseY + 0.98, obBaseY + 1.45, obZ, 2.45, '#1D2434', 12);

  // SOARING 36-METER OBSIDIAN & GOLD KYOTO SKY-OBELISK (y = 1.45 -> 36.2m!)
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111829',
      roughness: 0.32,
      metalness: 0.52,
    }),
  );
  // Lower tapered monolithic core (y = 1.45 .. 31.6)
  const shaftGeo = trackGeo(new THREE.BoxGeometry(3.45, 30.2, 3.45));
  const shaftMesh = new THREE.Mesh(shaftGeo, obsidianMat);
  shaftMesh.position.set(obX, obBaseY + 1.45 + 15.1, obZ);
  shaftMesh.castShadow = true;
  shaftMesh.receiveShadow = true;
  group.add(shaftMesh);

  // 4 Gleaming 24k Gold Vertical Corner Ribs running full height of the 36m Sky-Obelisk!
  for (const sx of [-1.72, 1.72]) {
    for (const sz of [-1.72, 1.72]) {
      vox.box(obX + sx, obBaseY + 16.5, obZ + sz, 0.28, 30.6, 0.28, KYOTO.gold);
      glow.box(obX + sx * 1.03, obBaseY + 16.5, obZ + sz * 1.03, 0.08, 29.8, 0.08, '#FFE28A');
    }
  }
  // Ornate Horizontal Kyoto Gold Collar Cornices framing the 3 monumental tiers (5.2 / 15.6 / 22.8 / 31.6)
  for (const cy of [5.2, 15.6, 22.8, 31.6]) {
    vox.box(obX, obBaseY + cy, obZ, 4.15, 0.42, 4.15, KYOTO.gold);
    vox.box(obX, obBaseY + cy + 0.32, obZ, 4.45, 0.24, 4.45, '#242D42');
  }

  // Upper Tier 3 (y = 23.2 .. 31.4): Illuminated Gold & Emerald Kyoto Kumiko Architectural Lattice Shaft!
  for (let ly = 24.4; ly <= 30.8; ly += 1.6) {
    vox.box(obX, obBaseY + ly, obZ, 3.68, 0.14, 3.68, KYOTO.gold);
  }
  for (const off of [-0.85, 0, 0.85]) {
    const colHex = off === 0 ? '#5EF2CE' : '#FFE28A';
    glow.box(obX + 1.75, obBaseY + 27.3, obZ + off, 0.08, 7.6, 0.2, colHex);
    glow.box(obX - 1.75, obBaseY + 27.3, obZ + off, 0.08, 7.6, 0.2, colHex);
    glow.box(obX + off, obBaseY + 27.3, obZ + 1.75, 0.2, 7.6, 0.08, colHex);
    glow.box(obX + off, obBaseY + 27.3, obZ - 1.75, 0.2, 7.6, 0.08, colHex);
  }

  // Monumental Glowing Golden #1-#3 Crown Spire crowning y = 31.8 .. 36.4m!
  vox.box(obX, obBaseY + 32.8, obZ, 2.7, 1.8, 2.7, '#1B2338');
  vox.box(obX, obBaseY + 33.85, obZ, 3.1, 0.35, 3.1, KYOTO.gold);
  // 4 golden crown prongs + glowing apex crystal at y = 36.0m!
  for (const [cx, cz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]] as const) {
    vox.box(obX + cx, obBaseY + 34.85, obZ + cz, 0.36, 1.7, 0.36, KYOTO.gold);
  }
  vox.cyl(obX, obBaseY + 33.9, obBaseY + 36.1, obZ, 0.22, KYOTO.gold, 8, 0.55);
  const summitJewelMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFE47A', toneMapped: false }));
  const summitJewel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.92, 0)), summitJewelMat);
  summitJewel.position.set(obX, obBaseY + 36.2, obZ);
  summitJewel.scale.set(1, 1.45, 1);
  group.add(summitJewel);

  const summitHaloGeo = trackGeo(new THREE.TorusGeometry(2.45, 0.12, 8, 32));
  const summitHalo = new THREE.Mesh(summitHaloGeo, summitJewelMat);
  summitHalo.position.set(obX, obBaseY + 35.4, obZ);
  group.add(summitHalo);

  // 4-Sided Dynamic High-Res Glowing Vertical Sky Leaderboard Panels
  // EXACT 1:3 aspect ratio (512x1536 canvas -> 3.08m x 9.24m plane, y = 5.88..15.12) — ZERO text distortion & crisp margin inside corner ribs!
  const skyBoard = createSkyLeaderboardCanvas();
  const skyCrest = createSkyCrestBanner();
  const boardGeo = trackGeo(new THREE.PlaneGeometry(3.08, 9.24));
  const crestGeo = trackGeo(new THREE.PlaneGeometry(3.06, 6.12)); // EXACT 1:2 aspect matching 512x1024 crest!
  const boardFaces: ReadonlyArray<{ dx: number; dz: number; rotY: number }> = [
    { dx: 1.76, dz: 0, rotY: Math.PI / 2 },   // East face (directly toward Grand Blvd!)
    { dx: -1.76, dz: 0, rotY: -Math.PI / 2 }, // West face
    { dx: 0, dz: 1.76, rotY: 0 },             // South face
    { dx: 0, dz: -1.76, rotY: Math.PI },      // North face
  ];
  for (const bf of boardFaces) {
    const panel = new THREE.Mesh(boardGeo, skyBoard.material);
    panel.position.set(obX + bf.dx, obBaseY + 10.5, obZ + bf.dz);
    panel.rotation.y = bf.rotY;
    group.add(panel);

    const crestPanel = new THREE.Mesh(crestGeo, skyCrest.material);
    crestPanel.position.set(obX + bf.dx, obBaseY + 19.3, obZ + bf.dz);
    crestPanel.rotation.y = bf.rotY;
    group.add(crestPanel);
  }

  colliders.push({
    id: 'col_town1_sky_obelisk',
    type: 'box',
    minX: obX - 3.6,
    maxX: obX + 3.6,
    minZ: obZ - 3.6,
    maxZ: obZ + 3.6,
  });

  // ==========================================================================
  // 3. HERO TOP-3 CROWN PODIUM (Live Sculpted 3D Avatars wearing exact Top-3 outfits!)
  // ==========================================================================
  const podiumSpecs: ReadonlyArray<{
    rank: 1 | 2 | 3;
    x: number;
    z: number;
    pedH: number;
    trimHex: string;
    labelPrefix: string;
  }> = [
    { rank: 1, x: -16.8, z: 25.0, pedH: 1.12, trimHex: '#F5C451', labelPrefix: '#1' },
    { rank: 2, x: -17.1, z: 22.8, pedH: 0.78, trimHex: '#DCE4F0', labelPrefix: '#2' },
    { rank: 3, x: -17.1, z: 27.2, pedH: 0.58, trimHex: '#E09252', labelPrefix: '#3' },
  ];

  const top3Avatars: AnimatedHeroAvatar[] = [];
  const top3Plaques: Array<ReturnType<typeof createHeroPlaque>> = [];
  let rank1Halo: THREE.Mesh | null = null;
  let rank1BeamMat: THREE.MeshBasicMaterial | null = null;

  podiumSpecs.forEach((ps, idx) => {
    const entry = SEEDED_LEADERBOARD_PLAYERS[idx];
    const pBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.76, 0.88, ps.pedH, 12)),
      mats.whiteTrim,
    );
    pBase.position.set(ps.x, obBaseY + ps.pedH * 0.5, ps.z);
    pBase.castShadow = true;
    pBase.receiveShadow = true;
    group.add(pBase);

    const pRimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: ps.trimHex,
        emissive: new THREE.Color(ps.trimHex),
        emissiveIntensity: ps.rank === 1 ? 0.55 : 0.25,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    const pRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 0.12, 12)), pRimMat);
    pRim.position.set(ps.x, obBaseY + ps.pedH + 0.04, ps.z);
    group.add(pRim);

    const heroAv = createSculptedBlockyAvatar(entry.outfitId, ps.rank === 1 ? 1.06 : 0.94, sharedAvatarGeos);
    heroAv.root.position.set(ps.x, obBaseY + ps.pedH + 0.1, ps.z);
    heroAv.root.rotation.y = Math.PI / 2; // Faces East (+X) directly toward Grand Blvd!
    group.add(heroAv.root);
    avatars.push(heroAv);
    top3Avatars.push(heroAv);

    // Floating Rank & Name Plaque above each Top-3 Champion
    const plaque = createHeroPlaque(
      `${ps.labelPrefix} ${entry.name}`,
      `${entry.xp.toLocaleString()} XP • LV ${entry.level}`,
      ps.trimHex,
    );
    ownedPlaques.push(plaque);
    top3Plaques.push(plaque);
    const pm = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.75, 0.6)), plaque.material);
    pm.position.set(ps.x + 0.1, obBaseY + ps.pedH + (ps.rank === 1 ? 2.48 : 2.2), ps.z);
    pm.rotation.y = Math.PI / 2;
    group.add(pm);

    // #1 Gold Champion Rotating Crown Halo + Translucent Vertical Sky Spotlight Beam!
    if (ps.rank === 1) {
      const hMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFE066', toneMapped: false }));
      rank1Halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.055, 8, 24)), hMat);
      rank1Halo.rotation.x = Math.PI / 2;
      rank1Halo.position.set(ps.x, obBaseY + ps.pedH + 2.02, ps.z);
      group.add(rank1Halo);

      rank1BeamMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FFE07A',
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      const beam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 0.65, 34, 14, 1, true)), rank1BeamMat);
      beam.position.set(ps.x, obBaseY + ps.pedH + 17.0, ps.z);
      beam.raycast = () => {};
      group.add(beam);
    }

    colliders.push({ id: `col_top3_ped_${ps.rank}`, type: 'circle', x: ps.x, z: ps.z, r: 0.85 });
  });

  // Glowing Golden Interactive Entry Pad at exact LEADERBOARD_INTERACT_POS [-14.5, 0, 25.5]!
  const lbPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFE699',
      emissive: new THREE.Color('#F5C451'),
      emissiveIntensity: 0.68,
      roughness: 0.32,
    }),
  );
  const lbPad = new THREE.Mesh(padGeo, lbPadMat);
  lbPad.position.set(LEADERBOARD_INTERACT_POS[0], OW_Y.DOOR_PAD - 0.025, LEADERBOARD_INTERACT_POS[2]);
  group.add(lbPad);

  const lbRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#F5C451',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const lbRing = new THREE.Mesh(padRingGeo, lbRingMat);
  lbRing.rotation.x = -Math.PI / 2;
  lbRing.position.set(LEADERBOARD_INTERACT_POS[0], OW_Y.DOOR_PAD + 0.015, LEADERBOARD_INTERACT_POS[2]);
  group.add(lbRing);

  // Decorative Warm Kyoto Corner Lamps flanking both entrance plazas
  stampKyotoLampPost(vox, glow, 10.6, OW_Y.SIDEWALK, 21.8, 'toro');
  stampKyotoLampPost(vox, glow, 10.6, OW_Y.SIDEWALK, 28.4, 'toro');
  stampKyotoLampPost(vox, glow, -10.6, OW_Y.SIDEWALK, 21.8, 'toro');
  stampKyotoLampPost(vox, glow, -10.6, OW_Y.SIDEWALK, 28.4, 'toro');

  // Merge static landmark voxels into 2 crisp draw calls
  const staticMesh = vox.mesh(toonKit, { outline: false });
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  trackGeo(staticMesh.geometry);
  group.add(staticMesh);

  const glowMesh = glow.mesh(toonKit, { outline: false, unlit: true });
  trackGeo(glowMesh.geometry);
  group.add(glowMesh);

  const updateTopPlayers = (entries: readonly LeaderboardEntry[]) => {
    if (!entries || entries.length === 0) return;
    skyBoard.redraw(entries);
    for (let i = 0; i < 3; i += 1) {
      const e = entries[i] ?? SEEDED_LEADERBOARD_PLAYERS[i];
      if (!e) continue;
      top3Avatars[i]?.setOutfit(e.outfitId);
      top3Plaques[i]?.redraw(`#${e.rank ?? i + 1} ${e.name}`, `${e.xp.toLocaleString()} XP • LV ${e.level}`);
    }
  };

  const handle: Town1LandmarksHandle = {
    boutiquePos: BOUTIQUE_INTERACT_POS,
    leaderboardPos: LEADERBOARD_INTERACT_POS,
    updateTopPlayers,
    update(t: number, lamps: number) {
      const clampedLamps = Math.max(0.2, Math.min(1.4, lamps));

      // 1. Rotate the 3 Boutique Legendary Mannequins smoothly on their glass pedestals + animate their 3D Auras!
      for (const m of mannequins) {
        m.avatar.root.rotation.y = -Math.PI / 2 + t * 0.72 + m.basePhase;
        m.avatar.vfxUpdate(t);
      }

      // 2. Gentle celebratory hover/sway on the Top-3 Hero Podium statues + their 3D Auras!
      top3Avatars.forEach((av, idx) => {
        av.root.rotation.y = Math.PI / 2 + Math.sin(t * 0.8 + idx * 1.4) * 0.24;
        av.vfxUpdate(t);
      });

      // 3. Spin the 36m Sky-Obelisk Summit Crown Jewel & Halo + #1 Champion Halo & Sky Spotlight!
      summitJewel.rotation.y = t * 1.25;
      summitHalo.rotation.set(Math.PI * 0.36 + Math.sin(t * 0.9) * 0.14, t * 0.85, 0);
      if (rank1Halo) {
        rank1Halo.rotation.z = t * 1.6;
        rank1Halo.position.y = obBaseY + 1.12 + 2.02 + Math.sin(t * 2.4) * 0.08;
      }
      if (rank1BeamMat) {
        rank1BeamMat.opacity = 0.11 + clampedLamps * 0.12 + Math.sin(t * 2.2) * 0.03;
      }

      // 4. Pulse interactive entry pads & glow intensity with day/night lamps
      const pulse = 0.55 + clampedLamps * 0.35 + Math.sin(t * 3.0) * 0.12;
      boutiquePadMat.emissiveIntensity = pulse;
      lbPadMat.emissiveIntensity = pulse;
      skyBoard.material.emissiveIntensity = 0.52 + clampedLamps * 0.45;
      skyCrest.material.emissiveIntensity = 0.48 + clampedLamps * 0.42;
      const sc = 0.94 + Math.sin(t * 3.2) * 0.08;
      boutiqueRing.scale.setScalar(sc);
      lbRing.scale.setScalar(sc);
    },
    dispose() {
      if (activeLandmarksHandle === handle) {
        activeLandmarksHandle = null;
      }
      skyBoard.dispose();
      skyCrest.dispose();
      for (const av of avatars) av.dispose();
      for (const p of ownedPlaques) p.dispose();
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };

  activeLandmarksHandle = handle;
  if (pendingLeaderboardEntries) {
    handle.updateTopPlayers(pendingLeaderboardEntries);
  }

  return handle;
}
