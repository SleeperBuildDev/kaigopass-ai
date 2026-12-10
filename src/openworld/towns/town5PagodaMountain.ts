// PRO Town 5 — Arashiyama Pagoda Mountain & Shrine (x: 62..176, z: 138..258)
// Mobile-optimized (45-60fps), ZERO Z-fighting, ZERO Unicode emojis, 100% NFC Burmese/Japanese signs.
// Features: Dual Sacred Crimson Torii & Shimenawa Braided Rope Blockades with Stone Inari Kitsune Foxes
// (gate_town5 at West [62,0,198] & North [119,0,138]), dramatic stepped terraces (y=0 -> 2.4 -> 5.2 -> 8.4)
// aligned to getTownGroundY('town5'), mossy stone retaining walls, 12 consecutive vermilion Senbon-Torii gates,
// towering 5-Story Crimson & Gold Boss Pagoda with curved eaves, flush golden wind-bells & 9-ring sorin spire,
// Shrine Main Hall, Bamboo Tea Sanctuary, Bamboo Keigo Dojo, 3F Mountain Ryokan, 3 AM Summit Watchtower,
// 3 AM Secret Grind Clearing (training dummy, kanji scrolls, bamboo tsukubai), 180 instanced bamboo stalks,
// 42 instanced crimson autumn maples, drifting mist clouds & Bus Stop!

import * as THREE from 'three';
import type { ToonKit } from '../../components/kaigoVoxel';
import { getBuildingsForTown, getProBlockadeById } from '../worldContent';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import {
  OW_Y,
  TOWN_MAP,
  assertNoParcelOverlaps,
  getTownGroundY,
  type BlockadeGateHandle,
  type BuildingDoorDef,
  type ColliderBox,
  type ParcelBox,
  type TownBuildResult,
} from '../worldTypes';
import { mountTown5Expansion } from './town5Expansion';

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface OwnedResources {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  signs: ShopSignBundle[];
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  trackSign: (s: ShopSignBundle) => ShopSignBundle;
  dispose: () => void;
}

function createResourceTracker(): OwnedResources {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const signs: ShopSignBundle[] = [];
  return {
    geometries,
    materials,
    textures,
    signs,
    trackGeo<T extends THREE.BufferGeometry>(g: T): T {
      geometries.push(g);
      return g;
    },
    trackMat<T extends THREE.Material>(m: T): T {
      materials.push(m);
      return m;
    },
    trackTex<T extends THREE.Texture>(t: T): T {
      textures.push(t);
      return t;
    },
    trackSign(s: ShopSignBundle): ShopSignBundle {
      signs.push(s);
      return s;
    },
    dispose() {
      for (const s of signs) s.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      for (const g of geometries) g.dispose();
    },
  };
}

function makeScaledMat(
  base: THREE.MeshStandardMaterial,
  repX: number,
  repY: number,
  res: OwnedResources,
): THREE.MeshStandardMaterial {
  const mat = res.trackMat(base.clone());
  if (base.map) {
    const tex = res.trackTex(base.map.clone());
    tex.repeat.set(repX, repY);
    tex.needsUpdate = true;
    mat.map = tex;
  }
  return mat;
}

function makeSlab(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  topY: number,
  thickness: number,
  mat: THREE.Material,
  res: OwnedResources,
  receiveShadow = true,
): THREE.Mesh {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const geo = res.trackGeo(new THREE.BoxGeometry(w, thickness, d));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((minX + maxX) * 0.5, topY - thickness * 0.5, (minZ + maxZ) * 0.5);
  mesh.receiveShadow = receiveShadow;
  mesh.castShadow = false;
  return mesh;
}

function createHaloSprite(
  mats: WorldMaterialPack,
  colorHex: string,
  scale: number,
  opacity: number,
  res: OwnedResources,
): THREE.Sprite {
  const sm = res.trackMat(
    new THREE.SpriteMaterial({
      map: mats.haloTexture,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sp = new THREE.Sprite(sm);
  sp.scale.set(scale, scale, 1);
  return sp;
}

/**
 * Procedural Curved Sweeping Pagoda Roof Eave (with authentic upturned corners — ZERO floating corner chips!).
 */
function createCurvedPagodaEave(
  width: number,
  depth: number,
  height: number,
  mat: THREE.Material,
  res: OwnedResources,
): THREE.Mesh {
  const segs = 12;
  const geo = res.trackGeo(new THREE.PlaneGeometry(width, depth, segs, segs));
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = Math.min(1, Math.abs(x) / hw); // clamped 0..1 to avoid float >1 NaN
    const nz = Math.min(1, Math.abs(z) / hd); // clamped 0..1
    const dEdge = Math.min(1, Math.max(nx, nz)); // 0 at apex, 1 at eave edge
    // Concave sweeping temple profile (sori)
    const sweep = Math.pow(Math.max(0, 1 - dEdge), 1.55) * height;
    // Authentic graceful upturned corners where both nx and nz approach 1
    const cornerLift = Math.pow(nx * nz, 2.2) * (height * 0.36);
    pos.setY(i, sweep + cornerLift);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const eaveMat = res.trackMat(mat.clone());
  eaveMat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, eaveMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createGableRoof(
  width: number,
  depth: number,
  ridgeH: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  res: OwnedResources,
): THREE.Group {
  const grp = new THREE.Group();
  const halfD = depth * 0.5;
  const slopeLen = Math.hypot(halfD, ridgeH);
  const angle = Math.atan2(ridgeH, halfD);

  const panelGeo = res.trackGeo(new THREE.BoxGeometry(width, 0.16, slopeLen + 0.16));
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(panelGeo, mat);
    p.position.set(0, ridgeH * 0.5, side * halfD * 0.5);
    p.rotation.x = side * angle;
    p.castShadow = true;
    p.receiveShadow = true;
    grp.add(p);
  }
  const ridge = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(width + 0.35, 0.26, 0.3)), trimMat);
  ridge.position.set(0, ridgeH + 0.08, 0);
  grp.add(ridge);
  return grp;
}

interface SwayItem {
  obj: THREE.Object3D;
  axis: 'x' | 'z';
  amp: number;
  speed: number;
  phase: number;
}

interface MistCloudItem {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  ampX: number;
  speed: number;
  phase: number;
}

/**
 * Builds a carved Stone Inari Kitsune Fox Guardian on a mossy stone pedestal with sacred red bib.
 */
function buildStoneInariFox(mats: WorldMaterialPack, res: OwnedResources, facingDir: number): THREE.Group {
  const fox = new THREE.Group();
  fox.rotation.y = facingDir;

  // Mossy stone pedestal
  const ped = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.92, 0.85, 0.92)), mats.mossyCanalWall);
  ped.position.y = 0.425;
  ped.castShadow = true;
  fox.add(ped);
  const cap = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.02, 0.12, 1.02)), mats.concrete);
  cap.position.y = 0.91;
  fox.add(cap);

  // Seated stone fox body (clean stylized geometric stonework)
  const body = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.46, 0.72, 0.52)), mats.concrete);
  body.position.set(0, 1.32, -0.02);
  body.castShadow = true;
  fox.add(body);

  // Sacred red cloth bib (yodarekake) on chest
  const bib = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.48, 0.34, 0.08)), mats.crimsonLacquer);
  bib.position.set(0, 1.44, 0.25);
  bib.rotation.x = -0.18;
  fox.add(bib);

  // Fox head + tapered snout + twin tall upright pointed ears
  const head = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.36, 0.32, 0.4)), mats.concrete);
  head.position.set(0, 1.82, 0.1);
  fox.add(head);
  const snout = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.18, 0.16, 0.28)), mats.concrete);
  snout.position.set(0, 1.76, 0.38);
  fox.add(snout);

  const earGeo = res.trackGeo(new THREE.ConeGeometry(0.085, 0.32, 4));
  for (const sx of [-0.12, 0.12]) {
    const ear = new THREE.Mesh(earGeo, mats.concrete);
    ear.position.set(sx, 2.1, 0.06);
    fox.add(ear);
  }

  // Sweeping upright carved stone fox tail
  const tail = new THREE.Mesh(res.trackGeo(new THREE.ConeGeometry(0.18, 0.85, 5)), mats.concrete);
  tail.position.set(0, 1.46, -0.34);
  tail.rotation.x = -0.26;
  fox.add(tail);

  return fox;
}

