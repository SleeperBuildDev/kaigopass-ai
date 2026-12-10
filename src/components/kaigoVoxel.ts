import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type BuildingId = 'exam' | 'keigo' | 'vocab' | 'resume' | 'pro';

export interface BuildingSpec {
  id: BuildingId;
  x: number;
  z: number;
  padX: number;
  padZ: number;
  halfW: number;
  halfD: number;
  signY: number;
  signZOffset: number;
  accentHex: string;
  titleMy: string;
  titleEn: string;
  titleJp: string;
}

export const BUILDING_SPECS: readonly BuildingSpec[] = [
  {
    id: 'exam',
    x: 0,
    z: -9.8,
    padX: 0,
    padZ: -5.9,
    halfW: 3.1,
    halfD: 2.15,
    signY: 3.14,
    signZOffset: 2.74,
    accentHex: '#E5534B',
    titleMy: 'စာမေးပွဲခန်းမ',
    titleEn: 'Exam Hall',
    titleJp: '試験場',
  },
  {
    id: 'keigo',
    x: -10.6,
    z: -3.2,
    padX: -10.6,
    padZ: 0.4,
    halfW: 2.65,
    halfD: 2.05,
    signY: 3.04,
    signZOffset: 2.66,
    accentHex: '#F0B44C',
    titleMy: 'စကားပြောဒိုဂျို',
    titleEn: 'Keigo Dojo',
    titleJp: '敬語道場',
  },
  {
    id: 'vocab',
    x: 10.6,
    z: -3.2,
    padX: 10.6,
    padZ: 0.4,
    halfW: 2.65,
    halfD: 2.05,
    signY: 3.16,
    signZOffset: 2.44,
    accentHex: '#28C295',
    titleMy: 'ဝေါဟာရစာကြည့်တိုက်',
    titleEn: 'Kanji Library',
    titleJp: '漢字図書館',
  },
  {
    id: 'resume',
    x: -10.4,
    z: 6.6,
    padX: -10.4,
    padZ: 9.7,
    halfW: 2.5,
    halfD: 1.95,
    signY: 3.22,
    signZOffset: 2.56,
    accentHex: '#6CA6E8',
    titleMy: 'အလုပ်လျှောက်လွှာရုံး',
    titleEn: 'Career Office',
    titleJp: '履歴書工房',
  },
  {
    id: 'pro',
    x: 10.4,
    z: 6.6,
    padX: 10.4,
    padZ: 9.7,
    halfW: 2.5,
    halfD: 1.95,
    signY: 3.1,
    signZOffset: 2.6,
    accentHex: '#F0B44C',
    titleMy: 'KBZPay ဝင်ပေါက်',
    titleEn: 'Tokyo Ticket Gate',
    titleJp: 'ゲート',
  },
];

export const KYOTO = {
  outline: '#221926',
  plaster: '#EFE3CE',
  plasterWarm: '#E3D3B8',
  plasterShade: '#CBB99B',
  wood: '#A37046',
  woodLight: '#C58E5E',
  woodDark: '#634027',
  charred: '#302533',
  roof: '#353C56',
  roofDeep: '#272C42',
  vermilion: '#D84E45',
  vermilionDeep: '#9E2E29',
  jade: '#28C295',
  jadeDeep: '#198466',
  indigo: '#345084',
  indigoDeep: '#22365E',
  gold: '#F0B44C',
  goldDeep: '#B37B24',
  tatami: '#9BA86A',
  tatamiEdge: '#3C5440',
  shojiGlow: '#FFE6A4',
  shojiFrame: '#5A3A24',
  jadeGlow: '#6BF2C6',
  stone: '#6B6774',
  stoneLight: '#8B858E',
  stoneDark: '#474552',
  grass: '#2F4A44',
  grassDeep: '#243B37',
  bamboo: '#4E8F5B',
  bambooBright: '#6DB477',
  sakura: '#F5ACC1',
  sakuraLight: '#FAD0DC',
  sakuraDeep: '#DE85A2',
  // Student Trainee character colors
  skin: '#F4CCA9',
  blush: '#F19B8F',
  hair: '#221C22',
  hairShine: '#503932',
  jacketNavy: '#2A3958',
  jacketTrim: '#EFE4D0',
  scarf: '#DC4E46',
  scarfDark: '#A22E29',
  backpack: '#BD8652',
  backpackDark: '#885B32',
  trousers: '#313749',
  shoes: '#784E32',
} as const;

const _tmpColor = new THREE.Color();
const _unitBox = new THREE.BoxGeometry(1, 1, 1);
const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _vecP = new THREE.Vector3();
const _vecS = new THREE.Vector3();

export function jitter(hex: string, amount = 0.06, seed = 0): string {
  _tmpColor.set(hex);
  const r = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const f = 1 + (r - Math.floor(r) - 0.5) * 2 * amount;
  _tmpColor.r = Math.min(1, _tmpColor.r * f);
  _tmpColor.g = Math.min(1, _tmpColor.g * f);
  _tmpColor.b = Math.min(1, _tmpColor.b * f);
  return '#' + _tmpColor.getHexString(THREE.SRGBColorSpace);
}

export function shade(hex: string, factor: number): string {
  _tmpColor.set(hex);
  _tmpColor.r = Math.min(1, _tmpColor.r * factor);
  _tmpColor.g = Math.min(1, _tmpColor.g * factor);
  _tmpColor.b = Math.min(1, _tmpColor.b * factor);
  return '#' + _tmpColor.getHexString(THREE.SRGBColorSpace);
}

// ============================================================================
// Scene-Scoped Maya Toon & Constant Screen-Pixel Outline Kit
// ============================================================================
export interface ToonKit {
  gradientTex: THREE.DataTexture;
  vertexToonMat: THREE.MeshToonMaterial;
  glowMat: THREE.MeshBasicMaterial;
  blobTex: THREE.CanvasTexture;
  blobMat: THREE.MeshBasicMaterial;
  outlineResolution: { value: THREE.Vector2 };
  setOutlineResolution: (width: number, height: number) => void;
  toonMat: (hex: string, opts?: { vertexColors?: boolean; emissive?: string; emissiveIntensity?: number }) => THREE.MeshToonMaterial;
  outlineMat: (px?: number, hex?: string) => THREE.MeshBasicMaterial;
  addOutline: (mesh: THREE.Mesh | THREE.InstancedMesh, px?: number, hex?: string) => THREE.Mesh | THREE.InstancedMesh;
  blobShadow: (rx: number, rz?: number, y?: number) => THREE.Mesh;
  dispose: () => void;
}

