// PRO Town 4 — Kyoto Grand Downtown & Industrial Hub (x: -60..60, z: 138..258)
// Mobile-optimized (45-60fps), ZERO Z-fighting, ZERO Unicode emojis, 100% NFC Burmese/Japanese signs.
// Features: Officer Kato's Security Crossing Boom Gate (gate_town4), 6-Story KYOTO GRAND HQ
// with cedar fins, revolving glass lobby door & rooftop sign, Kyoto Central Train Station
// with 3-car Commuter Train, Koban Police Box, SSW Food Manufacturing Plant with Refrigerated Truck,
// 3F City Bookstore, Employment Guidance Center, Clocktower Cafe with live clock hands,
// twin Fountain Plaza water jets & corporate flags, working animated traffic lights & white Kei-Trucks!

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
import { mountTown4Expansion } from './town4Expansion';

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

function createClockFaceTexture(res: OwnedResources): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FAF3E1';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#38302A';
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2A2420';
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
      ctx.stroke();
    }
    ctx.fillStyle = '#2A2420';
    ctx.font = '800 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('12', 128, 52);
    ctx.fillText('3', 204, 128);
    ctx.fillText('6', 128, 204);
    ctx.fillText('9', 52, 128);
  }
  const tex = res.trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBoomStripeTexture(res: OwnedResources): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F2BD39';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1E2028';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 48, 64);
      ctx.lineTo(x + 24, 64);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = res.trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  return tex;
}

interface TrafficLightGroup {
  axis: 'ns' | 'ew';
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

interface FountainDropItem {
  mesh: THREE.Mesh;
  cx: number;
  cz: number;
  angle: number;
  phase: number;
}

interface FlagWaveItem {
  mesh: THREE.Mesh;
  phase: number;
}

/**
 * Builds Officer Kato's Security Crossing Boom Gate at [0, 0, 138].
 */
function buildTown4ProGate(
  mats: WorldMaterialPack,
  res: OwnedResources,
  halos: THREE.Sprite[],
): { group: THREE.Group; handle: BlockadeGateHandle } {
  const gateDef = getProBlockadeById('gate_town4');
  const pos = gateDef?.pos ?? ([0, 0, 138] as const);

  const g = new THREE.Group();
  g.name = 'pro_gate_town4';
  g.position.set(pos[0], 0, pos[2]);

  // Overhead modern corporate security steel gantry spanning x = -6.5..6.5
  const colGeo = res.trackGeo(new THREE.BoxGeometry(0.65, 5.6, 0.65));
  for (const sx of [-6.4, 6.4]) {
    const col = new THREE.Mesh(colGeo, mats.darkMetal);
    col.position.set(sx, 2.8, 0);
    col.castShadow = true;
    g.add(col);
  }
  const crossBeam = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(13.8, 0.72, 0.85)), mats.darkMetal);
  crossBeam.position.set(0, 5.5, 0);
  crossBeam.castShadow = true;
  g.add(crossBeam);

  // Illuminated gantry header sign
  const gantrySign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'KYOTO GRAND မြို့လယ်လုံခြုံရေးဂိတ် (Pro)',
      titleJp: '京都グランド都心 • SECURITY CHECKPOINT',
      accentHex: '#6C8CE8',
      style: 'corporate',
      width: 640,
      height: 176,
    }),
  );
  const signMesh = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(7.2, 1.25, 0.2)), gantrySign.material);
  signMesh.position.set(0, 4.95, 0);
  g.add(signMesh);

  // Security Guard Kiosk Booth on East curb (clear of Officer Kato at [4.2, 0, 139.8])
  const boothBase = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.2, 2.6, 2.2)), mats.whiteTrim);
  boothBase.position.set(8.2, 1.3, 0.6);
  boothBase.castShadow = true;
  g.add(boothBase);
  const boothWin = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.28, 0.95, 1.6)), mats.glassCurtainWall);
  boothWin.position.set(8.2, 1.85, 0.6);
  g.add(boothWin);
  const boothRoof = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.6, 0.24, 2.6)), mats.darkMetal);
  boothRoof.position.set(8.2, 2.72, 0.6);
  g.add(boothRoof);

  // Striped Boom Gate Mechanism Pedestal + Animated Pivoting Boom Arm
  const ped = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.75, 1.35, 0.75)), mats.darkMetal);
  ped.position.set(5.9, 0.68, 0);
  g.add(ped);

  const armPivot = new THREE.Group();
  armPivot.position.set(5.9, 1.18, 0);
  const stripeTex = createBoomStripeTexture(res);
  const stripeMat = res.trackMat(new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.45 }));
  const boomBar = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(11.6, 0.16, 0.14)), stripeMat);
  boomBar.position.set(-5.8, 0, 0);
  boomBar.castShadow = true;
  armPivot.add(boomBar);
  // Counterweight tail on +X side
  const counterW = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.0, 0.28, 0.24)), mats.crimsonLacquer);
  counterW.position.set(0.6, 0, 0);
  armPivot.add(counterW);
  g.add(armPivot);

  // Flashing Amber / Green Security Beacons atop pedestal & west column
  const beaconMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFB833',
      emissive: new THREE.Color('#FF9F1A'),
      emissiveIntensity: 1.3,
      roughness: 0.25,
    }),
  );
  const beaconGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 10));
  const beacon1 = new THREE.Mesh(beaconGeo, beaconMat);
  beacon1.position.set(5.9, 1.54, 0);
  g.add(beacon1);
  const beacon2 = new THREE.Mesh(beaconGeo, beaconMat);
  beacon2.position.set(-6.4, 5.95, 0);
  g.add(beacon2);

  const bHalo = createHaloSprite(mats, '#FFB833', 2.4, 0.45, res);
  bHalo.position.set(5.9, 1.65, 0);
  g.add(bHalo);
  halos.push(bHalo);

  let isOpen = false;
  let openAnim = 0;

  const handle: BlockadeGateHandle = {
    id: 'gate_town4',
    pos,
    setOpen(open: boolean) {
      isOpen = open;
    },
    update(dt: number, t: number) {
      const target = isOpen ? 1 : 0;
      openAnim += (target - openAnim) * Math.min(1, dt * 3.8);
      // Pivot arm smoothly upward to 78 degrees (negative Z rotation lifts -X arm skyward!)
      armPivot.rotation.z = -openAnim * 1.36;

      if (isOpen) {
        beaconMat.color.set('#28C295');
        beaconMat.emissive.set('#28C295');
        beaconMat.emissiveIntensity = 0.9;
        (bHalo.material as THREE.SpriteMaterial).color.set('#28C295');
      } else {
        const flash = Math.sin(t * 7.5) > 0 ? 1.45 : 0.25;
        beaconMat.color.set('#FFB833');
        beaconMat.emissive.set('#FF9F1A');
        beaconMat.emissiveIntensity = flash;
        (bHalo.material as THREE.SpriteMaterial).color.set('#FFB833');
      }
    },
  };

  return { group: g, handle };
}

/**
 * Builds the towering 6-Story KYOTO GRAND HQ skyscraper with vertical cedar fins,
 * glass curtain walls, revolving lobby door & iconic rooftop sign!
 */
