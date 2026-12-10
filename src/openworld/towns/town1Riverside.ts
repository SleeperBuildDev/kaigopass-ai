// Town 1 (FREE Flagship): Kamo Riverside & Residential Ward
// Bounds: x -60..60, z 21..136 | Seamless North Gateway from Town 0 (z = 20.4)
// Strictly ZERO Z-fighting (OW_Y elevation stack), ZERO parcel overlaps, ZERO Unicode emojis,
// mobile-optimized (instanced props + merged VoxelBuilder geometry + shared WorldMaterialPack).

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, jitter, shade, type ToonKit } from '../../components/kaigoVoxel';
import { getBuildingsForTown } from '../worldContent';
import { createShopSignCanvas, type ShopSignBundle, type WorldMaterialPack } from '../worldMaterials';
import {
  OW_Y,
  TOWN_MAP,
  assertNoParcelOverlaps,
  getTownGroundY,
  type BuildingDoorDef,
  type ColliderBox,
  type ParcelBox,
  type TownBuildResult,
  type TownChunkModule,
} from '../worldTypes';
import { mountTown1Expansion } from './town1Expansion';
import { mountTown1Landmarks } from '../town1Landmarks';

// ============================================================================
// Geometry & Transform Helpers
// ============================================================================
const _dummy = new THREE.Object3D();
const _m4 = new THREE.Matrix4();

function bridgeArchY(z: number): number {
  const t = Math.max(0, Math.min(1, (z - 55) / 14));
  return Math.sin(Math.PI * t) * OW_Y.BRIDGE_DECK;
}

function bridgeSlopeX(z: number): number {
  const t = Math.max(0, Math.min(1, (z - 55) / 14));
  const dyDz = (Math.PI / 14) * Math.cos(Math.PI * t) * OW_Y.BRIDGE_DECK;
  return -Math.atan(dyDz);
}

interface Town1Context {
  group: THREE.Group;
  mats: WorldMaterialPack;
  toonKit: ToonKit;
  colliders: ColliderBox[];
  parcels: ParcelBox[];
  ownedGeos: THREE.BufferGeometry[];
  ownedMats: THREE.Material[];
  ownedTex: THREE.Texture[];
  signs: ShopSignBundle[];
  lampHaloSprites: THREE.Sprite[];
  lampHaloMats: THREE.SpriteMaterial[];
  doorPadMats: THREE.MeshStandardMaterial[];
  staticVox: VoxelBuilder;
  glowVox: VoxelBuilder;
}

function addPlaneRect(
  ctx: Town1Context,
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
    // Scale top UVs proportionally so procedural road/sidewalk textures never stretch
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

function addSignBoard(
  ctx: Town1Context,
  opts: {
    titleMy: string;
    titleJp: string;
    titleEn?: string;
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
    titleEn: opts.titleEn,
    accentHex: opts.accentHex,
    style: opts.style ?? 'wood',
  });
  ctx.signs.push(bundle);

  const frameGeo = new THREE.BoxGeometry(opts.w + 0.18, opts.h + 0.16, 0.12);
  ctx.ownedGeos.push(frameGeo);
  const frameMesh = new THREE.Mesh(frameGeo, ctx.mats.yakisugiWood);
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

function addWarmHalo(
  ctx: Town1Context,
  x: number,
  y: number,
  z: number,
  scale: number,
  colorHex = '#FFC266',
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: ctx.mats.haloTexture,
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.42,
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
  ctx.lampHaloSprites.push(sprite);
  ctx.group.add(sprite);
  return sprite;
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

function addSteppedKawaraRoof(
  v: VoxelBuilder,
  cx: number,
  yBase: number,
  cz: number,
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
    addLocalBox(v, cx, cz, facingY, 0, y + h * 0.5, 0, w, h, d, shade(tileHex, 0.92 + t * 0.12));
  }
  // Eave trim fascia
  addLocalBox(v, cx, cz, facingY, 0, yBase + 0.05, 0, width + 0.28, 0.14, depth + 0.28, trimHex);
  // Corner upturned ornaments
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLocalBox(
        v,
        cx,
        cz,
        facingY,
        sx * (width * 0.5 + 0.1),
        yBase + 0.18,
        sz * (depth * 0.5 + 0.08),
        0.28,
        0.18,
        0.28,
        trimHex,
      );
    }
  }
  // Ridge beam + gold end caps
  const ridgeW = width * 0.66;
  addLocalBox(v, cx, cz, facingY, 0, yBase + height + 0.14, 0, ridgeW, 0.24, 0.34, jitter(tileHex, 0.05, seed));
  for (const sx of [-1, 1]) {
    addLocalBox(v, cx, cz, facingY, sx * (ridgeW * 0.5 + 0.1), yBase + height + 0.24, 0, 0.22, 0.28, 0.36, KYOTO.gold);
  }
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
  frameHex: string = KYOTO.woodDark,
  glowHex = '#FFE6A4',
): void {
  addLocalBox(v, ox, oz, facingY, lx, ly, lz, w + 0.18, h + 0.18, 0.14, frameHex);
  addLocalBox(glow, ox, oz, facingY, lx, ly, lz + 0.04, w, h, 0.08, glowHex);
  // Mullion bars
  addLocalBox(v, ox, oz, facingY, lx, ly, lz + 0.08, 0.06, h, 0.05, frameHex);
  addLocalBox(v, ox, oz, facingY, lx, ly, lz + 0.08, w, 0.06, 0.05, frameHex);
  // Window sill
  addLocalBox(v, ox, oz, facingY, lx, ly - h * 0.5 - 0.1, lz + 0.12, w + 0.28, 0.08, 0.22, shade(frameHex, 1.15));
}

function addDoorwayPortal(
  ctx: Town1Context,
  def: BuildingDoorDef,
  v: VoxelBuilder,
  glow: VoxelBuilder,
): void {
  const [dx, , dz] = def.doorPos;
  const f = def.facingY;

  // Glowing golden-accent welcome pad at exact OW_Y.DOOR_PAD (0.175) — 3.5cm above SIDEWALK (0.14)!
  const padMat = ctx.mats.doorPadGlow.clone();
  padMat.color = new THREE.Color(def.accentHex).lerp(new THREE.Color('#FFF1C6'), 0.45);
  padMat.emissive = new THREE.Color(def.accentHex);
  padMat.emissiveIntensity = 0.48;
  ctx.ownedMats.push(padMat);
  ctx.doorPadMats.push(padMat);

  const padGeo = new THREE.BoxGeometry(2.3, 0.032, 1.45);
  ctx.ownedGeos.push(padGeo);
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(dx, OW_Y.DOOR_PAD - 0.016, dz);
  padMesh.rotation.y = f;
  padMesh.receiveShadow = true;
  ctx.group.add(padMesh);

  // Subtle dark border trim framing pad at y = 0.155 (between 0.14 sidewalk and 0.175 pad)
  const rimGeo = new THREE.BoxGeometry(2.56, 0.018, 1.7);
  ctx.ownedGeos.push(rimGeo);
  const rimMesh = new THREE.Mesh(rimGeo, ctx.mats.darkMetal);
  rimMesh.position.set(dx, OW_Y.SIDEWALK + 0.01, dz);
  rimMesh.rotation.y = f;
  ctx.group.add(rimMesh);

  // Entry threshold warm porch lantern flanking doorway
  const backOffset = -0.82;
  const c = Math.cos(f);
  const s = Math.sin(f);
  for (const sx of [-1.22, 1.22]) {
    const lx = dx + sx * c + backOffset * s;
    const lz = dz - sx * s + backOffset * c;
    v.box(lx, 2.38, lz, 0.18, 0.34, 0.18, KYOTO.woodDark, f);
    glow.box(lx, 2.38, lz, 0.14, 0.24, 0.14, '#FFE29C', f);
  }
  addWarmHalo(ctx, dx + backOffset * s, 2.42, dz + backOffset * c, 1.65, '#FFD080');
}

