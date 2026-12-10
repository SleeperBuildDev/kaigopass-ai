// Town 3 (PRO): Sakura Care Village & 3-Floor Nursing Home
// Bounds: x -176..-62 (seamless join to Town 1 at x = -61), z 21..136
// Features Nurse Haruka's Hygiene Sanitization Checkpoint Arch (gate_town3 at [-62, 0, 78]),
// 3-Story Sakura Nursing Home with Ambulance Bay, 5 supporting Kaigo buildings,
// Stone Zen Raked Gravel Court, Healing Koi Pond, Wheelchair-Accessible Ramps, Autumn Maples & Pine Groves.
// Strictly ZERO Z-fighting (OW_Y elevation stack), ZERO parcel overlaps, ZERO Unicode emojis.

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, jitter, shade, type ToonKit } from '../../components/kaigoVoxel';
import { getBuildingsForTown } from '../worldContent';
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
  type TownChunkModule,
} from '../worldTypes';
import { mountTown3Expansion } from './town3Expansion';

const _dummy = new THREE.Object3D();

interface Town3Context {
  group: THREE.Group;
  mats: WorldMaterialPack;
  toonKit: ToonKit;
  colliders: ColliderBox[];
  parcels: ParcelBox[];
  ownedGeos: THREE.BufferGeometry[];
  ownedMats: THREE.Material[];
  ownedTex: THREE.Texture[];
  signs: ShopSignBundle[];
  lampHaloMats: THREE.SpriteMaterial[];
  doorPadMats: THREE.MeshStandardMaterial[];
  staticVox: VoxelBuilder;
  glowVox: VoxelBuilder;
}

function addPlaneRect(
  ctx: Town3Context,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  topY: number,
  mat: THREE.Material,
  opts?: { thickness?: number; receiveShadow?: boolean; uvScale?: number },
): THREE.Mesh {
  const w = Math.max(0.05, maxX - minX);
  const d = Math.max(0.05, maxZ - minZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const thickness = opts?.thickness ?? 0;

  let geo: THREE.BufferGeometry;
  let mesh: THREE.Mesh;

  if (thickness > 0) {
    geo = new THREE.BoxGeometry(w, thickness, d);
    const uvScale = opts?.uvScale ?? 0.16;
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i += 1) {
      const ny = norm.getY(i);
      if (Math.abs(ny) > 0.5) {
        uv.setXY(i, uv.getX(i) * w * uvScale, uv.getY(i) * d * uvScale);
      } else {
        uv.setXY(i, uv.getX(i) * Math.max(w, d) * uvScale * 0.5, uv.getY(i) * thickness * uvScale);
      }
    }
    uv.needsUpdate = true;
    mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, topY - thickness * 0.5, cz);
  } else {
    geo = new THREE.PlaneGeometry(w, d);
    const uvScale = opts?.uvScale ?? 0.16;
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * w * uvScale, uv.getY(i) * d * uvScale);
    }
    uv.needsUpdate = true;
    mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, topY, cz);
  }

  mesh.receiveShadow = opts?.receiveShadow ?? true;
  mesh.castShadow = false;
  ctx.ownedGeos.push(geo);
  ctx.group.add(mesh);
  return mesh;
}

function addLocalBox(
  v: VoxelBuilder,
  ox: number,
  oz: number,
  facingY: number,
  lx: number,
  ly: number,
  lz: number,
  w: number,
  h: number,
  d: number,
  hex: string,
  extraRotY = 0,
): void {
  const c = Math.cos(facingY);
  const s = Math.sin(facingY);
  const wx = ox + lx * c + lz * s;
  const wz = oz - lx * s + lz * c;
  v.box(wx, ly, wz, w, h, d, hex, facingY + extraRotY);
}

function addWarmHalo(
  ctx: Town3Context,
  x: number,
  y: number,
  z: number,
  scale: number,
  colorHex = '#FFC66E',
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: ctx.mats.haloTexture,
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  ctx.ownedMats.push(mat);
  ctx.lampHaloMats.push(mat);
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(x, y, z);
  sprite.scale.set(scale, scale, 1);
  sprite.raycast = () => {};
  ctx.group.add(sprite);
  return sprite;
}

function addSignBoard(
  ctx: Town3Context,
  opts: {
    titleMy: string;
    titleJp: string;
    accentHex: string;
    style?: 'wood' | 'neon_horizontal' | 'neon_vertical' | 'clinic' | 'corporate' | 'shrine';
    x: number;
    y: number;
    z: number;
    rotY: number;
    w: number;
    h: number;
    doubleSided?: boolean;
  },
): void {
  const bundle = createShopSignCanvas({
    titleMy: opts.titleMy,
    titleJp: opts.titleJp,
    accentHex: opts.accentHex,
    style: opts.style ?? 'clinic',
  });
  ctx.signs.push(bundle);

  const frameGeo = new THREE.BoxGeometry(opts.w + 0.18, opts.h + 0.16, 0.12);
  ctx.ownedGeos.push(frameGeo);
  const frameMesh = new THREE.Mesh(frameGeo, ctx.mats.darkMetal);
  frameMesh.position.set(opts.x, opts.y, opts.z);
  frameMesh.rotation.y = opts.rotY;
  frameMesh.castShadow = true;
  ctx.group.add(frameMesh);

  const faceGeo = new THREE.PlaneGeometry(opts.w, opts.h);
  ctx.ownedGeos.push(faceGeo);
  const frontMesh = new THREE.Mesh(faceGeo, bundle.material);
  frontMesh.position.set(0, 0, 0.068);
  frameMesh.add(frontMesh);

  if (opts.doubleSided) {
    const backMesh = new THREE.Mesh(faceGeo, bundle.material);
    backMesh.position.set(0, 0, -0.068);
    backMesh.rotation.y = Math.PI;
    frameMesh.add(backMesh);
  }
}

function addSteppedRoof(
  v: VoxelBuilder,
  ox: number,
  yBase: number,
  oz: number,
  width: number,
  depth: number,
  height: number,
  tileHex: string,
  trimHex: string,
  facingY: number,
  seed: number,
): void {
  const layers = 4;
  for (let i = 0; i < layers; i += 1) {
    const t = i / (layers - 1);
    const w = width * (1 - t * 0.34);
    const d = depth * (1 - t * 0.36);
    const y = yBase + i * (height / layers);
    const h = height / layers + 0.04;
    addLocalBox(v, ox, oz, facingY, 0, y + h * 0.5, 0, w, h, d, shade(tileHex, 0.92 + t * 0.12));
  }
  addLocalBox(v, ox, oz, facingY, 0, yBase + 0.06, 0, width + 0.28, 0.14, depth + 0.28, trimHex);
  const ridgeW = width * 0.68;
  addLocalBox(v, ox, oz, facingY, 0, yBase + height + 0.14, 0, ridgeW, 0.24, 0.34, jitter(tileHex, 0.05, seed));
}

function addWindowUnit(
  v: VoxelBuilder,
  glow: VoxelBuilder,
  ox: number,
  oz: number,
  facingY: number,
  lx: number,
  ly: number,
  lz: number,
  w: number,
  h: number,
  frameHex = '#3E5868',
  glowHex = '#FFF2D0',
): void {
  addLocalBox(v, ox, oz, facingY, lx, ly, lz, w + 0.18, h + 0.18, 0.14, frameHex);
  addLocalBox(glow, ox, oz, facingY, lx, ly, lz + 0.04, w, h, 0.08, glowHex);
  addLocalBox(v, ox, oz, facingY, lx, ly, lz + 0.08, 0.06, h, 0.05, frameHex);
  addLocalBox(v, ox, oz, facingY, lx, ly, lz + 0.08, w, 0.06, 0.05, frameHex);
}

