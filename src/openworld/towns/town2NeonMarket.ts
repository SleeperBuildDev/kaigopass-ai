// PRO Town 2 — Neon Ramen Alley & Night Market (x: 62..176, z: 21..136)
// Mobile-optimized (45-60fps), ZERO Z-fighting, ZERO Unicode emojis, 100% NFC Burmese/Japanese signs.
// Features: Chef Takahashi's HACCP Inspection Rope & Steam Archway (gate_town2),
// 7 custom multi-story enterable buildings, 56 instanced swaying chochin lanterns,
// twin glowing lantern arches, vertical neon signs, 4 steaming yatai stalls,
// Night Party & DJ Stage Terrace with instanced fairy-light canopy & bunting, scooters & Bus Stop.

import * as THREE from 'three';
import type { ToonKit } from '../../components/kaigoVoxel';
import { getBuildingsForTown, getProBlockadeById } from '../worldContent';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import {
  OW_Y,
  TOWN_MAP,
  assertNoParcelOverlaps,
  type BlockadeGateHandle,
  type BuildingDoorDef,
  type ColliderBox,
  type ParcelBox,
  type TownBuildResult,
} from '../worldTypes';
import { mountTown2Expansion } from './town2Expansion';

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

  const panelGeo = res.trackGeo(new THREE.BoxGeometry(width, 0.16, slopeLen + 0.14));
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(panelGeo, mat);
    panel.position.set(0, ridgeH * 0.5, side * halfD * 0.5);
    panel.rotation.x = side * angle;
    panel.castShadow = true;
    panel.receiveShadow = true;
    grp.add(panel);
  }

  // Ridge beam + end caps
  const ridge = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(width + 0.22, 0.24, 0.28)), trimMat);
  ridge.position.set(0, ridgeH + 0.06, 0);
  ridge.castShadow = true;
  grp.add(ridge);

  // Gable triangle infill at both X ends
  const shape = new THREE.Shape();
  shape.moveTo(-halfD + 0.08, 0);
  shape.lineTo(halfD - 0.08, 0);
  shape.lineTo(0, ridgeH - 0.04);
  shape.closePath();
  const gableGeo = res.trackGeo(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }));
  gableGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const gable = new THREE.Mesh(gableGeo, trimMat);
    gable.position.set(side * (width * 0.5 - 0.22) - 0.08, 0, 0);
    grp.add(gable);
  }
  return grp;
}

interface LanternInstanceData {
  x: number;
  y: number;
  z: number;
  phase: number;
  scale: number;
  color: THREE.Color;
}

