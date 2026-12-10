// PRO Town 3 Expansion & Hyper-Detail Pack — Sakura Care Valley, Hinoki Onsen, Rice Terraces & Botanical Campus!
// Expands Town 3 from (x: -176.5..-61, z: 20.5..137) -> (x: -350..-61, z: -75..258) (~7.3x larger!).
// Features:
// 1) Core Sakura Care Village micro-details (grounded utility poles, vending machines, bike racks, community shuttle van).
// 2) West Valley (x: -350..-176.5, z: 20.5..137): Raised Steaming Hinoki Hot-Spring Onsen Garden, Stepped Emerald
//    Rice Paddies with Rotating Spoked Wooden Waterwheel, Traditional Kayabuki Farmhouses & Katsura River Overlook.
// 3) North Cedar Onsen Trail (x: -350..-61, z: -75..20.5): Raised Ashiyu Wooden Footbath Pavilion & Maple Forest Walk.
// 4) South Medical Campus & Craft Village (x: -350..-61, z: 137..258): Luminous Glass Botanical Therapy Dome with
//    Wraparound Walkway, Kyoto Machiya Craft Alley, Outdoor Rehab Mobility Track & Blooming Sakura Orchard!
// 5) 2 Interactive Discovery Stamp Pedestals (Hinoki Onsen + Glass Botanical Conservatory).
// Strictly Zero-Emoji, 100% NFC Burmese Unicode, Zero Z-Fighting.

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
} from '../detailKit';
import type { TownExpansionHandle } from './town1Expansion';

