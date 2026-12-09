import * as THREE from 'three';
import { KYOTO, VoxelBuilder, jitter, type ToonKit } from './kaigoVoxel';

export interface PropBoxCollider {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface TownPropsBundle {
  group: THREE.Group;
  colliders: PropBoxCollider[];
  lanternGlowMeshes: THREE.Mesh[];
  lanternPoolMeshes: THREE.Mesh[];
  propCount: number;
  update: (dt: number, t: number, playerX: number, playerZ: number, lampFactor: number) => void;
  dispose: () => void;
}

// ============================================================================
// Internal Helpers & Shared Textures
// ============================================================================
function createWarmPoolTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grd = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255, 224, 152, 0.92)');
    grd.addColorStop(0.4, 'rgba(255, 184, 96, 0.45)');
    grd.addColorStop(0.78, 'rgba(232, 126, 62, 0.12)');
    grd.addColorStop(1, 'rgba(232, 126, 62, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSteamTexture(): THREE.CanvasTexture {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grd = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255, 252, 245, 0.72)');
    grd.addColorStop(0.55, 'rgba(248, 242, 232, 0.34)');
    grd.addColorStop(1, 'rgba(248, 242, 232, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addRotatedBox(
  v: VoxelBuilder,
  ox: number,
  oz: number,
  yaw: number,
  lx: number,
  ly: number,
  lz: number,
  w: number,
  h: number,
  d: number,
  hex: string,
  extraRotY = 0,
): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const wx = ox + lx * c + lz * s;
  const wz = oz - lx * s + lz * c;
  v.box(wx, ly, wz, w, h, d, hex, yaw + extraRotY);
}

// Check if a point is clear of the 5 buildings for sparrow safe landings
const BUILDING_ZONES: ReadonlyArray<[number, number, number, number]> = [
  [-3.5, 3.5, -12.3, -7.2],
  [-13.7, -7.5, -5.7, -0.8],
  [7.5, 13.7, -5.7, -0.8],
  [-13.3, -7.5, 4.2, 8.9],
  [7.5, 13.3, 4.2, 8.9],
  [3.6, 7.5, -11.6, -5.6], // Koi pond
  [-7.5, -3.6, -11.6, -5.6], // Bamboo garden
  [-7.1, -3.7, 5.5, 8.1], // Ramen stall
  [3.7, 7.1, 5.5, 8.1], // Matcha stall
];

function isSparrowLandingSafe(x: number, z: number): boolean {
  if (x < -12.5 || x > 12.5 || z < -5.2 || z > 13.2) return false;
  for (let i = 0; i < BUILDING_ZONES.length; i++) {
    const [x0, x1, z0, z1] = BUILDING_ZONES[i];
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
  }
  return true;
}