interface SteamPuffItem {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

interface AnimatedEqBar {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

interface NeonPulseMat {
  mat: THREE.MeshStandardMaterial;
  baseIntensity: number;
  phase: number;
}

/**
 * Builds one of Town 2's 7 distinct multi-story Night-Market buildings cleanly aligned to its BuildingDoorDef.
 */
function buildMarketBuilding(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
  neonPulses: NeonPulseMat[],
  halos: THREE.Sprite[],
): THREE.Group {
  const root = new THREE.Group();
  root.name = `building_${def.id}`;
  root.position.set(def.footprint.cx, OW_Y.SIDEWALK, def.footprint.cz);
  root.rotation.y = def.facingY;

  const rotated90 = Math.abs(Math.sin(def.facingY)) > 0.5;
  const localW = (rotated90 ? def.footprint.halfD : def.footprint.halfW) * 2 - 0.35;
  const localD = (rotated90 ? def.footprint.halfW : def.footprint.halfD) * 2 - 0.35;
  const halfW = localW * 0.5;
  const halfD = localD * 0.5;

  const isBakery = def.id === 't2_bakery';
  const isMatcha = def.id === 't2_matcha_cafe';
  const isOffice = def.id === 't2_market_office';
  const isInn = def.id === 't2_machiya_inn';
  const isRamen = def.id === 't2_ramen_house';
  const isIzakaya = def.id === 't2_izakaya';
  const isYakitori = def.id === 't2_yakitori';

  const wallMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: def.wallHex,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const accentMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: def.accentHex,
      roughness: 0.55,
      metalness: 0.08,
    }),
  );
  const roofMat =
    isRamen || isBakery
      ? mats.kawaraRed
      : isMatcha || isYakitori
        ? mats.kawaraSlate
        : mats.kawaraIndigo;

  const floorH = 3.2;
  const totalH = def.floors * floorH;

  // Stone foundation plinth (recessed 0.14m down so seated flush on ground/sidewalk)
  const plinth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(localW + 0.24, 0.42, localD + 0.24)), mats.concrete);
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Main multi-story body
  const body = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(localW, totalH, localD)), wallMat);
  body.position.y = 0.28 + totalH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Corner timber posts & horizontal floor band dividers
  const postGeo = res.trackGeo(new THREE.BoxGeometry(0.24, totalH + 0.1, 0.24));
  const timberMat = isOffice ? mats.darkMetal : isMatcha || isBakery ? mats.cedarWood : mats.yakisugiWood;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, timberMat);
      post.position.set(sx * (halfW - 0.04), 0.28 + totalH * 0.5, sz * (halfD - 0.04));
      root.add(post);
    }
  }

  // Intermediate eave skirts (hisashi) between stories
  for (let f = 1; f < def.floors; f += 1) {
    const ey = 0.28 + f * floorH;
    const band = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(localW + 0.28, 0.18, localD + 0.28)),
      timberMat,
    );
    band.position.y = ey;
    root.add(band);

    // Front sloping shop overhang eave above 1F
    if (f === 1) {
      const overhang = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(localW + 0.5, 0.16, 1.35)),
        isBakery ? accentMat : roofMat,
      );
      overhang.position.set(0, ey - 0.06, halfD + 0.55);
      overhang.rotation.x = 0.28;
      overhang.castShadow = true;
      root.add(overhang);
    }
  }

  // Ground-floor warm illuminated shopfront door + wooden lattice flanks
  const doorFrame = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.55, 2.5, 0.2)), timberMat);
  doorFrame.position.set(0, 1.52, halfD + 0.04);
  root.add(doorFrame);

  const doorGlass = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.15, 2.25, 0.08)), mats.shojiWindowGlow);
  doorGlass.position.set(0, 1.46, halfD + 0.12);
  root.add(doorGlass);

  // Warm noren entrance curtains for food/inn venues
  if (!isOffice) {
    const norenMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: isRamen ? '#C73B35' : isIzakaya ? '#283A5E' : isMatcha ? '#2F6F4E' : isBakery ? '#B86A35' : '#4A2B36',
        roughness: 0.84,
      }),
    );
    const slitGeo = res.trackGeo(new THREE.BoxGeometry(0.46, 0.72, 0.04));
    for (let i = 0; i < 4; i += 1) {
      const slit = new THREE.Mesh(slitGeo, norenMat);
      slit.position.set(-0.78 + i * 0.52, 2.28, halfD + 0.26);
      root.add(slit);
    }
  }

  // Flanking ground-floor showcase windows
  const sideWinW = Math.max(1.4, (localW - 3.6) * 0.42);
  const sideWinGeo = res.trackGeo(new THREE.BoxGeometry(sideWinW, 1.65, 0.1));
  for (const sx of [-1, 1]) {
    const wx = sx * (halfW - sideWinW * 0.5 - 0.55);
    if (Math.abs(wx) > 1.75) {
      const win = new THREE.Mesh(sideWinGeo, isOffice ? mats.glassCurtainWall : mats.shojiWindowGlow);
      win.position.set(wx, 1.65, halfD + 0.06);
      root.add(win);
      // Timber window sill
      const sill = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(sideWinW + 0.2, 0.14, 0.22)), timberMat);
      sill.position.set(wx, 0.8, halfD + 0.1);
      root.add(sill);
    }
  }

  // Upper floor glowing shoji windows + wooden balconies on 2F/3F
  for (let f = 1; f < def.floors; f += 1) {
    const wy = 0.28 + f * floorH + 1.55;
    const cols = Math.max(2, Math.floor(localW / 3.2));
    const span = localW - 2.2;
    const step = cols > 1 ? span / (cols - 1) : 0;
    for (let c = 0; c < cols; c += 1) {
      const wx = cols > 1 ? -span * 0.5 + c * step : 0;
      const win = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(1.5, 1.45, 0.1)),
        isOffice ? mats.glassCurtainWall : mats.shojiWindowGlow,
      );
      win.position.set(wx, wy, halfD + 0.06);
      root.add(win);

      // Back windows so building looks lush from every GTA angle
      const bWin = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.5, 1.3, 0.1)), mats.shojiWindowGlow);
      bWin.position.set(wx, wy, -(halfD + 0.06));
      root.add(bWin);
    }

    // Wooden balcony rail on top floor for Machiya Inn / Izakaya / Matcha Cafe
    if (isInn || isIzakaya || isMatcha) {
      const railY = 0.28 + f * floorH + 0.55;
      const deck = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(localW - 0.8, 0.12, 0.72)), mats.cedarWood);
      deck.position.set(0, 0.28 + f * floorH + 0.08, halfD + 0.36);
      root.add(deck);
      const rail = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(localW - 0.8, 0.1, 0.08)), timberMat);
      rail.position.set(0, railY, halfD + 0.68);
      root.add(rail);
    }
  }

  // Distinct Roof per building archetype
  const roofY = 0.28 + totalH;
  if (isOffice) {
    // Clean modern parapet + rooftop HACCP emblem box
    const parapet = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(localW + 0.4, 0.55, localD + 0.4)), mats.concrete);
    parapet.position.y = roofY + 0.25;
    root.add(parapet);
    const acUnit = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.8, 0.9, 1.4)), mats.darkMetal);
    acUnit.position.set(-halfW * 0.35, roofY + 0.85, -halfD * 0.2);
    root.add(acUnit);
  } else {
    const roof = createGableRoof(localW + 0.85, localD + 1.0, isInn ? 2.4 : 1.9, roofMat, timberMat, res);
    roof.position.y = roofY;
    root.add(roof);
  }

  // Special themed exterior props per shop
  if (isRamen || isYakitori) {
    // Stainless kitchen exhaust flue on side
    const flue = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, totalH + 1.2, 8)), mats.darkMetal);
    flue.position.set(halfW + 0.22, 0.28 + totalH * 0.5 + 0.6, -halfD * 0.3);
    root.add(flue);
  }
  if (isIzakaya) {
    // Decorative stacked sake barrels beside door
    const barrelGeo = res.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 10));
    for (let i = 0; i < 3; i += 1) {
      const b = new THREE.Mesh(barrelGeo, i === 1 ? mats.whiteTrim : mats.cedarWood);
      b.position.set(-halfW + 0.9 + i * 0.68, 0.56, halfD + 0.38);
      root.add(b);
    }
  }
  if (isBakery) {
    // Warm striped awning + bread display shelf
    const awning = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(localW - 0.6, 0.14, 1.1)), accentMat);
    awning.position.set(0, 2.85, halfD + 0.55);
    awning.rotation.x = 0.35;
    root.add(awning);
  }

  // Horizontal Glowing Neon / Timber Main Fascia Sign
  const mainSign = res.trackSign(
    createShopSignCanvas({
      titleMy: def.nameMy,
      titleJp: def.nameJp,
      accentHex: def.accentHex,
      style: isOffice ? 'clinic' : isInn ? 'wood' : 'neon_horizontal',
    }),
  );
  const signW = Math.min(localW - 0.6, 5.2);
  const signMesh = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(signW, 1.35, 0.18)), mainSign.material);
  signMesh.position.set(0, 3.65, halfD + 0.52);
  root.add(signMesh);
  neonPulses.push({ mat: mainSign.material, baseIntensity: isOffice ? 0.45 : 0.95, phase: def.footprint.cx * 0.1 });

  // Vertical Projecting Japanese + Burmese Neon Blade Sign!
  const bladeLabels: Record<string, { jp: string; my: string; color: string }> = {
    t2_ramen_house: { jp: 'ラーメン', my: 'ရာမန်', color: '#FF6B4A' },
    t2_izakaya: { jp: '居酒屋', my: 'အီဇာကာယ', color: '#F0A840' },
    t2_bakery: { jp: 'ベーカリー', my: 'မုန့်တိုက်', color: '#F5C452' },
    t2_matcha_cafe: { jp: '宇治抹茶', my: 'လက်ဖက်ရည်', color: '#46D88C' },
    t2_yakitori: { jp: '焼き鳥', my: 'မီးသွေးကင်', color: '#FF5C58' },
    t2_market_office: { jp: '衛生管理', my: 'HACCP', color: '#48B8F0' },
    t2_machiya_inn: { jp: '町家旅館', my: 'တည်းခိုခန်း', color: '#F09A4A' },
  };
  const bl = bladeLabels[def.id];
  if (bl) {
    const vSign = res.trackSign(
      createShopSignCanvas({
        titleMy: bl.my,
        titleJp: bl.jp,
        accentHex: bl.color,
        style: 'neon_vertical',
      }),
    );
    const blade = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.22, 3.4, 1.15)), vSign.material);
    blade.position.set(halfW + 0.72, Math.min(totalH - 0.5, 4.9), halfD - 0.35);
    root.add(blade);
    neonPulses.push({ mat: vSign.material, baseIntensity: 1.05, phase: def.footprint.cz * 0.17 });

    // Steel mounting struts
    const strutGeo = res.trackGeo(new THREE.BoxGeometry(0.65, 0.1, 0.1));
    for (const sy of [3.8, 5.8]) {
      const strut = new THREE.Mesh(strutGeo, mats.darkMetal);
      strut.position.set(halfW + 0.32, Math.min(totalH - 0.4, sy), halfD - 0.35);
      root.add(strut);
    }

    // Soft additive neon glow halo beside blade sign (NO white ground blowout!)
    const halo = createHaloSprite(mats, bl.color, 3.8, 0.42, res);
    halo.position.set(halfW + 0.85, Math.min(totalH - 0.5, 4.9), halfD - 0.1);
    root.add(halo);
    halos.push(halo);
  }

  return root;
}

/**
 * Builds Chef Takahashi's HACCP Food Inspection Rope & Glowing Steam Archway at [62, 0, 78].
 */
