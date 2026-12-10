// PRO Town 4 Expansion & Hyper-Detail Pack — South Kyoto Grand Metropolis, Live Shinkansen & Business Park!
// Expands Town 4 from (x: -61..61, z: 137..258) -> (x: -61..61, z: 137..420) + (x: -350..-61, z: 258..420)!
// Features:
// 1) Core Downtown micro-details (sidewalk vending machines, postbox, bike rack, rooftop HVAC units).
// 2) Elevated Shinkansen Bullet-Train Viaduct (z = 294, y = 8.4m) with LIVE ANIMATED 5-CAR N700S SHINKANSEN!
// 3) Twin 42m Illuminated Glass Financial Skyscrapers, Urban Sky-Garden Reflecting Plaza & Expressway Approach!
// 4) South-West Shinkansen Maintenance Yard, Solar-Roofed Modern Logistics Hub, Shipping Containers & Civic Park!
// 5) 2 Interactive Discovery Stamp Pedestals (Shinkansen Plaza + Solar Logistics Park).
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero Z-Fighting.

import * as THREE from 'three';
import { VoxelBuilder, type ToonKit } from '../../components/kaigoVoxel';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import { OW_Y, type ColliderBox } from '../worldTypes';
import {
  addScaledUvSlab,
  createAnimatedShinkansen,
  createCruisingKeiVehicle,
  mountTownDiscoveryLandmarks,
  stampBenchAndPlanter,
  stampBikeRack,
  stampCrosswalk,
  stampKyotoLampPost,
  stampOverheadWire,
  stampPostbox,
  stampRooftopACUnit,
  stampScenicTree,
  stampStreetBannerPole,
  stampUtilityPole,
  stampVendingMachine,
} from '../detailKit';
import type { TownExpansionHandle } from './town1Expansion';