function buildKyotoGrandHQ(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
  halos: THREE.Sprite[],
): { group: THREE.Group; revolvingDoor: THREE.Group } {
  const root = new THREE.Group();
  root.name = 'building_t4_kyoto_grand_hq';
  root.position.set(def.footprint.cx, OW_Y.ROAD_BED, def.footprint.cz);
  root.rotation.y = def.facingY; // Math.PI -> local +Z faces North (-Z world, toward Fountain Plaza!)

  const W = def.footprint.halfW * 2 - 0.3; // ~21.7m
  const D = def.footprint.halfD * 2 - 0.3; // ~14.7m
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const stories = 6;
  const storyH = 3.7;
  const totalH = stories * storyH; // 22.2m

  const navySteel = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1E2D45',
      roughness: 0.48,
      metalness: 0.35,
    }),
  );

  // Grand marble/granite base podium
  const podium = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.5, 0.45, D + 0.5)), mats.concrete);
  podium.position.y = 0.225;
  podium.receiveShadow = true;
  root.add(podium);

  // Illuminated Glass Curtain Wall Tower Core
  const glassCoreMat = makeScaledMat(mats.glassCurtainWall, 5, 6, res);
  const core = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W - 0.4, totalH, D - 0.4)), glassCoreMat);
  core.position.y = 0.45 + totalH * 0.5;
  core.castShadow = true;
  core.receiveShadow = true;
  root.add(core);

  // Corner structural navy columns
  const colGeo = res.trackGeo(new THREE.BoxGeometry(0.95, totalH + 0.4, 0.95));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(colGeo, navySteel);
      c.position.set(sx * (halfW - 0.25), 0.45 + totalH * 0.5, sz * (halfD - 0.25));
      root.add(c);
    }
  }

  // Horizontal steel & gold spandrel bands between all 6 stories
  for (let f = 1; f <= stories; f += 1) {
    const sy = 0.45 + f * storyH;
    const band = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.12, 0.36, D + 0.12)), navySteel);
    band.position.y = sy;
    root.add(band);
    if (f === 1 || f === stories) {
      const goldBand = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.22, 0.12, D + 0.22)), mats.goldTrim);
      goldBand.position.y = sy + 0.2;
      root.add(goldBand);
    }
  }

  // Signature Warm Cedar Vertical Architectural Fins (Instanced across front & back facades — 1 draw call!)
  const finGeo = res.trackGeo(new THREE.BoxGeometry(0.22, totalH - 3.9, 0.42));
  const finCountX = 11;
  const finInst = new THREE.InstancedMesh(finGeo, mats.cedarWood, finCountX * 2);
  const dummy = new THREE.Object3D();
  let fIdx = 0;
  for (const sz of [-1, 1]) {
    for (let i = 0; i < finCountX; i += 1) {
      const fx = -halfW + 1.6 + (i / (finCountX - 1)) * (W - 3.2);
      dummy.position.set(fx, 0.45 + 3.8 + (totalH - 3.9) * 0.5, sz * (halfD - 0.04));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      finInst.setMatrixAt(fIdx, dummy.matrix);
      fIdx += 1;
    }
  }
  finInst.instanceMatrix.needsUpdate = true;
  root.add(finInst);

  // Cantilevered Grand Entrance Canopy + Revolving Glass Lobby Door!
  const canopy = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(8.8, 0.36, 3.2)), navySteel);
  canopy.position.set(0, 4.15, halfD + 1.3);
  canopy.castShadow = true;
  root.add(canopy);
  const canopyGold = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(8.95, 0.12, 3.3)), mats.goldTrim);
  canopyGold.position.set(0, 4.36, halfD + 1.3);
  root.add(canopyGold);

  // Revolving glass drum housing + rotating 4-vane glass door
  const drumRimMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: '#E8B34C', roughness: 0.32, metalness: 0.6 }),
  );
  const drumTop = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(1.65, 1.65, 0.22, 16)), drumRimMat);
  drumTop.position.set(0, 3.32, halfD + 0.25);
  root.add(drumTop);

  const revolvingDoor = new THREE.Group();
  revolvingDoor.position.set(0, 1.72, halfD + 0.25);
  const vaneMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#BCE6F5',
      emissive: new THREE.Color('#6FA8C8'),
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.62,
      roughness: 0.18,
    }),
  );
  const vane1 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.9, 2.9, 0.08)), vaneMat);
  const vane2 = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.08, 2.9, 2.9)), vaneMat);
  const hub = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 2.95, 8)), mats.goldTrim);
  revolvingDoor.add(vane1, vane2, hub);
  root.add(revolvingDoor);

  // Lobby Entrance Fascia Sign
  const lobbySign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'KYOTO GRAND ရုံးချုပ် (၆ ထပ်)',
      titleJp: '京都グランド本社',
      titleEn: 'KYOTO GRAND HQ',
      accentHex: '#F0B44C',
      style: 'corporate',
      width: 640,
      height: 160,
    }),
  );
  const lobbyBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(7.2, 1.25, 0.16)), lobbySign.material);
  lobbyBoard.position.set(0, 4.95, halfD + 1.85);
  root.add(lobbyBoard);

  // Monumental Rooftop Illuminated "KYOTO GRAND" Crown Signboard (visible across towns!)
  const roofY = 0.45 + totalH;
  const crownBase = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W - 1.2, 1.1, D - 1.2)), navySteel);
  crownBase.position.y = roofY + 0.55;
  root.add(crownBase);

  const roofSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'KYOTO GRAND',
      titleJp: '京都グランド本社 • SSW HQ',
      accentHex: '#F0B44C',
      style: 'corporate',
      width: 768,
      height: 192,
    }),
  );
  const roofBillboard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(15.5, 3.1, 0.48)), roofSign.material);
  roofBillboard.position.set(0, roofY + 2.85, halfD - 0.8);
  root.add(roofBillboard);

  const roofHalo = createHaloSprite(mats, '#F0B44C', 9.0, 0.34, res);
  roofHalo.position.set(0, roofY + 2.9, halfD + 0.2);
  root.add(roofHalo);
  halos.push(roofHalo);

  return { group: root, revolvingDoor };
}

/**
 * Builds Kyoto Central Train Station + Covered Platform + Iconic 3-Car Commuter Train!
 */
