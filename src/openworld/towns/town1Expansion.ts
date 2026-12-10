// Town 1 Expansion & Core Street Hyper-Detail Pack (FREE — Kamo Riverside Extended!)
// Adds:
// 1) Rich Japanese street craft inside Town 1 Core (grounded utility poles + catenary wires, lit vending machines,
//    rooftop AC units, street banners, lantern strings, bike racks, moving white delivery Kei-truck).
// 2) NEW North-West Sakura Lake Park (x: -61..-22, z: -75..20.42): Recessed Yatsuhashi Zigzag Koi Pond & Bridge,
//    Takoyaki & Matcha Yatai Stalls, Vermilion Inari Mini-Shrine, Sakura Study Gazebo & Slide Park.
// 3) NEW North-East Kyoto Morning Market (x: +22..+61, z: -75..20.42): Covered Asaichi Shopping Arcade,
//    Traditional Sento Bathhouse Courtyard with Chimney, Bike Rental Plaza & Community Herb Garden.
// 4) NEW North Mirror Sakura Lake Apron (x: -22..+22, z: -75..-22): Recessed Reflection Lake &
//    Wooden Promenade (keeps Town 0's iconic Mt. Fuji sightline 100% unobstructed!).
// 5) 4 Interactive FREE Sightseeing Discovery Stamp Pedestals!
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero Z-Fighting (OW_Y stack).

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, type ToonKit } from '../../components/kaigoVoxel';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import { OW_Y, type ColliderBox } from '../worldTypes';
import {
  addScaledUvSlab,
  createCruisingKeiVehicle,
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

export interface TownExpansionHandle {
  update: (t: number, lamps: number) => void;
  dispose: () => void;
}

export function mountTown1Expansion(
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
  // 1. CORE TOWN 1 HYPER-DETAIL STREET CRAFT (x: -61..61, z: 20.42..137)
  // ==========================================================================
  // Grounded Utility Poles + Overhead Catenary Wires flanking Grand Boulevard (100% clear of all cross-roads & entrance plazas!)
  const poleZs = [21.0, 42.2, 72.6, 84.5, 102.5, 114.5, 130.5];
  for (const sx of [-7.4, 7.4]) {
    for (let i = 0; i < poleZs.length; i += 1) {
      const pz = poleZs[i];
      stampUtilityPole(vox, glow, sx, -0.06, pz, sx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      colliders.push({ type: 'circle', x: sx, z: pz, r: 0.35 });
      if (i > 0) {
        stampOverheadWire(vox, sx, 6.7, poleZs[i - 1], sx, 6.7, pz, 0.55);
        stampOverheadWire(vox, sx, 6.1, poleZs[i - 1], sx, 6.1, pz, 0.45);
      }
    }
  }

  // Lit Japanese Drink Vending Machines on grounded stone pads beside core Town 1 buildings (clear of avenues!)
  const vendingSpecs: Array<[number, number, number, string]> = [
    [24.6, 37.5, 0, '#D9443A'],
    [26.0, 37.5, 0, '#28A882'],
    [-24.6, 37.5, 0, '#3D86C4'],
    [-24.6, 89.5, Math.PI, '#E07A3A'],
    [24.6, 89.5, Math.PI, '#F0B44C'],
    [27.4, 119.5, Math.PI, '#D9443A'],
  ];
  for (const [vx, vz, rot, col] of vendingSpecs) {
    vox.box(vx, -0.02, vz, 1.38, 0.16, 0.96, '#8A919C', rot);
    stampVendingMachine(vox, glow, vx, 0.06, vz, rot, col);
    colliders.push({ type: 'circle', x: vx, z: vz, r: 0.72 });
  }

  // Grounded Mamachari Bike Racks in pocket nooks beside core Town 1 buildings (100% clear of x=+-30..36!)
  for (const [bx, bz, rot] of [
    [-26.5, 42.2, 0],
    [26.5, 42.2, 0],
    [-26.5, 83.8, Math.PI],
    [26.5, 83.8, Math.PI],
  ] as const) {
    vox.box(bx, -0.02, bz, 3.4, 0.14, 1.55, '#7A818D', rot);
    stampBikeRack(vox, bx, 0.05, bz, rot);
    colliders.push({ type: 'box', minX: bx - 1.7, maxX: bx + 1.7, minZ: bz - 0.8, maxZ: bz + 0.8 });
  }

  // Festive Lantern Strings & District Street Banners lining the two North Park & Market Avenues (z=20.4..44)!
  for (const ax of [-33.0, 33.0]) {
    for (const lz of [23.5, 31.5, 39.5]) {
      stampLanternString(
        vox,
        glow,
        ax - 3.2,
        4.6,
        lz,
        ax + 3.2,
        4.6,
        lz,
        5,
        ax < 0 ? ['#F5A9C4', '#FFE299', '#64D8B4'] : ['#FF7A48', '#FFE299', '#F0B44C'],
        0.42,
      );
      vox.cyl(ax - 3.25, -0.06, 4.75, lz, 0.09, KYOTO.woodDark, 6);
      vox.cyl(ax + 3.25, -0.06, 4.75, lz, 0.09, KYOTO.woodDark, 6);
    }
    stampStreetBannerPole(vox, glow, ax - 3.6, -0.06, 41.5, ax < 0 ? '#28C295' : '#E07A3A', Math.PI * 0.5);
    stampStreetBannerPole(vox, glow, ax + 3.6, -0.06, 41.5, ax < 0 ? '#F0B44C' : '#D94B38', -Math.PI * 0.5);
    stampKyotoLampPost(vox, glow, ax - 3.6, -0.06, 27.5, 'street');
    stampKyotoLampPost(vox, glow, ax + 3.6, -0.06, 35.5, 'street');
  }

  // Rooftop HVAC & AC Units adding architectural realism to core Town 1 roofs
  stampRooftopACUnit(vox, 17.0, 4.9, 32.8, 0, 1.0);
  stampRooftopACUnit(vox, -18.5, 10.75, 34.5, 0, 0.95);
  stampRooftopACUnit(vox, 21.5, 4.2, 120.5, Math.PI, 0.9);

  // Animated White Delivery Kei-Truck cruising smoothly along Town 1 East-West Avenue (z = 78)!
  const keiTruck = createCruisingKeiVehicle(group, toonKit, {
    axis: 'x',
    fixedCoord: 78,
    minCoord: -50,
    maxCoord: 50,
    y: OW_Y.ROAD_BED,
    speed: 6.2,
    phase: 15,
    bodyHex: '#F3EFE8',
  });

  // ==========================================================================
  // 2. NON-OVERLAPPING NORTHERN EXPANSION MEADOWS & RECESSED WATER BASINS
  //    Cleanly wraps around Town 0 [-22..22, -22..20.4] & Town 1 Core [z >= 20.42]
  //    AND reaches x = +-61 seamlessly (ZERO z-fighting, ZERO seam cracks!)
  // ==========================================================================
  // NW Wing Meadow cut cleanly around Yatsuhashi Koi Pond (x: -55..-38.5, z: -41..-15)
  addSlab(-61.0, -55.0, -75.0, 20.42, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-38.5, -22.0, -75.0, 20.42, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-55.0, -38.5, -75.0, -41.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-55.0, -38.5, -15.0, 20.42, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);

  // NE Wing Meadow (x: +22..+61, z: -75..20.42)
  addSlab(22.0, 61.0, -75.0, 20.42, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);

  // North Mirror Lake Apron cut cleanly around Mirror Lake (x: -19.5..19.5, z: -69..-25.5)
  addSlab(-22.0, -19.5, -75.0, -22.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(19.5, 22.0, -75.0, -22.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-19.5, 19.5, -75.0, -69.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-19.5, 19.5, -25.5, -22.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);

  // Town 0 Outer Kyoto Plaster & Cedar Garden Wall (cleanly frames Town 0 [-22..22, -22..20.4]!)
  vox.box(-21.6, 1.05, -0.6, 0.7, 2.1, 41.8, '#E6DDD0');
  vox.box(-21.6, 2.22, -0.6, 1.1, 0.28, 42.2, '#353C52');
  vox.box(21.6, 1.05, -0.6, 0.7, 2.1, 41.8, '#E6DDD0');
  vox.box(21.6, 2.22, -0.6, 1.1, 0.28, 42.2, '#353C52');
  // Low stone garden wall north of Town 0 (max 1.1m tall so Mt. Fuji view stays crystal clear!)
  vox.box(0, 0.55, -21.6, 43.8, 1.1, 0.65, '#8A867C');
  colliders.push(
    { type: 'box', minX: -22.1, maxX: -21.1, minZ: -22.0, maxZ: 20.5 },
    { type: 'box', minX: 21.1, maxX: 22.1, minZ: -22.0, maxZ: 20.5 },
    { type: 'box', minX: -22.1, maxX: 22.1, minZ: -22.1, maxZ: -21.1 },
  );

  // Seamless Park Avenues meeting Town 1 Core's North Links edge-to-edge at z = 20.42 (ZERO overlap!)
  // West Park Avenue (x: -36..-30, z: -48..20.42)
  addSlab(-36.0, -30.0, -48.0, 20.42, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);
  // East Market Avenue (x: 30..36, z: -56..20.42)
  addSlab(30.0, 36.0, -56.0, 20.42, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);
  // East Trail Spur connecting Morning Market East toward Town 2 Matsuri Coastal Ave (x: 55.5..61, z: -26..-18)
  addSlab(55.5, 61.0, -26.0, -18.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);
  // West Trail Spur connecting Yatsuhashi Koi Bridge West toward Town 3 North Cedar Trail (x: -61..-55.2, z: -32..-26)
  addSlab(-61.0, -55.2, -32.0, -26.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);

  // Northern Mirror Lake Wooden Boardwalk connecting NW Park <-> NE Market (z: -47.5..-41.5, x: -30..30)
  addSlab(-30.0, 30.0, -47.5, -41.5, OW_Y.SIDEWALK, mats.cedarWood, 0.16, 0.24);
  // Timber pilings supporting the boardwalk over Mirror Lake
  for (let px = -18; px <= 18; px += 6) {
    vox.cyl(px, -1.2, 0.06, -47.0, 0.16, KYOTO.woodDark, 6);
    vox.cyl(px, -1.2, 0.06, -42.0, 0.16, KYOTO.woodDark, 6);
  }
  // Subtle wooden balustrade along North & South edges of the Mirror Lake boardwalk (with open central viewing notch)
  for (const bz of [-47.4, -41.6]) {
    vox.box(-14, 0.65, bz, 22, 0.14, 0.14, KYOTO.woodDark);
    vox.box(14, 0.65, bz, 22, 0.14, 0.14, KYOTO.woodDark);
    for (let px = -24; px <= 24; px += 4) {
      if (Math.abs(px) < 3) continue;
      vox.box(px, 0.42, bz, 0.18, 0.68, 0.18, KYOTO.woodDark);
    }
  }
  // Warm stone Toro lamps flanking the Mirror Lake boardwalk entries
  for (const [lx, lz] of [[-28.5, -48.5], [-28.5, -40.5], [28.5, -48.5], [28.5, -40.5]] as const) {
    stampKyotoLampPost(vox, glow, lx, -0.04, lz, 'toro');
  }

  // Welcoming Wooden Park Archways at the North Entrances (x = -33, z = 20.5 and x = +33, z = 20.5)
  for (const [ax, labelJp, labelMy, accent] of [
    [-33, '桜湖公園', 'ချယ်ရီရေကန် ပန်းခြံ', '#28C295'],
    [33, '京都朝市', 'ကျိုတို မနက်ခင်းဈေးတန်း', '#E07A3A'],
  ] as const) {
    vox.cyl(ax - 3.3, 0, 4.6, 20.5, 0.22, KYOTO.woodDark, 8);
    vox.cyl(ax + 3.3, 0, 4.6, 20.5, 0.22, KYOTO.woodDark, 8);
    vox.box(ax, 4.45, 20.5, 7.6, 0.32, 0.36, KYOTO.woodDark);
    vox.box(ax, 4.82, 20.5, 8.2, 0.26, 0.72, '#353C56');
    glow.cyl(ax - 2.6, 3.6, 4.15, 20.5, 0.24, '#FFE08A', 8);
    glow.cyl(ax + 2.6, 3.6, 4.15, 20.5, 0.24, '#FFE08A', 8);
    const sign = createShopSignCanvas({
      titleJp: labelJp,
      titleMy: labelMy,
      titleEn: 'FREE ZONE',
      accentHex: accent,
      style: 'wood',
    });
    ownedSigns.push(sign);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), sign.material);
    ownedGeos.push(sm.geometry);
    sm.position.set(ax, 3.85, 20.72);
    group.add(sm);
    const smBack = sm.clone();
    smBack.position.z = 20.28;
    smBack.rotation.y = Math.PI;
    group.add(smBack);
  }

  // Crosswalks framing both North Park Archways!
  stampCrosswalk(vox, -33.0, 18.8, 5.6, 1.3, 'z');
  stampCrosswalk(vox, 33.0, 18.8, 5.6, 1.3, 'z');

  // Red Japanese Postboxes in the new Northern Wings (clear of all roads!)
  for (const [px, pz] of [[-29.2, -16.0], [29.2, -18.0], [36.8, -41.0], [-29.2, 14.0]] as const) {
    stampPostbox(vox, px, -0.04, pz, 0);
  }

  // ==========================================================================
  // 3. RECESSED NORTH MIRROR SAKURA LAKE (x: -19.5..19.5, z: -69..-25.5)
  //    True recessed bed (-1.2) + OW_Y.WATER_SURFACE (-0.35) — 100% crisp & visible!
  // ==========================================================================
  addSlab(-19.5, 19.5, -69.0, -25.5, -1.2, mats.wetCobblestone, 0, 0.14);
  addSlab(-19.5, 19.5, -69.0, -25.5, OW_Y.WATER_SURFACE, mats.water, 0, 0.12);
  // Recessed mossy stone lake retaining walls around Mirror Lake
  vox.box(-19.7, -0.62, -47.25, 0.65, 1.25, 44.2, '#6A717A');
  vox.box(19.7, -0.62, -47.25, 0.65, 1.25, 44.2, '#6A717A');
  vox.box(0, -0.62, -69.2, 40.0, 1.25, 0.65, '#6A717A');
  vox.box(0, -0.62, -25.3, 40.0, 1.25, 0.65, '#6A717A');
  // Low mossy stone shoreline boulders & floating lily pads
  for (let i = 0; i < 14; i += 1) {
    const ang = (i / 14) * Math.PI * 2;
    const rx = Math.cos(ang) * 19.8;
    const rz = -47.0 + Math.sin(ang) * 21.5;
    if (Math.abs(rz + 44.5) < 4.0) continue; // keep boardwalk ends clear!
    vox.box(rx, 0.18, rz, 1.4, 0.52, 1.2, '#6C737C', ang);
  }
  for (const [lx, lz] of [[-10, -56], [8, -58], [-6, -34], [11, -33], [0, -61]] as const) {
    vox.cyl(lx, OW_Y.WATER_SURFACE - 0.01, OW_Y.WATER_SURFACE + 0.04, lz, 0.72, '#3D8C5A', 8);
    vox.box(lx, OW_Y.WATER_SURFACE + 0.1, lz, 0.34, 0.14, 0.34, '#F6B0C8', lx);
  }
  colliders.push(
    { type: 'box', minX: -19.5, maxX: 19.5, minZ: -69, maxZ: -47.7 },
    { type: 'box', minX: -19.5, maxX: 19.5, minZ: -41.3, maxZ: -25.5 },
  );

  // ==========================================================================
  // 4. NORTH-WEST SAKURA LAKE PARK (x: -61..-22, z: -75..20.42)
  // ==========================================================================
  // 4A. Recessed Yatsuhashi Koi Pond + Strictly Disjoint Wooden Zigzag Bridge (x: -55..-38.5, z: -41..-15)
  addSlab(-55.0, -38.5, -41.0, -15.0, -1.15, mats.wetCobblestone, 0, 0.16);
  addSlab(-55.0, -38.5, -41.0, -15.0, OW_Y.WATER_SURFACE, mats.water, 0, 0.16);
  // Mossy stone pond rim curb (split cleanly where West trail exits at z=-30.5..-25.5!)
  vox.box(-55.2, -0.35, -35.8, 0.6, 1.15, 10.6, '#7A7E84');
  vox.box(-55.2, -0.35, -20.2, 0.6, 1.15, 10.6, '#7A7E84');
  vox.box(-38.3, -0.35, -35.8, 0.6, 1.15, 10.6, '#7A7E84');
  vox.box(-38.3, -0.35, -20.2, 0.6, 1.15, 10.6, '#7A7E84');
  vox.box(-46.75, -0.35, -41.2, 17.4, 1.15, 0.6, '#7A7E84');
  vox.box(-46.75, -0.35, -14.8, 17.4, 1.15, 0.6, '#7A7E84');

  // 3 Strictly Disjoint Walkable Wooden Yatsuhashi Zigzag Bridge Deck Segments (topY = 0.20, ZERO overlap!)
  const bridgeTopY = OW_Y.SIDEWALK + 0.06;
  addSlab(-55.4, -36.0, -30.5, -25.5, bridgeTopY, mats.cedarWood, 0.16, 0.28); // Main E-W bridge span (links Park Ave <-> West Trail!)
  addSlab(-50.5, -44.5, -41.6, -30.5, bridgeTopY, mats.cedarWood, 0.16, 0.28); // North zigzag arm
  addSlab(-48.5, -42.5, -25.5, -14.4, bridgeTopY, mats.cedarWood, 0.16, 0.28); // South zigzag arm
  // Wooden support pilings standing in the Koi pond beneath the zigzag bridge
  for (const [px, pz] of [[-52, -28], [-47.5, -35], [-45.5, -20], [-41, -28]] as const) {
    vox.cyl(px, -1.15, 0.06, pz, 0.16, KYOTO.woodDark, 6);
  }
  // Floating Koi pond water lilies
  for (const [lx, lz] of [[-52.2, -36.5], [-41.2, -35.5], [-52.0, -19.5], [-40.8, -19.0]] as const) {
    vox.cyl(lx, OW_Y.WATER_SURFACE - 0.01, OW_Y.WATER_SURFACE + 0.04, lz, 0.62, '#3D8C5A', 8);
    vox.box(lx, OW_Y.WATER_SURFACE + 0.1, lz, 0.28, 0.12, 0.28, '#F6B0C8', lx);
  }
  // Pond water colliders strictly in the 4 open water quadrants outside the zigzag bridge decks!
  colliders.push(
    { type: 'box', minX: -55.0, maxX: -50.6, minZ: -41.0, maxZ: -30.6 },
    { type: 'box', minX: -44.4, maxX: -38.5, minZ: -41.0, maxZ: -30.6 },
    { type: 'box', minX: -55.0, maxX: -48.6, minZ: -25.4, maxZ: -15.0 },
    { type: 'box', minX: -42.4, maxX: -38.5, minZ: -25.4, maxZ: -15.0 },
  );

  // 4B. Takoyaki & Matcha Festival Yatai Courtyard (x: -29.8..-22.4, z: -14..14)
  addSlab(-29.8, -22.4, -14.0, 14.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.12, 0.26);
  stampYataiStall(vox, glow, -25.8, OW_Y.SIDEWALK, -8, -Math.PI * 0.5, '#D94B38', '#FF824A');
  stampYataiStall(vox, glow, -25.8, OW_Y.SIDEWALK, 0, -Math.PI * 0.5, '#28A882', '#FFE08A');
  stampYataiStall(vox, glow, -25.8, OW_Y.SIDEWALK, 8, -Math.PI * 0.5, '#E68A38', '#FF6B58');
  stampLanternString(vox, glow, -29.2, 4.4, -12, -29.2, 4.4, 12, 7, ['#FF6B4A', '#FFE299', '#28C295'], 0.5);
  colliders.push({ type: 'box', minX: -27.2, maxX: -24.2, minZ: -10.5, maxZ: 10.5 });

  // 4C. Sakura Study Gazebo & Playground Slide Park (x: -55..-39, z: -9..14)
  addSlab(-55.0, -39.0, -9.0, 14.0, OW_Y.SIDEWALK, mats.zenGravel, 0.1, 0.24);
  const gx = -47;
  const gz = 3;
  vox.box(gx, 0.25, gz, 6.2, 0.3, 6.2, KYOTO.wood);
  for (const [ox, oz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
    vox.cyl(gx + ox, 0.35, 3.3, gz + oz, 0.16, KYOTO.vermilion, 8);
  }
  vox.box(gx, 3.55, gz, 7.2, 0.45, 7.2, '#353C56');
  vox.box(gx, 4.15, gz, 5.2, 0.55, 5.2, '#2B3146');
  vox.box(gx, 4.75, gz, 2.8, 0.5, 2.8, '#353C56');
  vox.box(gx, 5.25, gz, 0.5, 0.55, 0.5, KYOTO.gold);
  glow.box(gx, 3.1, gz, 0.65, 0.65, 0.65, '#FFE49E');
  // Wooden park slide & swing frame at (-47, -5.5)
  vox.box(-48.5, 1.1, -5.5, 1.4, 2.2, 1.4, '#C88D4B');
  vox.boxRot(-46.2, 1.05, -5.5, 3.2, 0.2, 0.95, '#E65C4A', 0, 0, -0.45);
  colliders.push({ type: 'box', minX: -50.2, maxX: -43.8, minZ: -0.2, maxZ: 6.2 });

  // 4D. Vermilion Inari Mini-Shrine & 4 Mini-Torii Walk (x: -54..-40, z: -69..-51)
  for (let i = 0; i < 4; i += 1) {
    const tz = -52 - i * 3.2;
    vox.cyl(-49.2, 0, 3.2, tz, 0.14, KYOTO.vermilion, 8);
    vox.cyl(-44.8, 0, 3.2, tz, 0.14, KYOTO.vermilion, 8);
    vox.box(-47, 3.15, tz, 5.4, 0.24, 0.28, KYOTO.vermilion);
    vox.box(-47, 3.4, tz, 5.8, 0.2, 0.36, KYOTO.charred);
  }
  vox.box(-47, 1.5, -66.5, 5.4, 3.0, 4.2, '#EFE6D8');
  vox.box(-47, 3.45, -66.5, 6.8, 0.9, 5.4, '#8A3832');
  glow.box(-47, 1.6, -64.35, 1.8, 1.5, 0.12, '#FFE099');
  stampKyotoLampPost(vox, glow, -50.8, -0.04, -50.5, 'toro');
  stampKyotoLampPost(vox, glow, -43.2, -0.04, -50.5, 'toro');
  colliders.push({ type: 'box', minX: -50.0, maxX: -44.0, minZ: -69.0, maxZ: -64.0 });

  // ==========================================================================
  // 5. NORTH-EAST KYOTO MORNING MARKET & SENTO COURTYARD (x: +22..+61, z: -75..20.42)
  // ==========================================================================
  // 5A. Covered Asaichi Morning Market Arcade (x: 37..55.5, z: -39..-5)
  addSlab(37.0, 55.5, -39.0, -5.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.12, 0.26);
  for (let mz = -36; mz <= -8; mz += 7) {
    vox.cyl(38.0, OW_Y.SIDEWALK, 5.2, mz, 0.18, '#3B4558', 8);
    vox.cyl(54.5, OW_Y.SIDEWALK, 5.2, mz, 0.18, '#3B4558', 8);
    vox.box(46.25, 5.25, mz, 17.2, 0.28, 0.34, '#3B4558');
    glow.box(46.25, 4.88, mz, 12.0, 0.14, 0.18, '#FFF2C2');
  }
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#D8ECFA',
    transparent: true,
    opacity: 0.34,
    roughness: 0.2,
  });
  ownedMats.push(canopyMat);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.12, 32.0), canopyMat);
  ownedGeos.push(canopy.geometry);
  canopy.position.set(46.25, 5.48, -22);
  group.add(canopy);

  // 6 Vibrant Market Vendor Stalls along the east edge of the covered arcade
  const stallColors = ['#D94B38', '#28A882', '#3D86C4', '#E07A3A', '#C26898', '#E6A83A'];
  for (let i = 0; i < 6; i += 1) {
    const sz = -34.5 + i * 5.0;
    stampYataiStall(vox, glow, 51.8, OW_Y.SIDEWALK, sz, -Math.PI * 0.5, stallColors[i], '#FF9852');
  }
  stampLanternString(vox, glow, 38.4, 4.5, -34, 38.4, 4.5, -10, 7, ['#FFE08A', '#FF7648', '#48D298'], 0.45);
  stampStreetBannerPole(vox, glow, 36.8, -0.04, -6.5, '#E07A3A', Math.PI * 0.5);
  stampStreetBannerPole(vox, glow, 36.8, -0.04, -37.5, '#28C295', Math.PI * 0.5);
  colliders.push({ type: 'box', minX: 50.0, maxX: 54.0, minZ: -37.5, maxZ: -6.5 });

  // 5B. Traditional Sento Bathhouse Courtyard with Brick Chimney (x: 37.5..56.5, z: -69..-43)
  addSlab(37.5, 56.5, -69.0, -43.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.12, 0.26);
  vox.box(48.5, 2.8, -61.5, 13.5, 5.6, 9.2, '#E8DFD0');
  vox.box(48.5, 6.4, -61.5, 15.2, 1.8, 10.8, '#354056');
  vox.box(48.5, 7.6, -61.5, 10.5, 1.1, 7.2, '#2B3346');
  // Blue Men's & Red Women's Noren Curtains!
  vox.box(45.5, 2.0, -56.8, 2.6, 1.6, 0.16, '#2E62A6');
  vox.box(51.5, 2.0, -56.8, 2.6, 1.6, 0.16, '#C84248');
  glow.box(48.5, 3.8, -56.8, 7.2, 1.2, 0.12, '#FFE6A8');
  stampRooftopACUnit(vox, 43.2, 5.6, -64.2, 0, 0.9);
  // Tall Classic Brick Sento Chimney rising 15m!
  vox.cyl(54.2, 0, 15.2, -65.0, 0.85, '#964B3C', 10, 1.25);
  vox.cyl(54.2, 14.8, 15.5, -65.0, 0.96, '#363C4A', 10);
  stampVendingMachine(vox, glow, 39.2, OW_Y.SIDEWALK, -55.5, Math.PI * 0.5, '#3D86C4');
  colliders.push({ type: 'box', minX: 41.5, maxX: 55.5, minZ: -66.5, maxZ: -56.6 });

  // 5C. Bike Rental Plaza & Community Herb Garden (x: 38..56, z: -2..15)
  addSlab(38.0, 56.0, -2.0, 15.0, OW_Y.SIDEWALK, mats.zenGravel, 0.1, 0.24);
  stampBikeRack(vox, 43.0, OW_Y.SIDEWALK, 2.0, 0);
  stampBikeRack(vox, 49.5, OW_Y.SIDEWALK, 2.0, 0);
  for (let r = 0; r < 3; r += 1) {
    const gzBed = 7.2 + r * 2.6;
    vox.box(47.0, OW_Y.SIDEWALK + 0.24, gzBed, 11.0, 0.48, 1.6, KYOTO.woodDark);
    vox.box(47.0, OW_Y.SIDEWALK + 0.54, gzBed, 10.4, 0.22, 1.2, r % 2 === 0 ? '#4B8B48' : '#659E4E');
  }

  // Park Benches, Kyoto Streetlamps & Lush Sakura/Maple/Pine Trees framing all new Town 1 wings!
  for (const [bx, bz, rot] of [
    [-28.2, -24, Math.PI * 0.5],
    [-28.2, -38, Math.PI * 0.5],
    [27.8, -22, -Math.PI * 0.5],
    [27.8, -50, -Math.PI * 0.5],
    [-12, -42.2, 0],
    [12, -42.2, 0],
  ] as const) {
    stampBenchAndPlanter(vox, bx, bz < -40 && Math.abs(bx) < 20 ? OW_Y.SIDEWALK : -0.04, bz, rot);
  }
  for (const [lx, lz] of [
    [-36.8, -6], [-29.2, -34], [29.2, -8], [36.8, -46], [-56.2, -24], [56.2, -28],
  ] as const) {
    stampKyotoLampPost(vox, glow, lx, -0.04, lz, 'street');
  }

  const parkTrees: Array<[number, number, 'sakura' | 'pine' | 'maple', number]> = [
    [-57.5, -8, 'sakura', 1.18],
    [-57.5, 12, 'sakura', 1.22],
    [-57.5, -46, 'maple', 1.12],
    [-57.5, -68, 'pine', 1.18],
    [-26.5, -66, 'sakura', 1.12],
    [-38.5, -70, 'pine', 1.2],
    [26.5, -66, 'sakura', 1.12],
    [57.5, -68, 'pine', 1.18],
    [57.5, -42, 'maple', 1.12],
    [57.5, 12, 'sakura', 1.22],
    [-26.0, 16, 'sakura', 1.05],
    [26.0, 16, 'sakura', 1.05],
    [-52.0, -71, 'maple', 1.15],
    [34.0, -70, 'sakura', 1.15],
  ];
  for (const [tx, tz, kind, sc] of parkTrees) {
    stampScenicTree(vox, tx, -0.04, tz, kind, sc);
  }

  // Rising Sento Chimney Steam Puffs (animated!)
  const steamGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const steamMat = new THREE.MeshStandardMaterial({
    color: '#F4F7FA',
    transparent: true,
    opacity: 0.36,
    roughness: 1,
    depthWrite: false,
  });
  ownedGeos.push(steamGeo);
  ownedMats.push(steamMat);
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, 8);
  steamInst.raycast = () => {};
  group.add(steamInst);

  // Merge all new Town 1 micro-details & expansion voxels into 2 super-fast draw calls!
  const staticMesh = vox.mesh(toonKit, { outline: false });
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  ownedGeos.push(staticMesh.geometry);
  group.add(staticMesh);

  const glowMesh = glow.mesh(toonKit, { outline: false, unlit: true });
  ownedGeos.push(glowMesh.geometry);
  group.add(glowMesh);

  // Mount 4 Interactive FREE Sightseeing Discovery Stamp Pedestals!
  const landmarks = mountTownDiscoveryLandmarks('town1', group, mats, colliders);

  return {
    update(t: number, lamps: number) {
      keiTruck.update(t, lamps);
      landmarks.update(t, lamps);
      // Animate Sento bathhouse chimney steam drifting gently up
      for (let i = 0; i < 8; i += 1) {
        const p = ((t * 0.38 + i / 8) % 1 + 1) % 1;
        dummy.position.set(54.2 + Math.sin(t + i) * 0.6 + p * 2.2, 15.6 + p * 7.5, -65.0 + Math.cos(t * 0.8 + i) * 0.4);
        dummy.scale.setScalar(0.65 + p * 1.45);
        dummy.rotation.set(t * 0.5, i, 0);
        dummy.updateMatrix();
        steamInst.setMatrixAt(i, dummy.matrix);
      }
      steamInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      keiTruck.dispose();
      landmarks.dispose();
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
