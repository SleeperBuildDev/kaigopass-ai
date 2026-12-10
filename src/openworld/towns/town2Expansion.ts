// PRO Town 2 Expansion & Hyper-Detail Pack — East Neon Harbor Wharf & North Matsuri Festival!
// Expands Town 2 from (x: 61..176, z: 21..137) -> (x: 61..350, z: -75..137) (~4.6x larger!).
// Features:
// 1) Core Neon Ramen Alley street craft (grounded utility poles, vending alleys, bike racks, rooftop AC units).
// 2) East Neon Harbor Wharf (x: 176..350, z: 21..137): GIANT ROTATING KYOTO BAY FERRIS WHEEL on pier boardwalk,
//    Tsukiji-style Seafood Night Market Hall, Recessed Floating Lantern Canal & Crimson Bridge, Harbor Arcade!
// 3) North Summer Matsuri & Lighthouse Park (x: 61..350, z: -75..21): Taiko Drum Yagura Stage,
//    Festival Game Booths, Overhead Paper Lantern Canopy, Seaside Pine Park & Lighthouse Overlook Deck!
// 4) 2 Interactive Discovery Stamp Pedestals (Ferris Pier + Matsuri Lighthouse Overlook).
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero Z-Fighting.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, type ToonKit } from '../../components/kaigoVoxel';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import { OW_Y, type ColliderBox } from '../worldTypes';
import {
  addScaledUvSlab,
  createCruisingKeiVehicle,
  createGiantFerrisWheel,
  mountTownDiscoveryLandmarks,
  stampBenchAndPlanter,
  stampBikeRack,
  stampCrosswalk,
  stampKyotoLampPost,
  stampLanternString,
  stampOverheadWire,
  stampPostbox,
  stampRooftopACUnit,
  stampScenicTree,
  stampStreetBannerPole,
  stampUtilityPole,
  stampVendingMachine,
  stampYataiStall,
} from '../detailKit';
import type { TownExpansionHandle } from './town1Expansion';