function buildTrainStationAndTrain(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
  halos: THREE.Sprite[],
): { group: THREE.Group; colliders: ColliderBox[] } {
  const g = new THREE.Group();
  g.name = 'building_t4_train_station';
  const colliders: ColliderBox[] = [];

  const cx = def.footprint.cx; // -28
  const cz = def.footprint.cz; // 150
  const W = def.footprint.halfW * 2 - 0.3; // 19.7
  const D = def.footprint.halfD * 2 - 0.3; // 10.7

  // Station Main Concourse Building (cx = -28, cz = 150, faces South +Z)
  const stBody = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W, 6.2, D)), mats.whiteTrim);
  stBody.position.set(cx, OW_Y.SIDEWALK + 3.1, cz);
  stBody.castShadow = true;
  stBody.receiveShadow = true;
  g.add(stBody);

  // Arched Glass Station Atrium Wall facing South (+Z)
  const atrium = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(11.5, 4.4, 0.2)), mats.glassCurtainWall);
  atrium.position.set(cx, OW_Y.SIDEWALK + 2.5, cz + D * 0.5 + 0.08);
  g.add(atrium);

  // Cantilevered Steel Station Roof Canopy
  const stRoof = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 1.4, 0.42, D + 2.4)), mats.darkMetal);
  stRoof.position.set(cx, OW_Y.SIDEWALK + 6.4, cz + 0.5);
  stRoof.castShadow = true;
  g.add(stRoof);

  // Glowing Station Signboard
  const stSign = res.trackSign(
    createShopSignCanvas({
      titleMy: def.nameMy,
      titleJp: def.nameJp,
      titleEn: 'KYOTO CENTRAL',
      accentHex: def.accentHex,
      style: 'corporate',
      width: 640,
      height: 160,
    }),
  );
  const stBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(8.8, 1.45, 0.2)), stSign.material);
  stBoard.position.set(cx, OW_Y.SIDEWALK + 5.25, cz + D * 0.5 + 0.65);
  g.add(stBoard);

  // Railway Track Bed & Twin Steel Rails behind Station (z = 139.5..144.3, x = -56..-10)
  const ballastMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#585A60', roughness: 0.96 }));
  g.add(makeSlab(-56, -10, 139.6, 144.2, OW_Y.ROAD_BED, 0.06, ballastMat, res, true));

  const railGeo = res.trackGeo(new THREE.BoxGeometry(46, 0.12, 0.1));
  for (const rz of [141.1, 142.5]) {
    const rail = new THREE.Mesh(railGeo, mats.darkMetal);
    rail.position.set(-33, OW_Y.ROAD_BED + 0.08, rz);
    g.add(rail);
  }

  // Instanced Wooden Track Sleepers (42 sleepers — 1 draw call!)
  const sleeperGeo = res.trackGeo(new THREE.BoxGeometry(0.24, 0.06, 2.2));
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, mats.yakisugiWood, 42);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 42; i += 1) {
    dummy.position.set(-55 + i * 1.08, OW_Y.ROAD_BED + 0.03, 141.8);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  g.add(sleeperInst);

  // Covered Steel Platform Overhang extending north from station over platform edge
  const platCanopy = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(30, 0.24, 3.6)), mats.darkMetal);
  platCanopy.position.set(-30, 4.9, 143.0);
  g.add(platCanopy);

  // Iconic 3-Car Stylized Kyoto Commuter Train parked along tracks at z = 141.8!
  const trainCream = res.trackMat(new THREE.MeshStandardMaterial({ color: '#EDEBE3', roughness: 0.36, metalness: 0.18 }));
  const trainEmerald = res.trackMat(new THREE.MeshStandardMaterial({ color: '#1F7A5A', roughness: 0.38, metalness: 0.22 }));
  const headLightMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF6CC',
      emissive: new THREE.Color('#FFD97A'),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );

  const carOffsets = [-42.5, -31.0, -19.5];
  carOffsets.forEach((carX, idx) => {
    const car = new THREE.Group();
    car.position.set(carX, OW_Y.ROAD_BED + 0.14, 141.8);

    // Undercarriage bogie block
    const bogie = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(9.6, 0.55, 2.2)), mats.darkMetal);
    bogie.position.y = 0.28;
    car.add(bogie);

    // Main car body
    const body = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(10.6, 2.75, 2.65)), trainCream);
    body.position.y = 1.9;
    body.castShadow = true;
    car.add(body);

    // Iconic Kyoto emerald livery racing band
    const stripe = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(10.66, 0.56, 2.7)), trainEmerald);
    stripe.position.y = 1.35;
    car.add(stripe);

    // Lit commuter window row along both sides
    const winStrip = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(9.4, 0.92, 2.72)), mats.shojiWindowGlow);
    winStrip.position.y = 2.35;
    car.add(winStrip);

    // Roof AC pods + Pantograph on middle car
    const roofAc = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.2, 0.34, 1.4)), mats.concrete);
    roofAc.position.y = 3.42;
    car.add(roofAc);
    if (idx === 1) {
      const panto = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.1, 0.72, 0.12)), mats.darkMetal);
      panto.position.set(0, 3.85, 0);
      car.add(panto);
    }

    // Glowing front headlights on east nose car
    if (idx === 2) {
      for (const hz of [-0.72, 0.72]) {
        const hl = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.14, 0.28, 0.34)), headLightMat);
        hl.position.set(5.32, 1.45, hz);
        car.add(hl);
      }
      const hlHalo = createHaloSprite(mats, '#FFD97A', 2.8, 0.42, res);
      hlHalo.position.set(5.6, 1.45, 0);
      car.add(hlHalo);
      halos.push(hlHalo);
    }

    g.add(car);
  });

  colliders.push({ id: 't4_train_block', type: 'box', minX: -48.5, maxX: -13.5, minZ: 140.0, maxZ: 143.6 });

  return { group: g, colliders };
}

/**
 * Builds the Modern Food & Beverage Manufacturing Plant (飲食料品製造) + White Refrigerated Truck!
 */
