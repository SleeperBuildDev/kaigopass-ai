// Continuing Infinite Horizon World, 4 Diegetic Outer Barriers & Distant Town Skyline LODs
// Ensures the 5x expanded KaigoPass AI Open World NEVER ends in a cut-off floating slab!
// Beyond every playable perimeter wall/railing/tollgate, mountains, Kyoto Bay ocean,
// Katsura River countryside, and the Kyoto-Osaka Expressway stretch 1.8km+ into the mist.
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Mobile-Fast (Instanced + Merged Geometry).

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, shade, type ToonKit } from '../components/kaigoVoxel';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from './worldMaterials';
import {
  OW_Y,
  WORLD_PLAYABLE_BOUNDS,
  type OpenWorldTownId,
  type WorldEdgeId,
} from './worldTypes';

export interface WorldEdgeInfo {
  edge: WorldEdgeId;
  titleJp: string;
  titleMy: string;
  titleEn: string;
  descMy: string;
  descEn: string;
  accentHex: string;
}

export const WORLD_EDGE_INFO: Readonly<Record<WorldEdgeId, WorldEdgeInfo>> = {
  north: {
    edge: 'north',
    titleJp: '国有林・北山自然保護区',
    titleMy: 'မြောက်ပိုင်း တောင်တန်းသဘာဝထိန်းသိမ်းရေးနယ်မြေ',
    titleEn: 'Northern Mountain Forest Reserve',
    descMy: 'ဤသစ်သားကာရံ၏ ရှေ့ဘက်သည် တောင်တန်းသဘာဝသစ်တောနှင့် ဖူဂျီတောင်တန်း ရှုခင်းနယ်မြေဖြစ်၍ လမ်းလျှောက်ဖြတ်ကျော်ခွင့် မရှိပါ။',
    descEn: 'Protected Kyoto mountain forest and Alpine foothills continue ahead — pedestrians stay behind the wooden trail fence.',
    accentHex: '#28C295',
  },
  east: {
    edge: 'east',
    titleJp: '京都湾プロムナード・防波堤',
    titleMy: 'ကျိုတိုပင်လယ်အော် ကမ်းခြေကာရံလက်ရန်း',
    titleEn: 'Kyoto Bay Seawall & Harbor Promenade',
    descMy: 'အရှေ့ဘက်တွင် ကျိုတိုပင်လယ်အော်၊ ကျွန်းငယ်များနှင့် တံတားကြီး ရှုခင်းများ ဆက်လက်တည်ရှိနေပါသည်။',
    descEn: 'Kyoto Bay, offshore shrine islands, and the harbor suspension bridge stretch ahead beyond the seawall railing.',
    accentHex: '#4FA8D8',
  },
  west: {
    edge: 'west',
    titleJp: '桂川渓谷・田園展望柵',
    titleMy: 'ခဆုရာ မြစ်ချောက်နှင့် စပါးခင်းရှုခင်းကာရံ',
    titleEn: 'Katsura River Gorge & Valley Overlook',
    descMy: 'အနောက်ဘက်တွင် ခဆုရာမြစ်ချောက်၊ ဂျပန်စပါးခင်းများနှင့် ကျေးလက်တောင်တန်းများ ဆက်လက်တည်ရှိနေပါသည်။',
    descEn: 'The wide Katsura River canyon, sunlit rice paddies, and western hills continue far beyond this stone parapet.',
    accentHex: '#E6A84C',
  },
  south: {
    edge: 'south',
    titleJp: '京阪高速道路・歩行者進入禁止',
    titleMy: 'ကျိုတို-အိုဆာကာ အမြန်လမ်းမကြီး ဂိတ်ကာရံ',
    titleEn: 'Kyoto-Osaka Expressway Toll Barrier',
    descMy: 'တောင်ဘက်သို့ အမြန်လမ်းမကြီးနှင့် ရှင်ကန်ဆန် ရထားလမ်း ဆက်လက်သွားနေပြီး လမ်းလျှောက်သူများ ဝင်ရောက်ခွင့်မရှိပါ။',
    descEn: 'The elevated expressway and Shinkansen line continue south toward Osaka — pedestrian access ends at the toll barrier.',
    accentHex: '#FF7058',
  },
};