export function createToonKit(): ToonKit {
  const steps = new Uint8Array([105, 185, 255]);
  const gradientTex = new THREE.DataTexture(steps, 3, 1, THREE.RedFormat);
  gradientTex.minFilter = THREE.NearestFilter;
  gradientTex.magFilter = THREE.NearestFilter;
  gradientTex.generateMipmaps = false;
  gradientTex.needsUpdate = true;

  const outlineResolution = { value: new THREE.Vector2(1024, 1024) };
  const toonCache = new Map<string, THREE.MeshToonMaterial>();
  const outlineMats = new Map<string, THREE.MeshBasicMaterial>();
  const outlineGeos = new Set<THREE.BufferGeometry>();

  const vertexToonMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap: gradientTex,
    vertexColors: true,
  });

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    toneMapped: false,
  });

  // Soft round contact shadow texture (identical feel to Maya's blobShadow)
  const bSize = 64;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = bCanvas.height = bSize;
  const bCtx = bCanvas.getContext('2d');
  if (bCtx) {
    const grd = bCtx.createRadialGradient(bSize / 2, bSize / 2, 0, bSize / 2, bSize / 2, bSize / 2);
    grd.addColorStop(0, 'rgba(14, 10, 22, 0.56)');
    grd.addColorStop(0.55, 'rgba(14, 10, 22, 0.24)');
    grd.addColorStop(1, 'rgba(14, 10, 22, 0)');
    bCtx.fillStyle = grd;
    bCtx.fillRect(0, 0, bSize, bSize);
  }
  const blobTex = new THREE.CanvasTexture(bCanvas);
  const blobMat = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const blobGeo = new THREE.PlaneGeometry(1, 1);

  const toonMat: ToonKit['toonMat'] = (hex, opts = {}) => {
    const key = `${hex}|${opts.vertexColors ? 1 : 0}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 0}`;
    const hit = toonCache.get(key);
    if (hit) return hit;
    const mat = new THREE.MeshToonMaterial({
      color: new THREE.Color(hex),
      gradientMap: gradientTex,
      vertexColors: Boolean(opts.vertexColors),
    });
    if (opts.emissive) {
      mat.emissive = new THREE.Color(opts.emissive);
      mat.emissiveIntensity = opts.emissiveIntensity ?? 0.6;
    }
    toonCache.set(key, mat);
    return mat;
  };

  const outlineMat: ToonKit['outlineMat'] = (px = 1.6, hex = KYOTO.outline) => {
    const key = `${px}|${hex}`;
    const hit = outlineMats.get(key);
    if (hit) return hit;

    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex),
      side: THREE.BackSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: 3,
      polygonOffsetUnits: 4,
    });
    const uPx = { value: px };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uOutlinePx = uPx;
      shader.uniforms.uResolution = outlineResolution;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'uniform float uOutlinePx;\nuniform vec2 uResolution;\nvoid main() {')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          {
            vec3 vN = normalize( normalMatrix * normal );
            vec2 dir = ( projectionMatrix * vec4( vN, 0.0 ) ).xy;
            float len = length( dir );
            if ( len > 1e-5 ) gl_Position.xy += ( dir / len ) * uOutlinePx * gl_Position.w * 2.0 / uResolution;
            gl_Position.z += 0.00035 * gl_Position.w;
          }`,
        );
    };
    mat.customProgramCacheKey = () => `kaigo-toon-outline-${px}`;
    outlineMats.set(key, mat);
    return mat;
  };

  const buildOutlineGeometry = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    const g = geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position') g.deleteAttribute(name);
    }
    g.clearGroups();
    const merged = mergeVertices(g, 1e-4);
    merged.computeVertexNormals();
    g.dispose();
    outlineGeos.add(merged);
    return merged;
  };

  const addOutline: ToonKit['addOutline'] = (mesh, px = 1.6, hex = KYOTO.outline) => {
    const mat = outlineMat(px, hex);
    const outGeo = buildOutlineGeometry(mesh.geometry);
    if (mesh instanceof THREE.InstancedMesh) {
      const inst = new THREE.InstancedMesh(outGeo, mat, mesh.count);
      inst.instanceMatrix = mesh.instanceMatrix;
      inst.position.copy(mesh.position);
      inst.quaternion.copy(mesh.quaternion);
      inst.scale.copy(mesh.scale);
      inst.frustumCulled = mesh.frustumCulled;
      inst.raycast = () => {};
      mesh.parent?.add(inst);
      return inst;
    }
    const outline = new THREE.Mesh(outGeo, mat);
    outline.frustumCulled = mesh.frustumCulled;
    outline.raycast = () => {};
    mesh.add(outline);
    return outline;
  };

  const blobShadow: ToonKit['blobShadow'] = (rx, rz = rx, y = 0.015) => {
    const m = new THREE.Mesh(blobGeo, blobMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx * 2, rz * 2, 1);
    m.position.y = y;
    m.renderOrder = -1;
    m.raycast = () => {};
    return m;
  };

  return {
    gradientTex,
    vertexToonMat,
    glowMat,
    blobTex,
    blobMat,
    outlineResolution,
    setOutlineResolution(width, height) {
      outlineResolution.value.set(Math.max(1, width), Math.max(1, height));
    },
    toonMat,
    outlineMat,
    addOutline,
    blobShadow,
    dispose() {
      gradientTex.dispose();
      vertexToonMat.dispose();
      glowMat.dispose();
      blobTex.dispose();
      blobMat.dispose();
      blobGeo.dispose();
      toonCache.forEach((m) => m.dispose());
      outlineMats.forEach((m) => m.dispose());
      outlineGeos.forEach((g) => g.dispose());
      toonCache.clear();
      outlineMats.clear();
      outlineGeos.clear();
    },
  };
}

// ============================================================================
// VoxelBuilder — Merges many vertex-colored boxes into 1 draw call + 1 outline
// ============================================================================
const _cylCache = new Map<string, THREE.CylinderGeometry>();

export class VoxelBuilder {
  private parts: THREE.BufferGeometry[] = [];

  private paint(g: THREE.BufferGeometry, hex: string): void {
    _tmpColor.set(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _tmpColor.r;
      arr[i * 3 + 1] = _tmpColor.g;
      arr[i * 3 + 2] = _tmpColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, hex: string, rotY = 0): this {
    const g = _unitBox.clone();
    g.scale(w, h, d);
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(x, y, z);
    this.paint(g, hex);
    this.parts.push(g);
    return this;
  }

  boxMin(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: string): this {
    return this.box(
      (x0 + x1) * 0.5,
      (y0 + y1) * 0.5,
      (z0 + z1) * 0.5,
      Math.max(0.004, Math.abs(x1 - x0)),
      Math.max(0.004, Math.abs(y1 - y0)),
      Math.max(0.004, Math.abs(z1 - z0)),
      hex,
    );
  }

  boxRot(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    rx = 0,
    ry = 0,
    rz = 0,
  ): this {
    _euler.set(rx, ry, rz, 'XYZ');
    _quat.setFromEuler(_euler);
    _m4.compose(_vecP.set(x, y, z), _quat, _vecS.set(w, h, d));
    return this.add(_unitBox, hex, _m4);
  }

  cyl(
    x: number,
    y0: number,
    y1: number,
    z: number,
    rBottom: number,
    hex: string,
    seg = 12,
    rTop = rBottom,
  ): this {
    const key = `${rTop.toFixed(3)}|${rBottom.toFixed(3)}|${seg}`;
    let base = _cylCache.get(key);
    if (!base) {
      base = new THREE.CylinderGeometry(rTop, rBottom, 1, seg);
      _cylCache.set(key, base);
    }
    _m4.makeScale(1, Math.max(0.01, y1 - y0), 1).setPosition(x, (y0 + y1) * 0.5, z);
    return this.add(base, hex, _m4);
  }

  add(geometry: THREE.BufferGeometry, hex: string, matrix?: THREE.Matrix4): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    this.paint(g, hex);
    this.parts.push(g);
    return this;
  }

  merge(other: VoxelBuilder, matrix?: THREE.Matrix4): this {
    for (const p of other.parts) {
      const g = p.clone();
      if (matrix) g.applyMatrix4(matrix);
      this.parts.push(g);
    }
    return this;
  }

  geometry(): THREE.BufferGeometry {
    if (this.parts.length === 0) return new THREE.BufferGeometry();
    const nonIndexed = this.parts.map((p) => {
      const g = p.index ? p.toNonIndexed() : p;
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'color') {
          g.deleteAttribute(name);
        }
      }
      if (p.index) p.dispose();
      return g;
    });
    const merged = mergeGeometries(nonIndexed, false);
    nonIndexed.forEach((g) => g.dispose());
    this.parts = [];
    if (!merged) return new THREE.BufferGeometry();
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    return merged;
  }

  mesh(kit: ToonKit, opts?: { outline?: boolean; px?: number; unlit?: boolean }): THREE.Mesh {
    const geo = this.geometry();
    const mat = opts?.unlit ? kit.glowMat : kit.vertexToonMat;
    const mesh = new THREE.Mesh(geo, mat);
    if (opts?.outline !== false && !opts?.unlit) {
      kit.addOutline(mesh, opts?.px ?? 1.6);
    }
    return mesh;
  }
}

// ============================================================================
// Burmese-Safe Wooden Signboard Texture (line-height >= 1.65, zero clip)
// ============================================================================
function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBuildingSignCanvas(
  canvas: HTMLCanvasElement,
  spec: BuildingSpec,
  lang: 'my' | 'en',
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = 512;
  const height = 192;
  const scaleX = canvas.width / width;
  const scaleY = canvas.height / height;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scaleX, scaleY);

  // Warm Kyoto dark-lacquer wooden signboard with crisp gold/accent rim
  drawRoundRect(ctx, 6, 6, width - 12, height - 12, 26);
  ctx.fillStyle = '#1E1B28';
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = spec.accentHex;
  ctx.stroke();

  // Inner subtle warm gold hairline border
  drawRoundRect(ctx, 18, 18, width - 36, height - 36, 16);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(240, 180, 76, 0.5)';
  ctx.stroke();

  // Decorative corner studs
  ctx.fillStyle = '#F0B44C';
  for (const [cx, cy] of [
    [32, 32],
    [width - 32, 32],
    [32, height - 32],
    [width - 32, height - 32],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const mainText = lang === 'my' ? spec.titleMy : spec.titleEn;
  const subText = spec.titleJp;

  // Generous line-height (>= 1.65) so Burmese tall ascenders & stacked sub-marks never clip
  const mainSize = lang === 'my' ? 42 : 46;
  const subSize = 30;
  const mainFont =
    lang === 'my'
      ? `700 ${mainSize}px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif`
      : `800 ${mainSize}px "Plus Jakarta Sans", system-ui, sans-serif`;

  ctx.font = mainFont;
  ctx.fillStyle = '#FAF4E8';
  ctx.fillText(mainText, width / 2, height * 0.42, width - 76);

  ctx.font = `700 ${subSize}px "Noto Sans JP", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#F0C674';
  ctx.fillText(subText, width / 2, height * 0.76, width - 76);
  ctx.restore();
}