/**
 * Builds an ornate vermilion Senbon-Torii Gate anchored deep with black stone footings.
 */
function buildVermilionTorii(
  width: number,
  height: number,
  mats: WorldMaterialPack,
  res: OwnedResources,
  withLantern: boolean,
  swayItems: SwayItem[],
  phase: number,
  goldGlowMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const gate = new THREE.Group();
  const halfSpan = width * 0.48;

  const plinthGeo = res.trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.95, 8));
  const pillarGeo = res.trackGeo(new THREE.CylinderGeometry(0.15, 0.18, height, 8));
  for (const side of [-1, 1]) {
    const pl = new THREE.Mesh(plinthGeo, mats.darkMetal);
    pl.position.set(side * halfSpan, 0.12, 0);
    gate.add(pl);

    const pil = new THREE.Mesh(pillarGeo, mats.crimsonLacquer);
    pil.position.set(side * (halfSpan - 0.04), height * 0.5 + 0.1, 0);
    pil.rotation.z = side * 0.025;
    pil.castShadow = true;
    gate.add(pil);
  }

  // Lower nuki tie beam + dark wedges
  const nuki = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(width + 0.9, 0.22, 0.18)), mats.crimsonLacquer);
  nuki.position.set(0, height - 0.52, 0);
  gate.add(nuki);

  // Upper kasagi curved lintel + dark shimaki cap with upturned wing tips
  const kasagi = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(width + 1.25, 0.24, 0.28)), mats.crimsonLacquer);
  kasagi.position.set(0, height + 0.05, 0);
  kasagi.castShadow = true;
  gate.add(kasagi);

  const shimaki = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(width + 1.45, 0.14, 0.34)), mats.yakisugiWood);
  shimaki.position.set(0, height + 0.22, 0);
  gate.add(shimaki);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.68, 0.18, 0.32)), mats.crimsonLacquer);
    wing.position.set(side * (width * 0.5 + 0.72), height + 0.16, 0);
    wing.rotation.z = side * 0.26;
    gate.add(wing);
    const wingCap = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.74, 0.12, 0.36)), mats.yakisugiWood);
    wingCap.position.set(side * (width * 0.5 + 0.76), height + 0.31, 0);
    wingCap.rotation.z = side * 0.26;
    gate.add(wingCap);
  }

  // Central gilded gakuzuka plaque
  const plaqueFrame = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.46, 0.58, 0.22)), mats.yakisugiWood);
  plaqueFrame.position.set(0, height - 0.22, 0);
  gate.add(plaqueFrame);
  const plaqueGold = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.36, 0.46, 0.24)), mats.goldTrim);
  plaqueGold.position.set(0, height - 0.22, 0);
  gate.add(plaqueGold);

  // Optional glowing hanging shrine paper lantern
  if (withLantern) {
    const pivot = new THREE.Group();
    pivot.position.set(0, height - 0.62, 0);
    const cord = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 5)), mats.darkMetal);
    cord.position.y = -0.12;
    pivot.add(cord);
    const bulb = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 8)), goldGlowMat);
    bulb.position.y = -0.44;
    pivot.add(bulb);
    gate.add(pivot);
    swayItems.push({ obj: pivot, axis: 'z', amp: 0.08, speed: 1.8, phase });
  }

  return gate;
}

/**
 * Builds ONE Sacred Shimenawa Torii Border Gate with Stone Foxes & Parting Braided Shrine Rope.
 */