export interface WorldHorizonHandle {
  group: THREE.Group;
  setTownFullLoaded: (townId: OpenWorldTownId, loaded: boolean) => void;
  setInOpenWorld: (inOpenWorld: boolean) => void;
  update: (t: number, lamps: number, fogHex?: string) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorldHorizonSystem(
  mats: WorldMaterialPack,
  toonKit: ToonKit,
): WorldHorizonHandle {
  const group = new THREE.Group();
  group.name = 'KaigoPassContinuingHorizonAndLODs';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedSigns: ShopSignBundle[] = [];
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const rand = seededRand(20261210);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const B = WORLD_PLAYABLE_BOUNDS; // minX:-350, maxX:350, minZ:-75, maxZ:420
  const EXT = 1650; // Horizon extension distance past each playable edge (1.65 km!)

  // ==========================================================================
  // 1. NON-OVERLAPPING OUTER CONTINUING LAND & OCEAN APRONS (Zero Z-Fighting!)
  // ==========================================================================
  const outerLandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#466A4E',
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const outerMountainSoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3B5747',
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const oceanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1E5B88',
      roughness: 0.28,
      metalness: 0.14,
      emissive: '#0B243B',
      emissiveIntensity: 0.25,
    }),
  );
  const riverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2A769B',
      roughness: 0.25,
      metalness: 0.1,
      emissive: '#0D2D42',
      emissiveIntensity: 0.2,
    }),
  );
  const hillNearMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3E624A',
      roughness: 0.94,
    }),
  );
  const hillMidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3C5464',
      roughness: 0.95,
    }),
  );
  const hillFarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4E607A',
      roughness: 0.98,
    }),
  );
  const beaconAmberMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFAA2A',
      toneMapped: false,
    }),
  );
  const lighthouseBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFF2B8',
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );

  // North Continuing Foothills Floor (z: -75 - EXT .. -75.2, full span X)
  const northApron = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(B.maxX - B.minX + EXT * 2, EXT)),
    outerMountainSoilMat,
  );
  northApron.rotation.x = -Math.PI / 2;
  northApron.position.set(0, -0.22, B.minZ - EXT * 0.5 - 0.1);
  northApron.raycast = () => {};
  group.add(northApron);

  // East Continuing Kyoto Bay / Seto Ocean (x: 350.1 .. 350 + EXT, z: -75 .. 420 + EXT)
  const eastOcean = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(EXT, B.maxZ - B.minZ + EXT)),
    oceanMat,
  );
  eastOcean.rotation.x = -Math.PI / 2;
  eastOcean.position.set(B.maxX + EXT * 0.5 + 0.1, OW_Y.WATER_SURFACE - 0.12, (B.minZ + B.maxZ + EXT) * 0.5);
  eastOcean.raycast = () => {};
  group.add(eastOcean);

  // West Continuing Katsura River Canyon (x: -440 .. -350.1, z: -75 .. 420 + EXT)
  const westRiver = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(90, B.maxZ - B.minZ + EXT)),
    riverMat,
  );
  westRiver.rotation.x = -Math.PI / 2;
  westRiver.position.set(B.minX - 45.1, OW_Y.WATER_SURFACE - 0.15, (B.minZ + B.maxZ + EXT) * 0.5);
  westRiver.raycast = () => {};
  group.add(westRiver);

  // West Far Bank Countryside (x: -350 - EXT .. -440, z: -75 .. 420 + EXT)
  const westCountryside = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(EXT - 90, B.maxZ - B.minZ + EXT)),
    outerLandMat,
  );
  westCountryside.rotation.x = -Math.PI / 2;
  westCountryside.position.set(B.minX - 90 - (EXT - 90) * 0.5, -0.18, (B.minZ + B.maxZ + EXT) * 0.5);
  westCountryside.raycast = () => {};
  group.add(westCountryside);

  // South Continuing Coastal Plain & Urban Horizon (x: -350 .. 350, z: 420.1 .. 420 + EXT)
  const southPlain = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(B.maxX - B.minX, EXT)),
    outerLandMat,
  );
  southPlain.rotation.x = -Math.PI / 2;
  southPlain.position.set(0, -0.22, B.maxZ + EXT * 0.5 + 0.1);
  southPlain.raycast = () => {};
  group.add(southPlain);

  // ==========================================================================
  // 2. DIEGETIC PHYSICAL PERIMETER BARRIERS ALONG ALL 4 PLAYABLE EDGES
  // ==========================================================================
  const barrierVox = new VoxelBuilder();
  const barrierGlowVox = new VoxelBuilder();

  // --- A. NORTH EDGE (z = -75): Stone Retaining Wall + Timber National Forest Trail Fence ---
  for (let x = B.minX; x <= B.maxX; x += 20) {
    // Low granite base curb + dark cedar posts + double horizontal rails
    barrierVox.box(x, 0.25, B.minZ - 0.2, 20.0, 0.5, 0.7, '#686E78');
    barrierVox.box(x - 10, 0.95, B.minZ - 0.2, 0.28, 1.55, 0.28, KYOTO.woodDark);
    barrierVox.box(x, 1.32, B.minZ - 0.2, 20.0, 0.16, 0.14, KYOTO.wood);
    barrierVox.box(x, 0.85, B.minZ - 0.2, 20.0, 0.14, 0.12, KYOTO.wood);
  }
  // Trailhead warning signboards along North edge
  for (const sx of [-240, -115, 0, 115, 240]) {
    barrierVox.box(sx - 1.5, 1.3, B.minZ - 0.4, 0.22, 2.6, 0.22, KYOTO.vermilion);
    barrierVox.box(sx + 1.5, 1.3, B.minZ - 0.4, 0.22, 2.6, 0.22, KYOTO.vermilion);
    const sign = createShopSignCanvas({
      titleJp: '国有林・立入禁止',
      titleMy: 'တောင်တန်းသဘာဝထိန်းသိမ်းရေး',
      titleEn: 'PROTECTED MOUNTAIN FOREST',
      accentHex: '#28C295',
      style: 'wood',
    });
    ownedSigns.push(sign);
    const sMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 1.25)), sign.material);
    sMesh.position.set(sx, 2.05, B.minZ - 0.24);
    group.add(sMesh);
  }

  // --- B. EAST EDGE (x = +350): Kyoto Bay Granite Seawall + Harbor Promenade Railing + Tetrapods ---
  for (let z = B.minZ; z <= B.maxZ; z += 22) {
    barrierVox.box(B.maxX + 0.5, -0.1, z, 1.6, 1.3, 22.0, '#78808C');
    barrierVox.box(B.maxX + 0.2, 0.88, z - 11, 0.22, 1.2, 0.22, '#3D4756');
    barrierVox.box(B.maxX + 0.2, 1.32, z, 0.14, 0.12, 22.0, '#D4DCE6');
    barrierVox.box(B.maxX + 0.2, 0.86, z, 0.1, 0.08, 22.0, '#8FA2B8');
    // Maritime mooring bollards every 44m
    if (Math.round(z) % 44 === 0) {
      barrierVox.cyl(B.maxX - 0.55, 0.0, 0.58, z, 0.24, '#2E3542', 8);
      barrierVox.cyl(B.maxX - 0.55, 0.42, 0.52, z, 0.27, '#F0B44C', 8);
    }
    // Concrete shoreline wave-breaker blocks right outside the seawall
    barrierVox.box(B.maxX + 3.2, -0.12, z - 4, 2.4, 1.2, 2.4, '#8A929C', 0.4);
    barrierVox.box(B.maxX + 5.2, -0.22, z + 5, 2.1, 1.0, 2.1, '#7D8590', -0.5);
  }
  for (const sz of [10, 145, 290]) {
    const sign = createShopSignCanvas({
      titleJp: '京都湾プロムナード',
      titleMy: 'ကျိုတိုပင်လယ်အော် ကမ်းခြေ',
      titleEn: 'KYOTO BAY SEAWALL',
      accentHex: '#4FA8D8',
      style: 'corporate',
    });
    ownedSigns.push(sign);
    const sMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 1.2)), sign.material);
    sMesh.position.set(B.maxX - 0.05, 2.1, sz);
    sMesh.rotation.y = -Math.PI / 2;
    group.add(sMesh);
    barrierVox.box(B.maxX + 0.1, 1.2, sz - 1.5, 0.18, 2.4, 0.18, '#3D4756');
    barrierVox.box(B.maxX + 0.1, 1.2, sz + 1.5, 0.18, 2.4, 0.18, '#3D4756');
  }

  // Iconic Red-and-White Harbor Lighthouse right past East Seawall (x = 368, z = 42)
  const lhX = B.maxX + 18;
  const lhZ = 42;
  barrierVox.cyl(lhX, -1.0, 2.4, lhZ, 6.2, '#6E7682', 12, 7.2); // rocky breakwater base
  barrierVox.cyl(lhX, 2.4, 7.2, lhZ, 3.0, '#F4F1EA', 14, 3.4);
  barrierVox.cyl(lhX, 7.2, 12.0, lhZ, 2.6, '#D94338', 14, 3.0);
  barrierVox.cyl(lhX, 12.0, 16.8, lhZ, 2.2, '#F4F1EA', 14, 2.6);
  barrierVox.cyl(lhX, 16.8, 21.0, lhZ, 1.9, '#D94338', 14, 2.2);
  barrierVox.cyl(lhX, 21.0, 22.0, lhZ, 2.7, '#2A303C', 14, 2.4); // gallery deck
  barrierGlowVox.cyl(lhX, 22.0, 24.4, lhZ, 1.65, '#FFF2B8', 12); // lantern room
  barrierVox.cyl(lhX, 24.4, 26.8, lhZ, 0.25, '#C83B32', 12, 2.1); // red dome cap

  const lighthouseBeamGroup = new THREE.Group();
  lighthouseBeamGroup.position.set(lhX, 23.2, lhZ);
  const beamConeGeo = trackGeo(new THREE.ConeGeometry(8.5, 68, 12, 1, true));
  const beam1 = new THREE.Mesh(beamConeGeo, lighthouseBeamMat);
  beam1.rotation.z = Math.PI / 2;
  beam1.position.x = 34;
  const beam2 = new THREE.Mesh(beamConeGeo, lighthouseBeamMat);
  beam2.rotation.z = -Math.PI / 2;
  beam2.position.x = -34;
  lighthouseBeamGroup.add(beam1, beam2);
  group.add(lighthouseBeamGroup);

  // --- C. WEST EDGE (x = -350): Katsura River Gorge Stone Parapet & Bamboo Overlook Railing ---
  for (let z = B.minZ; z <= B.maxZ; z += 22) {
    barrierVox.box(B.minX - 0.55, -0.1, z, 1.5, 1.45, 22.0, '#72757C'); // stone river retaining wall
    barrierVox.box(B.minX - 0.2, 0.95, z - 11, 0.34, 1.15, 0.34, '#8A8D94'); // stone pillars
    barrierVox.box(B.minX - 0.2, 1.25, z, 0.16, 0.16, 22.0, '#6E8F4E'); // bamboo top rail
    barrierVox.box(B.minX - 0.2, 0.88, z, 0.12, 0.12, 22.0, '#5A783F'); // bamboo mid rail
  }
  for (const sz of [65, 210, 345]) {
    const sign = createShopSignCanvas({
      titleJp: '桂川渓谷・展望台',
      titleMy: 'ခဆုရာ မြစ်ချောက်ရှုခင်း',
      titleEn: 'KATSURA RIVER GORGE',
      accentHex: '#E6A84C',
      style: 'wood',
    });
    ownedSigns.push(sign);
    const sMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 1.2)), sign.material);
    sMesh.position.set(B.minX + 0.08, 2.05, sz);
    sMesh.rotation.y = Math.PI / 2;
    group.add(sMesh);
    barrierVox.box(B.minX - 0.08, 1.2, sz - 1.5, 0.18, 2.4, 0.18, KYOTO.woodDark);
    barrierVox.box(B.minX - 0.08, 1.2, sz + 1.5, 0.18, 2.4, 0.18, KYOTO.woodDark);
  }

  // --- D. SOUTH EDGE (z = +420): Kyoto-Osaka Expressway Striped Barriers, Toll Plaza & Gantry ---
  const blinkingBeacons: THREE.Mesh[] = [];
  const beaconGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.45, 0.45));
  for (let x = B.minX; x <= B.maxX; x += 20) {
    barrierVox.box(x, 0.45, B.maxZ + 0.3, 20.0, 0.9, 0.7, '#9AA2AE'); // Jersey barrier
    // Yellow/black striped top rail
    barrierVox.box(x - 5, 1.02, B.maxZ + 0.3, 5.0, 0.26, 0.34, '#F0B44C');
    barrierVox.box(x + 5, 1.02, B.maxZ + 0.3, 5.0, 0.26, 0.34, '#242834');
    // Orange traffic cones every 20m
    barrierVox.cyl(x, 0.0, 0.72, B.maxZ - 0.85, 0.08, '#F25C2E', 8, 0.26);
    if (Math.abs(x) % 60 === 0) {
      const bMesh = new THREE.Mesh(beaconGeo, beaconAmberMat);
      bMesh.position.set(x, 1.48, B.maxZ + 0.3);
      group.add(bMesh);
      blinkingBeacons.push(bMesh);
    }
  }
  // Dramatic Overhead Japanese Expressway Gantry & Tollgate Plaza at x = 0, z = 421
  for (const gx of [-15, 15]) {
    barrierVox.box(gx, 4.6, B.maxZ + 1.5, 0.9, 9.2, 0.9, '#6C7582');
  }
  barrierVox.box(0, 8.6, B.maxZ + 1.5, 32.0, 0.85, 0.85, '#788290');
  const gantrySign = createShopSignCanvas({
    titleJp: '京阪高速道路・歩行者進入禁止',
    titleMy: 'ကျိုတို-အိုဆာကာ အမြန်လမ်းမကြီး (လမ်းလျှောက်ခွင့်မရှိ)',
    titleEn: 'OSAKA EXPRESSWAY — NO PEDESTRIANS',
    accentHex: '#28C295',
    style: 'corporate',
  });
  ownedSigns.push(gantrySign);
  const gantryBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16.0, 3.2)), gantrySign.material);
  gantryBoard.position.set(0, 8.6, B.maxZ + 0.98);
  gantryBoard.rotation.y = Math.PI;
  group.add(gantryBoard);

  // ==========================================================================
  // 3. CONTINUING WORLD LANDSCAPE BEYOND ALL 4 EDGES (1.6km Panorama!)
  // ==========================================================================
  const vistaVox = new VoxelBuilder();
  const vistaGlowVox = new VoxelBuilder();

  // 3A. CONTINUING NORTHERN JAPANESE ALPS & GRAND MT. FUJI (visible in Open World!)
  const openWorldFujiGroup = new THREE.Group();
  const fujiProfile: THREE.Vector2[] = [];
  const fH = 265;
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const r = 24 + 410 * Math.pow(1 - t, 2.15) + 32 * Math.pow(1 - t, 4.2);
    fujiProfile.push(new THREE.Vector2(r, t * fH));
  }
  fujiProfile.push(new THREE.Vector2(10, fH - 4), new THREE.Vector2(0.1, fH - 6));
  const fujiGeo = trackGeo(new THREE.LatheGeometry(fujiProfile, 40));
  const fujiSlopeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#45547A', roughness: 0.96, metalness: 0 }),
  );
  const fujiSnowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#EEF4FA', roughness: 0.85, metalness: 0 }),
  );
  const fujiMesh = new THREE.Mesh(fujiGeo, fujiSlopeMat);
  fujiMesh.position.set(40, -2, -1080);
  fujiMesh.raycast = () => {};
  openWorldFujiGroup.add(fujiMesh);
  // Concave snow cap LatheGeometry hugging Mt. Fuji's exact upper silhouette (zero overhang, zero z-fighting!)
  const fujiRadiusAt = (t: number) => 24 + 410 * Math.pow(1 - t, 2.15) + 32 * Math.pow(1 - t, 4.2);
  const snowProfile: THREE.Vector2[] = [
    new THREE.Vector2(fujiRadiusAt(0.605) - 0.6, 0.605 * fH),
  ];
  for (let i = 0; i <= 10; i += 1) {
    const t = 0.62 + (i / 10) * 0.38;
    snowProfile.push(new THREE.Vector2(fujiRadiusAt(t) + 2.4, t * fH + (i === 10 ? 1.2 : 0)));
  }
  snowProfile.push(new THREE.Vector2(11.0, fH - 2.4), new THREE.Vector2(0.1, fH - 4.4));
  const snowCap = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(snowProfile, 40)),
    fujiSnowMat,
  );
  snowCap.position.set(40, -2, -1080);
  snowCap.raycast = () => {};
  openWorldFujiGroup.add(snowCap);
  group.add(openWorldFujiGroup);

  // Layered Mountain Ranges wrapping North, Northwest & Far West (never blocking Town 0 close-up!)
  const mtnGeo = trackGeo(new THREE.ConeGeometry(1, 1, 7));
  const mtnSpecs: Array<[number, number, number, number, number]> = [
    // Near North foothills (z: -180..-340)
    [-420, -220, 140, 68, 0],
    [-230, -210, 130, 58, 0],
    [-70, -245, 115, 46, 0],
    [130, -230, 125, 52, 0],
    [300, -220, 135, 62, 0],
    [490, -250, 150, 64, 0],
    // Mid Japanese Alps (z: -480..-720)
    [-850, -520, 260, 135, 1],
    [-520, -560, 240, 145, 1],
    [-220, -610, 230, 128, 1],
    [220, -580, 250, 140, 1],
    [560, -540, 245, 132, 1],
    [880, -500, 260, 118, 1],
    // Far Western Mountains behind rice valley (x: -950..-1450)
    [-1080, -220, 280, 140, 2],
    [-1120, 90, 270, 132, 2],
    [-1060, 380, 290, 148, 2],
    [-1150, 700, 310, 155, 2],
    // Far Southern Coastal Headlands (z: 1050..1350)
    [-680, 1180, 260, 110, 2],
    [-240, 1260, 240, 95, 2],
    [380, 1220, 250, 105, 2],
  ];
  const mtnMats = [hillNearMat, hillMidMat, hillFarMat];
  for (const [mx, mz, rad, h, tier] of mtnSpecs) {
    const m = new THREE.Mesh(mtnGeo, mtnMats[tier]);
    m.position.set(mx, h * 0.42 - 4, mz);
    m.scale.set(rad, h, rad * 0.85);
    m.rotation.y = (mx * 0.01 + mz * 0.02) % Math.PI;
    m.raycast = () => {};
    group.add(m);
  }

  // Continuing North Mountain Winding Road + Distant Shrine Roof + Pine Groves
  vistaVox.box(-140, -0.1, -155, 9.0, 0.2, 160, '#494E58', 0.14);
  vistaVox.box(145, -0.1, -165, 8.5, 0.2, 170, '#494E58', -0.18);

  // 3B. CONTINUING EAST KYOTO BAY: Offshore Islands, Sea Torii, Suspension Bridge & Boats
  const islandSpecs: Array<[number, number, number, number, boolean]> = [
    [540, 85, 58, 24, true],
    [760, 260, 86, 36, false],
    [620, -45, 52, 20, false],
    [980, 120, 110, 48, false],
    [820, 490, 92, 38, false],
  ];
  for (const [ix, iz, r, h, hasTorii] of islandSpecs) {
    const isl = new THREE.Mesh(mtnGeo, hillNearMat);
    isl.position.set(ix, h * 0.34 - 2, iz);
    isl.scale.set(r, h, r * 0.78);
    isl.raycast = () => {};
    group.add(isl);
    if (hasTorii) {
      // Famous Miyajima-style Floating Crimson Sea Torii on the near bay!
      const tx = ix - r * 0.92;
      const tz = iz;
      vistaVox.cyl(tx, -0.5, 11.5, tz - 4.5, 0.55, '#D43F34', 8);
      vistaVox.cyl(tx, -0.5, 11.5, tz + 4.5, 0.55, '#D43F34', 8);
      vistaVox.box(tx, 10.6, tz, 1.2, 1.1, 14.5, '#D43F34');
      vistaVox.box(tx, 11.6, tz, 1.5, 0.9, 16.0, '#2B2F3B');
      vistaVox.box(tx, 8.6, tz, 0.85, 0.75, 12.2, '#D43F34');
    }
  }

  // Grand Distant Akashi-Style Suspension Bridge spanning Kyoto Bay (x = 720, z: -260..680)
  const brX = 720;
  vistaVox.box(brX, 24.0, 210, 9.5, 2.2, 920, '#8E98A6'); // bridge deck
  for (const tz of [-120, 210, 540]) {
    // Tall steel suspension towers
    vistaVox.box(brX - 5.2, 42, tz, 2.4, 84, 2.4, '#CBD4E0');
    vistaVox.box(brX + 5.2, 42, tz, 2.4, 84, 2.4, '#CBD4E0');
    vistaVox.box(brX, 76, tz, 12.0, 2.2, 2.0, '#CBD4E0');
    vistaVox.box(brX, 52, tz, 12.0, 1.8, 1.8, '#CBD4E0');
    vistaGlowVox.box(brX, 85.2, tz, 2.0, 1.6, 2.0, '#FF5C4D'); // aviation beacons!
  }
  for (let bz = -200; bz <= 620; bz += 32) {
    vistaGlowVox.box(brX - 4.2, 26.2, bz, 0.7, 0.7, 0.7, '#FFE29E');
  }

  // Animated Drifting Harbor Ferries & Fishing Boats on Kyoto Bay
  const harborBoats: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; speed: number; range: number; phase: number }> = [];
  for (let i = 0; i < 6; i += 1) {
    const bGroup = new THREE.Group();
    const hull = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.5, 2.2, 16.0)),
      trackMat(new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#EAECE8' : '#2C4D72', roughness: 0.7 })),
    );
    hull.position.y = 0.7;
    const cabin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.0, 3.2, 7.2)),
      mats.whiteTrim,
    );
    cabin.position.set(0, 3.0, -1.0);
    const navLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.8, 0.8, 0.8)), beaconAmberMat);
    navLight.position.set(0, 5.0, -1.0);
    bGroup.add(hull, cabin, navLight);
    const bx = 435 + i * 48;
    const bz = -20 + i * 78;
    bGroup.position.set(bx, OW_Y.WATER_SURFACE, bz);
    group.add(bGroup);
    harborBoats.push({ mesh: bGroup, baseX: bx, baseZ: bz, speed: 2.8 + i * 0.45, range: 95 + i * 18, phase: i * 1.4 });
  }

  // 3C. CONTINUING WEST KATSURA VALLEY: Rice Paddies, Farmhouses, Rail Bridge & Power Pylons
  for (let rx = -840; rx <= -465; rx += 54) {
    for (let rz = -40; rz <= 440; rz += 62) {
      const paddyHex = (Math.abs(rx + rz) % 3 === 0) ? '#5D8C48' : (Math.abs(rx) % 2 === 0 ? '#4D7D44' : '#6A9450');
      vistaVox.box(rx, -0.02, rz, 48, 0.25, 54, paddyHex);
      // Thin water irrigation channel border
      vistaVox.box(rx, 0.04, rz + 28, 48, 0.14, 2.2, '#3C7E98');
    }
  }
  // Distant Japanese Rural Farmhouses across the river
  for (let i = 0; i < 18; i += 1) {
    const fx = -485 - (i % 4) * 95 + (rand() - 0.5) * 24;
    const fz = -20 + Math.floor(i / 4) * 105 + (rand() - 0.5) * 24;
    vistaVox.box(fx, 2.8, fz, 11, 5.6, 8.5, '#E4DAC8');
    vistaVox.box(fx, 6.8, fz, 13.5, 2.8, 10.5, i % 2 === 0 ? '#364156' : '#7C3E35');
    vistaGlowVox.box(fx + 5.6, 2.6, fz, 0.3, 1.6, 3.6, '#FFE099');
  }
  // Western Rural Steel Railway Bridge crossing Katsura River at z = 250
  vistaVox.box(-395, 6.2, 250, 96, 1.8, 7.5, '#596370');
  for (let bx = -432; bx <= -360; bx += 18) {
    vistaVox.box(bx, 9.6, 246.8, 0.7, 6.5, 0.7, '#C44536');
    vistaVox.box(bx, 9.6, 253.2, 0.7, 6.5, 0.7, '#C44536');
  }
  vistaVox.box(-395, 12.6, 246.8, 92, 0.8, 0.8, '#C44536');
  vistaVox.box(-395, 12.6, 253.2, 92, 0.8, 0.8, '#C44536');

  // 3D. CONTINUING SOUTH KYOTO-OSAKA EXPRESSWAY, DISTANT METROPOLIS & WIND TURBINES
  // 4-Lane Continuing Elevated Expressway running straight South from z = 420 to z = 1480!
  vistaVox.box(0, 0.15, 950, 28, 0.5, 1060, '#3C404C');
  vistaVox.box(0, 0.45, 950, 1.4, 0.5, 1060, '#E8C050'); // highway median
  // Continuing Elevated Shinkansen Concrete Viaduct parallel to expressway (x = -46)
  vistaVox.box(-46, 8.4, 920, 10.5, 2.0, 1000, '#9EA6B2');
  for (let pz = 445; pz <= 1380; pz += 38) {
    vistaVox.box(-46, 4.0, pz, 3.4, 8.0, 3.4, '#8A929E');
    vistaGlowVox.box(-14, 6.4, pz, 0.8, 0.8, 0.8, '#FFE5A8');
    vistaGlowVox.box(14, 6.4, pz, 0.8, 0.8, 0.8, '#FFE5A8');
  }
  // Distant Osaka-Kyoto Horizon Skyline Towers South (z = 560..980)
  for (let i = 0; i < 34; i += 1) {
    const sx = -380 + ((i * 79) % 760);
    if (Math.abs(sx) < 38) continue;
    const sz = 520 + (i % 5) * 95 + (rand() - 0.5) * 30;
    const sw = 18 + (i % 4) * 7;
    const sh = 24 + (i % 6) * 14;
    const sd = 18 + (i % 3) * 6;
    const col = i % 3 === 0 ? '#55667E' : i % 3 === 1 ? '#6A768C' : '#4B5870';
    vistaVox.box(sx, sh * 0.5, sz, sw, sh, sd, col);
    vistaGlowVox.box(sx, sh * 0.65, sz - sd * 0.51, sw * 0.62, sh * 0.42, 0.4, '#FFDFA0');
    if (sh > 65) {
      vistaGlowVox.box(sx, sh + 1.4, sz, 1.6, 1.6, 1.6, '#FF5448');
    }
  }

  // Spinning Coastal Wind Turbines on the Southern-Eastern Headlands!
  const turbineBlades: THREE.Group[] = [];
  const bladeGeo = trackGeo(new THREE.BoxGeometry(1.4, 18.0, 0.45));
  for (const [wx, wz] of [[240, 560], [310, 620], [-230, 590], [-305, 660]]) {
    vistaVox.cyl(wx, 0, 44, wz, 1.2, '#EEF2F6', 8, 2.2);
    const hub = new THREE.Group();
    hub.position.set(wx, 44, wz - 1.5);
    for (let b = 0; b < 3; b += 1) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (b / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, mats.whiteTrim);
      blade.position.y = 9.0;
      bladeWrap.add(blade);
      hub.add(bladeWrap);
    }
    group.add(hub);
    turbineBlades.push(hub);
  }

  // Instanced Exterior Cedar Pine Clusters dotting North Foothills & West Valley (fast 2 draw calls!)
  const extTreeCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 160; i += 1) {
    const x = -620 + rand() * 1240;
    const z = -95 - rand() * 220;
    // Leave clean opening right in front of Town 0's northern Mt. Fuji view (-45..45, z > -150)
    if (Math.abs(x) < 46 && z > -155) continue;
    extTreeCoords.push([x, z, 2.2 + rand() * 2.8]);
  }
  for (let i = 0; i < 90; i += 1) {
    const x = -465 - rand() * 340;
    const z = -60 + rand() * 540;
    extTreeCoords.push([x, z, 2.0 + rand() * 2.4]);
  }
  const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.55, 3.2, 5));
  const pineConeGeo = trackGeo(new THREE.ConeGeometry(2.4, 7.6, 6));
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, mats.yakisugiWood, extTreeCoords.length);
  const pineCrowns = new THREE.InstancedMesh(pineConeGeo, mats.foliageGreen, extTreeCoords.length);
  extTreeCoords.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 1.5 * sc, tz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.4 * sc, tz);
    dummy.scale.set(sc, sc * 1.12, sc);
    dummy.updateMatrix();
    pineCrowns.setMatrixAt(i, dummy.matrix);
    cTmp.set(i % 4 === 0 ? '#2E593F' : i % 4 === 1 ? '#3A6B4A' : i % 4 === 2 ? '#4A744B' : '#C95A52');
    pineCrowns.setColorAt(i, cTmp);
  });
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineCrowns.instanceMatrix.needsUpdate = true;
  if (pineCrowns.instanceColor) pineCrowns.instanceColor.needsUpdate = true;
  pineTrunks.raycast = () => {};
  pineCrowns.raycast = () => {};
  group.add(pineTrunks, pineCrowns);

  const barrierMesh = barrierVox.mesh(toonKit, { outline: false });
  barrierMesh.receiveShadow = true;
  barrierMesh.castShadow = false;
  trackGeo(barrierMesh.geometry);
  group.add(barrierMesh);

  const barrierGlowMesh = barrierGlowVox.mesh(toonKit, { outline: false, unlit: true });
  trackGeo(barrierGlowMesh.geometry);
  group.add(barrierGlowMesh);

  const vistaMesh = vistaVox.mesh(toonKit, { outline: false });
  vistaMesh.raycast = () => {};
  trackGeo(vistaMesh.geometry);
  group.add(vistaMesh);

  const vistaGlowMesh = vistaGlowVox.mesh(toonKit, { outline: false, unlit: true });
  vistaGlowMesh.raycast = () => {};
  trackGeo(vistaGlowMesh.geometry);
  group.add(vistaGlowMesh);

  // ==========================================================================
  // 4. DISTANT TOWN SKYLINE PROXY LODs (Always Visible When Full Chunk Unloaded!)
  // ==========================================================================
  const townLodGroups = new Map<OpenWorldTownId, THREE.Group>();

  const buildTownProxy = (
    townId: OpenWorldTownId,
    fn: (vox: VoxelBuilder, glow: VoxelBuilder) => void,
  ) => {
    const g = new THREE.Group();
    g.name = `TownProxyLOD_${townId}`;
    const v = new VoxelBuilder();
    const gl = new VoxelBuilder();
    fn(v, gl);
    const m = v.mesh(toonKit, { outline: false });
    m.raycast = () => {};
    trackGeo(m.geometry);
    g.add(m);
    const gm = gl.mesh(toonKit, { outline: false, unlit: true });
    gm.raycast = () => {};
    trackGeo(gm.geometry);
    g.add(gm);
    group.add(g);
    townLodGroups.set(townId, g);
  };

  // Town 1 Proxy LOD: Meadow, Kamo River Ribbon, Grand Bridge, Roof Clusters & Sakura Canopy
  buildTownProxy('town1', (v, gl) => {
    v.box(0, -0.1, 78, 120, 0.14, 115, '#4A6E50');
    v.box(-41, -0.1, -27, 38, 0.14, 96, '#4D7352');
    v.box(41, -0.1, -27, 38, 0.14, 96, '#4D7352');
    v.box(0, -0.1, -48, 44, 0.14, 53, '#387C9C'); // Mirror Lake
    v.box(0, 0.0, 62, 118, 0.16, 12, '#2B7DA1'); // Kamo Canal
    v.box(0, 1.0, 62, 9.5, 1.2, 16, '#C44536'); // Central Bridge
    for (const [bx, bz, bh, col] of [
      [-17, 35, 9.5, '#E4DAC8'], [17, 35, 5.2, '#EEF2EE'],
      [-45, 35, 7.0, '#E4D6C0'], [45, 35, 6.8, '#DFD2BD'],
      [-17, 92, 7.6, '#E8D4BA'], [17, 92, 8.0, '#EDF2F0'],
      [-45, 92, 7.4, '#E5DAC6'], [20, 121, 5.5, '#E8E0D2'],
      [-42, -26, 6.2, '#E8D8C4'], [42, -26, 6.5, '#DFD3BE'],
    ] as const) {
      v.box(bx, bh * 0.5, bz, 12.5, bh, 10.5, col);
      v.box(bx, bh + 1.1, bz, 14.0, 2.0, 12.0, '#363E56');
      gl.box(bx, bh * 0.55, bz + 5.4, 5.2, 2.2, 0.3, '#FFE299');
    }
    for (const [sx, sz] of [[-28, 52], [28, 52], [-36, -12], [36, -12], [-10, 74], [10, 74]]) {
      v.box(sx, 4.2, sz, 7.5, 4.5, 7.5, '#F4A6C2');
    }
  });

  // Town 2 Proxy LOD: Neon Ramen Alley + Giant Illuminated Harbour Ferris Wheel!
  buildTownProxy('town2', (v, gl) => {
    v.box(206, -0.1, 30, 288, 0.14, 211, '#3C4450');
    // Core Neon Ramen towers
    for (const [bx, bz, bh, neon] of [
      [92, 62, 10.5, '#FF6848'], [120, 62, 12.0, '#FFD060'], [150, 62, 9.5, '#FF5C8A'],
      [96, 98, 10.0, '#36D4B0'], [134, 98, 11.5, '#FF7A48'], [210, 56, 13.0, '#FF6655'],
      [260, 76, 11.0, '#44C8E8'], [185, -18, 9.5, '#F0B44C'],
    ] as const) {
      v.box(bx, bh * 0.5, bz, 14, bh, 11, '#2E3444');
      v.box(bx, bh + 1.2, bz, 15.5, 2.2, 12.5, '#6B2F34');
      gl.box(bx, bh * 0.62, bz + 5.7, 3.6, bh * 0.55, 0.4, neon);
    }
    // Giant Harbour Ferris Wheel Silhouette at (298, 76)
    v.box(298, 14, 72, 3.0, 28, 3.0, '#D4DCE8', 0.25);
    v.box(298, 14, 80, 3.0, 28, 3.0, '#D4DCE8', -0.25);
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      const fy = 28 + Math.sin(a) * 20;
      const fz = 76 + Math.cos(a) * 20;
      gl.box(298, fy, fz, 2.6, 2.8, 2.8, k % 2 === 0 ? '#FF6B78' : '#64E6D2');
    }
  });

  // Town 3 Proxy LOD: 3F Nursing Home, Glass Botanical Dome, Onsen & Rice Terraces
  buildTownProxy('town3', (v, gl) => {
    v.box(-206, -0.1, 91, 288, 0.14, 333, '#4E7250');
    // 3F Nursing Home silhouette
    v.box(-118, 7.5, 62, 26, 15, 16, '#F0ECE4');
    v.box(-118, 16.0, 62, 28, 2.4, 18, '#3B5E78');
    gl.box(-118, 8.0, 70.3, 18, 6.0, 0.4, '#FFE6A8');
    // Botanical Glass Conservatory Dome (South Campus)
    v.cyl(-215, 0, 14, 198, 16, '#84C6D8', 12, 19);
    gl.cyl(-215, 4, 11, 198, 14, '#A8F0D8', 10);
    // Onsen Pavilion & Rice Paddies
    v.box(-265, 5.2, 68, 18, 10, 14, '#DFD2BC');
    v.box(-265, 11.4, 68, 21, 2.8, 17, '#7C3E34');
    v.box(-260, 0.2, 12, 95, 0.4, 52, '#5F8F48');
  });

  // Town 4 Proxy LOD: 6-Story KYOTO GRAND HQ + Twin South Financial Skyscrapers + Shinkansen Viaduct
  // Crisp multi-floor glass-and-spandrel towers (no sky-colored single cutouts!)
  buildTownProxy('town4', (v, gl) => {
    v.box(-145, -0.1, 279, 410, 0.14, 282, '#434A58');
    // KYOTO GRAND HQ (x=0, z=182)
    v.box(0, 16, 182, 24, 32, 18, '#3B4F6E');
    v.box(0, 32.8, 182, 25.2, 1.4, 19.2, '#2B3952');
    for (let fl = 0; fl < 6; fl += 1) {
      const fy = 4.5 + fl * 4.6;
      gl.box(0, fy, 172.7, 19.2, 2.0, 0.4, fl % 2 === 0 ? '#FFE6A8' : '#7BC4E6');
    }
    gl.box(0, 34.4, 182, 14, 1.8, 2.8, '#F0B44C');
    // South Twin Financial High-Rises (z = 328)
    for (const tx of [-38, 38]) {
      v.box(tx, 22, 328, 22, 44, 20, '#364A68');
      v.box(tx, 44.8, 328, 23.2, 1.6, 21.2, '#27364F');
      v.box(tx, 47.5, 328, 12.0, 4.0, 10.0, '#445B7D');
      for (let fl = 0; fl < 8; fl += 1) {
        const fy = 5.0 + fl * 4.8;
        gl.box(tx, fy, 317.7, 17.5, 1.9, 0.4, fl % 3 === 0 ? '#FFE29E' : '#7FC2E4');
      }
      gl.box(tx, 50.4, 328, 2.6, 2.0, 2.6, '#FF5C4D');
    }
    // Elevated Shinkansen Viaduct across South Metropolis
    v.box(-90, 9.0, 294, 310, 2.4, 11, '#A4ACB8');
  });

  // Town 5 Proxy LOD: Stepped Mountain Terraces + Majestic 5-Story Boss Pagoda + Waterfall Canyon
  buildTownProxy('town5', (v, gl) => {
    v.box(206, -0.1, 279, 288, 0.14, 282, '#3D6145');
    // Stepped Mountain Mass
    v.box(156, 4.2, 214, 130, 8.4, 96, '#3D6244');
    v.box(176, 6.2, 214, 54, 4.2, 84, '#446A48');
    // Iconic 5-Story Crimson & Gold Pagoda crowning the mountain (x = 166, z = 200)
    const px = 166;
    const pz = 200;
    const baseY = OW_Y.TERRACE_3;
    for (let fl = 0; fl < 5; fl += 1) {
      const sz = 11.5 - fl * 1.4;
      const fy = baseY + fl * 4.4;
      v.box(px, fy + 2.0, pz, sz * 0.72, 3.8, sz * 0.72, '#D24236');
      v.box(px, fy + 4.1, pz, sz * 1.18, 1.0, sz * 1.18, '#2C3244');
      gl.box(px, fy + 2.0, pz - sz * 0.37, sz * 0.4, 1.6, 0.3, '#FFE08A');
    }
    gl.cyl(px, baseY + 22.0, baseY + 30.0, pz, 0.45, '#F0B44C', 8, 0.9); // Golden Sorin Spire!
    // Waterfall turquoise ribbon on East Bamboo Gorge (x = 248, z = 206)
    gl.box(248, 8.0, 206, 9.5, 16.0, 2.2, '#78D6F0');
    v.box(282, 4.5, 206, 68, 10, 86, '#3A7248'); // Bamboo forest canopy mass
  });

  // Hide OpenWorld Mt. Fuji & far pine silhouettes when inside Town 0 so Town 0's miniature Fuji stays 100% pure!
  openWorldFujiGroup.visible = false;
  pineTrunks.visible = false;
  pineCrowns.visible = false;

  const setTownFullLoaded = (townId: OpenWorldTownId, loaded: boolean) => {
    const lod = townLodGroups.get(townId);
    if (lod) {
      lod.visible = !loaded;
    }
  };

  const setInOpenWorld = (inOpenWorld: boolean) => {
    openWorldFujiGroup.visible = inOpenWorld;
    pineTrunks.visible = inOpenWorld;
    pineCrowns.visible = inOpenWorld;
  };

  let lastFogHex = '';
  let lastLampBucket = -1;

  const update = (t: number, lamps: number, fogHex?: string) => {
    const clampedLamps = Math.max(0, Math.min(1, lamps));

    // Rotate Coastal Lighthouse Beam smoothly
    lighthouseBeamGroup.rotation.y = t * 0.55;
    lighthouseBeamMat.opacity = 0.12 + clampedLamps * 0.3;

    // Blink Expressway Tollgate Amber Beacons (only mutate color when state flips!)
    const blinkOn = Math.sin(t * 4.6) > 0;
    const lampBucket = Math.round(clampedLamps * 20) + (blinkOn ? 100 : 0);
    if (lampBucket !== lastLampBucket) {
      lastLampBucket = lampBucket;
      beaconAmberMat.color.set(blinkOn ? '#FFB833' : '#6A3F10');
      oceanMat.emissiveIntensity = 0.14 + clampedLamps * 0.25;
      fujiSlopeMat.color.set(clampedLamps > 0.6 ? '#2C2A4C' : '#45547A');
    }

    // Spin Coastal Wind Turbine Blades
    for (let i = 0; i < turbineBlades.length; i += 1) {
      turbineBlades[i].rotation.z = -t * (0.95 + i * 0.08);
    }

    // Drift Harbor Ferries gently across Kyoto Bay
    for (const b of harborBoats) {
      b.mesh.position.z = b.baseZ + Math.sin(t * 0.045 * b.speed + b.phase) * b.range;
      b.mesh.position.y = OW_Y.WATER_SURFACE + Math.sin(t * 1.4 + b.phase) * 0.18;
      const dir = Math.cos(t * 0.045 * b.speed + b.phase) >= 0 ? 0 : Math.PI;
      b.mesh.rotation.y = dir;
    }

    // Gently tint far mountain ridge ONLY when fogHex actually changes (zero per-frame overhead!)
    if (fogHex && fogHex !== lastFogHex) {
      lastFogHex = fogHex;
      cTmp.set(fogHex);
      hillFarMat.color.set('#4E607A').lerp(cTmp, 0.45);
      hillMidMat.color.set('#3C5464').lerp(cTmp, 0.24);
    }
  };

  const dispose = () => {
    for (const s of ownedSigns) s.dispose();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return {
    group,
    setTownFullLoaded,
    setInOpenWorld,
    update,
    dispose,
  };
}