function buildTown2ProGate(
  mats: WorldMaterialPack,
  res: OwnedResources,
  steamPuffs: SteamPuffItem[],
  halos: THREE.Sprite[],
): { group: THREE.Group; handle: BlockadeGateHandle } {
  const gateDef = getProBlockadeById('gate_town2');
  const pos = gateDef?.pos ?? ([62, 0, 78] as const);

  const g = new THREE.Group();
  g.name = 'pro_gate_town2';
  g.position.set(pos[0], 0, pos[2]);

  // Twin stout dark yakisugi timber columns flanking the 10m alley (at z = ±4.9)
  const colGeo = res.trackGeo(new THREE.BoxGeometry(0.68, 5.8, 0.68));
  const plinthGeo = res.trackGeo(new THREE.BoxGeometry(1.15, 0.65, 1.15));
  for (const sz of [-4.9, 4.9]) {
    const plinth = new THREE.Mesh(plinthGeo, mats.mossyCanalWall);
    plinth.position.set(0, 0.325, sz);
    plinth.castShadow = true;
    g.add(plinth);

    const col = new THREE.Mesh(colGeo, mats.yakisugiWood);
    col.position.set(0, 3.2, sz);
    col.castShadow = true;
    g.add(col);

    // Glowing red chochin pillar lantern
    const lanternMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E84C3D',
        emissive: new THREE.Color('#FF6A3D'),
        emissiveIntensity: 0.9,
        roughness: 0.5,
      }),
    );
    const lantern = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 10)), lanternMat);
    lantern.position.set(-0.55, 3.65, sz);
    g.add(lantern);

    const halo = createHaloSprite(mats, '#FF7048', 2.4, 0.45, res);
    halo.position.set(-0.6, 3.65, sz);
    g.add(halo);
    halos.push(halo);

    // Steaming iron ramen broth cauldron beside each column
    const cauldron = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.45, 0.38, 0.65, 10)), mats.darkMetal);
    cauldron.position.set(-0.95, 0.45, sz * 0.85);
    g.add(cauldron);

    const steamMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F5F2EA',
        transparent: true,
        opacity: 0.38,
        roughness: 1,
        depthWrite: false,
      }),
    );
    for (let k = 0; k < 3; k += 1) {
      const puff = new THREE.Mesh(res.trackGeo(new THREE.DodecahedronGeometry(0.22 + k * 0.06, 0)), steamMat);
      const bx = pos[0] - 0.95;
      const bz = pos[2] + sz * 0.85;
      puff.position.set(-0.95, 0.95 + k * 0.45, sz * 0.85);
      g.add(puff);
      steamPuffs.push({ mesh: puff, baseX: -0.95, baseY: 0.95, baseZ: sz * 0.85, phase: k * 2.1 + sz, speed: 0.85 });
      void bx;
      void bz;
    }
  }

  // Grand arched kawara gatehouse lintel beam
  const beam = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.95, 0.68, 11.4)), mats.yakisugiWood);
  beam.position.set(0, 5.85, 0);
  beam.castShadow = true;
  g.add(beam);

  const roofCap = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.7, 0.42, 12.2)), mats.kawaraRed);
  roofCap.position.set(0, 6.38, 0);
  roofCap.castShadow = true;
  g.add(roofCap);

  // Dual-sided illuminated archway sign (visible from Town 1 west side & Town 2 east side)
  const archSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'နီယွန်ရာမန် ညဈေးတန်း (Pro)',
      titleJp: 'ラーメン横丁 • HACCP GATE',
      accentHex: '#FF7058',
      style: 'neon_horizontal',
      width: 640,
      height: 192,
    }),
  );
  const signPanel = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.24, 1.32, 6.2)), archSign.material);
  signPanel.position.set(0, 5.12, 0);
  g.add(signPanel);

  // Status Beacon Lights (red when locked, emerald when open)
  const statusMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FF453A',
      emissive: new THREE.Color('#FF453A'),
      emissiveIntensity: 1.2,
      roughness: 0.3,
    }),
  );
  const beaconGeo = res.trackGeo(new THREE.BoxGeometry(0.32, 0.32, 0.32));
  for (const sz of [-4.9, 4.9]) {
    const b = new THREE.Mesh(beaconGeo, statusMat);
    b.position.set(-0.42, 4.85, sz);
    g.add(b);
  }

  // Animated Braided Inspection Rope & Hanging Tag Barrier (drops/parts cleanly when Pro!)
  const ropeGroup = new THREE.Group();
  ropeGroup.position.set(0, 1.22, 0);

  const ropeMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D93B32',
      emissive: new THREE.Color('#701610'),
      emissiveIntensity: 0.35,
      roughness: 0.65,
    }),
  );
  // Two catenary ropes across z = -4.6..4.6
  for (const ry of [0, -0.36]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i += 1) {
      const u = i / 12;
      const z = -4.6 + u * 9.2;
      const sag = Math.sin(u * Math.PI) * 0.28;
      pts.push(new THREE.Vector3(0, ry - sag, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ropeMesh = new THREE.Mesh(res.trackGeo(new THREE.TubeGeometry(curve, 14, 0.065, 6, false)), ropeMat);
    ropeGroup.add(ropeMesh);
  }

  // Hanging yellow-and-black HACCP inspection warning plaques on the rope
  const tagSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'HACCP စစ်ဆေးရေး (PRO)',
      titleJp: '衛生検査 • PRO ONLY',
      accentHex: '#F0B44C',
      style: 'neon_horizontal',
      width: 384,
      height: 160,
    }),
  );
  for (const tz of [-2.4, 0, 2.4]) {
    const tag = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.08, 0.62, 1.45)), tagSign.material);
    tag.position.set(0, -0.22, tz);
    ropeGroup.add(tag);
  }
  g.add(ropeGroup);

  let isOpen = false;
  let openAnim = 0;

  const handle: BlockadeGateHandle = {
    id: 'gate_town2',
    pos,
    setOpen(open: boolean) {
      isOpen = open;
    },
    update(dt: number, t: number) {
      const target = isOpen ? 1 : 0;
      openAnim += (target - openAnim) * Math.min(1, dt * 4.5);
      // Retract rope smoothly upward into archway beam and fade scale when open
      ropeGroup.position.y = 1.22 + openAnim * 3.85;
      ropeGroup.scale.y = Math.max(0.04, 1 - openAnim * 0.96);
      ropeGroup.visible = openAnim < 0.97;

      const pulse = 0.75 + 0.35 * Math.sin(t * 4.2);
      if (isOpen) {
        statusMat.color.set('#28C295');
        statusMat.emissive.set('#28C295');
        statusMat.emissiveIntensity = 0.85;
      } else {
        statusMat.color.set('#FF453A');
        statusMat.emissive.set('#FF453A');
        statusMat.emissiveIntensity = 0.8 + pulse * 0.6;
      }
    },
  };

  return { group: g, handle };
}

/**
 * Builds a twin glowing lantern entrance arch over Neon Ramen Alley.
 */
function buildNeonAlleyArch(
  x: number,
  z: number,
  titleJp: string,
  titleMy: string,
  accentHex: string,
  mats: WorldMaterialPack,
  res: OwnedResources,
  neonPulses: NeonPulseMat[],
  halos: THREE.Sprite[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const postGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 5.4, 8));
  for (const sz of [-4.8, 4.8]) {
    const p = new THREE.Mesh(postGeo, mats.darkMetal);
    p.position.set(0, 2.7, sz);
    p.castShadow = true;
    g.add(p);
  }

  // Curved twin steel arch ribs
  const archBeam = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 10.2)), mats.crimsonLacquer);
  archBeam.position.set(0, 5.35, 0);
  g.add(archBeam);

  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy,
      titleJp,
      accentHex,
      style: 'neon_horizontal',
      width: 512,
      height: 160,
    }),
  );
  const banner = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.22, 1.18, 5.6)), sign.material);
  banner.position.set(0, 5.25, 0);
  g.add(banner);
  neonPulses.push({ mat: sign.material, baseIntensity: 1.05, phase: x * 0.13 });

  const halo = createHaloSprite(mats, accentHex, 4.2, 0.35, res);
  halo.position.set(0, 5.25, 0);
  g.add(halo);
  halos.push(halo);

  return g;
}

/**
 * Builds a steaming wooden Yatai night-market food cart.
 */
