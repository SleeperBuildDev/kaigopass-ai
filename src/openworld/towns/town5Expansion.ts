// PRO Town 5 Expansion & Hyper-Detail Pack — Arashiyama Grand Bamboo Gorge, Live Cliff Waterfall & Coastal Observatory!
// Expands Town 5 from (x: 61..176, z: 137..258) -> (x: 61..350, z: 137..420) (~5.9x larger!).
// Strictly follows C0-continuous getTownGroundY('town5', x, z) across EVERY terrace, stair ramp & valley!
// Features:
// 1) East Arashiyama Grand Bamboo Gorge (x: 176..350, z: 137..258): Towering 140-stalk Bamboo Cathedral,
//    CASCADING ANIMATED 16m CLIFF WATERFALL into boulder-rimmed turquoise plunge pool with rising mist,
//    Stepped Granite Mountain Stairs, Arched Vermilion Waterfall Viewing Bridge & Cliffside Matcha Tea Pavilion!
// 2) South Crimson Maple Valley & Coastal Observatory (x: 61..350, z: 258..420):
//    Plateau-matched Zen Raked Moss & Rock Temple Courtyard, Upper Maple Garden, 12-Gate Vermilion Ridge Torii Trail,
//    Elevated Coastal Observatory Deck (flush on coastal shelf x=289..344) overlooking Kyoto Bay & Expressway!
// 3) 2 Interactive Discovery Stamp Pedestals (Waterfall Bridge + Coastal Observatory).
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero Z-Fighting.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, type ToonKit } from '../../components/kaigoVoxel';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import { getTownGroundY, type ColliderBox } from '../worldTypes';
import {
  mountTownDiscoveryLandmarks,
  stampBenchAndPlanter,
  stampKyotoLampPost,
  stampLanternString,
  stampScenicTree,
  stampStreetBannerPole,
} from '../detailKit';
import type { TownExpansionHandle } from './town1Expansion';