function addDoorwayPortal(
  ctx: Town3Context,
  def: BuildingDoorDef,
  v: VoxelBuilder,
  glow: VoxelBuilder,
): void {
  const [dx, , dz] = def.doorPos;
  const f = def.facingY;

  const padMat = ctx.mats.doorPadGlow.clone();
  padMat.color = new THREE.Color(def.accentHex).lerp(new THREE.Color('#F2FAF8'), 0.45);
  padMat.emissive = new THREE.Color(def.accentHex);
  padMat.emissiveIntensity = 0.46;
  ctx.ownedMats.push(padMat);
  ctx.doorPadMats.push(padMat);

  const padGeo = new THREE.BoxGeometry(2.4, 0.032, 1.45);
  ctx.ownedGeos.push(padGeo);
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(dx, OW_Y.DOOR_PAD - 0.016, dz);
  padMesh.rotation.y = f;
  padMesh.receiveShadow = true;
  ctx.group.add(padMesh);

  const rimGeo = new THREE.BoxGeometry(2.68, 0.018, 1.72);
  ctx.ownedGeos.push(rimGeo);
  const rimMesh = new THREE.Mesh(rimGeo, ctx.mats.darkMetal);
  rimMesh.position.set(dx, OW_Y.SIDEWALK + 0.01, dz);
  rimMesh.rotation.y = f;
  ctx.group.add(rimMesh);

  // Gentle wheelchair-accessible wooden handrail ramp edges flanking the entry!
  const c = Math.cos(f);
  const s = Math.sin(f);
  for (const sx of [-1.45, 1.45]) {
    const rx = dx + sx * c + 0.25 * s;
    const rz = dz - sx * s + 0.25 * c;
    v.box(rx, 0.56, rz, 0.08, 0.82, 0.08, '#DCE6E8', f);
    v.box(rx, 0.96, rz, 0.1, 0.08, 1.45, KYOTO.woodLight, f);
  }

  // Soft warm medical-porch glow
  const bx = dx - 0.78 * s;
  const bz = dz - 0.78 * c;
  glow.box(bx, 2.65, bz, 1.35, 0.16, 0.22, '#E6FAF8', f);
  addWarmHalo(ctx, bx, 2.6, bz, 1.7, '#9EE8F0');
}

// ============================================================================
// Nurse Haruka's East Border Pro Blockade: Hygiene Sanitization Checkpoint Arch
// Position: [-62, 0, 78], id: 'gate_town3'
// Smoothly raises striped red/amber barrier bar when isPro === true!
// ============================================================================
function buildHygieneCheckpointGate(ctx: Town3Context): BlockadeGateHandle {
  const gx = -62.0;
  const gz = 78.0;
  const v = ctx.staticVox;
  const g = ctx.glowVox;

  // Register gate parcel (non-solid so road passes underneath cleanly at y = 0)
  ctx.parcels.push({
    id: 'gate_town3_parcel',
    kind: 'gate',
    minX: gx - 0.9,
    maxX: gx + 0.9,
    minZ: gz - 4.4,
    maxZ: gz + 4.4,
    y: 4.0,
    solid: false,
  });

  // Main archway pillars (white & medical teal) at z = 73.6 and z = 82.4
  for (const pz of [73.6, 82.4]) {
    v.box(gx, 0.45, pz, 1.25, 0.9, 1.25, '#3A82A2');
    v.box(gx, 2.65, pz, 0.92, 3.8, 0.92, '#F2F8F9');
    v.box(gx, 2.65, pz, 0.98, 0.28, 0.98, '#4FA8D8');
    v.box(gx, 4.7, pz, 1.12, 0.35, 1.12, '#3A82A2');
    // Sanitizer mist nozzles facing inward toward road
    v.box(gx, 2.2, pz + (pz < gz ? 0.52 : -0.52), 0.34, 0.56, 0.18, '#28C295');
    g.box(gx, 2.2, pz + (pz < gz ? 0.62 : -0.62), 0.18, 0.36, 0.05, '#B2F6EC');
    ctx.colliders.push({
      id: `col_gate3_pillar_${pz}`,
      type: 'box',
      minX: gx - 0.72,
      maxX: gx + 0.72,
      minZ: pz - 0.72,
      maxZ: pz + 0.72,
    });
  }

  // Overhead Crisp White & Teal Sanitization Arch Canopy
  v.box(gx, 5.02, gz, 1.35, 0.62, 10.2, '#F2F8F9');
  v.box(gx, 5.42, gz, 1.48, 0.24, 10.6, '#4FA8D8');
  v.box(gx, 4.66, gz, 1.12, 0.14, 8.8, '#2E6E8C');
  // Glowing teal medical cross centerpiece on top of arch
  v.box(gx, 6.08, gz, 0.32, 1.12, 1.12, '#FFFFFF');
  g.box(gx, 6.08, gz, 0.38, 0.28, 0.82, '#3AD4C0');
  g.box(gx, 6.08, gz, 0.38, 0.82, 0.28, '#3AD4C0');

  // Double-sided clinic checkpoint header sign
  addSignBoard(ctx, {
    titleMy: 'ချယ်ရီစောင့်ရှောက်ရေးရွာ (သန့်ရှင်းရေးဂိတ်)',
    titleJp: 'さくら介護村・衛生チェックゲート',
    accentHex: '#4FA8D8',
    style: 'clinic',
    x: gx,
    y: 5.02,
    z: gz,
    rotY: Math.PI / 2,
    w: 5.2,
    h: 1.1,
    doubleSided: true,
  });

  // Compact Nurse Checkpoint Kiosk tucked at [-64.4, 0, 72.2] (clear of Nurse Haruka at [-63.8, 0, 75.5]!)
  v.box(-64.4, 1.35, 72.2, 2.2, 2.7, 2.0, '#F0F6F7');
  v.box(-64.4, 2.82, 72.2, 2.6, 0.32, 2.4, '#4FA8D8');
  g.box(-63.26, 1.65, 72.2, 0.08, 1.05, 1.35, '#E4FAF8');
  ctx.colliders.push({
    id: 'col_gate3_kiosk',
    type: 'box',
    minX: -65.6,
    maxX: -63.2,
    minZ: 71.1,
    maxZ: 73.3,
  });

  // Flanking white cedar sanctuary boundary fences along East Border (x = -62) so Free players use the Checkpoint!
  for (const [z0, z1] of [
    [22.0, 73.2],
    [82.8, 135.0],
  ] as const) {
    const len = z1 - z0;
    const zMid = (z0 + z1) * 0.5;
    v.box(gx, 0.85, zMid, 0.28, 1.7, len, '#E6E2D6');
    v.box(gx, 1.78, zMid, 0.38, 0.22, len, '#4D7D6A');
    for (let pz = z0; pz <= z1; pz += 4.5) {
      v.box(gx, 0.95, pz, 0.42, 1.95, 0.42, '#C8C2B4');
    }
    ctx.colliders.push({
      id: `col_town3_east_fence_${z0}`,
      type: 'box',
      minX: gx - 0.5,
      maxX: gx + 0.5,
      minZ: z0,
      maxZ: z1,
    });
  }

  // Animated Motorized Stop Barrier Housing + Red/Amber Striped Raising Boom Arm!
  v.box(gx, 0.65, 81.45, 0.56, 1.28, 0.56, '#E8EFF2');
  v.box(gx, 1.34, 81.45, 0.62, 0.16, 0.62, '#D84E45');

  const beaconMat = new THREE.MeshBasicMaterial({ color: '#FF6B42', toneMapped: false });
  ctx.ownedMats.push(beaconMat);
  const beaconGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  ctx.ownedGeos.push(beaconGeo);
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.position.set(gx, 1.56, 81.45);
  ctx.group.add(beaconMesh);
  const beaconHalo = addWarmHalo(ctx, gx, 1.56, 81.45, 1.85, '#FF784A');

  // Pivot group positioned at the motorized hinge [-62, 1.08, 81.45]
  // Rotating around X swings the horizontal bar (extending along -Z from 0 to -7.1m) smoothly UPWARD!
  const armPivot = new THREE.Group();
  armPivot.position.set(gx, 1.08, 81.45);
  const armVox = new VoxelBuilder();
  const stripeCount = 9;
  const barLen = 7.1;
  const segLen = barLen / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    const col = i % 2 === 0 ? '#E5483F' : '#F4B63E';
    armVox.box(0, 0, -(i + 0.5) * segLen, 0.14, 0.18, segLen + 0.01, col);
  }
  // Warning sign plate hanging in center of barrier bar
  armVox.box(0, -0.34, -barLen * 0.5, 0.08, 0.44, 1.45, '#FFF5E0');
  armVox.box(0, -0.34, -barLen * 0.5, 0.11, 0.32, 1.25, '#D8483E');
  const armMesh = armVox.mesh(ctx.toonKit, { outline: false });
  armMesh.castShadow = true;
  ctx.ownedGeos.push(armMesh.geometry);
  armPivot.add(armMesh);
  ctx.group.add(armPivot);

  // Removable Pro Blockade Collider tagged with proGateId: 'gate_town3'!
  ctx.colliders.push({
    id: 'col_gate_town3_barrier',
    type: 'box',
    minX: gx - 0.65,
    maxX: gx + 0.65,
    minZ: 74.0,
    maxZ: 82.0,
    proGateId: 'gate_town3',
  });

  let isOpen = false;
  let openProgress = 0; // 0 = closed (horizontal), 1 = fully raised (~82 deg)
  let lastT = -1;

  const updateGate = (dt: number, t: number) => {
    // Prevent double-stepping if both blockadeGate.update and town.update are called in the same frame
    if (Math.abs(t - lastT) < 1e-5) return;
    lastT = t;

    const target = isOpen ? 1 : 0;
    const step = Math.min(1, Math.max(0.016, dt) * 3.2);
    openProgress += (target - openProgress) * step;
    if (Math.abs(target - openProgress) < 0.002) openProgress = target;

    // Smoothly lift arm from 0 rad (blocking road) to +1.43 rad (~82 deg vertical)!
    armPivot.rotation.x = openProgress * 1.43;

    if (isOpen) {
      beaconMat.color.set('#38E0B8');
      (beaconHalo.material as THREE.SpriteMaterial).color.set('#38E0B8');
    } else {
      const blink = Math.sin(t * 5.2) > 0 ? '#FF5E42' : '#F4B63E';
      beaconMat.color.set(blink);
      (beaconHalo.material as THREE.SpriteMaterial).color.set(blink);
    }
  };

  return {
    id: 'gate_town3',
    pos: [gx, 0, gz],
    setOpen(open: boolean) {
      isOpen = open;
    },
    update: updateGate,
  };
}