export function mountTown2Expansion(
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
  // 1. CORE TOWN 2 HYPER-DETAIL STREET CRAFT (x: 61..176, z: 21..137)
  //    All placed strictly on existing sidewalks, clear of doors, yatai & roads!
  // ==========================================================================
  const corePoleXs = [76, 100, 138, 154];
  for (let i = 0; i < corePoleXs.length; i += 1) {
    const px = corePoleXs[i];
    stampUtilityPole(vox, glow, px, OW_Y.SIDEWALK, 87.8, 0);
    colliders.push({ type: 'circle', x: px, z: 87.8, r: 0.34 });
    if (i > 0) stampOverheadWire(vox, corePoleXs[i - 1], 6.85, 87.8, px, 6.85, 87.8, 0.5);
  }
  for (const [vx, vz, rot, col] of [
    [82.0, 68.4, 0, '#FF5A48'],
    [100.5, 68.4, 0, '#28C295'],
    [138.5, 68.4, 0, '#F0B44C'],
    [152.5, 87.6, Math.PI, '#4FA8D8'],
  ] as const) {
    stampVendingMachine(vox, glow, vx, OW_Y.SIDEWALK, vz, rot, col);
    colliders.push({ type: 'circle', x: vx, z: vz, r: 0.72 });
  }
  stampPostbox(vox, 74.0, OW_Y.SIDEWALK, 71.5);
  stampBikeRack(vox, 126.5, OW_Y.SIDEWALK, 87.4, Math.PI);
  colliders.push({ type: 'box', minX: 124.8, maxX: 128.2, minZ: 86.6, maxZ: 88.2 });

  // Festive lantern strings over the new East Matsuri Connector Street (x: 154..164, z: 22..72)
  for (const lz of [28, 38, 56, 66]) {
    stampLanternString(vox, glow, 153.8, 4.9, lz, 164.2, 4.9, lz, 5, ['#FF6848', '#FFE299', '#FF5AA8'], 0.45);
    vox.cyl(153.7, 0, 5.05, lz, 0.1, '#2D3444', 6);
    vox.cyl(164.3, 0, 5.05, lz, 0.1, '#2D3444', 6);
  }
  // Street banners & crosswalks welcoming players East to Harbor Wharf (x=176) & North to Matsuri (z=21)!
  stampCrosswalk(vox, 174.5, 78.0, 9.2, 1.5, 'x');
  stampCrosswalk(vox, 159.0, 22.5, 9.2, 1.4, 'z');
  stampCrosswalk(vox, 119.0, 22.5, 9.2, 1.4, 'z');
  stampStreetBannerPole(vox, glow, 174.5, 0, 72.0, '#FF6848', Math.PI);
  stampStreetBannerPole(vox, glow, 174.5, 0, 84.0, '#44D8E8', 0);

  // Live Delivery Kei-Truck cruising cleanly along Main Harbor Boulevard (z = 78, unobstructed!)
  const ramenTruck = createCruisingKeiVehicle(group, toonKit, {
    axis: 'x',
    fixedCoord: 78,
    minCoord: 184,
    maxCoord: 324,
    y: OW_Y.ROAD_BED,
    speed: 7.4,
    phase: 8,
    bodyHex: '#F4DFC8',
  });

  // ==========================================================================
  // 2. NON-OVERLAPPING EXPANSION GROUND SLABS & RECESSED HARBOR CANAL
  //    Edge-to-edge flush with Town 2 Core (x=176, z=21) & Town 1 (x=61) & Town 5 (z=137)!
  // ==========================================================================
  // East Harbor Wharf base split cleanly around Recessed Harbor Canal (x: 248..262)
  addSlab(176.0, 248.0, 21.0, 137.0, OW_Y.BASE_MEADOW, mats.wetCobblestone, 0, 0.18);
  addSlab(262.0, 350.0, 21.0, 137.0, OW_Y.BASE_MEADOW, mats.wetCobblestone, 0, 0.18);
  // North Summer Matsuri & Seaside Park (x: 61..350, z: -75..21.0)
  addSlab(61.0, 350.0, -75.0, 21.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);

  // Strictly Disjoint Road & Seawall Promenade Network (ZERO overlapping OW_Y.ROAD_BED slabs!)
  // Main Harbor Boulevard continuing straight East across the Canal Bridge to Kyoto Bay Seawall!
  addSlab(176.0, 248.0, 73.0, 83.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(248.0, 262.0, 73.0, 83.0, OW_Y.ROAD_BED, mats.cedarWood, 0.24, 0.24); // Crimson Harbor Bridge Deck!
  addSlab(262.0, 332.0, 73.0, 83.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  // Yellow dashed centerline along Harbor Boulevard
  for (let hx = 182; hx <= 242; hx += 6) {
    vox.box(hx, OW_Y.ROAD_MARKING, 78.0, 2.8, 0.014, 0.24, '#F0B44C');
  }
  for (let hx = 268; hx <= 326; hx += 6) {
    vox.box(hx, OW_Y.ROAD_MARKING, 78.0, 2.8, 0.014, 0.24, '#F0B44C');
  }

  // East Kyoto Bay Seawall Promenade (x: 332..350, z: -72..137 — flush right up to x=350 seawall!)
  addSlab(332.0, 350.0, -72.0, 137.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.14, 0.22);

  // Two Open Matsuri Connector Avenues running straight North from Town 2 Core (z: -18..21.0)
  addSlab(154.0, 164.0, -18.0, 21.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);
  addSlab(114.0, 124.0, -18.0, 21.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);

  // Northern Seaside Coastal Avenue (x: 61..332, z: -26..-18 — connects Town 1 NE Market <-> Matsuri <-> Seawall!)
  addSlab(61.0, 332.0, -26.0, -18.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  for (let cx = 68; cx <= 326; cx += 8) {
    vox.box(cx, OW_Y.ROAD_MARKING, -22.0, 3.2, 0.014, 0.22, '#F0B44C');
  }
  stampCrosswalk(vox, 159.0, -16.8, 8.8, 1.4, 'z');
  stampCrosswalk(vox, 119.0, -16.8, 8.8, 1.4, 'z');

  // Grand Welcoming Harbor & Matsuri Neon Archways framing the open passages!
  const buildGatewayArch = (
    cx: number,
    cz: number,
    spanW: number,
    rotY: number,
    titleJp: string,
    titleMy: string,
    accentHex: string,
  ) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const half = spanW * 0.5;
    vox.cyl(cx - half * c, 0, 5.4, cz + half * s, 0.24, KYOTO.vermilion, 8);
    vox.cyl(cx + half * c, 0, 5.4, cz - half * s, 0.24, KYOTO.vermilion, 8);
    vox.box(cx, 5.35, cz, spanW + 1.2, 0.44, 0.48, KYOTO.vermilion, rotY);
    vox.box(cx, 5.75, cz, spanW + 1.8, 0.28, 0.72, '#2B3042', rotY);
    const sign = createShopSignCanvas({
      titleJp,
      titleMy,
      accentHex,
      style: 'neon_horizontal',
    });
    ownedSigns.push(sign);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.2), sign.material);
    ownedGeos.push(sm.geometry);
    sm.position.set(cx + 0.32 * s, 4.7, cz + 0.32 * c);
    sm.rotation.y = rotY;
    group.add(sm);
    const smB = sm.clone();
    smB.position.set(cx - 0.32 * s, 4.7, cz - 0.32 * c);
    smB.rotation.y = rotY + Math.PI;
    group.add(smB);
  };
  buildGatewayArch(176.2, 78.0, 10.6, Math.PI * 0.5, '京都湾ハーバー埠頭', 'ကျိုတိုပင်လယ်အော် ဆိပ်ကမ်း', '#44D8E8');
  buildGatewayArch(159.0, 20.8, 10.4, 0, '京都夏祭り広場', 'ကျိုတို နွေရာသီပွဲတော်', '#FF7058');

  // ==========================================================================
  // 3. EAST NEON HARBOR WHARF (x: 176..350, z: 21..137)
  // ==========================================================================
  // 3A. Recessed Floating Lantern Harbor Canal (x: 248..262, z: 21..137) + Crimson Bridge!
  addSlab(248.0, 262.0, 21.0, 137.0, -1.35, mats.wetCobblestone, 0, 0.14);
  addSlab(248.0, 262.0, 21.0, 137.0, OW_Y.WATER_SURFACE, mats.water, 0, 0.14);
  // Mossy stone canal walls flanking the water
  vox.box(247.65, -0.68, 79.0, 0.72, 1.45, 116.0, '#5E6570');
  vox.box(262.35, -0.68, 79.0, 0.72, 1.45, 116.0, '#5E6570');
  // Crimson Harbor Bridge Railings & Golden Giboshi Finials at z = 73..83
  vox.box(255, 0.58, 72.7, 15.6, 0.96, 0.38, KYOTO.vermilion);
  vox.box(255, 0.58, 83.3, 15.6, 0.96, 0.38, KYOTO.vermilion);
  for (let bx = 248.5; bx <= 261.5; bx += 4.33) {
    vox.box(bx, 1.12, 72.7, 0.32, 0.28, 0.32, KYOTO.gold);
    vox.box(bx, 1.12, 83.3, 0.32, 0.28, 0.32, KYOTO.gold);
  }
  // Floating Glowing Paper Lanterns (Toro Nagashi) on the Harbor Canal!
  for (const lz of [28, 40, 52, 64, 92, 104, 116, 128]) {
    const lx = 255 + Math.sin(lz * 0.4) * 3.4;
    vox.box(lx, OW_Y.WATER_SURFACE + 0.04, lz, 0.86, 0.1, 0.86, KYOTO.woodDark);
    glow.box(lx, OW_Y.WATER_SURFACE + 0.34, lz, 0.62, 0.52, 0.62, '#FFE08A');
  }
  colliders.push(
    { type: 'box', minX: 247.8, maxX: 262.2, minZ: 21.0, maxZ: 72.4 },
    { type: 'box', minX: 247.8, maxX: 262.2, minZ: 83.6, maxZ: 137.0 },
  );

  // 3B. Ferris Pier Boardwalk & GIANT ROTATING KYOTO BAY FERRIS WHEEL (x = 302, z = 51, radius = 22m!)
  //     Positioned north of Harbor Boulevard (z=73..83) so the road & truck stay 100% open!
  addSlab(265.0, 331.8, 24.0, 72.5, OW_Y.SIDEWALK, mats.cedarWood, 0.14, 0.24);
  const ferrisWheel = createGiantFerrisWheel(group, toonKit, 302, OW_Y.SIDEWALK, 51, 22);
  colliders.push({ type: 'box', minX: 294, maxX: 310, minZ: 40, maxZ: 62 });
  // Festive harbor banners & warm pier lamps flanking the Ferris Wheel Pier
  for (const [bx, bz, col] of [
    [270, 71.2, '#FF6B78'], [286, 71.2, '#F0B44C'], [316, 71.2, '#4CE0C6'], [328, 71.2, '#72A8FF'],
  ] as const) {
    stampStreetBannerPole(vox, glow, bx, OW_Y.SIDEWALK, bz, col, 0);
  }
  stampLanternString(vox, glow, 267, 5.2, 68, 293, 5.2, 68, 7, ['#FF6B78', '#FFE299', '#4CE0C6'], 0.65);

  // 3C. Tsukiji-Style Harbor Seafood Night Market Hall (x: 188..242, z: 28..66)
  addSlab(188.0, 242.0, 28.0, 68.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.12, 0.24);
  vox.box(215, 4.2, 46, 44, 8.2, 20, '#2A3346');
  vox.box(215, 9.2, 46, 47, 2.2, 23, '#1E4C7A');
  glow.box(215, 7.6, 56.2, 28, 1.8, 0.3, '#44D8E8');
  glow.box(215, 4.4, 56.2, 34, 2.2, 0.2, '#FFE299');
  stampRooftopACUnit(vox, 200, 10.3, 44, 0, 1.4);
  stampRooftopACUnit(vox, 230, 10.3, 44, 0, 1.4);
  const marketSign = createShopSignCanvas({
    titleJp: '京都湾・海鮮ナイト市場',
    titleMy: 'ကျိုတိုပင်လယ်စာ ညဈေးခန်းမကြီး',
    titleEn: 'KYOTO BAY SEAFOOD NIGHT MARKET',
    accentHex: '#44D8E8',
    style: 'neon_horizontal',
  });
  ownedSigns.push(marketSign);
  const mBoard = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 2.6), marketSign.material);
  ownedGeos.push(mBoard.geometry);
  mBoard.position.set(215, 7.8, 56.45);
  group.add(mBoard);
  colliders.push({ type: 'box', minX: 193, maxX: 237, minZ: 36, maxZ: 56.4 });
  // 5 Seafood & Takoyaki Yatai Stalls lining the front plaza of the Seafood Market
  for (let i = 0; i < 5; i += 1) {
    stampYataiStall(vox, glow, 194 + i * 10.5, OW_Y.SIDEWALK, 62.5, 0, i % 2 === 0 ? '#D94B38' : '#2886B8', '#FF8652');
  }
  stampLanternString(vox, glow, 190, 5.2, 66, 240, 5.2, 66, 10, ['#FF6848', '#FFE08A', '#44D8E8'], 0.65);

  // 3D. South Harbor Neon Arcade Towers & Waterfront Ramen Terraces (x: 188..326, z: 92..128)
  const arcadeTowers: Array<[number, number, number, string, string]> = [
    [202, 108, 14.5, '#FF5C8A', '#2B3046'],
    [226, 108, 11.8, '#FFD24C', '#342B42'],
    [286, 112, 13.5, '#4CE0C6', '#263648'],
    [312, 112, 10.5, '#FF7648', '#3A2E3C'],
  ];
  for (const [ax, az, ah, neon, wall] of arcadeTowers) {
    vox.box(ax, ah * 0.5, az, 16, ah, 14, wall);
    vox.box(ax, ah + 1.0, az, 17.4, 1.8, 15.4, '#242938');
    stampRooftopACUnit(vox, ax - 3.5, ah + 1.9, az + 2.0, 0, 1.15);
    // Glowing vertical Japanese neon sign blades!
    glow.box(ax - 8.3, ah * 0.58, az - 5.2, 0.45, ah * 0.62, 1.8, neon);
    glow.box(ax + 8.3, ah * 0.58, az - 5.2, 0.45, ah * 0.62, 1.8, '#FFE299');
    glow.box(ax, ah * 0.45, az - 7.15, 11.5, ah * 0.45, 0.25, '#FFF0B8');
    colliders.push({ type: 'box', minX: ax - 8.3, maxX: ax + 8.3, minZ: az - 7.3, maxZ: az + 7.3 });
  }

  // Harbor Boulevard Warm Streetlamps lining both sides of East Wharf
  for (const lx of [186, 212, 238, 272, 298, 324]) {
    stampKyotoLampPost(vox, glow, lx, 0, 72.2, 'street');
    stampKyotoLampPost(vox, glow, lx, 0, 83.8, 'street');
  }

  // ==========================================================================
  // 4. NORTH SUMMER MATSURI FESTIVAL GROUNDS & LIGHTHOUSE OVERLOOK (z: -75..21)
  // ==========================================================================
  // 4A. Grand Matsuri Taiko Drum Yagura Stage (strictly north of Coastal Ave z = -26..-18!)
  addSlab(114.0, 208.0, -68.0, -26.2, OW_Y.SIDEWALK, mats.zenGravel, 0.12, 0.22);
  vox.box(158, 2.2, -46, 9.5, 4.4, 9.5, '#C83E34');
  vox.box(158, 4.5, -46, 10.6, 0.35, 10.6, '#F4EFE4');
  for (const [ox, oz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) {
    vox.cyl(158 + ox, 4.5, 8.8, -46 + oz, 0.24, KYOTO.vermilion, 8);
  }
  vox.box(158, 9.2, -46, 11.5, 1.4, 11.5, '#353C56');
  // Giant Taiko Festival Drum atop the Yagura Stage!
  vox.cyl(158, 5.2, 6.8, -46, 1.4, '#8A4826', 12);
  glow.cyl(158, 5.5, 6.5, -46, 1.46, '#FFE6B0', 12);
  colliders.push({ type: 'box', minX: 152.8, maxX: 163.2, minZ: -51.2, maxZ: -40.8 });

  // Radiant Overhead Matsuri Paper Lantern Lines radiating from the Taiko Stage!
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const ang = (spoke / 8) * Math.PI * 2;
    for (let r = 8; r <= 20; r += 4) {
      const lx = 158 + Math.cos(ang) * r;
      const lz = -46 + Math.sin(ang) * r;
      glow.cyl(lx, 6.8 - r * 0.08, 7.5 - r * 0.08, lz, 0.36, spoke % 2 === 0 ? '#FF6648' : '#FFE08A', 8);
    }
  }
  // 8 Festival Booths (Goldfish scooping, Kakigori shaved ice, Yakisoba) ringing the Plaza
  for (let i = 0; i < 4; i += 1) {
    stampYataiStall(vox, glow, 124, OW_Y.SIDEWALK, -60 + i * 9.5, Math.PI * 0.5, i % 2 === 0 ? '#E65C4A' : '#3D86C4');
    stampYataiStall(vox, glow, 194, OW_Y.SIDEWALK, -60 + i * 9.5, -Math.PI * 0.5, i % 2 === 0 ? '#28A882' : '#F0B44C');
  }
  colliders.push(
    { type: 'box', minX: 122, maxX: 126, minZ: -63, maxZ: -28 },
    { type: 'box', minX: 192, maxX: 196, minZ: -63, maxZ: -28 },
  );

  // 4B. Seaside Pine Park & Lighthouse Overlook Terrace (split cleanly around Coastal Ave z = -26..-18!)
  addSlab(268.0, 331.8, -64.0, -26.2, OW_Y.SIDEWALK, mats.cedarWood, 0.14, 0.24);
  addSlab(268.0, 331.8, -17.8, 12.0, OW_Y.SIDEWALK, mats.cedarWood, 0.14, 0.24);
  for (const [bx, bz] of [[282, -10], [308, -10], [336, -34], [336, 20], [336, 56], [336, 98]] as const) {
    stampBenchAndPlanter(vox, bx, OW_Y.SIDEWALK, bz, -Math.PI * 0.5);
  }
  for (const lz of [-54, -26, 4, 38, 92, 124]) {
    stampKyotoLampPost(vox, glow, 344.5, OW_Y.SIDEWALK, lz, 'street');
  }
  for (let i = 0; i < 24; i += 1) {
    const tx = 76 + (i % 6) * 44;
    const tz = i < 12 ? -68 : 8;
    if ((tx > 108 && tx < 130) || (tx > 148 && tx < 170)) continue; // keep both Matsuri avenues open!
    stampScenicTree(vox, tx, -0.04, tz, i % 3 === 0 ? 'sakura' : 'pine', 1.2);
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
  const landmarks = mountTownDiscoveryLandmarks('town2', group, mats, colliders);

  return {
    update(t: number, lamps: number) {
      ferrisWheel.update(t, lamps);
      ramenTruck.update(t, lamps);
      landmarks.update(t, lamps);
    },
    dispose() {
      ferrisWheel.dispose();
      ramenTruck.dispose();
      landmarks.dispose();
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