function buildYataiStall(
  x: number,
  z: number,
  rotY: number,
  awningHex: string,
  labelJp: string,
  labelMy: string,
  mats: WorldMaterialPack,
  res: OwnedResources,
  steamPuffs: SteamPuffItem[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, OW_Y.SIDEWALK, z);
  g.rotation.y = rotY;

  // Cart base counter + wooden wheels
  const counter = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.8, 0.95, 1.35)), mats.cedarWood);
  counter.position.y = 0.56;
  counter.castShadow = true;
  g.add(counter);

  const counterTop = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.0, 0.1, 1.55)), mats.whiteTrim);
  counterTop.position.y = 1.08;
  g.add(counterTop);

  const wheelGeo = res.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 10));
  for (const sx of [-1.15, 1.15]) {
    const w = new THREE.Mesh(wheelGeo, mats.yakisugiWood);
    w.rotation.x = Math.PI / 2;
    w.position.set(sx, 0.32, 0.7);
    g.add(w);
  }

  // 4 corner canopy posts + pitched awning
  const postGeo = res.trackGeo(new THREE.BoxGeometry(0.09, 2.2, 0.09));
  for (const sx of [-1.35, 1.35]) {
    for (const sz of [-0.62, 0.62]) {
      const p = new THREE.Mesh(postGeo, mats.yakisugiWood);
      p.position.set(sx, 1.9, sz);
      g.add(p);
    }
  }
  const awningMat = res.trackMat(new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.72 }));
  const canopy = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.2, 0.14, 1.85)), awningMat);
  canopy.position.set(0, 2.95, 0);
  canopy.rotation.x = 0.14;
  canopy.castShadow = true;
  g.add(canopy);

  // Front illuminated noren header
  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy: labelMy,
      titleJp: labelJp,
      accentHex: awningHex,
      style: 'neon_horizontal',
      width: 384,
      height: 128,
    }),
  );
  const fascia = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.6, 0.62, 0.08)), sign.material);
  fascia.position.set(0, 2.52, 0.74);
  g.add(fascia);

  // Steaming broth pot + 3 bar stools
  const pot = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.32, 10)), mats.darkMetal);
  pot.position.set(-0.55, 1.28, -0.1);
  g.add(pot);

  const steamMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FAF6EE',
      transparent: true,
      opacity: 0.34,
      roughness: 1,
      depthWrite: false,
    }),
  );
  for (let i = 0; i < 3; i += 1) {
    const puff = new THREE.Mesh(res.trackGeo(new THREE.DodecahedronGeometry(0.14 + i * 0.04, 0)), steamMat);
    puff.position.set(-0.55, 1.55 + i * 0.35, -0.1);
    g.add(puff);
    steamPuffs.push({ mesh: puff, baseX: -0.55, baseY: 1.52, baseZ: -0.1, phase: i * 1.9 + x, speed: 0.95 });
  }

  const stoolTopGeo = res.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 8));
  const stoolLegGeo = res.trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.56, 6));
  for (const sx of [-0.8, 0, 0.8]) {
    const st = new THREE.Mesh(stoolTopGeo, mats.crimsonLacquer);
    st.position.set(sx, 0.6, 1.05);
    g.add(st);
    const leg = new THREE.Mesh(stoolLegGeo, mats.darkMetal);
    leg.position.set(sx, 0.29, 1.05);
    g.add(leg);
  }

  return g;
}

/**
 * Builds a compact Kyoto street scooter prop.
 */
function buildScooter(bodyHex: string, mats: WorldMaterialPack, res: OwnedResources): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = res.trackMat(new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.34, metalness: 0.25 }));
  const wheelGeo = res.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10));
  for (const wx of [-0.52, 0.52]) {
    const w = new THREE.Mesh(wheelGeo, mats.darkMetal);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.22, 0);
    g.add(w);
  }
  const deck = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.75, 0.1, 0.42)), mats.darkMetal);
  deck.position.set(0, 0.26, 0);
  g.add(deck);
  const rear = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.68, 0.32, 0.44)), bodyMat);
  rear.position.set(-0.36, 0.48, 0);
  g.add(rear);
  const shield = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.22, 0.68, 0.44)), bodyMat);
  shield.position.set(0.42, 0.6, 0);
  shield.rotation.z = 0.16;
  g.add(shield);
  const handleBar = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6)), mats.darkMetal);
  handleBar.rotation.x = Math.PI / 2;
  handleBar.position.set(0.38, 0.94, 0);
  g.add(handleBar);
  return g;
}

/**
 * Builds the Night Party & DJ Stage Terrace in SE Town 2 (x: 134..166, z: 104..128)
 * with raised DJ deck, animated EQ spectrum bars, instanced fairy-light canopy & bunting!
 */