// ============================================================================
// Reusable Architectural Detail Helpers
// ============================================================================
function addTiledRoofTier(
  v: VoxelBuilder,
  cx: number,
  yBase: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  tileHex: string,
  trimHex: string,
  seed: number,
): void {
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const w = width * (1 - t * 0.36);
    const d = depth * (1 - t * 0.38);
    const y = yBase + i * (height / layers);
    const h = height / layers + 0.04;
    v.box(cx, y + h * 0.5, cz, w, h, d, shade(tileHex, 0.94 + t * 0.1));

    // Individual scalloped kawara tile ribs across front & back eaves
    const ribCount = Math.max(4, Math.round(w / 0.52));
    const step = (w - 0.2) / ribCount;
    for (let r = 0; r < ribCount; r++) {
      const rx = cx - (w - 0.2) * 0.5 + (r + 0.5) * step;
      const ribCol = jitter(tileHex, 0.09, seed + i * 17 + r * 3);
      v.box(rx, y + h * 0.55, cz + d * 0.5 + 0.03, step * 0.52, h * 0.65, 0.08, ribCol);
    }
  }
  // Eave fascia trim + upturned corner tips
  v.box(cx, yBase + 0.04, cz, width + 0.14, 0.11, depth + 0.14, trimHex);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      v.box(
        cx + sx * (width * 0.5 + 0.06),
        yBase + 0.14,
        cz + sz * (depth * 0.5 + 0.04),
        0.24,
        0.16,
        0.24,
        trimHex,
      );
    }
  }
  // Crest ridge beam
  const ridgeW = width * 0.64;
  v.box(cx, yBase + height + 0.12, cz, ridgeW, 0.2, 0.28, shade(tileHex, 0.78));
  for (const sx of [-1, 1]) {
    v.box(cx + sx * (ridgeW * 0.5 + 0.08), yBase + height + 0.22, cz, 0.2, 0.24, 0.3, KYOTO.gold);
  }
}

function addShojiWindow(
  v: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  glowHex: string = KYOTO.shojiGlow,
): void {
  const f = 0.07;
  // Warm glowing unlit glass/washi core
  glow.box(x, y, z + 0.02, w - 0.06, h - 0.06, 0.04, glowHex);
  // Outer timber frame & traditional Japanese shoji mullions
  v.box(x, y + h * 0.5, z + 0.05, w + f * 2, f, 0.1, KYOTO.shojiFrame);
  v.box(x, y - h * 0.5, z + 0.05, w + f * 2, f, 0.12, KYOTO.shojiFrame);
  v.box(x - w * 0.5, y, z + 0.05, f, h, 0.1, KYOTO.shojiFrame);
  v.box(x + w * 0.5, y, z + 0.05, f, h, 0.1, KYOTO.shojiFrame);
  // Grid lattice bars
  v.box(x, y, z + 0.055, 0.045, h, 0.04, KYOTO.shojiFrame);
  v.box(x, y, z + 0.055, w, 0.045, 0.04, KYOTO.shojiFrame);
  v.box(x, y + h * 0.24, z + 0.055, w, 0.035, 0.035, KYOTO.shojiFrame);
  v.box(x, y - h * 0.24, z + 0.055, w, 0.035, 0.035, KYOTO.shojiFrame);
}

function addWallLantern(
  v: VoxelBuilder,
  glow: VoxelBuilder,
  x: number,
  y: number,
  z: number,
  glowHex: string = KYOTO.shojiGlow,
): void {
  v.box(x, y + 0.22, z + 0.1, 0.06, 0.06, 0.22, KYOTO.charred);
  v.box(x, y + 0.14, z + 0.2, 0.24, 0.06, 0.24, KYOTO.charred);
  v.box(x, y - 0.16, z + 0.2, 0.22, 0.05, 0.22, KYOTO.charred);
  glow.box(x, y - 0.01, z + 0.2, 0.18, 0.24, 0.18, glowHex);
}

function addPottedBamboo(v: VoxelBuilder, x: number, y: number, z: number, seed: number): void {
  v.box(x, y + 0.18, z, 0.42, 0.36, 0.42, KYOTO.woodDark);
  v.box(x, y + 0.38, z, 0.48, 0.07, 0.48, KYOTO.wood);
  const stalks: Array<[number, number, number]> = [
    [-0.08, -0.04, 1.25],
    [0.09, 0.05, 1.05],
    [-0.01, 0.08, 0.85],
  ];
  stalks.forEach(([sx, sz, sh], idx) => {
    v.cyl(x + sx, y + 0.38, y + 0.38 + sh, z + sz, 0.045, jitter(KYOTO.bamboo, 0.08, seed + idx), 6);
    v.box(
      x + sx + (idx % 2 === 0 ? 0.08 : -0.08),
      y + 0.36 + sh * 0.82,
      z + sz,
      0.28,
      0.16,
      0.24,
      jitter(KYOTO.bambooBright, 0.08, seed + idx + 5),
    );
  });
}

// ============================================================================
// Build All 5 Iconic Japanese Study Town Buildings
// ============================================================================
export interface BuiltBuilding {
  spec: BuildingSpec;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  padDisc: THREE.Mesh;
  padRingMat: THREE.MeshBasicMaterial;
  padDiscMat: THREE.MeshBasicMaterial;
  signCanvas: HTMLCanvasElement;
  signTexture: THREE.CanvasTexture;
}