export function mountTown3Expansion(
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
  // 1. CORE TOWN 3 HYPER-DETAIL STREET CRAFT (grounded cleanly, ZERO floating!)
  // ==========================================================================
  const poleXs = [-78, -108, -138, -166];
  for (let i = 0; i < poleXs.length; i += 1) {
    stampUtilityPole(vox, glow, poleXs[i], -0.06, 86.2, 0);
    colliders.push({ type: 'circle', x: poleXs[i], z: 86.2, r: 0.34 });
    if (i > 0) stampOverheadWire(vox, poleXs[i - 1], 6.7, 86.2, poleXs[i], 6.7, 86.2, 0.5);
  }
  // Vending machines grounded flush on cobblestone aprons beside Pharmacy & Rehab Studio
  for (const [vx, vz, col] of [
    [-87.5, 71.2, '#4FA8D8'],
    [-150.5, 71.2, '#28C295'],
  ] as const) {
    vox.box(vx, -0.02, vz, 1.35, 0.14, 0.92, '#7D8692');
    stampVendingMachine(vox, glow, vx, 0.05, vz, 0, col);
    colliders.push({ type: 'circle', x: vx, z: vz, r: 0.72 });
  }
  stampPostbox(vox, -75.0, -0.04, 72.2);
  vox.box(-102.0, -0.02, 86.2, 3.4, 0.14, 1.55, '#7D8692');
  stampBikeRack(vox, -102.0, 0.05, 86.2, Math.PI);
  colliders.push({ type: 'box', minX: -103.8, maxX: -100.2, minZ: 85.4, maxZ: 87.0 });

  // Rooftop HVAC units on core Care Village buildings
  stampRooftopACUnit(vox, -124.5, 11.4, 34.0, 0, 1.25);
  stampRooftopACUnit(vox, -113.5, 11.4, 34.0, 0, 1.25);
  stampRooftopACUnit(vox, -146.0, 7.1, 60.5, 0, 1.0);

  // Crosswalks & District Banners marking all 3 Open Passages (West, North & South!)
  stampCrosswalk(vox, -175.0, 78.0, 7.2, 1.4, 'x');
  stampCrosswalk(vox, -137.0, 22.0, 5.4, 1.3, 'z');
  stampCrosswalk(vox, -119.0, 135.5, 7.2, 1.4, 'z');
  stampStreetBannerPole(vox, glow, -175.0, -0.04, 72.6, '#4FA8D8', 0);
  stampStreetBannerPole(vox, glow, -175.0, -0.04, 83.4, '#28C295', Math.PI);
  stampStreetBannerPole(vox, glow, -124.2, -0.04, 135.0, '#28C295', Math.PI * 0.5);
  stampStreetBannerPole(vox, glow, -113.8, -0.04, 135.0, '#4FA8D8', -Math.PI * 0.5);

  // Live Community Care Shuttle cruising cleanly along West Onsen Avenue!
  const careShuttle = createCruisingKeiVehicle(group, toonKit, {
    axis: 'x',
    fixedCoord: 78,
    minCoord: -332,
    maxCoord: -184,
    y: OW_Y.ROAD_BED,
    speed: 5.8,
    phase: 4,
    bodyHex: '#EBF5F8',
  });

  // ==========================================================================
  // 2. NON-OVERLAPPING EXPANSION GROUND SLABS & DISJOINT ROAD NETWORK
  //    Edge-to-edge flush with Town 3 Core (-176.5..-61, 20.5..137), Town 1 (-61) & Town 4 (258)!
  // ==========================================================================
  addSlab(-350.0, -176.5, 20.5, 137.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-350.0, -61.0, -75.0, 20.5, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);
  addSlab(-350.0, -61.0, 137.0, 258.0, OW_Y.BASE_MEADOW, mats.meadowGround, 0, 0.12);

  // Strictly Disjoint Scenic Road Network (ZERO overlapping OW_Y.ROAD_BED slabs & ZERO blocked passages!)
  // 2A. West Onsen Avenue (z: 74..82, split cleanly around Care Valley Blvd x: -219..-211)
  addSlab(-346.0, -219.0, 74.0, 82.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-219.0, -211.0, 74.0, 82.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-211.0, -176.5, 74.0, 82.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);

  // 2B. North Cedar Onsen Trail (z: -34..-26, connects straight East to Town 1 Yatsuhashi Spur at x=-61!)
  addSlab(-332.0, -219.0, -34.0, -26.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-219.0, -211.0, -34.0, -26.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-211.0, -140.0, -34.0, -26.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-140.0, -134.0, -34.0, -26.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-134.0, -61.0, -34.0, -26.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  // North Connector from Town 3 Core Nursing Forecourt (x: -140..-134) straight to Ashiyu Footbath Pavilion!
  addSlab(-140.0, -134.0, -26.0, 20.5, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-140.0, -134.0, -38.0, -34.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);

  // 2C. North-South Care Valley Boulevard (x: -219..-211, cleanly terminates at Botanical Dome Plaza 174..236 & resumes South to Town 4!)
  addSlab(-219.0, -211.0, -26.0, 74.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-219.0, -211.0, 82.0, 162.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-219.0, -211.0, 170.0, 174.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  addSlab(-219.0, -211.0, 236.0, 258.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);

  // 2D. South Medical Campus Avenue (z: 162..170, split cleanly around N-S boulevards!)
  addSlab(-338.0, -219.0, 162.0, 170.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(-219.0, -211.0, 162.0, 170.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(-211.0, -123.0, 162.0, 170.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(-123.0, -115.0, 162.0, 170.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  addSlab(-115.0, -72.0, 162.0, 170.0, OW_Y.ROAD_BED, mats.asphaltRoad, 0.08, 0.18);
  // Direct South Connector from Town 3 Core Central Avenue (x: -123..-115, z: 137..162) into South Medical Campus!
  addSlab(-123.0, -115.0, 137.0, 162.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.22);
  // Machiya Craft Village Pedestrian Lane connecting Botanical Dome Plaza East through the Craft Row!
  addSlab(-184.0, -78.0, 210.0, 218.0, OW_Y.ROAD_BED, mats.wetCobblestone, 0.08, 0.24);

  // Yellow centerline dashes on South Medical Campus Avenue
  for (let mx = -332; mx <= -80; mx += 7) {
    if (Math.abs(mx + 215) < 6 || Math.abs(mx + 119) < 6) continue;
    vox.box(mx, OW_Y.ROAD_MARKING, 166.0, 2.8, 0.014, 0.22, '#F0B44C');
  }
  stampCrosswalk(vox, -215.0, 160.5, 7.2, 1.4, 'z');
  stampCrosswalk(vox, -119.0, 160.5, 7.2, 1.4, 'z');

  // Welcoming Cedar Timber Gateway Archways at the West & South Campus transitions
  for (const [ax, az, rotY, jp, my, acc] of [
    [-176.8, 78.0, Math.PI * 0.5, '檜温泉・棚田の谷', 'ဟီနိုကီ ရေပူစမ်းနှင့် စပါးခင်း', '#4FA8D8'],
    [-119.0, 137.5, 0, '植物セラピー・町家村', 'ဖန်လုံအိမ်ဥယျာဉ်နှင့် မာချီယာရွာ', '#28C295'],
  ] as const) {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    vox.cyl(ax - 4.6 * c, 0, 4.9, az + 4.6 * s, 0.22, KYOTO.woodDark, 8);
    vox.cyl(ax + 4.6 * c, 0, 4.9, az - 4.6 * s, 0.22, KYOTO.woodDark, 8);
    vox.box(ax, 4.85, az, 10.2, 0.34, 0.42, KYOTO.woodDark, rotY);
    vox.box(ax, 5.22, az, 10.8, 0.26, 0.72, '#354858', rotY);
    const sign = createShopSignCanvas({ titleJp: jp, titleMy: my, accentHex: acc, style: 'wood' });
    ownedSigns.push(sign);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.15), sign.material);
    ownedGeos.push(sm.geometry);
    sm.position.set(ax + 0.28 * s, 4.2, az + 0.28 * c);
    sm.rotation.y = rotY;
    group.add(sm);
    const smB = sm.clone();
    smB.position.set(ax - 0.28 * s, 4.2, az - 0.28 * c);
    smB.rotation.y = rotY + Math.PI;
    group.add(smB);
  }

  // ==========================================================================
  // 3. WEST VALLEY: RAISED STEAMING HINOKI ONSEN, RICE PADDIES & WATERWHEEL
  // ==========================================================================
  // 3A. Hinoki Hot-Spring Onsen Garden (x: -292..-230, z: 40..72)
  addSlab(-292.0, -230.0, 40.0, 72.0, OW_Y.SIDEWALK, mats.zenGravel, 0.12, 0.22);
  vox.box(-264, 3.2, 49, 26, 6.4, 12, '#DFD2BC');
  vox.box(-264, 7.4, 49, 29, 2.2, 14.5, '#7C3E34');
  vox.box(-264, 1.8, 55.2, 4.2, 2.0, 0.16, '#2E5B88'); // Onsen Noren
  glow.box(-264, 4.2, 55.2, 16, 1.4, 0.15, '#FFE4A0');
  const onsenSign = createShopSignCanvas({
    titleJp: 'さくら檜温泉・介護癒しの湯',
    titleMy: 'ချယ်ရီ ဟီနိုကီ ရေပူစမ်းဥယျာဉ်',
    titleEn: 'SAKURA HINOKI ONSEN GARDEN',
    accentHex: '#4FA8D8',
    style: 'wood',
  });
  ownedSigns.push(onsenSign);
  const oBoard = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.8), onsenSign.material);
  ownedGeos.push(oBoard.geometry);
  oBoard.position.set(-264, 6.1, 55.35);
  group.add(oBoard);
  colliders.push({ type: 'box', minX: -277, maxX: -251, minZ: 43, maxZ: 55.4 });

  // Raised Natural Volcanic-Stone Outdoor Thermal Rotenburo Pool (water cleanly at y = 0.42 ABOVE 0.14 courtyard!)
  vox.box(-274, 0.34, 63.5, 25.0, 0.44, 12.0, '#585F68'); // recessed stone basin enclosure
  addSlab(-285.8, -262.2, 58.2, 68.8, 0.42, mats.water, 0, 0.18);
  for (let i = 0; i < 18; i += 1) {
    const ang = (i / 18) * Math.PI * 2;
    vox.box(-274 + Math.cos(ang) * 12.2, 0.56, 63.5 + Math.sin(ang) * 5.8, 1.7, 0.72, 1.45, '#6A7078', ang);
  }
  stampKyotoLampPost(vox, glow, -259.5, OW_Y.SIDEWALK, 58.5, 'toro');
  stampKyotoLampPost(vox, glow, -259.5, OW_Y.SIDEWALK, 68.5, 'toro');
  colliders.push({ type: 'box', minX: -287, maxX: -261, minZ: 57.5, maxZ: 69.5 });

  // Animated Rising Translucent Onsen Steam Plumes!
  const steamGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const steamMat = new THREE.MeshStandardMaterial({
    color: '#F2FAFF',
    transparent: true,
    opacity: 0.34,
    roughness: 1,
    depthWrite: false,
  });
  ownedGeos.push(steamGeo);
  ownedMats.push(steamMat);
  const onsenSteam = new THREE.InstancedMesh(steamGeo, steamMat, 12);
  onsenSteam.raycast = () => {};
  group.add(onsenSteam);

  // 3B. Sunlit Terraced Emerald Rice Paddies + Rotating Spoked Wooden Mill Waterwheel!
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const rx = -332 + c * 34;
      const rz = 94 + r * 14;
      vox.box(rx, 0.14, rz, 30, 0.28, 11.5, (r + c) % 2 === 0 ? '#5D9148' : '#6DA050');
      vox.box(rx, 0.05, rz + 6.3, 30, 0.14, 1.1, '#3B82A2'); // irrigation canal
      if (r === 1 && c === 1) {
        vox.cyl(rx, 0.2, 2.6, rz, 0.1, KYOTO.woodDark, 6);
        vox.box(rx, 1.9, rz, 1.8, 0.12, 0.12, KYOTO.woodDark);
        vox.box(rx, 1.6, rz, 0.85, 0.9, 0.4, '#4B78B2');
        vox.cyl(rx, 2.3, 2.75, rz, 0.45, '#E4C272', 8, 0.72); // straw kasa hat!
      }
    }
  }
  // Wooden Mill House, Millstream Trough & Live Rotating Spoked Waterwheel at (-317.8, 48)
  vox.box(-324, 3.0, 48, 11, 6.0, 9, '#DFD2BC');
  vox.box(-324, 7.2, 48, 13.5, 2.6, 11, '#8C6E42'); // thatched Kayabuki roof!
  vox.box(-317.6, 0.1, 48, 2.2, 0.28, 12.0, '#626972'); // stone millrace channel
  addSlab(-318.4, -316.8, 42.2, 53.8, 0.26, mats.water, 0, 0.25);
  colliders.push({ type: 'box', minX: -330, maxX: -316.2, minZ: 43, maxZ: 53 });

  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-317.6, 2.35, 48);
  const wVox = new VoxelBuilder();
  wVox.cyl(0, -0.5, 0.5, 0, 0.28, KYOTO.woodDark, 8);
  for (let p = 0; p < 12; p += 1) {
    const a = (p / 12) * Math.PI * 2;
    wVox.boxRot(0, Math.sin(a) * 2.1, Math.cos(a) * 2.1, 0.92, 0.18, 0.58, KYOTO.wood, -a, 0, 0);
    wVox.boxRot(0, Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0.16, 0.16, 2.1, KYOTO.woodDark, -a, 0, 0);
  }
  const wheelMesh = wVox.mesh(toonKit, { outline: false });
  ownedGeos.push(wheelMesh.geometry);
  wheelGroup.add(wheelMesh);
  group.add(wheelGroup);

  // ==========================================================================
  // 4. NORTH CEDAR ONSEN TRAIL & RAISED ASHIYU FOOTBATH PAVILION (z: -75..20.5)
  // ==========================================================================
  addSlab(-154.0, -126.0, -60.0, -38.0, OW_Y.SIDEWALK, mats.cedarWood, 0.14, 0.24);
  for (const [ox, oz] of [[-11, -8], [11, -8], [-11, 8], [11, 8]]) {
    vox.cyl(-140 + ox, 0.14, 4.2, -48 + oz, 0.22, KYOTO.woodDark, 8);
  }
  vox.box(-140, 4.6, -48, 25, 1.2, 19, '#3B4A5E');
  // Raised Cedar-and-Stone Ashiyu Footbath Trough (water cleanly at y = 0.38 ABOVE 0.14 deck!)
  vox.box(-140, 0.3, -48, 17.2, 0.36, 9.2, KYOTO.woodDark);
  addSlab(-148.0, -132.0, -52.0, -44.0, 0.38, mats.water, 0, 0.22);
  // Cedar sitting benches flanking north & south edges of footbath
  vox.box(-140, 0.48, -53.0, 16.5, 0.16, 0.85, KYOTO.woodLight);
  vox.box(-140, 0.48, -43.0, 16.5, 0.16, 0.85, KYOTO.woodLight);
  glow.box(-140, 3.8, -48, 6.0, 0.3, 0.3, '#FFE4A0');
  stampKyotoLampPost(vox, glow, -151.5, OW_Y.SIDEWALK, -40.5, 'toro');
  stampKyotoLampPost(vox, glow, -128.5, OW_Y.SIDEWALK, -40.5, 'toro');
  colliders.push({ type: 'box', minX: -148.6, maxX: -131.4, minZ: -52.6, maxZ: -43.4 });

  // ==========================================================================
  // 5. SOUTH MEDICAL CAMPUS: GLASS BOTANICAL CONSERVATORY DOME & MACHIYA ALLEY
  // ==========================================================================
  // 5A. Iconic Glass Botanical Therapy Conservatory Dome (x = -215, z = 204, r = 19m, wide walkable plaza all around!)
  addSlab(-246.0, -184.0, 174.0, 236.0, OW_Y.SIDEWALK, mats.sidewalkTile, 0.12, 0.24);
  const glassDomeMat = new THREE.MeshStandardMaterial({
    color: '#9BE0EC',
    transparent: true,
    opacity: 0.44,
    roughness: 0.15,
    metalness: 0.2,
  });
  ownedMats.push(glassDomeMat);
  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(18.5, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    glassDomeMat,
  );
  ownedGeos.push(domeMesh.geometry);
  domeMesh.position.set(-215, 2.2, 204);
  group.add(domeMesh);
  vox.cyl(-215, 0.1, 2.4, 204, 18.8, '#EDF2F5', 20, 19.2);
  for (const [ix, iz, sc] of [[-215, 204, 1.9], [-223, 200, 1.3], [-207, 208, 1.35], [-215, 195, 1.2]]) {
    stampScenicTree(vox, ix, 0.2, iz, sc > 1.5 ? 'sakura' : 'pine', sc);
  }
  glow.cyl(-215, 4.5, 5.2, 204, 12.0, '#D4F8E8', 16);
  // Warm garden lamps encircling the Botanical Conservatory Plaza
  for (const [lx, lz] of [[-242, 178], [-188, 178], [-242, 232], [-188, 232]] as const) {
    stampKyotoLampPost(vox, glow, lx, OW_Y.SIDEWALK, lz, 'street');
  }
  colliders.push({ type: 'circle', x: -215, z: 204, r: 19.0 });

  // 5B. Traditional Kyoto Craft Machiya Row (x: -165..-82, z: 196 & 232 flanking Machiya Pedestrian Lane z=210..218!)
  const machiyaConfigs: Array<[number, number, string, string]> = [
    [-154, 196, '#8A3B34', '#E6D9C2'],
    [-124, 196, '#354056', '#DFD3BE'],
    [-94, 196, '#485266', '#EAE0CE'],
    [-154, 232, '#354056', '#E4D8C4'],
    [-124, 232, '#7C3E34', '#EAE0CE'],
    [-94, 232, '#2F4654', '#E2D6C0'],
  ];
  for (const [mx, mz, roof, wall] of machiyaConfigs) {
    vox.box(mx, 3.2, mz, 20, 6.4, 12, wall);
    vox.box(mx, 7.2, mz, 22, 1.8, 14, roof);
    glow.box(mx, 3.0, mz > 214 ? mz - 6.1 : mz + 6.1, 12, 1.6, 0.16, '#FFE299');
    stampRooftopACUnit(vox, mx + 6.2, 8.1, mz, 0, 0.85);
    colliders.push({ type: 'box', minX: mx - 10.2, maxX: mx + 10.2, minZ: mz - 6.3, maxZ: mz + 6.3 });
  }
  // Festive lantern strings over Machiya Craft Alley!
  for (const lx of [-164, -138, -110, -84]) {
    stampLanternString(vox, glow, lx, 4.8, 208.5, lx, 4.8, 219.5, 5, ['#FFE08A', '#F5A9C4', '#4FA8D8'], 0.45);
  }

  // 5C. Outdoor Wheelchair Rehab Mobility Track & Sakura Orchard (x: -334..-260, z: 184..242)
  addSlab(-334.0, -260.0, 184.0, 242.0, OW_Y.SIDEWALK, mats.zenGravel, 0.1, 0.22);
  // Strictly disjoint looped mobility boardwalk segments (ZERO corner overlap!)
  const trackY = OW_Y.SIDEWALK + 0.12;
  addSlab(-326.0, -268.0, 192.0, 198.0, trackY, mats.cedarWood, 0.14, 0.26);
  addSlab(-326.0, -268.0, 226.0, 232.0, trackY, mats.cedarWood, 0.14, 0.26);
  addSlab(-326.0, -320.0, 198.0, 226.0, trackY, mats.cedarWood, 0.14, 0.26);
  addSlab(-274.0, -268.0, 198.0, 226.0, trackY, mats.cedarWood, 0.14, 0.26);

  // Lush Cedar, Maple & Sakura Groves & Garden Lamps across the entire Care Valley
  for (const lx of [-310, -264, -196, -152, -96]) {
    stampKyotoLampPost(vox, glow, lx, -0.04, 72.8, 'street');
    stampKyotoLampPost(vox, glow, lx, -0.04, 160.8, 'street');
  }
  for (let i = 0; i < 36; i += 1) {
    const tx = -338 + (i % 9) * 32;
    const tz = i < 12 ? -64 : i < 24 ? -8 : 248;
    if (Math.abs(tx + 215) < 12 || Math.abs(tx + 137) < 8) continue; // keep North/South avenues clear!
    stampScenicTree(vox, tx, -0.04, tz, i % 3 === 0 ? 'maple' : i % 3 === 1 ? 'sakura' : 'pine', 1.25);
  }
  for (const [bx, bz] of [[-244, 70], [-204, 176], [-342, 78], [-342, 166], [-186, -24]] as const) {
    stampBenchAndPlanter(vox, bx, bz > 172 ? OW_Y.SIDEWALK : -0.04, bz, 0);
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
  const landmarks = mountTownDiscoveryLandmarks('town3', group, mats, colliders);

  return {
    update(t: number, lamps: number) {
      careShuttle.update(t, lamps);
      landmarks.update(t, lamps);
      wheelGroup.rotation.x = t * 0.9;
      for (let i = 0; i < 12; i += 1) {
        const p = ((t * 0.32 + i / 12) % 1 + 1) % 1;
        const sx = -282 + (i % 4) * 5.2 + Math.sin(t + i) * 0.7;
        const sz = 60.5 + Math.floor(i / 4) * 3.0 + Math.cos(t * 0.9 + i) * 0.5;
        dummy.position.set(sx, 0.55 + p * 4.8, sz);
        dummy.scale.setScalar(0.6 + p * 1.35);
        dummy.rotation.set(t * 0.4, i, 0);
        dummy.updateMatrix();
        onsenSteam.setMatrixAt(i, dummy.matrix);
      }
      onsenSteam.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      careShuttle.dispose();
      landmarks.dispose();
      for (const s of ownedSigns) s.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