// ============================================================================
// 6 Enterable Care Village Buildings (Hero 3F Nursing Home + 5 Specialized Halls)
// ============================================================================
function buildTown3Buildings(ctx: Town3Context, doors: readonly BuildingDoorDef[]): void {
  const bVox = new VoxelBuilder();
  const bGlow = new VoxelBuilder();

  for (const def of doors) {
    const { cx, cz, halfW, halfD } = def.footprint;
    const w = halfW * 2;
    const d = halfD * 2;
    const f = def.facingY;
    const baseY = OW_Y.SIDEWALK;

    ctx.parcels.push({
      id: `bldg_${def.id}`,
      kind: 'building',
      minX: cx - halfW,
      maxX: cx + halfW,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      y: baseY,
      solid: true,
    });
    ctx.colliders.push({
      id: `col_${def.id}`,
      type: 'box',
      minX: cx - halfW,
      maxX: cx + halfW,
      minZ: cz - halfD,
      maxZ: cz + halfD,
    });

    // Raised granite sidewalk pad under building + doorway pad (covers doorPos at y=0.175 cleanly!)
    let swMinX = cx - halfW - 0.4;
    let swMaxX = cx + halfW + 0.4;
    let swMinZ = cz - halfD - 0.3;
    let swMaxZ = cz + halfD + 0.3;
    if (Math.abs(f) < 0.1) {
      swMaxZ = cz + halfD + 1.8; // Faces +Z
    } else if (Math.abs(f - Math.PI) < 0.1) {
      swMinZ = cz - halfD - 1.8; // Faces -Z
    } else {
      swMaxX = cx + halfW + 1.8; // Faces +X (Family Support House)
    }
    addPlaneRect(ctx, swMinX, swMaxX, swMinZ, swMaxZ, OW_Y.SIDEWALK, ctx.mats.sidewalkTile, {
      thickness: 0.22,
      uvScale: 0.28,
    });

    addDoorwayPortal(ctx, def, bVox, bGlow);

    // Local half-depth toward front facade (accounts for facingY = Math.PI/2 where +local Z aligns with world +X!)
    const frontDist = Math.abs(Math.sin(f)) > 0.5 ? halfW : halfD;
    const localW = Math.abs(Math.sin(f)) > 0.5 ? d : w;
    const localD = Math.abs(Math.sin(f)) > 0.5 ? w : d;

    const signDist = frontDist + 0.24;
    const signX = cx + signDist * Math.sin(f);
    const signZ = cz + signDist * Math.cos(f);

    if (def.id === 't3_nursing_home') {
      // ----------------------------------------------------------------------
      // 1. GRAND 3-STORY SAKURA NURSING HOME (24m x 13m hero landmark!)
      //    Ambulance bay wing, grand drop-off portico, 2F & 3F sunny balconies,
      //    glowing ward windows, teal sakura cross emblem & rooftop skylight!
      // ----------------------------------------------------------------------
      const hTotal = 11.1;
      // Main 3-story architectural sanctuary block
      addLocalBox(bVox, cx, cz, f, 0, baseY + hTotal * 0.5, -0.5, w - 0.8, hTotal, d - 1.2, def.wallHex);
      // Warm cedar wood vertical accent ribs & stone ground plinth
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.75, -0.5, w - 0.6, 1.5, d - 1.0, '#CBD8D7');
      for (const rx of [-10.8, -6.2, -2.6, 2.6, 6.2, 10.8]) {
        addLocalBox(bVox, cx, cz, f, rx, baseY + hTotal * 0.5, halfD - 1.04, 0.34, hTotal, 0.24, KYOTO.woodLight);
      }

      // Grand Covered Drop-Off Portico Canopy over Main Entrance
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.45, halfD - 0.1, 7.2, 0.36, 2.4, '#4FA8D8');
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.72, halfD - 0.1, 7.5, 0.16, 2.65, '#F4FAF9');
      for (const px of [-3.1, 3.1]) {
        addLocalBox(bVox, cx, cz, f, px, baseY + 1.72, halfD + 0.85, 0.36, 3.45, 0.36, '#DCE6E8');
      }
      // Double Automatic Glass Reception Doors
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.58, halfD - 1.05, 3.8, 2.85, 0.22, '#2B4458');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 1.56, halfD - 0.98, 3.35, 2.55, 0.08, '#FFF4D8');

      // 2F & 3F Sunlit Resident Balconies with Glass-and-Cedar Railings & Glowing Wards!
      for (const [floorIdx, fy] of [
        [1, baseY + 3.7],
        [2, baseY + 7.4],
      ] as const) {
        // Left & right wing sunny balconies
        for (const side of [-1, 1]) {
          const bx = side * 7.2;
          addLocalBox(bVox, cx, cz, f, bx, fy + 0.14, halfD - 0.42, 7.8, 0.24, 1.3, '#E2ECEC');
          addLocalBox(bVox, cx, cz, f, bx, fy + 1.05, halfD + 0.18, 7.8, 0.12, 0.12, KYOTO.wood);
          addLocalBox(bVox, cx, cz, f, bx, fy + 0.62, halfD + 0.16, 7.6, 0.72, 0.06, '#9ECBE0');
          // Flower boxes on resident balconies
          addLocalBox(bVox, cx, cz, f, bx, fy + 1.22, halfD + 0.14, 3.4, 0.22, 0.24, floorIdx === 1 ? '#F2A9C0' : '#6DB477');
        }
        // Wide glowing ward windows across all 3 bays!
        for (const wx of [-8.8, -5.2, 0, 5.2, 8.8]) {
          addWindowUnit(
            bVox,
            bGlow,
            cx,
            cz,
            f,
            wx,
            fy + 1.85,
            halfD - 1.08,
            wx === 0 ? 3.2 : 2.35,
            1.65,
            '#385468',
            floorIdx === 1 ? '#FFECC0' : '#EBF9F7',
          );
        }
      }
      // 1F Dining & Activity Lounge Panoramic Windows
      for (const wx of [-7.8, 7.8]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.85, halfD - 1.08, 4.6, 1.95, '#385468', '#FFF0C8');
      }

      // Grand Sloped Architectural Slate-Blue Roof + Clerestory Atrium Skylight + Medical Cross Crest!
      addSteppedRoof(bVox, cx, baseY + hTotal, cz - 0.5, w + 0.6, d + 0.2, 2.35, def.roofHex, '#6EC4DC', f, 301);
      addLocalBox(bVox, cx, cz, f, 0, baseY + hTotal + 1.35, halfD - 2.6, 4.4, 1.5, 1.6, '#FFFFFF');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + hTotal + 1.35, halfD - 1.76, 0.46, 1.15, 0.12, '#3AD4C0');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + hTotal + 1.35, halfD - 1.76, 1.15, 0.46, 0.12, '#3AD4C0');

      // East Wing Covered Ambulance Bay Canopy overhanging x = -107..-101.5!
      const ambBayX = cx + halfW + 2.8; // -104.2
      bVox.box(ambBayX, baseY + 3.65, cz + 1.6, 5.6, 0.28, 6.2, '#4FA8D8');
      bVox.box(ambBayX + 2.55, baseY + 1.82, cz - 1.1, 0.26, 3.65, 0.26, '#DCE6E8');
      bVox.box(ambBayX + 2.55, baseY + 1.82, cz + 4.3, 0.26, 3.65, 0.26, '#DCE6E8');

      // Parked Blocky Japanese Ambulance (Kyukyuusha) inside the Ambulance Bay!
      const ax = -104.2;
      const az = 38.2;
      bVox.box(ax, 0.34, az - 1.5, 1.75, 0.56, 0.56, '#242830');
      bVox.box(ax, 0.34, az + 1.5, 1.75, 0.56, 0.56, '#242830');
      bVox.box(ax, 1.28, az - 0.35, 2.0, 1.65, 3.6, '#F7FAF9'); // Main medical van body
      bVox.box(ax, 1.08, az + 1.9, 1.92, 1.25, 1.25, '#F7FAF9'); // Front hood cab
      bVox.box(ax, 1.18, az, 2.06, 0.24, 4.9, '#E0443E'); // Iconic Japanese red ambulance stripe
      bGlow.box(ax, 1.52, az + 2.48, 1.58, 0.55, 0.1, '#B8E4F8'); // Windshield
      bGlow.box(ax, 2.24, az + 1.2, 1.35, 0.24, 0.36, '#FF5448'); // Roof red emergency lightbar
      bGlow.box(ax - 0.65, 0.85, az + 2.55, 0.36, 0.24, 0.08, '#FFF4C8');
      bGlow.box(ax + 0.65, 0.85, az + 2.55, 0.36, 0.24, 0.08, '#FFF4C8');
      ctx.colliders.push({
        id: 'col_ambulance_bay',
        type: 'box',
        minX: ax - 1.3,
        maxX: ax + 1.3,
        minZ: az - 2.3,
        maxZ: az + 2.7,
      });

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'clinic',
        x: signX,
        y: baseY + 4.48,
        z: signZ + 0.85,
        rotY: f,
        w: 5.2,
        h: 1.24,
      });
    } else if (def.id === 't3_pharmacy') {
      // ----------------------------------------------------------------------
      // 2. Sakura Kaigo Pharmacy (2F emerald-mint prescription storefront!)
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.25, -0.3, localW - 0.6, 6.5, localD - 0.8, def.wallHex);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.05, frontDist - 0.15, localW + 0.1, 0.38, 1.25, '#28C295');
      // Glowing emerald pharmacy cross badge on 2F facade
      addLocalBox(bVox, cx, cz, f, 0, baseY + 5.0, frontDist - 0.34, 1.4, 1.4, 0.16, '#FFFFFF');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 5.0, frontDist - 0.24, 0.36, 0.98, 0.1, '#2AE0A8');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 5.0, frontDist - 0.24, 0.98, 0.36, 0.1, '#2AE0A8');
      // Prescription display windows
      for (const wx of [-3.6, 3.6]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.65, frontDist - 0.42, 2.6, 1.85, '#2D6B5E', '#E4FAF4');
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 4.95, frontDist - 0.42, 2.2, 1.45, '#2D6B5E', '#FFF4D8');
      }
      addSteppedRoof(bVox, cx, baseY + 6.5, cz - 0.3, localW + 0.2, localD + 0.2, 1.9, def.roofHex, '#5AD4B0', f, 311);

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'clinic',
        x: signX,
        y: baseY + 3.82,
        z: signZ + 0.3,
        rotY: f,
        w: 3.6,
        h: 1.1,
      });
    } else if (def.id === 't3_rehab_studio') {
      // ----------------------------------------------------------------------
      // 3. Mobility & Rehab Studio (2F panoramic glass & warm cedar beams!)
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.4, -0.3, localW - 0.7, 6.8, localD - 0.8, def.wallHex);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.6, -0.3, localW - 0.5, 1.2, localD - 0.65, KYOTO.wood);
      // Panoramic glass therapy bays showing warm sunlit interior
      for (const wx of [-4.0, 4.0]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.95, frontDist - 0.42, 3.1, 2.1, '#466A82', '#E8F7FA');
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 5.1, frontDist - 0.42, 3.1, 1.75, '#466A82', '#FFF3D4');
      }
      // Cedar-framed wheelchair entry portico
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.1, frontDist + 0.05, 4.4, 0.26, 1.55, '#5CA6D6');
      addSteppedRoof(bVox, cx, baseY + 6.8, cz - 0.3, localW + 0.3, localD + 0.3, 2.1, def.roofHex, KYOTO.woodLight, f, 321);

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'clinic',
        x: signX,
        y: baseY + 3.84,
        z: signZ + 0.62,
        rotY: f,
        w: 4.1,
        h: 1.15,
      });
    } else if (def.id === 't3_care_dorm') {
      // ----------------------------------------------------------------------
      // 4. Caregiver 3F Dormitory (3-story staff housing with balconies & solar roof!)
      // ----------------------------------------------------------------------
      const hDorm = 10.2;
      addLocalBox(bVox, cx, cz, f, 0, baseY + hDorm * 0.5, -0.3, localW - 0.8, hDorm, localD - 0.9, def.wallHex);
      for (const fy of [3.4, 6.8, 10.1]) {
        addLocalBox(bVox, cx, cz, f, 0, baseY + fy, -0.3, localW - 0.4, 0.24, localD - 0.55, '#6C78B4');
      }
      // 2F & 3F Dorm balconies & warm study windows
      for (const fy of [baseY + 3.4, baseY + 6.8]) {
        addLocalBox(bVox, cx, cz, f, 0, fy + 0.14, frontDist - 0.25, localW - 1.6, 0.2, 1.0, '#7886C4');
        addLocalBox(bVox, cx, cz, f, 0, fy + 1.05, frontDist + 0.22, localW - 1.6, 0.1, 0.1, '#2D3446');
        for (const wx of [-3.6, 0, 3.6]) {
          addWindowUnit(bVox, bGlow, cx, cz, f, wx, fy + 1.75, frontDist - 0.72, 1.8, 1.45, '#3A4256', '#FFEAB6');
        }
      }
      // Rooftop angled solar panel array
      for (const sx of [-3.2, 0, 3.2]) {
        addLocalBox(bVox, cx, cz, f, sx, baseY + hDorm + 0.55, -0.4, 2.4, 0.12, 2.2, '#223B5C');
      }
      // Ground entrance awning & bicycle nook
      addLocalBox(bVox, cx, cz, f, 0, baseY + 2.85, frontDist - 0.05, 3.4, 0.22, 1.25, '#7A8AD8');

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX,
        y: baseY + 3.88,
        z: signZ - 0.25,
        rotY: f,
        w: 3.9,
        h: 1.12,
      });
    } else if (def.id === 't3_day_center') {
      // ----------------------------------------------------------------------
      // 5. Komorebi Elder Day Center (warm cedar timber engawa & shoji halls!)
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.2, -0.4, localW - 0.8, 6.4, localD - 1.1, def.wallHex);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.75, -0.4, localW - 0.64, 1.5, localD - 0.95, KYOTO.wood);
      // Warm sunlit timber engawa deck across front
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.22, frontDist - 0.3, localW - 1.2, 0.28, 1.3, KYOTO.woodLight);
      for (const wx of [-4.0, 4.0]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.85, frontDist - 0.92, 2.9, 2.0, KYOTO.woodDark, '#FFE4A4');
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 4.95, frontDist - 0.92, 2.6, 1.5, KYOTO.woodDark, '#FFE8B0');
      }
      addSteppedRoof(bVox, cx, baseY + 6.4, cz + 0.4, localW + 0.5, localD + 0.4, 2.2, def.roofHex, KYOTO.gold, f, 341);

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX,
        y: baseY + 3.6,
        z: signZ,
        rotY: f,
        w: 4.1,
        h: 1.15,
      });
    } else {
      // ----------------------------------------------------------------------
      // 6. Family Support House (facing East +X toward Central Garden Ave!)
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.1, -0.35, localW - 0.8, 6.2, localD - 0.9, def.wallHex);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.8, -0.35, localW - 0.65, 1.6, localD - 0.78, '#5E536E');
      for (const wx of [-2.8, 2.8]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.8, frontDist - 0.76, 1.75, 1.55, KYOTO.woodDark, '#FFE6A6');
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 4.75, frontDist - 0.76, 1.85, 1.4, KYOTO.woodDark, '#FFEAB6');
      }
      addLocalBox(bVox, cx, cz, f, 0, baseY + 2.95, frontDist - 0.1, 3.6, 0.24, 1.2, '#9C78C4');
      addSteppedRoof(
        bVox,
        cx - 0.35 * Math.sin(f),
        baseY + 6.2,
        cz - 0.35 * Math.cos(f),
        localW + 0.4,
        localD + 0.4,
        2.1,
        def.roofHex,
        '#C8A6E8',
        f,
        351,
      );

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX + 0.34,
        y: baseY + 3.72,
        z: signZ,
        rotY: f,
        w: 3.7,
        h: 1.1,
      });
    }
  }

  const bMesh = bVox.mesh(ctx.toonKit, { outline: false });
  bMesh.castShadow = true;
  bMesh.receiveShadow = true;
  ctx.ownedGeos.push(bMesh.geometry);
  ctx.group.add(bMesh);

  const gMesh = bGlow.mesh(ctx.toonKit, { outline: false, unlit: true });
  ctx.ownedGeos.push(gMesh.geometry);
  ctx.group.add(gMesh);
}