// ============================================================================
// 10 Unique, Ultra-Detailed Town 1 Buildings (ZERO Copy-Paste Boxes!)
// ============================================================================
function buildTown1Buildings(ctx: Town1Context, doors: readonly BuildingDoorDef[]): void {
  const bVox = new VoxelBuilder();
  const bGlow = new VoxelBuilder();

  for (const def of doors) {
    const { cx, cz, halfW, halfD } = def.footprint;
    const w = halfW * 2;
    const d = halfD * 2;
    const f = def.facingY;
    const baseY = OW_Y.SIDEWALK;

    // Register solid building parcel & collider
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

    // Raised granite sidewalk foundation under building + front entrance apron (covers doorPos cleanly!)
    const frontMinZ = f === 0 ? cz - halfD - 0.3 : cz - halfD - 1.7;
    const frontMaxZ = f === 0 ? cz + halfD + 1.7 : cz + halfD + 0.3;
    addPlaneRect(ctx, cx - halfW - 0.45, cx + halfW + 0.45, frontMinZ, frontMaxZ, OW_Y.SIDEWALK, ctx.mats.sidewalkTile, {
      thickness: 0.22,
      uvScale: 0.28,
    });

    // Add glowing doorway pad & porch lanterns
    addDoorwayPortal(ctx, def, bVox, bGlow);

    // Sign position just above front facade
    const signZLocal = halfD + 0.22;
    const signX = cx + signZLocal * Math.sin(f);
    const signZ = cz + signZLocal * Math.cos(f);

    if (def.id === 't1_aung_apt') {
      // ----------------------------------------------------------------------
      // 1. Aung's 3-Story Corner Apartment (laundry balcony, exterior iron
      //    staircase, AC condenser units, bike rack, glowing 2F 3AM study light)
      // ----------------------------------------------------------------------
      const hTotal = 10.6;
      const bodyW = w - 1.8; // Leave room on east side for exterior iron staircase inside footprint!
      const bodyShiftX = -0.8;

      // Ground concrete plinth + main 3F stucco tower
      addLocalBox(bVox, cx, cz, f, bodyShiftX, baseY + 0.35, 0, bodyW + 0.3, 0.7, d - 0.4, '#8A8780');
      addLocalBox(bVox, cx, cz, f, bodyShiftX, baseY + hTotal * 0.5, 0, bodyW, hTotal, d - 0.7, def.wallHex);

      // Floor slab accent bands & rooftop parapet
      for (const fy of [3.5, 7.0, 10.5]) {
        addLocalBox(bVox, cx, cz, f, bodyShiftX, baseY + fy, 0, bodyW + 0.28, 0.26, d - 0.42, '#5F6A78');
      }
      // Rooftop parapet wall + water tank + kanji study banner pole
      addLocalBox(bVox, cx, cz, f, bodyShiftX, baseY + hTotal + 0.45, -(d - 0.7) * 0.5 + 0.16, bodyW, 0.9, 0.28, '#D5CEC0');
      addLocalBox(bVox, cx, cz, f, bodyShiftX, baseY + hTotal + 0.45, (d - 0.7) * 0.5 - 0.16, bodyW, 0.9, 0.28, '#D5CEC0');
      addLocalBox(bVox, cx, cz, f, bodyShiftX - 2.6, baseY + hTotal + 1.15, -1.6, 1.8, 1.7, 1.8, '#B8C4CC');
      addLocalBox(bVox, cx, cz, f, bodyShiftX - 2.6, baseY + hTotal + 2.08, -1.6, 1.95, 0.18, 1.95, '#687684');
      // Rooftop clothesline poles + fluttering laundry sheets
      for (const lx of [bodyShiftX + 0.8, bodyShiftX + 3.4]) {
        addLocalBox(bVox, cx, cz, f, lx, baseY + hTotal + 0.9, 0.6, 0.1, 1.8, 0.1, '#4C5460');
      }
      addLocalBox(bVox, cx, cz, f, bodyShiftX + 2.1, baseY + hTotal + 1.58, 0.6, 2.7, 0.05, 0.05, '#D8DCE2');
      addLocalBox(bVox, cx, cz, f, bodyShiftX + 1.4, baseY + hTotal + 1.18, 0.6, 0.65, 0.72, 0.09, '#F5F2EA');
      addLocalBox(bVox, cx, cz, f, bodyShiftX + 2.25, baseY + hTotal + 1.22, 0.6, 0.58, 0.64, 0.09, '#72B4DE');
      addLocalBox(bVox, cx, cz, f, bodyShiftX + 2.95, baseY + hTotal + 1.16, 0.6, 0.52, 0.7, 0.09, '#E88DA8');

      // 1F Recessed Entrance Lobby + Mailbox Bank + Double Glass Door
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.4, halfD - 0.42, 2.5, 2.65, 0.24, '#2E3A4D');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 1.38, halfD - 0.34, 1.9, 2.25, 0.1, '#FFE8B0');
      addLocalBox(bVox, cx, cz, f, -3.4, baseY + 1.2, halfD - 0.25, 1.5, 0.9, 0.38, '#C84B42'); // Mailbox bank
      addLocalBox(bVox, cx, cz, f, -3.4, baseY + 1.82, halfD - 0.25, 1.55, 0.14, 0.44, '#343B46');
      // 1F Entry awning
      addLocalBox(bVox, cx, cz, f, 0, baseY + 2.95, halfD + 0.25, 3.1, 0.18, 1.15, '#3D86C4');

      // 2F & 3F Front Balconies with Iron Railings, AC Units & Hanging Laundry!
      for (let floor = 1; floor <= 2; floor += 1) {
        const fy = baseY + floor * 3.5;
        // Balcony deck & steel handrail
        addLocalBox(bVox, cx, cz, f, bodyShiftX, fy + 0.12, halfD - 0.05, bodyW - 0.4, 0.22, 1.05, '#7B828C');
        addLocalBox(bVox, cx, cz, f, bodyShiftX, fy + 1.12, halfD + 0.42, bodyW - 0.4, 0.09, 0.09, '#2B323D');
        for (let bx = -4.2; bx <= 4.2; bx += 1.05) {
          addLocalBox(bVox, cx, cz, f, bodyShiftX + bx, fy + 0.62, halfD + 0.42, 0.06, 0.95, 0.06, '#343C48');
        }
        // Outdoor AC condenser unit on each balcony
        addLocalBox(bVox, cx, cz, f, bodyShiftX + 3.8, fy + 0.54, halfD + 0.05, 0.85, 0.64, 0.42, '#DFE2E6');
        addLocalBox(bVox, cx, cz, f, bodyShiftX + 3.7, fy + 0.54, halfD + 0.28, 0.42, 0.42, 0.05, '#4A515C');

        // Glowing apartment windows (Aung's 2F warm 3AM amber study glow!)
        const winGlow = floor === 1 ? '#FFD87A' : '#FFF0C2';
        for (const wx of [-3.4, 0.0, 2.5]) {
          addWindowUnit(bVox, bGlow, cx, cz, f, bodyShiftX + wx, fy + 1.85, halfD - 0.36, 1.65, 1.45, '#3A4352', winGlow);
        }
        // Hanging shirts on 2F balcony
        if (floor === 1) {
          addLocalBox(bVox, cx, cz, f, bodyShiftX - 1.8, fy + 1.55, halfD + 0.16, 2.2, 0.05, 0.05, '#B8C2CC');
          addLocalBox(bVox, cx, cz, f, bodyShiftX - 2.3, fy + 1.24, halfD + 0.16, 0.55, 0.58, 0.08, '#F6F3EC');
          addLocalBox(bVox, cx, cz, f, bodyShiftX - 1.5, fy + 1.26, halfD + 0.16, 0.52, 0.54, 0.08, '#4E94D4');
        }
      }

      // Exterior Iron Switchback Staircase on East side (inside halfW!)
      const stX = halfW - 0.85;
      addLocalBox(bVox, cx, cz, f, stX, baseY + hTotal * 0.5, 0, 0.14, hTotal, 0.14, '#2D3440');
      addLocalBox(bVox, cx, cz, f, stX - 0.6, baseY + 3.5, 0.8, 1.4, 0.18, 2.4, '#47505E');
      addLocalBox(bVox, cx, cz, f, stX - 0.6, baseY + 7.0, 0.8, 1.4, 0.18, 2.4, '#47505E');
      for (let s = 0; s < 10; s += 1) {
        const sy1 = baseY + 0.35 + s * 0.33;
        const sz1 = 3.2 - s * 0.42;
        addLocalBox(bVox, cx, cz, f, stX - 0.25, sy1, sz1, 1.05, 0.1, 0.36, '#39424F');
        addLocalBox(bVox, cx, cz, f, stX - 0.25, sy1 + 3.5, sz1, 1.05, 0.1, 0.36, '#39424F');
      }
      // Side bicycle shelter tucked on SW corner of front terrace
      addLocalBox(bVox, cx, cz, f, -5.0, baseY + 1.75, halfD - 0.6, 2.2, 0.12, 1.5, '#526072');
      for (const px of [-5.9, -4.1]) {
        addLocalBox(bVox, cx, cz, f, px, baseY + 0.88, halfD - 0.02, 0.09, 1.75, 0.09, '#3A424E');
      }
      // 2 Parked blocky bicycles under rack
      for (const bx of [-5.4, -4.6]) {
        addLocalBox(bVox, cx, cz, f, bx, baseY + 0.34, halfD - 0.45, 0.12, 0.52, 0.52, '#2A2F38');
        addLocalBox(bVox, cx, cz, f, bx, baseY + 0.34, halfD - 1.15, 0.12, 0.52, 0.52, '#2A2F38');
        addLocalBox(bVox, cx, cz, f, bx, baseY + 0.62, halfD - 0.8, 0.1, 0.14, 0.88, bx < -5 ? '#D8584E' : '#3C8AC4');
        addLocalBox(bVox, cx, cz, f, bx, baseY + 0.9, halfD - 0.45, 0.46, 0.08, 0.08, '#C8CFD8');
      }

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: cx,
        y: baseY + 3.12,
        z: cz + halfD + 0.88,
        rotY: f,
        w: 3.4,
        h: 1.05,
      });
    } else if (def.id === 't1_konbini') {
      // ----------------------------------------------------------------------
      // 2. 24h Sakura Konbini Convenience Store (iconic tri-color fascia,
      //    illuminated storefront glass, magazine rack, 2 vending machines!)
      // ----------------------------------------------------------------------
      const hStore = 4.6;
      addLocalBox(bVox, cx, cz, f, 0, baseY + hStore * 0.5, -0.35, w - 0.4, hStore, d - 0.7, '#F2EEE6');
      // Roof coping + rooftop HVAC boxes
      addLocalBox(bVox, cx, cz, f, 0, baseY + hStore + 0.25, -0.35, w, 0.52, d - 0.3, '#2F4454');
      addLocalBox(bVox, cx, cz, f, -3.2, baseY + hStore + 0.9, -1.5, 2.2, 0.9, 1.8, '#A9B2BC');
      addLocalBox(bVox, cx, cz, f, 2.8, baseY + hStore + 0.82, -1.8, 1.6, 0.75, 1.5, '#9DA6B0');

      // Iconic Tri-Color Konbini Fascia Stripes (Green / Warm Orange / Sky Blue!)
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.92, halfD - 0.12, w + 0.16, 0.34, 0.42, '#28C295');
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.58, halfD - 0.12, w + 0.16, 0.28, 0.42, '#F0883A');
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.3, halfD - 0.12, w + 0.16, 0.24, 0.42, '#3D98D4');
      // Illuminated underside soffit glow
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 3.12, halfD + 0.08, w - 0.4, 0.08, 0.45, '#FFF7E2');

      // Floor-to-ceiling illuminated storefront glass windows & magazine stand silhouette
      addLocalBox(bVox, cx, cz, f, -3.6, baseY + 1.55, halfD - 0.65, 4.4, 2.7, 0.18, '#2C3E4C');
      addLocalBox(bGlow, cx, cz, f, -3.6, baseY + 1.55, halfD - 0.58, 4.1, 2.45, 0.08, '#FFF4D4');
      // Colorful magazine stand row visible behind left storefront glass
      for (let m = 0; m < 5; m += 1) {
        const mCols = ['#E5534B', '#3D86C4', '#F0B44C', '#28C295', '#D87AA8'];
        addLocalBox(bVox, cx, cz, f, -5.0 + m * 0.7, baseY + 0.78, halfD - 0.5, 0.48, 0.68, 0.12, mCols[m]);
      }
      // Automatic sliding glass entry doors (center)
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.48, halfD - 0.65, 2.6, 2.68, 0.2, '#243440');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 1.46, halfD - 0.58, 2.25, 2.4, 0.08, '#E6FBF4');
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.48, halfD - 0.52, 0.08, 2.45, 0.08, '#28C295');

      // Right-wing storefront glass + 2 glowing Beverage Vending Machines!
      addLocalBox(bVox, cx, cz, f, 2.9, baseY + 1.55, halfD - 0.65, 2.3, 2.7, 0.18, '#2C3E4C');
      addLocalBox(bGlow, cx, cz, f, 2.9, baseY + 1.55, halfD - 0.58, 2.05, 2.45, 0.08, '#FFF4D4');
      // Vending Machine 1 (Crimson Coca-style) & Vending Machine 2 (Sky-blue Pocari-style)
      for (const [vx, bodyHex, topHex] of [
        [4.75, '#D84842', '#FAF6EE'],
        [5.8, '#2E7EC4', '#EBF6FC'],
      ] as const) {
        addLocalBox(bVox, cx, cz, f, vx, baseY + 1.05, halfD - 0.22, 0.92, 2.05, 0.68, bodyHex);
        addLocalBox(bGlow, cx, cz, f, vx, baseY + 1.42, halfD + 0.14, 0.72, 0.82, 0.06, topHex);
        addLocalBox(bVox, cx, cz, f, vx, baseY + 0.42, halfD + 0.13, 0.68, 0.34, 0.08, '#22262E');
      }
      // 3-way Konbini trash sorting bins outside left wall
      for (const [tx, bHex] of [
        [-5.65, '#3D86C4'],
        [-5.05, '#28C295'],
        [-4.45, '#E87A3E'],
      ] as const) {
        addLocalBox(bVox, cx, cz, f, tx, baseY + 0.48, halfD - 0.05, 0.48, 0.92, 0.48, '#ECEAE4');
        addLocalBox(bVox, cx, cz, f, tx, baseY + 0.96, halfD - 0.05, 0.52, 0.14, 0.52, bHex);
      }

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'neon_horizontal',
        x: signX,
        y: baseY + 4.72,
        z: signZ + 0.1,
        rotY: f,
        w: 4.4,
        h: 1.2,
      });
    } else if (def.id === 't1_obaachan_home') {
      // ----------------------------------------------------------------------
      // 3. Obaa-chan Yuki's Traditional Courtyard Home (wooden fence, pocket
      //    stone garden, sliding shoji engawa porch, tiered kawara roofs)
      // ----------------------------------------------------------------------
      // Main 2-story traditional machiya set back 1.4m inside its own courtyard!
      const houseZ = -0.9;
      const houseD = d - 2.6;
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.8, houseZ, w - 1.2, 3.6, houseD, def.wallHex);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.7, houseZ, w - 1.05, 1.4, houseD + 0.12, KYOTO.woodDark);
      // Engawa wooden veranda porch facing courtyard
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.32, houseZ + houseD * 0.5 + 0.65, w - 2.2, 0.36, 1.3, KYOTO.woodLight);
      // Warm sliding shoji veranda doors
      for (const sx of [-3.4, 0, 3.4]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, sx, baseY + 1.75, houseZ + houseD * 0.5 + 0.04, 2.2, 2.2, KYOTO.woodDark, '#FFE29E');
      }
      // 1F Eave overhang
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.65, houseZ + 0.4, w + 0.2, 0.32, houseD + 2.0, def.roofHex);
      // 2F Upper floor & tiered kawara roof
      addLocalBox(bVox, cx, cz, f, 0, baseY + 5.1, houseZ - 0.2, w - 2.4, 2.8, houseD - 0.8, KYOTO.plaster);
      for (const sx of [-2.5, 2.5]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, sx, baseY + 5.2, houseZ + (houseD - 0.8) * 0.5 - 0.15, 1.9, 1.35, KYOTO.woodDark);
      }
      addSteppedKawaraRoof(bVox, cx, baseY + 6.5, cz + houseZ * Math.cos(f) - 0.2 * Math.cos(f), w - 1.1, houseD + 0.6, 2.15, def.roofHex, KYOTO.woodLight, f, 31);

      // Traditional wooden courtyard fence with open gateway centered on doorway!
      for (const [fx, fw] of [
        [-4.1, 4.4],
        [4.1, 4.4],
      ] as const) {
        addLocalBox(bVox, cx, cz, f, fx, baseY + 0.92, halfD - 0.22, fw, 1.65, 0.22, KYOTO.wood);
        addLocalBox(bVox, cx, cz, f, fx, baseY + 1.82, halfD - 0.22, fw + 0.2, 0.24, 0.44, def.roofHex);
      }
      // Gate pillars + mini tiled courtyard gate roof
      for (const gx of [-1.75, 1.75]) {
        addLocalBox(bVox, cx, cz, f, gx, baseY + 1.45, halfD - 0.22, 0.28, 2.9, 0.28, KYOTO.woodDark);
      }
      addLocalBox(bVox, cx, cz, f, 0, baseY + 2.98, halfD - 0.22, 4.3, 0.34, 1.15, def.roofHex);
      // Courtyard miniature stone garden rocks & toro lantern tucked inside left yard
      addLocalBox(bVox, cx, cz, f, -3.8, baseY + 0.36, halfD - 1.35, 0.85, 0.65, 0.75, KYOTO.stoneDark);
      addLocalBox(bVox, cx, cz, f, -4.4, baseY + 0.26, halfD - 1.15, 0.55, 0.42, 0.55, KYOTO.stone);
      addLocalBox(bVox, cx, cz, f, 3.9, baseY + 0.65, halfD - 1.3, 0.36, 1.2, 0.36, KYOTO.stoneLight);
      addLocalBox(bGlow, cx, cz, f, 3.9, baseY + 1.15, halfD - 1.3, 0.24, 0.26, 0.24, '#FFD684');
      addLocalBox(bVox, cx, cz, f, 3.9, baseY + 1.42, halfD - 1.3, 0.68, 0.22, 0.68, KYOTO.roof);

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX,
        y: baseY + 3.78,
        z: signZ,
        rotY: f,
        w: 3.4,
        h: 1.1,
      });
    } else if (def.id === 't1_uba_teahouse') {
      // ----------------------------------------------------------------------
      // 4. U Ba's Myanmar-Kyoto Tea House (outdoor wooden tea tables, warm
      //    hanging lanterns, red striped awning, brass kettle counter!)
      // ----------------------------------------------------------------------
      const bodyD = d - 2.2;
      const bodyShiftZ = -0.9;
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.85, bodyShiftZ, w - 0.8, 3.7, bodyD, def.wallHex);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.62, bodyShiftZ, w - 0.68, 1.24, bodyD + 0.1, KYOTO.woodDark);

      // Red-and-cream striped fabric awning over front tea porch!
      for (let i = 0; i < 9; i += 1) {
        const ax = -4.8 + i * 1.2;
        const stripeCol = i % 2 === 0 ? '#C93B32' : '#F4E8D4';
        addLocalBox(bVox, cx, cz, f, ax, baseY + 2.95, bodyShiftZ + bodyD * 0.5 + 0.85, 1.18, 0.22, 1.9, stripeCol);
      }
      // Traditional saffron-red noren split curtains above entrance
      for (const nx of [-0.95, -0.32, 0.32, 0.95]) {
        addLocalBox(bVox, cx, cz, f, nx, baseY + 2.38, bodyShiftZ + bodyD * 0.5 + 0.14, 0.54, 0.78, 0.06, '#D85A34');
      }
      // Illuminated tea counter window showing brass tea kettle!
      addWindowUnit(bVox, bGlow, cx, cz, f, -3.5, baseY + 1.75, bodyShiftZ + bodyD * 0.5 + 0.04, 2.8, 1.7, KYOTO.woodDark, '#FFD98E');
      addWindowUnit(bVox, bGlow, cx, cz, f, 3.5, baseY + 1.75, bodyShiftZ + bodyD * 0.5 + 0.04, 2.8, 1.7, KYOTO.woodDark, '#FFD98E');
      // Golden brass tea kettle display right inside right window
      addLocalBox(bVox, cx, cz, f, 3.5, baseY + 1.38, bodyShiftZ + bodyD * 0.5 + 0.18, 0.42, 0.42, 0.42, '#E8B648');

      // Outdoor wooden Myanmar-Kyoto tea tables & low stools flanking the front terrace!
      for (const tx of [-4.2, 4.2]) {
        const tz = halfD - 0.85;
        addLocalBox(bVox, cx, cz, f, tx, baseY + 0.68, tz, 1.55, 0.12, 1.05, KYOTO.wood);
        addLocalBox(bVox, cx, cz, f, tx - 0.58, baseY + 0.34, tz, 0.14, 0.68, 0.86, KYOTO.woodDark);
        addLocalBox(bVox, cx, cz, f, tx + 0.58, baseY + 0.34, tz, 0.14, 0.68, 0.86, KYOTO.woodDark);
        // Teapot & two cups on table
        addLocalBox(bVox, cx, cz, f, tx, baseY + 0.86, tz, 0.24, 0.24, 0.24, '#D86A38');
        addLocalBox(bVox, cx, cz, f, tx - 0.36, baseY + 0.81, tz + 0.14, 0.14, 0.14, 0.14, '#F5EFE2');
        addLocalBox(bVox, cx, cz, f, tx + 0.36, baseY + 0.81, tz - 0.14, 0.14, 0.14, 0.14, '#F5EFE2');
        // Low wooden stools
        addLocalBox(bVox, cx, cz, f, tx - 0.45, baseY + 0.26, tz + 0.72, 0.42, 0.44, 0.42, KYOTO.woodLight);
        addLocalBox(bVox, cx, cz, f, tx + 0.45, baseY + 0.26, tz + 0.72, 0.42, 0.44, 0.42, KYOTO.woodLight);
      }

      // 2F Riverside Balcony Lounge + Terracotta Kawara Roof + Hanging Lanterns
      addLocalBox(bVox, cx, cz, f, 0, baseY + 5.2, bodyShiftZ - 0.25, w - 1.6, 2.9, bodyD - 0.6, '#E8DAC2');
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.85, bodyShiftZ + bodyD * 0.5 + 0.35, w - 1.2, 0.22, 1.25, KYOTO.wood);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 4.68, bodyShiftZ + bodyD * 0.5 + 0.9, w - 1.2, 0.12, 0.12, KYOTO.woodDark);
      for (const lx of [-4.2, -1.6, 1.6, 4.2]) {
        addLocalBox(bVox, cx, cz, f, lx, baseY + 4.3, bodyShiftZ + bodyD * 0.5 + 0.9, 0.1, 0.82, 0.1, KYOTO.woodDark);
        addLocalBox(bGlow, cx, cz, f, lx, baseY + 5.9, bodyShiftZ + bodyD * 0.5 + 0.78, 0.34, 0.46, 0.34, '#FFBA5A');
      }
      for (const wx of [-3.2, 0, 3.2]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 5.25, bodyShiftZ + (bodyD - 0.6) * 0.5 - 0.2, 1.9, 1.45, KYOTO.woodDark);
      }
      addSteppedKawaraRoof(bVox, cx, baseY + 6.65, cz + bodyShiftZ * Math.cos(f), w + 0.1, bodyD + 1.2, 2.25, def.roofHex, KYOTO.gold, f, 41);

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX,
        y: baseY + 3.65,
        z: signZ,
        rotY: f,
        w: 3.8,
        h: 1.18,
      });
    } else if (def.id === 't1_clinic') {
      // ----------------------------------------------------------------------
      // 5. Kamo Neighborhood Medical Clinic (clean modern cedar + white walls,
      //    glowing teal cross crest, sheltered entry canopy & flower beds)
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.4, -0.3, w - 0.8, 6.8, d - 0.9, '#F1F5F4');
      // Warm horizontal cedar wood accent panels & vertical louvers
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.65, -0.3, w - 0.65, 1.3, d - 0.78, '#C8D4D2');
      for (let lx = -5.4; lx <= -3.2; lx += 0.45) {
        addLocalBox(bVox, cx, cz, f, lx, baseY + 5.1, halfD - 0.68, 0.12, 2.2, 0.16, KYOTO.woodLight);
      }
      for (let lx = 3.2; lx <= 5.4; lx += 0.45) {
        addLocalBox(bVox, cx, cz, f, lx, baseY + 5.1, halfD - 0.68, 0.12, 2.2, 0.16, KYOTO.woodLight);
      }
      // Clean pitched slate-teal roof + overhanging entrance canopy
      addSteppedKawaraRoof(bVox, cx, baseY + 6.8, cz - 0.3 * Math.cos(f), w + 0.2, d + 0.2, 2.0, def.roofHex, '#6BC4CE', f, 51);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 2.95, halfD + 0.05, 4.2, 0.22, 1.55, '#35A7B8');
      addLocalBox(bVox, cx, cz, f, -1.85, baseY + 1.5, halfD + 0.65, 0.18, 2.85, 0.18, '#DCE6E5');
      addLocalBox(bVox, cx, cz, f, 1.85, baseY + 1.5, halfD + 0.65, 0.18, 2.85, 0.18, '#DCE6E5');

      // Glowing Medical Cross Crest centered on 2F facade!
      addLocalBox(bVox, cx, cz, f, 0, baseY + 5.3, halfD - 0.65, 1.6, 1.6, 0.18, '#FFFFFF');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 5.3, halfD - 0.54, 0.42, 1.15, 0.12, '#35D0C0');
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 5.3, halfD - 0.54, 1.15, 0.42, 0.12, '#35D0C0');

      // Clean bright clinic windows
      for (const wx of [-4.0, 4.0]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.8, halfD - 0.72, 2.3, 1.65, '#4A6E78', '#E6FAF8');
      }
      // Blooming flower planter boxes flanking clinic entrance
      for (const fx of [-4.1, 4.1]) {
        addLocalBox(bVox, cx, cz, f, fx, baseY + 0.34, halfD + 0.15, 2.4, 0.62, 0.72, KYOTO.wood);
        addLocalBox(bVox, cx, cz, f, fx, baseY + 0.72, halfD + 0.15, 2.2, 0.28, 0.56, '#488A56');
        for (const bo of [-0.7, 0, 0.7]) {
          addLocalBox(bVox, cx, cz, f, fx + bo, baseY + 0.94, halfD + 0.15, 0.24, 0.22, 0.24, bo === 0 ? '#F6B8CC' : '#FAF0C4');
        }
      }

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'clinic',
        x: signX,
        y: baseY + 3.72,
        z: signZ - 0.62,
        rotY: f,
        w: 3.8,
        h: 1.15,
      });
    } else if (def.id === 't1_library') {
      // ----------------------------------------------------------------------
      // 6. Sakura Community Library (tiled gable roof, clerestory study
      //    windows, brick-stone portico, outdoor reading benches & notice board)
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.45, -0.35, w - 0.7, 6.9, d - 1.0, def.wallHex);
      // Warm stone-brick base + arched timber entrance portico
      addLocalBox(bVox, cx, cz, f, 0, baseY + 0.9, -0.35, w - 0.52, 1.8, d - 0.85, '#8B7968');
      for (const px of [-2.0, 2.0]) {
        addLocalBox(bVox, cx, cz, f, px, baseY + 1.85, halfD + 0.2, 0.44, 3.7, 0.44, '#6A5B4E');
      }
      addLocalBox(bVox, cx, cz, f, 0, baseY + 3.85, halfD - 0.1, 5.1, 0.42, 1.55, def.roofHex);
      // Tall warm library windows (bookshelf silhouettes!)
      for (const wx of [-4.2, 4.2]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 2.2, halfD - 0.8, 2.1, 2.4, KYOTO.woodDark, '#FFE29C');
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 5.2, halfD - 0.8, 2.1, 1.75, KYOTO.woodDark, '#FFE6A8');
      }
      addWindowUnit(bVox, bGlow, cx, cz, f, 0, baseY + 5.35, halfD - 0.8, 2.8, 1.55, KYOTO.woodDark, '#FFF0C2');
      // Tiled gable roof + central study dormer skylight!
      addSteppedKawaraRoof(bVox, cx, baseY + 6.9, cz - 0.35 * Math.cos(f), w + 0.3, d + 0.2, 2.35, def.roofHex, KYOTO.woodLight, f, 61);
      addLocalBox(bVox, cx, cz, f, 0, baseY + 8.15, halfD - 1.8, 3.2, 1.1, 1.5, KYOTO.plaster);
      addLocalBox(bGlow, cx, cz, f, 0, baseY + 8.15, halfD - 1.0, 2.4, 0.65, 0.1, '#FFE8A4');
      // Outdoor reading benches & community notice board
      for (const bx of [-4.2, 4.2]) {
        addLocalBox(bVox, cx, cz, f, bx, baseY + 0.45, halfD + 0.2, 1.8, 0.12, 0.56, KYOTO.woodLight);
        addLocalBox(bVox, cx, cz, f, bx, baseY + 0.82, halfD - 0.04, 1.8, 0.44, 0.1, KYOTO.wood);
        addLocalBox(bVox, cx, cz, f, bx - 0.7, baseY + 0.24, halfD + 0.2, 0.14, 0.46, 0.48, KYOTO.woodDark);
        addLocalBox(bVox, cx, cz, f, bx + 0.7, baseY + 0.24, halfD + 0.2, 0.14, 0.46, 0.48, KYOTO.woodDark);
      }

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX,
        y: baseY + 4.65,
        z: signZ - 0.35,
        rotY: f,
        w: 3.9,
        h: 1.15,
      });
    } else if (def.id === 't1_park_terminal') {
      // ----------------------------------------------------------------------
      // 10. Sakura Park Pavilion & Fast-Travel Bus Stop Terminal
      // ----------------------------------------------------------------------
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.95, -0.45, w - 1.4, 3.9, d - 1.4, def.wallHex);
      // Wide glass commuter waiting hall windows
      for (const wx of [-3.4, 3.4]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.9, halfD - 1.12, 2.6, 2.2, '#354052', '#FFF2CC');
      }
      // Sweeping cantilevered Kyoto transit pavilion roof + timber beams!
      addSteppedKawaraRoof(bVox, cx, baseY + 3.9, cz, w + 1.0, d + 1.2, 1.9, def.roofHex, KYOTO.gold, f, 101);
      for (const px of [-5.2, -2.2, 2.2, 5.2]) {
        addLocalBox(bVox, cx, cz, f, px, baseY + 1.95, halfD + 0.28, 0.26, 3.9, 0.26, KYOTO.woodDark);
      }
      // Illuminated Kyoto Route Timetable Kiosk + Waiting Bench under front eaves
      addLocalBox(bVox, cx, cz, f, -3.6, baseY + 1.35, halfD - 0.15, 1.75, 2.1, 0.26, '#263448');
      addLocalBox(bGlow, cx, cz, f, -3.6, baseY + 1.48, halfD + 0.01, 1.45, 1.45, 0.08, '#FFF5D6');
      addLocalBox(bVox, cx, cz, f, 3.6, baseY + 0.46, halfD - 0.1, 2.4, 0.14, 0.62, KYOTO.woodLight);
      addLocalBox(bVox, cx, cz, f, 3.6, baseY + 0.85, halfD - 0.36, 2.4, 0.42, 0.1, KYOTO.wood);

      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX,
        y: baseY + 3.75,
        z: signZ - 0.52,
        rotY: f,
        w: 4.3,
        h: 1.15,
      });
    } else {
      // ----------------------------------------------------------------------
      // 7-9. 3 Distinct Multi-Story Neighbor Townhouses (Sato Slate, Tanaka
      //      Indigo, Watanabe Terracotta — each uniquely detailed!)
      // ----------------------------------------------------------------------
      const isSato = def.id === 't1_neighbor_east';
      const isTanaka = def.id === 't1_neighbor_west';
      const h2F = isTanaka ? 6.6 : 6.1;

      addLocalBox(bVox, cx, cz, f, 0, baseY + h2F * 0.5, -0.3, w - 0.8, h2F, d - 0.9, def.wallHex);
      // Distinct lower cladding: Yakisugi charred wood / Namako dark base / Warm stone
      const baseClad = isSato ? '#342A2D' : isTanaka ? '#2B364E' : '#8E6A52';
      addLocalBox(bVox, cx, cz, f, 0, baseY + 1.15, -0.3, w - 0.66, 2.3, d - 0.78, baseClad);

      // Distinct 1F & 2F windows + wooden shutters (amado)
      const shutterCol = isSato ? '#5B8F78' : isTanaka ? '#3B568A' : '#A6543E';
      for (const wx of [-3.0, 3.0]) {
        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 1.75, halfD - 0.72, 1.55, 1.45, KYOTO.woodDark);
        addLocalBox(bVox, cx, cz, f, wx - 1.0, baseY + 1.75, halfD - 0.68, 0.34, 1.5, 0.1, shutterCol);
        addLocalBox(bVox, cx, cz, f, wx + 1.0, baseY + 1.75, halfD - 0.68, 0.34, 1.5, 0.1, shutterCol);

        addWindowUnit(bVox, bGlow, cx, cz, f, wx, baseY + 4.6, halfD - 0.72, 1.65, 1.35, KYOTO.woodDark);
      }

      if (isTanaka) {
        // Projecting 2F wood-slat bay window & blue noren curtain
        addLocalBox(bVox, cx, cz, f, 0, baseY + 4.65, halfD - 0.42, 2.8, 1.65, 0.68, KYOTO.wood);
        addLocalBox(bGlow, cx, cz, f, 0, baseY + 4.65, halfD - 0.05, 2.2, 1.15, 0.08, '#FFE8A6');
        addLocalBox(bVox, cx, cz, f, 0, baseY + 2.45, halfD - 0.25, 1.9, 0.65, 0.08, '#365692');
      } else if (!isSato) {
        // Watanabe Terracotta: 2F flower balcony + timber trellis pergola over porch!
        addLocalBox(bVox, cx, cz, f, 0, baseY + 3.45, halfD + 0.05, 4.6, 0.2, 1.15, KYOTO.wood);
        addLocalBox(bVox, cx, cz, f, 0, baseY + 4.25, halfD + 0.56, 4.6, 0.12, 0.12, KYOTO.woodDark);
        addLocalBox(bVox, cx, cz, f, 0, baseY + 3.68, halfD + 0.35, 3.8, 0.34, 0.34, '#4C8A52');
      } else {
        // Sato: projecting wooden eave awning + potted camellia shrubs
        addLocalBox(bVox, cx, cz, f, 0, baseY + 3.0, halfD - 0.1, w - 0.4, 0.28, 1.15, def.roofHex);
      }

      // Delivery parcel box (takuhaibin) + terracotta potted plant flanking front wall
      addLocalBox(bVox, cx, cz, f, -2.2, baseY + 0.36, halfD - 0.15, 0.62, 0.7, 0.54, '#C89B62');
      addLocalBox(bVox, cx, cz, f, 2.35, baseY + 0.28, halfD - 0.15, 0.52, 0.5, 0.52, '#A6563E');
      addLocalBox(bVox, cx, cz, f, 2.35, baseY + 0.72, halfD - 0.15, 0.72, 0.56, 0.72, '#4A8C56');

      addSteppedKawaraRoof(
        bVox,
        cx,
        baseY + h2F,
        cz - 0.3 * Math.cos(f),
        w + 0.2,
        d + 0.3,
        2.05,
        def.roofHex,
        isSato ? KYOTO.stoneLight : isTanaka ? '#6C8CE8' : KYOTO.gold,
        f,
        isSato ? 71 : isTanaka ? 81 : 91,
      );

      const signOut = !isSato && !isTanaka ? 0.52 : 0;
      addSignBoard(ctx, {
        titleMy: def.nameMy,
        titleJp: def.nameJp,
        accentHex: def.accentHex,
        style: 'wood',
        x: signX + signOut * Math.sin(f),
        y: baseY + (isSato ? 3.72 : 3.45),
        z: signZ + signOut * Math.cos(f),
        rotY: f,
        w: 3.2,
        h: 1.05,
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
// Kamo River Canal + 3 Arched Bridges + 14 Koi + 14 Drifting Paper Lanterns
// ============================================================================
interface CanalAnimationState {
  koiMesh: THREE.InstancedMesh;
  koiSpecs: ReadonlyArray<{ baseX: number; baseZ: number; ampX: number; ampZ: number; speed: number; phase: number; scale: number }>;
  lanternMesh: THREE.InstancedMesh;
  lanternHalos: THREE.Sprite[];
  lanternSpecs: ReadonlyArray<{ x0: number; z0: number; speed: number; bobPhase: number }>;
}

function buildKamoCanalAndBridges(ctx: Town1Context): CanalAnimationState {
  // Register water parcel
  ctx.parcels.push({
    id: 't1_kamo_canal',
    kind: 'water',
    minX: -61,
    maxX: 61,
    minZ: 55.3,
    maxZ: 68.7,
    y: OW_Y.WATER_SURFACE,
  });

  // Canal stone bed at OW_Y.CANAL_BED (-1.65)
  addPlaneRect(ctx, -61, 61, 56.2, 67.8, OW_Y.CANAL_BED, ctx.mats.wetCobblestone, {
    receiveShadow: false,
    uvScale: 0.14,
  });

  // Recessed mossy stone canal retaining walls (North z=55.3..56.2, South z=67.8..68.7)
  // Split cleanly around all 3 bridge openings (x = -32 +/- 2.75, 0 +/- 4.5, +32 +/- 2.75)
  // so the 0.14m stone lip NEVER slices through bridge ramps!
  const wallBottom = OW_Y.CANAL_BED - 0.15;
  const fullWallH = OW_Y.SIDEWALK - wallBottom;
  const fullWallCenterY = OW_Y.SIDEWALK - fullWallH * 0.5;
  const solidWallSpans: ReadonlyArray<[number, number]> = [
    [-61.0, -34.75],
    [-29.25, -4.5],
    [4.5, 29.25],
    [34.75, 61.0],
  ];
  for (const [x0, x1] of solidWallSpans) {
    const segW = x1 - x0;
    const segCx = (x0 + x1) * 0.5;
    const segGeo = new THREE.BoxGeometry(segW, fullWallH, 0.9);
    const uv = segGeo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setX(i, uv.getX(i) * (segW / 12.0));
    }
    uv.needsUpdate = true;
    ctx.ownedGeos.push(segGeo);
    for (const wz of [55.75, 68.25]) {
      const wall = new THREE.Mesh(segGeo, ctx.mats.mossyCanalWall);
      wall.position.set(segCx, fullWallCenterY, wz);
      wall.receiveShadow = true;
      wall.castShadow = true;
      ctx.group.add(wall);
    }
  }
  // Recessed submerged masonry abutments strictly below bridge deck & road bed (top = -0.08)
  // so canal corners seal flush with zero visual gaps beneath bridge approaches
  const abutTop = OW_Y.BASE_MEADOW;
  const abutH = abutTop - wallBottom;
  const abutCenterY = abutTop - abutH * 0.5;
  const bridgeOpeningSpans: ReadonlyArray<[number, number]> = [
    [-34.75, -29.25],
    [-4.5, 4.5],
    [29.25, 34.75],
  ];
  for (const [x0, x1] of bridgeOpeningSpans) {
    const segW = x1 - x0;
    const segCx = (x0 + x1) * 0.5;
    const abutGeo = new THREE.BoxGeometry(segW, abutH, 0.9);
    ctx.ownedGeos.push(abutGeo);
    for (const wz of [55.75, 68.25]) {
      const abut = new THREE.Mesh(abutGeo, ctx.mats.mossyCanalWall);
      abut.position.set(segCx, abutCenterY, wz);
      abut.receiveShadow = true;
      ctx.group.add(abut);
    }
  }

  // Submerged mossy stone ledges along inner canal edges for water depth realism
  const ledgeGeo = new THREE.BoxGeometry(122, 0.55, 1.1);
  ctx.ownedGeos.push(ledgeGeo);
  for (const lz of [56.75, 67.25]) {
    const ledge = new THREE.Mesh(ledgeGeo, ctx.mats.mossyCanalWall);
    ledge.position.set(0, -0.82, lz);
    ctx.group.add(ledge);
  }

  // Shimmering animated water surface at OW_Y.WATER_SURFACE (-0.35)
  const waterGeo = new THREE.PlaneGeometry(122, 11.7, 64, 10);
  ctx.ownedGeos.push(waterGeo);
  const waterMesh = new THREE.Mesh(waterGeo, ctx.mats.water);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, OW_Y.WATER_SURFACE, 62.0);
  waterMesh.raycast = () => {};
  ctx.group.add(waterMesh);

  // Canal Water Colliders (blocked everywhere EXCEPT across the 3 arched bridges!)
  const waterBlockedSpans: ReadonlyArray<[number, number]> = [
    [-61.0, -34.9],
    [-29.1, -4.7],
    [4.7, 29.1],
    [34.9, 61.0],
  ];
  for (let i = 0; i < waterBlockedSpans.length; i += 1) {
    const [x0, x1] = waterBlockedSpans[i];
    ctx.colliders.push({
      id: `col_canal_water_${i}`,
      type: 'box',
      minX: x0,
      maxX: x1,
      minZ: 55.6,
      maxZ: 68.4,
    });
  }

  // 3 Arched Bridges matching getTownGroundY('town1', x, z) EXACTLY!
  const bridges: ReadonlyArray<{ cx: number; halfW: number; isCentral: boolean }> = [
    { cx: 0, halfW: 4.5, isCentral: true },
    { cx: -32, halfW: 2.75, isCentral: false },
    { cx: 32, halfW: 2.75, isCentral: false },
  ];

  const bridgeVox = new VoxelBuilder();
  const bridgeGlow = new VoxelBuilder();

  for (const br of bridges) {
    const segs = 16;
    const spanLen = 14.0;
    const stepZ = spanLen / segs;

    // Thin bridge railing colliders so player stays safely on the bridge deck
    ctx.colliders.push(
      {
        id: `col_bridge_rail_w_${br.cx}`,
        type: 'box',
        minX: br.cx - br.halfW - 0.15,
        maxX: br.cx - br.halfW + 0.35,
        minZ: 55.2,
        maxZ: 68.8,
      },
      {
        id: `col_bridge_rail_e_${br.cx}`,
        type: 'box',
        minX: br.cx + br.halfW - 0.35,
        maxX: br.cx + br.halfW + 0.15,
        minZ: 55.2,
        maxZ: 68.8,
      },
    );

    // Stone bridge abutment piers resting in canal bed
    for (const pz of [56.3, 67.7]) {
      bridgeVox.box(br.cx, -0.75, pz, br.halfW * 2 + 0.6, 1.85, 1.35, KYOTO.stoneDark);
    }

    // Curved wooden deck planks & vermilion stringer beams
    for (let i = 0; i < segs; i += 1) {
      const zMid = 55.0 + (i + 0.5) * stepZ;
      const yTop = bridgeArchY(zMid);
      const rx = bridgeSlopeX(zMid);
      const deckCol = br.isCentral ? jitter('#9C6E48', 0.06, i * 11) : jitter('#B08156', 0.06, i * 17);

      // Deck plank (top flush with yTop!)
      bridgeVox.boxRot(br.cx, yTop - 0.11, zMid, br.halfW * 2 - 0.2, 0.22, stepZ + 0.08, deckCol, rx, 0, 0);

      // Flanking vermilion arch beams & handrails
      for (const side of [-1, 1]) {
        const rxPos = br.cx + side * (br.halfW - 0.14);
        const railColor = br.isCentral ? KYOTO.vermilion : '#B8483E';
        bridgeVox.boxRot(rxPos, yTop - 0.14, zMid, 0.26, 0.38, stepZ + 0.1, railColor, rx, 0, 0);
        bridgeVox.boxRot(rxPos, yTop + 0.92, zMid, 0.18, 0.12, stepZ + 0.1, railColor, rx, 0, 0);
        bridgeVox.boxRot(rxPos, yTop + 0.52, zMid, 0.12, 0.08, stepZ + 0.1, KYOTO.vermilionDeep, rx, 0, 0);
      }
    }

    // Bridge balustrade posts with golden giboshi finials + warm bridge lanterns!
    const postZs = br.isCentral ? [55.4, 57.6, 59.8, 62.0, 64.2, 66.4, 68.6] : [55.5, 58.7, 62.0, 65.3, 68.5];
    for (const pz of postZs) {
      const yTop = bridgeArchY(pz);
      for (const side of [-1, 1]) {
        const px = br.cx + side * (br.halfW - 0.14);
        bridgeVox.box(px, yTop + 0.52, pz, 0.22, 1.18, 0.22, KYOTO.vermilion);
        bridgeVox.box(px, yTop + 1.18, pz, 0.26, 0.18, 0.26, KYOTO.gold);
        bridgeVox.box(px, yTop + 1.32, pz, 0.14, 0.14, 0.14, KYOTO.gold);

        // Glowing Kyoto bridge pillar lanterns on ends & summit!
        if (pz === postZs[0] || pz === postZs[postZs.length - 1] || (br.isCentral && pz === 62.0)) {
          bridgeVox.box(px, yTop + 1.62, pz, 0.16, 0.44, 0.16, KYOTO.charred);
          bridgeGlow.box(px, yTop + 1.68, pz, 0.28, 0.34, 0.28, '#FFD886');
          bridgeVox.box(px, yTop + 1.92, pz, 0.44, 0.12, 0.44, KYOTO.charred);
          addWarmHalo(ctx, px, yTop + 1.72, pz, br.isCentral ? 2.1 : 1.55, '#FFC568');
        }
      }
    }
  }

  const brMesh = bridgeVox.mesh(ctx.toonKit, { outline: false });
  brMesh.castShadow = true;
  brMesh.receiveShadow = true;
  ctx.ownedGeos.push(brMesh.geometry);
  ctx.group.add(brMesh);

  const brGlowMesh = bridgeGlow.mesh(ctx.toonKit, { outline: false, unlit: true });
  ctx.ownedGeos.push(brGlowMesh.geometry);
  ctx.group.add(brGlowMesh);

  // 14 Animated Swimming Koi Fish (InstancedMesh — 1 draw call!)
  const koiVox = new VoxelBuilder();
  koiVox.box(0, 0, 0, 0.22, 0.14, 0.54, '#FFFFFF');
  koiVox.box(0, 0.03, 0.12, 0.23, 0.1, 0.22, '#F25C2A');
  koiVox.box(0, 0.01, -0.34, 0.06, 0.16, 0.24, '#F68D3E');
  const koiGeo = koiVox.geometry();
  ctx.ownedGeos.push(koiGeo);
  const koiMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });
  ctx.ownedMats.push(koiMat);

  const koiSpecs = Array.from({ length: 14 }, (_, i) => ({
    baseX: -52 + i * 7.8 + ((i * 19) % 5) - 2,
    baseZ: 58.6 + (i % 4) * 2.15,
    ampX: 3.4 + (i % 3) * 1.4,
    ampZ: 1.15 + (i % 2) * 0.65,
    speed: 0.36 + (i % 5) * 0.08,
    phase: i * 1.37,
    scale: 0.88 + (i % 4) * 0.14,
  }));
  const koiMesh = new THREE.InstancedMesh(koiGeo, koiMat, koiSpecs.length);
  const koiPalette = ['#FF6B35', '#F6C84C', '#FFFFFF', '#E84838'];
  for (let i = 0; i < koiSpecs.length; i += 1) {
    koiMesh.setColorAt(i, new THREE.Color(koiPalette[i % koiPalette.length]));
  }
  if (koiMesh.instanceColor) koiMesh.instanceColor.needsUpdate = true;
  koiMesh.raycast = () => {};
  ctx.group.add(koiMesh);

  // 14 Drifting Glowing Paper Lanterns (Toro Nagashi — InstancedMesh + soft halos!)
  const lanVox = new VoxelBuilder();
  lanVox.box(0, 0.04, 0, 0.56, 0.08, 0.56, KYOTO.woodDark);
  lanVox.box(0, 0.26, 0, 0.38, 0.36, 0.38, '#FFE296');
  lanVox.box(0, 0.46, 0, 0.44, 0.06, 0.44, KYOTO.woodDark);
  const lanGeo = lanVox.geometry();
  ctx.ownedGeos.push(lanGeo);
  const lanMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  ctx.ownedMats.push(lanMat);

  const lanternSpecs = Array.from({ length: 14 }, (_, i) => ({
    x0: -56 + i * 8.4,
    z0: 58.2 + ((i * 23) % 8) * 0.92,
    speed: 0.42 + (i % 3) * 0.12,
    bobPhase: i * 1.15,
  }));
  const lanternMesh = new THREE.InstancedMesh(lanGeo, lanMat, lanternSpecs.length);
  lanternMesh.raycast = () => {};
  ctx.group.add(lanternMesh);

  const lanternHalos: THREE.Sprite[] = lanternSpecs.map((spec) =>
    addWarmHalo(ctx, spec.x0, OW_Y.WATER_SURFACE + 0.35, spec.z0, 1.85, '#FFBA54'),
  );

  return { koiMesh, koiSpecs, lanternMesh, lanternHalos, lanternSpecs };
}

