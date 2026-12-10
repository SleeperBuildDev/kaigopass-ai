// Open-World Procedural PBR Materials, Animated Water Shader, Burmese/Japanese Signboards
// & Iconic Blocky Website Voxel Character / Shiba Inu Builder (Zero Spheres/Capsules, Zero Emojis).

import * as THREE from 'three';
import { KYOTO, VoxelBuilder, shade, type ToonKit } from '../components/kaigoVoxel';
import type {
  BlockyFaceExpression,
  BlockyNpcAppearance,
  WorldNpcDef,
} from './worldTypes';

// ============================================================================
// Procedural Canvas Texture Helpers (Mobile-Fast, Anisotropy <= 4, Zero Glare)
// ============================================================================
function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  aniso: number,
  ownedTex: THREE.Texture[],
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(4, aniso));
  tex.needsUpdate = true;
  ownedTex.push(tex);
  return tex;
}

function deterministicRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawWetCobblestone(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(101);
    ctx.fillStyle = '#2B2D38';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;

    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const x = c * cw + offset + 3;
        const y = r * rh + 3;
        const w = cw - 6;
        const h = rh - 6;
        const shadeVal = 66 + Math.floor(rand() * 24);
        const blueTint = 10 + Math.floor(rand() * 14);
        ctx.fillStyle = `rgb(${shadeVal}, ${shadeVal + 4}, ${shadeVal + blueTint})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 5);
        ctx.fill();

        // Subtle damp edge highlight (kept rich & low-albedo so zero white glare!)
        ctx.fillStyle = 'rgba(155, 178, 208, 0.14)';
        ctx.fillRect(x + 3, y + 2, w - 6, 4);
      }
    }
  }
  return finalizeTexture(canvas, 6, 6, aniso, ownedTex);
}

function drawAsphalt(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(202);
    ctx.fillStyle = '#333642';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i += 1) {
      const x = rand() * 256;
      const y = rand() * 256;
      const v = 38 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 8}, 0.45)`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle tar seam lines
    ctx.strokeStyle = 'rgba(22, 24, 30, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();
  }
  return finalizeTexture(canvas, 6, 6, aniso, ownedTex);
}

function drawSidewalkGranite(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(303);
    ctx.fillStyle = '#9E9689';
    ctx.fillRect(0, 0, 256, 256);
    const cells = 4;
    const step = 256 / cells;
    for (let r = 0; r < cells; r += 1) {
      for (let c = 0; c < cells; c += 1) {
        const delta = Math.floor((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${168 + delta}, ${160 + delta}, ${148 + delta})`;
        ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }
    for (let i = 0; i < 420; i += 1) {
      const v = 120 + Math.floor(rand() * 55);
      ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 10}, 0.25)`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  }
  return finalizeTexture(canvas, 4, 4, aniso, ownedTex);
}

function drawMossyCanalWall(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(404);
    ctx.fillStyle = '#383A40';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 6;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      const cols = 4;
      const cw = 256 / cols;
      const off = (r % 2) * (cw * 0.45);
      for (let c = -1; c <= cols; c += 1) {
        const x = c * cw + off + 3;
        const y = r * rh + 3;
        const base = 78 + Math.floor(rand() * 28);
        ctx.fillStyle = `rgb(${base}, ${base + 4}, ${base + 6})`;
        ctx.fillRect(x, y, cw - 6, rh - 6);
        if (r >= 2 && rand() > 0.35) {
          ctx.fillStyle = 'rgba(68, 114, 72, 0.42)';
          ctx.fillRect(x, y + rh - 14, cw - 6, 8);
        }
      }
    }
  }
  return finalizeTexture(canvas, 4, 1, aniso, ownedTex);
}

function drawWoodPlanks(
  baseHex: string,
  grainHex: string,
  seed: number,
  aniso: number,
  ownedTex: THREE.Texture[],
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const planks = 8;
    const pw = 256 / planks;
    for (let p = 0; p < planks; p += 1) {
      ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(p * pw, 0, pw, 256);
      ctx.strokeStyle = grainHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p * pw, 0);
      ctx.lineTo(p * pw, 256);
      ctx.stroke();

      for (let g = 0; g < 6; g += 1) {
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        const gx = p * pw + 4 + rand() * (pw - 8);
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + 3, 85, gx - 3, 170, gx, 256);
        ctx.stroke();
      }
    }
  }
  return finalizeTexture(canvas, 2, 2, aniso, ownedTex);
}