function buildShimenawaBarrierPortal(
  x: number,
  z: number,
  rotY: number,
  mats: WorldMaterialPack,
  res: OwnedResources,
  swayItems: SwayItem[],
  halos: THREE.Sprite[],
  goldGlowMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; leftRope: THREE.Group; rightRope: THREE.Group } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // Grand Crimson Entrance Torii (width 7.6m, height 5.6m)
  g.add(buildVermilionTorii(7.6, 5.6, mats, res, false, swayItems, x * 0.1, goldGlowMat));

  // Illuminated Shrine Gate Title Plaque
  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'အာရာရှိယာမ ၅ ထပ်စေတီတောင် (Pro)',
      titleJp: '嵐山五重塔 • SHIMENAWA GATE',
      accentHex: '#E04E45',
      style: 'shrine',
      width: 576,
      height: 160,
    }),
  );
  const plaque = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(5.2, 1.15, 0.2)), sign.material);
  plaque.position.set(0, 4.95, 0);
  g.add(plaque);

  const halo = createHaloSprite(mats, '#FF9E5A', 4.4, 0.34, res);
  halo.position.set(0, 4.95, 0);
  g.add(halo);
  halos.push(halo);

  // Twin Carved Stone Inari Fox Guardians flanking the portal
  const foxL = buildStoneInariFox(mats, res, 0.25);
  foxL.position.set(-4.65, 0, 0.85);
  g.add(foxL);
  const foxR = buildStoneInariFox(mats, res, -0.25);
  foxR.position.set(4.65, 0, 0.85);
  g.add(foxR);

  // Parting Braided Golden-Straw Shimenawa Rope Barrier + White Zig-Zag Shide Talismans!
  const ropeMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#D8B464', roughness: 0.82 }));
  const shideMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FAF8F2',
      emissive: new THREE.Color('#FFF4D8'),
      emissiveIntensity: 0.35,
      roughness: 0.55,
    }),
  );

  const buildHalfRope = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 3.65, 1.38, 0);
    // Braided tapered half-rope extending from pillar toward center (0)
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i += 1) {
      const u = i / 8;
      const lx = -side * u * 3.65;
      const sag = Math.sin(u * Math.PI * 0.5) * 0.32;
      pts.push(new THREE.Vector3(lx, -sag, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(res.trackGeo(new THREE.TubeGeometry(curve, 10, 0.14, 6, false)), ropeMat);
    tube.castShadow = true;
    pivot.add(tube);

    // 3 dangling white zig-zag paper shide talismans per side
    const shideGeo = res.trackGeo(new THREE.BoxGeometry(0.16, 0.52, 0.04));
    for (let k = 1; k <= 3; k += 1) {
      const shide = new THREE.Mesh(shideGeo, shideMat);
      shide.position.set(-side * k * 1.05, -0.45 - k * 0.05, 0);
      shide.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.14;
      pivot.add(shide);
    }
    return pivot;
  };

  const leftRope = buildHalfRope(-1);
  const rightRope = buildHalfRope(1);
  g.add(leftRope, rightRope);

  return { group: g, leftRope, rightRope };
}

/**
 * Builds the towering 5-Story Crimson & Gold Boss Pagoda (Goju-no-to) on Summit Terrace 3 (y = 8.4)!
 * Features curved upturned tiled eaves, 20 flush-anchored golden wind-bells & 9-ring golden Sorin spire.
 */
function buildFiveStoryBossPagoda(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
  swayItems: SwayItem[],
  halos: THREE.Sprite[],
): THREE.Group {
  const pagoda = new THREE.Group();
  pagoda.name = 'building_t5_boss_pagoda';
  const baseY = def.footprint.baseY ?? OW_Y.TERRACE_3;
  pagoda.position.set(def.footprint.cx, baseY, def.footprint.cz);
  pagoda.rotation.y = def.facingY; // -Math.PI / 2 -> local +Z faces West (-X world, down the Senbon-Torii!)

  // Raised mossy stone stylobate plinth (11.4m x 11.4m)
  const plinth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(11.4, 0.78, 11.4)), mats.mossyCanalWall);
  plinth.position.y = 0.39;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  pagoda.add(plinth);
  const plinthCap = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(11.7, 0.18, 11.7)), mats.concrete);
  plinthCap.position.y = 0.87;
  pagoda.add(plinthCap);

  // Ceremonial Entry Steps on local +Z (facing West toward Stairway 3!)
  for (let s = 0; s < 4; s += 1) {
    const step = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.6, 0.22, 0.42)), mats.concrete);
    step.position.set(0, 0.11 + s * 0.22, 6.2 - s * 0.34);
    pagoda.add(step);
  }

  // 5 Tapered Stories
  const stories = [
    { coreW: 7.4, coreH: 3.1, eaveW: 11.8, eaveH: 1.48 },
    { coreW: 6.4, coreH: 2.65, eaveW: 10.4, eaveH: 1.36 },
    { coreW: 5.5, coreH: 2.4, eaveW: 9.2, eaveH: 1.26 },
    { coreW: 4.65, coreH: 2.2, eaveW: 8.0, eaveH: 1.18 },
    { coreW: 3.85, coreH: 2.05, eaveW: 7.0, eaveH: 1.52 },
  ];

  const bellCordGeo = res.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 5));
  const bellBodyGeo = res.trackGeo(new THREE.CylinderGeometry(0.048, 0.105, 0.2, 8));
  const cornerTipGeo = res.trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.32));

  let curY = 0.96;
  stories.forEach((st, idx) => {
    const coreMidY = curY + st.coreH * 0.5;
    const hw = st.coreW * 0.5;

    // Warm cream stucco core
    const core = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(st.coreW, st.coreH, st.coreW)), mats.stuccoPlaster);
    core.position.y = coreMidY;
    core.castShadow = true;
    core.receiveShadow = true;
    pagoda.add(core);

    // Vermilion structural corner & bay columns
    const colGeo = res.trackGeo(new THREE.CylinderGeometry(0.12, 0.14, st.coreH, 8));
    for (const cx of [-hw, -hw * 0.38, hw * 0.38, hw]) {
      for (const cz of [-hw, hw]) {
        const col = new THREE.Mesh(colGeo, mats.crimsonLacquer);
        col.position.set(cx, coreMidY, cz);
        pagoda.add(col);
      }
    }
    for (const cz of [-hw * 0.38, hw * 0.38]) {
      for (const cx of [-hw, hw]) {
        const col = new THREE.Mesh(colGeo, mats.crimsonLacquer);
        col.position.set(cx, coreMidY, cz);
        pagoda.add(col);
      }
    }

    // Horizontal crimson fascia & golden collar trim
    const fascia = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(st.coreW + 0.26, 0.2, st.coreW + 0.26)),
      mats.crimsonLacquer,
    );
    fascia.position.y = curY + st.coreH - 0.18;
    pagoda.add(fascia);
    const goldBand = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(st.coreW + 0.3, 0.09, st.coreW + 0.3)),
      mats.goldTrim,
    );
    goldBand.position.y = curY + st.coreH - 0.04;
    pagoda.add(goldBand);

    // Glowing shoji temple lattice doors/windows on all 4 facades
    const winW = st.coreW * 0.36;
    const winH = st.coreH * 0.64;
    const winY = curY + st.coreH * 0.44;
    const winGeoZ = res.trackGeo(new THREE.BoxGeometry(winW, winH, 0.08));
    const winGeoX = res.trackGeo(new THREE.BoxGeometry(0.08, winH, winW));
    for (const s of [-1, 1]) {
      const wz = new THREE.Mesh(winGeoZ, mats.shojiWindowGlow);
      wz.position.set(0, winY, s * (hw + 0.04));
      pagoda.add(wz);
      const wx = new THREE.Mesh(winGeoX, mats.shojiWindowGlow);
      wx.position.set(s * (hw + 0.04), winY, 0);
      pagoda.add(wx);
    }

    // Wraparound wooden balcony (Mawarien) on stories 2..5
    if (idx > 0) {
      const balW = st.coreW + 1.25;
      const bhw = balW * 0.5;
      const deck = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(balW, 0.12, balW)), mats.cedarWood);
      deck.position.y = curY + 0.06;
      pagoda.add(deck);
      for (const s of [-1, 1]) {
        const rz = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(balW, 0.08, 0.09)), mats.crimsonLacquer);
        rz.position.set(0, curY + 0.56, s * bhw);
        pagoda.add(rz);
        const rx = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.09, 0.08, balW)), mats.crimsonLacquer);
        rx.position.set(s * bhw, curY + 0.56, 0);
        pagoda.add(rx);
      }
    }

    // Bracket complex + Upturned Curved Pagoda Roof Eave
    const eaveBaseY = curY + st.coreH;
    const bracket = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(st.coreW + 1.15, 0.28, st.coreW + 1.15)),
      mats.crimsonLacquer,
    );
    bracket.position.y = eaveBaseY + 0.06;
    pagoda.add(bracket);

    const roofMat = idx === 4 ? mats.kawaraRed : mats.kawaraIndigo;
    const eave = createCurvedPagodaEave(st.eaveW, st.eaveW, st.eaveH, roofMat, res);
    eave.position.y = eaveBaseY + 0.18;
    pagoda.add(eave);

    // 4 Flush-Anchored Golden Wind-Bells (Futaku) seated directly on upturned eave corner tips (ZERO air gap!)
    const cornerR = st.eaveW * 0.484;
    const tipY = eaveBaseY + 0.18 + st.eaveH * 0.34;
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        const tip = new THREE.Mesh(cornerTipGeo, mats.goldTrim);
        tip.position.set(cx * cornerR, tipY, cz * cornerR);
        tip.rotation.set(cz > 0 ? -0.22 : 0.22, 0, cx > 0 ? 0.22 : -0.22);
        pagoda.add(tip);

        const bellPivot = new THREE.Group();
        bellPivot.position.set(cx * cornerR, tipY - 0.04, cz * cornerR);
        const cord = new THREE.Mesh(bellCordGeo, mats.goldTrim);
        cord.position.y = -0.09;
        const bell = new THREE.Mesh(bellBodyGeo, mats.goldTrim);
        bell.position.y = -0.24;
        bellPivot.add(cord, bell);
        pagoda.add(bellPivot);
        swayItems.push({
          obj: bellPivot,
          axis: 'x',
          amp: 0.11,
          speed: 2.2 + idx * 0.2,
          phase: idx * 1.1 + cx + cz * 0.7,
        });
      }
    }

    curY = eaveBaseY + st.eaveH * 0.68;
  });

  // Grand Pagoda Entrance Signboard above 1F entrance
  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy: '၅ ထပ် Prometric ဘော့စ်စေတီ',
      titleJp: '五重塔・最終試練',
      accentHex: '#F0B44C',
      style: 'shrine',
      width: 512,
      height: 160,
    }),
  );
  const plaque = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.4, 1.1, 0.18)), sign.material);
  plaque.position.set(0, 3.85, 4.15);
  pagoda.add(plaque);

  // Gleaming 9-Ring Golden Spire (Sorin) soaring from roof apex!
  const spireBaseY = curY + 0.45;
  const roban = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.5, 0.48, 1.5)), mats.crimsonLacquer);
  roban.position.y = spireBaseY + 0.14;
  pagoda.add(roban);
  const bowl = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.46, 0.68, 0.38, 12)), mats.goldTrim);
  bowl.position.y = spireBaseY + 0.54;
  pagoda.add(bowl);

  const shaft = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.09, 0.17, 5.2, 10)), mats.goldTrim);
  shaft.position.y = spireBaseY + 3.1;
  shaft.castShadow = true;
  pagoda.add(shaft);

  // 9 Sacred Golden Rings (Kurin)
  for (let r = 0; r < 9; r += 1) {
    const ry = spireBaseY + 1.05 + r * 0.36;
    const rad = 0.46 - r * 0.022;
    const ring = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(rad, 0.055, 8, 16)), mats.goldTrim);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    pagoda.add(ring);
  }

  // Golden Flame Filigree + Glowing Sacred Hoju Jewel Apex
  const flame1 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.82, 0.7, 0.07)), mats.goldTrim);
  flame1.position.y = spireBaseY + 4.7;
  const flame2 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.07, 0.7, 0.82)), mats.goldTrim);
  flame2.position.y = spireBaseY + 4.7;
  pagoda.add(flame1, flame2);

  const jewelMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFE38A',
      emissive: new THREE.Color('#FFB838'),
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.45,
    }),
  );
  const jewel = new THREE.Mesh(res.trackGeo(new THREE.OctahedronGeometry(0.32, 1)), jewelMat);
  jewel.position.y = spireBaseY + 5.65;
  jewel.scale.set(1, 1.4, 1);
  pagoda.add(jewel);

  const apexHalo = createHaloSprite(mats, '#FFD166', 7.2, 0.4, res);
  apexHalo.position.y = spireBaseY + 5.65;
  pagoda.add(apexHalo);
  halos.push(apexHalo);

  return pagoda;
}