// ============================================================================
// Seamless North Gateway, 3 Town Borders, Basketball Court & Sakura Fountain
// ============================================================================
interface FountainAnimState {
  dropMesh: THREE.InstancedMesh;
  dropCount: number;
  cx: number;
  cz: number;
}

function buildLandmarksAndGateways(ctx: Town1Context): FountainAnimState {
  const v = ctx.staticVox;
  const g = ctx.glowVox;

  // --------------------------------------------------------------------------
  // 1. Seamless North Gateway from Town 0 (x = -5.6..5.6, z = 27.5)
  //    Positioned at z = 27.5 so Town 0 Bird's-Eye camera near Maya stays 100% clear,
  //    and widened to +/-5.6 so Mochi ([4.2, 0, 27.5]) greets right inside the east bay!
  // --------------------------------------------------------------------------
  const gateZ = 27.5;
  for (const sx of [-5.6, 5.6]) {
    v.box(sx, 0.45, gateZ, 1.15, 0.9, 1.15, KYOTO.stoneDark);
    v.box(sx, 2.75, gateZ, 0.78, 4.1, 0.78, KYOTO.stoneLight);
    v.box(sx, 4.95, gateZ, 1.05, 0.36, 1.05, KYOTO.stoneDark);
    // Hanging gateway lanterns
    v.box(sx * 0.78, 4.2, gateZ, 0.1, 0.5, 0.1, KYOTO.charred);
    g.box(sx * 0.78, 3.82, gateZ, 0.42, 0.56, 0.42, '#FFD27A');
    addWarmHalo(ctx, sx * 0.78, 3.82, gateZ, 2.2, '#FFC466');
    ctx.colliders.push({
      id: `col_north_gate_${sx < 0 ? 'w' : 'e'}`,
      type: 'box',
      minX: sx - 0.6,
      maxX: sx + 0.6,
      minZ: gateZ - 0.6,
      maxZ: gateZ + 0.6,
    });
  }
  // Curved Kyoto Stone & Timber Arch Lintel spanning Grand Boulevard
  v.box(0, 5.15, gateZ, 12.6, 0.48, 0.85, KYOTO.woodDark);
  v.box(0, 5.56, gateZ, 13.4, 0.36, 1.15, KYOTO.roof);
  v.box(0, 5.84, gateZ, 11.0, 0.24, 0.55, KYOTO.gold);

  addSignBoard(ctx, {
    titleMy: 'ခမိုမြစ်ကမ်း ရပ်ကွက်',
    titleJp: '鴨川住宅街へようこそ',
    accentHex: '#28C295',
    style: 'wood',
    x: 0,
    y: 4.9,
    z: gateZ,
    rotY: Math.PI,
    w: 4.5,
    h: 1.12,
    doubleSided: true,
  });

  // 4-Way Wooden Directional Signpost at [-5.4, 0, 30.8] (clear of archway, road & lamps!)
  const signPostZ = 30.8;
  v.cyl(-5.4, 0, 2.85, signPostZ, 0.14, KYOTO.woodDark, 8, 0.12);
  v.box(-5.4, 2.95, signPostZ, 0.38, 0.18, 0.38, KYOTO.roof);
  v.box(-5.95, 2.45, signPostZ, 1.35, 0.26, 0.08, KYOTO.woodLight, 0.12);
  v.box(-4.85, 2.1, signPostZ, 1.35, 0.26, 0.08, KYOTO.woodLight, -0.15);
  v.box(-5.4, 1.75, signPostZ + 0.55, 0.08, 0.26, 1.25, '#28C295');
  ctx.colliders.push({ id: 'col_north_signpost', type: 'circle', x: -5.4, z: signPostZ, r: 0.42 });

  // --------------------------------------------------------------------------
  // 2. 3 Clear Visual Town Borders (East -> Town 2, West -> Town 3, South -> Town 4)
  // --------------------------------------------------------------------------
  // East Border to Town 2 (Neon Ramen Alley) at x = 58, z = 78
  for (const bz of [73.4, 82.6]) {
    v.box(58, 2.1, bz, 0.72, 4.2, 0.72, KYOTO.vermilion);
    v.box(58, 0.35, bz, 0.96, 0.7, 0.96, KYOTO.charred);
    g.box(58, 3.65, bz, 0.5, 0.65, 0.5, '#FF8C5A');
    addWarmHalo(ctx, 58, 3.65, bz, 2.2, '#FF7C48');
    ctx.colliders.push({ id: `col_border_east_${bz}`, type: 'box', minX: 57.5, maxX: 58.5, minZ: bz - 0.5, maxZ: bz + 0.5 });
  }
  v.box(58, 4.35, 78, 0.68, 0.42, 10.4, KYOTO.charred);
  addSignBoard(ctx, {
    titleMy: 'နီယွန်ရာမန် ညဈေးတန်း (Pro)',
    titleJp: 'ラーメン横丁 →',
    accentHex: '#FF7058',
    style: 'neon_horizontal',
    x: 58,
    y: 4.5,
    z: 78,
    rotY: -Math.PI / 2,
    w: 4.4,
    h: 1.1,
    doubleSided: true,
  });

  // West Border to Town 3 (Sakura Care Village) at x = -58, z = 78
  for (const bz of [73.4, 82.6]) {
    v.box(-58, 2.1, bz, 0.72, 4.2, 0.72, '#EEF5F6');
    v.box(-58, 0.35, bz, 0.96, 0.7, 0.96, '#4FA8D8');
    g.box(-58, 3.65, bz, 0.45, 0.55, 0.45, '#8CE8F2');
    addWarmHalo(ctx, -58, 3.65, bz, 2.0, '#62CCE0');
    ctx.colliders.push({ id: `col_border_west_${bz}`, type: 'box', minX: -58.5, maxX: -57.5, minZ: bz - 0.5, maxZ: bz + 0.5 });
  }
  v.box(-58, 4.35, 78, 0.68, 0.42, 10.4, '#366884');
  addSignBoard(ctx, {
    titleMy: 'ချယ်ရီစောင့်ရှောက်ရေးရွာ (Pro)',
    titleJp: '← さくら介護村',
    accentHex: '#4FA8D8',
    style: 'clinic',
    x: -58,
    y: 4.5,
    z: 78,
    rotY: Math.PI / 2,
    w: 4.4,
    h: 1.1,
    doubleSided: true,
  });

  // South Border to Town 4 (Kyoto Grand Downtown) at x = 0, z = 134
  for (const bx of [-4.7, 4.7]) {
    v.box(bx, 2.25, 134, 0.78, 4.5, 0.78, '#283854');
    v.box(bx, 0.38, 134, 1.02, 0.76, 1.02, '#4A628A');
    g.box(bx, 3.9, 134, 0.44, 0.56, 0.44, '#8CC4FF');
    addWarmHalo(ctx, bx, 3.9, 134, 2.1, '#7EB4F8');
    ctx.colliders.push({ id: `col_border_south_${bx}`, type: 'box', minX: bx - 0.55, maxX: bx + 0.55, minZ: 133.45, maxZ: 134.55 });
  }
  v.box(0, 4.62, 134, 10.6, 0.46, 0.78, '#1E2A40');
  addSignBoard(ctx, {
    titleMy: 'KYOTO GRAND မြို့လယ် (Pro)',
    titleJp: '京都グランド都心 ↓',
    accentHex: '#6C8CE8',
    style: 'corporate',
    x: 0,
    y: 4.75,
    z: 134,
    rotY: Math.PI,
    w: 4.6,
    h: 1.1,
    doubleSided: true,
  });

  // --------------------------------------------------------------------------
  // 3. Fast-Travel Bus Stop Pole at [20, 0, 111.5] (Sakura Park Bus Stop!)
  // --------------------------------------------------------------------------
  // Pole sits at [21.3, 0, 112.1] so busStopPos [20, 0, 111.5] is 100% open standing space!
  v.cyl(21.3, 0, 2.55, 112.1, 0.08, '#2C4266', 8);
  v.box(21.3, 0.2, 112.1, 0.46, 0.4, 0.46, KYOTO.stoneDark);
  v.box(21.3, 2.55, 112.1, 0.68, 0.68, 0.14, '#F0B44C');
  g.box(21.3, 2.55, 112.02, 0.52, 0.52, 0.04, '#FFF6DC');
  v.box(21.3, 1.55, 112.1, 0.44, 0.62, 0.12, '#FAF5EC');
  addWarmHalo(ctx, 21.3, 2.55, 112.0, 1.6, '#FFD270');
  ctx.colliders.push({ id: 'col_bus_pole', type: 'circle', x: 21.3, z: 112.1, r: 0.36 });

  // --------------------------------------------------------------------------
  // 4. Street Basketball Half-Court (x: -50.0..-36.5, z: 113.0..126.5)
  //    Hooper Daiki stands cleanly just outside at [-35.5, 0, 113.0]!
  // --------------------------------------------------------------------------
  ctx.parcels.push({
    id: 'plaza_bball_court',
    kind: 'plaza',
    minX: -50.0,
    maxX: -36.5,
    minZ: 113.0,
    maxZ: 126.5,
    y: OW_Y.ROAD_BED,
  });
  const courtMat = new THREE.MeshStandardMaterial({ color: '#395268', roughness: 0.85, metalness: 0.02 });
  ctx.ownedMats.push(courtMat);
  addPlaneRect(ctx, -50.0, -36.5, 113.0, 126.5, OW_Y.ROAD_BED, courtMat, { thickness: 0.08 });
  // Painted red-terracotta free-throw key + white court lines at OW_Y.ROAD_MARKING (0.028 — zero overlap!)
  const keyMat = new THREE.MeshStandardMaterial({ color: '#B8503E', roughness: 0.84, metalness: 0.02 });
  ctx.ownedMats.push(keyMat);
  addPlaneRect(ctx, -49.4, -44.2, 117.4, 122.1, OW_Y.ROAD_MARKING, keyMat);
  // Crisp perimeter lines at OW_Y.ROAD_MARKING
  addPlaneRect(ctx, -49.6, -36.9, 113.3, 113.48, OW_Y.ROAD_MARKING, ctx.mats.asphaltMarkingWhite);
  addPlaneRect(ctx, -49.6, -36.9, 126.02, 126.2, OW_Y.ROAD_MARKING, ctx.mats.asphaltMarkingWhite);
  addPlaneRect(ctx, -49.6, -49.42, 113.48, 126.02, OW_Y.ROAD_MARKING, ctx.mats.asphaltMarkingWhite);
  addPlaneRect(ctx, -37.08, -36.9, 113.48, 126.02, OW_Y.ROAD_MARKING, ctx.mats.asphaltMarkingWhite);
  // Hoop stanchion, backboard, orange rim & basketball at west end (-49.2, 119.75)
  v.box(-49.2, 1.85, 119.75, 0.24, 3.7, 0.24, '#2E3440');
  v.box(-48.65, 3.42, 119.75, 1.15, 0.18, 0.18, '#2E3440');
  v.box(-48.1, 3.45, 119.75, 0.12, 1.25, 1.85, '#F2F5F8');
  v.box(-48.02, 3.35, 119.75, 0.05, 0.56, 0.72, '#E05242');
  v.box(-47.62, 3.05, 119.75, 0.76, 0.08, 0.76, '#E86228');
  v.box(-47.62, 2.75, 119.75, 0.52, 0.48, 0.52, '#E6E4DC');
  // Resting orange basketball near free-throw line
  v.box(-43.6, 0.18, 119.3, 0.34, 0.34, 0.34, '#E0682A');
  // Chain-link fence posts along west & south edges + court floodlight
  for (let fz = 113.2; fz <= 126.4; fz += 2.64) {
    v.cyl(-50.0, 0, 3.2, fz, 0.06, '#505A66', 6);
  }
  v.box(-50.0, 3.18, 119.75, 0.08, 0.08, 13.4, '#505A66');
  for (let fx = -49.8; fx <= -36.6; fx += 2.64) {
    v.cyl(fx, 0, 3.2, 126.5, 0.06, '#505A66', 6);
  }
  v.box(-43.2, 3.18, 126.5, 13.4, 0.08, 0.08, '#505A66');
  // Court bleacher bench along south edge
  v.box(-43.2, 0.45, 125.6, 4.6, 0.14, 0.62, KYOTO.woodLight);
  v.box(-43.2, 0.22, 125.6, 4.2, 0.38, 0.42, '#4A5260');
  ctx.colliders.push(
    { id: 'col_bball_west_fence', type: 'box', minX: -50.3, maxX: -48.9, minZ: 113.0, maxZ: 126.8 },
    { id: 'col_bball_south_fence', type: 'box', minX: -50.3, maxX: -36.5, minZ: 125.2, maxZ: 126.8 },
  );

  // --------------------------------------------------------------------------
  // 5. Circular Sakura Park Water Fountain Plaza (center [43, 0, 120])
  // --------------------------------------------------------------------------
  const fCx = 43.0;
  const fCz = 120.0;
  ctx.parcels.push({
    id: 'plaza_sakura_fountain',
    kind: 'plaza',
    minX: 34.0,
    maxX: 52.0,
    minZ: 112.0,
    maxZ: 128.0,
    y: OW_Y.ROAD_BED,
  });
  addPlaneRect(ctx, 34.0, 52.0, 112.0, 128.0, OW_Y.ROAD_BED, ctx.mats.wetCobblestone, {
    thickness: 0.08,
    uvScale: 0.22,
  });

  // Multi-tier carved stone fountain basin
  v.cyl(fCx, 0, 0.62, fCz, 3.15, KYOTO.stoneLight, 16);
  v.cyl(fCx, 0.56, 0.72, fCz, 3.3, KYOTO.stone, 16);
  // Fountain water surface (sits cleanly at y = 0.58 inside basin)
  const fWaterGeo = new THREE.CylinderGeometry(2.85, 2.85, 0.08, 18);
  ctx.ownedGeos.push(fWaterGeo);
  const fWaterMesh = new THREE.Mesh(fWaterGeo, ctx.mats.water);
  fWaterMesh.position.set(fCx, 0.58, fCz);
  ctx.group.add(fWaterMesh);
  // Central sculpted pedestal & upper bowl
  v.cyl(fCx, 0.5, 1.9, fCz, 0.52, KYOTO.stoneDark, 10, 0.36);
  v.cyl(fCx, 1.78, 2.02, fCz, 1.38, KYOTO.stoneLight, 14, 1.48);
  v.cyl(fCx, 2.0, 2.68, fCz, 0.28, KYOTO.stone, 10, 0.16);
  g.box(fCx, 2.75, fCz, 0.24, 0.24, 0.24, '#BCEEF5');
  addWarmHalo(ctx, fCx, 2.7, fCz, 2.4, '#92E4F2');
  ctx.colliders.push({ id: 'col_park_fountain', type: 'circle', x: fCx, z: fCz, r: 3.35 });

  // 4 Park viewing benches circling the fountain
  for (const [bx, bz, ry] of [
    [fCx - 5.4, fCz, Math.PI / 2],
    [fCx + 5.4, fCz, -Math.PI / 2],
    [fCx, fCz - 5.4, 0],
    [fCx, fCz + 5.4, Math.PI],
  ] as const) {
    v.box(bx, 0.44, bz, 2.1, 0.12, 0.62, KYOTO.woodLight, ry);
    v.box(bx, 0.22, bz, 1.8, 0.4, 0.44, KYOTO.woodDark, ry);
    ctx.colliders.push({ id: `col_fountain_bench_${bx}_${bz}`, type: 'circle', x: bx, z: bz, r: 0.95 });
  }

  // Animated water jet droplets (InstancedMesh — 1 draw call!)
  const dropCount = 24;
  const dropGeo = new THREE.BoxGeometry(0.11, 0.16, 0.11);
  ctx.ownedGeos.push(dropGeo);
  const dropMat = new THREE.MeshBasicMaterial({ color: '#D4F6FA', transparent: true, opacity: 0.82 });
  ctx.ownedMats.push(dropMat);
  const dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  dropMesh.raycast = () => {};
  ctx.group.add(dropMesh);

  return { dropMesh, dropCount, cx: fCx, cz: fCz };
}