// ============================================================================
// Calm Coastal/Pine Garden Terrain, Zen Raked Gravel Court, Healing Koi Pond,
// Braille Tenji Blocks, Autumn Maples, Pines & Fast-Travel Bus Shelter
// ============================================================================
interface CarePondAnim {
  koiMesh: THREE.InstancedMesh;
  koiSpecs: ReadonlyArray<{ cx: number; cz: number; rx: number; rz: number; speed: number; phase: number; scale: number }>;
  petalMesh: THREE.InstancedMesh;
  petals: ReadonlyArray<{ x: number; y: number; z: number; vx: number; vy: number; phase: number }>;
}

function buildCareVillageLandscape(ctx: Town3Context): CarePondAnim {
  // --------------------------------------------------------------------------
  // 1. Disjoint Coastal Pine Meadow around Recessed Healing Koi Pond (-108..-86, 109..125)
  // --------------------------------------------------------------------------
  // West meadow strip: x -176.5..-108.0, z 20.5..137.0
  addPlaneRect(ctx, -176.5, -108.0, 20.5, 137.0, OW_Y.BASE_MEADOW, ctx.mats.mountainGround, { uvScale: 0.12 });
  // East meadow strip: x -86.0..-61.0, z 20.5..137.0
  addPlaneRect(ctx, -86.0, -61.0, 20.5, 137.0, OW_Y.BASE_MEADOW, ctx.mats.mountainGround, { uvScale: 0.12 });
  // Center-North meadow above Koi Pond: x -108.0..-86.0, z 20.5..109.0
  addPlaneRect(ctx, -108.0, -86.0, 20.5, 109.0, OW_Y.BASE_MEADOW, ctx.mats.mountainGround, { uvScale: 0.12 });
  // Center-South meadow below Koi Pond: x -108.0..-86.0, z 125.0..137.0
  addPlaneRect(ctx, -108.0, -86.0, 125.0, 137.0, OW_Y.BASE_MEADOW, ctx.mats.mountainGround, { uvScale: 0.12 });

  // --------------------------------------------------------------------------
  // 2. Disjoint Care Boulevard, Stepped Garden Paths & Entry Aprons (y = 0.00!)
  // --------------------------------------------------------------------------
  const addRoad = (id: string, x0: number, x1: number, z0: number, z1: number, kind: 'road' | 'plaza' = 'road', mat?: THREE.Material) => {
    ctx.parcels.push({ id, kind, minX: x0, maxX: x1, minZ: z0, maxZ: z1, y: OW_Y.ROAD_BED });
    addPlaneRect(ctx, x0, x1, z0, z1, OW_Y.ROAD_BED, mat ?? ctx.mats.asphaltRoad, {
      thickness: 0.1,
      uvScale: mat === ctx.mats.wetCobblestone ? 0.24 : 0.18,
    });
  };

  // Main East-West Care Boulevard (z: 74.0..82.0, joins Town 1 at -61.0 & West Onsen Valley at -176.5!)
  addRoad('t3_road_ew_e', -115.0, -61.0, 74.0, 82.0);
  addRoad('t3_road_center_x', -123.0, -115.0, 74.0, 82.0, 'road', ctx.mats.wetCobblestone);
  addRoad('t3_road_ew_w', -176.5, -123.0, 74.0, 82.0);

  // Central Nursing Home Grand Avenue (x: -123.0..-115.0, continues straight South to z=137.0 Medical Campus!)
  addRoad('t3_road_ns_n', -123.0, -115.0, 44.3, 74.0, 'road', ctx.mats.wetCobblestone);
  addRoad('t3_road_ns_s', -123.0, -115.0, 82.0, 137.0, 'road', ctx.mats.wetCobblestone);

  // Nursing Home Grand Forecourt & Ambulance Driveway + North Cedar Onsen Trail Connector (x:-140..-134, z:20.5..44.3)
  addRoad('t3_forecourt_w', -140.0, -123.0, 44.3, 52.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('t3_road_north_onsen', -140.0, -134.0, 20.5, 44.3, 'road', ctx.mats.wetCobblestone);
  addRoad('t3_forecourt_e', -115.0, -98.0, 44.3, 52.0, 'plaza', ctx.mats.asphaltRoad);
  // Ambulance bay paved apron extending north to ambulance van!
  addRoad('t3_amb_apron', -106.6, -100.5, 34.5, 44.3, 'plaza', ctx.mats.asphaltRoad);

  // Flush y = 0.00 granite walkways bridging building exitPos to Care Boulevard (ZERO overlap!)
  addRoad('t3_apron_pharm', -98.5, -85.5, 68.8, 74.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('t3_apron_rehab', -153.0, -139.0, 68.8, 74.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('t3_apron_dorm', -99.0, -85.0, 82.0, 87.7, 'plaza', ctx.mats.wetCobblestone);
  addRoad('t3_apron_day', -153.0, -139.0, 82.0, 87.7, 'plaza', ctx.mats.wetCobblestone);
  // Family Support House garden path connecting East door [-139.1, 118] to Central South Ave!
  addRoad('t3_path_family', -138.2, -123.0, 114.5, 121.5, 'plaza', ctx.mats.wetCobblestone);
  // Healing Koi Pond West viewing terrace path
  addRoad('t3_path_pond', -115.0, -108.0, 114.0, 120.5, 'plaza', ctx.mats.wetCobblestone);

  // --------------------------------------------------------------------------
  // 3. Universal-Design Tactile Yellow Braille Paving Blocks (Tenji Blocks!)
  //    & Crosswalks at OW_Y.ROAD_MARKING (0.028) — authentic Japanese Kaigo!
  // --------------------------------------------------------------------------
  const markVox = new VoxelBuilder();
  // Tactile yellow Braille guiding strip along Main Care Blvd south edge & up to Nursing Home!
  for (let x = -152; x <= -66; x += 2.2) {
    if (x > -124 && x < -114) continue;
    markVox.box(x, OW_Y.ROAD_MARKING - 0.005, 81.2, 1.85, 0.01, 0.42, '#E8C23E');
  }
  for (let z = 47.0; z <= 72.5; z += 2.2) {
    markVox.box(-119.0, OW_Y.ROAD_MARKING - 0.005, z, 0.42, 0.01, 1.85, '#E8C23E');
  }
  // White crosswalk zebra bands at Central Garden Crossroads (-119, 78)
  for (const cx of [-124.2, -113.8]) {
    for (let sz = 75.0; sz <= 81.0; sz += 1.0) {
      markVox.box(cx, OW_Y.ROAD_MARKING - 0.004, sz, 1.5, 0.01, 0.46, '#EAE8E0');
    }
  }
  const markMesh = markVox.mesh(ctx.toonKit, { outline: false });
  markMesh.receiveShadow = true;
  ctx.ownedGeos.push(markMesh.geometry);
  ctx.group.add(markMesh);

  // --------------------------------------------------------------------------
  // 4. Stone Zen Raked Gravel Court (Karesansui: x -136..-124.5, z 101.5..112.5)
  // --------------------------------------------------------------------------
  ctx.parcels.push({
    id: 'plaza_zen_court',
    kind: 'plaza',
    minX: -136.0,
    maxX: -124.5,
    minZ: 101.5,
    maxZ: 112.5,
    y: 0.06,
  });
  addPlaneRect(ctx, -135.6, -124.9, 101.9, 112.1, 0.06, ctx.mats.zenGravel, { thickness: 0.14, uvScale: 0.25 });

  const v = ctx.staticVox;
  const g = ctx.glowVox;

  // Low granite Zen garden perimeter curbing
  v.box(-130.25, 0.14, 101.7, 11.5, 0.28, 0.36, KYOTO.stoneDark);
  v.box(-130.25, 0.14, 112.3, 11.5, 0.28, 0.36, KYOTO.stoneDark);
  v.box(-135.8, 0.14, 107.0, 0.36, 0.28, 10.6, KYOTO.stoneDark);
  v.box(-124.7, 0.14, 107.0, 0.36, 0.28, 10.6, KYOTO.stoneDark);

  // Sculptural Mossy Zen Rock Triads & Stone Tsukubai Basin
  const zenRocks: ReadonlyArray<[number, number, number, number]> = [
    [-132.5, 105.2, 1.35, 1.15],
    [-131.1, 105.8, 0.85, 0.72],
    [-133.4, 106.2, 0.75, 0.6],
    [-127.6, 109.0, 1.25, 0.95],
    [-126.5, 108.4, 0.72, 0.58],
  ];
  for (let i = 0; i < zenRocks.length; i += 1) {
    const [rx, rz, rw, rh] = zenRocks[i];
    v.box(rx, 0.06 + rh * 0.45, rz, rw, rh, rw * 0.88, jitter(KYOTO.stoneDark, 0.08, i * 19), i * 0.5);
    v.box(rx, 0.06 + rh * 0.92, rz, rw * 0.65, 0.14, rw * 0.6, '#508C54', i * 0.4);
  }
  ctx.colliders.push({
    id: 'col_zen_court',
    type: 'box',
    minX: -136.0,
    maxX: -124.5,
    minZ: 101.5,
    maxZ: 112.5,
  });

  // --------------------------------------------------------------------------
  // 5. Healing Koi Pond (x: -108..-86, z: 109..125) + Wooden Viewing Deck + 10 Koi
  // --------------------------------------------------------------------------
  ctx.parcels.push({
    id: 't3_healing_pond',
    kind: 'water',
    minX: -108.0,
    maxX: -86.0,
    minZ: 109.0,
    maxZ: 125.0,
    y: OW_Y.WATER_SURFACE,
  });
  addPlaneRect(ctx, -107.2, -86.8, 109.8, 124.2, -1.25, ctx.mats.wetCobblestone, { receiveShadow: false });
  // Mossy stone pond rim walls
  const pondRimH = 1.45;
  const pondRimY = OW_Y.SIDEWALK - pondRimH * 0.5;
  for (const [bx, bz, bw, bd] of [
    [-97.0, 109.4, 22.0, 0.85],
    [-97.0, 124.6, 22.0, 0.85],
    [-107.6, 117.0, 0.85, 16.0],
    [-86.4, 117.0, 0.85, 16.0],
  ] as const) {
    const geo = new THREE.BoxGeometry(bw, pondRimH, bd);
    ctx.ownedGeos.push(geo);
    const wall = new THREE.Mesh(geo, ctx.mats.mossyCanalWall);
    wall.position.set(bx, pondRimY, bz);
    wall.receiveShadow = true;
    ctx.group.add(wall);
  }
  // Shimmering animated healing pond water at OW_Y.WATER_SURFACE (-0.35)
  const pWaterGeo = new THREE.PlaneGeometry(20.6, 14.6, 24, 18);
  ctx.ownedGeos.push(pWaterGeo);
  const pWaterMesh = new THREE.Mesh(pWaterGeo, ctx.mats.water);
  pWaterMesh.rotation.x = -Math.PI / 2;
  pWaterMesh.position.set(-97.0, OW_Y.WATER_SURFACE, 117.0);
  pWaterMesh.raycast = () => {};
  ctx.group.add(pWaterMesh);

  // Wooden Cedar Viewing Deck & Shishi-odoshi bamboo spout on West rim (-108.5, 117.2)
  v.box(-109.0, 0.16, 117.2, 2.8, 0.24, 5.4, KYOTO.woodLight);
  v.box(-107.7, 0.65, 114.6, 0.14, 0.95, 0.14, KYOTO.woodDark);
  v.box(-107.7, 0.65, 119.8, 0.14, 0.95, 0.14, KYOTO.woodDark);
  v.box(-107.7, 1.05, 117.2, 0.12, 0.1, 5.3, KYOTO.wood);
  // Floating green lily pads & pink lotus blossoms on the healing pond
  for (const [lx, lz, hasLotus] of [
    [-103.5, 113.0, true],
    [-101.2, 121.2, true],
    [-93.0, 112.5, false],
    [-91.5, 120.5, true],
    [-98.5, 117.5, false],
    [-89.5, 115.8, true],
  ] as const) {
    v.cyl(lx, OW_Y.WATER_SURFACE - 0.01, OW_Y.WATER_SURFACE + 0.04, lz, 0.52, '#3D8C5A', 8);
    if (hasLotus) {
      v.box(lx, OW_Y.WATER_SURFACE + 0.12, lz, 0.34, 0.14, 0.34, '#F6B0C8', lx);
      v.box(lx, OW_Y.WATER_SURFACE + 0.2, lz, 0.14, 0.1, 0.14, '#F8D466');
    }
  }
  ctx.colliders.push({
    id: 'col_healing_pond',
    type: 'box',
    minX: -108.0,
    maxX: -86.0,
    minZ: 109.0,
    maxZ: 125.0,
  });

  // 10 Animated Healing Koi Fish in the Pond
  const koiVox = new VoxelBuilder();
  koiVox.box(0, 0, 0, 0.22, 0.14, 0.54, '#FFFFFF');
  koiVox.box(0, 0.03, 0.12, 0.23, 0.1, 0.22, '#F05A2B');
  koiVox.box(0, 0.01, -0.34, 0.06, 0.16, 0.24, '#F5B842');
  const koiGeo = koiVox.geometry();
  ctx.ownedGeos.push(koiGeo);
  const koiMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });
  ctx.ownedMats.push(koiMat);
  const koiSpecs = Array.from({ length: 10 }, (_, i) => ({
    cx: -97.0 + ((i % 3) - 1) * 4.5,
    cz: 117.0 + (Math.floor(i / 3) - 1.5) * 2.6,
    rx: 2.6 + (i % 3) * 0.9,
    rz: 1.5 + (i % 2) * 0.8,
    speed: 0.35 + (i % 4) * 0.08,
    phase: i * 1.4,
    scale: 0.85 + (i % 3) * 0.15,
  }));
  const koiMesh = new THREE.InstancedMesh(koiGeo, koiMat, koiSpecs.length);
  const koiColors = ['#FF7040', '#F6C648', '#FFFFFF', '#E64C3C'];
  for (let i = 0; i < koiSpecs.length; i += 1) {
    koiMesh.setColorAt(i, new THREE.Color(koiColors[i % koiColors.length]));
  }
  if (koiMesh.instanceColor) koiMesh.instanceColor.needsUpdate = true;
  koiMesh.raycast = () => {};
  ctx.group.add(koiMesh);

  // --------------------------------------------------------------------------
  // 6. Fast-Travel Care Village Bus Stop Shelter at [-82, 0, 81.5]!
  //    Shelter sits safely at [-82, 0, 83.6] so [-82, 0, 81.5] is 100% open!
  // --------------------------------------------------------------------------
  v.box(-82.0, 2.72, 83.8, 4.2, 0.22, 1.85, '#4FA8D8');
  for (const sx of [-83.8, -80.2]) {
    v.box(sx, 1.36, 84.55, 0.16, 2.72, 0.16, '#E4EEF0');
    v.box(sx, 1.36, 83.1, 0.14, 2.72, 0.14, '#E4EEF0');
  }
  v.box(-82.0, 1.45, 84.6, 3.6, 2.1, 0.12, '#DDECF0');
  v.box(-82.0, 0.45, 84.0, 2.6, 0.14, 0.56, KYOTO.woodLight);
  v.box(-82.0, 0.22, 84.0, 2.2, 0.38, 0.4, '#3E5468');
  // Bus Stop Pole
  v.cyl(-79.4, 0, 2.55, 82.9, 0.08, '#366884', 8);
  v.box(-79.4, 2.55, 82.9, 0.64, 0.64, 0.14, '#4FA8D8');
  g.box(-79.4, 2.55, 82.82, 0.48, 0.48, 0.04, '#E8FAF8');
  addWarmHalo(ctx, -79.4, 2.55, 82.8, 1.65, '#7EE0EE');
  ctx.colliders.push({
    id: 'col_t3_bus_shelter',
    type: 'box',
    minX: -84.2,
    maxX: -79.1,
    minZ: 82.7,
    maxZ: 84.8,
  });

  // --------------------------------------------------------------------------
  // 7. Instanced Coastal Pines, Autumn Maples (Momiji) & Blossoming Sakura Groves!
  // --------------------------------------------------------------------------
  const pinePositions: ReadonlyArray<[number, number, number]> = [
    [-168, 28, 1.3],
    [-156, 26, 1.25],
    [-144.5, 26, 1.2],
    [-96, 26, 1.25],
    [-80, 26, 1.3],
    [-68, 28, 1.2],
    [-170, 46, 1.28],
    [-170, 64, 1.24],
    [-170, 92, 1.26],
    [-170, 116, 1.3],
    [-162, 130, 1.25],
    [-142, 131, 1.2],
    [-126, 131, 1.22],
    [-108, 131, 1.26],
    [-86, 131, 1.24],
    [-70, 128, 1.28],
    [-70, 108, 1.2],
    [-70, 52, 1.18],
    [-76, 40, 1.15],
  ];
  const pineVox = new VoxelBuilder();
  pineVox.cyl(0, 0, 2.4, 0, 0.3, '#4E3728', 7, 0.22);
  pineVox.box(0, 3.0, 0, 3.2, 1.15, 3.2, '#2B5B42');
  pineVox.box(0, 4.15, 0, 2.45, 1.1, 2.45, '#356E4F');
  pineVox.box(0, 5.2, 0, 1.6, 1.0, 1.6, '#407F5B');
  pineVox.box(0, 6.0, 0, 0.85, 0.72, 0.85, '#4A8E66');
  const pineGeo = pineVox.geometry();
  ctx.ownedGeos.push(pineGeo);
  const pineInst = new THREE.InstancedMesh(pineGeo, ctx.toonKit.vertexToonMat, pinePositions.length);
  pineInst.castShadow = true;
  pineInst.receiveShadow = true;
  pinePositions.forEach(([tx, tz, sc], idx) => {
    _dummy.position.set(tx, -0.05, tz);
    _dummy.rotation.set(0, idx * 0.9, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    pineInst.setMatrixAt(idx, _dummy.matrix);
    ctx.colliders.push({ id: `col_pine_${idx}`, type: 'circle', x: tx, z: tz, r: 0.55 * sc });
  });
  pineInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(pineInst);

  // Fiery Kyoto Autumn Maples (Momiji) around Zen Court, Pond & Care Avenues!
  const maplePositions: ReadonlyArray<[number, number, number]> = [
    [-137.5, 103.5, 1.15],
    [-125.0, 100.2, 1.1],
    [-110.5, 108.5, 1.2],
    [-84.0, 109.5, 1.18],
    [-83.5, 123.5, 1.22],
    [-109.5, 125.5, 1.15],
    [-135.5, 53.5, 1.12],
    [-105.5, 53.5, 1.14],
    [-76.0, 64.0, 1.1],
    [-76.0, 94.0, 1.14],
    [-158.0, 108.0, 1.16],
    [-158.0, 52.0, 1.12],
  ];
  const mapleVox = new VoxelBuilder();
  mapleVox.cyl(0, 0, 2.5, 0, 0.26, '#5A3A28', 7, 0.18);
  mapleVox.box(0, 3.55, 0, 3.1, 1.45, 3.0, '#C94B38');
  mapleVox.box(-1.05, 3.2, 0.6, 1.9, 1.1, 1.85, '#DF6A3C');
  mapleVox.box(1.0, 3.35, -0.55, 1.85, 1.1, 1.8, '#A8382A');
  mapleVox.box(0, 4.4, 0, 1.8, 0.85, 1.8, '#E88242');
  const mapleGeo = mapleVox.geometry();
  ctx.ownedGeos.push(mapleGeo);
  const mapleInst = new THREE.InstancedMesh(mapleGeo, ctx.toonKit.vertexToonMat, maplePositions.length);
  mapleInst.castShadow = true;
  mapleInst.receiveShadow = true;
  maplePositions.forEach(([mx, mz, sc], idx) => {
    _dummy.position.set(mx, -0.05, mz);
    _dummy.rotation.set(0, idx * 1.27, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    mapleInst.setMatrixAt(idx, _dummy.matrix);
    ctx.colliders.push({ id: `col_maple_${idx}`, type: 'circle', x: mx, z: mz, r: 0.48 * sc });
  });
  mapleInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(mapleInst);

  // Soft Sakura Trees framing the Grand Nursing Home Avenue & Entry!
  const sakuraPositions: ReadonlyArray<[number, number, number]> = [
    [-125.0, 57.0, 1.16],
    [-113.0, 57.0, 1.16],
    [-125.0, 68.5, 1.14],
    [-113.0, 68.5, 1.14],
    [-143.5, 36.0, 1.16],
    [-93.0, 40.0, 1.18],
    [-125.5, 86.0, 1.12],
    [-112.5, 86.0, 1.12],
    [-70.5, 70.0, 1.15],
    [-70.5, 86.0, 1.15],
  ];
  const sakuraVox = new VoxelBuilder();
  sakuraVox.cyl(0, 0, 2.6, 0, 0.28, '#5E3D28', 7, 0.2);
  sakuraVox.box(0, 3.7, 0, 3.2, 1.45, 3.0, KYOTO.sakura);
  sakuraVox.box(-1.0, 3.35, 0.5, 1.9, 1.15, 1.85, KYOTO.sakuraDeep);
  sakuraVox.box(0.95, 3.45, -0.45, 1.85, 1.15, 1.85, KYOTO.sakuraLight);
  const sakuraGeo = sakuraVox.geometry();
  ctx.ownedGeos.push(sakuraGeo);
  const sakuraInst = new THREE.InstancedMesh(sakuraGeo, ctx.toonKit.vertexToonMat, sakuraPositions.length);
  sakuraInst.castShadow = true;
  sakuraInst.receiveShadow = true;
  sakuraPositions.forEach(([sx, sz, sc], idx) => {
    _dummy.position.set(sx, -0.04, sz);
    _dummy.rotation.set(0, idx * 1.1, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    sakuraInst.setMatrixAt(idx, _dummy.matrix);
    ctx.colliders.push({ id: `col_t3_sakura_${idx}`, type: 'circle', x: sx, z: sz, r: 0.48 * sc });
  });
  sakuraInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(sakuraInst);

  // --------------------------------------------------------------------------
  // 8. Instanced Warm Garden Lanterns, Rest Benches & Drifting Petals
  // --------------------------------------------------------------------------
  const lampPositions: ReadonlyArray<[number, number]> = [
    [-72.0, 73.2],
    [-72.0, 82.8],
    [-104.0, 73.2],
    [-104.0, 82.8],
    [-133.0, 73.2],
    [-133.0, 82.8],
    [-158.0, 73.2],
    [-158.0, 82.8],
    [-123.6, 53.0],
    [-114.4, 53.0],
    [-123.6, 65.0],
    [-114.4, 65.0],
    [-123.6, 94.0],
    [-114.4, 94.0],
    [-123.6, 111.0],
    [-114.4, 111.0],
    [-108.5, 111.0],
    [-108.5, 123.5],
  ];
  const lampVox = new VoxelBuilder();
  lampVox.cyl(0, 0, 0.3, 0, 0.24, KYOTO.stoneDark, 6);
  lampVox.cyl(0, 0.3, 2.8, 0, 0.09, '#3A4A58', 6, 0.075);
  lampVox.box(0, 3.25, 0, 0.46, 0.14, 0.46, '#364A5E');
  const lampGeo = lampVox.geometry();
  ctx.ownedGeos.push(lampGeo);
  const lampInst = new THREE.InstancedMesh(lampGeo, ctx.toonKit.vertexToonMat, lampPositions.length);
  lampInst.castShadow = true;

  const globeGeo = new THREE.BoxGeometry(0.28, 0.34, 0.28);
  ctx.ownedGeos.push(globeGeo);
  const globeMat = new THREE.MeshBasicMaterial({ color: '#FFE7A8', toneMapped: false });
  ctx.ownedMats.push(globeMat);
  const globeInst = new THREE.InstancedMesh(globeGeo, globeMat, lampPositions.length);

  lampPositions.forEach(([lx, lz], idx) => {
    _dummy.position.set(lx, 0, lz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    lampInst.setMatrixAt(idx, _dummy.matrix);
    _dummy.position.set(lx, 3.0, lz);
    _dummy.updateMatrix();
    globeInst.setMatrixAt(idx, _dummy.matrix);
    addWarmHalo(ctx, lx, 3.0, lz, 2.0, '#FFD27A');
    ctx.colliders.push({ id: `col_t3_lamp_${idx}`, type: 'circle', x: lx, z: lz, r: 0.28 });
  });
  lampInst.instanceMatrix.needsUpdate = true;
  globeInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(lampInst, globeInst);

  // Garden rest benches along Care Village avenues & Zen Court
  for (const [bx, bz, ry] of [
    [-129.0, 50.8, 0],
    [-123.6, 106.5, Math.PI / 2],
    [-113.5, 117.2, -Math.PI / 2],
    [-133.5, 83.2, Math.PI],
  ] as const) {
    v.box(bx, 0.46, bz, 2.1, 0.12, 0.62, KYOTO.woodLight, ry);
    v.box(bx, 0.24, bz, 1.8, 0.4, 0.44, KYOTO.woodDark, ry);
    ctx.colliders.push({ id: `col_t3_bench_${bx}_${bz}`, type: 'circle', x: bx, z: bz, r: 0.9 });
  }

  // Gentle falling maple leaves & sakura petals (36 instanced!)
  const petals = Array.from({ length: 36 }, (_, i) => ({
    x: -170 + ((i * 29) % 104),
    y: 1.5 + (i % 6) * 1.15,
    z: 28 + ((i * 31) % 98),
    vx: 0.35 + (i % 3) * 0.12,
    vy: 0.28 + (i % 3) * 0.08,
    phase: i * 1.05,
  }));
  const petalGeo = new THREE.BoxGeometry(0.18, 0.03, 0.14);
  ctx.ownedGeos.push(petalGeo);
  const petalMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 });
  ctx.ownedMats.push(petalMat);
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, petals.length);
  for (let i = 0; i < petals.length; i += 1) {
    petalMesh.setColorAt(i, new THREE.Color(i % 2 === 0 ? '#FFC2D6' : '#E6683C'));
  }
  if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;
  petalMesh.raycast = () => {};
  ctx.group.add(petalMesh);

  return { koiMesh, koiSpecs, petalMesh, petals };
}

// ============================================================================
// Public Export: buildTown3CareVillage
// ============================================================================
export function buildTown3CareVillage(mats: WorldMaterialPack, toonKit: ToonKit): TownBuildResult {
  const group = new THREE.Group();
  group.name = 'town3_sakura_care_village';

  const ctx: Town3Context = {
    group,
    mats,
    toonKit,
    colliders: [],
    parcels: [],
    ownedGeos: [],
    ownedMats: [],
    ownedTex: [],
    signs: [],
    lampHaloMats: [],
    doorPadMats: [],
    staticVox: new VoxelBuilder(),
    glowVox: new VoxelBuilder(),
  };

  const doors = getBuildingsForTown('town3');

  // 1. Coastal pine garden terrain, disjoint roads, Zen court, healing koi pond, trees & bus shelter
  const pondAnim = buildCareVillageLandscape(ctx);
  // 2. Nurse Haruka's East Border Hygiene Sanitization Checkpoint Arch (gate_town3)
  const blockadeGate = buildHygieneCheckpointGate(ctx);
  // 3. 6 Enterable Care Village Buildings (Hero 3F Nursing Home + 5 care halls)
  buildTown3Buildings(ctx, doors);

  // Merge accumulated static voxels into 2 lightweight draw calls
  const staticMesh = ctx.staticVox.mesh(toonKit, { outline: false });
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  ctx.ownedGeos.push(staticMesh.geometry);
  group.add(staticMesh);

  const glowMesh = ctx.glowVox.mesh(toonKit, { outline: false, unlit: true });
  ctx.ownedGeos.push(glowMesh.geometry);
  group.add(glowMesh);

  // Strict Zero-Overlap Parcel Audit!
  assertNoParcelOverlaps(ctx.parcels, { label: 'town3', throwOnOverlap: true });

  // Mount Town 3 Expansion (Hinoki Onsen, Rice Terraces, Ashiyu Footbath, Botanical Dome & Machiya Village!)
  const exp = mountTown3Expansion(group, mats, toonKit, ctx.colliders);

  let prevT = 0;
  const update = (t: number, lamps: number, dtArg?: number) => {
    const dt = dtArg ?? Math.max(0.016, Math.min(0.1, t - prevT));
    prevT = t;

    mats.updateWater(t, lamps);
    blockadeGate.update(dt, t);
    exp.update(t, lamps);

    // Smooth lamp halo glow response
    const haloOpacity = 0.16 + Math.max(0, Math.min(1, lamps)) * 0.56;
    for (let i = 0; i < ctx.lampHaloMats.length; i += 1) {
      ctx.lampHaloMats[i].opacity = haloOpacity * (0.93 + 0.07 * Math.sin(t * 2.1 + i));
    }

    // Welcoming doorway pad pulse
    const padPulse = 0.34 + lamps * 0.32 + Math.sin(t * 2.5) * 0.07;
    for (let i = 0; i < ctx.doorPadMats.length; i += 1) {
      ctx.doorPadMats[i].emissiveIntensity = padPulse;
    }

    // 10 Swimming Healing Koi Fish
    for (let i = 0; i < pondAnim.koiSpecs.length; i += 1) {
      const k = pondAnim.koiSpecs[i];
      const ang = t * k.speed + k.phase;
      const kx = k.cx + Math.cos(ang) * k.rx;
      const kz = k.cz + Math.sin(ang) * k.rz;
      const dx = -Math.sin(ang) * k.rx * k.speed;
      const dz = Math.cos(ang) * k.rz * k.speed;
      const yaw = Math.atan2(dx, dz) + Math.sin(t * 6.8 + k.phase) * 0.14;
      _dummy.position.set(kx, OW_Y.WATER_SURFACE - 0.14, kz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.setScalar(k.scale);
      _dummy.updateMatrix();
      pondAnim.koiMesh.setMatrixAt(i, _dummy.matrix);
    }
    pondAnim.koiMesh.instanceMatrix.needsUpdate = true;

    // Drifting Sakura Petals & Autumn Maple Leaves
    for (let i = 0; i < pondAnim.petals.length; i += 1) {
      const p = pondAnim.petals[i];
      const py = 0.25 + ((((p.y - t * p.vy) % 7.2) + 7.2) % 7.2);
      const px = -172 + ((((p.x + t * p.vx + Math.sin(t * 1.1 + p.phase) * 1.1 + 172) % 108) + 108) % 108);
      const pz = p.z + Math.cos(t * 0.85 + p.phase) * 0.8;
      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(t * 1.4 + p.phase, t * 0.9, t * 1.2);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      pondAnim.petalMesh.setMatrixAt(i, _dummy.matrix);
    }
    pondAnim.petalMesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0.35, 0.016);

  const dispose = () => {
    exp.dispose();
    for (const s of ctx.signs) s.dispose();
    for (const g of ctx.ownedGeos) g.dispose();
    for (const m of ctx.ownedMats) m.dispose();
    for (const tx of ctx.ownedTex) tx.dispose();
  };

  return {
    townId: 'town3',
    group,
    colliders: ctx.colliders,
    doors,
    parcels: ctx.parcels,
    busStopPos: TOWN_MAP.town3.busStopPos,
    blockadeGate,
    getTerrainY: (x: number, z: number) => getTownGroundY('town3', x, z),
    update,
    dispose,
  };
}

export const build = buildTown3CareVillage;

const town3Module: TownChunkModule = { build: buildTown3CareVillage };
export default town3Module;