function buildNightPartyTerrace(
  mats: WorldMaterialPack,
  res: OwnedResources,
  eqBars: AnimatedEqBar[],
  neonPulses: NeonPulseMat[],
  halos: THREE.Sprite[],
): { group: THREE.Group; colliders: ColliderBox[] } {
  const g = new THREE.Group();
  g.name = 'town2_night_party_terrace';
  const colliders: ColliderBox[] = [];

  // Raised wooden DJ Stage at x: 153..163, z: 109..119 (leaves DJ Ko Min at [148, 0, 114] completely clear!)
  const stageDeck = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(9.6, 0.66, 9.6)), mats.yakisugiWood);
  stageDeck.position.set(158, 0.33, 114);
  stageDeck.castShadow = true;
  stageDeck.receiveShadow = true;
  g.add(stageDeck);
  colliders.push({ id: 't2_dj_stage', type: 'box', minX: 153.0, maxX: 163.0, minZ: 109.0, maxZ: 119.0 });

  // Glowing magenta/gold stage edge trim
  const trimMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FF5AA8',
      emissive: new THREE.Color('#FF5AA8'),
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
  );
  const frontTrim = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.14, 0.14, 9.6)), trimMat);
  frontTrim.position.set(153.18, 0.62, 114);
  g.add(frontTrim);
  neonPulses.push({ mat: trimMat, baseIntensity: 0.95, phase: 0.8 });

  // DJ Booth Console + Turntables facing West (-X) toward the dance floor
  const booth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.15, 1.15, 3.2)), mats.darkMetal);
  booth.position.set(155.2, 1.24, 114);
  g.add(booth);
  const ttGeo = res.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12));
  for (const tz of [113.2, 114.8]) {
    const tt = new THREE.Mesh(ttGeo, mats.goldTrim);
    tt.position.set(155.1, 1.86, tz);
    g.add(tt);
  }

  // Twin Speaker Stacks flanking the DJ console
  const spkGeo = res.trackGeo(new THREE.BoxGeometry(1.1, 2.3, 1.15));
  for (const sz of [110.2, 117.8]) {
    const spk = new THREE.Mesh(spkGeo, mats.darkMetal);
    spk.position.set(155.4, 1.81, sz);
    spk.castShadow = true;
    g.add(spk);
  }

  // Overhead Stage Truss + Neon Backdrop Sign
  const trussPostGeo = res.trackGeo(new THREE.BoxGeometry(0.24, 4.8, 0.24));
  for (const sx of [153.6, 162.4]) {
    for (const sz of [109.6, 118.4]) {
      const tp = new THREE.Mesh(trussPostGeo, mats.darkMetal);
      tp.position.set(sx, 3.06, sz);
      g.add(tp);
    }
  }
  const topBar = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.32, 0.34, 9.2)), mats.darkMetal);
  topBar.position.set(153.6, 5.35, 114);
  g.add(topBar);

  const stageSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'နီယွန်ညဈေး ဂီတစင်မြင့်',
      titleJp: 'NIGHT MARKET STAGE',
      accentHex: '#FF6BD6',
      style: 'neon_horizontal',
      width: 512,
      height: 160,
    }),
  );
  const backdrop = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.22, 1.55, 6.2)), stageSign.material);
  backdrop.position.set(161.6, 4.1, 114);
  g.add(backdrop);
  neonPulses.push({ mat: stageSign.material, baseIntensity: 1.1, phase: 2.1 });

  const stageHalo = createHaloSprite(mats, '#FF6BD6', 5.2, 0.38, res);
  stageHalo.position.set(156.5, 4.3, 114);
  g.add(stageHalo);
  halos.push(stageHalo);

  // 9 Animated Glowing Equalizer Bars behind the DJ booth
  const eqColors = ['#FF5A8A', '#FF8E4A', '#FFD15A', '#4CE0A0', '#48C0FF', '#B86CFF', '#FF5A8A', '#FFD15A', '#4CE0A0'];
  const eqGeo = res.trackGeo(new THREE.BoxGeometry(0.2, 1.0, 0.42));
  eqColors.forEach((hex, idx) => {
    const em = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 1.15,
        roughness: 0.3,
      }),
    );
    const bar = new THREE.Mesh(eqGeo, em);
    const bz = 111.2 + idx * 0.7;
    bar.position.set(161.4, 1.85, bz);
    g.add(bar);
    eqBars.push({ mesh: bar, baseY: 1.35, phase: idx * 0.65 });
  });

  // 4 Perimeter Canopy Poles + Instanced Criss-Crossing Fairy-Light Bulbs (80 bulbs in 1 draw call!)
  const poleCoords: Array<[number, number]> = [
    [135.5, 105.5],
    [135.5, 126.5],
    [152.5, 105.5],
    [152.5, 126.5],
  ];
  const poleGeo = res.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 6));
  for (const [px, pz] of poleCoords) {
    const pole = new THREE.Mesh(poleGeo, mats.darkMetal);
    pole.position.set(px, 2.6, pz);
    g.add(pole);
  }

  // Instanced warm fairy-light bulbs across 8 criss-crossing strings (10 bulbs per string = 80 instances)
  const stringPairs: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(135.5, 5.05, 105.5), new THREE.Vector3(152.5, 5.05, 126.5)],
    [new THREE.Vector3(135.5, 5.05, 126.5), new THREE.Vector3(152.5, 5.05, 105.5)],
    [new THREE.Vector3(135.5, 5.05, 109.5), new THREE.Vector3(152.5, 5.05, 109.5)],
    [new THREE.Vector3(135.5, 5.05, 114.0), new THREE.Vector3(152.5, 5.05, 114.0)],
    [new THREE.Vector3(135.5, 5.05, 118.5), new THREE.Vector3(152.5, 5.05, 118.5)],
    [new THREE.Vector3(135.5, 5.05, 123.0), new THREE.Vector3(152.5, 5.05, 123.0)],
    [new THREE.Vector3(141.0, 5.05, 105.5), new THREE.Vector3(141.0, 5.05, 126.5)],
    [new THREE.Vector3(147.0, 5.05, 105.5), new THREE.Vector3(147.0, 5.05, 126.5)],
  ];

  const bulbGeo = res.trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const bulbMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF4CC',
      emissive: new THREE.Color('#FFD27A'),
      emissiveIntensity: 1.35,
      roughness: 0.25,
    }),
  );
  neonPulses.push({ mat: bulbMat, baseIntensity: 1.25, phase: 0.4 });
  const bulbsPerStr = 10;
  const totalBulbs = stringPairs.length * bulbsPerStr;
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, totalBulbs);

  // Instanced Festival Bunting Triangles (48 instances in 1 draw call!)
  const flagGeo = res.trackGeo(new THREE.ConeGeometry(0.24, 0.44, 3));
  flagGeo.rotateX(Math.PI);
  const flagMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 }));
  const flagInst = new THREE.InstancedMesh(flagGeo, flagMat, 48);

  const dummy = new THREE.Object3D();
  const flagPalette = ['#FF5A78', '#FFD15A', '#4CE0A0', '#48B8FF', '#FF8E4A', '#C874FF'];
  const cTmp = new THREE.Color();

  let bIdx = 0;
  let fIdx = 0;
  stringPairs.forEach(([p0, p1], sIdx) => {
    for (let k = 0; k < bulbsPerStr; k += 1) {
      const u = (k + 0.5) / bulbsPerStr;
      const p = new THREE.Vector3().lerpVectors(p0, p1, u);
      p.y -= Math.sin(u * Math.PI) * 0.55;
      dummy.position.copy(p);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(bIdx, dummy.matrix);
      bIdx += 1;

      if (sIdx < 6 && k < 8 && fIdx < 48) {
        dummy.position.set(p.x, p.y - 0.24, p.z);
        dummy.rotation.set(0, (sIdx * 0.5) % Math.PI, 0);
        dummy.updateMatrix();
        flagInst.setMatrixAt(fIdx, dummy.matrix);
        cTmp.set(flagPalette[(sIdx + k) % flagPalette.length]);
        flagInst.setColorAt(fIdx, cTmp);
        fIdx += 1;
      }
    }
  });
  bulbInst.instanceMatrix.needsUpdate = true;
  flagInst.instanceMatrix.needsUpdate = true;
  if (flagInst.instanceColor) flagInst.instanceColor.needsUpdate = true;
  g.add(bulbInst, flagInst);

  // High-top wooden tables around the terrace edges (clear of DJ Ko Min [148, 114])
  const tableSpots: Array<[number, number]> = [
    [138.5, 108.0],
    [144.5, 108.0],
    [138.5, 121.0],
    [144.5, 121.0],
  ];
  const tblTopGeo = res.trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 10));
  const tblLegGeo = res.trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.96, 8));
  for (const [tx, tz] of tableSpots) {
    const leg = new THREE.Mesh(tblLegGeo, mats.darkMetal);
    leg.position.set(tx, 0.48, tz);
    g.add(leg);
    const top = new THREE.Mesh(tblTopGeo, mats.cedarWood);
    top.position.set(tx, 0.98, tz);
    g.add(top);
    colliders.push({ id: `t2_tbl_${tx}_${tz}`, type: 'circle', x: tx, z: tz, r: 0.72 });
  }

  return { group: g, colliders };
}

/**
 * Main Lazy Chunk Builder for PRO Town 2 — Neon Ramen Alley & Night Market.
 */