function buildFoodFactoryAndTruck(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
): { group: THREE.Group; colliders: ColliderBox[] } {
  const g = new THREE.Group();
  g.name = 'building_t4_food_factory';
  const colliders: ColliderBox[] = [];

  const cx = def.footprint.cx; // -32
  const cz = def.footprint.cz; // 180
  const W = def.footprint.halfW * 2 - 0.3; // 19.7
  const D = def.footprint.halfD * 2 - 0.3; // 11.7

  const cleanWall = res.trackMat(new THREE.MeshStandardMaterial({ color: '#ECF2F3', roughness: 0.72 }));
  const tealBand = res.trackMat(new THREE.MeshStandardMaterial({ color: '#2BA88F', roughness: 0.48 }));

  // Clean hygienic industrial factory shell
  const hall = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W, 6.8, D)), cleanWall);
  hall.position.set(cx, OW_Y.SIDEWALK + 3.4, cz);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Teal HACCP hygiene horizontal stripe wrapping building
  const stripe = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.14, 0.72, D + 0.14)), tealBand);
  stripe.position.set(cx, OW_Y.SIDEWALK + 5.65, cz);
  g.add(stripe);

  // 3 Sawtooth Industrial Skylight Roof Ridges
  for (let i = -1; i <= 1; i += 1) {
    const tooth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(5.6, 1.45, D - 0.6)), mats.kawaraSlate);
    tooth.position.set(cx + i * 6.0, OW_Y.SIDEWALK + 7.45, cz);
    tooth.rotation.z = 0.22;
    tooth.castShadow = true;
    g.add(tooth);
  }

  // Stainless steel HVAC ducts & clean-air chimneys
  for (const dx of [-6.5, 6.5]) {
    const stack = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.45, 0.5, 2.8, 10)), mats.concrete);
    stack.position.set(cx + dx, OW_Y.SIDEWALK + 8.1, cz - 3.6);
    g.add(stack);
  }

  // Front clean glass entrance + roll-up loading dock shutter
  const doorGlass = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.0, 2.6, 0.14)), mats.glassCurtainWall);
  doorGlass.position.set(cx, OW_Y.SIDEWALK + 1.4, cz + D * 0.5 + 0.08);
  g.add(doorGlass);

  const shutter = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.2, 3.4, 0.14)), mats.concrete);
  shutter.position.set(cx - 5.8, OW_Y.SIDEWALK + 1.75, cz + D * 0.5 + 0.08);
  g.add(shutter);

  // Prominent HACCP Food Manufacturing Signboard
  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'အစားအသောက်ထုတ်လုပ်ရေးစက်ရုံ',
      titleJp: '飲食料品製造工場 • HACCP 5S',
      accentHex: '#35B89A',
      style: 'clinic',
      width: 640,
      height: 176,
    }),
  );
  const board = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(9.6, 1.6, 0.2)), sign.material);
  board.position.set(cx, OW_Y.SIDEWALK + 4.35, cz + D * 0.5 + 0.24);
  g.add(board);

  // White Refrigerated HACCP Delivery Truck parked neatly at West Loading Bay (-46.5, 180.5)
  const truck = new THREE.Group();
  truck.position.set(-46.8, OW_Y.ROAD_BED, 180.5);
  // Insulated cargo box
  const cargo = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.6, 2.45, 5.4)), mats.whiteTrim);
  cargo.position.set(0, 2.05, -0.8);
  cargo.castShadow = true;
  truck.add(cargo);
  const cargoStripe = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.66, 0.32, 5.44)), tealBand);
  cargoStripe.position.set(0, 1.65, -0.8);
  truck.add(cargoStripe);
  // Refrigeration chiller unit above cab
  const reefer = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.5, 0.55, 0.72)), mats.concrete);
  reefer.position.set(0, 3.05, 2.15);
  truck.add(reefer);
  // Cab
  const cab = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.35, 1.95, 1.95)), mats.whiteTrim);
  cab.position.set(0, 1.62, 2.95);
  cab.castShadow = true;
  truck.add(cab);
  const windShield = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.05, 0.78, 0.1)), mats.glassCurtainWall);
  windShield.position.set(0, 2.05, 3.94);
  truck.add(windShield);
  // 4 chunky tires
  const tireGeo = res.trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 10));
  for (const tx of [-1.15, 1.15]) {
    for (const tz of [-2.2, 2.8]) {
      const tire = new THREE.Mesh(tireGeo, mats.darkMetal);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(tx, 0.45, tz);
      truck.add(tire);
    }
  }
  g.add(truck);
  colliders.push({ id: 't4_reefer_truck', type: 'box', minX: -48.5, maxX: -45.0, minZ: 176.6, maxZ: 184.8 });

  return { group: g, colliders };
}

/**
 * Builds Koban Police Box, 3F Bookstore, Job Center, and Clocktower Cafe cleanly from BuildingDoorDef.
 */
function buildDowntownBuilding(
  def: BuildingDoorDef,
  mats: WorldMaterialPack,
  res: OwnedResources,
  halos: THREE.Sprite[],
): { group: THREE.Group; clockMinuteHand?: THREE.Object3D; clockHourHand?: THREE.Object3D } {
  const root = new THREE.Group();
  root.name = `building_${def.id}`;
  root.position.set(def.footprint.cx, OW_Y.SIDEWALK, def.footprint.cz);
  root.rotation.y = def.facingY;

  const W = def.footprint.halfW * 2 - 0.35;
  const D = def.footprint.halfD * 2 - 0.35;
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const isKoban = def.id === 't4_koban';
  const isClock = def.id === 't4_clocktower_cafe';
  const isJob = def.id === 't4_job_center';

  const wallMat = res.trackMat(new THREE.MeshStandardMaterial({ color: def.wallHex, roughness: 0.82 }));
  const roofMat = res.trackMat(new THREE.MeshStandardMaterial({ color: def.roofHex, roughness: 0.72 }));
  const floorH = isKoban ? 3.1 : 3.4;
  const totalH = def.floors * floorH;

  // Main architectural box
  const body = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W, totalH, D)), wallMat);
  body.position.y = totalH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Parapet cornice
  const cornice = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W + 0.38, 0.42, D + 0.38)), roofMat);
  cornice.position.y = totalH + 0.2;
  root.add(cornice);

  // Entry glass doors
  const door = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.5, 2.4, 0.12)), mats.glassCurtainWall);
  door.position.set(0, 1.25, halfD + 0.06);
  root.add(door);

  // Floor window bands
  for (let f = 0; f < def.floors; f += 1) {
    const wy = f * floorH + 1.65;
    if (f > 0) {
      const band = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(W - 1.4, 1.5, 0.1)),
        isJob ? mats.glassCurtainWall : mats.shojiWindowGlow,
      );
      band.position.set(0, wy, halfD + 0.06);
      root.add(band);
      const bBand = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(W - 1.4, 1.35, 0.1)), mats.shojiWindowGlow);
      bBand.position.set(0, wy, -(halfD + 0.06));
      root.add(bBand);
    } else {
      for (const sx of [-1, 1]) {
        const sw = Math.max(1.2, (W - 3.6) * 0.4);
        const wx = sx * (halfW - sw * 0.5 - 0.45);
        if (Math.abs(wx) > 1.7) {
          const wMesh = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(sw, 1.55, 0.1)), mats.shojiWindowGlow);
          wMesh.position.set(wx, wy, halfD + 0.06);
          root.add(wMesh);
        }
      }
    }
  }

  // Koban iconic glowing red globe beacon + gold star crest
  if (isKoban) {
    const redGlobeMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E53935',
        emissive: new THREE.Color('#FF453A'),
        emissiveIntensity: 1.35,
        roughness: 0.25,
      }),
    );
    const globe = new THREE.Mesh(res.trackGeo(new THREE.OctahedronGeometry(0.38, 1)), redGlobeMat);
    globe.position.set(0, 3.2, halfD + 0.48);
    root.add(globe);
    const kHalo = createHaloSprite(mats, '#FF453A', 2.4, 0.46, res);
    kHalo.position.set(0, 3.2, halfD + 0.62);
    root.add(kHalo);
    halos.push(kHalo);

    const crest = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 6)), mats.goldTrim);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(-2.5, 3.1, halfD + 0.12);
    root.add(crest);
  }

  // Clocktower Cafe soaring brick tower + live rotating clock dial!
  let clockMinuteHand: THREE.Object3D | undefined;
  let clockHourHand: THREE.Object3D | undefined;
  if (isClock) {
    const tower = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.4, 6.2, 3.4)), wallMat);
    tower.position.set(halfW - 1.9, totalH + 3.1, halfD - 1.9);
    tower.castShadow = true;
    root.add(tower);

    const spire = new THREE.Mesh(res.trackGeo(new THREE.ConeGeometry(2.55, 2.8, 4)), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(halfW - 1.9, totalH + 7.6, halfD - 1.9);
    spire.castShadow = true;
    root.add(spire);

    const dialTex = createClockFaceTexture(res);
    const dialMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: dialTex,
        emissive: new THREE.Color('#FFF1CC'),
        emissiveMap: dialTex,
        emissiveIntensity: 0.48,
        roughness: 0.4,
      }),
    );
    const dial = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(1.18, 1.18, 0.14, 18)), dialMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(halfW - 1.9, totalH + 4.3, halfD - 0.15);
    root.add(dial);

    // Animated Minute & Hour Hands
    const handMat = mats.darkMetal;
    const minPivot = new THREE.Group();
    minPivot.position.set(halfW - 1.9, totalH + 4.3, halfD - 0.04);
    const minBlade = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.08, 0.85, 0.04)), handMat);
    minBlade.position.y = 0.36;
    minPivot.add(minBlade);
    root.add(minPivot);
    clockMinuteHand = minPivot;

    const hrPivot = new THREE.Group();
    hrPivot.position.set(halfW - 1.9, totalH + 4.3, halfD - 0.02);
    const hrBlade = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.11, 0.56, 0.04)), handMat);
    hrBlade.position.y = 0.22;
    hrPivot.add(hrBlade);
    root.add(hrPivot);
    clockHourHand = hrPivot;
  }

  // Facade Shop Signboard
  const sign = res.trackSign(
    createShopSignCanvas({
      titleMy: def.nameMy,
      titleJp: def.nameJp,
      accentHex: def.accentHex,
      style: isJob || isKoban ? 'corporate' : 'wood',
    }),
  );
  const signW = Math.min(W - 0.8, 5.4);
  const signMesh = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(signW, 1.25, 0.16)), sign.material);
  signMesh.position.set(0, 3.05, halfD + 0.22);
  root.add(signMesh);

  return { group: root, clockMinuteHand, clockHourHand };
}