/**
 * Builds the 5 supporting Mountain Sanctuary buildings cleanly at their exact terrace baseY.
 */
function buildMountainSanctuaryBuilding(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
): THREE.Group {
  const root = new THREE.Group();
  root.name = `building_${def.id}`;
  const baseY = def.footprint.baseY ?? 0;
  root.position.set(def.footprint.cx, baseY, def.footprint.cz);
  root.rotation.y = def.facingY;

  const W = def.footprint.halfW * 2 - 0.35;
  const D = def.footprint.halfD * 2 - 0.35;
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const isShrine = def.id === 't5_shrine_hall';
  const isWatch = def.id === 't5_watchtower';
  const isDojo = def.id === 't5_bamboo_dojo';
  const isTea = def.id === 't5_tea_sanctuary';

  const wallMat = res.trackMat(new THREE.MeshStandardMaterial({ color: def.wallHex, roughness: 0.86 }));
  const timberMat = isShrine ? mats.crimsonLacquer : isTea ? mats.cedarWood : mats.yakisugiWood;
  const roofMat = isShrine ? mats.kawaraRed : isTea ? mats.kawaraSlate : mats.kawaraIndigo;

  const floorH = isWatch ? 3.5 : 3.1;
  const totalH = def.floors * floorH;

  // Mossy stone base foundation
  const plinth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.3, 0.42, D + 0.3)), mats.mossyCanalWall);
  plinth.position.y = 0.21;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Main timber-framed stucco structure
  const body = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W, totalH, D)), wallMat);
  body.position.y = 0.42 + totalH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Corner & intermediate pillars
  const postGeo = res.trackGeo(new THREE.BoxGeometry(0.26, totalH + 0.1, 0.26));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, timberMat);
      p.position.set(sx * (halfW - 0.04), 0.42 + totalH * 0.5, sz * (halfD - 0.04));
      root.add(p);
    }
  }

  // Floor eaves & glowing shoji windows
  for (let f = 0; f < def.floors; f += 1) {
    const wy = 0.42 + f * floorH + 1.5;
    if (f === 0) {
      const door = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.5, 2.35, 0.12)), mats.shojiWindowGlow);
      door.position.set(0, 1.55, halfD + 0.06);
      root.add(door);
      // Entrance wooden portico overhang
      const portico = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.8, 0.16, 1.35)), roofMat);
      portico.position.set(0, 2.95, halfD + 0.58);
      portico.rotation.x = 0.22;
      root.add(portico);
    } else {
      const band = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.45, 0.16, D + 0.45)), timberMat);
      band.position.y = 0.42 + f * floorH;
      root.add(band);

      const upperWin = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W - 2.0, 1.4, 0.1)), mats.shojiWindowGlow);
      upperWin.position.set(0, wy, halfD + 0.06);
      root.add(upperWin);
    }
  }

  // Roof: curved pagoda roof for Watchtower & Shrine Hall, sweeping tiled gable for others
  const roofY = 0.42 + totalH;
  if (isWatch || isShrine) {
    const eave = createCurvedPagodaEave(W + 2.4, D + 2.4, isWatch ? 2.4 : 2.1, roofMat, res);
    eave.position.y = roofY;
    root.add(eave);
    if (isWatch) {
      // Summit panorama viewing deck railing around 2F watchtower
      const rail = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 1.1, 0.12, D + 1.1)), mats.crimsonLacquer);
      rail.position.y = 0.42 + floorH + 0.82;
      root.add(rail);
    }
  } else {
    const roof = createGableRoof(W + 1.1, D + 1.2, 2.1, roofMat, timberMat, res);
    roof.position.y = roofY;
    root.add(roof);
  }

  // Wooden Dojo Banner / Shrine Plaque
  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy: def.nameMy,
      titleJp: def.nameJp,
      accentHex: def.accentHex,
      style: isShrine || isDojo ? 'shrine' : 'wood',
    }),
  );
  const sBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(Math.min(W - 0.6, 5.2), 1.25, 0.16)), sign.material);
  sBoard.position.set(0, 3.62, halfD + 0.45);
  root.add(sBoard);

  return root;
}

/**
 * Builds the atmospheric 3 AM Secret Grind Clearing on Terrace 2 (x: 136..150, z: 207..223, y = 5.2):
 * straw-wrapped Wooden Training Dummy, Hanging Kanji Scrolls, Bamboo Tsukubai water basin & stone lamps!
 */
function buildSecretGrindClearing(
  mats: WorldMaterialPack,
  res: OwnedResources,
  halos: THREE.Sprite[],
): { group: THREE.Group; colliders: ColliderBox[] } {
  const g = new THREE.Group();
  g.name = 'town5_secret_3am_clearing';
  const baseY = OW_Y.TERRACE_2; // 5.2
  const colliders: ColliderBox[] = [];

  // 1. Straw-Wrapped Wooden Martial / Study Grind Training Dummy at [140.2, 5.2, 216.8]
  const dummyG = new THREE.Group();
  dummyG.position.set(140.2, baseY, 216.8);
  const dBase = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.95, 0.16, 0.95)), mats.yakisugiWood);
  dBase.position.y = 0.08;
  dummyG.add(dBase);
  const dPost = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.95, 8)), mats.cedarWood);
  dPost.position.y = 1.05;
  dPost.castShadow = true;
  dummyG.add(dPost);
  const strawMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#D4B46A', roughness: 0.92 }));
  const dWrap = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 10)), strawMat);
  dWrap.position.y = 1.28;
  dummyG.add(dWrap);
  // Cross arms
  const dArm = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.15, 0.12, 0.12)), mats.cedarWood);
  dArm.position.y = 1.48;
  dummyG.add(dArm);
  // White "3 AM HUSS" headband tied around dummy top!
  const dBand = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8)), mats.whiteTrim);
  dBand.position.y = 1.85;
  dummyG.add(dBand);
  g.add(dummyG);
  colliders.push({ id: 't5_secret_dummy', type: 'circle', x: 140.2, z: 216.8, r: 0.65 });

  // 2. Bamboo Tsukubai Stone Water Basin with Bamboo Ladle & Spout at [147.6, 5.2, 216.2]
  const tsu = new THREE.Group();
  tsu.position.set(147.6, baseY, 216.2);
  const basin = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.58, 0.48, 0.72, 10)), mats.mossyCanalWall);
  basin.position.y = 0.36;
  basin.castShadow = true;
  tsu.add(basin);
  const waterDisk = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 10)), mats.water);
  waterDisk.position.y = 0.72;
  tsu.add(waterDisk);
  const bambooPipeV = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 6)), mats.bambooGreen);
  bambooPipeV.position.set(0.52, 0.68, 0);
  tsu.add(bambooPipeV);
  const bambooSpout = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.68, 6)), mats.bambooGreen);
  bambooSpout.rotation.z = Math.PI / 2 - 0.18;
  bambooSpout.position.set(0.24, 1.12, 0);
  tsu.add(bambooSpout);
  g.add(tsu);
  colliders.push({ id: 't5_secret_tsukubai', type: 'circle', x: 147.6, z: 216.2, r: 0.75 });

  // 3. Hanging Golden Kanji Scroll Rack + 3 AM Secret Plaque at [144.0, 5.2, 220.6]
  const rack = new THREE.Group();
  rack.position.set(144.0, baseY, 220.6);
  for (const sx of [-2.4, 2.4]) {
    const p = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.18, 2.8, 0.18)), mats.yakisugiWood);
    p.position.set(sx, 1.4, 0);
    rack.add(p);
  }
  const bar = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(5.2, 0.18, 0.2)), mats.yakisugiWood);
  bar.position.set(0, 2.7, 0);
  rack.add(bar);

  const scrollSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'မနက် ၃ နာရီ လျှို့ဝှက်လေ့ကျင့်ကွင်း',
      titleJp: '午前3時 • 合格必勝',
      accentHex: '#F0B44C',
      style: 'shrine',
      width: 512,
      height: 192,
    }),
  );
  const scrollMesh = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.2, 1.48, 0.1)), scrollSign.material);
  scrollMesh.position.set(0, 1.78, 0);
  rack.add(scrollMesh);

  const cHalo = createHaloSprite(mats, '#F0B44C', 4.6, 0.35, res);
  cHalo.position.set(0, 1.85, -0.35);
  rack.add(cHalo);
  halos.push(cHalo);

  g.add(rack);
  colliders.push({ id: 't5_secret_rack', type: 'box', minX: 141.4, maxX: 146.6, minZ: 220.1, maxZ: 221.1 });

  return { group: g, colliders };
}