export function buildTownBuildings(
  kit: ToonKit,
  sharedGlow: VoxelBuilder,
  lang: 'my' | 'en',
): BuiltBuilding[] {
  const results: BuiltBuilding[] = [];

  for (const spec of BUILDING_SPECS) {
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);

    const v = new VoxelBuilder();
    const localGlow = new VoxelBuilder();

    if (spec.id === 'exam') {
      // 1. PROMETRIC EXAM HALL: Grand 2-tier dark-tile pavilion, vermilion pillars, gable clock
      // Stone foundation plinth & front steps
      v.boxMin(-3.1, 0, -2.1, 3.1, 0.36, 2.1, KYOTO.stoneDark);
      v.boxMin(-3.2, 0.3, -2.2, 3.2, 0.42, 2.2, KYOTO.stoneLight);
      v.boxMin(-1.45, 0, 2.1, 1.45, 0.24, 2.55, KYOTO.stone);
      v.boxMin(-1.25, 0, 2.55, 1.25, 0.12, 2.88, KYOTO.stoneLight);

      // Ground floor cream plaster walls & dark timber corner columns
      v.boxMin(-2.75, 0.42, -1.8, 2.75, 2.95, 1.45, KYOTO.plaster);
      for (const sx of [-2.75, 0, 2.75]) {
        v.box(sx, 1.68, 1.45, 0.16, 2.55, 0.16, KYOTO.woodDark);
      }
      // 4 Iconic Vermilion Veranda Pillars across front porch
      for (const px of [-2.75, -1.15, 1.15, 2.75]) {
        v.cyl(px, 0.42, 2.96, 1.98, 0.14, KYOTO.vermilion, 10, 0.125);
        v.box(px, 0.48, 1.98, 0.36, 0.14, 0.36, KYOTO.charred);
      }
      // Front vermilion porch lintel
      v.box(0, 2.86, 1.98, 5.75, 0.18, 0.22, KYOTO.vermilion);

      // Grand entrance double doors with warm glowing upper transoms
      v.boxMin(-0.88, 0.42, 1.44, 0.88, 2.38, 1.56, KYOTO.woodDark);
      localGlow.box(-0.42, 1.82, 1.57, 0.62, 0.72, 0.04, KYOTO.shojiGlow);
      localGlow.box(0.42, 1.82, 1.57, 0.62, 0.72, 0.04, KYOTO.shojiGlow);
      v.box(-0.42, 1.0, 1.56, 0.68, 0.9, 0.05, KYOTO.wood);
      v.box(0.42, 1.0, 1.56, 0.68, 0.9, 0.05, KYOTO.wood);
      v.box(-0.08, 1.28, 1.6, 0.07, 0.2, 0.08, KYOTO.gold);
      v.box(0.08, 1.28, 1.6, 0.07, 0.2, 0.08, KYOTO.gold);

      // Flanking warm glowing shoji windows
      addShojiWindow(v, localGlow, -1.95, 1.65, 1.46, 1.15, 1.2);
      addShojiWindow(v, localGlow, 1.95, 1.65, 1.46, 1.15, 1.2);
      // Wall lanterns
      addWallLantern(v, localGlow, -1.15, 2.1, 2.02);
      addWallLantern(v, localGlow, 1.15, 2.1, 2.02);

      // Tier 1 sweeping tiled roof
      addTiledRoofTier(v, 0, 2.95, 0.05, 6.9, 4.75, 1.05, KYOTO.roof, KYOTO.vermilionDeep, 11);

      // Tier 2 Upper Study Pavilion with Gable Clock!
      v.boxMin(-1.85, 3.92, -1.15, 1.85, 5.25, 1.05, KYOTO.plasterWarm);
      v.box(0, 4.58, 1.08, 0.14, 1.32, 0.1, KYOTO.woodDark);
      for (const sx of [-1.85, 1.85]) {
        v.box(sx, 4.58, 1.06, 0.18, 1.35, 0.18, KYOTO.vermilion);
      }
      addShojiWindow(v, localGlow, -1.12, 4.55, 1.06, 0.78, 0.72);
      addShojiWindow(v, localGlow, 1.12, 4.55, 1.06, 0.78, 0.72);

      // Classic Gable Clock right at center
      v.box(0, 4.65, 1.12, 0.96, 0.96, 0.14, KYOTO.goldDeep);
      v.box(0, 4.65, 1.17, 0.78, 0.78, 0.1, '#FFF7E4');
      v.box(0, 4.76, 1.23, 0.06, 0.26, 0.04, KYOTO.charred); // minute hand
      v.box(0.11, 4.65, 1.23, 0.2, 0.06, 0.04, KYOTO.vermilion); // hour hand
      v.box(0, 4.65, 1.24, 0.09, 0.09, 0.05, KYOTO.gold);

      // Tier 2 Crown Roof
      addTiledRoofTier(v, 0, 5.22, -0.05, 4.65, 3.15, 1.05, KYOTO.roofDeep, KYOTO.goldDeep, 23);
    } else if (spec.id === 'keigo') {
      // 2. KEIGO DOJO: Cedar timber dojo, indigo noren curtains, tatami porch, hanging lantern
      // Stone base + elevated tatami veranda porch
      v.boxMin(-2.65, 0, -2.0, 2.65, 0.34, 2.0, KYOTO.stoneDark);
      v.boxMin(-2.5, 0.34, 0.85, 2.5, 0.44, 1.95, KYOTO.woodDark);
      // Woven tatami mats on porch
      v.boxMin(-2.2, 0.42, 0.96, -0.08, 0.48, 1.84, KYOTO.tatami);
      v.boxMin(0.08, 0.42, 0.96, 2.2, 0.48, 1.84, shade(KYOTO.tatami, 1.05));
      v.box(0, 0.46, 1.4, 0.09, 0.06, 0.9, KYOTO.tatamiEdge);
      // Wooden front step
      v.boxMin(-1.1, 0, 1.98, 1.1, 0.22, 2.38, KYOTO.wood);

      // Cedar timber walls with horizontal board ribs
      v.boxMin(-2.45, 0.44, -1.8, 2.45, 2.88, 0.95, KYOTO.wood);
      for (let py = 0.8; py <= 2.6; py += 0.42) {
        v.box(0, py, 0.96, 4.94, 0.05, 0.06, KYOTO.woodDark);
      }
      // Corner & porch cedar posts
      for (const px of [-2.4, -0.95, 0.95, 2.4]) {
        v.box(px, 1.66, 1.88, 0.18, 2.48, 0.18, KYOTO.woodDark);
      }
      v.box(0, 2.82, 1.88, 5.0, 0.16, 0.2, KYOTO.woodDark);

      // Warm glowing dojo shoji sliding entrance doors behind porch
      addShojiWindow(v, localGlow, 0, 1.56, 0.96, 1.85, 1.95);
      addShojiWindow(v, localGlow, -1.68, 1.72, 0.96, 0.98, 1.12);
      addShojiWindow(v, localGlow, 1.68, 1.72, 0.96, 0.98, 1.12);

      // 3-panel Indigo Noren Curtains across porch front
      v.box(0, 2.66, 1.88, 2.05, 0.06, 0.08, KYOTO.goldDeep);
      for (const nx of [-0.62, 0, 0.62]) {
        v.box(nx, 2.24, 1.89, 0.54, 0.78, 0.05, KYOTO.indigo);
        v.box(nx, 2.24, 1.92, 0.2, 0.2, 0.03, KYOTO.plaster); // crisp kamon emblem dot
      }

      // Hanging glowing warm red-gold chochin lantern on right porch post
      v.box(1.55, 2.52, 1.88, 0.05, 0.26, 0.05, KYOTO.charred);
      v.box(1.55, 2.34, 1.88, 0.24, 0.07, 0.24, KYOTO.charred);
      localGlow.box(1.55, 2.12, 1.88, 0.34, 0.38, 0.34, '#FFBC72');
      v.box(1.55, 1.9, 1.88, 0.22, 0.07, 0.22, KYOTO.charred);

      // Bamboo planter on left porch corner
      addPottedBamboo(v, -2.15, 0.42, 1.55, 31);

      // Sweeping dark dojo tiled roof with warm timber gable trim
      addTiledRoofTier(v, 0, 2.86, 0.02, 5.95, 4.65, 1.48, KYOTO.roof, KYOTO.woodLight, 37);
    } else if (spec.id === 'vocab') {
      // 3. KANJI LIBRARY: Cream-and-wood machiya bookstore, jade noren, miniature book rack
      v.boxMin(-2.65, 0, -2.0, 2.65, 0.3, 2.0, KYOTO.stoneDark);
      v.boxMin(-1.05, 0, 1.98, 1.05, 0.16, 2.38, KYOTO.stoneLight);

      // Lower machiya plaster + dark wood wainscot
      v.boxMin(-2.45, 0.3, -1.8, 2.45, 2.65, 1.55, KYOTO.plaster);
      v.boxMin(-2.48, 0.3, 1.5, 2.48, 1.02, 1.62, KYOTO.woodDark);
      // Upper floor traditional machiya overhang with koshi lattice windows
      v.boxMin(-2.55, 2.65, -1.85, 2.55, 3.92, 1.65, KYOTO.plasterWarm);
      for (let lx = -2.15; lx <= 2.15; lx += 0.22) {
        v.box(lx, 3.28, 1.69, 0.06, 0.92, 0.08, KYOTO.woodDark);
      }
      localGlow.box(0, 3.28, 1.64, 4.15, 0.78, 0.04, KYOTO.shojiGlow);

      // Front entrance with Jade Noren curtains
      v.boxMin(-0.78, 0.3, 1.54, 0.78, 2.25, 1.64, KYOTO.woodDark);
      localGlow.box(0, 1.25, 1.6, 1.28, 1.65, 0.04, KYOTO.shojiGlow);
      for (const nx of [-0.52, 0, 0.52]) {
        v.box(nx, 2.02, 1.72, 0.44, 0.72, 0.05, KYOTO.jade);
        v.box(nx, 2.02, 1.75, 0.16, 0.16, 0.03, KYOTO.plaster);
      }

      // Outdoor Miniature Wooden Book Stall on right side with colorful tiny voxel books!
      v.box(1.65, 0.85, 1.82, 1.48, 1.05, 0.46, KYOTO.wood);
      v.box(1.65, 0.85, 1.92, 1.36, 0.06, 0.36, KYOTO.woodDark);
      v.box(1.65, 1.28, 1.92, 1.36, 0.06, 0.36, KYOTO.woodDark);
      const bookCols = [KYOTO.vermilion, KYOTO.jade, KYOTO.gold, KYOTO.indigo, '#D68098', KYOTO.plaster];
      for (let shelf = 0; shelf < 2; shelf++) {
        const sy = shelf === 0 ? 1.03 : 1.45;
        for (let b = 0; b < 7; b++) {
          const bx = 1.08 + b * 0.185;
          const bh = 0.24 + ((b + shelf) % 3) * 0.04;
          v.box(bx, sy, 1.94, 0.13, bh, 0.22, bookCols[(b + shelf * 2) % bookCols.length]);
        }
      }
      // Small eaves awning over book stall
      v.boxRot(1.65, 1.94, 1.94, 1.62, 0.1, 0.72, KYOTO.jadeDeep, 0.22, 0, 0);

      // Left reading window + warm hanging lantern
      addShojiWindow(v, localGlow, -1.62, 1.66, 1.56, 1.05, 1.05);
      addWallLantern(v, localGlow, -0.95, 2.05, 1.64);
      addWallLantern(v, localGlow, 0.95, 2.05, 1.64);

      // Machiya lower eaves & upper sweeping tiled roof
      v.box(0, 2.66, 1.85, 5.4, 0.14, 0.65, KYOTO.roofDeep);
      addTiledRoofTier(v, 0, 3.88, -0.08, 5.95, 4.35, 1.15, KYOTO.roof, KYOTO.jadeDeep, 53);
    } else if (spec.id === 'resume') {
      // 4. JIS CAREER OFFICE: Modern Tokyo timber office, navy awning, bulletin board, potted bamboo
      v.boxMin(-2.5, 0, -1.9, 2.5, 0.28, 1.9, KYOTO.stoneDark);
      v.boxMin(-1.0, 0, 1.88, 1.0, 0.14, 2.26, KYOTO.stoneLight);

      // Clean contemporary Tokyo honey-cedar + warm cream plaster studio
      v.boxMin(-2.35, 0.28, -1.75, 2.35, 3.35, 1.55, KYOTO.plaster);
      // Warm vertical cedar timber accent slats on left & right wings
      for (const sx of [-2.36, -2.06, -1.76, 1.76, 2.06, 2.36]) {
        v.box(sx, 1.82, 1.57, 0.12, 3.06, 0.12, KYOTO.wood);
      }

      // Sleek modern glass entrance + bright office showcase window
      v.boxMin(-0.76, 0.28, 1.54, 0.76, 2.3, 1.64, KYOTO.charred);
      localGlow.box(0, 1.3, 1.6, 1.3, 1.86, 0.04, '#DDF1FF');
      v.box(0, 1.3, 1.64, 0.06, 1.9, 0.06, KYOTO.charred);

      // Crisp Navy & Cream Striped Entrance Awning
      for (let i = 0; i < 6; i++) {
        const ax = -1.1 + i * 0.44;
        v.boxRot(
          ax,
          2.54,
          1.98,
          0.42,
          0.11,
          0.95,
          i % 2 === 0 ? KYOTO.indigo : KYOTO.plaster,
          0.26,
          0,
          0,
        );
      }

      // Outdoor Framed Job Bulletin Board on left wall with colorful pinned cards
      v.box(-1.55, 1.58, 1.68, 1.15, 0.92, 0.1, KYOTO.woodDark);
      v.box(-1.55, 1.58, 1.72, 1.0, 0.76, 0.06, '#C8A575');
      v.box(-1.82, 1.72, 1.76, 0.26, 0.3, 0.03, '#FFF8EE');
      v.box(-1.52, 1.74, 1.76, 0.26, 0.26, 0.03, KYOTO.gold);
      v.box(-1.24, 1.68, 1.76, 0.24, 0.32, 0.03, KYOTO.jade);
      v.box(-1.66, 1.38, 1.76, 0.32, 0.22, 0.03, '#F6BAC6');
      v.box(-1.3, 1.38, 1.76, 0.28, 0.22, 0.03, '#FFF8EE');

      // Warm glowing upper office windows
      addShojiWindow(v, localGlow, 1.48, 1.65, 1.56, 0.92, 1.12, '#FFEAC0');
      addWallLantern(v, localGlow, 0.95, 2.2, 1.62);

      // Twin potted emerald bamboo flanking doorway
      addPottedBamboo(v, -1.08, 0.28, 1.98, 61);
      addPottedBamboo(v, 1.08, 0.28, 1.98, 67);

      // Modern Tokyo pitched slate roof with warm timber overhang
      addTiledRoofTier(v, 0, 3.32, -0.05, 5.55, 4.15, 0.92, KYOTO.roofDeep, KYOTO.indigo, 71);
    } else {
      // 5. TOKYO TICKET GATE (PRO / KBZPay): Vermilion-and-gold station gatehouse + jade lantern + gold crest
      v.boxMin(-2.5, 0, -1.9, 2.5, 0.34, 1.9, KYOTO.stoneDark);
      v.boxMin(-1.2, 0, 1.88, 1.2, 0.18, 2.34, KYOTO.stone);

      // Gatehouse body (deep lacquer + cream upper band)
      v.boxMin(-2.3, 0.34, -1.7, 2.3, 2.95, 1.4, KYOTO.charred);
      v.boxMin(-2.22, 2.05, -1.65, 2.22, 2.95, 1.46, KYOTO.plaster);

      // Iconic Vermilion Station Portal Pillars + Gold Archway
      for (const px of [-2.28, -0.95, 0.95, 2.28]) {
        v.cyl(px, 0.34, 2.98, 1.82, 0.15, KYOTO.vermilion, 10, 0.13);
        v.box(px, 0.42, 1.82, 0.36, 0.14, 0.36, KYOTO.goldDeep);
      }
      v.box(0, 2.86, 1.82, 4.88, 0.2, 0.24, KYOTO.vermilion);
      v.box(0, 2.66, 1.82, 2.2, 0.12, 0.22, KYOTO.gold);

      // Warm Glowing Ticket Counter Portal
      v.boxMin(-0.82, 0.34, 1.42, 0.82, 2.48, 1.52, KYOTO.goldDeep);
      localGlow.box(0, 1.42, 1.5, 1.42, 1.95, 0.04, KYOTO.shojiGlow);
      // Decorative gold crest medallion above ticket portal
      v.box(0, 2.86, 1.97, 0.56, 0.56, 0.12, KYOTO.gold);
      v.box(0, 2.86, 2.02, 0.32, 0.32, 0.08, KYOTO.vermilion);

      // Signature Glowing Emerald-Jade Station Lanterns flanking entry!
      addWallLantern(v, localGlow, -1.55, 2.08, 1.84, KYOTO.jadeGlow);
      addWallLantern(v, localGlow, 1.55, 2.08, 1.84, KYOTO.jadeGlow);
      addShojiWindow(v, localGlow, -1.62, 1.52, 1.46, 0.88, 0.98);
      addShojiWindow(v, localGlow, 1.62, 1.52, 1.46, 0.88, 0.98);

      // Dramatic Pagoda Station Roof with gold ornaments
      addTiledRoofTier(v, 0, 2.95, -0.04, 5.85, 4.45, 1.38, KYOTO.roof, KYOTO.vermilion, 89);
    }

    // Merge local glowing windows into the shared world glow batch (preserving exact colors!)
    sharedGlow.merge(localGlow, new THREE.Matrix4().makeTranslation(spec.x, 0, spec.z));
    localGlow.geometry().dispose();

    // Wooden fascia mounting brackets anchoring signboard proudly ahead of roof eaves
    for (const bx of [-1.05, 1.05]) {
      v.box(bx, spec.signY, spec.signZOffset - 0.34, 0.1, 0.1, 0.62, KYOTO.charred);
    }

    // Building Voxel Mesh + Constant-Pixel Outline
    const bodyMesh = v.mesh(kit, { outline: true, px: 1.6 });
    bodyMesh.userData.buildingId = spec.id;
    group.add(bodyMesh);

    // Invisible slightly forgiving hitbox for effortless mobile tapping
    const hitGeo = new THREE.BoxGeometry(spec.halfW * 2.15, 5.2, spec.halfD * 2.25);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, 2.5, 0.3);
    hitMesh.userData.buildingId = spec.id;
    group.add(hitMesh);

    // Burmese-Safe High-DPI Wooden Signboard (768x288 retina sharp on mobile!)
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 768;
    signCanvas.height = 288;
    drawBuildingSignCanvas(signCanvas, spec, lang);
    const signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    signTexture.anisotropy = 8;
    signTexture.minFilter = THREE.LinearMipmapLinearFilter;
    signTexture.magFilter = THREE.LinearFilter;

    const signMat = new THREE.MeshBasicMaterial({
      map: signTexture,
      transparent: true,
      alphaTest: 0.02,
      toneMapped: false,
    });
    const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.18), signMat);
    signPlane.position.set(0, spec.signY, spec.signZOffset);
    signPlane.rotation.x = -0.12;
    signPlane.renderOrder = 2;
    signPlane.userData.buildingId = spec.id;
    group.add(signPlane);

    // Soft blob ground shadow under building
    const bShadow = kit.blobShadow(spec.halfW * 1.12, spec.halfD * 1.15, 0.012);
    group.add(bShadow);

    // Glowing Golden Front Doorway Pad (at padX, padZ in world space -> local offset)
    const padLocalX = spec.padX - spec.x;
    const padLocalZ = spec.padZ - spec.z;

    const padDiscMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(spec.accentHex),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const padDisc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 28), padDiscMat);
    padDisc.rotation.x = -Math.PI / 2;
    padDisc.position.set(padLocalX, 0.056, padLocalZ);
    padDisc.userData.buildingId = spec.id;
    group.add(padDisc);

    const padRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F0B44C'),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const padRing = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.24, 32), padRingMat);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(padLocalX, 0.062, padLocalZ);
    padRing.userData.buildingId = spec.id;
    group.add(padRing);

    results.push({
      spec,
      group,
      hitMesh,
      padDisc,
      padRingMat,
      padDiscMat,
      signCanvas,
      signTexture,
    });
  }

  return results;
}