/**
 * Builds a stylized white Japanese Kei-Truck prop.
 */
function buildKeiTruck(mats: WorldMaterialPack, res: OwnedResources): THREE.Group {
  const g = new THREE.Group();
  const cab = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.55, 1.38, 1.42)), mats.whiteTrim);
  cab.position.set(0, 1.05, 0.95);
  cab.castShadow = true;
  g.add(cab);

  const glass = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.36, 0.56, 0.08)), mats.glassCurtainWall);
  glass.position.set(0, 1.32, 1.67);
  g.add(glass);

  // Rear flatbed + side rails
  const bed = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.58, 0.36, 2.05)), mats.whiteTrim);
  bed.position.set(0, 0.72, -0.82);
  bed.castShadow = true;
  g.add(bed);
  const rail = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.52, 0.34, 1.98)), mats.concrete);
  rail.position.set(0, 1.02, -0.82);
  g.add(rail);

  const tireGeo = res.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10));
  for (const tx of [-0.72, 0.72]) {
    for (const tz of [-1.25, 1.05]) {
      const t = new THREE.Mesh(tireGeo, mats.darkMetal);
      t.rotation.z = Math.PI / 2;
      t.position.set(tx, 0.28, tz);
      g.add(t);
    }
  }
  return g;
}

/**
 * Builds a realistic animated traffic signal pole for an intersection corner.
 */
function buildTrafficLight(
  x: number,
  z: number,
  rotY: number,
  axis: 'ns' | 'ew',
  mats: WorldMaterialPack,
  res: OwnedResources,
  trafficLights: TrafficLightGroup[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, OW_Y.SIDEWALK, z);
  g.rotation.y = rotY;

  const pole = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8)), mats.darkMetal);
  pole.position.y = 2.6;
  g.add(pole);

  const arm = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.2, 0.14, 0.14)), mats.darkMetal);
  arm.position.set(1.5, 4.95, 0);
  g.add(arm);

  const box = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.35, 0.48, 0.34)), mats.darkMetal);
  box.position.set(2.3, 4.95, 0);
  g.add(box);

  const redMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: '#FF3B30', emissive: new THREE.Color('#FF3B30'), emissiveIntensity: 0.1 }),
  );
  const amberMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFCC00', emissive: new THREE.Color('#FFCC00'), emissiveIntensity: 0.1 }),
  );
  const greenMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: '#28D882', emissive: new THREE.Color('#28D882'), emissiveIntensity: 0.1 }),
  );

  const lensGeo = res.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10));
  const lensSpecs: Array<[number, THREE.MeshStandardMaterial]> = [
    [1.92, greenMat],
    [2.3, amberMat],
    [2.68, redMat],
  ];
  for (const [lx, lm] of lensSpecs) {
    const lens = new THREE.Mesh(lensGeo, lm);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 4.95, 0.17);
    g.add(lens);
  }

  trafficLights.push({ axis, redMat, amberMat, greenMat });
  return g;
}

/**
 * Main Lazy Chunk Builder for PRO Town 4 — Kyoto Grand Downtown & Industrial Hub.
 */