/**
 * Builds a stepped stone staircase matching getTownGroundY('town5', x, z) linearly from xStart..xEnd.
 */
function buildMountainStaircase(
  xStart: number,
  xEnd: number,
  yStart: number,
  yEnd: number,
  zMin: number,
  zMax: number,
  steps: number,
  mats: WorldMaterialPack,
  res: OwnedResources,
): THREE.Group {
  const g = new THREE.Group();
  const zMid = (zMin + zMax) * 0.5;
  const widthZ = zMax - zMin;
  const dx = (xEnd - xStart) / steps;
  const dy = (yEnd - yStart) / steps;

  const stepGeo = res.trackGeo(new THREE.BoxGeometry(dx + 0.08, dy + 0.25, widthZ));
  for (let i = 0; i < steps; i += 1) {
    const sx = xStart + (i + 0.5) * dx;
    const topY = yStart + (i + 1) * dy;
    const step = new THREE.Mesh(stepGeo, i % 2 === 0 ? mats.sidewalkTile : mats.concrete);
    step.position.set(sx, topY - (dy + 0.25) * 0.5, zMid);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // Mossy stone sloped cheek retaining walls + vermilion handrail flanking stairs
  const runLen = Math.hypot(xEnd - xStart, yEnd - yStart);
  const slopeAngle = Math.atan2(yEnd - yStart, xEnd - xStart);
  const cheekGeo = res.trackGeo(new THREE.BoxGeometry(runLen + 0.4, 0.72, 0.42));
  const railGeo = res.trackGeo(new THREE.BoxGeometry(runLen + 0.3, 0.12, 0.12));
  for (const sz of [zMin - 0.18, zMax + 0.18]) {
    const cheek = new THREE.Mesh(cheekGeo, mats.mossyCanalWall);
    cheek.position.set((xStart + xEnd) * 0.5, (yStart + yEnd) * 0.5 + 0.22, sz);
    cheek.rotation.z = slopeAngle;
    cheek.castShadow = true;
    g.add(cheek);

    const rail = new THREE.Mesh(railGeo, mats.crimsonLacquer);
    rail.position.set((xStart + xEnd) * 0.5, (yStart + yEnd) * 0.5 + 0.96, sz);
    rail.rotation.z = slopeAngle;
    g.add(rail);
  }
  return g;
}

/**
 * Main Lazy Chunk Builder for PRO Town 5 — Arashiyama Pagoda Mountain & Shrine.
 */
export function buildTown5PagodaMountain(mats: WorldMaterialPack, toonKit: ToonKit): TownBuildResult {
  const res = createResourceTracker();
  const group = new THREE.Group();
  group.name = 'town5_pagoda_mountain';

  const doors = getBuildingsForTown('town5');
  const parcels: ParcelBox[] = [];
  const colliders: ColliderBox[] = [];
  const swayItems: SwayItem[] = [];
  const mistClouds: MistCloudItem[] = [];
  const halos: THREE.Sprite[] = [];

  const goldGlowMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF0C2',
      emissive: new THREE.Color('#FFBA52'),
      emissiveIntensity: 1.0,
      roughness: 0.4,
    }),
  );

  // 1. Base Mountain Valley Ground strictly at OW_Y.BASE_MEADOW (-0.08, exact seams x=61..176, z=137..258)
  const mountainMat = makeScaledMat(mats.mountainGround, 14, 14, res);
  group.add(makeSlab(61, 176, 137, 258, OW_Y.BASE_MEADOW, 0.14, mountainMat, res, true));

  // 2. Stepped Terraced Mountain Earth Massing + Mossy Stone Retaining Walls (y = 0 -> 2.4 -> 5.2 -> 8.4)
  // Exact match to getTownGroundY('town5', x, z)!
  const wallTexMat = makeScaledMat(mats.mossyCanalWall, 10, 2, res);

  // Terrace 1 plateau (x: 96..134, z: 170..258, earth top at 2.32 = TERRACE_1 - 0.08 — flush to z=258 expansion!)
  group.add(makeSlab(96, 134, 170, 258, OW_Y.TERRACE_1 - 0.08, 2.52, mountainMat, res, true));
  // West mossy retaining walls for Terrace 1 (split cleanly around Stairway 1 z=194..202!)
  group.add(makeSlab(95.2, 96.2, 170, 194, OW_Y.TERRACE_1 + 0.12, 2.7, wallTexMat, res, true));
  group.add(makeSlab(95.2, 96.2, 202, 258, OW_Y.TERRACE_1 + 0.12, 2.7, wallTexMat, res, true));
  group.add(makeSlab(95.2, 134, 169.4, 170.4, OW_Y.TERRACE_1 + 0.12, 2.7, wallTexMat, res, true));
  colliders.push(
    { id: 't5_ret_t1_wn', type: 'box', minX: 94.8, maxX: 96.3, minZ: 169.5, maxZ: 193.6 },
    { id: 't5_ret_t1_ws', type: 'box', minX: 94.8, maxX: 96.3, minZ: 202.4, maxZ: 258.0 },
    { id: 't5_ret_t1_n', type: 'box', minX: 94.8, maxX: 134.0, minZ: 169.0, maxZ: 170.6 },
  );

  // Terrace 2 plateau (x: 134..156, z: 170..258, earth top at 5.12 = TERRACE_2 - 0.08 — flush to z=258 expansion!)
  group.add(makeSlab(134, 156, 170, 258, OW_Y.TERRACE_2 - 0.08, 2.95, mountainMat, res, true));
  // West mossy retaining walls for Terrace 2 (split cleanly around Stairway 2 z=194..202!)
  group.add(makeSlab(133.2, 134.2, 170, 194, OW_Y.TERRACE_2 + 0.12, 3.1, wallTexMat, res, true));
  group.add(makeSlab(133.2, 134.2, 202, 258, OW_Y.TERRACE_2 + 0.12, 3.1, wallTexMat, res, true));
  group.add(makeSlab(133.2, 156, 169.4, 170.4, OW_Y.TERRACE_2 + 0.12, 5.5, wallTexMat, res, true));
  colliders.push(
    { id: 't5_ret_t2_wn', type: 'box', minX: 132.8, maxX: 134.3, minZ: 169.5, maxZ: 193.6 },
    { id: 't5_ret_t2_ws', type: 'box', minX: 132.8, maxX: 134.3, minZ: 202.4, maxZ: 258.0 },
    { id: 't5_ret_t2_n', type: 'box', minX: 132.8, maxX: 156.0, minZ: 169.0, maxZ: 170.6 },
  );

  // Terrace 3 Summit plateau (x: 156..176, z: 170..258, earth top at 8.32 = TERRACE_3 - 0.08 — flush to x=176 & z=258!)
  group.add(makeSlab(156, 176, 170, 258, OW_Y.TERRACE_3 - 0.08, 3.4, mountainMat, res, true));
  // Dramatic West Fortress Retaining Walls for Summit (split around Stairway 3 z=194..202!)
  group.add(makeSlab(155.2, 156.2, 170, 194, OW_Y.TERRACE_3 + 0.14, 3.55, wallTexMat, res, true));
  group.add(makeSlab(155.2, 156.2, 202, 258, OW_Y.TERRACE_3 + 0.14, 3.55, wallTexMat, res, true));
  group.add(makeSlab(155.2, 176, 169.4, 170.4, OW_Y.TERRACE_3 + 0.14, 8.7, wallTexMat, res, true));
  colliders.push(
    { id: 't5_ret_t3_wn', type: 'box', minX: 154.8, maxX: 156.3, minZ: 169.5, maxZ: 193.6 },
    { id: 't5_ret_t3_ws', type: 'box', minX: 154.8, maxX: 156.3, minZ: 202.4, maxZ: 258.0 },
    { id: 't5_ret_t3_n', type: 'box', minX: 154.8, maxX: 176.0, minZ: 169.0, maxZ: 170.6 },
  );

  // 3. Three Stepped Granite Mountain Stairways along Pilgrimage Corridor z = 194..202
  group.add(buildMountainStaircase(90, 96, 0, OW_Y.TERRACE_1, 194, 202, 12, mats, res));
  group.add(buildMountainStaircase(128, 134, OW_Y.TERRACE_1, OW_Y.TERRACE_2, 194, 202, 14, mats, res));
  group.add(buildMountainStaircase(150, 156, OW_Y.TERRACE_2, OW_Y.TERRACE_3, 194, 202, 16, mats, res));

  // 4. Strictly Disjoint Stone Paths & Plazas across All 4 Elevation Levels (ZERO Z-fighting!)
  const pathSpecs: Array<{
    id: string;
    kind: 'road' | 'plaza';
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    y: number;
    zen?: boolean;
  }> = [
    // Level 0 Base Valley Paths (y = 0.00, exact edge-to-edge seams x=61, z=137 & South Maple Valley z=258!)
    { id: 't5_road_west_entry', kind: 'road', minX: 61, maxX: 90, minZ: 193, maxZ: 203, y: OW_Y.ROAD_BED },
    { id: 't5_road_north_entry', kind: 'road', minX: 115, maxX: 123, minZ: 137, maxZ: 162, y: OW_Y.ROAD_BED },
    { id: 't5_road_valley_ew', kind: 'road', minX: 66, maxX: 115, minZ: 154, maxZ: 162, y: OW_Y.ROAD_BED },
    { id: 't5_road_valley_ns', kind: 'road', minX: 66, maxX: 74, minZ: 162, maxZ: 193, y: OW_Y.ROAD_BED },
    { id: 't5_road_south_maple', kind: 'road', minX: 69, maxX: 75, minZ: 203, maxZ: 258, y: OW_Y.ROAD_BED },
    // Level 0 Building Entry Aprons (y = OW_Y.SIDEWALK = 0.14)
    { id: 't5_sw_lodge', kind: 'plaza', minX: 75.5, maxX: 88.5, minZ: 185.3, maxZ: 193, y: OW_Y.SIDEWALK },
    { id: 't5_sw_watch', kind: 'plaza', minX: 77, maxX: 87, minZ: 203, maxZ: 213.2, y: OW_Y.SIDEWALK },
    // Level 1 Bamboo Terrace Paths (y = TERRACE_1 = 2.40)
    { id: 't5_path_t1_main', kind: 'road', minX: 96, maxX: 128, minZ: 194, maxZ: 202, y: OW_Y.TERRACE_1 },
    { id: 't5_path_t1_tea', kind: 'plaza', minX: 111, maxX: 119, minZ: 188.8, maxZ: 194, y: OW_Y.TERRACE_1 },
    { id: 't5_path_t1_dojo', kind: 'plaza', minX: 111, maxX: 119, minZ: 202, maxZ: 210.2, y: OW_Y.TERRACE_1 },
    // Level 2 Shrine & 3 AM Secret Clearing Paths (y = TERRACE_2 = 5.20, continues South to Zen Temple!)
    { id: 't5_path_t2_main', kind: 'road', minX: 134, maxX: 150, minZ: 194, maxZ: 202, y: OW_Y.TERRACE_2 },
    { id: 't5_path_t2_shrine', kind: 'plaza', minX: 141, maxX: 149, minZ: 188.8, maxZ: 194, y: OW_Y.TERRACE_2 },
    { id: 't5_path_t2_secret_link', kind: 'road', minX: 141, maxX: 147, minZ: 202, maxZ: 207, y: OW_Y.TERRACE_2 },
    { id: 't5_plaza_secret_clearing', kind: 'plaza', minX: 136, maxX: 150, minZ: 207, maxZ: 223, y: OW_Y.TERRACE_2, zen: true },
    { id: 't5_path_t2_south_zen', kind: 'road', minX: 138, maxX: 144, minZ: 223, maxZ: 258, y: OW_Y.TERRACE_2 },
    // Level 3 Summit Boss Pagoda Courtyard (y = TERRACE_3 = 8.40, connects East to Bamboo Gorge at x=176, z=212!)
    { id: 't5_plaza_summit_w', kind: 'plaza', minX: 156, maxX: 158.9, minZ: 189, maxZ: 207, y: OW_Y.TERRACE_3 },
    { id: 't5_plaza_summit_n', kind: 'plaza', minX: 158.9, maxX: 173, minZ: 189, maxZ: 191.9, y: OW_Y.TERRACE_3 },
    { id: 't5_plaza_summit_s', kind: 'plaza', minX: 158.9, maxX: 173, minZ: 204.1, maxZ: 207, y: OW_Y.TERRACE_3 },
    { id: 't5_plaza_summit_e', kind: 'plaza', minX: 171.1, maxX: 173, minZ: 191.9, maxZ: 204.1, y: OW_Y.TERRACE_3 },
    { id: 't5_plaza_summit_east_trail', kind: 'road', minX: 165, maxX: 176, minZ: 207, maxZ: 215, y: OW_Y.TERRACE_3 },
  ];

  for (const p of pathSpecs) {
    const baseMat = p.zen ? mats.zenGravel : mats.sidewalkTile;
    const mat = makeScaledMat(baseMat, Math.max(1, (p.maxX - p.minX) / 4), Math.max(1, (p.maxZ - p.minZ) / 4), res);
    group.add(makeSlab(p.minX, p.maxX, p.minZ, p.maxZ, p.y, 0.08, mat, res, true));
    parcels.push({
      id: p.id,
      kind: p.kind,
      minX: p.minX,
      maxX: p.maxX,
      minZ: p.minZ,
      maxZ: p.maxZ,
      y: p.y,
      solid: false,
    });
  }

  // 5. Build All 6 Enterable Mountain Buildings (5-Story Boss Pagoda + 5 Sanctuaries) + Door Pads + Colliders
  for (const def of doors) {
    if (def.id === 't5_boss_pagoda') {
      group.add(buildFiveStoryBossPagoda(def, mats, res, swayItems, halos));
    } else {
      group.add(buildMountainSanctuaryBuilding(def, mats, res));
    }

    // Glowing Door Pad strictly at def.doorPos[1] (baseY + OW_Y.DOOR_PAD)
    const pad = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.2, 0.03, 1.55)), mats.doorPadGlow);
    pad.position.set(def.doorPos[0], def.doorPos[1] - 0.015, def.doorPos[2]);
    if (Math.abs(Math.sin(def.facingY)) > 0.5) pad.rotation.y = Math.PI / 2;
    group.add(pad);

    const minX = def.footprint.cx - def.footprint.halfW;
    const maxX = def.footprint.cx + def.footprint.halfW;
    const minZ = def.footprint.cz - def.footprint.halfD;
    const maxZ = def.footprint.cz + def.footprint.halfD;
    parcels.push({
      id: def.id,
      kind: 'building',
      minX,
      maxX,
      minZ,
      maxZ,
      y: def.footprint.baseY ?? 0,
      solid: true,
    });
    colliders.push({ id: `col_${def.id}`, type: 'box', minX, maxX, minZ, maxZ });
  }

  // 6. Dual Sacred Torii & Shimenawa Braided Rope Pro Blockades (gate_town5: West [62,0,198] + North [119,0,138])
  const gateDef = getProBlockadeById('gate_town5');
  const westPos = gateDef?.pos ?? ([62, 0, 198] as const);
  const northPos = gateDef?.secondaryPos ?? ([119, 0, 138] as const);

  const westGate = buildShimenawaBarrierPortal(
    westPos[0],
    westPos[2],
    Math.PI / 2,
    mats,
    res,
    swayItems,
    halos,
    goldGlowMat,
  );
  const northGate = buildShimenawaBarrierPortal(
    northPos[0],
    northPos[2],
    0,
    mats,
    res,
    swayItems,
    halos,
    goldGlowMat,
  );
  group.add(westGate.group, northGate.group);

  // Both gateways share proGateId: 'gate_town5' so unlocking Pro opens BOTH!
  colliders.push(
    {
      id: 'col_gate_town5_west',
      type: 'box',
      minX: 60.8,
      maxX: 63.2,
      minZ: 192.5,
      maxZ: 203.5,
      proGateId: 'gate_town5',
    },
    {
      id: 'col_gate_town5_north',
      type: 'box',
      minX: 114.5,
      maxX: 123.5,
      minZ: 136.8,
      maxZ: 139.2,
      proGateId: 'gate_town5',
    },
  );

  // Sacred bamboo & mossy stone perimeter fences along x=62 & z=138 so free users cannot bypass either Shimenawa gate
  const borderWallGeoW1 = res.trackGeo(new THREE.BoxGeometry(0.6, 2.5, 54.0));
  const bw1 = new THREE.Mesh(borderWallGeoW1, mats.mossyCanalWall);
  bw1.position.set(62, 1.25, 165.3);
  group.add(bw1);
  colliders.push({ id: 't5_border_w_n', type: 'box', minX: 61.4, maxX: 62.6, minZ: 138.0, maxZ: 192.5 });

  const bw2 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.6, 2.5, 54.0)), mats.mossyCanalWall);
  bw2.position.set(62, 1.25, 230.8);
  group.add(bw2);
  colliders.push({ id: 't5_border_w_s', type: 'box', minX: 61.4, maxX: 62.6, minZ: 203.5, maxZ: 258.0 });

  const bn1 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(52.0, 2.5, 0.6)), mats.mossyCanalWall);
  bn1.position.set(88.2, 1.25, 138);
  group.add(bn1);
  colliders.push({ id: 't5_border_n_w', type: 'box', minX: 62.0, maxX: 114.5, minZ: 137.4, maxZ: 138.6 });

  const bn2 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(52.0, 2.5, 0.6)), mats.mossyCanalWall);
  bn2.position.set(149.8, 1.25, 138);
  group.add(bn2);
  colliders.push({ id: 't5_border_n_e', type: 'box', minX: 123.5, maxX: 176.0, minZ: 137.4, maxZ: 138.6 });

  let gateOpen = false;
  let openAnim = 0;
  const blockadeGate: BlockadeGateHandle = {
    id: 'gate_town5',
    pos: westPos,
    secondaryPos: northPos,
    setOpen(open: boolean) {
      gateOpen = open;
    },
    update(dt: number, t: number) {
      const target = gateOpen ? 1 : 0;
      openAnim += (target - openAnim) * Math.min(1, dt * 4.0);
      const gentle = Math.sin(t * 1.8) * 0.03 * (1 - openAnim);
      // Smoothly part both Shimenawa shrine ropes outward & upward like ceremonial curtains!
      for (const gt of [westGate, northGate]) {
        gt.leftRope.rotation.y = openAnim * 1.38 + gentle;
        gt.leftRope.rotation.z = openAnim * 0.45;
        gt.rightRope.rotation.y = -openAnim * 1.38 - gentle;
        gt.rightRope.rotation.z = -openAnim * 0.45;
      }
    },
  };

  // 7. 12 Consecutive Vermilion Senbon-Torii Gates crowning the Mountain Stairways & Terrace Ascent!
  const senbonXCoords = [
    // Stairway 1 (3 gates climbing y: 0 -> 2.4)
    90.8, 93.0, 95.2,
    // Terrace 1 Bamboo Corridor (3 gates at y = 2.4, leaving rallyPos [104, 2.4, 198] wide open!)
    110.5, 117.5, 124.5,
    // Stairway 2 (3 gates climbing y: 2.4 -> 5.2)
    128.8, 131.0, 133.2,
    // Stairway 3 Final Summit Ascent (3 gates climbing y: 5.2 -> 8.4)
    150.8, 153.0, 155.2,
  ];
  senbonXCoords.forEach((tx, idx) => {
    const ty = getTownGroundY('town5', tx, 198);
    const gate = buildVermilionTorii(4.8, 4.15, mats, res, idx % 2 === 0, swayItems, idx * 0.65, goldGlowMat);
    gate.position.set(tx, ty, 198);
    gate.rotation.y = Math.PI / 2;
    group.add(gate);
  });

  // 8. 3 AM Secret Grind Clearing on Terrace 2 (x: 136..150, z: 207..223, y = 5.2)
  const clearing = buildSecretGrindClearing(mats, res, halos);
  group.add(clearing.group);
  colliders.push(...clearing.colliders);

  // 9. Traditional Arashiyama Fast-Travel Bus Stop Shelter near busStopPos [84, 0, 198.0]
  const busPos = TOWN_MAP.town5.busStopPos;
  const busShelter = new THREE.Group();
  busShelter.position.set(85.5, OW_Y.SIDEWALK, 204.8);
  busShelter.rotation.y = Math.PI;
  const bBack = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.2, 2.45, 0.16)), mats.cedarWood);
  bBack.position.set(0, 1.22, -0.6);
  busShelter.add(bBack);
  const bRoof = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.7, 0.22, 1.9)), mats.kawaraRed);
  bRoof.position.set(0, 2.55, 0.15);
  busShelter.add(bRoof);
  const bBench = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.0, 0.44, 0.52)), mats.cedarWood);
  bBench.position.set(0, 0.24, -0.18);
  busShelter.add(bBench);
  const busSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'အာရာရှိယာမ ဘတ်စ်ကားဂိတ်',
      titleJp: '嵐山五重塔前 • BUS',
      accentHex: '#E06060',
      style: 'shrine',
      width: 384,
      height: 128,
    }),
  );
  const bBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.1, 0.78, 0.12)), busSign.material);
  bBoard.position.set(0, 1.98, -0.46);
  busShelter.add(bBoard);
  group.add(busShelter);
  colliders.push({ id: 't5_bus_shelter', type: 'box', minX: 83.2, maxX: 87.8, minZ: 203.8, maxZ: 205.8 });

  // 10. Instanced Carved Stone Toro Lanterns (18 lanterns along trails, Secret Clearing & Summit — 3 draw calls!)
  const toroCoords: Array<[number, number]> = [
    [68, 192.2],
    [68, 203.8],
    [88.5, 192.8],
    [88.5, 203.2],
    [98, 193.2],
    [98, 202.8],
    [107, 193.2],
    [107, 202.8],
    [122, 193.2],
    [122, 202.8],
    [136, 193.2],
    [136, 202.8],
    [148, 193.2],
    [148, 202.8],
    [137.5, 208.5],
    [148.5, 208.5],
    [157.4, 192.5],
    [157.4, 203.5],
  ];
  const toroShaftGeo = res.trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.45, 6));
  const toroBoxGeo = res.trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.32));
  const toroCapGeo = res.trackGeo(new THREE.ConeGeometry(0.46, 0.28, 6));
  const toroShaftInst = new THREE.InstancedMesh(toroShaftGeo, mats.mossyCanalWall, toroCoords.length);
  const toroBoxInst = new THREE.InstancedMesh(toroBoxGeo, goldGlowMat, toroCoords.length);
  const toroCapInst = new THREE.InstancedMesh(toroCapGeo, mats.mossyCanalWall, toroCoords.length);

  const dummy = new THREE.Object3D();
  toroCoords.forEach(([lx, lz], i) => {
    const gy = getTownGroundY('town5', lx, lz);
    dummy.position.set(lx, gy + 0.72, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    toroShaftInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, gy + 1.62, lz);
    dummy.updateMatrix();
    toroBoxInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, gy + 1.94, lz);
    dummy.updateMatrix();
    toroCapInst.setMatrixAt(i, dummy.matrix);
  });
  toroShaftInst.instanceMatrix.needsUpdate = true;
  toroBoxInst.instanceMatrix.needsUpdate = true;
  toroCapInst.instanceMatrix.needsUpdate = true;
  group.add(toroShaftInst, toroBoxInst, toroCapInst);

  // 11. 180 Instanced Emerald Bamboo Stalks (2 draw calls: culms + leafy crowns!)
  // Placed cleanly in designated bamboo grove zones avoiding ALL roads, buildings & clearing!
  const rand = seededRand(50555);
  const bambooZones: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; count: number }> = [
    { minX: 98, maxX: 108, minZ: 173, maxZ: 190, count: 32 },
    { minX: 122, maxX: 131, minZ: 173, maxZ: 190, count: 28 },
    { minX: 98, maxX: 108, minZ: 205, maxZ: 224, count: 32 },
    { minX: 122, maxX: 131, minZ: 205, maxZ: 224, count: 28 },
    { minX: 98, maxX: 131, minZ: 226, maxZ: 248, count: 30 },
    { minX: 76, maxX: 112, minZ: 141, maxZ: 151, count: 16 },
    { minX: 126, maxX: 168, minZ: 142, maxZ: 165, count: 14 },
  ];
  const bambooPositions: Array<[number, number, number, number]> = [];
  for (const z of bambooZones) {
    for (let i = 0; i < z.count; i += 1) {
      const bx = z.minX + rand() * (z.maxX - z.minX);
      const bz = z.minZ + rand() * (z.maxZ - z.minZ);
      const by = getTownGroundY('town5', bx, bz);
      const bh = 5.4 + rand() * 4.2;
      bambooPositions.push([bx, by, bz, bh]);
    }
  }
  const culmGeo = res.trackGeo(new THREE.CylinderGeometry(0.085, 0.125, 1.0, 6));
  const bLeafGeo = res.trackGeo(new THREE.DodecahedronGeometry(0.92, 0));
  const culmInst = new THREE.InstancedMesh(culmGeo, mats.bambooGreen, bambooPositions.length);
  const bLeafInst = new THREE.InstancedMesh(bLeafGeo, mats.foliageGreen, bambooPositions.length);
  const cTmp = new THREE.Color();

  bambooPositions.forEach(([bx, by, bz, bh], i) => {
    const leanX = (rand() - 0.5) * 0.08;
    const leanZ = (rand() - 0.5) * 0.08;
    dummy.position.set(bx, by + bh * 0.5 - 0.1, bz);
    dummy.rotation.set(leanX, rand() * Math.PI, leanZ);
    dummy.scale.set(1, bh, 1);
    dummy.updateMatrix();
    culmInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx + leanZ * 1.4, by + bh - 0.45, bz + leanX * 1.4);
    dummy.scale.set(1.25, 0.65, 1.25);
    dummy.updateMatrix();
    bLeafInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(i % 2 === 0 ? '#4B925A' : '#3C7C4B');
    bLeafInst.setColorAt(i, cTmp);
  });
  culmInst.instanceMatrix.needsUpdate = true;
  bLeafInst.instanceMatrix.needsUpdate = true;
  if (bLeafInst.instanceColor) bLeafInst.instanceColor.needsUpdate = true;
  group.add(culmInst, bLeafInst);

  // 12. 42 Instanced Crimson Autumn Maples crowning the Mountain Slopes & Summit (2 draw calls!)
  const mapleCoords: Array<[number, number, number]> = [
    [68, 174, 1.15],
    [68, 184, 1.1],
    [68, 212, 1.2],
    [68, 228, 1.2],
    [66, 242, 1.2],
    [86, 232, 1.15],
    [90, 174, 1.1],
    [90, 212, 1.1],
    [90, 242, 1.2],
    [136, 174, 1.1],
    [152, 174, 1.15],
    [135.5, 232, 1.2],
    [148.5, 234, 1.25],
    [152, 244, 1.2],
    [158, 176, 1.2],
    [166, 175, 1.25],
    [173, 182, 1.2],
    [172, 222, 1.2],
    [164, 218, 1.2],
    [158, 224, 1.15],
    [168, 234, 1.25],
    [172, 246, 1.2],
    [160, 246, 1.2],
    [102, 166, 1.1],
    [110, 166, 1.15],
    [126, 166, 1.15],
    [142, 165, 1.2],
    [158, 165, 1.2],
    [170, 164, 1.15],
    [70, 146, 1.1],
    [82, 166, 1.05],
    [130, 148, 1.15],
    [146, 146, 1.2],
    [162, 146, 1.2],
    [172, 152, 1.15],
    [98, 250, 1.2],
    [116, 250, 1.2],
    [135.5, 250, 1.25],
    [148, 252, 1.2],
    [78, 250, 1.15],
    [160, 184, 1.05],
    [160, 212, 1.05],
  ];
  const mTrunkGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 2.5, 6));
  const mCrownGeo = res.trackGeo(new THREE.DodecahedronGeometry(1.75, 0));
  const mTrunkInst = new THREE.InstancedMesh(mTrunkGeo, mats.yakisugiWood, mapleCoords.length);
  const mCrownInst = new THREE.InstancedMesh(mCrownGeo, mats.autumnMaple, mapleCoords.length);
  mapleCoords.forEach(([mx, mz, sc], i) => {
    const my = getTownGroundY('town5', mx, mz);
    dummy.position.set(mx, my + 1.15 * sc, mz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    mTrunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(mx, my + 3.05 * sc, mz);
    dummy.scale.set(sc * 1.22, sc * 0.85, sc * 1.22);
    dummy.updateMatrix();
    mCrownInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(i % 3 === 0 ? '#D84336' : i % 3 === 1 ? '#E87638' : '#C93A48');
    mCrownInst.setColorAt(i, cTmp);
  });
  mTrunkInst.instanceMatrix.needsUpdate = true;
  mCrownInst.instanceMatrix.needsUpdate = true;
  if (mCrownInst.instanceColor) mCrownInst.instanceColor.needsUpdate = true;
  group.add(mTrunkInst, mCrownInst);

  // 13. 6 Soft Drifting Mountain Mist Clouds gliding gently over the slopes
  const mistMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EAF0F6',
      transparent: true,
      opacity: 0.2,
      roughness: 1,
      depthWrite: false,
    }),
  );
  const mistGeo = res.trackGeo(new THREE.DodecahedronGeometry(3.2, 0));
  const mistSpecs: Array<[number, number, number, number]> = [
    [94, 3.8, 178, 3.5],
    [130, 6.8, 224, 4.0],
    [152, 9.8, 178, 3.6],
    [164, 12.2, 222, 4.2],
    [112, 4.6, 236, 4.5],
    [144, 7.6, 166, 3.8],
  ];
  mistSpecs.forEach(([mx, my, mz, amp], idx) => {
    const cloud = new THREE.Mesh(mistGeo, mistMat);
    cloud.position.set(mx, my, mz);
    cloud.scale.set(2.4, 0.38, 1.5);
    group.add(cloud);
    mistClouds.push({ mesh: cloud, baseX: mx, baseY: my, baseZ: mz, ampX: amp, speed: 0.22 + idx * 0.04, phase: idx * 1.3 });
  });

  // Strict zero-overlap verification on all Town 5 parcels!
  assertNoParcelOverlaps(parcels, { label: 'town5PagodaMountain', throwOnOverlap: true });

  // Mount Town 5 Expansion (East Bamboo Gorge, Live 16m Cliff Waterfall, South Zen Garden & Coastal Observatory!)
  const exp = mountTown5Expansion(group, mats, toonKit, colliders);

  return {
    townId: 'town5',
    group,
    colliders,
    doors,
    parcels,
    busStopPos: busPos,
    blockadeGate,
    getTerrainY(x: number, z: number) {
      return getTownGroundY('town5', x, z);
    },
    update(t: number, lamps: number, dt = 0.016) {
      const clampedLamps = Math.max(0.15, Math.min(1.4, lamps));

      // 0. Update Town 5 Expansion (Cascading Waterfall, Plunge Mist & Discovery Stamps)
      exp.update(t, lamps);

      // 1. Animate Dual Shimenawa Shrine Rope Barriers
      blockadeGate.update(dt, t);

      // 2. Sway Golden Pagoda Wind-Bells & Senbon-Torii Hanging Lanterns
      for (const sw of swayItems) {
        const val = Math.sin(t * sw.speed + sw.phase) * sw.amp;
        if (sw.axis === 'x') sw.obj.rotation.x = val;
        else sw.obj.rotation.z = val;
      }

      // 3. Glide Mountain Mist Clouds serenely across the terraced slopes
      for (const mc of mistClouds) {
        mc.mesh.position.x = mc.baseX + Math.sin(t * mc.speed + mc.phase) * mc.ampX;
        mc.mesh.position.y = mc.baseY + Math.cos(t * mc.speed * 0.7 + mc.phase) * 0.25;
      }

      // 4. Scale Lantern & Summit Halo Glow with Time of Day
      goldGlowMat.emissiveIntensity = 0.28 + clampedLamps * 0.92;
      for (const halo of halos) {
        (halo.material as THREE.SpriteMaterial).opacity = 0.12 + clampedLamps * 0.36;
      }
    },
    dispose() {
      exp.dispose();
      res.dispose();
    },
  };
}

export const build = buildTown5PagodaMountain;