export function mountTown5Expansion(
  group: THREE.Group,
  mats: WorldMaterialPack,
  toonKit: ToonKit,
  colliders: ColliderBox[],
): TownExpansionHandle {
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedSigns: ShopSignBundle[] = [];
  const vox = new VoxelBuilder();
  const glow = new VoxelBuilder();
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  // ==========================================================================
  // 1. CONTINUOUS HEIGHT-MATCHED & UV-SCALED TERRAIN MESHES FOR EAST & SOUTH
  //    Sampled directly from getTownGroundY('town5', x, z) - 0.08 (exact match to Town 5 Core!)
  // ==========================================================================
  const buildTerrainPatch = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    segX: number,
    segZ: number,
    mat: THREE.Material,
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    for (let i = 0; i < pos.count; i += 1) {
      const wx = cx + pos.getX(i);
      const wz = cz + pos.getZ(i);
      const gy = getTownGroundY('town5', wx, wz);
      pos.setY(i, gy - 0.08);
      uv.setXY(i, wx * 0.12, wz * 0.12);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    ownedGeos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // East Mountain Gorge Terrain (x: 176..350, z: 137..258 — flush edge-to-edge with Town 5 Core & Town 2!)
  buildTerrainPatch(176.0, 350.0, 137.0, 258.0, 44, 28, mats.mountainGround);
  // South Crimson Maple Valley Terrain (x: 61..350, z: 258..420 — flush edge-to-edge with Town 5 Core & Town 4!)
  buildTerrainPatch(61.0, 350.0, 258.0, 420.0, 56, 34, mats.mountainGround);

  // ==========================================================================
  // 2. EAST ARASHIYAMA GRAND BAMBOO GORGE & ANIMATED 16m CLIFF WATERFALL
  // ==========================================================================
  // Welcoming Vermilion Bamboo Gorge Gateway Torii at (x = 176.4, y = 8.4, z = 211)
  const gateY = getTownGroundY('town5', 176.4, 211.0);
  vox.cyl(176.4, gateY, gateY + 4.8, 207.8, 0.22, KYOTO.vermilion, 8);
  vox.cyl(176.4, gateY, gateY + 4.8, 214.2, 0.22, KYOTO.vermilion, 8);
  vox.box(176.4, gateY + 4.55, 211.0, 0.44, 0.34, 7.6, KYOTO.vermilion);
  vox.box(176.4, gateY + 4.92, 211.0, 0.56, 0.28, 8.2, KYOTO.charred);
  const gorgeSign = createShopSignCanvas({
    titleJp: '嵐山・竹林の滝へ',
    titleMy: 'အာရာရှိယာမ ဝါးတောရေတံခွန်လမ်း',
    titleEn: 'BAMBOO GORGE & WATERFALL',
    accentHex: '#E06060',
    style: 'shrine',
  });
  ownedSigns.push(gorgeSign);
  const gBoard = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), gorgeSign.material);
  ownedGeos.push(gBoard.geometry);
  gBoard.position.set(176.1, gateY + 4.05, 211.0);
  gBoard.rotation.y = -Math.PI / 2;
  group.add(gBoard);

  // Crisp Height-Matched Stepped Stone Mountain Trail descending East from Summit (x=176 -> 338 at z=212)
  // Uses fine 1.25m stone treads on slopes (196..210 & 275..288) so steps hug getTownGroundY with ZERO overhang!
  let px = 176.5;
  while (px <= 338.0) {
    const onSlope = (px >= 195 && px <= 211) || (px >= 274 && px <= 289);
    const stepW = onSlope ? 1.25 : 3.2;
    const py = getTownGroundY('town5', px, 212);
    // Bridge zone (220..244) gets cedar timber planks; rest gets granite stone flags
    const onBridge = px >= 220 && px <= 244;
    const treadCol = onBridge ? KYOTO.wood : '#7D7A72';
    vox.box(px, py - 0.04, 212, stepW + 0.14, 0.16, 5.4, treadCol);
    if (onSlope) {
      vox.box(px, py + 0.42, 209.1, stepW + 0.12, 0.65, 0.28, '#626872');
      vox.box(px, py + 0.42, 214.9, stepW + 0.12, 0.65, 0.28, '#626872');
    }
    px += stepW;
  }
  // Stone toro lamps & lanterns guiding players down the East Gorge Trail
  for (const lx of [184, 195, 212, 250, 274, 290, 314, 334]) {
    const ly = getTownGroundY('town5', lx, 208.4);
    stampKyotoLampPost(vox, glow, lx, ly - 0.04, 208.4, 'toro');
  }

  // Towering Basalt Waterfall Cliff Face rising behind the plunge pool (x = 248, z = 184)
  const canyonY = getTownGroundY('town5', 248, 212); // 4.2m
  vox.box(248, canyonY + 9.0, 184, 34, 20, 14, '#4B525C');
  vox.box(236, canyonY + 13.0, 182, 16, 14, 12, '#3F4650');
  vox.box(260, canyonY + 11.5, 182, 18, 13, 12, '#444C56');
  vox.box(248, canyonY + 19.2, 184, 32, 2.2, 13, '#3D6A46'); // mossy verdant cliff crown!
  colliders.push({ type: 'box', minX: 230, maxX: 266, minZ: 176, maxZ: 192 });

  // Natural Basalt-Rimmed Turquoise Waterfall Plunge Pool (x: 226..270, z: 190..208) + Outflow Stream under Bridge!
  const poolGeo = new THREE.PlaneGeometry(42, 17);
  ownedGeos.push(poolGeo);
  const poolMesh = new THREE.Mesh(poolGeo, mats.water);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.set(248, canyonY + 0.08, 199);
  group.add(poolMesh);
  // Natural mossy river boulders framing the plunge pool rim
  for (let i = 0; i < 20; i += 1) {
    const ang = (i / 20) * Math.PI * 2;
    const rx = 248 + Math.cos(ang) * 21.5;
    const rz = 199 + Math.sin(ang) * 8.8;
    if (rz < 191.5) continue;
    vox.box(rx, canyonY + 0.36, rz, 2.2, 0.85, 1.8, i % 2 === 0 ? '#5C636E' : '#4E5660', ang);
  }
  // Sparkling mountain stream channel flowing south beneath the Vermilion Bridge (z: 207..228)!
  const creekGeo = new THREE.PlaneGeometry(14, 20);
  ownedGeos.push(creekGeo);
  const creekMesh = new THREE.Mesh(creekGeo, mats.water);
  creekMesh.rotation.x = -Math.PI / 2;
  creekMesh.position.set(232, canyonY - 0.06, 217);
  group.add(creekMesh);
  colliders.push({ type: 'box', minX: 227, maxX: 269, minZ: 190.5, maxZ: 207.5 });

  // Live Animated Cascading Cliff Waterfall Sheets + Rising Mist Spray!
  const wfMat = new THREE.MeshBasicMaterial({
    color: '#9BE8FA',
    transparent: true,
    opacity: 0.82,
    toneMapped: false,
  });
  ownedMats.push(wfMat);
  const wfDropGeo = new THREE.BoxGeometry(1.8, 2.6, 0.85);
  ownedGeos.push(wfDropGeo);
  const wfDrops = new THREE.InstancedMesh(wfDropGeo, wfMat, 28);
  wfDrops.raycast = () => {};
  group.add(wfDrops);

  const mistGeo = new THREE.DodecahedronGeometry(1.25, 0);
  const mistMat = new THREE.MeshStandardMaterial({
    color: '#E6F8FF',
    transparent: true,
    opacity: 0.36,
    roughness: 1,
    depthWrite: false,
  });
  ownedGeos.push(mistGeo);
  ownedMats.push(mistMat);
  const wfMist = new THREE.InstancedMesh(mistGeo, mistMat, 12);
  wfMist.raycast = () => {};
  group.add(wfMist);

  // Arched Vermilion Waterfall Viewing Bridge Railings, Finials & Glowing Bridge Lanterns (x: 220..244, z = 212)
  vox.box(232, canyonY + 0.65, 209.2, 24, 0.85, 0.32, KYOTO.vermilion);
  vox.box(232, canyonY + 0.65, 214.8, 24, 0.85, 0.32, KYOTO.vermilion);
  for (let bx = 221; bx <= 243; bx += 5.5) {
    vox.box(bx, canyonY + 1.15, 209.2, 0.34, 0.42, 0.34, KYOTO.gold);
    vox.box(bx, canyonY + 1.15, 214.8, 0.34, 0.42, 0.34, KYOTO.gold);
  }
  glow.box(221, canyonY + 1.55, 209.2, 0.32, 0.38, 0.32, '#FFE299');
  glow.box(243, canyonY + 1.55, 209.2, 0.32, 0.38, 0.32, '#FFE299');
  glow.box(221, canyonY + 1.55, 214.8, 0.32, 0.38, 0.32, '#FFE299');
  glow.box(243, canyonY + 1.55, 214.8, 0.32, 0.38, 0.32, '#FFE299');

  // Cliffside Matcha Tea Sanctuary Pavilion overlooking Kyoto Bay (x = 316, z = 196, flat shelf y = 1.2)
  const teaY = getTownGroundY('town5', 316, 196);
  vox.box(316, teaY + 0.3, 196, 14, 0.6, 12, KYOTO.wood);
  vox.box(316, teaY + 3.0, 196, 11.5, 4.8, 9.5, '#E8DFCF');
  vox.box(316, teaY + 6.2, 196, 14.5, 1.8, 12.2, '#353C56');
  glow.box(316, teaY + 2.8, 200.9, 6.4, 1.8, 0.16, '#FFE4A0');
  stampLanternString(vox, glow, 308, teaY + 4.4, 204, 324, teaY + 4.4, 204, 5, ['#FFE08A', '#FF7A48', '#28C295'], 0.4);
  const teaSign = createShopSignCanvas({
    titleJp: '嵐山・海見茶屋',
    titleMy: 'အာရာရှိယာမ ပင်လယ်ကြည့် လက်ဖက်ရည်ဆောင်',
    titleEn: 'SEAVIEW BAMBOO TEA PAVILION',
    accentHex: '#28C295',
    style: 'shrine',
  });
  ownedSigns.push(teaSign);
  const tBoard = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.5), teaSign.material);
  ownedGeos.push(tBoard.geometry);
  tBoard.position.set(316, teaY + 5.1, 201.05);
  group.add(tBoard);
  colliders.push({ type: 'box', minX: 309, maxX: 323, minZ: 190, maxZ: 202 });

  // Coastal Path linking Seaview Tea Pavilion South along Kyoto Bay to the Coastal Observatory (x = 328, z = 215..324)!
  for (let cz = 216; cz <= 322; cz += 3.0) {
    const cy = getTownGroundY('town5', 328, cz);
    vox.box(328, cy - 0.04, cz, 4.4, 0.16, 3.15, '#7E7A72');
  }

  // Grand Instanced Bamboo Cathedral Forest (130 soaring emerald stalks flanking the East Gorge!)
  const bamStalkGeo = new THREE.CylinderGeometry(0.14, 0.2, 14.5, 6);
  const bamLeafGeo = new THREE.DodecahedronGeometry(1.6, 0);
  ownedGeos.push(bamStalkGeo, bamLeafGeo);
  const bamCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 130; i += 1) {
    const bx = 266 + ((i * 23) % 76);
    const bz = 144 + ((i * 37) % 108);
    if (Math.abs(bz - 212) < 6.5) continue; // keep gorge trail open!
    if (Math.abs(bx - 328) < 5.5 && bz > 208) continue; // keep coastal path open!
    if (Math.hypot(bx - 316, bz - 196) < 11) continue; // keep tea house open!
    bamCoords.push([bx, bz, 0.85 + (i % 5) * 0.14]);
  }
  const bamStalks = new THREE.InstancedMesh(bamStalkGeo, mats.bambooGreen, bamCoords.length);
  const bamLeaves = new THREE.InstancedMesh(bamLeafGeo, mats.foliageGreen, bamCoords.length);
  bamCoords.forEach(([bx, bz, sc], i) => {
    const by = getTownGroundY('town5', bx, bz);
    dummy.position.set(bx, by + 7.2 * sc, bz);
    dummy.rotation.set((i % 3 - 1) * 0.04, i, (i % 2 - 0.5) * 0.04);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    bamStalks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx, by + 13.8 * sc, bz);
    dummy.scale.set(sc * 1.3, sc * 0.75, sc * 1.3);
    dummy.updateMatrix();
    bamLeaves.setMatrixAt(i, dummy.matrix);
    cTmp.set(i % 2 === 0 ? '#4D8C47' : '#65A452');
    bamLeaves.setColorAt(i, cTmp);
  });
  bamStalks.instanceMatrix.needsUpdate = true;
  bamLeaves.instanceMatrix.needsUpdate = true;
  if (bamLeaves.instanceColor) bamLeaves.instanceColor.needsUpdate = true;
  group.add(bamStalks, bamLeaves);

  // ==========================================================================
  // 3. SOUTH CRIMSON MAPLE VALLEY, PLATEAU-MATCHED ZEN GARDENS & OBSERVATORY (z: 258..420)
  // ==========================================================================
  // 3A. South Valley Road Connector from Town 5 Core (x=72, z=258..330) + Town 4 Link (x=61..98, z=329)!
  for (let sz = 259.5; sz <= 329.0; sz += 3.0) {
    const sy = getTownGroundY('town5', 72, sz);
    vox.box(72, sy - 0.04, sz, 5.6, 0.16, 3.15, '#7D7A72');
  }
  for (let sx = 62.5; sx <= 98.0; sx += 2.0) {
    const sy = getTownGroundY('town5', sx, 329);
    vox.box(sx, sy - 0.04, 329, 2.15, 0.16, 6.2, '#7D7A72');
  }

  // 3B. Terrace 2 South Pilgrimage Steps descending from 3 AM Secret Clearing (x=141, z=258..294) to Zen Verandah!
  for (let sz = 259.0; sz <= 293.0; sz += 1.5) {
    const sy = getTownGroundY('town5', 141, sz);
    vox.box(141, sy - 0.04, sz, 5.6, 0.18, 1.65, '#827E76');
    if (sz >= 267 && sz <= 286) {
      vox.box(137.9, sy + 0.4, sz, 0.28, 0.65, 1.6, '#626872');
      vox.box(144.1, sy + 0.4, sz, 0.28, 0.65, 1.6, '#626872');
    }
  }

  // 3C. Lower Zen Raked Moss & Rock Temple Courtyard (x: 97..127, z: 304..358 — 100% FLAT plateau y = 0.672!)
  const zenLowY = getTownGroundY('town5', 112, 331); // constant 0.672 across x: 96..128, z >= 284!
  const zenGeo = new THREE.BoxGeometry(30, 0.24, 54);
  const zenUv = zenGeo.attributes.uv;
  for (let i = 0; i < zenUv.count; i += 1) {
    zenUv.setXY(i, zenUv.getX(i) * 6, zenUv.getY(i) * 10);
  }
  zenUv.needsUpdate = true;
  ownedGeos.push(zenGeo);
  const zenMesh = new THREE.Mesh(zenGeo, mats.zenGravel);
  zenMesh.position.set(112, zenLowY - 0.12, 331); // top flush with zenLowY (0.672)!
  zenMesh.receiveShadow = true;
  group.add(zenMesh);
  // Sculptural Zen Boulders & Moss Islands grounded cleanly on zenLowY
  for (const [rx, rz, rw, rh] of [
    [104, 318, 3.8, 2.2], [118, 336, 4.8, 2.9], [107, 346, 3.4, 1.8], [120, 316, 3.6, 2.0],
  ]) {
    vox.box(rx, zenLowY + 0.16, rz, rw + 2.0, 0.28, rw + 1.8, '#447A46');
    vox.box(rx, zenLowY + rh * 0.5 + 0.15, rz, rw, rh, rw * 0.85, '#626872', rx * 0.04);
    colliders.push({ type: 'circle', x: rx, z: rz, r: rw * 0.55 });
  }
  stampKyotoLampPost(vox, glow, 98.5, zenLowY, 306, 'toro');
  stampKyotoLampPost(vox, glow, 125.5, zenLowY, 306, 'toro');
  stampKyotoLampPost(vox, glow, 98.5, zenLowY, 356, 'toro');
  stampKyotoLampPost(vox, glow, 125.5, zenLowY, 356, 'toro');

  // Wooden Zen Viewing Temple Verandah seated on the flat Terrace-2 shelf (x: 135..149, z: 295..305, y = 1.456!)
  const templeY = getTownGroundY('town5', 142, 300); // constant 1.456 across x: 134..150, z >= 284!
  vox.box(142, templeY + 3.1, 300, 14, 6.2, 10, '#E8DFCF');
  vox.box(142, templeY + 7.1, 300, 17, 2.0, 13, '#333A4E');
  glow.box(142, templeY + 2.9, 305.2, 9.5, 1.8, 0.16, '#FFE4A0');
  colliders.push({ type: 'box', minX: 134.8, maxX: 149.2, minZ: 294.8, maxZ: 305.4 });

  // Upper Maple Zen Viewing Terrace (x: 158..186, z: 318..356 — 100% FLAT plateau y = 2.352!)
  const zenHighY = getTownGroundY('town5', 172, 338); // constant 2.352 across x: 156..196, z >= 284!
  const hiGeo = new THREE.BoxGeometry(28, 0.24, 38);
  ownedGeos.push(hiGeo);
  const hiMesh = new THREE.Mesh(hiGeo, mats.zenGravel);
  hiMesh.position.set(172, zenHighY - 0.12, 338);
  hiMesh.receiveShadow = true;
  group.add(hiMesh);
  stampBenchAndPlanter(vox, 172, zenHighY, 326, 0);

  // Continuous Stepped Stone Ridge Path from Lower Zen Court (x=127) through 12-Gate Torii Trail to Observatory (x=289)!
  for (let sx = 127.5; sx <= 289.0; sx += 1.6) {
    const sy = getTownGroundY('town5', sx, 344);
    vox.box(sx, sy - 0.04, 344, 1.78, 0.16, 4.8, '#7E7A72');
  }

  // 3D. 12-Gate Vermilion Ridge Torii Trail leading East to Coastal Observatory (x = 186..274, z = 344)!
  for (let i = 0; i < 12; i += 1) {
    const tx = 186 + i * 7.8;
    const tz = 344;
    const ty = getTownGroundY('town5', tx, tz);
    vox.cyl(tx, ty - 0.1, ty + 4.4, tz - 2.6, 0.22, KYOTO.vermilion, 8);
    vox.cyl(tx, ty - 0.1, ty + 4.4, tz + 2.6, 0.22, KYOTO.vermilion, 8);
    vox.box(tx, ty + 4.2, tz, 0.4, 0.36, 6.8, KYOTO.vermilion);
    vox.box(tx, ty + 4.55, tz, 0.52, 0.28, 7.4, KYOTO.charred);
    if (i % 3 === 0) {
      glow.cyl(tx, ty + 3.45, ty + 3.95, tz, 0.22, '#FFE08A', 8);
    }
  }

  // 3E. Elevated Wooden Coastal Mountain Observatory Deck (x: 289..344, z: 324..364 — 100% FLAT coastal shelf y = 0.336!)
  const obsY = getTownGroundY('town5', 316, 344); // constant 0.336 across x >= 288, z >= 284!
  const deckGeo = new THREE.BoxGeometry(55, 0.36, 40);
  const deckUv = deckGeo.attributes.uv;
  for (let i = 0; i < deckUv.count; i += 1) {
    deckUv.setXY(i, deckUv.getX(i) * 10, deckUv.getY(i) * 8);
  }
  deckUv.needsUpdate = true;
  ownedGeos.push(deckGeo);
  const deckMesh = new THREE.Mesh(deckGeo, mats.cedarWood);
  deckMesh.position.set(316.5, obsY - 0.18, 344); // top surface EXACTLY flush with obsY (0.336)!
  deckMesh.receiveShadow = true;
  group.add(deckMesh);
  // Cedar Safety Balustrade along North, South & East ocean overlook edges of the Observatory
  vox.box(343.6, obsY + 0.55, 344, 0.22, 1.05, 39.6, KYOTO.woodDark);
  vox.box(316.5, obsY + 0.55, 324.4, 54.4, 0.16, 0.16, KYOTO.woodDark);
  vox.box(316.5, obsY + 0.55, 363.6, 54.4, 0.16, 0.16, KYOTO.woodDark);
  // Panoramic Coin-Operated Sightseeing Telescopes facing Kyoto Bay!
  for (const tz of [334, 344, 354]) {
    vox.cyl(341.2, obsY, obsY + 1.35, tz, 0.12, '#4A5260', 8);
    vox.box(341.5, obsY + 1.45, tz, 0.88, 0.22, 0.22, '#DCE4EE');
  }
  stampBenchAndPlanter(vox, 308, obsY, 332, 0);
  stampBenchAndPlanter(vox, 308, obsY, 356, Math.PI);
  stampKyotoLampPost(vox, glow, 291, obsY, 327, 'toro');
  stampKyotoLampPost(vox, glow, 291, obsY, 361, 'toro');
  stampStreetBannerPole(vox, glow, 291, obsY, 338, '#E06060', Math.PI * 0.5);
  stampStreetBannerPole(vox, glow, 291, obsY, 350, '#F0B44C', Math.PI * 0.5);

  // Crimson Autumn Maples & Sakura Trees blanketing the South Mountain Valley!
  for (let i = 0; i < 42; i += 1) {
    const mx = 68 + (i % 10) * 29;
    const mz = 266 + Math.floor(i / 10) * 38;
    if (mx > 94 && mx < 194 && mz > 292 && mz < 364) continue;
    if (mx > 282 && mz > 320 && mz < 368) continue;
    if (Math.abs(mz - 344) < 7) continue;
    if (Math.abs(mx - 72) < 6 && mz < 334) continue; // keep South Valley Road clear!
    if (Math.abs(mx - 141) < 6 && mz < 296) continue; // keep Terrace 2 South Steps clear!
    if (Math.abs(mx - 328) < 6 && mz < 326) continue; // keep Coastal Path clear!
    const my = getTownGroundY('town5', mx, mz);
    stampScenicTree(vox, mx, my - 0.06, mz, i % 4 === 0 ? 'sakura' : i % 4 === 3 ? 'pine' : 'maple', 1.3);
  }

  const staticMesh = vox.mesh(toonKit, { outline: false });
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  ownedGeos.push(staticMesh.geometry);
  group.add(staticMesh);

  const glowMesh = glow.mesh(toonKit, { outline: false, unlit: true });
  ownedGeos.push(glowMesh.geometry);
  group.add(glowMesh);

  // 2 Interactive Sightseeing Discovery Landmarks!
  const landmarks = mountTownDiscoveryLandmarks('town5', group, mats, colliders);

  return {
    update(t: number, lamps: number) {
      landmarks.update(t, lamps);
      // Animate cascading cliff waterfall droplets plunging down 16m into turquoise pool!
      for (let i = 0; i < 28; i += 1) {
        const col = i % 7;
        const p = ((t * 1.15 + i * 0.14) % 1 + 1) % 1;
        const wx = 242 + col * 2.0 + Math.sin(t * 3 + i) * 0.18;
        const wy = canyonY + 17.5 - p * 17.2;
        const wz = 191.2 + p * p * 2.2;
        dummy.position.set(wx, wy, wz);
        dummy.scale.set(1.0 + p * 0.3, 1.0 + p * 0.8, 1.0);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        wfDrops.setMatrixAt(i, dummy.matrix);
      }
      wfDrops.instanceMatrix.needsUpdate = true;

      // Animate rising turquoise mist clouds at waterfall plunge impact!
      for (let i = 0; i < 12; i += 1) {
        const p = ((t * 0.45 + i / 12) % 1 + 1) % 1;
        dummy.position.set(
          240 + (i % 6) * 3.2 + Math.sin(t + i) * 0.9,
          canyonY + 0.8 + p * 4.2,
          193.5 + p * 3.8,
        );
        dummy.scale.setScalar(0.85 + Math.sin(p * Math.PI) * 1.45);
        dummy.rotation.set(t * 0.6, i, 0);
        dummy.updateMatrix();
        wfMist.setMatrixAt(i, dummy.matrix);
      }
      wfMist.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      landmarks.dispose();
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