export function buildTown4DowntownHQ(mats: WorldMaterialPack, toonKit: ToonKit): TownBuildResult {
  const res = createResourceTracker();
  const group = new THREE.Group();
  group.name = 'town4_downtown_hq';

  const doors = getBuildingsForTown('town4');
  const parcels: ParcelBox[] = [];
  const colliders: ColliderBox[] = [];
  const trafficLights: TrafficLightGroup[] = [];
  const fountainDrops: FountainDropItem[] = [];
  const flagWaves: FlagWaveItem[] = [];
  const halos: THREE.Sprite[] = [];

  // 1. Base Urban Turf / Plaza Ground strictly at OW_Y.BASE_MEADOW (-0.08, exact seams z=137..258, x=-61..61)
  const urbanGroundMat = makeScaledMat(mats.meadowGround, 14, 14, res);
  group.add(makeSlab(-61, 61, 137, 258, OW_Y.BASE_MEADOW, 0.12, urbanGroundMat, res, true));

  // 2. 9 Strictly Disjoint Asphalt Boulevards & HQ Granite Plaza at OW_Y.ROAD_BED (0.00)
  const roadRects: Array<{
    id: string;
    kind: 'road' | 'plaza';
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    granite?: boolean;
  }> = [
    { id: 't4_road_ns_north', kind: 'road', minX: -6, maxX: 6, minZ: 137, maxZ: 160 },
    { id: 't4_road_x_station', kind: 'plaza', minX: -6, maxX: 6, minZ: 160, maxZ: 168 },
    { id: 't4_road_station_w', kind: 'road', minX: -54, maxX: -6, minZ: 160, maxZ: 168 },
    { id: 't4_road_station_e', kind: 'road', minX: 6, maxX: 54, minZ: 160, maxZ: 168 },
    { id: 't4_road_ns_mid', kind: 'road', minX: -6, maxX: 6, minZ: 168, maxZ: 193 },
    { id: 't4_road_x_cross', kind: 'plaza', minX: -6, maxX: 6, minZ: 193, maxZ: 203 },
    { id: 't4_road_cross_w', kind: 'road', minX: -54, maxX: -6, minZ: 193, maxZ: 203 },
    { id: 't4_road_cross_e', kind: 'road', minX: 6, maxX: 61, minZ: 193, maxZ: 203 },
    { id: 't4_plaza_hq', kind: 'plaza', minX: -19, maxX: 19, minZ: 203, maxZ: 224, granite: true },
    // Open Twin Flanking Boulevards past KYOTO GRAND HQ leading seamlessly South across z=258!
    { id: 't4_road_hq_flank_w', kind: 'road', minX: -19, maxX: -12, minZ: 224, maxZ: 244 },
    { id: 't4_road_hq_flank_e', kind: 'road', minX: 12, maxX: 19, minZ: 224, maxZ: 244 },
    { id: 't4_road_south_collect', kind: 'road', minX: -19, maxX: 19, minZ: 244, maxZ: 258 },
  ];

  for (const r of roadRects) {
    const rw = r.maxX - r.minX;
    const rd = r.maxZ - r.minZ;
    const baseMat = r.granite ? mats.sidewalkTile : mats.asphaltRoad;
    const mat = makeScaledMat(baseMat, Math.max(1, rw / 6), Math.max(1, rd / 6), res);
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

  // 3. Instanced Road Markings: Yellow Center Dashes & Crisp White Zebra Crosswalks at OW_Y.ROAD_MARKING (0.028)!
  const dummy = new THREE.Object3D();
  const whiteMarks: Array<[number, number, number, number]> = []; // [cx, cz, sx, sz]
  const yellowMarks: Array<[number, number, number, number]> = [];

  // Zebra crosswalk stripes around Central Crosstown [0, 198] & Station Intersection [0, 164]
  for (const ixZ of [198, 164]) {
    const halfSpanZ = ixZ === 198 ? 5.0 : 4.0;
    // North & South zebra bars
    for (const sideZ of [-1, 1]) {
      for (let i = -4; i <= 4; i += 1) {
        whiteMarks.push([i * 1.15, ixZ + sideZ * (halfSpanZ + 1.25), 0.52, 2.0]);
      }
    }
    // West & East zebra bars
    for (const sideX of [-1, 1]) {
      const nBars = ixZ === 198 ? 4 : 3;
      for (let i = -nBars; i <= nBars; i += 1) {
        whiteMarks.push([sideX * 7.25, ixZ + i * 1.15, 2.0, 0.52]);
      }
    }
  }
  // Yellow center dashed dividers along N/S & E/W avenues
  for (let z = 141; z <= 157; z += 4.5) yellowMarks.push([0, z, 0.22, 2.4]);
  for (let z = 171; z <= 190; z += 4.5) yellowMarks.push([0, z, 0.22, 2.4]);
  for (let x = -50; x <= -11; x += 5) {
    yellowMarks.push([x, 164, 2.6, 0.2]);
    yellowMarks.push([x, 198, 2.6, 0.22]);
  }
  for (let x = 11; x <= 56; x += 5) {
    if (x <= 50) yellowMarks.push([x, 164, 2.6, 0.2]);
    yellowMarks.push([x, 198, 2.6, 0.22]);
  }
  // Lane dashes & crosswalk along South Metropolis Approach past KYOTO GRAND HQ!
  for (let z = 226; z <= 242; z += 4.5) {
    yellowMarks.push([-15.5, z, 0.2, 2.2]);
    yellowMarks.push([15.5, z, 0.2, 2.2]);
  }
  for (let i = -7; i <= 7; i += 1) {
    whiteMarks.push([i * 1.25, 256.4, 0.52, 2.0]);
  }

  const unitMarkGeo = res.trackGeo(new THREE.BoxGeometry(1, 0.012, 1));
  const whiteMarkInst = new THREE.InstancedMesh(unitMarkGeo, mats.asphaltMarkingWhite, whiteMarks.length);
  whiteMarks.forEach(([mx, mz, sx, sz], i) => {
    dummy.position.set(mx, OW_Y.ROAD_MARKING - 0.006, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    whiteMarkInst.setMatrixAt(i, dummy.matrix);
  });
  whiteMarkInst.instanceMatrix.needsUpdate = true;

  const yellowMarkInst = new THREE.InstancedMesh(unitMarkGeo, mats.asphaltMarkingYellow, yellowMarks.length);
  yellowMarks.forEach(([mx, mz, sx, sz], i) => {
    dummy.position.set(mx, OW_Y.ROAD_MARKING - 0.006, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    yellowMarkInst.setMatrixAt(i, dummy.matrix);
  });
  yellowMarkInst.instanceMatrix.needsUpdate = true;
  group.add(whiteMarkInst, yellowMarkInst);

  // Grand Red Carpet Runner on HQ Plaza (z = 205.6..222.6, clear of south zebra crosswalk 203.25..205.25, y = 0.046!)
  const carpetTopY = OW_Y.ROAD_MARKING + 0.018;
  const carpetMat = res.trackMat(new THREE.MeshStandardMaterial({ color: '#A82228', roughness: 0.84 }));
  group.add(makeSlab(-2.4, 2.4, 205.6, 222.6, carpetTopY, 0.014, carpetMat, res, true));
  group.add(makeSlab(-2.6, -2.4, 205.6, 222.6, carpetTopY, 0.014, mats.goldTrim, res, false));
  group.add(makeSlab(2.4, 2.6, 205.6, 222.6, carpetTopY, 0.014, mats.goldTrim, res, false));

  // 4. Disjoint Raised Granite Sidewalks at OW_Y.SIDEWALK (0.14) — ZERO overlap with buildings!
  const sidewalkRects: Array<{ id: string; minX: number; maxX: number; minZ: number; maxZ: number }> = [
    { id: 't4_sw_station_n', minX: -44, maxX: -8, minZ: 155.8, maxZ: 160 },
    { id: 't4_sw_koban_n', minX: 8, maxX: 34, minZ: 155.8, maxZ: 160 },
    { id: 't4_sw_bus_s', minX: 8, maxX: 34, minZ: 168, maxZ: 172.5 },
    { id: 't4_sw_factory_s', minX: -46, maxX: -8, minZ: 186.3, maxZ: 193 },
    { id: 't4_sw_book_s', minX: 8, maxX: 42, minZ: 185.8, maxZ: 193 },
    { id: 't4_sw_job_n', minX: -46, maxX: -19.2, minZ: 203, maxZ: 209.2 },
    { id: 't4_sw_clock_n', minX: 19.2, maxX: 44, minZ: 203, maxZ: 209.2 },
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

  // 5. Build All 7 Enterable Downtown Buildings + Glowing Door Pads + Exact Colliders
  let revolvingDoor: THREE.Group | undefined;
  let clockMinHand: THREE.Object3D | undefined;
  let clockHrHand: THREE.Object3D | undefined;

  for (const def of doors) {
    if (def.id === 't4_kyoto_grand_hq') {
      const hq = buildKyotoGrandHQ(def, mats, res, halos);
      group.add(hq.group);
      revolvingDoor = hq.revolvingDoor;
    } else if (def.id === 't4_train_station') {
      const st = buildTrainStationAndTrain(def, mats, res, halos);
      group.add(st.group);
      colliders.push(...st.colliders);
    } else if (def.id === 't4_food_factory') {
      const fac = buildFoodFactoryAndTruck(def, mats, res);
      group.add(fac.group);
      colliders.push(...fac.colliders);
    } else {
      const b = buildDowntownBuilding(def, mats, res, halos);
      group.add(b.group);
      if (b.clockMinuteHand) clockMinHand = b.clockMinuteHand;
      if (b.clockHourHand) clockHrHand = b.clockHourHand;
    }

    // Glowing Door Pad strictly at OW_Y.DOOR_PAD (0.175)
    const pad = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(2.4, 0.03, 1.65)), mats.doorPadGlow);
    pad.position.set(def.doorPos[0], OW_Y.DOOR_PAD - 0.015, def.doorPos[2]);
    group.add(pad);

    const minX = def.footprint.cx - def.footprint.halfW;
    const maxX = def.footprint.cx + def.footprint.halfW;
    const minZ = def.footprint.cz - def.footprint.halfD;
    const maxZ = def.footprint.cz + def.footprint.halfD;
    parcels.push({ id: def.id, kind: 'building', minX, maxX, minZ, maxZ, y: OW_Y.SIDEWALK, solid: true });
    colliders.push({ id: `col_${def.id}`, type: 'box', minX, maxX, minZ, maxZ });
  }

  // 6. North Border Pro Blockade Gate (gate_town4 at [0, 0, 138]) + Urban Border Fence
  const gateBuild = buildTown4ProGate(mats, res, halos);
  group.add(gateBuild.group);
  colliders.push({
    id: 'col_gate_town4',
    type: 'box',
    minX: -6.5,
    maxX: 6.5,
    minZ: 136.8,
    maxZ: 139.2,
    proGateId: 'gate_town4',
  });

  // Clean urban stone-and-steel boundary wall along z = 138 leaving x = -6.5..6.5 open for Officer Kato's Boom Gate
  const fenceWest = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(53.0, 2.2, 0.55)), mats.concrete);
  fenceWest.position.set(-33.3, 1.1, 138);
  group.add(fenceWest);
  colliders.push({ id: 't4_border_n_w', type: 'box', minX: -60.0, maxX: -6.5, minZ: 137.4, maxZ: 138.6 });

  const fenceEast = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(53.0, 2.2, 0.55)), mats.concrete);
  fenceEast.position.set(33.3, 1.1, 138);
  group.add(fenceEast);
  colliders.push({ id: 't4_border_n_e', type: 'box', minX: 6.5, maxX: 60.0, minZ: 137.4, maxZ: 138.6 });

  // 7. Glowing Twin Architectural Fountains + 6 Fluttering Corporate Flags flanking HQ Plaza
  // Positioned at [-11.5, 212] and [+11.5, 212] so central rallyPos [0, 0, 210] stays 100% open!
  const dropGeo = res.trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const dropMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D8F6FF',
      emissive: new THREE.Color('#6ECDF0'),
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.85,
    }),
  );

  for (const fx of [-11.5, 11.5]) {
    const fz = 212;
    const rim = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(2.55, 2.75, 0.55, 16)), mats.concrete);
    rim.position.set(fx, 0.28, fz);
    rim.castShadow = true;
    rim.receiveShadow = true;
    group.add(rim);

    // Shimmering water pool disk using shared animated mats.water shader!
    const pool = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 0.08, 16)), mats.water);
    pool.position.set(fx, 0.52, fz);
    group.add(pool);

    // Central brass nozzle pedestal
    const nozzle = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 1.15, 10)), mats.goldTrim);
    nozzle.position.set(fx, 0.68, fz);
    group.add(nozzle);

    const fHalo = createHaloSprite(mats, '#7CE0FF', 3.4, 0.32, res);
    fHalo.position.set(fx, 1.35, fz);
    group.add(fHalo);
    halos.push(fHalo);

    // 8 animated arcing water jet droplets per fountain
    for (let k = 0; k < 8; k += 1) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      group.add(drop);
      fountainDrops.push({ mesh: drop, cx: fx, cz: fz, angle: (k / 8) * Math.PI * 2, phase: k * 0.45 + fx });
    }
    colliders.push({ id: `t4_fountain_${fx}`, type: 'circle', x: fx, z: fz, r: 2.75 });
  }

  // 6 Fluttering Corporate Flags along HQ Plaza edges (x = ±16.5)
  const flagColors = ['#1E3A6E', '#D84E45', '#F0B44C'];
  const flagPoleGeo = res.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 6.2, 6));
  const flagClothGeo = res.trackGeo(new THREE.BoxGeometry(1.45, 0.85, 0.05));
  flagClothGeo.translate(0.72, 0, 0);
  for (const side of [-1, 1]) {
    [207, 213, 219].forEach((fz, idx) => {
      const fx = side * 16.5;
      const pole = new THREE.Mesh(flagPoleGeo, mats.whiteTrim);
      pole.position.set(fx, 3.1, fz);
      group.add(pole);

      const fMat = res.trackMat(new THREE.MeshStandardMaterial({ color: flagColors[idx % flagColors.length], roughness: 0.65 }));
      const cloth = new THREE.Mesh(flagClothGeo, fMat);
      cloth.position.set(fx, 5.65, fz);
      group.add(cloth);
      flagWaves.push({ mesh: cloth, phase: idx * 1.2 + side });
    });
  }

  // 8. Working Animated Red/Amber/Green Traffic Lights at Both Main Intersections!
  group.add(buildTrafficLight(-7.2, 191.8, 0, 'ns', mats, res, trafficLights));
  group.add(buildTrafficLight(7.2, 204.2, Math.PI, 'ns', mats, res, trafficLights));
  group.add(buildTrafficLight(7.2, 191.8, -Math.PI / 2, 'ew', mats, res, trafficLights));
  group.add(buildTrafficLight(-7.2, 204.2, Math.PI / 2, 'ew', mats, res, trafficLights));
  group.add(buildTrafficLight(-7.2, 159.0, 0, 'ns', mats, res, trafficLights));
  group.add(buildTrafficLight(7.2, 169.0, Math.PI, 'ns', mats, res, trafficLights));

  // 9. Modern Glass & Steel Downtown Bus Stop near busStopPos [16, 0, 165.0]
  const busPos = TOWN_MAP.town4.busStopPos;
  const busShelter = new THREE.Group();
  busShelter.position.set(16, OW_Y.SIDEWALK, 170.2);
  busShelter.rotation.y = Math.PI;
  const bsBack = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(4.6, 2.5, 0.14)), mats.glassCurtainWall);
  bsBack.position.set(0, 1.25, -0.6);
  busShelter.add(bsBack);
  const bsRoof = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(5.0, 0.16, 1.9)), mats.darkMetal);
  bsRoof.position.set(0, 2.58, 0.15);
  busShelter.add(bsRoof);
  const bsBench = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.2, 0.44, 0.52)), mats.cedarWood);
  bsBench.position.set(0, 0.24, -0.18);
  busShelter.add(bsBench);
  const bsSign = res.trackSign(
    createShopSignCanvas({
      titleMy: 'ကျိုတိုဂရန်း ဘတ်စ်ကားဂိတ်',
      titleJp: '京都グランド前 • BUS',
      accentHex: '#6C8CE8',
      style: 'corporate',
      width: 384,
      height: 128,
    }),
  );
  const bsBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(3.2, 0.78, 0.12)), bsSign.material);
  bsBoard.position.set(0, 2.02, -0.46);
  busShelter.add(bsBoard);
  group.add(busShelter);
  colliders.push({ id: 't4_bus_shelter', type: 'box', minX: 13.5, maxX: 18.5, minZ: 169.2, maxZ: 171.2 });

  // 10. 3 Stylized White Kei-Trucks parked neatly along curbs
  const keiSpots: Array<[number, number, number]> = [
    [-14.5, 161.4, Math.PI / 2],
    [39.0, 161.4, -Math.PI / 2],
    [45.0, 194.6, -Math.PI / 2],
  ];
  for (const [kx, kz, kr] of keiSpots) {
    const kei = buildKeiTruck(mats, res);
    kei.position.set(kx, OW_Y.ROAD_BED, kz);
    kei.rotation.y = kr;
    group.add(kei);
    colliders.push({ id: `t4_kei_${kx}_${kz}`, type: 'box', minX: kx - 2.0, maxX: kx + 2.0, minZ: kz - 1.0, maxZ: kz + 1.0 });
  }

  // 11. Instanced Modern Streetlamps (18 lamps — 2 draw calls!) & Instanced City Boulevard Trees (30 trees — 2 draw calls!)
  const lampCoords: Array<[number, number]> = [
    [-7.2, 146],
    [7.2, 146],
    [-7.2, 176],
    [7.2, 176],
    [-7.2, 188],
    [7.2, 188],
    [-20, 159],
    [-40, 159],
    [28, 159],
    [-20, 192],
    [-42, 192],
    [20, 192],
    [42, 192],
    [-24, 204],
    [24, 204],
    [-16, 222],
    [16, 222],
    [52, 192],
  ];
  const lampPostGeo = res.trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.6, 6));
  const lampHeadGeo = res.trackGeo(new THREE.BoxGeometry(0.55, 0.16, 0.28));
  const lampGlowMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F4F8FF',
      emissive: new THREE.Color('#CBE0FF'),
      emissiveIntensity: 1.0,
      roughness: 0.25,
    }),
  );
  const lampPoleInst = new THREE.InstancedMesh(lampPostGeo, mats.darkMetal, lampCoords.length);
  const lampHeadInst = new THREE.InstancedMesh(lampHeadGeo, lampGlowMat, lampCoords.length);
  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.3, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 4.66, lz);
    dummy.updateMatrix();
    lampHeadInst.setMatrixAt(i, dummy.matrix);
  });
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampHeadInst.instanceMatrix.needsUpdate = true;
  group.add(lampPoleInst, lampHeadInst);

  // Instanced Urban Trees lining boulevards & perimeter greenbelts
  const treeCoords: Array<[number, number, number]> = [
    [-12, 150, 1.0],
    [-12, 178, 1.05],
    [12, 178, 1.05],
    [-48, 154, 1.15],
    [44, 150, 1.15],
    [50, 154, 1.1],
    [44, 176, 1.1],
    [52, 182, 1.15],
    [-52, 172, 1.1],
    [-52, 212, 1.15],
    [-52, 228, 1.2],
    [-44, 236, 1.15],
    [-28, 238, 1.2],
    [-24, 246, 1.15],
    [-24, 254, 1.2],
    [24, 246, 1.15],
    [32, 238, 1.2],
    [46, 232, 1.15],
    [50, 216, 1.15],
    [48, 206, 1.05],
    [-22, 226, 1.05],
    [22, 226, 1.05],
    [-14, 142, 0.95],
    [14, 142, 0.95],
    [36, 146, 1.05],
    [-46, 222, 1.1],
    [40, 224, 1.1],
    [54, 244, 1.2],
    [-54, 246, 1.2],
    [12, 150, 0.95],
  ];
  const trunkGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.25, 2.3, 6));
  const foliageGeo = res.trackGeo(new THREE.DodecahedronGeometry(1.5, 0));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.cedarWood, treeCoords.length);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, mats.foliageGreen, treeCoords.length);
  const cTmp = new THREE.Color();
  treeCoords.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 1.12 * sc, tz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 2.95 * sc, tz);
    dummy.scale.set(sc * 1.12, sc * 0.9, sc * 1.12);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(i % 4 === 0 ? '#E89BB4' : i % 3 === 0 ? '#4B8E5C' : '#3B7A4C');
    foliageInst.setColorAt(i, cTmp);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  foliageInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, foliageInst);

  // Strict zero-overlap verification on all Town 4 parcels!
  assertNoParcelOverlaps(parcels, { label: 'town4DowntownHQ', throwOnOverlap: true });

  // Mount Town 4 Expansion (Shinkansen Bullet-Train Viaduct, Twin 42m Skyscrapers, SW Solar Hub & 2 Stamps!)
  const exp = mountTown4Expansion(group, mats, toonKit, colliders);

  return {
    townId: 'town4',
    group,
    colliders,
    doors,
    parcels,
    busStopPos: busPos,
    blockadeGate: gateBuild.handle,
    update(t: number, lamps: number, dt = 0.016) {
      const clampedLamps = Math.max(0.15, Math.min(1.4, lamps));

      // 0. Update Town 4 Expansion (Live Shinkansen, Kyoto Taxis & Discovery Stamps)
      exp.update(t, lamps);

      // 1. Update Officer Kato's Boom Gate
      gateBuild.handle.update(dt, t);

      // 2. Spin KYOTO GRAND HQ Revolving Lobby Door smoothly
      if (revolvingDoor) {
        revolvingDoor.rotation.y += dt * 0.85;
      }

      // 3. Animate Clocktower Cafe Hands
      if (clockMinHand) clockMinHand.rotation.z = -t * 0.12;
      if (clockHrHand) clockHrHand.rotation.z = -t * 0.01 - 0.8;

      // 4. Cycle Working Red / Amber / Green Traffic Lights (16s full cycle)
      const cycle = t % 16;
      const nsState: 'green' | 'amber' | 'red' = cycle < 6 ? 'green' : cycle < 7.8 ? 'amber' : 'red';
      const ewState: 'green' | 'amber' | 'red' = cycle < 8 ? 'red' : cycle < 14 ? 'green' : 'amber';
      for (const tl of trafficLights) {
        const st = tl.axis === 'ns' ? nsState : ewState;
        tl.greenMat.emissiveIntensity = st === 'green' ? 1.55 : 0.06;
        tl.amberMat.emissiveIntensity = st === 'amber' ? 1.55 : 0.06;
        tl.redMat.emissiveIntensity = st === 'red' ? 1.55 : 0.06;
      }

      // 5. Animate Twin Fountain Plaza Water Jets
      for (const fd of fountainDrops) {
        const u = (t * 1.15 + fd.phase) % 1;
        const r = 0.22 + u * 1.68;
        const y = 1.2 + Math.sin(u * Math.PI) * 1.45 - u * 0.65;
        fd.mesh.position.set(fd.cx + Math.cos(fd.angle) * r, Math.max(0.55, y), fd.cz + Math.sin(fd.angle) * r);
        const s = 0.75 + Math.sin(u * Math.PI) * 0.45;
        fd.mesh.scale.set(s, s, s);
      }

      // 6. Gentle Breeze Wave on Corporate Flags
      for (const fw of flagWaves) {
        fw.mesh.rotation.y = Math.sin(t * 2.4 + fw.phase) * 0.16;
      }

      // 7. Scale Streetlamps & Halos with Time of Day
      lampGlowMat.emissiveIntensity = 0.22 + clampedLamps * 0.95;
      for (const halo of halos) {
        (halo.material as THREE.SpriteMaterial).opacity = 0.1 + clampedLamps * 0.34;
      }
    },
    dispose() {
      exp.dispose();
      res.dispose();
    },
  };
}

export const build = buildTown4DowntownHQ;