export function mountTown4Expansion(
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

  const addSlab = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    topY: number,
    mat: THREE.Material,
    thickness = 0,
    uvScale = 0.16,
  ) => addScaledUvSlab(group, ownedGeos, minX, maxX, minZ, maxZ, topY, mat, thickness, uvScale);

  // ==========================================================================
  // 1. CORE TOWN 4 HYPER-DETAIL STREET CRAFT (strictly ON existing sidewalks!)
  // ==========================================================================
  for (const [vx, vz, rot, col] of [
    [-20.5, 158.6, 0, '#3D86C4'],
    [14.5, 158.6, 0, '#D9443A'],
    [-10.2, 191.5, Math.PI, '#28C295'],
    [10.2, 191.5, Math.PI, '#F0B44C'],
  ] as const) {
    stampVendingMachine(vox, glow, vx, OW_Y.SIDEWALK, vz, rot, col);
    colliders.push({ type: 'circle', x: vx, z: vz, r: 0.72 });
  }
  stampPostbox(vox, 11.5, OW_Y.SIDEWALK, 171.2);
  stampBikeRack(vox, -22.2, OW_Y.SIDEWALK, 206.0, Math.PI * 0.5);
  colliders.push({ type: 'box', minX: -23.0, maxX: -21.4, minZ: 204.3, maxZ: 207.7 });

  // Rooftop HVAC & Chiller Units on core Downtown buildings
  stampRooftopACUnit(vox, -28.0, 6.8, 149.0, 0, 1.25);
  stampRooftopACUnit(vox, 26.0, 10.6, 179.0, 0, 1.15);
  stampRooftopACUnit(vox, -32.0, 7.2, 214.0, Math.PI, 1.1);

  // South Metropolis Corporate Gateway Gantry spanning x = -11..11 at z = 257.8!
  vox.box(-11.2, 3.1, 257.8, 0.75, 6.2, 0.75, '#26344C');
  vox.box(11.2, 3.1, 257.8, 0.75, 6.2, 0.75, '#26344C');
  vox.box(0, 6.0, 257.8, 23.6, 0.65, 0.8, '#26344C');
  glow.box(0, 5.55, 257.8, 18.0, 0.14, 0.2, '#7AB8FF');
  const southArchSign = createShopSignCanvas({
    titleJp: '新幹線プラザ・京都南都心',
    titleMy: 'ရှင်ကန်ဆန် ရင်ပြင်နှင့် တောင်ပိုင်းမြို့သစ်',
    titleEn: 'SHINKANSEN METROPOLIS & SOLAR HUB',
    accentHex: '#6C8CE8',
    style: 'corporate',
  });
  ownedSigns.push(southArchSign);
  const saBoard = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.6), southArchSign.material);
  ownedGeos.push(saBoard.geometry);
  saBoard.position.set(0, 6.1, 257.32);
  saBoard.rotation.y = Math.PI;
  group.add(saBoard);
  const saBoardBack = saBoard.clone();
  saBoardBack.position.z = 258.28;
  saBoardBack.rotation.y = 0;
  group.add(saBoardBack);

  // ==========================================================================
  // 2. NON-OVERLAPPING SOUTH & SOUTH-WEST METROPOLIS GROUND & DISJOINT AVENUES
  //    Edge-to-edge flush with Town 4 Core (-61..61, z=258), Town 3 (-350..-61, z=258) & Town 5 (x=61)!
  // ==========================================================================
  addSlab(-61.0, 61.0, 258.0, 420.0, OW_Y.BASE_MEADOW, mats.sidewalkTile, 0, 0.14);
  addSlab(-350.0, -61.0, 258.0, 420.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);

  // Strictly Disjoint 4-Lane South Boulevard & E-W Metropolis Avenue (ZERO overlapping OW_Y.ROAD_BED!)
  // 2A. Grand 4-Lane South Expressway Approach Boulevard (x: -10..10)
  addSlab(-10.0, 10.0, 258.0, 324.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(-10.0, 10.0, 324.0, 334.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18); // Main Intersection Box
  addSlab(-10.0, 10.0, 334.0, 420.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);

  // 2B. East-West Metropolis & Business Park Avenue (z: 324..334 — reaches x=61.0 to connect into Town 5 South Zen Garden!)
  addSlab(-338.0, -219.0, 324.0, 334.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(-219.0, -211.0, 324.0, 334.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18); // SW Junction Box
  addSlab(-211.0, -10.0, 324.0, 334.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(10.0, 61.0, 324.0, 334.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);

  // 2C. North-South Connector from Town 3 South Campus (x: -219..-211, z: 258..324 — ZERO overlap with Logistics Hub!)
  addSlab(-219.0, -211.0, 258.0, 324.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);

  // Yellow median dashes & Crisp White Zebra Crosswalks at BOTH major Metropolis Intersections!
  for (let mz = 264; mz <= 414; mz += 10) {
    if (mz > 319 && mz < 339) continue;
    vox.box(0, OW_Y.ROAD_MARKING, mz, 0.32, 0.014, 5.2, '#F0B44C');
  }
  for (let mx = -332; mx <= 56; mx += 10) {
    if (Math.abs(mx) < 15 || Math.abs(mx + 215) < 9) continue;
    vox.box(mx, OW_Y.ROAD_MARKING, 329.0, 4.8, 0.014, 0.28, '#F0B44C');
  }
  stampCrosswalk(vox, 0, 322.2, 18.0, 2.0, 'z');
  stampCrosswalk(vox, 0, 335.8, 18.0, 2.0, 'z');
  stampCrosswalk(vox, -11.8, 329.0, 8.8, 2.0, 'x');
  stampCrosswalk(vox, 11.8, 329.0, 8.8, 2.0, 'x');
  stampCrosswalk(vox, -215.0, 322.2, 7.2, 1.8, 'z');

  // Utility poles + overhead wires & modern boulevard lamps lining the Metropolis Avenue
  const avePoles = [-310, -256, -168, -110, -48, 48];
  for (let i = 0; i < avePoles.length; i += 1) {
    stampUtilityPole(vox, glow, avePoles[i], -0.04, 336.4, Math.PI);
    colliders.push({ type: 'circle', x: avePoles[i], z: 336.4, r: 0.34 });
    if (i > 0 && Math.abs(avePoles[i] - avePoles[i - 1]) < 75) {
      stampOverheadWire(vox, avePoles[i - 1], 6.72, 336.4, avePoles[i], 6.72, 336.4, 0.5);
    }
  }
  for (const lz of [272, 308, 348, 384, 408]) {
    stampKyotoLampPost(vox, glow, -11.5, -0.04, lz, 'modern');
    stampKyotoLampPost(vox, glow, 11.5, -0.04, lz, 'modern');
  }
  for (const [bx, bz, col] of [
    [-11.8, 266, '#6C8CE8'], [11.8, 266, '#28C295'], [-11.8, 342, '#F0B44C'], [11.8, 342, '#6C8CE8'],
  ] as const) {
    stampStreetBannerPole(vox, glow, bx, -0.04, bz, col, bx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
  }

  // Two Live Cruising Kyoto Taxis along South Metropolis Avenue!
  const kyotoTaxi1 = createCruisingKeiVehicle(group, toonKit, {
    axis: 'x',
    fixedCoord: 329,
    minCoord: -310,
    maxCoord: 48,
    y: OW_Y.ROAD_BED,
    speed: 9.2,
    phase: 20,
    bodyHex: '#2C3444',
    isTaxi: true,
  });
  const kyotoTaxi2 = createCruisingKeiVehicle(group, toonKit, {
    axis: 'z',
    fixedCoord: 0,
    minCoord: 268,
    maxCoord: 406,
    y: OW_Y.ROAD_BED,
    speed: 8.6,
    phase: 55,
    bodyHex: '#E8A838',
    isTaxi: true,
  });

  // ==========================================================================
  // 3. ELEVATED SHINKANSEN BULLET-TRAIN VIADUCT & LIVE N700S TRAIN (z = 294!)
  // ==========================================================================
  const vY = 8.4;
  vox.box(-145, vY, 294, 408, 1.8, 10.8, '#9DA6B4');
  vox.box(-145, vY + 1.35, 288.8, 408, 1.1, 0.55, '#BAC2CE');
  vox.box(-145, vY + 1.35, 299.2, 408, 1.1, 0.55, '#BAC2CE');
  // Massive Concrete Bridge Piers & Overhead Catenary Steel Portals (leaving road crossings wide open!)
  for (let px = -336; px <= 54; px += 30) {
    if (Math.abs(px) < 16 || Math.abs(px + 215) < 12) continue;
    vox.box(px, vY * 0.5, 294, 3.2, vY, 4.2, '#868F9C');
    colliders.push({ type: 'box', minX: px - 1.8, maxX: px + 1.8, minZ: 291.7, maxZ: 296.3 });
    vox.box(px, vY + 4.4, 289.2, 0.35, 6.2, 0.35, '#525C6B');
    vox.box(px, vY + 4.4, 298.8, 0.35, 6.2, 0.35, '#525C6B');
    vox.box(px, vY + 7.2, 294, 0.35, 0.35, 10.0, '#525C6B');
  }
  const shinkansen = createAnimatedShinkansen(group, toonKit, {
    z: 294,
    y: vY + 0.9,
    minX: -310,
    maxX: 25,
  });

  // ==========================================================================
  // 4. TWIN 42m ILLUMINATED FINANCIAL SKYSCRAPERS & SKY-GARDEN PLAZA
  // ==========================================================================
  for (const [tx, titleJp, titleMy, accent] of [
    [-38, '京都ファイナンス館', 'ကျိုတို ဘဏ္ဍာရေးမျှော်စင် (အနောက်)', '#6C8CE8'],
    [38, '関西グローバルタワー', 'ကန်ဆိုင်း ဂလိုဘယ်မျှော်စင် (အရှေ့)', '#28C295'],
  ] as const) {
    vox.box(tx, 21.0, 368, 26, 42, 22, '#2F3F5C');
    vox.box(tx, 43.2, 368, 20, 2.4, 16, '#233048');
    stampRooftopACUnit(vox, tx - 5.5, 44.4, 368, 0, 1.6);
    stampRooftopACUnit(vox, tx + 5.5, 44.4, 368, 0, 1.6);
    for (let fl = 0; fl < 9; fl += 1) {
      const wy = 5.5 + fl * 4.0;
      glow.box(tx, wy, 356.8, 20, 1.5, 0.25, '#9BD8FF');
      glow.box(tx, wy, 379.2, 20, 1.5, 0.25, '#9BD8FF');
      glow.box(tx - 13.15, wy, 368, 0.25, 1.5, 16, '#9BD8FF');
      glow.box(tx + 13.15, wy, 368, 0.25, 1.5, 16, '#9BD8FF');
    }
    glow.box(tx, 45.2, 368, 3.2, 2.0, 3.2, '#FF5C4D');
    const sign = createShopSignCanvas({
      titleJp,
      titleMy,
      titleEn: 'KYOTO GRAND METROPOLIS',
      accentHex: accent,
      style: 'corporate',
    });
    ownedSigns.push(sign);
    const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 2.4), sign.material);
    ownedGeos.push(sMesh.geometry);
    sMesh.position.set(tx, 6.2, 356.6);
    sMesh.rotation.y = Math.PI;
    group.add(sMesh);
    colliders.push({ type: 'box', minX: tx - 13.4, maxX: tx + 13.4, minZ: 356.8, maxZ: 379.2 });
  }

  // Urban Sky-Garden Reflecting Pools & Viewing Promenade (leaves x = 10.5..15.2 wide open for Shinkansen Stamp!)
  addSlab(-24.0, -10.2, 304.0, 322.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.14, 0.24);
  addSlab(10.2, 24.0, 304.0, 322.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.14, 0.24);
  // Framed stone reflecting basins with shimmering water cleanly at y = 0.28 above 0.14 plaza
  vox.box(-19.0, 0.24, 313.0, 8.2, 0.24, 12.6, '#626C7A');
  addSlab(-22.6, -15.4, 307.2, 318.8, 0.28, mats.water, 0, 0.2);
  vox.box(19.0, 0.24, 313.0, 8.2, 0.24, 12.6, '#626C7A');
  addSlab(15.4, 22.6, 307.2, 318.8, 0.28, mats.water, 0, 0.2);
  colliders.push(
    { type: 'box', minX: -23.1, maxX: -14.9, minZ: 306.7, maxZ: 319.3 },
    { type: 'box', minX: 14.9, maxX: 23.1, minZ: 306.7, maxZ: 319.3 },
  );
  stampBenchAndPlanter(vox, -17, OW_Y.SIDEWALK, 320.6, 0);
  stampBenchAndPlanter(vox, 17, OW_Y.SIDEWALK, 320.6, 0);

  // ==========================================================================
  // 5. SOUTH-WEST SHINKANSEN DEPOT, SOLAR LOGISTICS HUB & RIVERFRONT CIVIC PARK
  // ==========================================================================
  // 5A. Solar-Roofed SSW Modern Food & Robotics Logistics Hub (concrete apron flush to Metropolis Ave at z=334.2!)
  addSlab(-254.0, -112.0, 334.2, 410.0, OW_Y.SIDEWALK, mats.concrete, 0.14, 0.16);
  vox.box(-182, 5.2, 378, 62, 10.4, 28, '#DCE2EA');
  for (let sx = -204; sx <= -160; sx += 11) {
    vox.box(sx, 11.1, 372, 9.2, 0.35, 9.5, '#1D4276');
    vox.box(sx, 11.1, 384, 9.2, 0.35, 9.5, '#1D4276');
  }
  glow.box(-182, 7.6, 363.8, 38, 1.8, 0.25, '#8AE8DC');
  const logiSign = createShopSignCanvas({
    titleJp: 'ソーラー食品物流ハブ • 5S',
    titleMy: 'နေရောင်ခြည်စွမ်းအင် စက်မှုပို့ဆောင်ရေးဗဟို',
    titleEn: 'SOLAR LOGISTICS & 5S HUB',
    accentHex: '#38B6A8',
    style: 'corporate',
  });
  ownedSigns.push(logiSign);
  const lBoard = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.2), logiSign.material);
  ownedGeos.push(lBoard.geometry);
  lBoard.position.set(-182, 5.2, 363.65);
  lBoard.rotation.y = Math.PI;
  group.add(lBoard);
  colliders.push({ type: 'box', minX: -213.5, maxX: -150.5, minZ: 363.8, maxZ: 392.2 });

  // Colorful Stacked Maritime & Rail Shipping Containers beside the Logistics Hub!
  const containerCols = ['#D94B38', '#2882B8', '#28A882', '#E08A38', '#4F6AB8'];
  for (let i = 0; i < 10; i += 1) {
    const cx = -132 + (i % 2) * 14;
    const cz = 352 + Math.floor(i / 2) * 10;
    vox.box(cx, 1.6, cz, 11.0, 3.2, 4.2, containerCols[i % containerCols.length]);
    if (i % 3 === 0) {
      vox.box(cx, 4.8, cz, 11.0, 3.2, 4.2, containerCols[(i + 2) % containerCols.length]);
    }
    colliders.push({ type: 'box', minX: cx - 5.7, maxX: cx + 5.7, minZ: cz - 2.3, maxZ: cz + 2.3 });
  }

  // 5B. Shinkansen Maintenance Yard Shed (x: -175..-95, z: 264..284)
  vox.box(-135, 4.6, 274, 56, 9.2, 14, '#566275');
  vox.box(-135, 9.6, 274, 58, 1.0, 15.5, '#3E4858');
  glow.box(-135, 5.2, 266.8, 42, 1.4, 0.25, '#FFE8A6');
  stampRooftopACUnit(vox, -152, 10.1, 274, 0, 1.35);
  stampRooftopACUnit(vox, -118, 10.1, 274, 0, 1.35);
  colliders.push({ type: 'box', minX: -163.5, maxX: -106.5, minZ: 266.8, maxZ: 281.2 });

  // 5C. Katsura Riverfront Civic Park (x: -342..-268, z: 342..406)
  addSlab(-342.0, -268.0, 342.0, 406.0, OW_Y.SIDEWALK, mats.zenGravel, 0.12, 0.22);
  for (let i = 0; i < 26; i += 1) {
    const tx = -336 + (i % 4) * 20;
    const tz = 268 + Math.floor(i / 4) * 22;
    if (tz > 284 && tz < 306) continue;
    if (tz > 320 && tz < 338) continue;
    stampScenicTree(vox, tx, -0.04, tz, i % 3 === 0 ? 'sakura' : 'pine', 1.25);
  }
  for (const [bx, bz] of [[-340, 314], [-340, 356], [-340, 392], [-284, 346], [-284, 386]] as const) {
    stampBenchAndPlanter(vox, bx, bz > 340 ? OW_Y.SIDEWALK : -0.04, bz, Math.PI * 0.5);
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
  const landmarks = mountTownDiscoveryLandmarks('town4', group, mats, colliders);

  return {
    update(t: number, lamps: number) {
      shinkansen.update(t, lamps);
      kyotoTaxi1.update(t, lamps);
      kyotoTaxi2.update(t, lamps);
      landmarks.update(t, lamps);
    },
    dispose() {
      shinkansen.dispose();
      kyotoTaxi1.dispose();
      kyotoTaxi2.dispose();
      landmarks.dispose();
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