// ============================================================================
// Playable Blocky Cartoon Student Trainee Avatar (~1.25m tall, faces +Z)
// ============================================================================
export interface StudentAvatar {
  root: THREE.Group;
  update: (dt: number, speed: number, elapsed: number) => void;
  celebrate: () => void;
  dispose: () => void;
}

function drawStudentFace(
  ctx: CanvasRenderingContext2D,
  blink: boolean,
  happy: boolean,
): void {
  const s = 128;
  ctx.fillStyle = KYOTO.skin;
  ctx.fillRect(0, 0, s, s);

  // Soft rosy cheeks
  ctx.fillStyle = KYOTO.blush;
  ctx.globalAlpha = happy ? 0.65 : 0.45;
  ctx.beginPath();
  ctx.ellipse(30, 82, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(98, 82, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eyes (blinking, happy ^ ^ arches, or warm bright eyes with white sparkle dots)
  ctx.strokeStyle = '#241B22';
  ctx.fillStyle = '#241B22';
  ctx.lineCap = 'round';

  if (happy) {
    ctx.lineWidth = 6;
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.arc(ex, 66, 10, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  } else if (blink) {
    ctx.lineWidth = 5;
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.moveTo(ex - 9, 64);
      ctx.quadraticCurveTo(ex, 69, ex + 9, 64);
      ctx.stroke();
    }
  } else {
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.ellipse(ex, 62, 8.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Expressive sparkle catchlights
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.6, 58, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 3, 66, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241B22';
    }
  }

  // Gentle expressive eyebrows
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#2E2228';
  ctx.beginPath();
  ctx.moveTo(33, 45);
  ctx.quadraticCurveTo(42, 41, 51, 45);
  ctx.moveTo(77, 45);
  ctx.quadraticCurveTo(86, 41, 95, 45);
  ctx.stroke();

  // Warm cheerful smile
  ctx.strokeStyle = '#3B2326';
  ctx.lineWidth = 4.5;
  if (happy) {
    ctx.fillStyle = '#D66468';
    ctx.beginPath();
    ctx.arc(64, 84, 12, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(64, 80, 11, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }
}

export function createStudentAvatar(kit: ToonKit): StudentAvatar {
  const root = new THREE.Group();

  // Ground blob shadow cleanly above roads & Sakura Mosaic (zero Z-fighting!)
  const shadow = kit.blobShadow(0.38, 0.34, 0.094);
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 1. Torso + SSW Trainee Navy/Cream Jacket + Crimson Scarf + Tan Backpack
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.42, 0);
  bodyPivot.add(torsoGroup);

  const torsoVox = new VoxelBuilder();
  // Navy trainee jacket torso with cream inner shirt V-front & gold badge
  torsoVox.box(0, 0.17, 0, 0.34, 0.34, 0.22, KYOTO.jacketNavy);
  torsoVox.box(0, 0.18, 0.105, 0.12, 0.26, 0.03, KYOTO.jacketTrim); // cream shirt front
  torsoVox.box(0.09, 0.22, 0.118, 0.06, 0.05, 0.02, KYOTO.gold); // gold trainee pin
  torsoVox.box(0, 0.02, 0, 0.35, 0.06, 0.23, KYOTO.charred); // neat waist hem
  // Crimson trainee scarf wrapped snugly around collar + trailing tail
  torsoVox.box(0, 0.34, 0.01, 0.32, 0.08, 0.25, KYOTO.scarf);
  torsoVox.box(0.06, 0.25, 0.128, 0.085, 0.14, 0.04, KYOTO.scarfDark);
  // Charming tan student backpack on back (-Z) — strictly disjoint Z layers (zero Z-fighting on mobile!)
  torsoVox.box(0, 0.18, -0.175, 0.27, 0.3, 0.13, KYOTO.backpack); // z: -0.240 .. -0.110
  torsoVox.box(0, 0.255, -0.222, 0.28, 0.11, 0.084, KYOTO.backpackDark); // top flap z: -0.264 .. -0.180
  torsoVox.box(0, 0.095, -0.255, 0.2, 0.09, 0.03, shade(KYOTO.backpack, 1.08)); // front pocket z: -0.270 .. -0.240
  torsoVox.box(0, 0.19, -0.275, 0.058, 0.058, 0.022, KYOTO.gold); // brass clasp z: -0.286 .. -0.264
  torsoGroup.add(torsoVox.mesh(kit, { outline: true, px: 1.7 }));

  // 2. Head + Sculpted Blocky Dark Hair with Chestnut Highlight + Drawn Canvas Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.37, 0);
  torsoGroup.add(headGroup);

  const headVox = new VoxelBuilder();
  // Cube head (~0.42m wide, charming Maya chibi proportions!)
  headVox.box(0, 0.22, 0, 0.42, 0.41, 0.4, KYOTO.skin);
  // Subtle blocky ears
  headVox.box(-0.22, 0.2, 0, 0.05, 0.1, 0.08, shade(KYOTO.skin, 0.94));
  headVox.box(0.22, 0.2, 0, 0.05, 0.1, 0.08, shade(KYOTO.skin, 0.94));
  // Sculpted blocky dark hair cap, back, side locks, & parted fringe bangs
  headVox.box(0, 0.41, -0.01, 0.46, 0.11, 0.45, KYOTO.hair);
  headVox.box(0, 0.465, -0.01, 0.38, 0.055, 0.38, KYOTO.hair);
  headVox.box(0, 0.24, -0.19, 0.46, 0.36, 0.1, KYOTO.hair); // back hair
  headVox.box(-0.215, 0.27, -0.02, 0.075, 0.26, 0.36, KYOTO.hair); // left temple
  headVox.box(0.215, 0.27, -0.02, 0.075, 0.26, 0.36, KYOTO.hair); // right temple
  // Parted fringe strands across forehead
  headVox.box(-0.12, 0.35, 0.205, 0.14, 0.11, 0.05, KYOTO.hair);
  headVox.box(0.08, 0.36, 0.205, 0.18, 0.095, 0.05, KYOTO.hair);
  headVox.box(-0.19, 0.3, 0.19, 0.06, 0.14, 0.06, KYOTO.hair);
  headVox.box(0.19, 0.3, 0.19, 0.06, 0.14, 0.06, KYOTO.hair);
  // Warm chestnut hair shine blocks
  headVox.box(-0.08, 0.47, 0.05, 0.1, 0.025, 0.16, KYOTO.hairShine);
  headVox.box(0.08, 0.47, 0.02, 0.09, 0.025, 0.15, KYOTO.hairShine);
  headVox.box(-0.09, 0.38, 0.23, 0.09, 0.028, 0.015, KYOTO.hairShine);
  headGroup.add(headVox.mesh(kit, { outline: true, px: 1.8 }));

  // Animated Drawn Canvas Face on +Z front of cube head
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 128;
  faceCanvas.height = 128;
  const faceCtx = faceCanvas.getContext('2d');
  if (faceCtx) drawStudentFace(faceCtx, false, false);
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;

  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    toneMapped: false,
  });
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.36), faceMat);
  facePlane.position.set(0, 0.2, 0.204);
  headGroup.add(facePlane);

  // 3. Articulated Arms (left = +X, right = -X)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.22, 0.3, 0);
    const v = new VoxelBuilder();
    v.box(0, -0.1, 0, 0.11, 0.22, 0.11, KYOTO.jacketNavy);
    v.box(0, -0.22, 0, 0.105, 0.045, 0.105, KYOTO.jacketTrim); // cuff
    v.box(0, -0.275, 0, 0.095, 0.085, 0.095, KYOTO.skin); // hand
    pivot.add(v.mesh(kit, { outline: true, px: 1.5 }));
    return pivot;
  };
  const armL = buildArm(1);
  const armR = buildArm(-1);
  torsoGroup.add(armL, armR);

  // 4. Articulated Legs + Walking Shoes
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.095, 0.42, 0);
    const v = new VoxelBuilder();
    v.box(0, -0.16, 0, 0.135, 0.32, 0.14, KYOTO.trousers);
    v.box(0, -0.36, 0.025, 0.145, 0.11, 0.2, KYOTO.shoes);
    pivot.add(v.mesh(kit, { outline: true, px: 1.5 }));
    return pivot;
  };
  const legL = buildLeg(1);
  const legR = buildLeg(-1);
  bodyPivot.add(legL, legR);

  let walkPhase = 0;
  let blinkTimer = 2.4;
  let blinkHold = 0;
  let celebrateTime = 0;
  let lastFaceState = 'normal';

  const refreshFace = (blink: boolean, happy: boolean) => {
    const nextState = happy ? 'happy' : blink ? 'blink' : 'normal';
    if (nextState === lastFaceState || !faceCtx) return;
    lastFaceState = nextState;
    drawStudentFace(faceCtx, blink, happy);
    faceTex.needsUpdate = true;
  };

  return {
    root,
    celebrate() {
      celebrateTime = 1.15;
    },
    update(dt, speed, elapsed) {
      // Natural eye blink & celebration happy face
      if (celebrateTime > 0) {
        celebrateTime = Math.max(0, celebrateTime - dt);
        refreshFace(false, true);
      } else {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkHold = 0.13;
          blinkTimer = 2.6 + Math.random() * 2.4;
        }
        if (blinkHold > 0) {
          blinkHold = Math.max(0, blinkHold - dt);
          refreshFace(true, false);
        } else {
          refreshFace(false, false);
        }
      }

      const moveFactor = THREE.MathUtils.clamp(speed / 4.4, 0, 1);

      if (celebrateTime > 0) {
        // Joyful celebration hop + both arms raised!
        const hopProgress = (1.15 - celebrateTime) / 1.15;
        const hopY = Math.abs(Math.sin(hopProgress * Math.PI * 2)) * 0.46;
        bodyPivot.position.y = hopY;
        torsoGroup.rotation.x = -0.06;
        torsoGroup.rotation.z = Math.sin(hopProgress * Math.PI * 4) * 0.08;
        armL.rotation.x = -2.45;
        armR.rotation.x = -2.45;
        armL.rotation.z = 0.32;
        armR.rotation.z = -0.32;
        legL.rotation.x = hopY * 0.6;
        legR.rotation.x = -hopY * 0.4;
        headGroup.rotation.y = Math.sin(hopProgress * Math.PI * 4) * 0.14;
        const sScale = 1 - hopY * 0.35;
        shadow.scale.set(0.76 * sScale, 0.68 * sScale, 1);
        return;
      }

      shadow.scale.set(0.76, 0.68, 1);

      if (moveFactor > 0.04) {
        walkPhase += dt * (7.2 + moveFactor * 5.2);
        const swing = Math.sin(walkPhase) * 0.72 * moveFactor;
        const bounce = Math.abs(Math.sin(walkPhase)) * 0.085 * moveFactor;

        bodyPivot.position.y = bounce;
        torsoGroup.rotation.x = 0.11 * moveFactor;
        torsoGroup.rotation.z = Math.cos(walkPhase) * 0.045 * moveFactor;
        headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, 0, 6, dt);
        headGroup.rotation.x = -0.05 * moveFactor;

        legL.rotation.x = swing;
        legR.rotation.x = -swing;
        armL.rotation.x = -swing * 0.85;
        armR.rotation.x = swing * 0.85;
        armL.rotation.z = 0.09;
        armR.rotation.z = -0.09;
      } else {
        // Calm living idle breathing + subtle curious glance
        const breath = Math.sin(elapsed * 2.2);
        bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, breath * 0.015, 8, dt);
        torsoGroup.rotation.x = THREE.MathUtils.damp(torsoGroup.rotation.x, 0, 8, dt);
        torsoGroup.rotation.z = THREE.MathUtils.damp(torsoGroup.rotation.z, Math.sin(elapsed * 0.9) * 0.018, 6, dt);
        headGroup.rotation.y = Math.sin(elapsed * 0.65) * 0.14;
        headGroup.rotation.x = Math.sin(elapsed * 1.1) * 0.03;

        legL.rotation.x = THREE.MathUtils.damp(legL.rotation.x, 0, 10, dt);
        legR.rotation.x = THREE.MathUtils.damp(legR.rotation.x, 0, 10, dt);
        armL.rotation.x = THREE.MathUtils.damp(armL.rotation.x, 0, 10, dt);
        armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, 0, 10, dt);
        armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, 0.08 + breath * 0.02, 8, dt);
        armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z, -0.08 - breath * 0.02, 8, dt);
      }
    },
    dispose() {
      faceTex.dispose();
      faceMat.dispose();
    },
  };
}