// ============================================================================
// Build All 100+ Cel-Shaded Kyoto Village Props (<= 16 Draw Calls!)
// ============================================================================
export function buildTownProps(kit: ToonKit, onBirdStartle?: () => void): TownPropsBundle {
  let lastChirpTime = -10;
  const group = new THREE.Group();
  const colliders: PropBoxCollider[] = [];
  const lanternGlowMeshes: THREE.Mesh[] = [];
  const lanternPoolMeshes: THREE.Mesh[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  const staticVox = new VoxelBuilder();
  const glowVox = new VoxelBuilder();
  const bambooVox = new VoxelBuilder();

  let propCount = 0;

  interface PoolSpec {
    x: number;
    z: number;
    r: number;
  }
  const poolSpecs: PoolSpec[] = [];

  interface ShadowSpec {
    x: number;
    z: number;
    rx: number;
    rz: number;
  }
  const shadowSpecs: ShadowSpec[] = [];

  const addBoxCollider = (x0: number, x1: number, z0: number, z1: number) => {
    colliders.push({ x0, x1, z0, z1 });
  };

  // ==========================================================================
  // 1. NE ZEN KOI POND & ARCHED VERMILION FOOTBRIDGE (x: 3.8..7.3, z: -11.4..-5.8)
  // ==========================================================================
  const pondCx = 5.55;
  const pondCz = -8.6;
  addBoxCollider(3.9, 7.3, -11.4, -5.8);
  propCount += 1; // Koi Pond basin

  // Deep teal pond bed & carved Kyoto perimeter stones
  staticVox.box(pondCx, 0.018, pondCz, 3.15, 0.036, 5.25, '#1D4454');
  const rimStepsX = 8;
  for (let i = 0; i <= rimStepsX; i++) {
    const t = i / rimStepsX;
    const rx = 3.92 + t * 3.26;
    const hN = 0.22 + ((i * 37) % 10) * 0.015;
    const hS = 0.2 + ((i * 23) % 10) * 0.015;
    staticVox.box(rx, hN * 0.5, -11.24 + (i % 2) * 0.06, 0.44, hN, 0.34, jitter(KYOTO.stone, 0.1, 10 + i));
    staticVox.box(rx, hS * 0.5, -5.96 - (i % 2) * 0.06, 0.44, hS, 0.34, jitter(KYOTO.stone, 0.1, 30 + i));
  }
  const rimStepsZ = 12;
  for (let i = 1; i < rimStepsZ; i++) {
    const t = i / rimStepsZ;
    const rz = -11.24 + t * 5.28;
    const hW = 0.2 + ((i * 29) % 9) * 0.016;
    const hE = 0.21 + ((i * 19) % 9) * 0.016;
    staticVox.box(3.92 + (i % 2) * 0.05, hW * 0.5, rz, 0.34, hW, 0.46, jitter(KYOTO.stoneLight, 0.09, 50 + i));
    staticVox.box(7.18 - (i % 2) * 0.05, hE * 0.5, rz, 0.34, hE, 0.46, jitter(KYOTO.stoneLight, 0.09, 80 + i));
  }

  // Animated shimmering turquoise/indigo water shader plane (1 draw call)
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uLamp: { value: 0.2 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLamp;
      varying vec2 vUv;
      void main() {
        vec3 dayShallow = vec3(0.18, 0.68, 0.72);
        vec3 dayDeep    = vec3(0.11, 0.44, 0.58);
        vec3 nightDeep  = vec3(0.08, 0.16, 0.32);
        vec3 nightRim   = vec3(0.24, 0.40, 0.56);

        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float shallowMask = smoothstep(0.24, 0.02, edge);

        vec3 baseDay = mix(dayDeep, dayShallow, shallowMask);
        vec3 baseNight = mix(nightDeep, nightRim, shallowMask);
        vec3 col = mix(baseDay, baseNight, uLamp * 0.85);

        float r1 = sin(vUv.x * 26.0 + vUv.y * 14.0 - uTime * 2.1);
        float r2 = cos(vUv.y * 34.0 - vUv.x * 11.0 + uTime * 1.6);
        float glint = smoothstep(0.66, 0.96, (r1 + r2) * 0.5);
        vec3 glintCol = mix(vec3(0.74, 0.96, 0.98), vec3(0.95, 0.76, 0.48), uLamp * 0.8);
        col = mix(col, glintCol, glint * 0.36);

        float foam = smoothstep(0.045, 0.0, edge);
        col = mix(col, vec3(0.84, 0.95, 0.96), foam * (0.42 - uLamp * 0.2));

        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  ownedMats.push(waterMat);
  const waterGeo = new THREE.PlaneGeometry(3.04, 5.06);
  ownedGeos.push(waterGeo);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(pondCx, 0.11, pondCz);
  waterMesh.renderOrder = 0;
  waterMesh.raycast = () => {};
  group.add(waterMesh);

  // Arched Vermilion Wooden Footbridge spanning East-West across center (z = -8.6)
  propCount += 1;
  const bridgeZ = pondCz;
  const bridgeSpan = 3.55;
  const deckCount = 11;
  for (let i = 0; i < deckCount; i++) {
    const u = (i + 0.5) / deckCount; // 0..1
    const s = u * 2 - 1; // -1..1
    const archH = (1 - s * s) * 0.62 + 0.16;
    const slope = -s * 0.52;
    const bx = pondCx + s * (bridgeSpan * 0.5);
    staticVox.boxRot(bx, archH, bridgeZ, 0.34, 0.09, 1.18, jitter(KYOTO.wood, 0.07, 120 + i), 0, 0, slope);
    // Vermilion curved side stringer beams
    for (const sz of [-0.58, 0.58]) {
      staticVox.boxRot(bx, archH - 0.04, bridgeZ + sz, 0.36, 0.14, 0.09, KYOTO.vermilion, 0, 0, slope);
      // Curved top handrail + mid-rail
      staticVox.boxRot(bx, archH + 0.58, bridgeZ + sz, 0.37, 0.08, 0.09, KYOTO.vermilion, 0, 0, slope);
      staticVox.boxRot(bx, archH + 0.32, bridgeZ + sz, 0.36, 0.055, 0.06, KYOTO.vermilionDeep, 0, 0, slope);
    }
  }
  // 8 Bridge balustrade posts with golden giboshi finial caps
  for (const s of [-0.95, -0.34, 0.34, 0.95]) {
    const px = pondCx + s * (bridgeSpan * 0.5);
    const baseH = (1 - s * s) * 0.62 + 0.12;
    for (const sz of [-0.58, 0.58]) {
      staticVox.box(px, baseH + 0.34, bridgeZ + sz, 0.11, 0.72, 0.11, KYOTO.vermilion);
      staticVox.box(px, baseH + 0.73, bridgeZ + sz, 0.13, 0.1, 0.13, KYOTO.gold);
      staticVox.box(px, baseH + 0.81, bridgeZ + sz, 0.07, 0.08, 0.07, KYOTO.gold);
    }
  }

  // 8 Green Lily Pads + 5 Pink Blooming Lotus Flowers
  const lilySpecs: ReadonlyArray<[number, number, number, boolean]> = [
    [4.46, -6.58, 0.28, true],
    [5.25, -6.34, 0.24, false],
    [6.54, -6.68, 0.3, true],
    [4.56, -7.45, 0.25, false],
    [6.42, -9.85, 0.29, true],
    [4.62, -10.42, 0.27, true],
    [5.64, -10.82, 0.24, false],
    [6.62, -10.65, 0.26, true],
  ];
  for (let i = 0; i < lilySpecs.length; i++) {
    const [lx, lz, r, hasLotus] = lilySpecs[i];
    staticVox.cyl(lx, 0.11, 0.145, lz, r, jitter('#3B8B59', 0.08, 150 + i), 7, r * 0.96);
    staticVox.box(lx + r * 0.25, 0.148, lz, r * 0.5, 0.012, 0.06, '#276842');
    if (hasLotus) {
      staticVox.box(lx, 0.175, lz, 0.18, 0.07, 0.18, '#F6A5C0', 0.4 + i);
      staticVox.box(lx, 0.21, lz, 0.13, 0.08, 0.13, '#FBD4E2', 1.1 + i);
      staticVox.box(lx, 0.245, lz, 0.065, 0.055, 0.065, '#F5CB5C');
    }
    propCount += 1;
  }

  // 5 Mossy Pond Boulders around shoreline
  const boulderSpecs: ReadonlyArray<[number, number, number]> = [
    [4.12, -6.18, 0.46],
    [6.95, -6.15, 0.52],
    [4.1, -10.95, 0.5],
    [7.02, -11.02, 0.56],
    [7.08, -9.4, 0.42],
  ];
  for (let i = 0; i < boulderSpecs.length; i++) {
    const [bx, bz, s] = boulderSpecs[i];
    staticVox.box(bx, s * 0.42, bz, s * 1.15, s * 0.84, s * 1.05, jitter(KYOTO.stoneDark, 0.1, 180 + i), i * 0.5);
    staticVox.box(bx + s * 0.18, s * 0.65, bz - s * 0.12, s * 0.72, s * 0.55, s * 0.7, KYOTO.stone, i * 0.7);
    staticVox.box(bx, s * 0.88, bz, s * 0.78, 0.09, s * 0.72, '#538C55', i * 0.4); // lush moss cap
    propCount += 1;
  }

  // Bamboo Shishi-odoshi Water Spout (east rim at 6.82, -7.28)
  const soX = 6.82;
  const soZ = -7.28;
  propCount += 1;
  staticVox.cyl(soX - 0.16, 0.08, 0.34, soZ, 0.24, KYOTO.stoneDark, 7, 0.22); // catch basin
  staticVox.cyl(soX - 0.16, 0.32, 0.36, soZ, 0.17, '#35939B', 7);
  staticVox.cyl(soX + 0.12, 0.08, 0.68, soZ - 0.14, 0.04, KYOTO.bamboo, 6); // back post
  staticVox.cyl(soX + 0.12, 0.08, 0.68, soZ + 0.14, 0.04, KYOTO.bamboo, 6); // front post
  staticVox.cyl(soX + 0.26, 0.08, 0.82, soZ, 0.045, KYOTO.bambooBright, 6); // water feeder pipe
  staticVox.boxRot(soX + 0.08, 0.78, soZ, 0.36, 0.065, 0.065, KYOTO.bambooBright, 0, 0, 0.18); // spout
  // Animated tipping bamboo rocker tube (1 draw call)
  const rockerVox = new VoxelBuilder();
  rockerVox.box(0, 0, 0, 0.54, 0.09, 0.09, KYOTO.bambooBright);
  rockerVox.box(-0.24, 0.01, 0, 0.08, 0.095, 0.095, '#356E42');
  rockerVox.box(0.24, 0, 0, 0.07, 0.095, 0.095, '#7DC584');
  const rockerMesh = rockerVox.mesh(kit, { outline: false });
  ownedGeos.push(rockerMesh.geometry);
  rockerMesh.position.set(soX + 0.05, 0.54, soZ);
  rockerMesh.raycast = () => {};
  group.add(rockerMesh);

  // 6 Animated Swimming Blocky Koi Fish (1 InstancedMesh = 1 draw call!)
  const koiVox = new VoxelBuilder();
  koiVox.box(0, 0, 0, 0.12, 0.07, 0.32, '#FFFFFF'); // body
  koiVox.box(0, 0.01, 0.16, 0.09, 0.06, 0.1, '#FFFFFF'); // head
  koiVox.box(0, 0.045, -0.02, 0.025, 0.05, 0.16, '#F5E4D0'); // dorsal fin
  koiVox.box(0, 0, -0.22, 0.03, 0.08, 0.14, '#FFFFFF'); // tail fin
  koiVox.box(0.08, -0.01, 0.05, 0.08, 0.02, 0.07, '#F5E4D0'); // pectoral R
  koiVox.box(-0.08, -0.01, 0.05, 0.08, 0.02, 0.07, '#F5E4D0'); // pectoral L
  const koiGeo = koiVox.geometry();
  ownedGeos.push(koiGeo);
  const koiColors = ['#F25430', '#FAF0DC', '#F5B83D', '#E86838', '#F28E76', '#E54434'];
  const koiInst = new THREE.InstancedMesh(koiGeo, kit.vertexToonMat, koiColors.length);
  koiInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  koiInst.raycast = () => {};
  const tmpColor = new THREE.Color();
  for (let i = 0; i < koiColors.length; i++) {
    tmpColor.set(koiColors[i]);
    koiInst.setColorAt(i, tmpColor);
  }
  if (koiInst.instanceColor) koiInst.instanceColor.needsUpdate = true;
  group.add(koiInst);
  propCount += koiColors.length;

  interface KoiOrbit {
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    scale: number;
    figure8: boolean;
  }
  const koiOrbits: KoiOrbit[] = [
    { cx: 5.5, cz: -8.6, rx: 0.92, rz: 1.95, speed: 0.44, phase: 0.2, scale: 1.08, figure8: true },
    { cx: 5.6, cz: -8.5, rx: 0.85, rz: 1.75, speed: -0.38, phase: 2.1, scale: 0.96, figure8: false },
    { cx: 5.45, cz: -7.2, rx: 0.78, rz: 0.86, speed: 0.52, phase: 4.0, scale: 0.88, figure8: false },
    { cx: 5.65, cz: -9.9, rx: 0.74, rz: 0.82, speed: -0.49, phase: 1.4, scale: 0.92, figure8: false },
    { cx: 5.52, cz: -8.6, rx: 0.7, rz: 2.05, speed: 0.35, phase: 3.6, scale: 1.02, figure8: true },
    { cx: 5.42, cz: -8.4, rx: 0.96, rz: 1.5, speed: -0.42, phase: 5.1, scale: 0.84, figure8: false },
  ];

  // ==========================================================================
  // 2. NW BAMBOO TEA GARDEN & CHOZUYA WATER PAVILION (x: -7.3..-3.8, z: -11.4..-5.8)
  // ==========================================================================
  const bamPivotX = -5.85;
  const bamPivotZ = -9.9;
  addBoxCollider(-7.3, -3.85, -11.4, -9.6); // Dense bamboo grove back collider
  addBoxCollider(-6.55, -4.45, -9.25, -7.35); // Chozuya pavilion collider

  // 14 Tall Segmented Swaying Bamboo Stalks in bambooVox (local to bamPivot!)
  const bambooStalks: ReadonlyArray<[number, number, number]> = [
    [-7.08, -11.1, 4.3],
    [-6.62, -11.2, 3.85],
    [-6.05, -10.95, 4.45],
    [-5.45, -11.15, 3.9],
    [-4.85, -11.0, 4.25],
    [-4.22, -10.9, 3.65],
    [-6.95, -10.35, 3.5],
    [-6.35, -10.2, 4.1],
    [-5.15, -10.25, 3.75],
    [-4.45, -10.15, 3.4],
    [-7.12, -9.35, 3.7],
    [-6.92, -8.35, 3.95],
    [-7.05, -7.45, 3.35],
    [-6.88, -6.55, 2.95],
  ];
  for (let i = 0; i < bambooStalks.length; i++) {
    const [bx, bz, h] = bambooStalks[i];
    const lx = bx - bamPivotX;
    const lz = bz - bamPivotZ;
    const segs = Math.max(4, Math.round(h / 0.68));
    const segH = h / segs;
    for (let s = 0; s < segs; s++) {
      const y0 = s * segH;
      const y1 = y0 + segH - 0.04;
      const r = 0.075 - s * 0.004;
      bambooVox.cyl(lx, y0, y1, lz, r, jitter(KYOTO.bamboo, 0.08, 220 + i * 7 + s), 6, r * 0.96);
      bambooVox.cyl(lx, y1, y1 + 0.045, lz, r * 1.18, KYOTO.bambooBright, 6, r * 1.18); // node ring
    }
    // Breezy leafy tufts on upper half
    for (let lf = 0; lf < 3; lf++) {
      const ang = i * 1.3 + lf * 2.1;
      const ly = h * (0.62 + lf * 0.16);
      bambooVox.boxRot(
        lx + Math.cos(ang) * 0.28,
        ly,
        lz + Math.sin(ang) * 0.28,
        0.52,
        0.09,
        0.24,
        lf % 2 === 0 ? KYOTO.bambooBright : '#5AA667',
        0.15,
        ang,
        -0.25,
      );
    }
    shadowSpecs.push({ x: bx, z: bz, rx: 0.34, rz: 0.34 });
    propCount += 1;
  }

  const bambooGroveMesh = bambooVox.mesh(kit, { outline: true, px: 1.3 });
  ownedGeos.push(bambooGroveMesh.geometry);
  bambooGroveMesh.position.set(bamPivotX, 0, bamPivotZ);
  bambooGroveMesh.raycast = () => {};
  group.add(bambooGroveMesh);

  // Traditional Timber Chozuya Water-Basin Roofed Pavilion at (-5.5, -8.3)
  const czX = -5.5;
  const czZ = -8.3;
  propCount += 1;
  // Stone plinth + border
  staticVox.box(czX, 0.07, czZ, 2.08, 0.14, 1.72, KYOTO.stoneLight);
  staticVox.box(czX, 0.14, czZ, 1.88, 0.06, 1.52, KYOTO.stone);
  // 4 cedar corner posts
  for (const [ox, oz] of [
    [-0.84, -0.66],
    [0.84, -0.66],
    [-0.84, 0.66],
    [0.84, 0.66],
  ]) {
    staticVox.box(czX + ox, 0.26, czZ + oz, 0.2, 0.24, 0.2, KYOTO.charred);
    staticVox.box(czX + ox, 1.18, czZ + oz, 0.14, 1.66, 0.14, KYOTO.wood);
  }
  // Eave tie beams
  staticVox.box(czX, 1.98, czZ - 0.66, 1.88, 0.12, 0.13, KYOTO.woodDark);
  staticVox.box(czX, 1.98, czZ + 0.66, 1.88, 0.12, 0.13, KYOTO.woodDark);
  staticVox.box(czX - 0.84, 1.98, czZ, 0.13, 0.12, 1.48, KYOTO.woodDark);
  staticVox.box(czX + 0.84, 1.98, czZ, 0.13, 0.12, 1.48, KYOTO.woodDark);
  // Stepped Kyoto Gable Tiled Roof
  for (let tier = 0; tier < 4; tier++) {
    const f = tier / 3;
    staticVox.box(
      czX,
      2.12 + tier * 0.18,
      czZ,
      2.48 - f * 0.42,
      0.17,
      2.14 - f * 1.42,
      tier % 2 === 0 ? KYOTO.roof : KYOTO.roofDeep,
    );
  }
  staticVox.box(czX, 2.84, czZ, 2.18, 0.14, 0.24, KYOTO.charred); // ridge beam
  staticVox.box(czX - 1.1, 2.9, czZ, 0.12, 0.16, 0.26, KYOTO.gold);
  staticVox.box(czX + 1.1, 2.9, czZ, 0.12, 0.16, 0.26, KYOTO.gold);
  // Carved Granite Water Trough + Water + Bamboo Feed Pipe + 2 Wooden Ladles (Hishaku)
  staticVox.box(czX, 0.48, czZ, 1.14, 0.58, 0.72, KYOTO.stoneDark);
  staticVox.box(czX, 0.79, czZ, 1.2, 0.08, 0.78, KYOTO.stoneLight);
  staticVox.box(czX, 0.81, czZ, 0.94, 0.05, 0.52, '#349BA6'); // water surface
  staticVox.box(czX, 0.96, czZ - 0.34, 0.96, 0.06, 0.06, KYOTO.bambooBright); // bamboo feed bar
  staticVox.box(czX - 0.28, 0.86, czZ - 0.18, 0.06, 0.24, 0.06, '#75D1DA'); // water trickle
  staticVox.box(czX + 0.28, 0.86, czZ - 0.18, 0.06, 0.24, 0.06, '#75D1DA');
  // Bamboo ladle rack + 2 wooden hishaku ladles
  staticVox.box(czX, 0.85, czZ + 0.28, 1.14, 0.04, 0.04, KYOTO.bamboo);
  for (const lx of [-0.26, 0.26]) {
    staticVox.cyl(czX + lx, 0.86, 0.98, czZ + 0.14, 0.075, KYOTO.woodLight, 7, 0.085); // scoop cup
    staticVox.box(czX + lx, 0.9, czZ + 0.34, 0.035, 0.035, 0.38, KYOTO.wood); // handle
  }
  shadowSpecs.push({ x: czX, z: czZ, rx: 1.35, rz: 1.15 });

  // 6 Natural Flat Stepping Stones (Tobi-ishi) curving into Bamboo Garden
  const steppingStones: ReadonlyArray<[number, number, number]> = [
    [-5.5, -6.12, 0.36],
    [-5.18, -6.68, 0.33],
    [-5.62, -7.12, 0.35],
    [-4.35, -6.42, 0.3],
    [-6.15, -6.55, 0.32],
    [-4.78, -6.05, 0.29],
  ];
  for (let i = 0; i < steppingStones.length; i++) {
    const [sx, sz, r] = steppingStones[i];
    staticVox.cyl(sx, 0, 0.055, sz, r, jitter(KYOTO.stoneLight, 0.09, 280 + i), 7, r * 0.92);
    propCount += 1;
  }

  // Mossy Garden Stone Lantern inside Bamboo Garden at (-4.18, -7.25)
  const addStoneToro = (lx: number, lz: number, mossy = false, addCollider = true) => {
    staticVox.cyl(lx, 0, 0.22, lz, 0.29, mossy ? '#526356' : KYOTO.stoneDark, 6, 0.23);
    staticVox.cyl(lx, 0.22, 0.78, lz, 0.11, KYOTO.stone, 6, 0.095);
    staticVox.cyl(lx, 0.78, 0.92, lz, 0.27, KYOTO.stoneLight, 6, 0.19);
    glowVox.box(lx, 1.09, lz, 0.2, 0.27, 0.2, '#FFE099');
    for (const [ox, oz] of [
      [-0.12, -0.12],
      [0.12, -0.12],
      [0.12, 0.12],
      [-0.12, 0.12],
    ]) {
      staticVox.box(lx + ox, 1.09, lz + oz, 0.045, 0.32, 0.045, KYOTO.stoneDark);
    }
    staticVox.cyl(lx, 1.25, 1.49, lz, 0.43, mossy ? '#48664E' : KYOTO.roof, 6, 0.1);
    staticVox.box(lx, 1.54, lz, 0.11, 0.11, 0.11, KYOTO.gold);
    poolSpecs.push({ x: lx, z: lz, r: 1.55 });
    shadowSpecs.push({ x: lx, z: lz, rx: 0.42, rz: 0.42 });
    if (addCollider) {
      addBoxCollider(lx - 0.34, lx + 0.34, lz - 0.34, lz + 0.34);
    }
    propCount += 1;
  };
  addStoneToro(-4.18, -7.25, true, true);

  // ==========================================================================
  // 3. RAMEN YATAI STREET FOOD STALL (x: -5.4, z: 6.8, facing +Z)
  // ==========================================================================
  const ryX = -5.4;
  const ryZ = 6.8;
  addBoxCollider(-6.9, -3.9, 5.7, 7.9);
  propCount += 1; // Ramen Yatai cart
  shadowSpecs.push({ x: ryX, z: ryZ, rx: 1.65, rz: 1.15 });
  poolSpecs.push({ x: ryX, z: ryZ + 0.85, r: 2.35 });

  // Wooden cart base & lower panels
  staticVox.box(ryX, 0.56, ryZ, 2.48, 0.82, 1.14, KYOTO.wood);
  staticVox.box(ryX, 0.18, ryZ, 2.54, 0.1, 1.2, KYOTO.woodDark);
  staticVox.box(ryX, 0.56, ryZ + 0.58, 2.32, 0.62, 0.05, KYOTO.woodLight); // front paneling
  // Protruding warm counter ledge (+Z front)
  staticVox.box(ryX, 1.0, ryZ + 0.24, 2.66, 0.11, 1.38, KYOTO.woodLight);
  // Twin classic wooden spoked cart wheels on left & right ends
  for (const sx of [-1.32, 1.32]) {
    staticVox.box(ryX + sx, 0.36, ryZ, 0.1, 0.66, 0.66, KYOTO.woodDark);
    staticVox.box(ryX + sx * 1.03, 0.36, ryZ, 0.08, 0.48, 0.48, KYOTO.woodLight);
    staticVox.box(ryX + sx * 1.05, 0.36, ryZ, 0.1, 0.16, 0.16, KYOTO.charred);
  }
  // 4 Corner support posts + dark pitched awning roof
  for (const [ox, oz] of [
    [-1.18, -0.52],
    [1.18, -0.52],
    [-1.18, 0.52],
    [1.18, 0.52],
  ]) {
    staticVox.box(ryX + ox, 1.62, ryZ + oz, 0.11, 1.24, 0.11, KYOTO.woodDark);
  }
  staticVox.box(ryX, 2.26, ryZ + 0.08, 2.9, 0.14, 1.72, KYOTO.roof);
  staticVox.box(ryX, 2.42, ryZ + 0.02, 2.68, 0.15, 1.26, KYOTO.roofDeep);
  staticVox.box(ryX, 2.55, ryZ, 2.52, 0.12, 0.28, KYOTO.charred);
  // Striped Crimson-and-Cream Noren Curtains across front eaves
  for (let n = 0; n < 5; n++) {
    const nx = ryX - 0.96 + n * 0.48;
    const col = n % 2 === 0 ? KYOTO.vermilion : KYOTO.plaster;
    staticVox.box(nx, 1.92, ryZ + 0.62, 0.42, 0.52, 0.04, col);
    staticVox.box(nx, 1.88, ryZ + 0.645, 0.18, 0.18, 0.02, n % 2 === 0 ? KYOTO.plaster : KYOTO.vermilionDeep);
  }
  // Back wall wooden menu plaques + copper ramen stockpot
  staticVox.box(ryX, 1.56, ryZ - 0.52, 2.3, 0.85, 0.07, KYOTO.woodDark);
  for (let m = 0; m < 4; m++) {
    staticVox.box(ryX - 0.72 + m * 0.48, 1.66, ryZ - 0.46, 0.2, 0.48, 0.04, KYOTO.plasterWarm);
  }
  staticVox.cyl(ryX + 0.62, 1.05, 1.42, ryZ - 0.08, 0.22, '#B67242', 8, 0.23); // copper soup pot
  staticVox.cyl(ryX + 0.62, 1.4, 1.44, ryZ - 0.08, 0.19, '#E6B766', 8); // golden broth

  // 2 Warm Glowing Hanging Red Chochin Lanterns on Ramen Stall
  for (const sx of [-1.24, 1.24]) {
    staticVox.box(ryX + sx, 2.15, ryZ + 0.68, 0.04, 0.24, 0.04, KYOTO.charred);
    staticVox.cyl(ryX + sx, 1.98, 2.04, ryZ + 0.68, 0.11, KYOTO.charred, 7);
    glowVox.cyl(ryX + sx, 1.66, 1.98, ryZ + 0.68, 0.15, '#FF6F56', 8, 0.15);
    staticVox.cyl(ryX + sx, 1.6, 1.66, ryZ + 0.68, 0.1, KYOTO.charred, 7);
    propCount += 1;
  }

  // 3 Round Wooden Counter Stools tucked at front of Ramen Stall
  for (const sx of [-0.74, 0, 0.74]) {
    staticVox.cyl(ryX + sx, 0.44, 0.52, ryZ + 0.9, 0.19, KYOTO.woodLight, 7);
    staticVox.cyl(ryX + sx, 0, 0.44, ryZ + 0.9, 0.06, KYOTO.woodDark, 6);
    staticVox.box(ryX + sx, 0.14, ryZ + 0.9, 0.28, 0.05, 0.06, KYOTO.woodDark);
    staticVox.box(ryX + sx, 0.14, ryZ + 0.9, 0.06, 0.05, 0.28, KYOTO.woodDark);
    propCount += 1;
  }

  // 2 Steaming Ceramic Ramen Bowls on the Counter + Rising Steam Wisps!
  const ramenBowlCoords: ReadonlyArray<[number, number]> = [
    [ryX - 0.52, ryZ + 0.54],
    [ryX + 0.22, ryZ + 0.54],
  ];
  for (const [bx, bz] of ramenBowlCoords) {
    staticVox.cyl(bx, 1.05, 1.2, bz, 0.11, KYOTO.vermilionDeep, 8, 0.16);
    staticVox.cyl(bx, 1.19, 1.215, bz, 0.14, '#E8B860', 8); // tonkotsu broth
    staticVox.box(bx - 0.04, 1.23, bz + 0.02, 0.07, 0.03, 0.07, '#FAF2E4'); // narutomaki
    staticVox.box(bx + 0.04, 1.23, bz - 0.02, 0.06, 0.03, 0.06, '#4EA456'); // scallions
    staticVox.boxRot(bx + 0.08, 1.24, bz + 0.04, 0.24, 0.02, 0.02, KYOTO.woodLight, 0, 0.4, 0); // chopsticks
    propCount += 1;
  }

  // 12 Animated Rising Steam Wisps (1 InstancedMesh = 1 draw call!)
  const steamTex = createSteamTexture();
  ownedTex.push(steamTex);
  const steamGeo = new THREE.PlaneGeometry(0.28, 0.28);
  ownedGeos.push(steamGeo);
  const steamMat = new THREE.MeshBasicMaterial({
    map: steamTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  ownedMats.push(steamMat);
  const steamCount = 12;
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, steamCount);
  steamInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  steamInst.raycast = () => {};
  group.add(steamInst);

  // ==========================================================================
  // 4. MATCHA & TAIYAKI SWEETS STALL (x: +5.4, z: 6.8, facing +Z)
  // ==========================================================================
  const msX = 5.4;
  const msZ = 6.8;
  addBoxCollider(3.9, 6.9, 5.7, 7.9);
  propCount += 1; // Matcha & Taiyaki stall
  shadowSpecs.push({ x: msX, z: msZ, rx: 1.6, rz: 1.1 });
  poolSpecs.push({ x: msX, z: msZ + 0.85, r: 2.25 });

  // Warm cedar counter cabinet
  staticVox.box(msX, 0.52, msZ, 2.38, 0.94, 1.12, '#B68352');
  staticVox.box(msX, 0.52, msZ + 0.58, 2.22, 0.72, 0.05, '#D7A876');
  staticVox.box(msX, 0.52, msZ + 0.61, 1.28, 0.28, 0.03, '#3F8A5B'); // matcha emblem stripe
  staticVox.box(msX, 1.02, msZ + 0.16, 2.56, 0.1, 1.32, '#E6CFA8');
  // 4 corner posts + Striped Matcha-Green & Cream Awning
  for (const [ox, oz] of [
    [-1.12, -0.5],
    [1.12, -0.5],
    [-1.12, 0.5],
    [1.12, 0.5],
  ]) {
    staticVox.box(msX + ox, 1.62, msZ + oz, 0.1, 1.2, 0.1, KYOTO.woodDark);
  }
  for (let st = 0; st < 7; st++) {
    const sx = msX - 1.2 + st * 0.4;
    const col = st % 2 === 0 ? '#3F8A5B' : '#F4EAD5';
    staticVox.boxRot(sx, 2.24, msZ + 0.14, 0.4, 0.12, 1.66, col, 0.18, 0, 0);
  }
  staticVox.box(msX, 2.4, msZ - 0.52, 2.72, 0.24, 0.12, '#2B6241'); // awning crest
  // Back wall tea canisters
  staticVox.box(msX, 1.56, msZ - 0.5, 2.22, 0.84, 0.07, '#9A6D43');
  for (let c = 0; c < 4; c++) {
    staticVox.cyl(msX - 0.68 + c * 0.45, 1.35, 1.6, msZ - 0.34, 0.1, c % 2 === 0 ? '#3F8A5B' : '#D84E45', 7);
  }
  // Glass Pastry Case showing golden Taiyaki fish cakes & Matcha Wagashi
  staticVox.box(msX - 0.45, 1.28, msZ + 0.34, 0.96, 0.42, 0.46, '#C8E6EE'); // glass box
  staticVox.box(msX - 0.45, 1.5, msZ + 0.34, 1.0, 0.05, 0.5, KYOTO.woodDark); // top frame
  staticVox.box(msX - 0.68, 1.18, msZ + 0.38, 0.24, 0.1, 0.14, '#E8A84E'); // golden taiyaki 1
  staticVox.box(msX - 0.36, 1.18, msZ + 0.38, 0.24, 0.1, 0.14, '#DF9A3E'); // golden taiyaki 2
  staticVox.box(msX - 0.14, 1.18, msZ + 0.36, 0.16, 0.1, 0.16, '#5BB06E'); // matcha mochi
  // Standing wooden A-frame sidewalk sign
  staticVox.boxRot(msX + 1.36, 0.44, msZ + 0.65, 0.48, 0.78, 0.07, KYOTO.wood, -0.14, -0.35, 0);
  staticVox.boxRot(msX + 1.36, 0.48, msZ + 0.69, 0.38, 0.52, 0.03, '#F4EAD5', -0.14, -0.35, 0);
  staticVox.boxRot(msX + 1.36, 0.5, msZ + 0.71, 0.22, 0.22, 0.02, '#3F8A5B', -0.14, -0.35, 0);
  // 1 Glowing Cream Hanging Lantern
  staticVox.box(msX + 1.16, 2.08, msZ + 0.68, 0.04, 0.2, 0.04, KYOTO.charred);
  glowVox.cyl(msX + 1.16, 1.66, 1.96, msZ + 0.68, 0.15, '#FFF0C2', 8, 0.15);
  staticVox.cyl(msX + 1.16, 1.96, 2.01, msZ + 0.68, 0.1, KYOTO.woodDark, 7);
  staticVox.cyl(msX + 1.16, 1.6, 1.66, msZ + 0.68, 0.1, KYOTO.woodDark, 7);
  propCount += 1;
  // 2 Round Stools
  for (const sx of [-0.46, 0.46]) {
    staticVox.cyl(msX + sx, 0.44, 0.52, msZ + 0.9, 0.19, '#D8AC78', 7);
    staticVox.cyl(msX + sx, 0, 0.44, msZ + 0.9, 0.06, KYOTO.woodDark, 6);
    propCount += 1;
  }

  // ==========================================================================
  // 5. JAPANESE EVERYDAY STREET FURNITURE (ALL CLEAR OF ROADS & BUILDINGS!)
  // ==========================================================================
  // 5a. 3 Glowing Vending Machines (Jidohanbaiki)
  const addVendingMachine = (
    vx: number,
    vz: number,
    yaw: number,
    bodyHex: string,
    stripeHex: string,
    glowTint: string,
  ) => {
    addRotatedBox(staticVox, vx, vz, yaw, 0, 0.96, 0, 1.04, 1.92, 0.68, bodyHex);
    addRotatedBox(staticVox, vx, vz, yaw, 0, 0.05, 0, 1.08, 0.1, 0.72, KYOTO.charred); // base feet
    addRotatedBox(staticVox, vx, vz, yaw, 0, 1.82, 0.02, 1.06, 0.24, 0.7, stripeHex); // top crown
    // Glowing illuminated drink display window
    addRotatedBox(glowVox, vx, vz, yaw, 0, 1.32, 0.345, 0.88, 0.68, 0.04, glowTint);
    // Colorful miniature drink rows inside display
    const canCols = ['#E84B43', '#49A2E2', '#52B468', '#F2C14E', '#F088A8'];
    for (let row = 0; row < 3; row++) {
      addRotatedBox(staticVox, vx, vz, yaw, 0, 1.09 + row * 0.21, 0.358, 0.84, 0.03, 0.03, KYOTO.stoneDark);
      for (let col = 0; col < 5; col++) {
        addRotatedBox(
          staticVox,
          vx,
          vz,
          yaw,
          -0.3 + col * 0.15,
          1.155 + row * 0.21,
          0.365,
          0.09,
          0.11,
          0.035,
          canCols[(row * 2 + col) % canCols.length],
        );
      }
    }
    // Control panel & pickup flap
    addRotatedBox(staticVox, vx, vz, yaw, 0.28, 0.78, 0.348, 0.24, 0.22, 0.03, '#D8DEE6');
    addRotatedBox(staticVox, vx, vz, yaw, -0.06, 0.42, 0.345, 0.72, 0.34, 0.05, '#252836');
    poolSpecs.push({ x: vx + Math.sin(yaw) * 0.65, z: vz + Math.cos(yaw) * 0.65, r: 1.75 });
    shadowSpecs.push({ x: vx, z: vz, rx: 0.68, rz: 0.52 });
    propCount += 1;
  };
  addVendingMachine(-4.2, -0.5, 0, '#D93E38', '#FAF3E8', '#FFF4DC');
  addBoxCollider(-4.82, -3.58, -0.94, -0.06);
  addVendingMachine(4.2, -0.5, 0, '#3D8FD6', '#F4F8FC', '#E4F5FF');
  addBoxCollider(3.58, 4.82, -0.94, -0.06);
  addVendingMachine(13.8, 5.2, -Math.PI / 2, '#E9DFC6', '#4E8F5B', '#F2FFE4');
  addBoxCollider(13.36, 14.26, 4.58, 5.82);

  // 5b. Wooden Bus Stop Shelter (-13.8, 13.7) facing -Z toward South Cross Street
  const bsX = -13.8;
  const bsZ = 13.7;
  addBoxCollider(-15.05, -12.4, 13.22, 14.52);
  propCount += 1;
  staticVox.box(bsX, 0.05, bsZ + 0.2, 2.38, 0.1, 1.15, KYOTO.stoneLight);
  // Shelter timber posts & back slatted wall
  for (const ox of [-1.05, 0, 1.05]) {
    staticVox.box(bsX + ox, 1.14, bsZ + 0.68, 0.12, 2.18, 0.12, KYOTO.woodDark);
  }
  for (const ox of [-1.05, 1.05]) {
    staticVox.box(bsX + ox, 1.12, bsZ - 0.24, 0.11, 2.14, 0.11, KYOTO.woodDark);
  }
  staticVox.box(bsX, 1.12, bsZ + 0.66, 2.1, 1.5, 0.07, KYOTO.wood);
  staticVox.box(bsX, 1.38, bsZ + 0.61, 1.65, 0.72, 0.05, '#B6D4E4'); // glass window slat
  staticVox.boxRot(bsX, 2.26, bsZ + 0.22, 2.58, 0.15, 1.48, KYOTO.roof, 0.12, 0, 0); // sloped roof
  // Waiting bench inside shelter
  staticVox.box(bsX, 0.44, bsZ + 0.36, 1.82, 0.09, 0.42, KYOTO.woodLight);
  staticVox.box(bsX - 0.7, 0.22, bsZ + 0.36, 0.1, 0.42, 0.36, KYOTO.woodDark);
  staticVox.box(bsX + 0.7, 0.22, bsZ + 0.36, 0.1, 0.42, 0.36, KYOTO.woodDark);
  // Iconic Round Blue-and-White Japanese Bus Stop Sign Pole
  staticVox.cyl(bsX + 1.32, 0, 2.1, bsZ - 0.15, 0.045, '#E4E7EC', 7);
  staticVox.cyl(bsX + 1.32, 0, 0.14, bsZ - 0.15, 0.22, KYOTO.stoneDark, 7, 0.18);
  staticVox.box(bsX + 1.32, 1.24, bsZ - 0.15, 0.24, 0.34, 0.08, '#F2C94C'); // timetable box
  staticVox.box(bsX + 1.32, 2.18, bsZ - 0.15, 0.42, 0.42, 0.07, '#2A6BBF'); // round-styled blue bus sign
  staticVox.box(bsX + 1.32, 2.18, bsZ - 0.19, 0.28, 0.12, 0.04, '#FAF8F4'); // white bar
  shadowSpecs.push({ x: bsX, z: bsZ + 0.2, rx: 1.45, rz: 0.78 });

  // 5c. Bicycle Parking Rack + 4 Colorful Mamachari Japanese Bicycles (+13.7, 13.8)
  const brX = 13.7;
  const brZ = 13.85;
  addBoxCollider(12.05, 15.35, 13.22, 14.65);
  propCount += 1; // Rack
  staticVox.box(brX, 0.04, brZ + 0.1, 3.1, 0.08, 1.18, KYOTO.stoneLight);
  staticVox.box(brX, 0.12, brZ - 0.36, 2.95, 0.07, 0.09, '#737B88'); // rack bar
  const bikeColors = ['#46BBA8', '#E05A52', '#ECC763', '#496CAA'];
  for (let b = 0; b < 4; b++) {
    const bx = brX - 1.1 + b * 0.73;
    const frameCol = bikeColors[b];
    // Front & rear wheels
    staticVox.box(bx, 0.28, brZ - 0.32, 0.06, 0.48, 0.48, '#282B36');
    staticVox.box(bx, 0.28, brZ - 0.32, 0.07, 0.3, 0.3, '#C7CFD9');
    staticVox.box(bx, 0.28, brZ + 0.46, 0.06, 0.48, 0.48, '#282B36');
    staticVox.box(bx, 0.28, brZ + 0.46, 0.07, 0.3, 0.3, '#C7CFD9');
    // Step-through Mamachari frame
    staticVox.boxRot(bx, 0.48, brZ + 0.04, 0.06, 0.08, 0.76, frameCol, 0.22, 0, 0);
    staticVox.box(bx, 0.62, brZ - 0.22, 0.06, 0.52, 0.07, frameCol); // fork stem
    staticVox.box(bx, 0.88, brZ - 0.2, 0.44, 0.06, 0.06, '#C8CFD8'); // handlebars
    staticVox.box(bx, 0.72, brZ + 0.22, 0.14, 0.08, 0.22, '#6A4228'); // brown saddle
    staticVox.box(bx, 0.56, brZ + 0.46, 0.18, 0.05, 0.32, '#868E9B'); // rear carrier
    // Iconic front shopping basket!
    staticVox.box(bx, 0.72, brZ - 0.42, 0.28, 0.22, 0.22, '#4A4E5C');
    staticVox.box(bx, 0.76, brZ - 0.42, 0.22, 0.16, 0.16, '#8F96A4');
    propCount += 1;
  }
  shadowSpecs.push({ x: brX, z: brZ + 0.06, rx: 1.65, rz: 0.72 });

  // 5d. 2 Iconic Red Cylindrical Japanese Postboxes (Yubin Post)
  const addPostbox = (px: number, pz: number) => {
    staticVox.cyl(px, 0, 0.14, pz, 0.24, KYOTO.stoneDark, 8, 0.2);
    staticVox.cyl(px, 0.14, 0.78, pz, 0.11, '#B82927', 8, 0.11); // stand pillar
    staticVox.cyl(px, 0.78, 1.38, pz, 0.23, '#D83532', 10, 0.23); // main red drum
    staticVox.cyl(px, 1.38, 1.49, pz, 0.25, '#C42B28', 10, 0.12); // domed cap
    staticVox.box(px, 1.24, pz - 0.22, 0.22, 0.07, 0.06, '#232028'); // mail slot
    staticVox.box(px, 1.06, pz - 0.225, 0.24, 0.05, 0.04, '#FAF6EE'); // white Yubin T-emblem bar
    staticVox.box(px, 0.99, pz - 0.225, 0.05, 0.12, 0.04, '#FAF6EE');
    addBoxCollider(px - 0.34, px + 0.34, pz - 0.34, pz + 0.34);
    shadowSpecs.push({ x: px, z: pz, rx: 0.36, rz: 0.36 });
    propCount += 1;
  };
  addPostbox(-3.8, 13.7);
  addPostbox(6.8, -0.4);

  // 5e. Wooden Ema Wish-Plaque Stand with 14 Colorful Hanging Wish Plaques (+4.2, 13.7)
  const emX = 4.2;
  const emZ = 13.7;
  addBoxCollider(3.38, 5.02, 13.28, 14.15);
  propCount += 1;
  staticVox.box(emX - 0.68, 0.88, emZ, 0.11, 1.76, 0.11, KYOTO.woodDark);
  staticVox.box(emX + 0.68, 0.88, emZ, 0.11, 1.76, 0.11, KYOTO.woodDark);
  staticVox.box(emX - 0.68, 0.12, emZ, 0.16, 0.24, 0.44, KYOTO.charred);
  staticVox.box(emX + 0.68, 0.12, emZ, 0.16, 0.24, 0.44, KYOTO.charred);
  staticVox.box(emX, 1.84, emZ, 1.74, 0.14, 0.62, KYOTO.roof);
  staticVox.box(emX, 1.96, emZ, 1.62, 0.1, 0.24, KYOTO.roofDeep);
  // 2 horizontal rails with 14 hanging pentagonal-styled wooden Ema plaques
  staticVox.box(emX, 1.44, emZ, 1.32, 0.05, 0.05, KYOTO.wood);
  staticVox.box(emX, 0.98, emZ, 1.32, 0.05, 0.05, KYOTO.wood);
  const emaCols = ['#F3DFB9', '#F5B8C9', '#F2D078', '#B8DCF2', '#C5E4BA'];
  for (let row = 0; row < 2; row++) {
    for (let p = 0; p < 7; p++) {
      const ex = emX - 0.54 + p * 0.18;
      const ey = row === 0 ? 1.24 : 0.78;
      const tilt = ((p * 17 + row * 7) % 5 - 2) * 0.06;
      const col = emaCols[(p + row * 2) % emaCols.length];
      staticVox.boxRot(ex, ey, emZ + (p % 2 === 0 ? -0.02 : 0.02), 0.13, 0.18, 0.025, col, 0, 0, tilt);
      staticVox.box(ex, ey + 0.12, emZ, 0.02, 0.07, 0.02, KYOTO.vermilion); // red cord
    }
  }
  shadowSpecs.push({ x: emX, z: emZ, rx: 0.9, rz: 0.42 });

  // 5f. Wooden Community Notice Board (Keijiban) (-6.8, 13.7)
  const nbX = -6.8;
  const nbZ = 13.7;
  addBoxCollider(-7.7, -5.9, 13.32, 14.12);
  propCount += 1;
  staticVox.box(nbX - 0.74, 0.92, nbZ, 0.11, 1.84, 0.11, KYOTO.woodDark);
  staticVox.box(nbX + 0.74, 0.92, nbZ, 0.11, 1.84, 0.11, KYOTO.woodDark);
  staticVox.box(nbX, 1.18, nbZ, 1.44, 0.96, 0.09, KYOTO.wood); // cork frame
  staticVox.box(nbX, 1.18, nbZ - 0.03, 1.28, 0.8, 0.05, '#C89B6E'); // inner cork
  staticVox.box(nbX, 1.9, nbZ, 1.78, 0.14, 0.58, KYOTO.roof); // mini tiled overhang
  // 6 Miniature Pinned Neighborhood Posters
  const posterSpecs: ReadonlyArray<[number, number, number, number, string]> = [
    [-0.4, 1.36, 0.28, 0.32, '#FAD4DF'],
    [0.0, 1.38, 0.34, 0.28, '#FFF5DC'],
    [0.42, 1.34, 0.26, 0.34, '#CBE6F5'],
    [-0.36, 0.98, 0.32, 0.26, '#F7DC88'],
    [0.08, 0.98, 0.28, 0.28, '#D2EED3'],
    [0.44, 0.96, 0.24, 0.24, '#F5C6AA'],
  ];
  for (const [ox, py, pw, ph, pcol] of posterSpecs) {
    staticVox.box(nbX + ox, py, nbZ - 0.065, pw, ph, 0.02, pcol);
  }
  shadowSpecs.push({ x: nbX, z: nbZ, rx: 0.92, rz: 0.4 });

  // 5g. 3-Bin Japanese Recycling Station (-14.2, 5.2, facing +X)
  const rcX = -14.2;
  const rcZ = 5.2;
  addBoxCollider(-14.72, -13.68, 4.35, 6.05);
  propCount += 1;
  const binCols = ['#E0584E', '#4898D6', '#46A66D'];
  for (let i = 0; i < 3; i++) {
    const bz = rcZ - 0.52 + i * 0.52;
    staticVox.box(rcX, 0.44, bz, 0.48, 0.88, 0.44, '#E8E4DA');
    staticVox.box(rcX, 0.96, bz, 0.5, 0.22, 0.46, binCols[i]); // color-coded hood
    staticVox.box(rcX + 0.24, 0.88, bz, 0.05, 0.14, 0.22, '#242734'); // deposit slot
  }
  shadowSpecs.push({ x: rcX, z: rcZ, rx: 0.42, rz: 0.92 });

  // 5h. Twin Ceremonial Vermilion Entrance Gate Pillars (NO overhead beam -> zero south camera occlusion!)
  const stZ = 15.8;
  propCount += 2;
  for (const sx of [-2.45, 2.45]) {
    // Stepped basalt plinth
    staticVox.cyl(sx, 0, 0.34, stZ, 0.38, KYOTO.stoneDark, 8, 0.34);
    staticVox.cyl(sx, 0.34, 0.56, stZ, 0.32, KYOTO.charred, 8, 0.28);
    // Ceremonial vermilion pillar (2.8m total height, open sky above!)
    staticVox.cyl(sx, 0.52, 2.24, stZ, 0.21, KYOTO.vermilion, 10, 0.19);
    staticVox.cyl(sx, 2.18, 2.34, stZ, 0.27, KYOTO.charred, 8, 0.25);
    // Warm glowing top gate lantern + upturned dark tile cap + golden finial
    glowVox.box(sx, 2.49, stZ, 0.26, 0.28, 0.26, '#FFE099');
    for (const [ox, oz] of [
      [-0.14, -0.14],
      [0.14, -0.14],
      [0.14, 0.14],
      [-0.14, 0.14],
    ]) {
      staticVox.box(sx + ox, 2.49, stZ + oz, 0.05, 0.3, 0.05, KYOTO.charred);
    }
    staticVox.cyl(sx, 2.64, 2.8, stZ, 0.44, KYOTO.roof, 6, 0.12);
    staticVox.box(sx, 2.84, stZ, 0.14, 0.14, 0.14, KYOTO.gold);
    addBoxCollider(sx - 0.36, sx + 0.36, stZ - 0.38, stZ + 0.38);
    shadowSpecs.push({ x: sx, z: stZ, rx: 0.52, rz: 0.52 });
    poolSpecs.push({ x: sx, z: stZ, r: 2.0 });
  }

  // 5i. 2 Stone Kitsune Shrine Fox Statues with Red Bibs flanking the Southern Gate Pillars at (±3.6, 15.8)
  const addKitsune = (kx: number, kz: number, yaw: number) => {
    addRotatedBox(staticVox, kx, kz, yaw, 0, 0.12, 0, 0.74, 0.24, 0.74, KYOTO.stoneDark); // stepped base
    addRotatedBox(staticVox, kx, kz, yaw, 0, 0.36, 0, 0.58, 0.26, 0.58, KYOTO.stone); // plinth
    // Seated fox torso + front legs
    addRotatedBox(staticVox, kx, kz, yaw, 0, 0.74, -0.04, 0.3, 0.52, 0.34, KYOTO.stoneLight);
    addRotatedBox(staticVox, kx, kz, yaw, -0.09, 0.66, 0.14, 0.1, 0.36, 0.1, KYOTO.stoneLight);
    addRotatedBox(staticVox, kx, kz, yaw, 0.09, 0.66, 0.14, 0.1, 0.36, 0.1, KYOTO.stoneLight);
    // Crisp Vermilion Shrine Bib (Yodarekake)!
    addRotatedBox(staticVox, kx, kz, yaw, 0, 0.88, 0.13, 0.28, 0.22, 0.07, KYOTO.vermilion);
    addRotatedBox(staticVox, kx, kz, yaw, 0, 0.78, 0.14, 0.18, 0.12, 0.06, KYOTO.vermilionDeep);
    // Fox head, pointed snout, tall triangular ears & sweeping upright bushy tail
    addRotatedBox(staticVox, kx, kz, yaw, 0, 1.12, 0.04, 0.26, 0.24, 0.26, KYOTO.stoneLight);
    addRotatedBox(staticVox, kx, kz, yaw, 0, 1.08, 0.22, 0.14, 0.12, 0.16, KYOTO.stoneLight); // snout
    addRotatedBox(staticVox, kx, kz, yaw, -0.09, 1.32, 0.0, 0.08, 0.2, 0.08, KYOTO.stone); // ear L
    addRotatedBox(staticVox, kx, kz, yaw, 0.09, 1.32, 0.0, 0.08, 0.2, 0.08, KYOTO.stone); // ear R
    addRotatedBox(staticVox, kx, kz, yaw, 0, 0.94, -0.26, 0.16, 0.54, 0.18, KYOTO.stoneLight); // tall tail
    addBoxCollider(kx - 0.42, kx + 0.42, kz - 0.42, kz + 0.42);
    shadowSpecs.push({ x: kx, z: kz, rx: 0.48, rz: 0.48 });
    propCount += 1;
  };
  addKitsune(-3.6, 15.8, 2.55); // angled inward facing north-east toward avenue
  addKitsune(3.6, 15.8, -2.55); // angled inward facing north-west toward avenue

  // ==========================================================================
  // 6. OVERHEAD FESTIVAL CHOCHIN LANTERN STRINGS (4 Strings, 24 Swaying Lanterns!)
  // ==========================================================================
  interface ChochinAnchor {
    x: number;
    y: number;
    z: number;
    phase: number;
    isRed: boolean;
  }
  const chochinAnchors: ChochinAnchor[] = [];
  const lanternStrings: ReadonlyArray<[number, number, number, number]> = [
    [-2.35, -3.8, 2.35, -3.8], // Main Ave North
    [-2.35, 7.4, 2.35, 7.4], // Main Ave South
    [-5.6, 0.55, -5.6, 4.45], // North Cross West
    [5.6, 0.55, 5.6, 4.45], // North Cross East
  ];
  for (let s = 0; s < lanternStrings.length; s++) {
    const [x0, z0, x1, z1] = lanternStrings[s];
    propCount += 1;
    // Wooden support poles at both ends (raised +0.85m so hanging lanterns frame high above character & plaza!)
    for (const [px, pz] of [
      [x0, z0],
      [x1, z1],
    ]) {
      staticVox.cyl(px, 0, 0.24, pz, 0.14, KYOTO.stoneDark, 6, 0.11);
      staticVox.cyl(px, 0.22, 4.9, pz, 0.08, KYOTO.woodDark, 6, 0.065);
      staticVox.box(px, 4.93, pz, 0.16, 0.08, 0.16, KYOTO.charred);
      addBoxCollider(px - 0.18, px + 0.18, pz - 0.18, pz + 0.18);
    }
    // Draped catenary wire in 8 crisp segments (clear above head height ~4.3m..4.77m)
    const dx = x1 - x0;
    const dz = z1 - z0;
    const spanLen = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const cableSegs = 8;
    for (let k = 0; k < cableSegs; k++) {
      const u0 = k / cableSegs;
      const u1 = (k + 1) / cableSegs;
      const um = (u0 + u1) * 0.5;
      const sag = (u: number) => 4.77 - 4 * 0.48 * u * (1 - u);
      const y0 = sag(u0);
      const y1 = sag(u1);
      const pitch = Math.atan2(y0 - y1, spanLen / cableSegs);
      staticVox.boxRot(
        x0 + dx * um,
        (y0 + y1) * 0.5,
        z0 + dz * um,
        0.035,
        0.035,
        spanLen / cableSegs + 0.04,
        KYOTO.charred,
        pitch,
        angle,
        0,
      );
    }
    // 6 Alternating Glowing Vermilion & Cream Chochin Lanterns hanging along cable (~4.05m..4.45m)
    for (let l = 0; l < 6; l++) {
      const u = (l + 0.85) / 6.7;
      const ly = 4.77 - 4 * 0.48 * u * (1 - u) - 0.24;
      chochinAnchors.push({
        x: x0 + dx * u,
        y: ly,
        z: z0 + dz * u,
        phase: s * 1.4 + l * 0.85,
        isRed: (l + s) % 2 === 0,
      });
    }
    // Soft warm glow pool under each lantern string crossing
    poolSpecs.push({ x: (x0 + x1) * 0.5, z: (z0 + z1) * 0.5, r: 2.4 });
  }

  // Build 1 InstancedMesh for all 24 swaying overhead Chochin lanterns (1 draw call!)
  const chochinVox = new VoxelBuilder();
  chochinVox.cyl(0, 0.16, 0.22, 0, 0.09, '#3A282E', 7); // top cap
  chochinVox.cyl(0, -0.15, 0.16, 0, 0.155, '#FFFFFF', 8, 0.155); // glowing paper drum
  chochinVox.cyl(0, -0.21, -0.15, 0, 0.09, '#3A282E', 7); // bottom cap
  const chochinGeo = chochinVox.geometry();
  ownedGeos.push(chochinGeo);
  const chochinMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
    vertexColors: true,
    toneMapped: false,
  });
  ownedMats.push(chochinMat);
  const chochinInst = new THREE.InstancedMesh(chochinGeo, chochinMat, chochinAnchors.length);
  chochinInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chochinInst.raycast = () => {};
  for (let i = 0; i < chochinAnchors.length; i++) {
    tmpColor.set(chochinAnchors[i].isRed ? '#FF6B54' : '#FFE8A6');
    chochinInst.setColorAt(i, tmpColor);
  }
  if (chochinInst.instanceColor) chochinInst.instanceColor.needsUpdate = true;
  group.add(chochinInst);
  lanternGlowMeshes.push(chochinInst);

  // ==========================================================================
  // 7. LUSH FLORA, 14 STONE LANTERNS, 6 BENCHES, FENCES & WILDLIFE
  // ==========================================================================
  // 7a. 16 Multi-Tiered Pink Sakura Cherry Blossom Trees (NONE blocking spawn camera!)
  const sakuraSpecs: ReadonlyArray<[number, number, number, number]> = [
    [-14.6, -10.8, 1.18, 0.3],
    [-10.8, -11.4, 1.14, 1.2],
    [-8.0, -7.8, 1.02, 2.1],
    [-4.8, -4.4, 0.94, 0.8],
    [4.8, -4.4, 0.96, 1.9],
    [8.2, -7.8, 1.04, 2.7],
    [11.2, -11.2, 1.16, 0.5],
    [14.8, -10.6, 1.2, 1.6],
    [-15.0, -3.2, 1.12, 2.4],
    [15.0, -3.2, 1.14, 0.9],
    [-15.2, 8.2, 1.1, 1.7],
    [15.2, 8.2, 1.12, 2.9],
    [-8.8, 14.5, 1.06, 0.4],
    [-11.8, 14.7, 1.15, 1.5],
    [8.4, 14.5, 1.04, 2.2],
    [11.2, 14.8, 1.14, 0.7],
  ];
  for (let i = 0; i < sakuraSpecs.length; i++) {
    const [tx, tz, sc, rot] = sakuraSpecs[i];
    staticVox.cyl(tx, 0, 1.92 * sc, tz, 0.25 * sc, KYOTO.woodDark, 7, 0.16 * sc);
    // Exposed sculptural tree roots
    for (let r = 0; r < 3; r++) {
      const ra = rot + r * 2.1;
      staticVox.boxRot(
        tx + Math.cos(ra) * 0.28 * sc,
        0.12 * sc,
        tz + Math.sin(ra) * 0.28 * sc,
        0.16 * sc,
        0.2 * sc,
        0.44 * sc,
        KYOTO.woodDark,
        0.35,
        ra,
        0,
      );
    }
    // Spreading upper branches
    staticVox.boxRot(tx + 0.34 * sc, 1.7 * sc, tz, 0.14 * sc, 0.78 * sc, 0.14 * sc, KYOTO.woodDark, 0, rot, -0.58);
    staticVox.boxRot(tx - 0.3 * sc, 1.6 * sc, tz + 0.12 * sc, 0.13 * sc, 0.7 * sc, 0.13 * sc, KYOTO.woodDark, 0.2, rot, 0.52);
    addBoxCollider(tx - 0.34 * sc, tx + 0.34 * sc, tz - 0.34 * sc, tz + 0.34 * sc);
    shadowSpecs.push({ x: tx, z: tz, rx: 1.42 * sc, rz: 1.32 * sc });
    propCount += 1;
  }

  // Swaying Multi-Tiered Sakura Canopies (1 InstancedMesh + 1 Outline = 2 draw calls!)
  const sakuraCrownVox = new VoxelBuilder();
  sakuraCrownVox.box(0, 0, 0, 2.15, 1.12, 2.02, KYOTO.sakura);
  sakuraCrownVox.box(0.58, 0.36, 0.26, 1.34, 0.86, 1.28, KYOTO.sakuraLight);
  sakuraCrownVox.box(-0.64, 0.24, -0.24, 1.3, 0.84, 1.32, KYOTO.sakuraDeep);
  sakuraCrownVox.box(0.06, 0.74, -0.05, 1.38, 0.66, 1.3, KYOTO.sakuraLight);
  sakuraCrownVox.box(0.24, -0.34, 0.48, 0.92, 0.54, 0.88, KYOTO.sakuraDeep);
  sakuraCrownVox.box(-0.42, -0.28, 0.42, 0.82, 0.48, 0.82, KYOTO.sakura);
  const sakuraCrownGeo = sakuraCrownVox.geometry();
  ownedGeos.push(sakuraCrownGeo);
  const sakuraCanopyInst = new THREE.InstancedMesh(sakuraCrownGeo, kit.vertexToonMat, sakuraSpecs.length);
  sakuraCanopyInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sakuraCanopyInst.raycast = () => {};
  group.add(sakuraCanopyInst);
  kit.addOutline(sakuraCanopyInst, 1.45);

  // 7b. 3 Crimson Japanese Maple (Momiji) Trees + 3 Sculpted Pine (Matsu) Trees
  const mapleSpecs: ReadonlyArray<[number, number, number]> = [
    [7.2, -11.95, 1.06],
    [-6.8, -2.8, 0.92],
    [-15.2, -0.4, 1.08],
  ];
  for (let i = 0; i < mapleSpecs.length; i++) {
    const [mx, mz, sc] = mapleSpecs[i];
    staticVox.cyl(mx, 0, 1.75 * sc, mz, 0.2 * sc, '#4E3129', 7, 0.13 * sc);
    staticVox.boxRot(mx + 0.26 * sc, 1.55 * sc, mz, 0.11 * sc, 0.65 * sc, 0.11 * sc, '#4E3129', 0, 0, -0.5);
    staticVox.box(mx, 2.28 * sc, mz, 1.92 * sc, 0.88 * sc, 1.82 * sc, '#C93B32', i * 0.7);
    staticVox.box(mx + 0.48 * sc, 2.58 * sc, mz + 0.22 * sc, 1.18 * sc, 0.64 * sc, 1.12 * sc, '#E55A3E', i * 0.4);
    staticVox.box(mx - 0.5 * sc, 2.48 * sc, mz - 0.18 * sc, 1.12 * sc, 0.62 * sc, 1.15 * sc, '#9E2623', i * 0.9);
    staticVox.box(mx, 2.9 * sc, mz, 1.15 * sc, 0.52 * sc, 1.1 * sc, '#EA724B', i * 0.3);
    addBoxCollider(mx - 0.3 * sc, mx + 0.3 * sc, mz - 0.3 * sc, mz + 0.3 * sc);
    shadowSpecs.push({ x: mx, z: mz, rx: 1.25 * sc, rz: 1.18 * sc });
    propCount += 1;
  }

  const pineSpecs: ReadonlyArray<[number, number, number]> = [
    [-4.0, -12.15, 1.1],
    [4.0, -12.15, 1.1],
    [15.2, -0.4, 1.06],
  ];
  for (let i = 0; i < pineSpecs.length; i++) {
    const [px, pz, sc] = pineSpecs[i];
    staticVox.cyl(px, 0, 2.35 * sc, pz, 0.23 * sc, '#523828', 7, 0.14 * sc);
    // Cloud-pruned horizontal Japanese black pine needle pads
    staticVox.box(px - 0.52 * sc, 1.52 * sc, pz + 0.22 * sc, 1.28 * sc, 0.42 * sc, 1.18 * sc, '#2B6449', 0.3);
    staticVox.box(px + 0.54 * sc, 1.88 * sc, pz - 0.18 * sc, 1.32 * sc, 0.42 * sc, 1.2 * sc, '#387E5B', -0.4);
    staticVox.box(px - 0.24 * sc, 2.34 * sc, pz - 0.12 * sc, 1.44 * sc, 0.46 * sc, 1.32 * sc, '#21523C', 0.2);
    staticVox.box(px + 0.08 * sc, 2.74 * sc, pz, 1.08 * sc, 0.4 * sc, 1.02 * sc, '#418E68', 0.5);
    addBoxCollider(px - 0.32 * sc, px + 0.32 * sc, pz - 0.32 * sc, pz + 0.32 * sc);
    shadowSpecs.push({ x: px, z: pz, rx: 1.22 * sc, rz: 1.15 * sc });
    propCount += 1;
  }

  // 7c. 28 Blooming Hydrangea (Ajisai) & Azalea Bushes
  const bushSpecs: ReadonlyArray<[number, number, number, 'hydrangea' | 'azalea']> = [
    [-2.5, -12.7, 0.92, 'hydrangea'],
    [0.0, -12.75, 0.88, 'azalea'],
    [2.5, -12.7, 0.92, 'hydrangea'],
    [-8.2, -5.85, 0.86, 'azalea'],
    [-10.6, -6.0, 0.96, 'hydrangea'],
    [-12.8, -5.9, 0.88, 'azalea'],
    [-13.95, -4.4, 0.82, 'hydrangea'],
    [-13.95, -2.0, 0.84, 'azalea'],
    [8.2, -5.85, 0.86, 'hydrangea'],
    [10.6, -6.0, 0.96, 'azalea'],
    [12.8, -5.9, 0.88, 'hydrangea'],
    [13.95, -4.4, 0.82, 'azalea'],
    [13.95, -2.0, 0.84, 'hydrangea'],
    [-6.8, -4.25, 0.9, 'hydrangea'],
    [-3.2, -4.5, 0.82, 'azalea'],
    [3.2, -4.5, 0.82, 'hydrangea'],
    [6.8, -4.25, 0.9, 'azalea'],
    [-13.6, 7.6, 0.82, 'hydrangea'],
    [-13.6, 8.6, 0.84, 'azalea'],
    [13.6, 7.6, 0.82, 'azalea'],
    [13.6, 8.6, 0.84, 'hydrangea'],
    [-6.8, 5.05, 0.86, 'azalea'],
    [-4.0, 5.05, 0.84, 'hydrangea'],
    [4.0, 5.05, 0.84, 'azalea'],
    [6.8, 5.05, 0.86, 'hydrangea'],
    [-15.5, 14.5, 0.92, 'hydrangea'],
    [-5.0, 14.9, 0.88, 'azalea'],
    [5.6, 14.9, 0.88, 'hydrangea'],
  ];
  for (let i = 0; i < bushSpecs.length; i++) {
    const [bx, bz, s, kind] = bushSpecs[i];
    const leafCol = kind === 'hydrangea' ? '#367550' : '#2F6C48';
    const leafLight = kind === 'hydrangea' ? '#498F62' : '#40865A';
    const bloomA = kind === 'hydrangea' ? '#8CA8E8' : '#F27D99';
    const bloomB = kind === 'hydrangea' ? '#B296E6' : '#F8B0C2';
    staticVox.box(bx, 0.34 * s, bz, 0.94 * s, 0.66 * s, 0.88 * s, leafCol, i * 0.4);
    staticVox.box(bx + 0.16 * s, 0.56 * s, bz - 0.1 * s, 0.68 * s, 0.46 * s, 0.66 * s, leafLight, i * 0.7);
    // Crisp flower blossom clusters crowning the bush
    for (let f = 0; f < 4; f++) {
      const ang = i + f * 1.57;
      staticVox.box(
        bx + Math.cos(ang) * 0.28 * s,
        (0.58 + (f % 2) * 0.16) * s,
        bz + Math.sin(ang) * 0.26 * s,
        0.24 * s,
        0.2 * s,
        0.24 * s,
        f % 2 === 0 ? bloomA : bloomB,
        ang,
      );
    }
    shadowSpecs.push({ x: bx, z: bz, rx: 0.55 * s, rz: 0.52 * s });
    propCount += 1;
  }

  // 7d. 12 Stone-Edged Raised Flower Beds
  const flowerBedSpecs: ReadonlyArray<[number, number, number, number, string, string]> = [
    [-5.6, -2.5, 1.5, 0.72, '#F59AB7', '#B296E6'],
    [5.6, -2.5, 1.5, 0.72, '#8CA8E8', '#F4CA5E'],
    [-2.7, -1.6, 0.72, 1.45, '#F27D99', '#FFE099'],
    [2.7, -1.6, 0.72, 1.45, '#8EB4EC', '#F6A5C0'],
    [-8.3, -0.3, 1.0, 0.64, '#F497B6', '#F4CA5E'],
    [8.3, -0.3, 1.0, 0.64, '#88B4EB', '#F5B8C9'],
    [-12.9, -0.3, 1.0, 0.64, '#B598E6', '#F5A5BE'],
    [12.9, -0.3, 1.0, 0.64, '#F5A86E', '#F4D472'],
    [-7.2, 8.85, 0.78, 1.18, '#F27D99', '#8EAEEB'],
    [4.4, 9.2, 1.32, 0.66, '#F4CA5E', '#F59AB7'],
    [-9.9, 13.75, 1.62, 0.68, '#B296E6', '#F6B2C7'],
    [9.9, 13.75, 1.62, 0.68, '#8CA8E8', '#F28DA8'],
  ];
  for (let i = 0; i < flowerBedSpecs.length; i++) {
    const [fx, fz, fw, fd, c1, c2] = flowerBedSpecs[i];
    staticVox.box(fx, 0.14, fz, fw, 0.28, fd, KYOTO.stoneLight);
    staticVox.box(fx, 0.22, fz, fw - 0.18, 0.16, fd - 0.18, '#5E4230'); // rich soil
    const colsX = Math.max(2, Math.round(fw / 0.38));
    const colsZ = Math.max(2, Math.round(fd / 0.38));
    for (let ix = 0; ix < colsX; ix++) {
      for (let iz = 0; iz < colsZ; iz++) {
        const px = fx - (fw - 0.36) * 0.5 + (colsX > 1 ? (ix / (colsX - 1)) * (fw - 0.36) : 0);
        const pz = fz - (fd - 0.36) * 0.5 + (colsZ > 1 ? (iz / (colsZ - 1)) * (fd - 0.36) : 0);
        staticVox.box(px, 0.36, pz, 0.2, 0.18, 0.2, '#3E8255', ix + iz);
        staticVox.box(px, 0.48, pz, 0.15, 0.12, 0.15, (ix + iz) % 2 === 0 ? c1 : c2, ix * 0.6);
      }
    }
    addBoxCollider(fx - fw * 0.5 - 0.05, fx + fw * 0.5 + 0.05, fz - fd * 0.5 - 0.05, fz + fd * 0.5 + 0.05);
    propCount += 1;
  }

  // 7e. 14 Glowing Stone Toro Lanterns (avoiding Main Ave x = ±2.15!)
  const toroPositions: ReadonlyArray<[number, number]> = [
    [-3.58, -6.2],
    [-7.2, -6.2],
    [3.62, -11.75],
    [7.32, -5.95],
    [-3.7, 0.55],
    [3.7, 0.55],
    [-3.7, 4.45],
    [3.7, 4.45],
    [-7.2, 4.6],
    [7.2, 4.6],
    [-3.1, 9.5],
    [3.1, 9.5],
    [-5.2, 13.55],
    [5.8, 13.55],
  ];
  for (const [lx, lz] of toroPositions) {
    addStoneToro(lx, lz, false, true);
  }

  // 7f. 6 Wooden Park Benches facing the avenues & gardens
  const addBench = (bx: number, bz: number, yaw: number) => {
    addRotatedBox(staticVox, bx, bz, yaw, 0, 0.38, 0, 1.24, 0.08, 0.44, KYOTO.woodLight); // seat
    addRotatedBox(staticVox, bx, bz, yaw, 0, 0.62, -0.18, 1.24, 0.28, 0.07, KYOTO.wood); // backrest
    addRotatedBox(staticVox, bx, bz, yaw, -0.48, 0.2, 0, 0.1, 0.38, 0.4, KYOTO.charred); // leg L
    addRotatedBox(staticVox, bx, bz, yaw, 0.48, 0.2, 0, 0.1, 0.38, 0.4, KYOTO.charred); // leg R
    addRotatedBox(staticVox, bx, bz, yaw, -0.58, 0.5, 0, 0.07, 0.07, 0.42, KYOTO.woodDark); // armrest L
    addRotatedBox(staticVox, bx, bz, yaw, 0.58, 0.5, 0, 0.07, 0.07, 0.42, KYOTO.woodDark); // armrest R
    const hw = Math.abs(Math.cos(yaw)) * 0.65 + Math.abs(Math.sin(yaw)) * 0.28;
    const hd = Math.abs(Math.sin(yaw)) * 0.65 + Math.abs(Math.cos(yaw)) * 0.28;
    addBoxCollider(bx - hw, bx + hw, bz - hd, bz + hd);
    shadowSpecs.push({ x: bx, z: bz, rx: hw + 0.12, rz: hd + 0.12 });
    propCount += 1;
  };
  addBench(-6.8, 0.38, 0); // North Cross West facing +Z
  addBench(5.6, 0.38, 0); // North Cross East facing +Z
  addBench(-5.6, -5.2, Math.PI); // Facing Bamboo Garden (-Z)
  addBench(5.6, -5.2, Math.PI); // Facing Koi Pond (-Z)
  addBench(-3.05, 6.8, Math.PI / 2); // Facing Main Ave West (+X)
  addBench(7.1, 13.85, Math.PI); // South Promenade facing South Cross (-Z)

  // 7g. Low Traditional Cedar-and-Stone Perimeter Fences framing the Village
  const addFenceRun = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    // Low stone curb base
    staticVox.box(cx, 0.12, cz, 0.26, 0.24, len, KYOTO.stoneDark, angle);
    // Cedar rail slats
    staticVox.box(cx, 0.46, cz, 0.1, 0.1, len, KYOTO.wood, angle);
    staticVox.box(cx, 0.74, cz, 0.11, 0.11, len, KYOTO.woodLight, angle);
    // Timber posts with charred caps
    const posts = Math.max(2, Math.round(len / 2.2));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      staticVox.box(px, 0.48, pz, 0.18, 0.88, 0.18, KYOTO.woodDark);
      staticVox.box(px, 0.94, pz, 0.22, 0.08, 0.22, KYOTO.charred);
    }
    propCount += 1;
  };
  // North boundary (leaving center vista behind Exam Hall low & open)
  addFenceRun(-16.2, -12.9, -4.4, -12.9);
  addFenceRun(4.4, -12.9, 16.2, -12.9);
  // West boundary (clean openings at North Cross z[1..4] and South Cross z[10..13])
  addFenceRun(-16.2, -12.9, -16.2, 0.6);
  addFenceRun(-16.2, 4.4, -16.2, 9.6);
  addFenceRun(-16.2, 13.3, -16.2, 15.6);
  // East boundary (clean openings at North & South Cross)
  addFenceRun(16.2, -12.9, 16.2, 0.6);
  addFenceRun(16.2, 4.4, 16.2, 9.6);
  addFenceRun(16.2, 13.3, 16.2, 15.6);
  // South boundary flanking the Southern Ceremonial Gate Pillars
  addFenceRun(-16.2, 15.6, -3.9, 15.6);
  addFenceRun(3.9, 15.6, 16.2, 15.6);

  // 7g-bis. Lush Southern Meadow Garden (z = 16.6 .. 22.8) so mobile portrait bottom third is rich & scenic!
  const southShrubs: ReadonlyArray<[number, number, string, number]> = [
    [-4.6, 17.4, '#8A9BF0', 1.05],
    [-6.2, 18.1, '#E67A98', 1.15],
    [-2.9, 18.8, '#80B6EE', 0.95],
    [4.6, 17.4, '#E67A98', 1.05],
    [6.2, 18.1, '#B488E8', 1.15],
    [2.9, 18.8, '#7DB8E8', 0.95],
    [-4.2, 20.6, '#EC89A5', 1.2],
    [4.2, 20.6, '#8A9BF0', 1.2],
    [-8.4, 17.6, '#9B8AE8', 1.1],
    [8.4, 17.6, '#E67A98', 1.1],
  ];
  for (let i = 0; i < southShrubs.length; i++) {
    const [bx, bz, bloom, sc] = southShrubs[i];
    propCount += 1;
    staticVox.box(bx, 0.24 * sc, bz, 0.82 * sc, 0.48 * sc, 0.78 * sc, jitter('#356648', 0.08, 900 + i));
    staticVox.box(bx + 0.14 * sc, 0.48 * sc, bz + 0.08 * sc, 0.24 * sc, 0.2 * sc, 0.24 * sc, bloom);
    staticVox.box(bx - 0.18 * sc, 0.44 * sc, bz - 0.1 * sc, 0.22 * sc, 0.18 * sc, 0.22 * sc, bloom);
    shadowSpecs.push({ x: bx, z: bz, rx: 0.55 * sc, rz: 0.52 * sc });
  }
  // Flanking Southern Sakura & Autumn Maple Trees + Stone Approach Lanterns
  const southTrees: ReadonlyArray<[number, number, string, string, number]> = [
    [-5.8, 19.6, '#F5ACC1', '#FAD0DC', 1.05],
    [5.8, 19.6, '#F5ACC1', '#FAD0DC', 1.05],
    [-9.2, 20.2, '#D95338', '#EE7B4A', 0.98],
    [9.2, 20.2, '#D95338', '#EE7B4A', 0.98],
    [-3.6, 22.0, '#F5ACC1', '#FFE0EC', 1.12],
    [3.6, 22.0, '#F5ACC1', '#FFE0EC', 1.12],
  ];
  for (let i = 0; i < southTrees.length; i++) {
    const [tx, tz, cMain, cHi, sc] = southTrees[i];
    propCount += 1;
    staticVox.cyl(tx, 0, 2.0 * sc, tz, 0.2 * sc, KYOTO.woodDark, 6, 0.14 * sc);
    staticVox.box(tx, 2.35 * sc, tz, 2.15 * sc, 1.05 * sc, 1.95 * sc, cMain);
    staticVox.box(tx - 0.28 * sc, 2.85 * sc, tz + 0.15 * sc, 1.42 * sc, 0.72 * sc, 1.38 * sc, cHi);
    staticVox.box(tx + 0.34 * sc, 2.55 * sc, tz - 0.22 * sc, 1.22 * sc, 0.65 * sc, 1.18 * sc, cMain);
    shadowSpecs.push({ x: tx, z: tz, rx: 1.25 * sc, rz: 1.15 * sc });
  }
  // Pair of warm southern approach stone toro lanterns + mossy boulders
  for (const sx of [-2.45, 2.45]) {
    propCount += 1;
    const lz = 18.9;
    staticVox.cyl(sx, 0, 0.24, lz, 0.32, KYOTO.stoneDark, 6, 0.24);
    staticVox.cyl(sx, 0.24, 0.84, lz, 0.12, KYOTO.stone, 6, 0.1);
    staticVox.cyl(sx, 0.84, 0.98, lz, 0.28, KYOTO.stoneLight, 6, 0.2);
    glowVox.box(sx, 1.12, lz, 0.2, 0.24, 0.2, '#FFE090');
    staticVox.cyl(sx, 1.24, 1.5, lz, 0.44, KYOTO.roof, 6, 0.1);
    poolSpecs.push({ x: sx, z: lz, r: 1.8 });
    shadowSpecs.push({ x: sx, z: lz, rx: 0.45, rz: 0.45 });
  }
  for (const [rx, rz, sc] of [[-3.3, 17.2, 0.52], [3.3, 17.2, 0.48], [-5.2, 21.4, 0.6], [5.2, 21.4, 0.55]]) {
    propCount += 1;
    staticVox.box(rx, 0.18 * sc, rz, 0.85 * sc, 0.42 * sc, 0.72 * sc, KYOTO.stone);
    staticVox.box(rx + 0.1 * sc, 0.36 * sc, rz, 0.48 * sc, 0.2 * sc, 0.46 * sc, '#4D7D58');
  }

  // ==========================================================================
  // Finalize Merged Static Props Mesh (1 Mesh + 1 Outline = 2 draw calls!)
  // ==========================================================================
  const staticPropsMesh = staticVox.mesh(kit, { outline: true, px: 1.45 });
  ownedGeos.push(staticPropsMesh.geometry);
  staticPropsMesh.raycast = () => {};
  group.add(staticPropsMesh);

  // Finalize Merged Lantern/Vending Glow Cores (1 draw call!)
  const glowGeo = glowVox.geometry();
  ownedGeos.push(glowGeo);
  const staticGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
    vertexColors: true,
    toneMapped: false,
  });
  ownedMats.push(staticGlowMat);
  const staticGlowMesh = new THREE.Mesh(glowGeo, staticGlowMat);
  staticGlowMesh.raycast = () => {};
  group.add(staticGlowMesh);
  lanternGlowMeshes.push(staticGlowMesh);

  // ==========================================================================
  // Soft Additive Warm Ground Glow Pools (1 InstancedMesh = 1 draw call!)
  // ==========================================================================
  const poolTex = createWarmPoolTexture();
  ownedTex.push(poolTex);
  const poolGeo = new THREE.PlaneGeometry(1, 1);
  poolGeo.rotateX(-Math.PI / 2);
  ownedGeos.push(poolGeo);
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    color: new THREE.Color('#FFD288'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  ownedMats.push(poolMat);
  const lanternPoolInst = new THREE.InstancedMesh(poolGeo, poolMat, poolSpecs.length);
  lanternPoolInst.renderOrder = 1;
  lanternPoolInst.raycast = () => {};
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  for (let i = 0; i < poolSpecs.length; i++) {
    const ps = poolSpecs[i];
    _m.makeScale(ps.r * 2, 1, ps.r * 2).setPosition(ps.x, 0.054, ps.z);
    lanternPoolInst.setMatrixAt(i, _m);
  }
  lanternPoolInst.instanceMatrix.needsUpdate = true;
  group.add(lanternPoolInst);
  lanternPoolMeshes.push(lanternPoolInst);

  // ==========================================================================
  // 7h. 6 Fluttering Animated Pastel Butterflies (1 InstancedMesh = 1 draw call!)
  // ==========================================================================
  const bflyVox = new VoxelBuilder();
  bflyVox.box(0, 0, 0, 0.03, 0.03, 0.11, '#2D2430'); // tiny dark body
  bflyVox.boxRot(0.085, 0.035, 0.01, 0.13, 0.015, 0.12, '#FFFFFF', 0, 0, 0.35); // right wing
  bflyVox.boxRot(-0.085, 0.035, 0.01, 0.13, 0.015, 0.12, '#FFFFFF', 0, 0, -0.35); // left wing
  const bflyGeo = bflyVox.geometry();
  ownedGeos.push(bflyGeo);
  const bflyCols = ['#FFB5CC', '#FCE588', '#A5D8FF', '#D4B5FF', '#FFC7A3', '#F9A8C9'];
  const bflyInst = new THREE.InstancedMesh(bflyGeo, kit.vertexToonMat, bflyCols.length);
  bflyInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bflyInst.raycast = () => {};
  for (let i = 0; i < bflyCols.length; i++) {
    tmpColor.set(bflyCols[i]);
    bflyInst.setColorAt(i, tmpColor);
  }
  if (bflyInst.instanceColor) bflyInst.instanceColor.needsUpdate = true;
  group.add(bflyInst);
  propCount += bflyCols.length;

  const bflyCenters: ReadonlyArray<[number, number, number, number]> = [
    [-5.6, -2.5, 1.3, 0.95],
    [5.6, -2.5, 1.35, 1.1],
    [5.4, -7.8, 1.6, 1.25],
    [-5.4, -6.9, 1.25, 1.05],
    [-9.8, 13.7, 1.15, 0.9],
    [9.8, 13.7, 1.15, 1.0],
  ];

  // ==========================================================================
  // 7i. 5 Animated Blocky Road Sparrows (Maya birds.js hop/peck/startle!)
  // ==========================================================================
  const sparrowVox = new VoxelBuilder();
  sparrowVox.box(0, 0.11, 0, 0.13, 0.12, 0.18, '#B8845A'); // plump brown body
  sparrowVox.box(0, 0.08, 0.02, 0.11, 0.07, 0.14, '#F4EAD8'); // cream belly
  sparrowVox.box(0, 0.18, 0.08, 0.11, 0.1, 0.11, '#7D4E32'); // chestnut cap
  sparrowVox.box(0, 0.16, 0.15, 0.04, 0.035, 0.06, '#E8A842'); // golden beak
  sparrowVox.box(0.075, 0.12, -0.01, 0.03, 0.07, 0.13, '#8F603E'); // wing L
  sparrowVox.box(-0.075, 0.12, -0.01, 0.03, 0.07, 0.13, '#8F603E'); // wing R
  sparrowVox.boxRot(0, 0.12, -0.12, 0.07, 0.03, 0.1, '#6C452C', 0.35, 0, 0); // perked tail
  const sparrowGeo = sparrowVox.geometry();
  ownedGeos.push(sparrowGeo);
  const sparrowStarts: ReadonlyArray<[number, number]> = [
    [-2.3, 1.4],
    [2.1, 3.6],
    [-1.2, 4.7],
    [4.4, 2.5],
    [-4.4, 2.8],
  ];
  const sparrowInst = new THREE.InstancedMesh(sparrowGeo, kit.vertexToonMat, sparrowStarts.length);
  sparrowInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparrowInst.raycast = () => {};
  group.add(sparrowInst);
  propCount += sparrowStarts.length;

  interface SparrowState {
    x: number;
    y: number;
    z: number;
    yaw: number;
    mode: 'peck' | 'hop' | 'fly';
    timer: number;
    hopOriginX: number;
    hopOriginZ: number;
    targetX: number;
    targetZ: number;
    flyElapsed: number;
    flyDuration: number;
    flyPeakH: number;
    seed: number;
  }
  const sparrows: SparrowState[] = sparrowStarts.map(([sx, sz], idx) => ({
    x: sx,
    y: 0,
    z: sz,
    yaw: idx * 1.35,
    mode: idx % 2 === 0 ? 'peck' : 'hop',
    timer: 0.7 + idx * 0.45,
    hopOriginX: sx,
    hopOriginZ: sz,
    targetX: sx,
    targetZ: sz,
    flyElapsed: 0,
    flyDuration: 1.25,
    flyPeakH: 1.7,
    seed: idx * 31.7 + 3.1,
  }));

  // ==========================================================================
  // Batched Contact Blob Shadows (1 InstancedMesh = 1 draw call!)
  // ==========================================================================
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  ownedGeos.push(shadowGeo);
  const propShadowInst = new THREE.InstancedMesh(shadowGeo, kit.blobMat, shadowSpecs.length);
  propShadowInst.renderOrder = -1;
  propShadowInst.raycast = () => {};
  for (let i = 0; i < shadowSpecs.length; i++) {
    const ss = shadowSpecs[i];
    _m.makeScale(ss.rx * 2, 1, ss.rz * 2).setPosition(ss.x, 0.014, ss.z);
    propShadowInst.setMatrixAt(i, _m);
  }
  propShadowInst.instanceMatrix.needsUpdate = true;
  group.add(propShadowInst);

  // Helper to update sakura canopy matrices immediately on frame 0
  const updateSakuraCanopies = (t: number) => {
    for (let i = 0; i < sakuraSpecs.length; i++) {
      const [tx, tz, sc, rot] = sakuraSpecs[i];
      const swayX = Math.sin(t * 1.15 + i * 0.9) * 0.04;
      const swayZ = Math.cos(t * 0.92 + i * 1.3) * 0.032;
      _e.set(swayZ, rot + Math.sin(t * 0.6 + i) * 0.025, swayX);
      _q.setFromEuler(_e);
      _p.set(tx, 2.25 * sc, tz);
      _s.setScalar(sc);
      _m.compose(_p, _q, _s);
      sakuraCanopyInst.setMatrixAt(i, _m);
    }
    sakuraCanopyInst.instanceMatrix.needsUpdate = true;
  };
  updateSakuraCanopies(0);

  const glowColorScratch = new THREE.Color();

  // ==========================================================================
  // Frame Update Loop (Zero Allocations!)
  // ==========================================================================
  const update = (dt: number, t: number, playerX: number, playerZ: number, lampFactor: number) => {
    const safeDt = Math.min(dt, 0.08);
    const clampedLamp = THREE.MathUtils.clamp(lampFactor, 0, 1);

    // 1. Koi pond water shimmer
    waterMat.uniforms.uTime.value = t;
    waterMat.uniforms.uLamp.value = clampedLamp;

    // 2. Bamboo grove subtle wind sway
    bambooGroveMesh.rotation.z = Math.sin(t * 1.05) * 0.028;
    bambooGroveMesh.rotation.x = Math.cos(t * 0.82 + 0.5) * 0.02;

    // 3. Swaying Sakura crowns
    updateSakuraCanopies(t);

    // 4. Shishi-odoshi bamboo rocker periodic fill-and-tip cycle (5.6s period)
    const cycle = (t % 5.6) / 5.6;
    let rockerAngle = -0.26;
    if (cycle < 0.78) {
      rockerAngle = -0.26 + (cycle / 0.78) * 0.14; // slowly fills with water
    } else if (cycle < 0.87) {
      const tip = (cycle - 0.78) / 0.09;
      rockerAngle = -0.12 + Math.sin(tip * Math.PI * 0.5) * 0.66; // tips forward cleanly!
    } else {
      const ret = (cycle - 0.87) / 0.13;
      rockerAngle = 0.54 - ret * 0.8 + Math.sin(ret * Math.PI * 2) * 0.05 * (1 - ret); // crisp clack-back!
    }
    rockerMesh.rotation.z = rockerAngle;

    // 5. Swimming Koi fish weaving under & around arched footbridge
    for (let i = 0; i < koiOrbits.length; i++) {
      const k = koiOrbits[i];
      const ang = t * k.speed + k.phase;
      const nextAng = ang + Math.sign(k.speed) * 0.04;
      const kx = k.cx + Math.sin(ang) * k.rx;
      const kz = k.cz + (k.figure8 ? Math.sin(ang * 2) * 0.5 : Math.cos(ang)) * k.rz;
      const nx = k.cx + Math.sin(nextAng) * k.rx;
      const nz = k.cz + (k.figure8 ? Math.sin(nextAng * 2) * 0.5 : Math.cos(nextAng)) * k.rz;
      const yaw = Math.atan2(nx - kx, nz - kz) + Math.sin(t * 7.2 + i * 2.1) * 0.12;
      _e.set(0, yaw, 0);
      _q.setFromEuler(_e);
      _p.set(kx, 0.055 + Math.sin(t * 2.2 + i) * 0.012, kz);
      _s.setScalar(k.scale);
      _m.compose(_p, _q, _s);
      koiInst.setMatrixAt(i, _m);
    }
    koiInst.instanceMatrix.needsUpdate = true;

    // 6. Lantern Glow Intensity & Ground Warm Pools (soft paper in day -> radiant glow at evening/night!)
    const lanternBright = 0.66 + clampedLamp * 0.34;
    glowColorScratch.setRGB(lanternBright, lanternBright * (0.95 + clampedLamp * 0.05), lanternBright * (0.86 + clampedLamp * 0.08));
    staticGlowMat.color.copy(glowColorScratch);
    chochinMat.color.copy(glowColorScratch);

    const poolAlpha = clampedLamp * 0.6 * (0.94 + Math.sin(t * 2.3) * 0.06);
    poolMat.opacity = poolAlpha;
    lanternPoolInst.visible = clampedLamp > 0.02;

    // 7. Swaying 24 Overhead Chochin Lanterns
    for (let i = 0; i < chochinAnchors.length; i++) {
      const a = chochinAnchors[i];
      const swayZ = Math.sin(t * 1.65 + a.phase) * 0.11;
      const swayX = Math.cos(t * 1.25 + a.phase * 1.3) * 0.07;
      _e.set(swayX, a.phase * 0.4, swayZ);
      _q.setFromEuler(_e);
      _p.set(a.x, a.y, a.z);
      _s.setScalar(1);
      _m.compose(_p, _q, _s);
      chochinInst.setMatrixAt(i, _m);
    }
    chochinInst.instanceMatrix.needsUpdate = true;

    // 8. Rising Ramen Steam Wisps
    for (let i = 0; i < steamCount; i++) {
      const bowl = ramenBowlCoords[i % 2];
      const u = ((t * 0.42 + i * 0.167) % 1 + 1) % 1;
      const sy = 1.28 + u * 0.82;
      const sx = bowl[0] + Math.sin(t * 2.2 + i * 1.7) * 0.09 * u;
      const sz = bowl[1] + Math.cos(t * 1.8 + i * 1.3) * 0.07 * u;
      const sc = Math.sin(u * Math.PI) * (0.65 + u * 0.6);
      _e.set(0, t * 0.5 + i, 0);
      _q.setFromEuler(_e);
      _p.set(sx, sy, sz);
      _s.set(sc, sc, sc);
      _m.compose(_p, _q, _s);
      steamInst.setMatrixAt(i, _m);
    }
    steamInst.instanceMatrix.needsUpdate = true;

    // 9. Fluttering Pastel Butterflies (dim/rest at deep night!)
    const bflyActive = clampedLamp < 0.85;
    bflyInst.visible = bflyActive;
    if (bflyActive) {
      for (let i = 0; i < bflyCenters.length; i++) {
        const [cx, cz, rad, baseH] = bflyCenters[i];
        const ang = t * (0.75 + (i % 3) * 0.18) + i * 1.4;
        const bx = cx + Math.cos(ang) * rad;
        const bz = cz + Math.sin(ang * 1.5) * rad * 0.72;
        const by = baseH + Math.sin(t * 3.1 + i * 2.0) * 0.24;
        const yaw = Math.atan2(-Math.sin(ang) * rad, Math.cos(ang * 1.5) * rad * 1.08);
        const flap = 0.45 + Math.abs(Math.sin(t * 15.5 + i * 1.7)) * 0.85;
        _e.set(0.12, yaw, Math.sin(t * 4 + i) * 0.16);
        _q.setFromEuler(_e);
        _p.set(bx, by, bz);
        _s.set(flap, 1, 1);
        _m.compose(_p, _q, _s);
        bflyInst.setMatrixAt(i, _m);
      }
      bflyInst.instanceMatrix.needsUpdate = true;
    }

    // 10. Hopping, Pecking & Startling Blocky Road Sparrows
    for (let i = 0; i < sparrows.length; i++) {
      const b = sparrows[i];
      const distPlayer = Math.hypot(playerX - b.x, playerZ - b.z);

      // Startle if player walks within 2.6m while sparrow is grounded!
      if (b.mode !== 'fly' && distPlayer < 2.6) {
        const awayX = b.x - playerX;
        const awayZ = b.z - playerZ;
        const baseAng = Math.atan2(awayZ, awayX);
        let pickedX = b.x;
        let pickedZ = b.z;
        let found = false;
        for (let attempt = 0; attempt < 8; attempt++) {
          const tryAng = baseAng + (attempt === 0 ? 0 : (attempt % 2 === 0 ? 1 : -1) * attempt * 0.42);
          const dist = 3.4 + ((b.seed + attempt * 1.3 + t) % 2.0);
          const tx = b.x + Math.cos(tryAng) * dist;
          const tz = b.z + Math.sin(tryAng) * dist;
          if (isSparrowLandingSafe(tx, tz)) {
            pickedX = tx;
            pickedZ = tz;
            found = true;
            break;
          }
        }
        if (!found) {
          pickedX = sparrowStarts[i][0];
          pickedZ = sparrowStarts[i][1];
        }
        b.mode = 'fly';
        b.hopOriginX = b.x;
        b.hopOriginZ = b.z;
        b.targetX = pickedX;
        b.targetZ = pickedZ;
        b.flyElapsed = 0;
        b.flyDuration = 1.15 + (i % 3) * 0.14;
        b.flyPeakH = 1.55 + (i % 3) * 0.25;
        b.yaw = Math.atan2(pickedX - b.x, pickedZ - b.z);
        if (onBirdStartle && t - lastChirpTime > 0.55) {
          lastChirpTime = t;
          onBirdStartle();
        }
      }

      let pitch = 0;
      let wingScaleX = 1;

      if (b.mode === 'fly') {
        b.flyElapsed += safeDt;
        const u = Math.min(1, b.flyElapsed / b.flyDuration);
        const ease = u * u * (3 - 2 * u);
        b.x = THREE.MathUtils.lerp(b.hopOriginX, b.targetX, ease);
        b.z = THREE.MathUtils.lerp(b.hopOriginZ, b.targetZ, ease);
        b.y = Math.sin(u * Math.PI) * b.flyPeakH;
        pitch = (0.5 - u) * 0.55;
        wingScaleX = 1.1 + Math.abs(Math.sin(t * 24 + i * 2.1)) * 0.72;
        if (u >= 1) {
          b.y = 0;
          b.mode = 'peck';
          b.timer = 1.2 + (i % 3) * 0.4;
        }
      } else if (b.mode === 'hop') {
        b.timer -= safeDt;
        const hopProgress = 1 - Math.max(0, b.timer) / 0.45;
        b.x = THREE.MathUtils.lerp(b.hopOriginX, b.targetX, THREE.MathUtils.clamp(hopProgress, 0, 1));
        b.z = THREE.MathUtils.lerp(b.hopOriginZ, b.targetZ, THREE.MathUtils.clamp(hopProgress, 0, 1));
        b.y = Math.sin(THREE.MathUtils.clamp(hopProgress, 0, 1) * Math.PI) * 0.13;
        if (b.timer <= 0) {
          b.x = b.targetX;
          b.z = b.targetZ;
          b.y = 0;
          b.mode = 'peck';
          b.timer = 1.1 + ((Math.sin(t + b.seed) * 0.5 + 0.5) * 1.4);
        }
      } else {
        // Pecking gently on cobblestones
        b.timer -= safeDt;
        b.y = 0;
        const peckWave = Math.sin(t * 9.5 + b.seed);
        pitch = peckWave > 0.55 ? (peckWave - 0.55) * 1.05 : 0;
        if (b.timer <= 0) {
          const hopAng = b.yaw + Math.sin(t * 1.7 + b.seed) * 1.4;
          const nx = b.x + Math.sin(hopAng) * 0.55;
          const nz = b.z + Math.cos(hopAng) * 0.55;
          if (isSparrowLandingSafe(nx, nz)) {
            b.hopOriginX = b.x;
            b.hopOriginZ = b.z;
            b.targetX = nx;
            b.targetZ = nz;
            b.yaw = hopAng;
            b.mode = 'hop';
            b.timer = 0.45;
          } else {
            b.yaw += 2.2;
            b.timer = 0.9;
          }
        }
      }

      _e.set(pitch, b.yaw, 0);
      _q.setFromEuler(_e);
      _p.set(b.x, b.y, b.z);
      _s.set(wingScaleX, 1, 1);
      _m.compose(_p, _q, _s);
      sparrowInst.setMatrixAt(i, _m);
    }
    sparrowInst.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    colliders,
    lanternGlowMeshes,
    lanternPoolMeshes,
    propCount,
    update,
    dispose() {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTex.forEach((tx) => tx.dispose());
    },
  };
}