export function buildTown2NeonMarket(mats: WorldMaterialPack, toonKit: ToonKit): TownBuildResult {
  const res = createResourceTracker();
  const group = new THREE.Group();
  group.name = 'town2_neon_market';

  const doors = getBuildingsForTown('town2');
  const parcels: ParcelBox[] = [];
  const colliders: ColliderBox[] = [];
  const steamPuffs: SteamPuffItem[] = [];
  const eqBars: AnimatedEqBar[] = [];
  const neonPulses: NeonPulseMat[] = [];
  const halos: THREE.Sprite[] = [];

  // 1. Dark Slate-Earth Base Ground (strictly at OW_Y.BASE_MEADOW = -0.08, exact seam x=61..176, z=21..137)
  const baseGroundMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#252B36',
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  group.add(makeSlab(61, 176, 21, 137, OW_Y.BASE_MEADOW, 0.12, baseGroundMat, res, true));

  // 2. 12 Strictly Disjoint Wet Slate Cobblestone Road & Plaza Segments at OW_Y.ROAD_BED (0.00)
  // Matte-rich wetCobblestone (roughness 0.64) — ZERO white floor blowout, edge-to-edge seams x=61 & z=137!
  const roadRects: Array<{ id: string; kind: 'road' | 'plaza'; minX: number; maxX: number; minZ: number; maxZ: number }> = [
    { id: 't2_road_ew_west', kind: 'road', minX: 61, maxX: 114, minZ: 73, maxZ: 83 },
    { id: 't2_road_cross', kind: 'plaza', minX: 114, maxX: 124, minZ: 73, maxZ: 83 },
    { id: 't2_road_ew_east', kind: 'road', minX: 124, maxX: 176, minZ: 73, maxZ: 83 },
    { id: 't2_road_ns_n_lo', kind: 'road', minX: 114, maxX: 124, minZ: 52, maxZ: 73 },
    { id: 't2_road_ns_n_x', kind: 'plaza', minX: 114, maxX: 124, minZ: 44, maxZ: 52 },
    { id: 't2_road_ns_n_hi', kind: 'road', minX: 114, maxX: 124, minZ: 21, maxZ: 44 },
    { id: 't2_road_lane_nw', kind: 'road', minX: 78, maxX: 114, minZ: 44, maxZ: 52 },
    { id: 't2_road_lane_ne', kind: 'road', minX: 124, maxX: 164, minZ: 44, maxZ: 52 },
    { id: 't2_road_matsuri_s', kind: 'road', minX: 154, maxX: 164, minZ: 52, maxZ: 73 },
    { id: 't2_road_matsuri_n', kind: 'road', minX: 154, maxX: 164, minZ: 21, maxZ: 44 },
    { id: 't2_road_ns_south', kind: 'road', minX: 114, maxX: 124, minZ: 83, maxZ: 137 },
    { id: 't2_road_party_spur', kind: 'road', minX: 124, maxX: 134, minZ: 110, maxZ: 120 },
    { id: 't2_plaza_party', kind: 'plaza', minX: 134, maxX: 166, minZ: 104, maxZ: 128 },
    { id: 't2_road_inn_spur', kind: 'road', minX: 102, maxX: 114, minZ: 113, maxZ: 123 },
  ];

  for (const r of roadRects) {
    const rw = r.maxX - r.minX;
    const rd = r.maxZ - r.minZ;
    const mat = makeScaledMat(mats.wetCobblestone, Math.max(1, rw / 5.5), Math.max(1, rd / 5.5), res);
    group.add(makeSlab(r.minX, r.maxX, r.minZ, r.maxZ, OW_Y.ROAD_BED, 0.06, mat, res, true));
    parcels.push({
      id: r.id,
      kind: r.kind,
      minX: r.minX,
      maxX: r.maxX,
      minZ: r.minZ,
      maxZ: r.maxZ,
      y: OW_Y.ROAD_BED,
      solid: false,
    });
  }

  // Subtle glowing amber stone runner inlay along center of Ramen Alley at OW_Y.ROAD_MARKING (0.028)
  const drainStripMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#4B5060', roughness: 0.72 }));
  group.add(makeSlab(64, 113, 77.7, 78.3, OW_Y.ROAD_MARKING, 0.012, drainStripMat, res, false));
  group.add(makeSlab(125, 175.5, 77.7, 78.3, OW_Y.ROAD_MARKING, 0.012, drainStripMat, res, false));
  group.add(makeSlab(118.7, 119.3, 84, 135, OW_Y.ROAD_MARKING, 0.012, drainStripMat, res, false));

  // 3. Disjoint Raised Granite Sidewalks at OW_Y.SIDEWALK (0.14) — ZERO overlap with roads or buildings!
  const sidewalkRects: Array<{ id: string; minX: number; maxX: number; minZ: number; maxZ: number }> = [
    { id: 't2_sw_nw', minX: 68, maxX: 114, minZ: 67.2, maxZ: 73 },
    { id: 't2_sw_ne', minX: 124, maxX: 154, minZ: 67.2, maxZ: 73 },
    { id: 't2_sw_sw', minX: 68, maxX: 114, minZ: 83, maxZ: 88.8 },
    { id: 't2_sw_se', minX: 124, maxX: 164, minZ: 83, maxZ: 88.8 },
    { id: 't2_sw_lane_nw', minX: 82, maxX: 114, minZ: 40.2, maxZ: 44 },
    { id: 't2_sw_lane_ne', minX: 124, maxX: 154, minZ: 40.2, maxZ: 44 },
    { id: 't2_sw_inn', minX: 99.2, maxX: 102, minZ: 112.5, maxZ: 123.5 },
  ];

  for (const sw of sidewalkRects) {
    const mat = makeScaledMat(mats.sidewalkTile, Math.max(1, (sw.maxX - sw.minX) / 4), Math.max(1, (sw.maxZ - sw.minZ) / 4), res);
    group.add(makeSlab(sw.minX, sw.maxX, sw.minZ, sw.maxZ, OW_Y.SIDEWALK, 0.12, mat, res, true));
    parcels.push({
      id: sw.id,
      kind: 'plaza',
      minX: sw.minX,
      maxX: sw.maxX,
      minZ: sw.minZ,
      maxZ: sw.maxZ,
      y: OW_Y.SIDEWALK,
      solid: false,
    });
  }

  // 4. Build All 7 Enterable Multi-Story Buildings + Glowing Door Pads + Exact Colliders
  for (const def of doors) {
    const bld = buildMarketBuilding(def, mats, res, neonPulses, halos);
    group.add(bld);

    // Glowing Door Pad strictly at OW_Y.DOOR_PAD (0.175)
    const pad = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.1, 0.03, 1.55)), mats.doorPadGlow);
    pad.position.set(def.doorPos[0], OW_Y.DOOR_PAD - 0.015, def.doorPos[2]);
    if (Math.abs(Math.sin(def.facingY)) > 0.5) {
      pad.rotation.y = Math.PI / 2;
    }
    group.add(pad);

    const minX = def.footprint.cx - def.footprint.halfW;
    const maxX = def.footprint.cx + def.footprint.halfW;
    const minZ = def.footprint.cz - def.footprint.halfD;
    const maxZ = def.footprint.cz + def.footprint.halfD;
    parcels.push({ id: def.id, kind: 'building', minX, maxX, minZ, maxZ, y: OW_Y.SIDEWALK, solid: true });
    colliders.push({ id: `col_${def.id}`, type: 'box', minX, maxX, minZ, maxZ });
  }

  // 5. West Border Pro Blockade Gate (gate_town2 at x = 62, z = 78) + Perimeter Timber/Bamboo Border Wall
  const gateBuild = buildTown2ProGate(mats, res, steamPuffs, halos);
  group.add(gateBuild.group);
  colliders.push({
    id: 'col_gate_town2',
    type: 'box',
    minX: 60.8,
    maxX: 63.2,
    minZ: 72.5,
    maxZ: 83.5,
    proGateId: 'gate_town2',
  });

  // Kyoto yakisugi wooden border wall along x = 62 (leaves the z = 72.5..83.5 gateway open for Pro gate!)
  const wallNorth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.55, 2.4, 51.0)), mats.yakisugiWood);
  wallNorth.position.set(62, 1.2, 46.8);
  group.add(wallNorth);
  colliders.push({ id: 't2_border_w_n', type: 'box', minX: 61.4, maxX: 62.6, minZ: 21.0, maxZ: 72.5 });

  const wallSouth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.55, 2.4, 52.0)), mats.yakisugiWood);
  wallSouth.position.set(62, 1.2, 109.8);
  group.add(wallSouth);
  colliders.push({ id: 't2_border_w_s', type: 'box', minX: 61.4, maxX: 62.6, minZ: 83.5, maxZ: 136.0 });

  // 6. Twin Glowing Lantern Entrance Arches along Neon Ramen Alley
  group.add(
    buildNeonAlleyArch(75, 78, 'ラーメン横丁', 'နီယွန်ရာမန် ညဈေးတန်း', '#FF6B4A', mats, res, neonPulses, halos),
  );
  group.add(
    buildNeonAlleyArch(112, 78, '京都夜市', 'ကျိုတိုညဈေး လမ်းဆုံ', '#F0B44C', mats, res, neonPulses, halos),
  );
  group.add(
    buildNeonAlleyArch(126, 78, '居酒屋通り', 'အီဇာကာယ လမ်းမကြီး', '#FF8E4A', mats, res, neonPulses, halos),
  );
  group.add(
    buildNeonAlleyArch(162, 78, '名物横丁', 'ညဈေးအရှေ့ပေါက်', '#48D298', mats, res, neonPulses, halos),
  );

  // 7. 56 Instanced Swaying Criss-Crossing Chochin Lanterns (only 2 draw calls!)
  const lanternData: LanternInstanceData[] = [];
  const lanternPalette = ['#FF5A42', '#FF9F3E', '#FFD25A', '#FF6A98', '#48D298'];
  const cTmp = new THREE.Color();

  // 40 criss-crossing lanterns along East-West Ramen Alley (x = 68..166)
  for (let i = 0; i < 40; i += 1) {
    const u = i / 39;
    const lx = 68 + u * 98;
    // Skip exact center crossroads intersection (115..123) slightly higher so arch clear
    const row = i % 4;
    const lz = row === 0 ? 74.2 : row === 1 ? 76.7 : row === 2 ? 79.3 : 81.8;
    const archSag = Math.abs(lz - 78) < 2 ? -0.35 : 0.1;
    lanternData.push({
      x: lx,
      y: 4.55 + archSag + ((i % 3) - 1) * 0.12,
      z: lz,
      phase: i * 0.55,
      scale: 0.92 + (i % 3) * 0.12,
      color: new THREE.Color(lanternPalette[i % lanternPalette.length]),
    });
  }
  // 16 lanterns along North-South Market Avenue (z = 54..130)
  for (let i = 0; i < 16; i += 1) {
    const lz = i < 6 ? 54 + i * 3.1 : 86 + (i - 6) * 4.4;
    const lx = i % 2 === 0 ? 115.6 : 122.4;
    lanternData.push({
      x: lx,
      y: 4.55,
      z: lz,
      phase: i * 0.72 + 1.4,
      scale: 0.95,
      color: new THREE.Color(lanternPalette[(i + 1) % lanternPalette.length]),
    });
  }

  const lanternBodyGeo = res.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.54, 8));
  const lanternBodyMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: new THREE.Color('#FFAA58'),
      emissiveIntensity: 0.92,
      roughness: 0.45,
    }),
  );
  const lanternBodyInst = new THREE.InstancedMesh(lanternBodyGeo, lanternBodyMat, lanternData.length);

  const lanternCapGeo = res.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 8));
  const lanternCapInst = new THREE.InstancedMesh(lanternCapGeo, mats.darkMetal, lanternData.length * 2);

  lanternData.forEach((ld, idx) => {
    lanternBodyInst.setColorAt(idx, ld.color);
  });
  if (lanternBodyInst.instanceColor) lanternBodyInst.instanceColor.needsUpdate = true;
  group.add(lanternBodyInst, lanternCapInst);

  // Sparse warm additive lantern glow halos along the alley (every 5th lantern -> light on mobile!)
  for (let i = 0; i < lanternData.length; i += 5) {
    const ld = lanternData[i];
    const halo = createHaloSprite(mats, `#${ld.color.getHexString()}`, 2.6, 0.32, res);
    halo.position.set(ld.x, ld.y, ld.z);
    group.add(halo);
    halos.push(halo);
  }

  // Overhead suspension wires spanning Ramen Alley
  const wireMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#1F222C', roughness: 0.8 }));
  for (let wx = 70; wx <= 164; wx += 8) {
    const wire = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.03, 0.03, 10.6)), wireMat);
    wire.position.set(wx, 4.92, 78);
    group.add(wire);
  }

  // 8. 4 Steaming Yatai Food Stalls along wide corners (clear of building doors & crossroads!)
  const yataiSpecs: Array<[number, number, number, string, string, string]> = [
    [106, 70.0, 0, '#D94336', '屋台ラーメン', 'ရာမန်လှည်း'],
    [132, 70.0, 0, '#E8923A', 'たこ焼き', 'တာကိုယာကီ'],
    [106, 86.0, Math.PI, '#38A87A', '抹茶だんご', 'မတ်ချာမုန့်'],
    [132, 86.0, Math.PI, '#C84876', '焼きそば', 'ခေါက်ဆွဲကြော်'],
  ];
  for (const [yx, yz, yr, col, jp, my] of yataiSpecs) {
    group.add(buildYataiStall(yx, yz, yr, col, jp, my, mats, res, steamPuffs));
    colliders.push({ id: `t2_yatai_${yx}_${yz}`, type: 'box', minX: yx - 1.6, maxX: yx + 1.6, minZ: yz - 0.9, maxZ: yz + 0.9 });
  }

  // 9. Night Party & DJ Stage Terrace (SE quadrant)
  const party = buildNightPartyTerrace(mats, res, eqBars, neonPulses, halos);
  group.add(party.group);
  colliders.push(...party.colliders);

  // 10. Fast-Travel Bus Stop Shelter near busStopPos [82, 0, 81.5]
  const busPos = TOWN_MAP.town2.busStopPos;
  const busShelter = new THREE.Group();
  busShelter.position.set(82, OW_Y.SIDEWALK, 85.4);
  busShelter.rotation.y = Math.PI;
  const bBack = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.4, 2.5, 0.16)), mats.yakisugiWood);
  bBack.position.set(0, 1.25, -0.65);
  busShelter.add(bBack);
  const bRoof = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.8, 0.18, 2.0)), mats.kawaraRed);
  bRoof.position.set(0, 2.58, 0.15);
  busShelter.add(bRoof);
  const bBench = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.2, 0.45, 0.55)), mats.cedarWood);
  bBench.position.set(0, 0.28, -0.2);
  busShelter.add(bBench);
  const busSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'ညဈေး ဘတ်စ်ကားဂိတ်',
      titleJp: 'ラーメン横丁前 • BUS',
      accentHex: '#FF7058',
      style: 'neon_horizontal',
      width: 384,
      height: 128,
    }),
  );
  const bBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.2, 0.82, 0.12)), busSign.material);
  bBoard.position.set(0, 2.0, -0.52);
  busShelter.add(bBoard);
  group.add(busShelter);
  colliders.push({ id: 't2_bus_shelter', type: 'box', minX: 79.6, maxX: 84.4, minZ: 84.4, maxZ: 86.3 });

  // 11. Parked Scooters, Instanced Stacked Beer Crates, Instanced Perimeter Trees & Streetlamps
  const scooterSpots: Array<[number, number, number, string]> = [
    [79.5, 70.5, 0.4, '#E84A42'],
    [138.0, 70.5, -0.3, '#42A8E8'],
    [137.0, 86.2, 2.8, '#F0B44C'],
    [104.5, 112.0, 1.1, '#48C88A'],
  ];
  for (const [sx, sz, srot, scol] of scooterSpots) {
    const sc = buildScooter(scol, mats, res);
    sc.position.set(sx, OW_Y.SIDEWALK, sz);
    sc.rotation.y = srot;
    group.add(sc);
  }

  // Instanced Beer Crates (24 crates stacked near ramen/izakaya/party corners — 1 draw call!)
  const crateGeo = res.trackGeo(new THREE.BoxGeometry(0.48, 0.36, 0.38));
  const crateMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.72 }));
  const crateSpots: Array<[number, number, number, string]> = [];
  const crateBases: Array<[number, number, string]> = [
    [84.5, 68.4, '#E5B23A'],
    [85.1, 68.4, '#D94336'],
    [138.2, 68.4, '#E5B23A'],
    [153.2, 68.4, '#3B78C4'],
    [134.8, 105.0, '#E5B23A'],
    [134.8, 105.6, '#D94336'],
    [153.2, 87.0, '#44A86B'],
    [100.8, 123.0, '#E5B23A'],
  ];
  for (const [cx, cz, hex] of crateBases) {
    for (let h = 0; h < 3; h += 1) {
      crateSpots.push([cx, OW_Y.SIDEWALK + 0.18 + h * 0.37, cz, hex]);
    }
  }
  const crateInst = new THREE.InstancedMesh(crateGeo, crateMat, crateSpots.length);
  const dummy = new THREE.Object3D();
  crateSpots.forEach(([cx, cy, cz, hex], idx) => {
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, (idx % 3) * 0.12, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crateInst.setMatrixAt(idx, dummy.matrix);
    cTmp.set(hex);
    crateInst.setColorAt(idx, cTmp);
  });
  crateInst.instanceMatrix.needsUpdate = true;
  if (crateInst.instanceColor) crateInst.instanceColor.needsUpdate = true;
  group.add(crateInst);

  // Instanced Streetlamps (16 lamps — 2 draw calls!)
  const lampCoords: Array<[number, number]> = [
    [72, 72.2],
    [102, 72.2],
    [136, 72.2],
    [153.2, 72.2],
    [72, 83.8],
    [102, 83.8],
    [136, 83.8],
    [158, 83.8],
    [113.2, 56],
    [124.8, 56],
    [113.2, 96],
    [124.8, 96],
    [113.2, 112],
    [124.8, 126],
    [86, 43.2],
    [152, 43.2],
  ];
  const lampPoleGeo = res.trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.0, 6));
  const lampGlobeGeo = res.trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.36));
  const lampGlobeMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF2CC',
      emissive: new THREE.Color('#FFBE64'),
      emissiveIntensity: 1.0,
      roughness: 0.3,
    }),
  );
  const lampPoleInst = new THREE.InstancedMesh(lampPoleGeo, mats.darkMetal, lampCoords.length);
  const lampGlobeInst = new THREE.InstancedMesh(lampGlobeGeo, lampGlobeMat, lampCoords.length);
  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.0, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 4.15, lz);
    dummy.updateMatrix();
    lampGlobeInst.setMatrixAt(i, dummy.matrix);
  });
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampGlobeInst.instanceMatrix.needsUpdate = true;
  group.add(lampPoleInst, lampGlobeInst);

  // Instanced Perimeter Night-Market Trees (28 autumn maples & pines around outer edges — 2 draw calls!)
  const rand = seededRand(20262);
  const treeSpots: Array<[number, number, number]> = [
    [68, 28, 1.15],
    [76, 26, 1.0],
    [106, 28, 1.1],
    [132, 28, 1.05],
    [168, 28, 1.15],
    [169, 42, 1.1],
    [169, 58, 1.05],
    [170, 92, 1.15],
    [170, 110, 1.2],
    [170, 128, 1.1],
    [154, 132, 1.05],
    [136, 132, 1.1],
    [104, 131, 1.0],
    [82, 131, 1.15],
    [70, 126, 1.2],
    [70, 110, 1.05],
    [70, 98, 1.1],
    [70, 56, 1.15],
    [70, 44, 1.0],
    [105, 58, 0.92],
    [133, 58, 0.95],
    [105, 102, 0.95],
    [133, 100, 0.9],
    [167, 66, 0.95],
    [163, 96, 1.0],
    [76, 105, 0.95],
    [129, 127, 0.95],
    [108, 127, 0.92],
  ];
  const trunkGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6));
  const crownGeo = res.trackGeo(new THREE.DodecahedronGeometry(1.55, 0));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.yakisugiWood, treeSpots.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, mats.autumnMaple, treeSpots.length);
  treeSpots.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 1.12 * sc, tz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 2.95 * sc, tz);
    dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(i % 3 === 0 ? '#D85842' : i % 3 === 1 ? '#3B6F50' : '#E88A46');
    crownInst.setColorAt(i, cTmp);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, crownInst);

  // Strict zero-overlap verification on all Town 2 parcels!
  assertNoParcelOverlaps(parcels, { label: 'town2NeonMarket', throwOnOverlap: true });

  // Mount Town 2 Expansion (East Harbor Wharf, Giant Rotating Ferris Wheel, Matsuri Grounds & 2 Stamps!)
  const exp = mountTown2Expansion(group, mats, toonKit, colliders);

  // Reusable scratch objects for 60fps zero-GC animation updates
  const animDummy = new THREE.Object3D();

  return {
    townId: 'town2',
    group,
    colliders,
    doors,
    parcels,
    busStopPos: busPos,
    blockadeGate: gateBuild.handle,
    update(t: number, lamps: number, dt = 0.016) {
      const clampedLamps = Math.max(0.15, Math.min(1.4, lamps));

      // 0. Update Town 2 Expansion (Ferris Wheel, Delivery Kei-Truck & Discovery Stamps)
      exp.update(t, lamps);

      // 1. Update Pro Blockade Gate animation
      gateBuild.handle.update(dt, t);

      // 2. Gently sway all 56 instanced chochin lanterns (zero allocations!)
      lanternBodyMat.emissiveIntensity = 0.35 + clampedLamps * 0.85;
      lampGlobeMat.emissiveIntensity = 0.25 + clampedLamps * 0.9;

      for (let i = 0; i < lanternData.length; i += 1) {
        const ld = lanternData[i];
        const swayZ = Math.sin(t * 1.65 + ld.phase) * 0.1;
        const swayX = Math.cos(t * 1.15 + ld.phase) * 0.05;
        animDummy.position.set(ld.x, ld.y, ld.z);
        animDummy.rotation.set(swayX, 0, swayZ);
        animDummy.scale.set(ld.scale, ld.scale, ld.scale);
        animDummy.updateMatrix();
        lanternBodyInst.setMatrixAt(i, animDummy.matrix);

        // Top & bottom iron caps
        animDummy.position.set(ld.x, ld.y + 0.29 * ld.scale, ld.z);
        animDummy.updateMatrix();
        lanternCapInst.setMatrixAt(i * 2, animDummy.matrix);
        animDummy.position.set(ld.x, ld.y - 0.29 * ld.scale, ld.z);
        animDummy.updateMatrix();
        lanternCapInst.setMatrixAt(i * 2 + 1, animDummy.matrix);
      }
      lanternBodyInst.instanceMatrix.needsUpdate = true;
      lanternCapInst.instanceMatrix.needsUpdate = true;

      // 3. Animate rising yatai & cauldron steam puffs
      for (const sp of steamPuffs) {
        const cycle = (t * sp.speed + sp.phase) % 2.4;
        const u = cycle / 2.4;
        sp.mesh.position.set(
          sp.baseX + Math.sin(t * 2.0 + sp.phase) * 0.14 * u,
          sp.baseY + u * 1.35,
          sp.baseZ + Math.cos(t * 1.7 + sp.phase) * 0.12 * u,
        );
        const s = 0.65 + u * 0.95;
        sp.mesh.scale.set(s, s, s);
      }

      // 4. Pulse DJ Stage Equalizer Bars
      for (const bar of eqBars) {
        const h = 0.45 + Math.abs(Math.sin(t * 4.4 + bar.phase)) * 1.85;
        bar.mesh.scale.y = h;
        bar.mesh.position.y = bar.baseY + h * 0.5;
      }

      // 5. Crisp neon signage glow scaling with time-of-day lamps
      for (const np of neonPulses) {
        np.mat.emissiveIntensity = np.baseIntensity * (0.45 + clampedLamps * 0.65) * (0.94 + 0.06 * Math.sin(t * 3.1 + np.phase));
      }

      // 6. Scale additive glow sprite opacity with lamps (bright at sunset/night, subtle by day)
      for (const halo of halos) {
        (halo.material as THREE.SpriteMaterial).opacity = 0.12 + clampedLamps * 0.34;
      }
    },
    dispose() {
      exp.dispose();
      res.dispose();
    },
  };
}

export const build = buildTown2NeonMarket;