// ============================================================================
// Dynamic 4-Cycle Sky Dome + Sculpted Distant Mt. Fuji + Sun/Moon + Misty Hills
// ============================================================================
export interface TwilightBackdropBundle {
  group: THREE.Group;
  skyMat: THREE.ShaderMaterial;
  fujiMat: THREE.ShaderMaterial;
  farHillMat: THREE.MeshBasicMaterial;
  nearHillMat: THREE.MeshBasicMaterial;
  starsMesh: THREE.Points;
  starsMat: THREE.PointsMaterial;
  starColors: Float32Array;
  starBaseColors: Float32Array;
  starPhases: Float32Array;
  starColorAttr: THREE.BufferAttribute;
  moonGroup: THREE.Group;
  moonHaloMat: THREE.SpriteMaterial;
  moonDiscMat: THREE.MeshBasicMaterial;
  sunGroup: THREE.Group;
  sunHaloMat: THREE.SpriteMaterial;
  sunDiscMat: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
}

export function createTwilightBackdrop(): TwilightBackdropBundle {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];

  // 1. Custom GLSL 3-stop Dynamic Sky Dome (morning / afternoon / evening / night)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color('#3E3A6C') },
      uMid: { value: new THREE.Color('#9C526D') },
      uHorizon: { value: new THREE.Color('#F39460') },
      uAmber: { value: new THREE.Color('#FFC576') },
      uBelow: { value: new THREE.Color('#241F30') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uAmber;
      uniform vec3 uBelow;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;

        vec3 sky = mix(uHorizon, uMid, smoothstep(-0.02, 0.25, h));
        sky = mix(sky, uZenith, smoothstep(0.18, 0.68, h));

        float northGlow = smoothstep(-0.15, 0.92, -d.z);
        float horizonBand = exp(-abs(h - 0.03) * 9.0) * northGlow;
        sky = mix(sky, uAmber, horizonBand * 0.52);

        float cloudBand = smoothstep(0.05, 0.19, h) * smoothstep(0.45, 0.16, h) * northGlow;
        float wisp = sin(d.x * 8.5 + uTime * 0.04) * 0.5 + cos(d.x * 14.0 - h * 22.0 - uTime * 0.025) * 0.5;
        vec3 cloudCol = mix(uAmber, vec3(1.0, 0.96, 0.94), 0.45);
        sky = mix(sky, cloudCol, smoothstep(0.32, 0.92, wisp) * cloudBand * 0.18);

        sky = mix(sky, uBelow, smoothstep(0.01, -0.15, h));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(105, 36, 24), skyMat);
  skyDome.raycast = () => {};
  group.add(skyDome);

  // 2. Gentle Upper-Sky Starfield (fades in during evening/night)
  const starCanvas = document.createElement('canvas');
  starCanvas.width = starCanvas.height = 48;
  const sCtx = starCanvas.getContext('2d');
  if (sCtx) {
    const grd = sCtx.createRadialGradient(24, 24, 0, 24, 24, 22);
    grd.addColorStop(0, 'rgba(255,252,245,1)');
    grd.addColorStop(0.38, 'rgba(245,232,210,0.6)');
    grd.addColorStop(1, 'rgba(245,232,210,0)');
    sCtx.fillStyle = grd;
    sCtx.fillRect(0, 0, 48, 48);
  }
  const starTex = new THREE.CanvasTexture(starCanvas);
  starTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(starTex);

  const starCount = 180;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starBaseColors = new Float32Array(starCount * 3);
  const starPhases = new Float32Array(starCount);
  const starPal = [new THREE.Color('#FFF8EC'), new THREE.Color('#F7D79D'), new THREE.Color('#D5E2FA')];

  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const elev = 0.22 + Math.random() * 0.74;
    const sinPhi = Math.sqrt(Math.max(0, 1 - elev * elev));
    const r = 78 + Math.random() * 8;
    starPos[i * 3] = r * sinPhi * Math.cos(theta);
    starPos[i * 3 + 1] = r * elev;
    starPos[i * 3 + 2] = r * sinPhi * Math.sin(theta);

    const c = starPal[i % starPal.length];
    starBaseColors[i * 3] = starColors[i * 3] = c.r;
    starBaseColors[i * 3 + 1] = starColors[i * 3 + 1] = c.g;
    starBaseColors[i * 3 + 2] = starColors[i * 3 + 2] = c.b;
    starPhases[i] = Math.random() * Math.PI * 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starColorAttr = new THREE.BufferAttribute(starColors, 3);
  starGeo.setAttribute('color', starColorAttr);
  const starsMat = new THREE.PointsMaterial({
    size: 0.56,
    map: starTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const starsMesh = new THREE.Points(starGeo, starsMat);
  starsMesh.raycast = () => {};
  group.add(starsMesh);

  // 3. Soft Moon Disc & Halo (night & twilight)
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = moonCanvas.height = 128;
  const mCtx = moonCanvas.getContext('2d');
  if (mCtx) {
    const grd = mCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255, 248, 228, 0.96)');
    grd.addColorStop(0.28, 'rgba(210, 224, 255, 0.45)');
    grd.addColorStop(0.65, 'rgba(130, 152, 220, 0.14)');
    grd.addColorStop(1, 'rgba(19, 25, 50, 0)');
    mCtx.fillStyle = grd;
    mCtx.fillRect(0, 0, 128, 128);
  }
  const moonTex = new THREE.CanvasTexture(moonCanvas);
  moonTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(moonTex);

  const moonGroup = new THREE.Group();
  moonGroup.position.set(-14, 12.2, -56);
  const moonHaloMat = new THREE.SpriteMaterial({
    map: moonTex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(16, 16, 1);
  moonHalo.raycast = () => {};
  moonGroup.add(moonHalo);

  const moonDiscMat = new THREE.MeshBasicMaterial({
    color: 0xfff4d8,
    transparent: true,
    opacity: 1,
    fog: false,
    toneMapped: false,
  });
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 36), moonDiscMat);
  moonDisc.position.z = 0.2;
  moonDisc.raycast = () => {};
  moonGroup.add(moonDisc);
  group.add(moonGroup);

  // 4. Radiant Sun Disc & Warm Glare Corona (morning / afternoon / evening)
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = sunCanvas.height = 128;
  const sunCtx = sunCanvas.getContext('2d');
  if (sunCtx) {
    const grd = sunCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255, 252, 236, 1)');
    grd.addColorStop(0.24, 'rgba(255, 220, 148, 0.65)');
    grd.addColorStop(0.55, 'rgba(255, 168, 96, 0.22)');
    grd.addColorStop(1, 'rgba(255, 148, 82, 0)');
    sunCtx.fillStyle = grd;
    sunCtx.fillRect(0, 0, 128, 128);
  }
  const sunTex = new THREE.CanvasTexture(sunCanvas);
  sunTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(sunTex);

  const sunGroup = new THREE.Group();
  sunGroup.position.set(14, 11.8, -56);
  const sunHaloMat = new THREE.SpriteMaterial({
    map: sunTex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunHalo = new THREE.Sprite(sunHaloMat);
  sunHalo.scale.set(22, 22, 1);
  sunHalo.raycast = () => {};
  sunGroup.add(sunHalo);

  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: 0xfff7e2,
    transparent: true,
    opacity: 1,
    fog: false,
    toneMapped: false,
  });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 36), sunDiscMat);
  sunDisc.position.z = 0.2;
  sunDisc.raycast = () => {};
  sunGroup.add(sunDisc);
  group.add(sunGroup);

  // 5. Sculpted Concave LatheGeometry Mount Fuji (height 7.2, baseR 24, z = -58 — cleanly below top HUD bar on both 390x844 & 1440x900!)
  const profile: THREE.Vector2[] = [];
  const fHeight = 7.2;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const r = 1.65 + 20.85 * Math.pow(1 - t, 2.2) + 1.5 * Math.pow(1 - t, 4.5);
    profile.push(new THREE.Vector2(r, t * fHeight));
  }
  profile.push(new THREE.Vector2(0.98, fHeight - 0.15), new THREE.Vector2(0.01, fHeight - 0.2));
  const fujiGeo = new THREE.LatheGeometry(profile, 56);
  const fujiMat = new THREE.ShaderMaterial({
    uniforms: {
      uLightDir: { value: new THREE.Vector3(-0.55, 0.5, 0.45).normalize() },
      uSlopeDark: { value: new THREE.Color('#352A54') },
      uSlopeLit: { value: new THREE.Color('#6A476E') },
      uSnowShadow: { value: new THREE.Color('#B48DB0') },
      uSnowLit: { value: new THREE.Color('#FFD8BF') },
      uMist: { value: new THREE.Color('#9B6070') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying float vH;
      varying float vAng;
      void main() {
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vH = clamp(position.y / 7.2, 0.0, 1.0);
        vAng = atan(position.z, position.x);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDir;
      uniform vec3 uSlopeDark;
      uniform vec3 uSlopeLit;
      uniform vec3 uSnowShadow;
      uniform vec3 uSnowLit;
      uniform vec3 uMist;
      varying vec3 vNormalW;
      varying float vH;
      varying float vAng;
      void main() {
        float ndl = clamp(dot(normalize(vNormalW), normalize(uLightDir)) * 0.55 + 0.45, 0.0, 1.0);
        float snowLine = 0.58 + 0.068 * sin(vAng * 7.0 + 0.4) + 0.036 * cos(vAng * 13.0);
        float snowMask = smoothstep(snowLine - 0.05, snowLine + 0.045, vH);
        vec3 col = mix(mix(uSlopeDark, uSlopeLit, ndl), mix(uSnowShadow, uSnowLit, ndl), snowMask);
        col = mix(col, uMist, smoothstep(0.32, 0.0, vH) * 0.52);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const fujiMesh = new THREE.Mesh(fujiGeo, fujiMat);
  fujiMesh.position.set(7.6, -0.25, -58);
  fujiMesh.raycast = () => {};
  group.add(fujiMesh);

  // 6. Layered Misty Valley Silhouette Hills framing the Northern Backdrop
  const buildHillStrip = (
    width: number,
    z: number,
    mat: THREE.MeshBasicMaterial,
    peakFn: (nx: number) => number,
  ) => {
    const segs = 48;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const nx = (i / segs) * 2 - 1;
      const x = nx * width * 0.5;
      const y = Math.max(0.2, peakFn(nx));
      pos.push(x, -0.6, 2.2, x, y, 0, x, -0.6, -2.2);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 3;
      const b = (i + 1) * 3;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, z);
    mesh.raycast = () => {};
    return mesh;
  };

  const farHillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#4A365A') });
  const nearHillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#2F2C45') });

  group.add(
    buildHillStrip(126, -38, farHillMat, (nx) => {
      const valley = 1 - Math.exp(-Math.pow((nx - 0.1) / 0.26, 2));
      return (3.6 + Math.sin(nx * 6.5 + 0.5) * 1.15 + Math.abs(nx) * 2.8) * (0.16 + 0.84 * valley);
    }),
  );
  group.add(
    buildHillStrip(106, -27, nearHillMat, (nx) => {
      const open = Math.pow(Math.min(1, Math.abs(nx) / 0.36), 1.8);
      return (2.9 + Math.cos(nx * 8.2 - 0.7) * 0.78 + Math.abs(nx) * 1.8) * open;
    }),
  );

  return {
    group,
    skyMat,
    fujiMat,
    farHillMat,
    nearHillMat,
    starsMesh,
    starsMat,
    starColors,
    starBaseColors,
    starPhases,
    starColorAttr,
    moonGroup,
    moonHaloMat,
    moonDiscMat,
    sunGroup,
    sunHaloMat,
    sunDiscMat,
    textures,
  };
}