function drawStuccoPlaster(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(505);
    ctx.fillStyle = '#E6D9C2';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 950; i += 1) {
      const a = 0.03 + rand() * 0.05;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,248,236,${a})` : `rgba(145,126,102,${a})`;
      ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 5, 2 + rand() * 4);
    }
  }
  return finalizeTexture(canvas, 2, 2, aniso, ownedTex);
}

function drawKawaraTiles(baseHex: string, ribHex: string, aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const cols = 8;
    const rows = 8;
    const cw = 256 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = ribHex;
        ctx.fillRect(c * cw + cw * 0.65, r * rh, cw * 0.25, rh);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(c * cw, r * rh + rh - 4, cw, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(c * cw + 2, r * rh + 2, cw * 0.55, 3);
      }
    }
  }
  return finalizeTexture(canvas, 3, 3, aniso, ownedTex);
}

function drawShojiGrid(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const grd = ctx.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#FFF1C6');
    grd.addColorStop(1, '#F6D58E');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#5B3A24';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);
    ctx.lineWidth = 5;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 64, 0);
      ctx.lineTo(i * 64, 256);
      ctx.moveTo(0, i * 64);
      ctx.lineTo(256, i * 64);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, 1, 1, aniso, ownedTex);
}

function drawGlassCurtainWall(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(606);
    ctx.fillStyle = '#243C54';
    ctx.fillRect(0, 0, 256, 256);
    const cols = 4;
    const rows = 4;
    const cw = 256 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const lit = rand() > 0.42;
        ctx.fillStyle = lit ? '#6FA0B8' : '#2E4C6A';
        ctx.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
        if (lit) {
          ctx.fillStyle = 'rgba(255, 232, 174, 0.38)';
          ctx.fillRect(c * cw + 6, r * rh + rh * 0.48, cw - 12, rh * 0.38);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(c * cw + 6, r * rh + 6);
        ctx.lineTo(c * cw + cw * 0.55, r * rh + 6);
        ctx.lineTo(c * cw + 6, r * rh + rh * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  return finalizeTexture(canvas, 3, 4, aniso, ownedTex);
}

function drawMeadowGround(baseHex: string, accentHex: string, seed: number, aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = deterministicRand(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i += 1) {
      const x = rand() * 256;
      const y = rand() * 256;
      ctx.fillStyle = rand() > 0.45 ? accentHex : 'rgba(20, 42, 32, 0.25)';
      ctx.fillRect(x, y, 4 + rand() * 6, 3 + rand() * 5);
    }
  }
  return finalizeTexture(canvas, 12, 12, aniso, ownedTex);
}

function drawZenGravel(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#CFC8BC';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(110, 102, 92, 0.28)';
      ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = 'rgba(255, 252, 245, 0.25)';
      ctx.fillRect(0, y + 4, 256, 3);
    }
  }
  return finalizeTexture(canvas, 5, 5, aniso, ownedTex);
}

function drawTatami(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#9FAA6E';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(42,60,34,0.08)';
      ctx.fillRect(0, y, 256, 2);
    }
    ctx.fillStyle = '#334C3A';
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillRect(0, 244, 256, 12);
    ctx.fillRect(0, 0, 12, 256);
    ctx.fillRect(244, 0, 12, 256);
  }
  return finalizeTexture(canvas, 3, 2, aniso, ownedTex);
}

function drawClinicTile(aniso: number, ownedTex: THREE.Texture[]): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#DAE4E2';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#B8C8C6';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 64, 0);
      ctx.lineTo(i * 64, 256);
      ctx.moveTo(0, i * 64);
      ctx.lineTo(256, i * 64);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, 4, 4, aniso, ownedTex);
}

function createAnimatedWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLampGlow: { value: 0.4 },
      uShallowColor: { value: new THREE.Color('#2E8A99') },
      uDeepColor: { value: new THREE.Color('#194D63') },
      uHighlightColor: { value: new THREE.Color('#BCE7EC') },
      uLanternColor: { value: new THREE.Color('#FFBE66') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vWorldXZ;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.45 + uTime * 1.45) * 0.032 + cos(wp.z * 0.55 - uTime * 1.15) * 0.024;
        wp.y += w;
        vWorldXZ = wp.xz;
        vWave = w;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLampGlow;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uLanternColor;
      varying vec2 vWorldXZ;
      varying float vWave;
      void main() {
        float r1 = sin(vWorldXZ.x * 1.35 + uTime * 1.8 + sin(vWorldXZ.y * 0.9));
        float r2 = cos(vWorldXZ.y * 1.65 - uTime * 1.35 + cos(vWorldXZ.x * 0.7));
        float ripple = (r1 * r2) * 0.5 + 0.5;
        vec3 base = mix(uDeepColor, uShallowColor, clamp(ripple * 0.7 + vWave * 6.0 + 0.25, 0.0, 1.0));
        float crest = smoothstep(0.82, 0.97, ripple);
        vec3 col = mix(base, uHighlightColor, crest * 0.34);
        float lanternShimmer = smoothstep(0.76, 0.98, sin(vWorldXZ.x * 0.6 + uTime * 0.9) * 0.5 + 0.5);
        col += uLanternColor * lanternShimmer * crest * uLampGlow * 0.45;
        gl_FragColor = vec4(col, 0.9);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

// ============================================================================
// World Material Pack Interface & Factory
// ============================================================================
export interface WorldMaterialPack {
  wetCobblestone: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  asphaltMarkingYellow: THREE.MeshStandardMaterial;
  asphaltMarkingWhite: THREE.MeshStandardMaterial;
  sidewalkTile: THREE.MeshStandardMaterial;
  mossyCanalWall: THREE.MeshStandardMaterial;
  water: THREE.ShaderMaterial;
  cedarWood: THREE.MeshStandardMaterial;
  yakisugiWood: THREE.MeshStandardMaterial;
  stuccoPlaster: THREE.MeshStandardMaterial;
  kawaraIndigo: THREE.MeshStandardMaterial;
  kawaraRed: THREE.MeshStandardMaterial;
  kawaraSlate: THREE.MeshStandardMaterial;
  shojiWindowGlow: THREE.MeshStandardMaterial;
  glassCurtainWall: THREE.MeshStandardMaterial;
  meadowGround: THREE.MeshStandardMaterial;
  mountainGround: THREE.MeshStandardMaterial;
  zenGravel: THREE.MeshStandardMaterial;
  woodFloor: THREE.MeshStandardMaterial;
  tatamiFloor: THREE.MeshStandardMaterial;
  clinicTile: THREE.MeshStandardMaterial;
  doorPadGlow: THREE.MeshStandardMaterial;
  crimsonLacquer: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  sakuraPink: THREE.MeshStandardMaterial;
  autumnMaple: THREE.MeshStandardMaterial;
  bambooGreen: THREE.MeshStandardMaterial;
  haloTexture: THREE.CanvasTexture;
  updateWater: (t: number, lamps: number) => void;
  setLampIntensity: (lamps: number) => void;
  dispose: () => void;
}

export function createGlowHaloTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(128, 128);
  if (ctx) {
    const grd = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(255, 240, 196, 0.92)');
    grd.addColorStop(0.32, 'rgba(255, 196, 102, 0.45)');
    grd.addColorStop(0.7, 'rgba(255, 148, 66, 0.14)');
    grd.addColorStop(1, 'rgba(255, 148, 66, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorldMaterials(maxAnisotropy = 4): WorldMaterialPack {
  const aniso = Math.max(1, Math.min(4, maxAnisotropy));
  const ownedTex: THREE.Texture[] = [];
  const ownedMats: THREE.Material[] = [];

  const track = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const wetCobblestone = track(
    new THREE.MeshStandardMaterial({
      map: drawWetCobblestone(aniso, ownedTex),
      roughness: 0.64,
      metalness: 0.08,
    }),
  );

  const asphaltRoad = track(
    new THREE.MeshStandardMaterial({
      map: drawAsphalt(aniso, ownedTex),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const asphaltMarkingYellow = track(
    new THREE.MeshStandardMaterial({
      color: '#E5B243',
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const asphaltMarkingWhite = track(
    new THREE.MeshStandardMaterial({
      color: '#E7E4DC',
      roughness: 0.8,
      metalness: 0.0,
    }),
  );

  const sidewalkTile = track(
    new THREE.MeshStandardMaterial({
      map: drawSidewalkGranite(aniso, ownedTex),
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const mossyCanalWall = track(
    new THREE.MeshStandardMaterial({
      map: drawMossyCanalWall(aniso, ownedTex),
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const water = track(createAnimatedWaterMaterial());

  const cedarWood = track(
    new THREE.MeshStandardMaterial({
      map: drawWoodPlanks('#A67145', '#6E4526', 701, aniso, ownedTex),
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const yakisugiWood = track(
    new THREE.MeshStandardMaterial({
      map: drawWoodPlanks('#372B2E', '#1F171A', 702, aniso, ownedTex),
      roughness: 0.86,
      metalness: 0.03,
    }),
  );

  const stuccoPlaster = track(
    new THREE.MeshStandardMaterial({
      map: drawStuccoPlaster(aniso, ownedTex),
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const kawaraIndigo = track(
    new THREE.MeshStandardMaterial({
      map: drawKawaraTiles('#313C59', '#222A40', aniso, ownedTex),
      roughness: 0.74,
      metalness: 0.08,
    }),
  );

  const kawaraRed = track(
    new THREE.MeshStandardMaterial({
      map: drawKawaraTiles('#8C3A36', '#612422', aniso, ownedTex),
      roughness: 0.74,
      metalness: 0.06,
    }),
  );

  const kawaraSlate = track(
    new THREE.MeshStandardMaterial({
      map: drawKawaraTiles('#484D5B', '#30343F', aniso, ownedTex),
      roughness: 0.76,
      metalness: 0.08,
    }),
  );

  const shojiTex = drawShojiGrid(aniso, ownedTex);
  const shojiWindowGlow = track(
    new THREE.MeshStandardMaterial({
      map: shojiTex,
      emissive: new THREE.Color('#FFD07A'),
      emissiveMap: shojiTex,
      emissiveIntensity: 0.55,
      roughness: 0.65,
      metalness: 0.0,
    }),
  );

  const glassTex = drawGlassCurtainWall(aniso, ownedTex);
  const glassCurtainWall = track(
    new THREE.MeshStandardMaterial({
      map: glassTex,
      emissive: new THREE.Color('#8EC4D8'),
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.25,
    }),
  );

  const meadowGround = track(
    new THREE.MeshStandardMaterial({
      map: drawMeadowGround('#395B48', '#487058', 801, aniso, ownedTex),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const mountainGround = track(
    new THREE.MeshStandardMaterial({
      map: drawMeadowGround('#2E4F3D', '#3D6349', 802, aniso, ownedTex),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const zenGravel = track(
    new THREE.MeshStandardMaterial({
      map: drawZenGravel(aniso, ownedTex),
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const woodFloor = track(
    new THREE.MeshStandardMaterial({
      map: drawWoodPlanks('#BA8756', '#835833', 709, aniso, ownedTex),
      roughness: 0.8,
      metalness: 0.02,
    }),
  );

  const tatamiFloor = track(
    new THREE.MeshStandardMaterial({
      map: drawTatami(aniso, ownedTex),
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const clinicTile = track(
    new THREE.MeshStandardMaterial({
      map: drawClinicTile(aniso, ownedTex),
      roughness: 0.76,
      metalness: 0.02,
    }),
  );

  const doorPadGlow = track(
    new THREE.MeshStandardMaterial({
      color: '#F4C668',
      emissive: new THREE.Color('#F0A63A'),
      emissiveIntensity: 0.55,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );

  const crimsonLacquer = track(
    new THREE.MeshStandardMaterial({
      color: '#C73B35',
      roughness: 0.48,
      metalness: 0.08,
    }),
  );

  const goldTrim = track(
    new THREE.MeshStandardMaterial({
      color: '#E8B34C',
      roughness: 0.36,
      metalness: 0.52,
    }),
  );

  const concrete = track(
    new THREE.MeshStandardMaterial({
      color: '#8E8C88',
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const darkMetal = track(
    new THREE.MeshStandardMaterial({
      color: '#2D323D',
      roughness: 0.5,
      metalness: 0.45,
    }),
  );

  const whiteTrim = track(
    new THREE.MeshStandardMaterial({
      color: '#EAE5DC',
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const foliageGreen = track(
    new THREE.MeshStandardMaterial({
      color: '#3F7D4E',
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const sakuraPink = track(
    new THREE.MeshStandardMaterial({
      color: '#F2A9C0',
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const autumnMaple = track(
    new THREE.MeshStandardMaterial({
      color: '#C94B38',
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const bambooGreen = track(
    new THREE.MeshStandardMaterial({
      color: '#4F915B',
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const haloTexture = createGlowHaloTexture();
  ownedTex.push(haloTexture);

  const setLampIntensity = (lamps: number) => {
    const clamped = Math.max(0.12, Math.min(1.4, lamps));
    shojiWindowGlow.emissiveIntensity = 0.24 + clamped * 0.72;
    glassCurtainWall.emissiveIntensity = 0.1 + clamped * 0.36;
    doorPadGlow.emissiveIntensity = 0.32 + clamped * 0.45;
    water.uniforms.uLampGlow.value = clamped;
  };

  const updateWater = (t: number, lamps: number) => {
    water.uniforms.uTime.value = t;
    setLampIntensity(lamps);
  };

  return {
    wetCobblestone,
    asphaltRoad,
    asphaltMarkingYellow,
    asphaltMarkingWhite,
    sidewalkTile,
    mossyCanalWall,
    water,
    cedarWood,
    yakisugiWood,
    stuccoPlaster,
    kawaraIndigo,
    kawaraRed,
    kawaraSlate,
    shojiWindowGlow,
    glassCurtainWall,
    meadowGround,
    mountainGround,
    zenGravel,
    woodFloor,
    tatamiFloor,
    clinicTile,
    doorPadGlow,
    crimsonLacquer,
    goldTrim,
    concrete,
    darkMetal,
    whiteTrim,
    foliageGreen,
    sakuraPink,
    autumnMaple,
    bambooGreen,
    haloTexture,
    updateWater,
    setLampIntensity,
    dispose() {
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTex) t.dispose();
    },
  };
}

// ============================================================================
// Burmese & Japanese Shop Signboard / Neon Sign Canvas Builder (ZERO Emojis!)
// ============================================================================
export interface ShopSignOptions {
  titleMy: string;
  titleJp: string;
  titleEn?: string;
  accentHex: string;
  style?: 'wood' | 'neon_horizontal' | 'neon_vertical' | 'clinic' | 'corporate' | 'shrine';
  width?: number;
  height?: number;
}

export interface ShopSignBundle {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  material: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createShopSignCanvas(opts: ShopSignOptions): ShopSignBundle {
  const style = opts.style ?? 'wood';
  const isVertical = style === 'neon_vertical';
  const w = opts.width ?? (isVertical ? 192 : 512);
  const h = opts.height ?? (isVertical ? 512 : 192);
  const { canvas, ctx } = makeCanvas(w, h);

  if (ctx) {
    const bg =
      style === 'clinic'
        ? '#F4F9F8'
        : style === 'corporate'
          ? '#16243A'
          : style === 'shrine'
            ? '#2C1416'
            : style.startsWith('neon')
              ? '#161326'
              : '#1E1A26';
    const textMain = style === 'clinic' ? '#173A3A' : '#FAF4E8';
    const textSub = style === 'clinic' ? '#2A7B76' : style.startsWith('neon') ? opts.accentHex : '#F0C674';

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 18);
    ctx.fill();

    ctx.lineWidth = style.startsWith('neon') ? 9 : 8;
    ctx.strokeStyle = opts.accentHex;
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = style === 'clinic' ? 'rgba(42,123,118,0.35)' : 'rgba(240,198,116,0.45)';
    ctx.beginPath();
    ctx.roundRect(16, 16, w - 32, h - 32, 12);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isVertical) {
      // Crisp vertical Japanese neon kanji stack + Burmese footer
      const chars = Array.from(opts.titleJp.trim()).slice(0, 6);
      const stepY = (h - 140) / Math.max(1, chars.length);
      ctx.font = '800 44px "Noto Sans JP", sans-serif';
      ctx.fillStyle = textMain;
      chars.forEach((ch, idx) => {
        ctx.fillText(ch, w * 0.5, 58 + idx * stepY + stepY * 0.45, w - 36);
      });
      ctx.font = '700 24px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillStyle = textSub;
      ctx.fillText(opts.titleMy, w * 0.5, h - 46, w - 28);
    } else {
      ctx.font = '700 38px "MM Khyay", "MM Sanpya", "MM Padauk", sans-serif';
      ctx.fillStyle = textMain;
      ctx.fillText(opts.titleMy, w * 0.5, h * 0.39, w - 58);

      ctx.font = '700 28px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = textSub;
      const subLine = opts.titleEn ? `${opts.titleJp}  |  ${opts.titleEn}` : opts.titleJp;
      ctx.fillText(subLine, w * 0.5, h * 0.74, w - 58);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 2;
  texture.needsUpdate = true;

  const emissiveBoost = style.startsWith('neon') ? 0.85 : style === 'corporate' ? 0.45 : 0.25;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: texture,
    emissiveIntensity: emissiveBoost,
    roughness: 0.55,
    metalness: 0.05,
  });

  return {
    canvas,
    texture,
    material,
    dispose() {
      material.dispose();
      texture.dispose();
    },
  };
}

// ============================================================================
// Floating Quest / Event / Chat Beacon Sprite Texture (ZERO Emojis!)
// ============================================================================
export function createBeaconTexture(mode: 'chat' | 'quest' | 'event' = 'chat'): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(128, 128);
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const fill = mode === 'event' ? '#E5534B' : mode === 'quest' ? '#F0B44C' : '#FFF6DF';
    const rim = mode === 'event' ? '#FFF1E8' : '#221926';

    ctx.fillStyle = fill;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(22, 14, 84, 72, 20);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(52, 84);
    ctx.lineTo(64, 108);
    ctx.lineTo(76, 84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (mode === 'chat') {
      ctx.fillStyle = '#C97B24';
      for (const x of [44, 64, 84]) {
        ctx.beginPath();
        ctx.arc(x, 50, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Crisp exclamation mark for Quest / Live Event
      ctx.fillStyle = mode === 'event' ? '#FFFFFF' : '#221926';
      ctx.beginPath();
      ctx.roundRect(57, 26, 14, 30, 6);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(64, 68, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Iconic Website Blocky Voxel Character & Shiba Inu Builder
// 100% matching src/components/kaigoNpcs.ts — ZERO spheres/capsules!
// ============================================================================
function drawBlockyHumanFace(
  ctx: CanvasRenderingContext2D,
  app: BlockyNpcAppearance,
  expression: BlockyFaceExpression,
  blink: boolean,
): void {
  const s = 128;
  ctx.fillStyle = app.skinHex;
  ctx.fillRect(0, 0, s, s);

  // Rosy warm cheeks
  ctx.fillStyle = KYOTO.blush;
  ctx.globalAlpha = expression === 'happy' ? 0.65 : expression === 'angry' ? 0.25 : 0.42;
  ctx.beginPath();
  ctx.ellipse(29, 82, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(99, 82, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eyes
  ctx.strokeStyle = '#241B22';
  ctx.fillStyle = '#241B22';
  ctx.lineCap = 'round';

  if (expression === 'happy' || (expression === 'normal' && app.elderSmile)) {
    ctx.lineWidth = 5.5;
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.arc(ex, 66, 9.5, Math.PI * 1.12, Math.PI * 1.88);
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
  } else if (expression === 'shocked') {
    for (const ex of [42, 86]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, 62, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#241B22';
      ctx.beginPath();
      ctx.arc(ex, 62, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.ellipse(ex, 62, 8, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.4, 58, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 2.8, 66, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241B22';
    }
  }

  // Eyebrows per expression
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = app.hairStyle === 'silver_bun' ? '#8C8996' : '#2D2228';
  ctx.beginPath();
  if (expression === 'angry') {
    ctx.moveTo(31, 42);
    ctx.lineTo(52, 49);
    ctx.moveTo(97, 42);
    ctx.lineTo(76, 49);
  } else if (expression === 'worried') {
    ctx.moveTo(31, 48);
    ctx.lineTo(52, 41);
    ctx.moveTo(97, 48);
    ctx.lineTo(76, 41);
  } else if (expression === 'shocked') {
    ctx.moveTo(32, 39);
    ctx.quadraticCurveTo(42, 33, 52, 39);
    ctx.moveTo(76, 39);
    ctx.quadraticCurveTo(86, 33, 96, 39);
  } else {
    ctx.moveTo(33, 45);
    ctx.quadraticCurveTo(42, 41, 51, 45);
    ctx.moveTo(77, 45);
    ctx.quadraticCurveTo(86, 41, 95, 45);
  }
  ctx.stroke();

  // Optional thin round glasses
  if (app.glasses) {
    ctx.strokeStyle = '#4B362E';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(42, 62, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(86, 62, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(58, 62);
    ctx.lineTo(70, 62);
    ctx.stroke();
  }

  // Optional mustache
  if (app.mustache) {
    ctx.fillStyle = '#382C2A';
    ctx.beginPath();
    ctx.ellipse(52, 82, 14, 6.5, -0.18, 0, Math.PI * 2);
    ctx.ellipse(76, 82, 14, 6.5, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth per expression
  ctx.strokeStyle = '#3B2326';
  ctx.lineWidth = 4.2;
  const mouthY = app.mustache ? 90 : 84;
  if (expression === 'happy') {
    ctx.fillStyle = '#D66468';
    ctx.beginPath();
    ctx.arc(64, mouthY - 2, 11, 0.06 * Math.PI, 0.94 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'shocked') {
    ctx.fillStyle = '#B84A52';
    ctx.beginPath();
    ctx.ellipse(64, mouthY + 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'worried' || expression === 'angry') {
    ctx.beginPath();
    ctx.arc(64, mouthY + 9, 10, 1.18 * Math.PI, 1.82 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(64, mouthY - 2, 10, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }
}

function drawBlockyShibaFace(
  ctx: CanvasRenderingContext2D,
  expression: BlockyFaceExpression,
  blink: boolean,
  managerMode: boolean,
): void {
  const s = 128;
  ctx.fillStyle = '#D98A46';
  ctx.fillRect(0, 0, s, s);

  // Cream muzzle & cheeks
  ctx.fillStyle = '#F8EFE0';
  ctx.beginPath();
  ctx.ellipse(64, 96, 56, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(34, 84, 24, 20, 0, 0, Math.PI * 2);
  ctx.ellipse(94, 84, 24, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic Shiba maro eyebrow dots
  ctx.fillStyle = '#FAF2E4';
  ctx.beginPath();
  ctx.ellipse(42, 42, 8, 6, -0.2, 0, Math.PI * 2);
  ctx.ellipse(86, 42, 8, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#241B22';
  ctx.fillStyle = '#241B22';
  ctx.lineCap = 'round';
  if (expression === 'happy') {
    ctx.lineWidth = 6;
    for (const ex of [41, 87]) {
      ctx.beginPath();
      ctx.arc(ex, 63, 9.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (blink) {
    ctx.lineWidth = 5;
    for (const ex of [41, 87]) {
      ctx.beginPath();
      ctx.moveTo(ex - 8, 62);
      ctx.quadraticCurveTo(ex, 67, ex + 8, 62);
      ctx.stroke();
    }
  } else {
    for (const ex of [41, 87]) {
      ctx.beginPath();
      ctx.arc(ex, 61, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.5, 57.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241B22';
    }
  }

  // Executive Manager Mochi serious glasses!
  if (managerMode) {
    ctx.strokeStyle = '#2C2228';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(26, 49, 30, 22);
    ctx.strokeRect(72, 49, 30, 22);
    ctx.beginPath();
    ctx.moveTo(56, 60);
    ctx.lineTo(72, 60);
    ctx.stroke();
  }

  // Button nose
  ctx.fillStyle = '#261C22';
  ctx.beginPath();
  ctx.ellipse(64, 78, 9.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Doggy W-mouth
  ctx.strokeStyle = '#382224';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 85);
  ctx.lineTo(64, 92);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54, 93, 10, 0.05 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(74, 93, 10, 0.15 * Math.PI, 0.95 * Math.PI);
  ctx.stroke();

  if (expression === 'happy' || expression === 'shocked') {
    ctx.fillStyle = '#EC7A86';
    ctx.beginPath();
    ctx.ellipse(64, 103, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function renderBlockyNpcPortrait(appearance: BlockyNpcAppearance, accentHex: string): string {
  const { canvas, ctx } = makeCanvas(128, 128);
  if (!ctx) return '';

  // Subtle warm Kyoto card gradient background
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#2B2436');
  bg.addColorStop(1, '#1B1724');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);

  if (appearance.kind === 'shiba') {
    // Ears
    ctx.fillStyle = '#D98A46';
    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(28, 42);
    ctx.lineTo(42, 14);
    ctx.lineTo(54, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(100, 42);
    ctx.lineTo(86, 14);
    ctx.lineTo(74, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Suit shoulders if Manager Mochi
    if (appearance.managerMode) {
      ctx.fillStyle = '#252B3B';
      ctx.fillRect(22, 92, 84, 36);
      ctx.fillStyle = '#FAF8F4';
      ctx.fillRect(54, 92, 20, 36);
      ctx.fillStyle = '#D83B35';
      ctx.fillRect(60, 96, 8, 30);
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(26, 32, 76, 70, 14);
    ctx.clip();
    ctx.translate(26, 32);
    ctx.scale(76 / 128, 70 / 128);
    drawBlockyShibaFace(ctx, 'normal', false, Boolean(appearance.managerMode));
    ctx.restore();

    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(26, 32, 76, 70, 14);
    ctx.stroke();
  } else {
    // Shoulders
    ctx.fillStyle = appearance.topHex;
    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(22, 90, 84, 42, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = appearance.topAccentHex;
    ctx.fillRect(54, 92, 20, 34);

    // Blocky head
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(30, 32, 68, 62, 14);
    ctx.clip();
    ctx.translate(30, 30);
    ctx.scale(68 / 128, 66 / 128);
    drawBlockyHumanFace(ctx, appearance, 'normal', false);
    ctx.restore();

    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(30, 32, 68, 62, 14);
    ctx.stroke();

    // Hair / Hat silhouette
    ctx.fillStyle = appearance.hairHex;
    if (appearance.hairStyle === 'chef_toque') {
      ctx.fillStyle = '#FAF6EE';
      ctx.beginPath();
      ctx.roundRect(30, 14, 68, 26, 8);
      ctx.fill();
      ctx.stroke();
    } else if (appearance.hairStyle === 'police_cap' || appearance.hairStyle === 'railway_cap') {
      ctx.fillStyle = appearance.hatHex ?? '#1D2D4E';
      ctx.beginPath();
      ctx.roundRect(26, 16, 76, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F0B44C';
      ctx.fillRect(28, 32, 72, 5);
    } else if (appearance.hairStyle === 'nurse_cap') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(36, 16, 56, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E5534B';
      ctx.fillRect(61, 19, 6, 12);
      ctx.fillRect(58, 22, 12, 6);
    } else {
      ctx.beginPath();
      ctx.roundRect(28, 22, 72, 22, 9);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  return canvas.toDataURL('image/png');
}

export type BlockyNpcPoseMode = 'idle' | 'walk' | 'talk' | 'wave' | 'cheer' | 'panic' | 'grind';

export interface BlockyNpcRig {
  id: string;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  beaconSprite: THREE.Sprite;
  portraitDataUrl: string;
  setExpression: (expr: BlockyFaceExpression, blink?: boolean) => void;
  updatePose: (mode: BlockyNpcPoseMode, t: number, dt: number, walkSpeed?: number) => void;
  setBeaconVisible: (visible: boolean, mode?: 'chat' | 'quest' | 'event') => void;
  dispose: () => void;
}

export function createBlockyWorldNpc(
  npc: Pick<WorldNpcDef, 'id' | 'accentHex' | 'appearance'>,
  toonKit: ToonKit,
): BlockyNpcRig {
  const app = npc.appearance;
  const scale = app.scale ?? 1.0;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  const root = new THREE.Group();
  root.userData.npcId = npc.id;

  const shadow = toonKit.blobShadow(0.36 * scale, 0.34 * scale, 0.045);
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  const headGroup = new THREE.Group();

  let armL: THREE.Group | undefined;
  let armR: THREE.Group | undefined;
  let legL: THREE.Group | undefined;
  let legR: THREE.Group | undefined;
  let tailGroup: THREE.Group | undefined;
  let earL: THREE.Group | undefined;
  let earR: THREE.Group | undefined;

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 128;
  faceCanvas.height = 128;
  const faceCtx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  ownedTex.push(faceTex);

  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
  ownedMats.push(faceMat);

  let currentExpr: BlockyFaceExpression = 'normal';
  let currentBlink = false;
  let blinkTimer = 1.8 + (npc.id.length % 5) * 0.55;
  let blinkHold = 0;
  let walkPhase = 0;

  const redrawFace = (expr: BlockyFaceExpression, blink: boolean) => {
    if (!faceCtx) return;
    if (app.kind === 'shiba') {
      drawBlockyShibaFace(faceCtx, expr, blink, Boolean(app.managerMode));
    } else {
      drawBlockyHumanFace(faceCtx, app, expr, blink);
    }
    faceTex.needsUpdate = true;
  };
  redrawFace('normal', false);

  if (app.kind === 'shiba') {
    // Iconic Blocky Shiba Inu + Optional Manager Mochi Executive Suit Vest & Red Necktie!
    bodyPivot.add(torsoGroup);
    const bv = new VoxelBuilder();
    const isMgr = Boolean(app.managerMode);

    bv.box(0, 0.24, -0.02, 0.34, 0.36, 0.38, '#D98A46');
    bv.box(0, 0.22, 0.14, 0.24, 0.28, 0.1, '#F8EFE0');
    bv.box(-0.14, 0.12, -0.1, 0.14, 0.22, 0.24, '#CD7C39');
    bv.box(0.14, 0.12, -0.1, 0.14, 0.22, 0.24, '#CD7C39');
    bv.box(-0.09, 0.1, 0.16, 0.1, 0.2, 0.12, '#D98A46');
    bv.box(0.09, 0.1, 0.16, 0.1, 0.2, 0.12, '#D98A46');
    bv.box(-0.09, 0.04, 0.21, 0.105, 0.08, 0.12, '#F8EFE0');
    bv.box(0.09, 0.04, 0.21, 0.105, 0.08, 0.12, '#F8EFE0');

    if (isMgr) {
      // Crisp executive charcoal suit vest + crisp white shirt + iconic red tie + gold pin!
      bv.box(0, 0.26, -0.01, 0.37, 0.26, 0.36, '#23293A');
      bv.box(0, 0.29, 0.175, 0.15, 0.21, 0.04, '#FAF8F4');
      bv.box(0, 0.24, 0.195, 0.055, 0.22, 0.03, '#D83B35');
      bv.box(0.1, 0.32, 0.18, 0.05, 0.03, 0.025, KYOTO.gold);
    } else {
      bv.box(0, 0.39, 0.04, 0.33, 0.07, 0.33, KYOTO.vermilion);
      bv.box(0, 0.34, 0.22, 0.085, 0.085, 0.085, KYOTO.gold);
    }

    const bodyMesh = bv.mesh(toonKit, { outline: true, px: 1.65 });
    ownedGeos.push(bodyMesh.geometry);
    bodyMesh.raycast = () => {};
    torsoGroup.add(bodyMesh);

    headGroup.position.set(0, 0.42, 0.05);
    torsoGroup.add(headGroup);

    const hv = new VoxelBuilder();
    hv.box(0, 0.16, 0, 0.36, 0.32, 0.34, '#D98A46');
    hv.box(0, 0.12, 0.16, 0.2, 0.14, 0.12, '#F8EFE0');
    hv.box(-0.18, 0.12, 0.04, 0.07, 0.14, 0.18, '#F8EFE0');
    hv.box(0.18, 0.12, 0.04, 0.07, 0.14, 0.18, '#F8EFE0');
    const headMesh = hv.mesh(toonKit, { outline: true, px: 1.7 });
    ownedGeos.push(headMesh.geometry);
    headMesh.raycast = () => {};
    headGroup.add(headMesh);

    const buildEar = (side: -1 | 1): THREE.Group => {
      const ep = new THREE.Group();
      ep.position.set(side * 0.13, 0.31, 0.02);
      const ev = new VoxelBuilder();
      ev.box(0, 0.07, 0, 0.11, 0.15, 0.08, '#D98A46');
      ev.box(0, 0.06, 0.032, 0.06, 0.09, 0.03, '#F6DEC8');
      const em = ev.mesh(toonKit, { outline: true, px: 1.5 });
      ownedGeos.push(em.geometry);
      em.raycast = () => {};
      ep.add(em);
      return ep;
    };
    earL = buildEar(1);
    earR = buildEar(-1);
    headGroup.add(earL, earR);

    const shibaFaceGeo = new THREE.PlaneGeometry(0.32, 0.28);
    ownedGeos.push(shibaFaceGeo);
    const facePlane = new THREE.Mesh(shibaFaceGeo, faceMat);
    facePlane.position.set(0, 0.16, 0.175);
    facePlane.raycast = () => {};
    headGroup.add(facePlane);

    tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.28, -0.2);
    torsoGroup.add(tailGroup);
    const tv = new VoxelBuilder();
    tv.boxRot(0, 0.1, -0.06, 0.12, 0.24, 0.12, '#D98A46', -0.45, 0, 0);
    tv.box(0, 0.21, -0.02, 0.13, 0.13, 0.15, '#F8EFE0');
    const tailMesh = tv.mesh(toonKit, { outline: true, px: 1.5 });
    ownedGeos.push(tailMesh.geometry);
    tailMesh.raycast = () => {};
    tailGroup.add(tailMesh);
  } else {
    // Iconic Blocky Website Human Character (flush zero-gap joints!)
    torsoGroup.position.set(0, 0.42, 0);
    bodyPivot.add(torsoGroup);

    const tv = new VoxelBuilder();
    tv.box(0, 0.17, 0, 0.34, 0.35, 0.22, app.topHex);

    if (app.outfitStyle === 'kimono' || app.outfitStyle === 'monk') {
      tv.box(0, 0.24, 0.105, 0.13, 0.18, 0.03, app.topAccentHex);
      tv.box(0, 0.09, 0, 0.37, 0.11, 0.25, app.scarfHex ?? KYOTO.gold);
      tv.box(0, 0.1, -0.14, 0.21, 0.15, 0.09, app.scarfHex ?? KYOTO.gold);
    } else if (app.outfitStyle === 'suit') {
      tv.box(0, 0.2, 0.108, 0.12, 0.25, 0.025, '#FAF8F4');
      tv.box(0, 0.18, 0.124, 0.045, 0.22, 0.02, app.topAccentHex);
      tv.box(0, 0.02, 0, 0.35, 0.05, 0.23, '#221C18');
    } else if (app.outfitStyle === 'police') {
      tv.box(0, 0.2, 0.108, 0.1, 0.22, 0.025, '#152038');
      tv.box(-0.08, 0.24, 0.118, 0.05, 0.05, 0.02, KYOTO.gold);
      tv.box(-0.15, 0.35, 0, 0.09, 0.035, 0.16, KYOTO.gold);
      tv.box(0.15, 0.35, 0, 0.09, 0.035, 0.16, KYOTO.gold);
    } else if (app.outfitStyle === 'konbini') {
      // Iconic horizontal convenience-store uniform stripe!
      tv.box(0, 0.24, 0, 0.355, 0.065, 0.232, app.topAccentHex);
      tv.box(0, 0.17, 0, 0.355, 0.045, 0.232, '#E57A35');
      tv.box(0, 0.03, 0, 0.35, 0.05, 0.23, shade(app.topHex, 0.8));
    } else if (app.outfitStyle === 'nurse' || app.outfitStyle === 'doctor' || app.outfitStyle === 'factory') {
      tv.box(0, 0.2, 0.108, 0.14, 0.26, 0.025, app.topAccentHex);
      tv.box(0.09, 0.26, 0.122, 0.05, 0.02, 0.02, '#E5534B');
      tv.box(0.09, 0.26, 0.122, 0.02, 0.05, 0.02, '#E5534B');
    } else {
      tv.box(0, 0.19, 0.105, 0.12, 0.25, 0.03, app.topAccentHex);
      tv.box(0, 0.02, 0, 0.35, 0.06, 0.23, shade(app.topHex, 0.78));
    }

    if (app.apronHex) {
      tv.box(0, 0.1, 0.118, 0.32, 0.28, 0.03, app.apronHex);
    }
    if (app.scarfHex && app.outfitStyle !== 'kimono' && app.outfitStyle !== 'monk') {
      tv.box(0, 0.33, 0.01, 0.35, 0.075, 0.25, app.scarfHex);
      tv.box(0.08, 0.22, 0.13, 0.08, 0.14, 0.035, shade(app.scarfHex, 0.88));
    }
    if (app.backpackHex) {
      tv.box(0, 0.18, -0.17, 0.26, 0.28, 0.14, app.backpackHex);
      tv.box(0, 0.25, -0.22, 0.27, 0.1, 0.06, shade(app.backpackHex, 0.78));
    }

    const torsoMesh = tv.mesh(toonKit, { outline: true, px: 1.6 });
    ownedGeos.push(torsoMesh.geometry);
    torsoMesh.raycast = () => {};
    torsoGroup.add(torsoMesh);

    // Head + Hair/Hats
    headGroup.position.set(0, 0.37, 0);
    torsoGroup.add(headGroup);

    const hv = new VoxelBuilder();
    hv.box(0, 0.22, 0, 0.41, 0.4, 0.39, app.skinHex);
    hv.box(-0.215, 0.2, 0, 0.05, 0.09, 0.08, shade(app.skinHex, 0.93));
    hv.box(0.215, 0.2, 0, 0.05, 0.09, 0.08, shade(app.skinHex, 0.93));

    switch (app.hairStyle) {
      case 'bob':
        hv.box(0, 0.41, -0.01, 0.46, 0.11, 0.44, app.hairHex);
        hv.box(0, 0.22, -0.18, 0.46, 0.38, 0.1, app.hairHex);
        hv.box(-0.215, 0.22, -0.01, 0.08, 0.34, 0.36, app.hairHex);
        hv.box(0.215, 0.22, -0.01, 0.08, 0.34, 0.36, app.hairHex);
        hv.box(0, 0.36, 0.2, 0.34, 0.09, 0.05, app.hairHex);
        break;
      case 'ponytail':
        hv.box(0, 0.41, -0.01, 0.45, 0.11, 0.44, app.hairHex);
        hv.box(0, 0.24, -0.18, 0.44, 0.34, 0.09, app.hairHex);
        hv.box(-0.21, 0.26, -0.01, 0.075, 0.28, 0.35, app.hairHex);
        hv.box(0.21, 0.26, -0.01, 0.075, 0.28, 0.35, app.hairHex);
        hv.box(0, 0.36, 0.2, 0.33, 0.09, 0.05, app.hairHex);
        hv.box(0, 0.28, -0.25, 0.12, 0.08, 0.08, npc.accentHex);
        hv.boxRot(0, 0.16, -0.32, 0.14, 0.28, 0.13, app.hairHex, 0.24, 0, 0);
        break;
      case 'silver_bun':
        hv.box(0, 0.41, -0.01, 0.45, 0.11, 0.44, app.hairHex);
        hv.box(0, 0.26, -0.18, 0.44, 0.3, 0.09, app.hairHex);
        hv.box(0, 0.48, -0.1, 0.18, 0.16, 0.18, shade(app.hairHex, 0.94));
        hv.box(0, 0.45, -0.12, 0.24, 0.04, 0.04, npc.accentHex);
        break;
      case 'chef_toque':
        hv.box(0, 0.28, -0.18, 0.43, 0.22, 0.08, app.hairHex);
        hv.box(0, 0.43, 0, 0.45, 0.12, 0.44, '#F5EFE5');
        hv.box(0, 0.62, -0.01, 0.5, 0.28, 0.48, '#FAF7F0');
        hv.box(0, 0.77, -0.01, 0.42, 0.09, 0.4, '#FFFFFF');
        break;
      case 'police_cap':
      case 'railway_cap': {
        const capCol = app.hatHex ?? '#1D2D4E';
        hv.box(0, 0.26, -0.18, 0.43, 0.24, 0.08, app.hairHex);
        hv.box(0, 0.42, 0.02, 0.46, 0.09, 0.46, capCol);
        hv.box(0, 0.52, -0.01, 0.5, 0.14, 0.49, shade(capCol, 1.12));
        hv.box(0, 0.44, 0.23, 0.44, 0.045, 0.04, KYOTO.gold);
        hv.box(0, 0.52, 0.24, 0.08, 0.08, 0.03, KYOTO.gold);
        hv.box(0, 0.39, 0.27, 0.42, 0.04, 0.14, '#161A26');
        break;
      }
      case 'nurse_cap':
        hv.box(0, 0.4, -0.01, 0.45, 0.1, 0.43, app.hairHex);
        hv.box(0, 0.24, -0.18, 0.44, 0.32, 0.09, app.hairHex);
        hv.box(0, 0.49, 0.02, 0.34, 0.11, 0.18, '#FAFBFD');
        hv.box(0, 0.49, 0.115, 0.09, 0.028, 0.02, '#E5534B');
        hv.box(0, 0.49, 0.115, 0.028, 0.09, 0.02, '#E5534B');
        break;
      case 'headband':
        hv.box(0, 0.42, -0.01, 0.45, 0.11, 0.43, app.hairHex);
        hv.box(0, 0.26, -0.18, 0.44, 0.3, 0.09, app.hairHex);
        hv.box(0, 0.38, 0, 0.46, 0.075, 0.45, app.hatHex ?? '#FAF5EC');
        hv.box(0, 0.38, 0.23, 0.12, 0.055, 0.025, KYOTO.vermilion);
        break;
      case 'straw_hat':
        hv.box(0, 0.26, -0.18, 0.43, 0.24, 0.08, app.hairHex);
        hv.box(0, 0.42, 0, 0.72, 0.05, 0.72, '#D9B66B');
        hv.box(0, 0.51, 0, 0.44, 0.14, 0.44, '#CFA85A');
        hv.box(0, 0.46, 0, 0.46, 0.05, 0.46, '#C73B35');
        break;
      case 'slick_exec':
        hv.box(0, 0.43, -0.02, 0.45, 0.12, 0.43, app.hairHex);
        hv.box(0, 0.27, -0.18, 0.44, 0.28, 0.09, app.hairHex);
        hv.box(-0.21, 0.32, -0.02, 0.07, 0.18, 0.34, app.hairHex);
        hv.box(0.21, 0.32, -0.02, 0.07, 0.18, 0.34, app.hairHex);
        hv.box(0.08, 0.47, 0.14, 0.22, 0.07, 0.16, shade(app.hairHex, 1.15));
        break;
      default:
        hv.box(0, 0.42, -0.01, 0.45, 0.11, 0.43, app.hairHex);
        hv.box(0, 0.47, 0.01, 0.36, 0.06, 0.35, app.hairHex);
        hv.box(0, 0.26, -0.18, 0.44, 0.3, 0.09, app.hairHex);
        hv.box(-0.21, 0.3, -0.02, 0.07, 0.2, 0.34, app.hairHex);
        hv.box(0.21, 0.3, -0.02, 0.07, 0.2, 0.34, app.hairHex);
        hv.box(0, 0.37, 0.2, 0.34, 0.08, 0.05, app.hairHex);
        break;
    }

    const headMesh = hv.mesh(toonKit, { outline: true, px: 1.65 });
    ownedGeos.push(headMesh.geometry);
    headMesh.raycast = () => {};
    headGroup.add(headMesh);

    const humanFaceGeo = new THREE.PlaneGeometry(0.38, 0.35);
    ownedGeos.push(humanFaceGeo);
    const facePlane = new THREE.Mesh(humanFaceGeo, faceMat);
    facePlane.position.set(0, 0.2, 0.199);
    facePlane.raycast = () => {};
    headGroup.add(facePlane);

    // Flush articulated arms
    const buildArm = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.22, 0.3, 0);
      const av = new VoxelBuilder();
      av.box(0, -0.1, 0, 0.11, 0.22, 0.11, app.topHex);
      av.box(0, -0.22, 0, 0.105, 0.04, 0.105, app.topAccentHex);
      av.box(0, -0.275, 0, 0.092, 0.085, 0.092, app.outfitStyle === 'police' ? '#FAF8F4' : app.skinHex);
      if (app.clipboard && side === -1) {
        av.box(-0.04, -0.28, 0.09, 0.16, 0.22, 0.03, KYOTO.wood);
        av.box(-0.04, -0.28, 0.108, 0.12, 0.17, 0.015, '#FAF6EC');
      }
      if (app.cane && side === -1) {
        av.box(-0.02, -0.48, 0.06, 0.04, 0.44, 0.04, KYOTO.woodDark);
        av.box(-0.02, -0.26, 0.09, 0.045, 0.045, 0.1, KYOTO.wood);
      }
      const armMesh = av.mesh(toonKit, { outline: true, px: 1.4 });
      ownedGeos.push(armMesh.geometry);
      armMesh.raycast = () => {};
      pivot.add(armMesh);
      return pivot;
    };
    armL = buildArm(1);
    armR = buildArm(-1);
    torsoGroup.add(armL, armR);

    // Flush articulated legs (or Myanmar Longyi wrapped block skirt + step feet!)
    if (app.outfitStyle === 'longyi') {
      const buildLongyiLeg = (side: -1 | 1): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.085, 0.42, 0);
        const lv = new VoxelBuilder();
        lv.box(0, -0.17, 0, 0.165, 0.34, 0.18, app.bottomHex);
        if (app.longyiPatternHex) {
          lv.box(0, -0.12, 0.092, 0.16, 0.04, 0.01, app.longyiPatternHex);
          lv.box(0, -0.24, 0.092, 0.16, 0.04, 0.01, app.longyiPatternHex);
        }
        lv.box(0, -0.37, 0.02, 0.135, 0.08, 0.18, app.shoeHex);
        const legMesh = lv.mesh(toonKit, { outline: true, px: 1.4 });
        ownedGeos.push(legMesh.geometry);
        legMesh.raycast = () => {};
        pivot.add(legMesh);
        return pivot;
      };
      legL = buildLongyiLeg(1);
      legR = buildLongyiLeg(-1);
      bodyPivot.add(legL, legR);
    } else {
      const buildLeg = (side: -1 | 1): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.095, 0.42, 0);
        const lv = new VoxelBuilder();
        lv.box(0, -0.16, 0, 0.135, 0.32, 0.14, app.bottomHex);
        lv.box(0, -0.36, 0.024, 0.145, 0.11, 0.19, app.shoeHex);
        const legMesh = lv.mesh(toonKit, { outline: true, px: 1.4 });
        ownedGeos.push(legMesh.geometry);
        legMesh.raycast = () => {};
        pivot.add(legMesh);
        return pivot;
      };
      legL = buildLeg(1);
      legR = buildLeg(-1);
      bodyPivot.add(legL, legR);
    }
  }

  // Click / Tap invisible hitbox
  const hitGeo = new THREE.BoxGeometry(0.95, app.kind === 'shiba' ? 1.1 : 1.65, 0.95);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  ownedGeos.push(hitGeo);
  ownedMats.push(hitMat);
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.set(0, app.kind === 'shiba' ? 0.55 : 0.82, 0);
  hitMesh.userData.npcId = npc.id;
  root.add(hitMesh);

  // Floating beacon sprite (chat / quest / live event)
  const chatTex = createBeaconTexture('chat');
  const questTex = createBeaconTexture('quest');
  const eventTex = createBeaconTexture('event');
  ownedTex.push(chatTex, questTex, eventTex);

  const beaconMat = new THREE.SpriteMaterial({
    map: chatTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  ownedMats.push(beaconMat);
  const beaconSprite = new THREE.Sprite(beaconMat);
  const beaconBaseY = (app.kind === 'shiba' ? 1.18 : app.hairStyle === 'chef_toque' ? 1.92 : 1.72) * scale;
  beaconSprite.position.set(0, beaconBaseY, 0);
  beaconSprite.scale.set(0.55, 0.55, 1);
  beaconSprite.visible = false;
  beaconSprite.raycast = () => {};
  root.add(beaconSprite);

  const setExpression = (expr: BlockyFaceExpression, blink = false) => {
    if (currentExpr === expr && currentBlink === blink) return;
    currentExpr = expr;
    currentBlink = blink;
    redrawFace(expr, blink);
  };

  const setBeaconVisible = (visible: boolean, mode: 'chat' | 'quest' | 'event' = 'chat') => {
    beaconSprite.visible = visible;
    if (visible) {
      beaconMat.map = mode === 'event' ? eventTex : mode === 'quest' ? questTex : chatTex;
      beaconMat.needsUpdate = true;
    }
  };

  const updatePose = (mode: BlockyNpcPoseMode, t: number, dt: number, walkSpeed = 1.6) => {
    // Natural blink timer
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkHold = 0.14;
      blinkTimer = 2.6 + ((Math.sin(t * 13.7) * 0.5 + 0.5) * 2.4);
    }
    if (blinkHold > 0) {
      blinkHold -= dt;
      if (!currentBlink) setExpression(currentExpr, true);
    } else if (currentBlink) {
      setExpression(currentExpr, false);
    }

    if (beaconSprite.visible) {
      beaconSprite.position.y = beaconBaseY + Math.sin(t * 4.2) * 0.08;
    }

    if (app.kind === 'shiba') {
      const wagSpeed = mode === 'cheer' || mode === 'grind' ? 14 : mode === 'talk' ? 9 : 4.2;
      if (tailGroup) tailGroup.rotation.z = Math.sin(t * wagSpeed) * 0.42;
      if (earL) earL.rotation.z = Math.sin(t * 5.2) * 0.08;
      if (earR) earR.rotation.z = -Math.sin(t * 5.2) * 0.08;
      const hop = mode === 'cheer' || mode === 'grind' ? Math.abs(Math.sin(t * 9.5)) * 0.22 : mode === 'walk' ? Math.abs(Math.sin(t * 8)) * 0.08 : 0;
      bodyPivot.position.y = hop;
      headGroup.rotation.x = mode === 'talk' ? Math.sin(t * 6.5) * 0.08 : 0;
      return;
    }

    // Human pose animation
    if (mode === 'walk') {
      walkPhase += dt * walkSpeed * 4.4;
      const swing = Math.sin(walkPhase) * 0.55;
      if (legL) legL.rotation.x = swing;
      if (legR) legR.rotation.x = -swing;
      if (armL) {
        armL.rotation.x = -swing * 0.72;
        armL.rotation.z = 0.06;
      }
      if (armR) {
        armR.rotation.x = swing * 0.72;
        armR.rotation.z = -0.06;
      }
      bodyPivot.position.y = Math.abs(Math.sin(walkPhase)) * 0.055;
      headGroup.rotation.z = 0;
    } else if (mode === 'wave') {
      if (legL) legL.rotation.x = 0;
      if (legR) legR.rotation.x = 0;
      if (armL) {
        armL.rotation.x = -2.45;
        armL.rotation.z = 0.3 + Math.sin(t * 9.5) * 0.28;
      }
      if (armR) {
        armR.rotation.x = 0;
        armR.rotation.z = -0.08;
      }
      bodyPivot.position.y = Math.abs(Math.sin(t * 4.5)) * 0.04;
      headGroup.rotation.z = Math.sin(t * 4.5) * 0.06;
    } else if (mode === 'cheer' || mode === 'grind') {
      const hop = Math.abs(Math.sin(t * (mode === 'grind' ? 10.5 : 8.2))) * 0.24;
      bodyPivot.position.y = hop;
      if (armL) {
        armL.rotation.x = -2.75 + Math.sin(t * 11) * 0.25;
        armL.rotation.z = 0.28;
      }
      if (armR) {
        armR.rotation.x = -2.75 - Math.sin(t * 11) * 0.25;
        armR.rotation.z = -0.28;
      }
      if (legL) legL.rotation.x = Math.sin(t * 10) * 0.2;
      if (legR) legR.rotation.x = -Math.sin(t * 10) * 0.2;
      headGroup.rotation.x = -0.08;
    } else if (mode === 'panic') {
      bodyPivot.position.y = Math.abs(Math.sin(t * 13)) * 0.09;
      if (armL) {
        armL.rotation.x = -2.1 + Math.sin(t * 14) * 0.45;
        armL.rotation.z = 0.4;
      }
      if (armR) {
        armR.rotation.x = -2.1 - Math.sin(t * 14) * 0.45;
        armR.rotation.z = -0.4;
      }
      headGroup.rotation.y = Math.sin(t * 10) * 0.28;
    } else if (mode === 'talk') {
      bodyPivot.position.y = Math.sin(t * 3.6) * 0.018;
      headGroup.rotation.x = Math.sin(t * 6.2) * 0.09;
      headGroup.rotation.y = 0;
      if (armL) {
        armL.rotation.x = -0.42 + Math.sin(t * 5.2) * 0.22;
        armL.rotation.z = 0.12;
      }
      if (armR) {
        armR.rotation.x = -0.28 - Math.sin(t * 4.7) * 0.18;
        armR.rotation.z = -0.12;
      }
      if (legL) legL.rotation.x = 0;
      if (legR) legR.rotation.x = 0;
    } else {
      // Calm breathing idle
      bodyPivot.position.y = Math.sin(t * 2.2) * 0.015;
      headGroup.rotation.x = Math.sin(t * 1.4) * 0.03;
      headGroup.rotation.y = 0;
      headGroup.rotation.z = 0;
      if (armL) {
        armL.rotation.x = 0;
        armL.rotation.z = 0.06 + Math.sin(t * 2.2) * 0.02;
      }
      if (armR) {
        armR.rotation.x = 0;
        armR.rotation.z = -0.06 - Math.sin(t * 2.2) * 0.02;
      }
      if (legL) legL.rotation.x = 0;
      if (legR) legR.rotation.x = 0;
    }
  };

  return {
    id: npc.id,
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    hitMesh,
    beaconSprite,
    portraitDataUrl: renderBlockyNpcPortrait(app, npc.accentHex),
    setExpression,
    updatePose,
    setBeaconVisible,
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTex) t.dispose();
    },
  };
}