// ============================================================================
// Instanced Street Props, Trees, Utility Poles with Sagging Cables & Crosswalks
// ============================================================================
interface PetalAnimState {
  petalMesh: THREE.InstancedMesh;
  petals: ReadonlyArray<{ x: number; y: number; z: number; vx: number; vy: number; phase: number }>;
}

function buildTown1RoadsAndStreetscape(ctx: Town1Context): PetalAnimState {
  // --------------------------------------------------------------------------
  // 1. Disjoint Base Meadow Halves at OW_Y.BASE_MEADOW (-0.08) — Canal Cut Out!
  // --------------------------------------------------------------------------
  addPlaneRect(ctx, -61.0, 61.0, 20.42, 55.3, OW_Y.BASE_MEADOW, ctx.mats.meadowGround, { uvScale: 0.12 });
  addPlaneRect(ctx, -61.0, 61.0, 68.7, 137.0, OW_Y.BASE_MEADOW, ctx.mats.meadowGround, { uvScale: 0.12 });

  // --------------------------------------------------------------------------
  // 2. Disjoint Road & Promenade Network (ALL top at OW_Y.ROAD_BED = 0.00!)
  // --------------------------------------------------------------------------
  const addRoad = (id: string, x0: number, x1: number, z0: number, z1: number, kind: 'road' | 'plaza' = 'road', mat?: THREE.Material) => {
    ctx.parcels.push({ id, kind, minX: x0, maxX: x1, minZ: z0, maxZ: z1, y: OW_Y.ROAD_BED });
    addPlaneRect(ctx, x0, x1, z0, z1, OW_Y.ROAD_BED, mat ?? ctx.mats.asphaltRoad, {
      thickness: 0.1,
      uvScale: mat === ctx.mats.wetCobblestone ? 0.24 : 0.18,
    });
  };

  // Central Grand Boulevard segments (x: -4.2..4.2)
  addRoad('road_blvd_n1', -4.2, 4.2, 20.42, 44.0);
  addRoad('road_blvd_x_north', -4.2, 4.2, 44.0, 51.0);
  addRoad('road_blvd_n_bridge', -4.2, 4.2, 51.0, 55.3, 'road', ctx.mats.wetCobblestone);
  addRoad('road_blvd_s_bridge', -4.2, 4.2, 68.7, 74.0, 'road', ctx.mats.wetCobblestone);
  addRoad('road_blvd_x_main', -4.2, 4.2, 74.0, 82.0);
  addRoad('road_blvd_mid', -4.2, 4.2, 82.0, 104.0);
  addRoad('road_blvd_x_south', -4.2, 4.2, 104.0, 111.0);
  addRoad('road_blvd_s_border', -4.2, 4.2, 111.0, 137.0);

  // North Residential Ave (z: 44.0..51.0)
  addRoad('road_north_w', -55.0, -4.2, 44.0, 51.0);
  addRoad('road_north_e', 4.2, 55.0, 44.0, 51.0);

  // Open North Park & Morning Market Connector Avenues (z: 20.42..44.0, ZERO overlap with buildings/aprons!)
  addRoad('road_park_nw_link', -36.0, -30.0, 20.42, 44.0, 'road', ctx.mats.wetCobblestone);
  addRoad('road_market_ne_link', 30.0, 36.0, 20.42, 44.0, 'road', ctx.mats.wetCobblestone);

  // North & South Riverside Wet-Cobblestone Promenades
  addRoad('plaza_prom_nw', -56.0, -4.2, 51.0, 55.3, 'plaza', ctx.mats.wetCobblestone);
  addRoad('plaza_prom_ne', 4.2, 56.0, 51.0, 55.3, 'plaza', ctx.mats.wetCobblestone);
  addRoad('plaza_prom_sw', -56.0, -4.2, 68.7, 74.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('plaza_prom_se', 4.2, 56.0, 68.7, 74.0, 'plaza', ctx.mats.wetCobblestone);

  // Main Cross-Town Avenue (z: 74.0..82.0 — reaches Town 3 at -61 & Town 2 at +61!)
  addRoad('road_main_w', -61.0, -4.2, 74.0, 82.0);
  addRoad('road_main_e', 4.2, 61.0, 74.0, 82.0);

  // South Park Avenue (z: 104.0..111.0)
  addRoad('road_south_w', -54.0, -4.2, 104.0, 111.0);
  addRoad('road_south_e', 4.2, 54.0, 104.0, 111.0);

  // Flush y = 0.00 granite walkways bridging building exitPos to avenues (ZERO overlap!)
  // North buildings exits (z = 42.8..43.2) -> apron z = 42.2..44.0
  addRoad('apron_obaa', -52.0, -38.0, 42.2, 44.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_aung', -24.0, -10.0, 42.2, 44.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_konbini', 10.0, 24.0, 41.7, 44.0, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_sato', 39.0, 51.0, 41.7, 44.0, 'plaza', ctx.mats.wetCobblestone);
  // Mochi guide welcoming shoulder on East side of North Gateway
  addRoad('apron_mochi', 4.2, 7.0, 25.0, 30.5, 'plaza', ctx.mats.wetCobblestone);
  // Mid-south buildings exits (z = 83.6..84.0) -> apron z = 82.0..84.8
  addRoad('apron_lib', -52.0, -38.0, 82.0, 84.8, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_uba', -24.0, -10.0, 82.0, 84.8, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_clinic', 10.0, 24.0, 82.0, 84.8, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_tanaka', 39.0, 51.0, 82.0, 85.3, 'plaza', ctx.mats.wetCobblestone);
  // Far-south exits (z = 113.0) & Bus Stop [20, 0, 111.5] & Daiki [-35.5, 0, 113.0]
  addRoad('apron_watanabe', -26.5, -13.5, 111.0, 114.3, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_bus_stop', 13.0, 27.0, 111.0, 114.3, 'plaza', ctx.mats.wetCobblestone);
  addRoad('apron_daiki', -36.5, -33.0, 111.0, 115.5, 'plaza', ctx.mats.wetCobblestone);

  // --------------------------------------------------------------------------
  // 3. Road Markings & Zebra Crosswalks at OW_Y.ROAD_MARKING (0.028 — ZERO Z-fight!)
  // --------------------------------------------------------------------------
  const markVox = new VoxelBuilder();
  // Yellow dashed centerline along Grand Boulevard
  for (const [zStart, zEnd] of [
    [24.5, 42.2],
    [84.5, 102.0],
    [113.5, 132.5],
  ] as const) {
    for (let z = zStart; z <= zEnd; z += 3.6) {
      markVox.box(0, OW_Y.ROAD_MARKING - 0.005, z, 0.22, 0.01, 2.0, '#E5B243');
    }
  }
  // Yellow dashed centerlines along North, Main & South East-West Avenues
  for (const roadZ of [47.5, 78.0, 107.5]) {
    for (let x = -53; x <= -7.5; x += 4.2) {
      markVox.box(x, OW_Y.ROAD_MARKING - 0.005, roadZ, 2.1, 0.01, 0.22, '#E5B243');
    }
    for (let x = 7.5; x <= 53; x += 4.2) {
      markVox.box(x, OW_Y.ROAD_MARKING - 0.005, roadZ, 2.1, 0.01, 0.22, '#E5B243');
    }
  }
  // White Zebra Crosswalks at all 3 Grand Boulevard Intersections!
  for (const iz of [47.5, 78.0, 107.5]) {
    const halfSpan = iz === 78.0 ? 4.0 : 3.5;
    // North & South zebra bands across Grand Blvd
    for (const cz of [iz - halfSpan - 0.9, iz + halfSpan + 0.9]) {
      for (let sx = -3.2; sx <= 3.2; sx += 0.92) {
        markVox.box(sx, OW_Y.ROAD_MARKING - 0.004, cz, 0.46, 0.01, 1.55, '#E7E4DC');
      }
    }
    // West & East zebra bands across Cross Avenues
    for (const cx of [-5.3, 5.3]) {
      for (let sz = iz - halfSpan + 0.7; sz <= iz + halfSpan - 0.7; sz += 0.95) {
        markVox.box(cx, OW_Y.ROAD_MARKING - 0.004, sz, 1.55, 0.01, 0.46, '#E7E4DC');
      }
    }
  }
  // White Zebra Crosswalks highlighting the North Park (x=-33) & Morning Market (x=+33) avenues!
  for (const ax of [-33.0, 33.0]) {
    for (let sx = ax - 2.3; sx <= ax + 2.3; sx += 0.92) {
      markVox.box(sx, OW_Y.ROAD_MARKING - 0.004, 43.1, 0.46, 0.01, 1.45, '#E7E4DC');
    }
  }
  const markMesh = markVox.mesh(ctx.toonKit, { outline: false });
  markMesh.receiveShadow = true;
  ctx.ownedGeos.push(markMesh.geometry);
  ctx.group.add(markMesh);

  // --------------------------------------------------------------------------
  // 4. Instanced Sakura & Weeping Willow Trees (Lush Riverside Canopy!)
  // --------------------------------------------------------------------------
  const sakuraPositions: ReadonlyArray<[number, number, number]> = [
    // North Gateway pocket grove (clear of NW/NE Park Avenues AND Boutique/Sky Leaderboard Entrance Plazas!)
    [-8.6, 28.6, 1.1],
    [8.6, 28.6, 1.1],
    [-27.2, 25.5, 1.16],
    [27.2, 25.5, 1.16],
    [-55.5, 29.0, 1.15],
    [55.0, 29.5, 1.15],
    // North & South Kamo Riverside overhanging cherry trees!
    [-51.0, 54.0, 1.15],
    [-39.5, 54.0, 1.22],
    [-23.5, 54.0, 1.18],
    [-12.5, 54.0, 1.14],
    [12.5, 54.0, 1.16],
    [23.5, 54.0, 1.2],
    [39.5, 54.0, 1.15],
    [51.0, 54.0, 1.18],
    [-51.0, 70.0, 1.16],
    [-39.0, 70.0, 1.2],
    [-23.5, 70.0, 1.15],
    [-11.5, 70.0, 1.12],
    [11.5, 70.0, 1.16],
    [23.5, 70.0, 1.2],
    [39.0, 70.0, 1.18],
    [51.0, 70.0, 1.15],
    // Mid-South Sakura Park Avenue & Fountain Grove
    [-32.5, 100.8, 1.18],
    [-9.5, 100.8, 1.14],
    [9.5, 100.8, 1.15],
    [32.5, 100.8, 1.2],
    [54.5, 100.8, 1.16],
    [-54.5, 100.8, 1.15],
    [33.0, 129.8, 1.25],
    [53.0, 129.8, 1.22],
    [-30.5, 129.5, 1.18],
    [-9.5, 129.5, 1.15],
    [9.5, 129.5, 1.16],
  ];

  const sakuraVox = new VoxelBuilder();
  sakuraVox.cyl(0, 0, 2.7, 0, 0.32, '#5E3D28', 7, 0.22);
  sakuraVox.box(-0.7, 2.5, 0.3, 0.2, 1.1, 0.2, '#5E3D28', 0.4);
  sakuraVox.box(0.65, 2.55, -0.25, 0.2, 1.0, 0.2, '#5E3D28', -0.4);
  sakuraVox.box(0, 3.85, 0, 3.3, 1.55, 3.1, KYOTO.sakura);
  sakuraVox.box(-1.1, 3.45, 0.65, 2.1, 1.25, 2.0, KYOTO.sakuraDeep);
  sakuraVox.box(1.05, 3.55, -0.55, 2.0, 1.25, 2.1, KYOTO.sakuraLight);
  sakuraVox.box(0, 4.68, 0.15, 2.1, 0.95, 1.9, KYOTO.sakuraLight);
  const sakuraGeo = sakuraVox.geometry();
  ctx.ownedGeos.push(sakuraGeo);
  const sakuraInst = new THREE.InstancedMesh(sakuraGeo, ctx.toonKit.vertexToonMat, sakuraPositions.length);
  sakuraInst.castShadow = true;
  sakuraInst.receiveShadow = true;
  sakuraPositions.forEach(([tx, tz, sc], idx) => {
    _dummy.position.set(tx, -0.04, tz);
    _dummy.rotation.set(0, idx * 1.13, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    sakuraInst.setMatrixAt(idx, _dummy.matrix);
    ctx.colliders.push({ id: `col_sakura_${idx}`, type: 'circle', x: tx, z: tz, r: 0.52 * sc });
  });
  sakuraInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(sakuraInst);

  // Overhanging Weeping Willows along Kamo Canal Banks!
  const willowPositions: ReadonlyArray<[number, number, number]> = [
    [-45.0, 54.4, 1.15],
    [-18.0, 54.4, 1.18],
    [18.0, 54.4, 1.15],
    [45.0, 54.4, 1.12],
    [-45.0, 69.6, 1.16],
    [-18.0, 69.6, 1.14],
    [18.0, 69.6, 1.18],
    [45.0, 69.6, 1.12],
  ];
  const willowVox = new VoxelBuilder();
  willowVox.cyl(0, 0, 2.8, 0, 0.28, '#543A26', 7, 0.2);
  willowVox.box(0, 3.65, 0, 3.2, 1.25, 3.0, '#4E8C56');
  // Draping emerald willow curtain fronds
  for (const [fx, fz] of [
    [-1.2, 0.9],
    [-0.4, 1.2],
    [0.5, 1.15],
    [1.25, 0.8],
    [-1.1, -0.9],
    [0.1, -1.15],
    [1.15, -0.85],
  ] as const) {
    willowVox.box(fx, 2.2, fz, 0.28, 2.15, 0.28, '#62A666');
  }
  const willowGeo = willowVox.geometry();
  ctx.ownedGeos.push(willowGeo);
  const willowInst = new THREE.InstancedMesh(willowGeo, ctx.toonKit.vertexToonMat, willowPositions.length);
  willowInst.castShadow = true;
  willowInst.receiveShadow = true;
  willowPositions.forEach(([wx, wz, sc], idx) => {
    _dummy.position.set(wx, 0, wz);
    _dummy.rotation.set(0, idx * 0.85, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    willowInst.setMatrixAt(idx, _dummy.matrix);
    ctx.colliders.push({ id: `col_willow_${idx}`, type: 'circle', x: wx, z: wz, r: 0.45 });
  });
  willowInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(willowInst);

  // --------------------------------------------------------------------------
  // 5. Instanced Kyoto Streetlamps & Stepped Riverside Stone Lamps (Toro)
  // --------------------------------------------------------------------------
  const lampPositions: ReadonlyArray<[number, number]> = [
    [-4.8, 34.0],
    [4.8, 34.0],
    [-4.8, 39.5],
    [4.8, 39.5],
    [-28.0, 43.4],
    [28.0, 43.4],
    [-53.5, 43.4],
    [53.5, 43.4],
    [-4.8, 88.0],
    [4.8, 88.0],
    [-4.8, 99.0],
    [4.8, 99.0],
    [-28.0, 82.6],
    [28.0, 82.6],
    [-53.5, 82.6],
    [53.5, 82.6],
    [-4.8, 118.0],
    [4.8, 118.0],
    [-4.8, 128.0],
    [4.8, 128.0],
    [-31.0, 111.6],
    [31.0, 111.6],
  ];

  const lampVox = new VoxelBuilder();
  lampVox.cyl(0, 0, 0.35, 0, 0.22, '#2B303C', 6);
  lampVox.cyl(0, 0.35, 3.85, 0, 0.08, '#2C323E', 6, 0.065);
  lampVox.box(0, 4.12, 0, 0.42, 0.14, 0.42, '#2B303C');
  lampVox.box(0, 4.46, 0, 0.56, 0.14, 0.56, KYOTO.roof);
  const lampGeo = lampVox.geometry();
  ctx.ownedGeos.push(lampGeo);
  const lampInst = new THREE.InstancedMesh(lampGeo, ctx.toonKit.vertexToonMat, lampPositions.length);
  lampInst.castShadow = true;

  const globeGeo = new THREE.BoxGeometry(0.32, 0.36, 0.32);
  ctx.ownedGeos.push(globeGeo);
  const globeMat = new THREE.MeshBasicMaterial({ color: '#FFE49E', toneMapped: false });
  ctx.ownedMats.push(globeMat);
  const globeInst = new THREE.InstancedMesh(globeGeo, globeMat, lampPositions.length);

  lampPositions.forEach(([lx, lz], idx) => {
    _dummy.position.set(lx, 0, lz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    lampInst.setMatrixAt(idx, _dummy.matrix);
    _dummy.position.set(lx, 4.28, lz);
    _dummy.updateMatrix();
    globeInst.setMatrixAt(idx, _dummy.matrix);
    addWarmHalo(ctx, lx, 4.28, lz, 2.25, '#FFC86C');
    ctx.colliders.push({ id: `col_lamp_${idx}`, type: 'circle', x: lx, z: lz, r: 0.28 });
  });
  lampInst.instanceMatrix.needsUpdate = true;
  globeInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(lampInst, globeInst);

  // Stepped Riverside Stone Toro Lamps lining North & South Canal Promenades
  const toroPositions: ReadonlyArray<[number, number]> = [
    [-55, 55.1],
    [-36.5, 55.1],
    [-27.5, 55.1],
    [-8.5, 55.1],
    [8.5, 55.1],
    [27.5, 55.1],
    [36.5, 55.1],
    [55, 55.1],
    [-55, 68.9],
    [-36.5, 68.9],
    [-27.5, 68.9],
    [-8.5, 68.9],
    [8.5, 68.9],
    [27.5, 68.9],
    [36.5, 68.9],
    [55, 68.9],
  ];
  const toroVox = new VoxelBuilder();
  toroVox.cyl(0, 0, 0.25, 0, 0.34, KYOTO.stoneDark, 6);
  toroVox.cyl(0, 0.25, 0.95, 0, 0.14, KYOTO.stone, 6, 0.12);
  toroVox.cyl(0, 0.95, 1.12, 0, 0.3, KYOTO.stoneLight, 6);
  toroVox.cyl(0, 1.5, 1.82, 0, 0.48, KYOTO.roof, 6, 0.12);
  const toroGeo = toroVox.geometry();
  ctx.ownedGeos.push(toroGeo);
  const toroInst = new THREE.InstancedMesh(toroGeo, ctx.toonKit.vertexToonMat, toroPositions.length);
  toroInst.castShadow = true;

  const toroCoreGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
  ctx.ownedGeos.push(toroCoreGeo);
  const toroCoreInst = new THREE.InstancedMesh(toroCoreGeo, globeMat, toroPositions.length);
  toroPositions.forEach(([tx, tz], idx) => {
    _dummy.position.set(tx, 0, tz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    toroInst.setMatrixAt(idx, _dummy.matrix);
    _dummy.position.set(tx, 1.32, tz);
    _dummy.updateMatrix();
    toroCoreInst.setMatrixAt(idx, _dummy.matrix);
    addWarmHalo(ctx, tx, 1.34, tz, 1.75, '#FFC262');
    ctx.colliders.push({ id: `col_toro_${idx}`, type: 'circle', x: tx, z: tz, r: 0.36 });
  });
  toroInst.instanceMatrix.needsUpdate = true;
  toroCoreInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(toroInst, toroCoreInst);

  // --------------------------------------------------------------------------
  // 6. Japanese Wooden Utility Poles (Denchu) + Sagging Catenary Power Cables!
  // --------------------------------------------------------------------------
  const poleLines: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [
      [-55.5, 42.8],
      [-37.2, 42.8],
      [-6.2, 42.8],
      [6.2, 42.8],
      [37.2, 42.8],
      [55.5, 42.8],
    ],
    [
      [-55.5, 83.2],
      [-31.0, 83.2],
      [-6.2, 83.2],
      [6.2, 83.2],
      [31.0, 83.2],
      [55.5, 83.2],
    ],
  ];

  const allPoles = poleLines.flat();
  const poleVox = new VoxelBuilder();
  poleVox.cyl(0, 0, 7.6, 0, 0.16, '#5A4434', 7, 0.12);
  poleVox.box(0, 7.2, 0, 0.14, 0.14, 1.65, '#3E434E');
  poleVox.box(0, 6.65, 0, 0.12, 0.12, 1.35, '#3E434E');
  poleVox.cyl(0.26, 5.7, 6.35, 0, 0.24, '#7E8690', 8); // Cylinder transformer
  const poleGeo = poleVox.geometry();
  ctx.ownedGeos.push(poleGeo);
  const poleInst = new THREE.InstancedMesh(poleGeo, ctx.toonKit.vertexToonMat, allPoles.length);
  poleInst.castShadow = true;
  allPoles.forEach(([px, pz], idx) => {
    _dummy.position.set(px, 0, pz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    poleInst.setMatrixAt(idx, _dummy.matrix);
    ctx.colliders.push({ id: `col_pole_${idx}`, type: 'circle', x: px, z: pz, r: 0.28 });
  });
  poleInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(poleInst);

  // Sagging Catenary Power Cables merged into 1 single lightweight LineSegments draw call!
  const wirePoints: number[] = [];
  for (const line of poleLines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const [x0, z0] = line[i];
      const [x1, z1] = line[i + 1];
      for (const [wireY, zOff, sag] of [
        [7.22, -0.68, 0.55],
        [7.22, 0.68, 0.55],
        [6.66, 0.0, 0.68],
      ] as const) {
        const segs = 8;
        for (let s = 0; s < segs; s += 1) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const sag0 = 4 * t0 * (1 - t0) * sag;
          const sag1 = 4 * t1 * (1 - t1) * sag;
          wirePoints.push(
            x0 + (x1 - x0) * t0,
            wireY - sag0,
            z0 + (z1 - z0) * t0 + zOff,
            x0 + (x1 - x0) * t1,
            wireY - sag1,
            z0 + (z1 - z0) * t1 + zOff,
          );
        }
      }
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePoints, 3));
  ctx.ownedGeos.push(wireGeo);
  const wireMat = new THREE.LineBasicMaterial({ color: '#242730' });
  ctx.ownedMats.push(wireMat);
  const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
  wireMesh.raycast = () => {};
  ctx.group.add(wireMesh);

  // --------------------------------------------------------------------------
  // 7. Street Furniture: Postboxes, Extra Vending Machines, Scooters, Benches, Bollards
  // --------------------------------------------------------------------------
  const v = ctx.staticVox;
  const g = ctx.glowVox;

  // Classic Red Japanese Postboxes (near Konbini & Clinic & Bus Stop!)
  for (const [px, pz] of [
    [9.2, 43.2],
    [9.2, 83.2],
    [27.8, 112.2],
  ] as const) {
    v.cyl(px, 0, 0.65, pz, 0.14, '#343842', 8);
    v.box(px, 1.08, pz, 0.54, 0.78, 0.44, '#D83834');
    v.box(px, 1.5, pz, 0.6, 0.1, 0.5, '#A82624');
    v.box(px, 1.24, pz + 0.23, 0.34, 0.08, 0.04, '#1F222A');
    ctx.colliders.push({ id: `col_postbox_${px}_${pz}`, type: 'circle', x: px, z: pz, r: 0.38 });
  }

  // Street Beverage Vending Machines (along Main Ave & Park!)
  for (const [vx, vz, bodyHex, ry] of [
    [-31.5, 83.8, '#2C82C9', 0],
    [32.5, 83.8, '#28A87A', 0],
    [-8.5, 112.2, '#D84842', Math.PI],
  ] as const) {
    v.box(vx, 1.05, vz, 0.96, 2.08, 0.72, bodyHex, ry);
    g.box(vx, 1.42, vz + (ry === 0 ? -0.37 : 0.37), 0.74, 0.85, 0.05, '#FFF8E4', ry);
    ctx.colliders.push({ id: `col_vending_${vx}_${vz}`, type: 'box', minX: vx - 0.55, maxX: vx + 0.55, minZ: vz - 0.45, maxZ: vz + 0.45 });
  }

  // Parked Japanese Commuter Scooters (near Tea House, Library & Watanabe House)
  for (const [sx, sz, col, ry] of [
    [-25.5, 83.6, '#F2C14E', 0.35],
    [25.5, 83.6, '#58A8D8', -0.4],
    [-11.8, 112.8, '#E05A4A', 0.2],
  ] as const) {
    v.box(sx, 0.28, sz - 0.52, 0.18, 0.48, 0.48, '#252830', ry);
    v.box(sx, 0.28, sz + 0.52, 0.18, 0.48, 0.48, '#252830', ry);
    v.box(sx, 0.58, sz, 0.42, 0.42, 1.15, col, ry);
    v.box(sx, 0.84, sz - 0.15, 0.38, 0.14, 0.55, '#2E2B30', ry);
    v.box(sx, 0.95, sz + 0.46, 0.62, 0.22, 0.18, '#DCE2E8', ry);
    ctx.colliders.push({ id: `col_scooter_${sx}_${sz}`, type: 'circle', x: sx, z: sz, r: 0.75 });
  }

  // Riverside Promenade Wooden Viewing Benches
  for (const [bx, bz, ry] of [
    [-21.0, 52.8, 0],
    [21.0, 52.8, 0],
    [-21.0, 71.2, Math.PI],
    [21.0, 71.2, Math.PI],
    [-44.0, 71.2, Math.PI],
    [44.0, 71.2, Math.PI],
  ] as const) {
    v.box(bx, 0.45, bz, 2.2, 0.12, 0.62, KYOTO.woodLight, ry);
    v.box(bx, 0.24, bz, 1.9, 0.4, 0.44, KYOTO.woodDark, ry);
    ctx.colliders.push({ id: `col_prom_bench_${bx}_${bz}`, type: 'box', minX: bx - 1.15, maxX: bx + 1.15, minZ: bz - 0.4, maxZ: bz + 0.4 });
  }

  // Instanced Safety Bollards guarding corners & bridge approaches
  const bollardPos: ReadonlyArray<[number, number]> = [
    [-4.8, 54.4],
    [4.8, 54.4],
    [-4.8, 69.6],
    [4.8, 69.6],
    [-35.2, 54.4],
    [-28.8, 54.4],
    [28.8, 54.4],
    [35.2, 54.4],
    [-35.2, 69.6],
    [-28.8, 69.6],
    [28.8, 69.6],
    [35.2, 69.6],
    [-6.2, 72.8],
    [6.2, 72.8],
    [-6.2, 102.8],
    [6.2, 102.8],
  ];
  const bolGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.82, 8);
  ctx.ownedGeos.push(bolGeo);
  const bolInst = new THREE.InstancedMesh(bolGeo, ctx.mats.darkMetal, bollardPos.length);
  bolInst.castShadow = true;
  bollardPos.forEach(([bx, bz], idx) => {
    _dummy.position.set(bx, 0.41, bz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    bolInst.setMatrixAt(idx, _dummy.matrix);
  });
  bolInst.instanceMatrix.needsUpdate = true;
  ctx.group.add(bolInst);

  // Gentle Falling Sakura Petals over Kamo Riverside (48 instanced drifting petals — 1 draw call!)
  const petals = Array.from({ length: 48 }, (_, i) => ({
    x: -54 + ((i * 29) % 108),
    y: 1.5 + (i % 7) * 1.1,
    z: 26 + ((i * 37) % 102),
    vx: 0.45 + (i % 4) * 0.14,
    vy: 0.32 + (i % 3) * 0.09,
    phase: i * 0.92,
  }));
  const petalGeo = new THREE.BoxGeometry(0.16, 0.03, 0.11);
  ctx.ownedGeos.push(petalGeo);
  const petalMat = new THREE.MeshBasicMaterial({ color: '#FFC2D6', transparent: true, opacity: 0.85 });
  ctx.ownedMats.push(petalMat);
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, petals.length);
  petalMesh.raycast = () => {};
  ctx.group.add(petalMesh);

  return { petalMesh, petals };
}

// ============================================================================
// Public Export: buildTown1Riverside
// ============================================================================
export function buildTown1Riverside(mats: WorldMaterialPack, toonKit: ToonKit): TownBuildResult {
  const group = new THREE.Group();
  group.name = 'town1_kamo_riverside';

  const ctx: Town1Context = {
    group,
    mats,
    toonKit,
    colliders: [],
    parcels: [],
    ownedGeos: [],
    ownedMats: [],
    ownedTex: [],
    signs: [],
    lampHaloSprites: [],
    lampHaloMats: [],
    doorPadMats: [],
    staticVox: new VoxelBuilder(),
    glowVox: new VoxelBuilder(),
  };

  const doors = getBuildingsForTown('town1');

  // 1. Roads, meadow halves, crosswalks, trees, streetlamps, utility poles & props
  const petalAnim = buildTown1RoadsAndStreetscape(ctx);
  // 2. Kamo River Canal, 3 arched bridges, 14 koi & 14 drifting lanterns
  const canalAnim = buildKamoCanalAndBridges(ctx);
  // 3. All 10 unique enterable buildings
  buildTown1Buildings(ctx, doors);
  // 4. North Gateway, 3 Town Borders, Bus Stop Pole, Basketball Court & Sakura Fountain
  const fountainAnim = buildLandmarksAndGateways(ctx);

  // Merge accumulated static landmark & street-prop voxels into 2 crisp draw calls
  const staticMesh = ctx.staticVox.mesh(toonKit, { outline: false });
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  ctx.ownedGeos.push(staticMesh.geometry);
  group.add(staticMesh);

  const glowMesh = ctx.glowVox.mesh(toonKit, { outline: false, unlit: true });
  ctx.ownedGeos.push(glowMesh.geometry);
  group.add(glowMesh);

  // Strict Zero-Overlap Parcel Audit!
  assertNoParcelOverlaps(ctx.parcels, { label: 'town1', throwOnOverlap: true });

  // Mount Town 1 Expansion (NW Sakura Lake Park, NE Morning Market, Mirror Lake, 4 FREE Stamps & street craft!)
  const exp = mountTown1Expansion(group, mats, toonKit, ctx.colliders);
  // Mount Iconic Town 1 Entrance Landmarks (Style & Emote Boutique + 36m Sky-High 3D Leaderboard Monument!)
  const entranceLandmarks = mountTown1Landmarks(group, mats, toonKit, ctx.colliders);

  const update = (t: number, lamps: number) => {
    mats.updateWater(t, lamps);
    exp.update(t, lamps);
    entranceLandmarks.update(t, lamps);

    // Smooth lamp halo intensity matching day/night cycle
    const haloOpacity = 0.16 + Math.max(0, Math.min(1, lamps)) * 0.58;
    for (let i = 0; i < ctx.lampHaloMats.length; i += 1) {
      ctx.lampHaloMats[i].opacity = haloOpacity * (0.92 + 0.08 * Math.sin(t * 2.4 + i));
    }

    // Welcoming doorway pad glow shimmer
    const padPulse = 0.34 + lamps * 0.35 + Math.sin(t * 2.8) * 0.08;
    for (let i = 0; i < ctx.doorPadMats.length; i += 1) {
      ctx.doorPadMats[i].emissiveIntensity = padPulse;
    }

    // 14 Swimming Koi Fish along curved paths below Kamo water surface
    for (let i = 0; i < canalAnim.koiSpecs.length; i += 1) {
      const k = canalAnim.koiSpecs[i];
      const ang = t * k.speed + k.phase;
      const kx = k.baseX + Math.sin(ang) * k.ampX;
      const kz = k.baseZ + Math.sin(ang * 2) * k.ampZ * 0.55;
      const dx = Math.cos(ang) * k.ampX * k.speed;
      const dz = Math.cos(ang * 2) * k.ampZ * 1.1 * k.speed;
      const yaw = Math.atan2(dx, dz) + Math.sin(t * 7.5 + k.phase) * 0.14;
      _dummy.position.set(kx, OW_Y.WATER_SURFACE - 0.14, kz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.setScalar(k.scale);
      _dummy.updateMatrix();
      canalAnim.koiMesh.setMatrixAt(i, _dummy.matrix);
    }
    canalAnim.koiMesh.instanceMatrix.needsUpdate = true;

    // 14 Drifting Glowing Paper Lanterns (Toro Nagashi)
    for (let i = 0; i < canalAnim.lanternSpecs.length; i += 1) {
      const l = canalAnim.lanternSpecs[i];
      const rawX = l.x0 + t * l.speed;
      const lx = -58 + ((((rawX + 58) % 116) + 116) % 116);
      const lz = l.z0 + Math.sin(t * 0.7 + l.bobPhase) * 0.35;
      const ly = OW_Y.WATER_SURFACE + 0.02 + Math.sin(t * 1.8 + l.bobPhase) * 0.035;
      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set(0, Math.sin(t * 0.5 + l.bobPhase) * 0.25, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      canalAnim.lanternMesh.setMatrixAt(i, _dummy.matrix);
      canalAnim.lanternHalos[i].position.set(lx, ly + 0.34, lz);
    }
    canalAnim.lanternMesh.instanceMatrix.needsUpdate = true;

    // Animated Fountain Water Arcs
    for (let i = 0; i < fountainAnim.dropCount; i += 1) {
      const phase = ((t * 1.25 + i / fountainAnim.dropCount) % 1 + 1) % 1;
      const ringAng = (i / fountainAnim.dropCount) * Math.PI * 2 + t * 0.35;
      const radius = 0.25 + phase * 1.95;
      const dy = 2.68 + phase * 1.35 - phase * phase * 3.4;
      _dummy.position.set(
        fountainAnim.cx + Math.cos(ringAng) * radius,
        Math.max(0.62, dy),
        fountainAnim.cz + Math.sin(ringAng) * radius,
      );
      _dummy.rotation.set(t * 3, ringAng, 0);
      _dummy.scale.setScalar(0.8 + (1 - phase) * 0.5);
      _dummy.updateMatrix();
      fountainAnim.dropMesh.setMatrixAt(i, _dummy.matrix);
    }
    fountainAnim.dropMesh.instanceMatrix.needsUpdate = true;

    // Drifting Sakura Petals
    for (let i = 0; i < petalAnim.petals.length; i += 1) {
      const p = petalAnim.petals[i];
      const py = 0.25 + ((((p.y - t * p.vy) % 7.5) + 7.5) % 7.5);
      const px = -56 + ((((p.x + t * p.vx + Math.sin(t * 1.2 + p.phase) * 1.2 + 56) % 112) + 112) % 112);
      const pz = p.z + Math.cos(t * 0.9 + p.phase) * 0.85;
      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(t * 1.6 + p.phase, t * 1.1, t * 1.3);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      petalAnim.petalMesh.setMatrixAt(i, _dummy.matrix);
    }
    petalAnim.petalMesh.instanceMatrix.needsUpdate = true;
  };

  // Run one initial tick so instanced meshes start in proper animated positions!
  update(0, 0.35);

  const dispose = () => {
    entranceLandmarks.dispose();
    exp.dispose();
    for (const s of ctx.signs) s.dispose();
    for (const g of ctx.ownedGeos) g.dispose();
    for (const m of ctx.ownedMats) m.dispose();
    for (const tx of ctx.ownedTex) tx.dispose();
    _m4.identity();
  };

  return {
    townId: 'town1',
    group,
    colliders: ctx.colliders,
    doors,
    parcels: ctx.parcels,
    busStopPos: TOWN_MAP.town1.busStopPos,
    getTerrainY: (x: number, z: number) => getTownGroundY('town1', x, z),
    update,
    dispose,
  };
}

export const build = buildTown1Riverside;

const town1Module: TownChunkModule = { build: buildTown1Riverside };
export default town1Module;
