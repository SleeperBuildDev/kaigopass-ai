import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type WorldStation = 'home' | 'exam' | 'keigo' | 'vocab' | 'resume' | 'pro';
export type InteractiveStation = Exclude<WorldStation, 'home'>;

export interface WorldEffectSignal {
  type: 'correct' | 'wrong' | 'levelup';
  seq: number;
}

export interface KaigoWorld3DProps {
  activeStation: WorldStation;
  lang: 'my' | 'en';
  level: number;
  effectSignal: WorldEffectSignal | null;
  interactive?: boolean;
  onSelectStation: (station: WorldStation) => void;
}

interface ShrineConfig {
  id: InteractiveStation;
  position: [number, number, number];
  pinHeight: number;
  accentHex: number;
  accentCss: string;
  labelEn: string;
  labelMy: string;
  jp: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

const SHRINE_CONFIGS: readonly ShrineConfig[] = [
  {
    id: 'exam',
    position: [-3.3, 0.1, 1.2],
    pinHeight: 2.85,
    accentHex: 0xe64860,
    accentCss: '#E64860',
    labelEn: 'CBT Pagoda',
    labelMy: 'CBT စာမေးပွဲ',
    jp: '試験塔',
    cameraPos: [-5.6, 2.85, 4.7],
    cameraTarget: [-3.3, 1.35, 1.2],
  },
  {
    id: 'keigo',
    position: [3.3, 0.1, 1.2],
    pinHeight: 2.55,
    accentHex: 0x22c59b,
    accentCss: '#22C59B',
    labelEn: 'Keigo Dojo',
    labelMy: 'Keigo ဒိုဂျို',
    jp: '敬語道場',
    cameraPos: [5.6, 2.85, 4.7],
    cameraTarget: [3.3, 1.25, 1.2],
  },
  {
    id: 'vocab',
    position: [-2.9, 0.1, -2.4],
    pinHeight: 2.7,
    accentHex: 0xeab354,
    accentCss: '#EAB354',
    labelEn: 'Kanji Relic',
    labelMy: 'Kanji ဝေါဟာရ',
    jp: '漢字碑',
    cameraPos: [-5.3, 2.9, 0.8],
    cameraTarget: [-2.9, 1.35, -2.4],
  },
  {
    id: 'resume',
    position: [2.9, 0.1, -2.4],
    pinHeight: 2.6,
    accentHex: 0x6366f1,
    accentCss: '#818CF8',
    labelEn: 'JIS Forge',
    labelMy: 'JIS ကိုယ်ရေး',
    jp: '履歴書殿',
    cameraPos: [5.3, 2.9, 0.8],
    cameraTarget: [2.9, 1.3, -2.4],
  },
  {
    id: 'pro',
    position: [0, 0.35, -4.1],
    pinHeight: 3.05,
    accentHex: 0xf59e0b,
    accentCss: '#EAB354',
    labelEn: 'Tokyo Pro Gate',
    labelMy: 'Tokyo Pro ဂိတ်',
    jp: '東京門',
    cameraPos: [0, 3.05, 1.35],
    cameraTarget: [0, 1.55, -4.1],
  },
];

const SHRINE_MAP: Record<InteractiveStation, ShrineConfig> = {
  exam: SHRINE_CONFIGS[0],
  keigo: SHRINE_CONFIGS[1],
  vocab: SHRINE_CONFIGS[2],
  resume: SHRINE_CONFIGS[3],
  pro: SHRINE_CONFIGS[4],
};

interface ShrineRuntime {
  id: InteractiveStation;
  group: THREE.Group;
  crystal: THREE.Object3D;
  ring: THREE.Object3D;
  secondaryRing?: THREE.Object3D;
  plinthGlowMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshStandardMaterial;
  haloSprite?: THREE.Sprite;
  light: THREE.PointLight;
  baseLightIntensity: number;
  crystalBaseY: number;
  pinAnchor: THREE.Vector3;
  burstOrigin: THREE.Vector3;
}

interface SakuraPetalData {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  phase: number;
  scale: number;
}

interface BurstParticleData {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  spinX: number;
  spinY: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface ProjectedPin {
  id: InteractiveStation;
  x: number;
  y: number;
  visible: boolean;
}

function createMoonHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 241, 206, 0.95)');
    grad.addColorStop(0.28, 'rgba(234, 179, 84, 0.72)');
    grad.addColorStop(0.55, 'rgba(230, 72, 96, 0.34)');
    grad.addColorStop(0.82, 'rgba(230, 72, 96, 0.09)');
    grad.addColorStop(1, 'rgba(6, 10, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.35, 'rgba(236, 244, 255, 0.75)');
    grad.addColorStop(1, 'rgba(236, 244, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.62)');
    grad.addColorStop(0.56, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(2, 5, 14, 0.72)');
    grad.addColorStop(0.5, 'rgba(2, 5, 14, 0.34)');
    grad.addColorStop(1, 'rgba(2, 5, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getAdaptiveFov(aspect: number): number {
  if (aspect < 0.85) return 54;
  if (aspect < 1.15) return 47;
  return 44;
}

function createSakuraPetalGeometry(): THREE.BufferGeometry {
  // Stylized cupped diamond blossom petal
  const positions = new Float32Array([
    0.0, 0.0, 0.075,
    0.048, 0.012, 0.01,
    0.0, 0.008, -0.065,
    -0.048, 0.012, 0.01,
    0.0, -0.008, 0.005,
  ]);
  const indices = [
    0, 1, 4,
    1, 2, 4,
    2, 3, 4,
    3, 0, 4,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function getHomeCameraPose(aspect: number): {
  pos: [number, number, number];
  target: [number, number, number];
} {
  if (aspect < 0.85) {
    return {
      pos: [0, 7.25, 14.9],
      target: [0, -0.5, -0.95],
    };
  }
  if (aspect < 1.15) {
    return {
      pos: [0, 6.0, 12.2],
      target: [0, -0.2, -0.85],
    };
  }
  return {
    pos: [0, 5.25, 10.8],
    target: [0, -0.15, -0.85],
  };
}

function getStationCameraPose(
  station: WorldStation,
  aspect: number,
): { pos: [number, number, number]; target: [number, number, number] } {
  if (station === 'home') {
    return getHomeCameraPose(aspect);
  }
  const cfg = SHRINE_MAP[station];
  if (aspect < 0.8) {
    // Slightly wider pullback on narrow mobile viewports
    const dirX = cfg.cameraPos[0] - cfg.cameraTarget[0];
    const dirY = cfg.cameraPos[1] - cfg.cameraTarget[1];
    const dirZ = cfg.cameraPos[2] - cfg.cameraTarget[2];
    return {
      pos: [
        cfg.cameraTarget[0] + dirX * 1.22,
        cfg.cameraTarget[1] + dirY * 1.18,
        cfg.cameraTarget[2] + dirZ * 1.22,
      ],
      target: cfg.cameraTarget,
    };
  }
  return { pos: cfg.cameraPos, target: cfg.cameraTarget };
}

export function KaigoWorld3D({
  activeStation,
  lang,
  level,
  effectSignal,
  interactive = true,
  onSelectStation,
}: KaigoWorld3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pinRefs = useRef<Partial<Record<InteractiveStation, HTMLButtonElement | null>>>({});

  const activeStationRef = useRef<WorldStation>(activeStation);
  const interactiveRef = useRef<boolean>(interactive);
  const levelRef = useRef<number>(level);
  const onSelectStationRef = useRef<(station: WorldStation) => void>(onSelectStation);

  const hoveredStationRef = useRef<InteractiveStation | null>(null);
  const cameraTransitionRef = useRef<boolean>(false);
  const lastEffectSeqRef = useRef<number>(-1);
  const triggerEffectRef = useRef<((type: WorldEffectSignal['type']) => void) | null>(null);
  const syncControlsRef = useRef<(() => void) | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [hoveredPin, setHoveredPin] = useState<InteractiveStation | null>(null);

  useEffect(() => {
    activeStationRef.current = activeStation;
    cameraTransitionRef.current = true;
    syncControlsRef.current?.();
  }, [activeStation]);

  useEffect(() => {
    interactiveRef.current = interactive;
    syncControlsRef.current?.();
  }, [interactive]);

  useEffect(() => {
    levelRef.current = Math.max(1, Math.min(20, level));
  }, [level]);

  useEffect(() => {
    onSelectStationRef.current = onSelectStation;
  }, [onSelectStation]);

  useEffect(() => {
    if (!effectSignal || effectSignal.seq === lastEffectSeqRef.current) return;
    lastEffectSeqRef.current = effectSignal.seq;
    triggerEffectRef.current?.(effectSignal.type);
  }, [effectSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let timer: THREE.Timer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let scene: THREE.Scene | null = null;
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;

    const cleanupListeners: Array<() => void> = [];
    const extraTextures: THREE.Texture[] = [];

    try {
      const initWidth = Math.max(container.clientWidth, 320);
      const initHeight = Math.max(container.clientHeight, 320);
      const initAspect = initWidth / initHeight;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(initWidth, initHeight, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;

      const domElement = renderer.domElement;
      domElement.style.width = '100%';
      domElement.style.height = '100%';
      domElement.style.display = 'block';
      container.appendChild(domElement);

      const handleContextLost = (event: Event) => {
        event.preventDefault();
      };
      domElement.addEventListener('webglcontextlost', handleContextLost, false);
      cleanupListeners.push(() => {
        domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      });

      // Scene + Midnight Kyoto Indigo Sky, Exponential Fog & PMREM RoomEnvironment
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x060a15);
      scene.fog = new THREE.FogExp2(0x060a15, 0.02);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRenderTarget.texture;
      scene.environmentIntensity = 0.45;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Shared procedural glow & contact-shadow textures (zero extra HTTP assets)
      const radialGlowTex = createRadialGlowTexture();
      const contactShadowTex = createContactShadowTexture();
      extraTextures.push(radialGlowTex, contactShadowTex);

      const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
      const contactShadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const addContactShadow = (
        parent: THREE.Object3D,
        x: number,
        y: number,
        z: number,
        size: number,
      ) => {
        const quad = new THREE.Mesh(contactShadowGeo, contactShadowMat);
        quad.rotation.x = -Math.PI / 2;
        quad.position.set(x, y, z);
        quad.scale.set(size, size, 1);
        parent.add(quad);
      };

      const camera = new THREE.PerspectiveCamera(getAdaptiveFov(initAspect), initAspect, 0.15, 110);
      const startPose = getStationCameraPose(activeStationRef.current, initAspect);
      camera.position.set(...startPose.pos);

      const currentTarget = new THREE.Vector3(...startPose.target);
      camera.lookAt(currentTarget);

      controls = new OrbitControls(camera, domElement);
      controls.target.copy(currentTarget);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.minDistance = 6.2;
      controls.maxDistance = 18.5;
      controls.minPolarAngle = 0.36;
      controls.maxPolarAngle = Math.PI * 0.455;
      controls.rotateSpeed = 0.72;

      const handleOrbitStart = () => {
        cameraTransitionRef.current = false;
      };
      controls.addEventListener('start', handleOrbitStart);
      cleanupListeners.push(() => {
        controls?.removeEventListener('start', handleOrbitStart);
      });

      const syncControls = () => {
        if (!controls || !renderer) return;
        const canOrbit = interactiveRef.current && activeStationRef.current === 'home';
        controls.enabled = canOrbit;
        renderer.domElement.style.touchAction = canOrbit ? 'none' : 'auto';
        if (!canOrbit) {
          renderer.domElement.style.cursor = 'default';
          hoveredStationRef.current = null;
        }
      };
      syncControlsRef.current = syncControls;
      syncControls();

      // ================================================================
      // 1. LIGHTING (Physical Candela intensities for PointLights)
      // ================================================================
      const hemiLight = new THREE.HemisphereLight(0x88a8ec, 0x12192c, 0.95);
      scene.add(hemiLight);

      const moonKeyLight = new THREE.DirectionalLight(0xf6d3ae, 2.05);
      moonKeyLight.position.set(7.5, 13.5, 9.5);
      moonKeyLight.castShadow = true;
      moonKeyLight.shadow.mapSize.set(1024, 1024);
      moonKeyLight.shadow.camera.near = 2;
      moonKeyLight.shadow.camera.far = 36;
      moonKeyLight.shadow.camera.left = -8.5;
      moonKeyLight.shadow.camera.right = 8.5;
      moonKeyLight.shadow.camera.top = 8.5;
      moonKeyLight.shadow.camera.bottom = -8.5;
      moonKeyLight.shadow.bias = -0.0008;
      scene.add(moonKeyLight);

      const crimsonRimLight = new THREE.DirectionalLight(0xe64860, 1.35);
      crimsonRimLight.position.set(2.5, 6.8, -14);
      scene.add(crimsonRimLight);

      const burstLight = new THREE.PointLight(0xfde68a, 0, 18, 2);
      burstLight.position.set(0, 2.6, 0);
      scene.add(burstLight);

      // ================================================================
      // 2. SKY BACKDROP: 450 TWINKLING STARS + MT. FUJI + CRIMSON-GOLD MOON
      // ================================================================
      const starCount = 450;
      const starPositions = new Float32Array(starCount * 3);
      const starColors = new Float32Array(starCount * 3);
      const starBaseColors = new Float32Array(starCount * 3);
      const starPhases = new Float32Array(starCount);
      const starPalette = [
        new THREE.Color(0xeef4ff),
        new THREE.Color(0xf9d89c),
        new THREE.Color(0xf7b2c4),
        new THREE.Color(0x93c5fd),
      ];

      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(0.12 + Math.random() * 0.88);
        const radius = 34 + Math.random() * 28;
        starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        starPositions[i * 3 + 1] = radius * Math.cos(phi) + 1.5;
        starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta) - 6;

        const c = starPalette[i % starPalette.length];
        starBaseColors[i * 3] = c.r;
        starBaseColors[i * 3 + 1] = c.g;
        starBaseColors[i * 3 + 2] = c.b;
        starColors[i * 3] = c.r;
        starColors[i * 3 + 1] = c.g;
        starColors[i * 3 + 2] = c.b;
        starPhases[i] = Math.random() * Math.PI * 2;
      }

      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const starColorAttr = new THREE.BufferAttribute(starColors, 3);
      starGeo.setAttribute('color', starColorAttr);

      const starTex = createStarTexture();
      extraTextures.push(starTex);

      const starMat = new THREE.PointsMaterial({
        size: 0.42,
        map: starTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const starsPoints = new THREE.Points(starGeo, starMat);
      scene.add(starsPoints);

      // Luminous Crimson-Gold Moon behind Mount Fuji
      const moonGroup = new THREE.Group();
      moonGroup.position.set(2.4, 7.6, -30);

      const moonHaloTex = createMoonHaloTexture();
      extraTextures.push(moonHaloTex);
      const moonHaloMat = new THREE.SpriteMaterial({
        map: moonHaloTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const moonHalo = new THREE.Sprite(moonHaloMat);
      moonHalo.scale.set(17.5, 17.5, 1);
      moonGroup.add(moonHalo);

      const moonRimMat = new THREE.MeshBasicMaterial({
        color: 0xe64860,
        transparent: true,
        opacity: 0.52,
        fog: false,
      });
      const moonRim = new THREE.Mesh(new THREE.CircleGeometry(4.15, 48), moonRimMat);
      moonRim.position.z = 0.05;
      moonGroup.add(moonRim);

      const moonDiscMat = new THREE.MeshBasicMaterial({
        color: 0xf7cf86,
        fog: false,
      });
      const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(3.75, 48), moonDiscMat);
      moonDisc.position.z = 0.1;
      moonGroup.add(moonDisc);
      scene.add(moonGroup);

      // Distant Low-Poly Snow-Capped Mount Fuji
      const fujiGroup = new THREE.Group();
      fujiGroup.position.set(-1.2, -3.1, -24.5);

      const fujiBodyGeo = new THREE.CylinderGeometry(1.85, 12.6, 10.2, 10, 1);
      const fujiBodyMat = new THREE.MeshStandardMaterial({
        color: 0x101930,
        roughness: 0.88,
        metalness: 0.08,
        flatShading: true,
      });
      const fujiBody = new THREE.Mesh(fujiBodyGeo, fujiBodyMat);
      fujiBody.position.y = 5.1;
      fujiGroup.add(fujiBody);

      const fujiSnowGeo = new THREE.CylinderGeometry(1.9, 4.95, 3.15, 10, 1);
      // Subtly jagged snow skirt edge
      const snowPos = fujiSnowGeo.attributes.position;
      for (let i = 0; i < snowPos.count; i++) {
        const py = snowPos.getY(i);
        if (py < 0) {
          const angle = Math.atan2(snowPos.getZ(i), snowPos.getX(i));
          snowPos.setY(i, py + Math.sin(angle * 5) * 0.48);
        }
      }
      fujiSnowGeo.computeVertexNormals();

      const fujiSnowMat = new THREE.MeshStandardMaterial({
        color: 0xeaf0fb,
        emissive: 0x243354,
        emissiveIntensity: 0.42,
        roughness: 0.65,
        flatShading: true,
      });
      const fujiSnow = new THREE.Mesh(fujiSnowGeo, fujiSnowMat);
      fujiSnow.position.y = 8.75;
      fujiGroup.add(fujiSnow);

      // Subtle atmospheric ridge foothills flanking Fuji
      const ridgeMat = new THREE.MeshStandardMaterial({
        color: 0x0b1224,
        roughness: 0.92,
        flatShading: true,
      });
      const leftRidge = new THREE.Mesh(new THREE.ConeGeometry(8.2, 5.2, 7), ridgeMat);
      leftRidge.position.set(-10.5, 2.2, -2.5);
      fujiGroup.add(leftRidge);

      const rightRidge = new THREE.Mesh(new THREE.ConeGeometry(7.6, 4.6, 7), ridgeMat);
      rightRidge.position.set(11.4, 1.9, -1.8);
      fujiGroup.add(rightRidge);

      scene.add(fujiGroup);

      // ================================================================
      // 3. MULTI-TIERED FLOATING KYOTO SANCTUARY ISLAND
      // ================================================================
      const islandGroup = new THREE.Group();
      scene.add(islandGroup);

      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x111a2e,
        roughness: 0.86,
        metalness: 0.14,
        flatShading: true,
      });
      const slateDarkMat = new THREE.MeshStandardMaterial({
        color: 0x19253f,
        roughness: 0.78,
        metalness: 0.12,
        flatShading: true,
      });
      const slateFloorMat = new THREE.MeshStandardMaterial({
        color: 0x21304d,
        roughness: 0.72,
        metalness: 0.1,
        flatShading: true,
      });
      const stoneTrimMat = new THREE.MeshStandardMaterial({
        color: 0x334669,
        roughness: 0.68,
        metalness: 0.15,
        flatShading: true,
      });
      const vermilionMat = new THREE.MeshStandardMaterial({
        color: 0xe64860,
        roughness: 0.42,
        metalness: 0.12,
        emissive: 0x450d17,
        emissiveIntensity: 0.3,
        flatShading: true,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xeab354,
        roughness: 0.3,
        metalness: 0.78,
        emissive: 0x5c3c09,
        emissiveIntensity: 0.35,
      });
      const darkWoodMat = new THREE.MeshStandardMaterial({
        color: 0x121929,
        roughness: 0.68,
        metalness: 0.15,
        flatShading: true,
      });
      const roofSlateMat = new THREE.MeshStandardMaterial({
        color: 0x162038,
        roughness: 0.62,
        metalness: 0.22,
        flatShading: true,
      });

      // Faceted Obsidian-Slate Cliff Underside (3 stacked inverted rock strata)
      const cliffUpperGeo = new THREE.CylinderGeometry(5.65, 4.35, 1.4, 12);
      const cliffUpper = new THREE.Mesh(cliffUpperGeo, slateDarkMat);
      cliffUpper.position.y = -0.7;
      cliffUpper.receiveShadow = true;
      islandGroup.add(cliffUpper);

      const cliffMidGeo = new THREE.CylinderGeometry(4.2, 2.25, 2.15, 9);
      const cliffMid = new THREE.Mesh(cliffMidGeo, obsidianMat);
      cliffMid.position.y = -2.35;
      cliffMid.rotation.y = 0.25;
      islandGroup.add(cliffMid);

      const cliffTipGeo = new THREE.ConeGeometry(2.15, 2.5, 7);
      const cliffTip = new THREE.Mesh(cliffTipGeo, obsidianMat);
      cliffTip.position.y = -4.55;
      cliffTip.rotation.x = Math.PI;
      cliffTip.rotation.y = 0.5;
      islandGroup.add(cliffTip);

      // Orbiting Floating Obsidian Satellite Rocks
      const floatingIslets: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; speed: number }> = [];
      const isletSpecs: Array<[number, number, number, number]> = [
        [-6.3, -1.2, 2.6, 0.58],
        [6.4, -0.9, 2.1, 0.52],
        [-5.7, -1.7, -3.9, 0.65],
        [5.8, -1.5, -3.6, 0.48],
        [0.4, -2.1, 6.2, 0.44],
        [-2.8, -2.5, -6.0, 0.5],
      ];
      const rockShardGeo = new THREE.DodecahedronGeometry(1, 0);
      isletSpecs.forEach(([ix, iy, iz, iscale], idx) => {
        const rock = new THREE.Mesh(rockShardGeo, obsidianMat);
        rock.position.set(ix, iy, iz);
        rock.scale.set(iscale, iscale * 1.35, iscale);
        rock.rotation.set(idx * 0.7, idx * 1.1, idx * 0.4);
        islandGroup.add(rock);
        floatingIslets.push({
          mesh: rock,
          baseY: iy,
          phase: idx * 1.15,
          speed: 0.75 + (idx % 3) * 0.18,
        });
      });

      // Outer Stone Terrace Floor
      const outerDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.75, 0.24, 12), slateFloorMat);
      outerDeck.position.y = 0;
      outerDeck.receiveShadow = true;
      islandGroup.add(outerDeck);

      // Shimmering Reflecting Pond Ring
      const pondRingMat = new THREE.MeshStandardMaterial({
        color: 0x0c2c4a,
        emissive: 0x0d3a59,
        emissiveIntensity: 0.52,
        roughness: 0.12,
        metalness: 0.65,
      });
      const pondRing = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.82, 40), pondRingMat);
      pondRing.rotation.x = -Math.PI / 2;
      pondRing.position.y = 0.128;
      islandGroup.add(pondRing);

      // Subtle Stone Border Curbs around the Reflecting Pond
      const pondOuterCurb = new THREE.Mesh(
        new THREE.TorusGeometry(2.85, 0.055, 6, 40),
        stoneTrimMat,
      );
      pondOuterCurb.rotation.x = Math.PI / 2;
      pondOuterCurb.position.y = 0.14;
      islandGroup.add(pondOuterCurb);

      // Inner Raised Sanctuary Courtyard Plaza
      const innerPlaza = new THREE.Mesh(
        new THREE.CylinderGeometry(2.16, 2.24, 0.18, 12),
        stoneTrimMat,
      );
      innerPlaza.position.y = 0.08;
      innerPlaza.receiveShadow = true;
      islandGroup.add(innerPlaza);

      // Stepped Lantern Pathway from Front Entrance through Torii toward Pro Gate
      const pathGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xeab354,
        emissiveIntensity: 0.68,
        roughness: 0.35,
      });
      const stepStoneGeo = new THREE.BoxGeometry(1.15, 0.08, 0.46);
      const stepTrimGeo = new THREE.BoxGeometry(1.22, 0.025, 0.06);
      for (let s = 0; s < 10; s++) {
        const zPos = 4.4 - s * 0.85;
        const yPos = 0.14 + (zPos < -3.0 ? 0.08 : 0);
        const stepStone = new THREE.Mesh(stepStoneGeo, stoneTrimMat);
        stepStone.position.set(0, yPos, zPos);
        stepStone.receiveShadow = true;
        islandGroup.add(stepStone);

        const stepTrim = new THREE.Mesh(stepTrimGeo, pathGlowMat);
        stepTrim.position.set(0, yPos + 0.036, zPos + 0.21);
        islandGroup.add(stepTrim);
      }

      // Vermilion Footbridges crossing the reflecting pond ring (front & rear)
      const buildBridge = (zCenter: number) => {
        const bridge = new THREE.Group();
        bridge.position.set(0, 0.17, zCenter);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.92), darkWoodMat);
        deck.receiveShadow = true;
        bridge.add(deck);
        [-0.6, 0.6].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.96), vermilionMat);
          rail.position.set(rx, 0.14, 0);
          bridge.add(rail);
          [-0.44, 0.44].forEach((rz) => {
            const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), goldMat);
            finial.position.set(rx, 0.31, rz);
            bridge.add(finial);
          });
        });
        islandGroup.add(bridge);
      };
      buildBridge(2.48);
      buildBridge(-2.48);

      // Branch Stepping Stones radiating to the 4 lateral shrines
      const branchStepGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.07, 6);
      const branchTargets: Array<[number, number]> = [
        [-3.3, 1.2],
        [3.3, 1.2],
        [-2.9, -2.4],
        [2.9, -2.4],
      ];
      branchTargets.forEach(([tx, tz]) => {
        for (let k = 1; k <= 3; k++) {
          const frac = 0.34 + k * 0.17;
          const stone = new THREE.Mesh(branchStepGeo, stoneTrimMat);
          stone.position.set(tx * frac, 0.135, tz * frac);
          stone.receiveShadow = true;
          islandGroup.add(stone);
        }
      });

      // Sculptural Low-Poly Sakura Trees on Island Perimeter
      const blossomMatA = new THREE.MeshStandardMaterial({
        color: 0xf48fb1,
        emissive: 0x4c1229,
        emissiveIntensity: 0.25,
        roughness: 0.72,
        flatShading: true,
      });
      const blossomMatB = new THREE.MeshStandardMaterial({
        color: 0xf8b4cb,
        emissive: 0x3b0f22,
        emissiveIntensity: 0.2,
        roughness: 0.72,
        flatShading: true,
      });

      const blossomMatC = new THREE.MeshStandardMaterial({
        color: 0xe65c82,
        emissive: 0x5c142c,
        emissiveIntensity: 0.3,
        roughness: 0.68,
        flatShading: true,
      });

      const buildSakuraTree = (tx: number, tz: number, treeScale: number, rotY: number) => {
        const tree = new THREE.Group();
        tree.position.set(tx, 0.12, tz);
        tree.rotation.y = rotY;
        tree.scale.setScalar(treeScale);

        addContactShadow(tree, 0, 0.015, 0, 1.35);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.15, 1.15, 6),
          darkWoodMat,
        );
        trunk.position.y = 0.56;
        trunk.rotation.z = 0.14;
        trunk.castShadow = true;
        tree.add(trunk);

        const branch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.08, 0.7, 5),
          darkWoodMat,
        );
        branch.position.set(-0.22, 0.95, 0.06);
        branch.rotation.z = 0.72;
        tree.add(branch);

        const canopyCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), blossomMatC);
        canopyCore.position.set(-0.04, 1.2, 0.04);
        canopyCore.scale.set(1.25, 0.72, 1.15);
        tree.add(canopyCore);

        const canopy1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 0), blossomMatA);
        canopy1.position.set(-0.08, 1.36, 0);
        canopy1.scale.set(1.22, 0.78, 1.12);
        canopy1.castShadow = true;
        tree.add(canopy1);

        const canopy2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), blossomMatB);
        canopy2.position.set(-0.48, 1.18, 0.16);
        canopy2.scale.set(1.15, 0.75, 1.0);
        tree.add(canopy2);

        const canopy3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), blossomMatA);
        canopy3.position.set(0.38, 1.2, -0.14);
        canopy3.scale.set(1.05, 0.72, 1.0);
        tree.add(canopy3);

        const canopyCrown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), blossomMatB);
        canopyCrown.position.set(0.08, 1.62, 0.06);
        canopyCrown.scale.set(1.15, 0.65, 1.05);
        tree.add(canopyCrown);

        islandGroup.add(tree);
      };

      buildSakuraTree(-4.4, -0.65, 1.1, 0.5);
      buildSakuraTree(4.45, -0.75, 1.0, -2.4);
      buildSakuraTree(-2.1, -4.25, 0.85, 1.2);
      buildSakuraTree(2.15, -4.2, 0.88, -1.1);

      // ================================================================
      // 4. ICONIC CENTER VERMILION TORII GATE + SWAYING PAPER LANTERNS + 4 TORO
      // ================================================================
      const toriiGroup = new THREE.Group();
      toriiGroup.position.set(0, 0.15, 0.35);
      islandGroup.add(toriiGroup);

      // Basalt pedestals + slightly tapered vermilion pillars + contact shadows
      [-1.08, 1.08].forEach((px) => {
        addContactShadow(toriiGroup, px, 0.025, 0, 1.08);
        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.25, 0.36, 8),
          darkWoodMat,
        );
        pedestal.position.set(px, 0.18, 0);
        pedestal.castShadow = true;
        toriiGroup.add(pedestal);

        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.115, 0.14, 2.65, 10),
          vermilionMat,
        );
        pillar.position.set(px * 0.97, 1.48, 0);
        pillar.rotation.z = px < 0 ? -0.035 : 0.035;
        pillar.castShadow = true;
        toriiGroup.add(pillar);
      });

      // Lower tie beam (nuki)
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.16, 0.15), vermilionMat);
      nuki.position.set(0, 2.26, 0);
      nuki.castShadow = true;
      toriiGroup.add(nuki);

      // Upper lintel (shimaki + curved obsidian kasagi cap with upturned wing tips)
      const shimaki = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.18, 0.24), vermilionMat);
      shimaki.position.set(0, 2.74, 0);
      shimaki.castShadow = true;
      toriiGroup.add(shimaki);

      const kasagiCenter = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.14, 0.32), darkWoodMat);
      kasagiCenter.position.set(0, 2.88, 0);
      kasagiCenter.castShadow = true;
      toriiGroup.add(kasagiCenter);

      [-1.68, 1.68].forEach((wx) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.31), darkWoodMat);
        wing.position.set(wx, 2.94, 0);
        wing.rotation.z = wx < 0 ? -0.26 : 0.26;
        toriiGroup.add(wing);
      });

      // Central Imperial Gold Tablet (gakuzuka)
      const tabletFrame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.14), goldMat);
      tabletFrame.position.set(0, 2.5, 0.04);
      toriiGroup.add(tabletFrame);

      const tabletInsetMat = new THREE.MeshStandardMaterial({
        color: 0x161f33,
        emissive: 0xeab354,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
      const tabletInset = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.16), tabletInsetMat);
      tabletInset.position.set(0, 2.5, 0.045);
      toriiGroup.add(tabletInset);

      // 2 Gently Swaying Hanging Paper Lanterns (chochin)
      const lanternGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: 0xff9f38,
        emissiveIntensity: 1.65,
        roughness: 0.35,
      });
      const lanternHaloMat = new THREE.SpriteMaterial({
        map: radialGlowTex,
        color: 0xffa838,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const hangingLanternPivots: THREE.Group[] = [];
      [-0.64, 0.64].forEach((lx) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 2.18, 0);

        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 5), darkWoodMat);
        cord.position.y = -0.12;
        pivot.add(cord);

        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8), darkWoodMat);
        topCap.position.y = -0.24;
        pivot.add(topCap);

        const lanternBody = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 8),
          lanternGlowMat,
        );
        lanternBody.scale.set(0.85, 1.25, 0.85);
        lanternBody.position.y = -0.4;
        pivot.add(lanternBody);

        const lanternHalo = new THREE.Sprite(lanternHaloMat);
        lanternHalo.position.y = -0.4;
        lanternHalo.scale.set(1.18, 1.18, 1);
        pivot.add(lanternHalo);

        const bottomCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8),
          darkWoodMat,
        );
        bottomCap.position.y = -0.57;
        pivot.add(bottomCap);

        toriiGroup.add(pivot);
        hangingLanternPivots.push(pivot);
      });

      // 4 Warm Stone Toro Lanterns with Warm Amber PointLights (candela decay=2)
      const toroLights: THREE.PointLight[] = [];
      const toroPositions: Array<[number, number, number]> = [
        [-1.62, 0.12, 2.28],
        [1.62, 0.12, 2.28],
        [-1.72, 0.12, -1.18],
        [1.72, 0.12, -1.18],
      ];
      const toroCoreMat = new THREE.MeshStandardMaterial({
        color: 0xfff0c2,
        emissive: 0xffa834,
        emissiveIntensity: 2.1,
        roughness: 0.25,
      });

      toroPositions.forEach(([tx, ty, tz]) => {
        const toro = new THREE.Group();
        toro.position.set(tx, ty, tz);

        addContactShadow(toro, 0, 0.02, 0, 0.92);

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 6), stoneTrimMat);
        base.position.y = 0.07;
        toro.add(base);

        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.44, 6), stoneTrimMat);
        shaft.position.y = 0.35;
        toro.add(shaft);

        const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.08, 6), stoneTrimMat);
        platform.position.y = 0.6;
        toro.add(platform);

        const fireCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.19, 0.16), toroCoreMat);
        fireCore.position.y = 0.73;
        toro.add(fireCore);

        const toroGlow = new THREE.Sprite(lanternHaloMat);
        toroGlow.position.y = 0.74;
        toroGlow.scale.set(1.05, 1.05, 1);
        toro.add(toroGlow);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.2, 6), slateDarkMat);
        cap.position.y = 0.92;
        toro.add(cap);

        const light = new THREE.PointLight(0xffb454, 24, 8.8, 2);
        light.position.set(0, 0.82, 0);
        toro.add(light);
        toroLights.push(light);

        islandGroup.add(toro);
      });

      // ================================================================
      // 5. FIVE DISTINCT GLOWING INTERACTIVE 3D LANDMARK SHRINES
      // ================================================================
      const shrines: Record<InteractiveStation, ShrineRuntime> = {} as Record<
        InteractiveStation,
        ShrineRuntime
      >;
      const raycastTargets: THREE.Object3D[] = [];
      const hitProxyMat = new THREE.MeshBasicMaterial({
        visible: false,
      });

      const buildShrinePlinth = (
        group: THREE.Group,
        accentHex: number,
        radius = 0.92,
      ): THREE.MeshStandardMaterial => {
        addContactShadow(group, 0, 0.025, 0, radius * 2.75);

        const lowerStep = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius + 0.14, 0.16, 8),
          slateDarkMat,
        );
        lowerStep.position.y = 0.08;
        lowerStep.receiveShadow = true;
        group.add(lowerStep);

        const upperStep = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.84, radius * 0.92, 0.12, 8),
          stoneTrimMat,
        );
        upperStep.position.y = 0.22;
        upperStep.receiveShadow = true;
        group.add(upperStep);

        const glowMat = new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.95,
          roughness: 0.3,
          metalness: 0.3,
        });
        const rimRing = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.91, 0.032, 6, 24),
          glowMat,
        );
        rimRing.rotation.x = Math.PI / 2;
        rimRing.position.y = 0.17;
        group.add(rimRing);

        return glowMat;
      };

      const registerHitProxy = (
        group: THREE.Group,
        station: InteractiveStation,
        height: number,
        radius: number,
      ) => {
        const proxy = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius, height, 8),
          hitProxyMat,
        );
        proxy.position.y = height * 0.5;
        proxy.userData.station = station;
        group.add(proxy);
        raycastTargets.push(proxy);
      };

      // --- 5a. 'exam': 3-Tier Crimson Boss Pagoda at [-3.3, 0.1, 1.2] ---
      {
        const cfg = SHRINE_MAP.exam;
        const group = new THREE.Group();
        group.position.set(...cfg.position);
        const plinthGlowMat = buildShrinePlinth(group, cfg.accentHex, 0.95);

        const shojiCrimsonMat = new THREE.MeshStandardMaterial({
          color: 0xff8ea0,
          emissive: 0xe64860,
          emissiveIntensity: 0.95,
          roughness: 0.35,
        });

        const tierSpecs = [
          { y: 0.28, w: 0.96, h: 0.46, roofW: 1.48 },
          { y: 0.84, w: 0.74, h: 0.4, roofW: 1.2 },
          { y: 1.32, w: 0.52, h: 0.34, roofW: 0.92 },
        ];
        tierSpecs.forEach((tier) => {
          const core = new THREE.Mesh(
            new THREE.BoxGeometry(tier.w, tier.h, tier.w),
            darkWoodMat,
          );
          core.position.y = tier.y + tier.h * 0.5;
          core.castShadow = true;
          group.add(core);

          const glowWindow = new THREE.Mesh(
            new THREE.BoxGeometry(tier.w * 1.03, tier.h * 0.55, tier.w * 0.62),
            shojiCrimsonMat,
          );
          glowWindow.position.y = tier.y + tier.h * 0.52;
          group.add(glowWindow);

          const glowWindowCross = new THREE.Mesh(
            new THREE.BoxGeometry(tier.w * 0.62, tier.h * 0.55, tier.w * 1.03),
            shojiCrimsonMat,
          );
          glowWindowCross.position.y = tier.y + tier.h * 0.52;
          group.add(glowWindowCross);

          const trim = new THREE.Mesh(
            new THREE.BoxGeometry(tier.roofW * 0.82, 0.06, tier.roofW * 0.82),
            vermilionMat,
          );
          trim.position.y = tier.y + tier.h + 0.02;
          group.add(trim);

          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(tier.roofW * 0.72, 0.28, 4),
            roofSlateMat,
          );
          roof.position.y = tier.y + tier.h + 0.17;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          group.add(roof);
        });

        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.055, 0.45, 6), goldMat);
        spire.position.y = 2.04;
        group.add(spire);

        const crystalMat = new THREE.MeshStandardMaterial({
          color: 0xff6b81,
          emissive: 0xe64860,
          emissiveIntensity: 1.5,
          roughness: 0.18,
          metalness: 0.35,
          flatShading: true,
        });
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crystalMat);
        crystal.position.y = 2.48;
        group.add(crystal);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.024, 6, 28), crystalMat);
        ring.position.y = 2.45;
        ring.rotation.x = Math.PI / 2.6;
        group.add(ring);

        const light = new THREE.PointLight(cfg.accentHex, 26, 8.2, 2);
        light.position.set(0, 1.9, 0);
        group.add(light);

        registerHitProxy(group, 'exam', 3.0, 1.15);
        islandGroup.add(group);

        shrines.exam = {
          id: 'exam',
          group,
          crystal,
          ring,
          plinthGlowMat,
          crystalMat,
          light,
          baseLightIntensity: 26,
          crystalBaseY: 2.48,
          pinAnchor: new THREE.Vector3(cfg.position[0], cfg.position[1] + cfg.pinHeight, cfg.position[2]),
          burstOrigin: new THREE.Vector3(cfg.position[0], cfg.position[1] + 2.1, cfg.position[2]),
        };
      }

      // --- 5b. 'keigo': Jade Keigo Dojo Pavilion at [3.3, 0.1, 1.2] ---
      {
        const cfg = SHRINE_MAP.keigo;
        const group = new THREE.Group();
        group.position.set(...cfg.position);
        const plinthGlowMat = buildShrinePlinth(group, cfg.accentHex, 0.95);

        const jadeScreenMat = new THREE.MeshStandardMaterial({
          color: 0x6ee7c8,
          emissive: 0x22c59b,
          emissiveIntensity: 1.0,
          roughness: 0.32,
        });

        // Octagonal Dojo core & 6 perimeter wooden columns
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.6, 0.85, 8),
          jadeScreenMat,
        );
        core.position.y = 0.7;
        group.add(core);

        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.06, 0.96, 6),
            darkWoodMat,
          );
          post.position.set(Math.cos(angle) * 0.74, 0.74, Math.sin(angle) * 0.74);
          post.castShadow = true;
          group.add(post);
        }

        // Sweeping double-tiered pavilion hip roof
        const lowerEave = new THREE.Mesh(
          new THREE.ConeGeometry(1.22, 0.36, 8),
          roofSlateMat,
        );
        lowerEave.position.y = 1.32;
        lowerEave.castShadow = true;
        group.add(lowerEave);

        const jadeTrim = new THREE.Mesh(
          new THREE.TorusGeometry(0.76, 0.03, 6, 16),
          jadeScreenMat,
        );
        jadeTrim.rotation.x = Math.PI / 2;
        jadeTrim.position.y = 1.18;
        group.add(jadeTrim);

        const upperCap = new THREE.Mesh(
          new THREE.ConeGeometry(0.64, 0.38, 8),
          roofSlateMat,
        );
        upperCap.position.y = 1.66;
        group.add(upperCap);

        const crystalMat = new THREE.MeshStandardMaterial({
          color: 0x5eead4,
          emissive: 0x22c59b,
          emissiveIntensity: 1.45,
          roughness: 0.2,
          metalness: 0.3,
          flatShading: true,
        });
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crystalMat);
        crystal.scale.set(0.85, 1.35, 0.85);
        crystal.position.y = 2.18;
        group.add(crystal);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.022, 6, 28), crystalMat);
        ring.position.y = 2.18;
        ring.rotation.x = Math.PI / 2.2;
        group.add(ring);

        const light = new THREE.PointLight(cfg.accentHex, 26, 8.2, 2);
        light.position.set(0, 1.8, 0);
        group.add(light);

        registerHitProxy(group, 'keigo', 2.8, 1.15);
        islandGroup.add(group);

        shrines.keigo = {
          id: 'keigo',
          group,
          crystal,
          ring,
          plinthGlowMat,
          crystalMat,
          light,
          baseLightIntensity: 26,
          crystalBaseY: 2.18,
          pinAnchor: new THREE.Vector3(cfg.position[0], cfg.position[1] + cfg.pinHeight, cfg.position[2]),
          burstOrigin: new THREE.Vector3(cfg.position[0], cfg.position[1] + 1.9, cfg.position[2]),
        };
      }

      // --- 5c. 'vocab': Imperial Gold Kanji Relic Obelisk at [-2.9, 0.1, -2.4] ---
      {
        const cfg = SHRINE_MAP.vocab;
        const group = new THREE.Group();
        group.position.set(...cfg.position);
        const plinthGlowMat = buildShrinePlinth(group, cfg.accentHex, 0.88);

        const obeliskBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.44, 1.56, 4),
          darkWoodMat,
        );
        obeliskBody.position.y = 1.04;
        obeliskBody.rotation.y = Math.PI / 4;
        obeliskBody.castShadow = true;
        group.add(obeliskBody);

        const crystalMat = new THREE.MeshStandardMaterial({
          color: 0xfde68a,
          emissive: 0xeab354,
          emissiveIntensity: 1.5,
          roughness: 0.2,
          metalness: 0.55,
          flatShading: true,
        });

        // Illuminated engraved Kanji-seal bands on obelisk faces
        [0.65, 1.05, 1.45].forEach((bandY, idx) => {
          const bandW = 0.54 - idx * 0.08;
          const band = new THREE.Mesh(new THREE.BoxGeometry(bandW, 0.08, bandW), crystalMat);
          band.position.y = bandY;
          group.add(band);
        });

        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
        crystal.scale.set(0.85, 1.45, 0.85);
        crystal.position.y = 2.26;
        group.add(crystal);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.022, 6, 28), crystalMat);
        ring.position.y = 1.52;
        ring.rotation.set(0.65, 0.2, 0.35);
        group.add(ring);

        const secondaryRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.42, 0.018, 6, 24),
          goldMat,
        );
        secondaryRing.position.y = 2.24;
        secondaryRing.rotation.set(-0.55, 0.4, 0.25);
        group.add(secondaryRing);

        const light = new THREE.PointLight(cfg.accentHex, 28, 8.2, 2);
        light.position.set(0, 1.9, 0);
        group.add(light);

        registerHitProxy(group, 'vocab', 2.9, 1.1);
        islandGroup.add(group);

        shrines.vocab = {
          id: 'vocab',
          group,
          crystal,
          ring,
          secondaryRing,
          plinthGlowMat,
          crystalMat,
          light,
          baseLightIntensity: 28,
          crystalBaseY: 2.26,
          pinAnchor: new THREE.Vector3(cfg.position[0], cfg.position[1] + cfg.pinHeight, cfg.position[2]),
          burstOrigin: new THREE.Vector3(cfg.position[0], cfg.position[1] + 2.0, cfg.position[2]),
        };
      }

      // --- 5d. 'resume': Indigo JIS Forge Shrine at [2.9, 0.1, -2.4] ---
      {
        const cfg = SHRINE_MAP.resume;
        const group = new THREE.Group();
        group.position.set(...cfg.position);
        const plinthGlowMat = buildShrinePlinth(group, cfg.accentHex, 0.88);

        const indigoGlowMat = new THREE.MeshStandardMaterial({
          color: 0xa5b4fc,
          emissive: 0x6366f1,
          emissiveIntensity: 1.4,
          roughness: 0.24,
          metalness: 0.4,
          flatShading: true,
        });

        // Scholar Archive Hall + Sacred Scroll Pedestal
        const shrineHall = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.86, 0.72),
          darkWoodMat,
        );
        shrineHall.position.y = 0.7;
        shrineHall.castShadow = true;
        group.add(shrineHall);

        const scrollPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.52, 0.76),
          indigoGlowMat,
        );
        scrollPanel.position.y = 0.72;
        group.add(scrollPanel);

        // Twin Sapphire Forge Braziers
        [-0.64, 0.64].forEach((bx) => {
          const stand = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.14, 0.42, 6),
            stoneTrimMat,
          );
          stand.position.set(bx, 0.44, 0.36);
          group.add(stand);

          const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), indigoGlowMat);
          flame.position.set(bx, 0.74, 0.36);
          group.add(flame);
        });

        // Flared Archive Roof
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.42, 4), roofSlateMat);
        roof.position.y = 1.36;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        group.add(roof);

        const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), indigoGlowMat);
        crystal.position.y = 2.18;
        group.add(crystal);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 4, 4), indigoGlowMat);
        ring.position.y = 2.18;
        ring.rotation.x = Math.PI / 2.4;
        group.add(ring);

        const light = new THREE.PointLight(cfg.accentHex, 28, 8.2, 2);
        light.position.set(0, 1.85, 0);
        group.add(light);

        registerHitProxy(group, 'resume', 2.8, 1.1);
        islandGroup.add(group);

        shrines.resume = {
          id: 'resume',
          group,
          crystal,
          ring,
          plinthGlowMat,
          crystalMat: indigoGlowMat,
          light,
          baseLightIntensity: 28,
          crystalBaseY: 2.18,
          pinAnchor: new THREE.Vector3(cfg.position[0], cfg.position[1] + cfg.pinHeight, cfg.position[2]),
          burstOrigin: new THREE.Vector3(cfg.position[0], cfg.position[1] + 1.95, cfg.position[2]),
        };
      }

      // --- 5e. 'pro': Radiant Golden Tokyo Pro Gate at [0, 0.35, -4.1] ---
      {
        const cfg = SHRINE_MAP.pro;
        const group = new THREE.Group();
        group.position.set(...cfg.position);
        const plinthGlowMat = buildShrinePlinth(group, cfg.accentHex, 1.24);

        // Raised ceremonial stairs in front of the golden gate
        const stair1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.42), stoneTrimMat);
        stair1.position.set(0, -0.05, 1.08);
        group.add(stair1);
        const stair2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.36), stoneTrimMat);
        stair2.position.set(0, 0.08, 0.82);
        group.add(stair2);

        // Twin sovereign golden-trimmed pillars
        [-0.86, 0.86].forEach((px) => {
          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.22, 0.3, 8),
            darkWoodMat,
          );
          base.position.set(px, 0.36, 0);
          group.add(base);

          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.125, 2.05, 10),
            goldMat,
          );
          pillar.position.set(px, 1.38, 0);
          pillar.castShadow = true;
          group.add(pillar);
        });

        // Grand arched golden double-lintel
        const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.16), goldMat);
        lowerBeam.position.set(0, 2.02, 0);
        group.add(lowerBeam);

        const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.17, 0.24), vermilionMat);
        upperBeam.position.set(0, 2.38, 0);
        upperBeam.castShadow = true;
        group.add(upperBeam);

        const crownCap = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.12, 0.3), goldMat);
        crownCap.position.set(0, 2.52, 0);
        group.add(crownCap);

        const crystalMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.75,
          roughness: 0.16,
          metalness: 0.65,
          flatShading: true,
        });

        // Glowing celestial portal halo suspended inside the Tokyo Pro Gate
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.034, 8, 32), crystalMat);
        ring.position.set(0, 1.32, 0);
        group.add(ring);

        const secondaryRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.84, 0.02, 6, 32),
          goldMat,
        );
        secondaryRing.position.set(0, 1.32, 0);
        group.add(secondaryRing);

        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
        crystal.position.set(0, 2.86, 0);
        group.add(crystal);

        const light = new THREE.PointLight(0xfbbf24, 44, 11.5, 2);
        light.position.set(0, 1.75, 0.35);
        group.add(light);

        registerHitProxy(group, 'pro', 3.2, 1.35);
        islandGroup.add(group);

        shrines.pro = {
          id: 'pro',
          group,
          crystal,
          ring,
          secondaryRing,
          plinthGlowMat,
          crystalMat,
          light,
          baseLightIntensity: 44,
          crystalBaseY: 2.86,
          pinAnchor: new THREE.Vector3(cfg.position[0], cfg.position[1] + cfg.pinHeight, cfg.position[2]),
          burstOrigin: new THREE.Vector3(cfg.position[0], cfg.position[1] + 2.0, cfg.position[2]),
        };
      }

      // Attach additive anime glow halo sprites to all 5 shrine crystal cores
      SHRINE_CONFIGS.forEach((cfg) => {
        const sh = shrines[cfg.id];
        const haloMat = new THREE.SpriteMaterial({
          map: radialGlowTex,
          color: cfg.accentHex,
          transparent: true,
          opacity: cfg.id === 'pro' ? 0.92 : 0.78,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const haloSprite = new THREE.Sprite(haloMat);
        const haloSize = cfg.id === 'pro' ? 2.15 : 1.55;
        haloSprite.scale.set(haloSize, haloSize, 1);
        haloSprite.position.set(0, sh.crystalBaseY, 0);
        sh.group.add(haloSprite);
        sh.haloSprite = haloSprite;
      });

      // ================================================================
      // 6. 160 INSTANCED FLUTTERING SAKURA PETALS (1 DRAW CALL)
      // ================================================================
      const SAKURA_COUNT = 160;
      const sakuraGeo = createSakuraPetalGeometry();
      const sakuraMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x6b1e39,
        emissiveIntensity: 0.45,
        roughness: 0.5,
        side: THREE.DoubleSide,
      });
      const sakuraMesh = new THREE.InstancedMesh(sakuraGeo, sakuraMat, SAKURA_COUNT);
      sakuraMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      const sakuraColors = [
        new THREE.Color(0xf9a8d4),
        new THREE.Color(0xf472b6),
        new THREE.Color(0xfbcfe8),
        new THREE.Color(0xfb7185),
      ];
      const petals: SakuraPetalData[] = [];
      const dummy = new THREE.Object3D();

      for (let i = 0; i < SAKURA_COUNT; i++) {
        const petal: SakuraPetalData = {
          x: (Math.random() - 0.5) * 14,
          y: 0.35 + Math.random() * 5.8,
          z: (Math.random() - 0.5) * 13,
          vx: 0.32 + Math.random() * 0.38,
          vy: -(0.22 + Math.random() * 0.25),
          vz: 0.1 + Math.random() * 0.22,
          rotX: Math.random() * Math.PI * 2,
          rotY: Math.random() * Math.PI * 2,
          rotZ: Math.random() * Math.PI * 2,
          spinX: (Math.random() - 0.5) * 2.2,
          spinY: (Math.random() - 0.5) * 2.6,
          spinZ: (Math.random() - 0.5) * 1.8,
          phase: Math.random() * Math.PI * 2,
          scale: 0.72 + Math.random() * 0.68,
        };
        petals.push(petal);
        sakuraMesh.setColorAt(i, sakuraColors[i % sakuraColors.length]);
      }
      if (sakuraMesh.instanceColor) {
        sakuraMesh.instanceColor.needsUpdate = true;
      }
      scene.add(sakuraMesh);

      // ================================================================
      // 7. 80-PARTICLE DYNAMIC 3D CELEBRATION BURST POOL (1 DRAW CALL)
      // ================================================================
      const BURST_COUNT = 80;
      const burstGeo = new THREE.OctahedronGeometry(0.085, 0);
      const burstMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
      });
      const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, BURST_COUNT);
      burstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      const burstPool: BurstParticleData[] = [];
      const defaultSparkColor = new THREE.Color(0xeab354);
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();

      for (let i = 0; i < BURST_COUNT; i++) {
        burstPool.push({
          active: false,
          x: 0,
          y: -50,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rotX: 0,
          rotY: 0,
          spinX: 0,
          spinY: 0,
          life: 0,
          maxLife: 1,
          baseScale: 1,
        });
        burstMesh.setMatrixAt(i, dummy.matrix);
        burstMesh.setColorAt(i, defaultSparkColor);
      }
      burstMesh.instanceMatrix.needsUpdate = true;
      if (burstMesh.instanceColor) {
        burstMesh.instanceColor.needsUpdate = true;
      }
      scene.add(burstMesh);

      let burstCursor = 0;
      let burstLightEnergy = 0;
      let shakeTimeRemaining = 0;
      let shakeDuration = 0.28;
      let shakeStrength = 0.12;
      const shakeOffset = new THREE.Vector3();

      const correctPalette = [
        new THREE.Color(0x22c59b),
        new THREE.Color(0xeab354),
        new THREE.Color(0xfef08a),
        new THREE.Color(0x5eead4),
      ];
      const levelUpPalette = [
        new THREE.Color(0xeab354),
        new THREE.Color(0xe64860),
        new THREE.Color(0x22c59b),
        new THREE.Color(0xffffff),
        new THREE.Color(0xfde68a),
      ];

      triggerEffectRef.current = (effectType) => {
        const currentSt = activeStationRef.current;
        const origin =
          currentSt === 'home'
            ? new THREE.Vector3(0, 2.1, 0.35)
            : shrines[currentSt].burstOrigin.clone();

        if (effectType === 'wrong') {
          shakeTimeRemaining = 0.3;
          shakeDuration = 0.3;
          shakeStrength = 0.13;
          burstLight.color.setHex(0xe64860);
          burstLight.position.copy(origin);
          burstLightEnergy = 24;
          return;
        }

        const isLevelUp = effectType === 'levelup';
        const spawnCount = isLevelUp ? BURST_COUNT : 40;
        const palette = isLevelUp ? levelUpPalette : correctPalette;

        burstLight.color.setHex(isLevelUp ? 0xfde68a : 0x22c59b);
        burstLight.position.copy(origin);
        burstLightEnergy = isLevelUp ? 55 : 30;

        for (let spawned = 0; spawned < spawnCount; spawned++) {
          const slotIndex = (burstCursor + spawned) % BURST_COUNT;
          const p = burstPool[slotIndex];
          const angle = Math.random() * Math.PI * 2;
          const speed = (isLevelUp ? 1.8 : 1.2) + Math.random() * (isLevelUp ? 3.0 : 2.1);
          const upVel = (isLevelUp ? 2.6 : 1.9) + Math.random() * (isLevelUp ? 3.2 : 2.2);

          p.active = true;
          p.x = origin.x + (Math.random() - 0.5) * 0.45;
          p.y = origin.y + (Math.random() - 0.5) * 0.35;
          p.z = origin.z + (Math.random() - 0.5) * 0.45;
          p.vx = Math.cos(angle) * speed;
          p.vy = upVel;
          p.vz = Math.sin(angle) * speed;
          p.rotX = Math.random() * Math.PI * 2;
          p.rotY = Math.random() * Math.PI * 2;
          p.spinX = (Math.random() - 0.5) * 7;
          p.spinY = (Math.random() - 0.5) * 7;
          p.life = 0;
          p.maxLife = (isLevelUp ? 1.35 : 1.0) + Math.random() * 0.55;
          p.baseScale = (isLevelUp ? 1.05 : 0.82) + Math.random() * 0.65;

          burstMesh.setColorAt(slotIndex, palette[spawned % palette.length]);
        }
        burstCursor = (burstCursor + spawnCount) % BURST_COUNT;
        if (burstMesh.instanceColor) {
          burstMesh.instanceColor.needsUpdate = true;
        }
      };

      // ================================================================
      // 8. RAYCASTING & < 6px DRAG-VS-TAP DISCRIMINATION
      // ================================================================
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let pointerDownInfo: { x: number; y: number; id: number } | null = null;

      const pickShrineAtClientPoint = (clientX: number, clientY: number): InteractiveStation | null => {
        const rect = domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(raycastTargets, false);
        if (hits.length > 0) {
          const hitStation = hits[0].object.userData.station as InteractiveStation | undefined;
          if (hitStation) return hitStation;
        }
        return null;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (!interactiveRef.current || activeStationRef.current !== 'home') return;
        pointerDownInfo = { x: e.clientX, y: e.clientY, id: e.pointerId };
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!interactiveRef.current || activeStationRef.current !== 'home') return;
        if (e.pointerType === 'touch') return;
        const hit = pickShrineAtClientPoint(e.clientX, e.clientY);
        if (hit !== hoveredStationRef.current) {
          hoveredStationRef.current = hit;
          setHoveredPin(hit);
        }
        domElement.style.cursor = hit ? 'pointer' : 'grab';
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!pointerDownInfo || pointerDownInfo.id !== e.pointerId) return;
        const dist = Math.hypot(e.clientX - pointerDownInfo.x, e.clientY - pointerDownInfo.y);
        pointerDownInfo = null;

        if (dist < 6 && interactiveRef.current && activeStationRef.current === 'home') {
          const hit = pickShrineAtClientPoint(e.clientX, e.clientY);
          if (hit) {
            onSelectStationRef.current(hit);
          }
        }
      };

      const onPointerLeave = () => {
        pointerDownInfo = null;
        if (hoveredStationRef.current !== null) {
          hoveredStationRef.current = null;
          setHoveredPin(null);
        }
      };

      domElement.addEventListener('pointerdown', onPointerDown);
      domElement.addEventListener('pointermove', onPointerMove);
      domElement.addEventListener('pointerup', onPointerUp);
      domElement.addEventListener('pointerleave', onPointerLeave);
      cleanupListeners.push(() => {
        domElement.removeEventListener('pointerdown', onPointerDown);
        domElement.removeEventListener('pointermove', onPointerMove);
        domElement.removeEventListener('pointerup', onPointerUp);
        domElement.removeEventListener('pointerleave', onPointerLeave);
      });

      // ================================================================
      // 9. RESPONSIVE RESIZE OBSERVER
      // ================================================================
      let viewportWidth = initWidth;
      let viewportHeight = initHeight;

      const handleResize = () => {
        if (!renderer || !container) return;
        const nextW = Math.max(container.clientWidth, 1);
        const nextH = Math.max(container.clientHeight, 1);
        if (nextW === viewportWidth && nextH === viewportHeight) return;
        viewportWidth = nextW;
        viewportHeight = nextH;
        const nextAspect = nextW / nextH;
        camera.aspect = nextAspect;
        camera.fov = getAdaptiveFov(nextAspect);
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(nextW, nextH, false);
      };

      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
      window.addEventListener('resize', handleResize);
      cleanupListeners.push(() => {
        window.removeEventListener('resize', handleResize);
      });

      // ================================================================
      // 10. THREE.TIMER + RENDERER.SETANIMATIONLOOP (r187)
      // ================================================================
      timer = new THREE.Timer();
      timer.connect(document);

      const desiredCamPos = new THREE.Vector3();
      const desiredTarget = new THREE.Vector3();
      const projectVec = new THREE.Vector3();
      const projectedPins: ProjectedPin[] = SHRINE_CONFIGS.map((cfg) => ({
        id: cfg.id,
        x: 0,
        y: 0,
        visible: false,
      }));

      renderer.setAnimationLoop((timestamp: number) => {
        if (!timer || !renderer || !scene || !controls) return;

        timer.update(timestamp);
        const delta = Math.min(Math.max(timer.getDelta(), 0.001), 0.05);
        const elapsed = timer.getElapsed();

        const station = activeStationRef.current;
        const canInteract = interactiveRef.current && station === 'home';
        const lvlFactor = (levelRef.current - 1) / 19; // 0..1 radiance boost with level

        // 1) Camera Choreography with THREE.MathUtils.damp
        const pose = getStationCameraPose(station, camera.aspect);
        desiredCamPos.set(...pose.pos);
        desiredTarget.set(...pose.target);

        if (!canInteract) {
          // Subtle cinematic breathing float behind study modules
          desiredCamPos.x += Math.sin(elapsed * 0.42) * 0.22;
          desiredCamPos.y += Math.cos(elapsed * 0.35) * 0.1;

          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.2, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.2, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.2, delta);

          currentTarget.x = THREE.MathUtils.damp(currentTarget.x, desiredTarget.x, 4.8, delta);
          currentTarget.y = THREE.MathUtils.damp(currentTarget.y, desiredTarget.y, 4.8, delta);
          currentTarget.z = THREE.MathUtils.damp(currentTarget.z, desiredTarget.z, 4.8, delta);

          controls.target.copy(currentTarget);
          camera.lookAt(currentTarget);
        } else {
          if (cameraTransitionRef.current) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.6, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.6, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.6, delta);

            controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 5.2, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 5.2, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 5.2, delta);

            if (
              camera.position.distanceToSquared(desiredCamPos) < 0.025 &&
              controls.target.distanceToSquared(desiredTarget) < 0.015
            ) {
              cameraTransitionRef.current = false;
            }
          }
          controls.update();
          currentTarget.copy(controls.target);
        }

        // Brief camera micro-shake on 'wrong' without corrupting camera pose
        let appliedShake = false;
        if (shakeTimeRemaining > 0) {
          shakeTimeRemaining = Math.max(0, shakeTimeRemaining - delta);
          const decayFrac = shakeTimeRemaining / shakeDuration;
          const mag = shakeStrength * decayFrac;
          shakeOffset.set(
            Math.sin(elapsed * 64) * mag,
            Math.cos(elapsed * 52) * mag * 0.55,
            0,
          );
          camera.position.add(shakeOffset);
          appliedShake = true;
        }

        // 2) Animate Sky Twinkling Stars & Pond Shimmer
        starsPoints.rotation.y = elapsed * 0.008;
        for (let i = 0; i < starCount; i++) {
          const twinkle = 0.62 + 0.38 * Math.sin(elapsed * 2.1 + starPhases[i]);
          starColors[i * 3] = starBaseColors[i * 3] * twinkle;
          starColors[i * 3 + 1] = starBaseColors[i * 3 + 1] * twinkle;
          starColors[i * 3 + 2] = starBaseColors[i * 3 + 2] * twinkle;
        }
        starColorAttr.needsUpdate = true;

        pondRingMat.emissiveIntensity = 0.42 + Math.sin(elapsed * 1.45) * 0.14;

        // 3) Animate Floating Satellite Rocks, Swaying Torii Lanterns, and Warm Toro Flicker
        for (let i = 0; i < floatingIslets.length; i++) {
          const islet = floatingIslets[i];
          islet.mesh.position.y = islet.baseY + Math.sin(elapsed * islet.speed + islet.phase) * 0.16;
          islet.mesh.rotation.y += delta * 0.12;
        }

        hangingLanternPivots.forEach((pivot, idx) => {
          pivot.rotation.z = Math.sin(elapsed * 1.85 + idx * 1.4) * 0.11;
          pivot.rotation.x = Math.cos(elapsed * 1.3 + idx * 0.9) * 0.045;
        });

        toroLights.forEach((light, idx) => {
          light.intensity =
            (22 + lvlFactor * 6) +
            Math.sin(elapsed * 4.2 + idx * 1.7) * 2.2 +
            Math.cos(elapsed * 7.1 + idx) * 1.1;
        });

        // 4) Animate 5 Interactive Shrines (floating crystals, aura rings, hover/active glow)
        const activeHover = hoveredStationRef.current;
        SHRINE_CONFIGS.forEach((cfg, idx) => {
          const sh = shrines[cfg.id];
          const isHighlighted = activeHover === cfg.id || station === cfg.id;
          const speedMult = isHighlighted ? 2.4 : 1.0;

          const floatTargetY =
            sh.crystalBaseY +
            (isHighlighted ? 0.18 : 0) +
            Math.sin(elapsed * 2.1 + idx * 1.1) * 0.09;
          sh.crystal.position.y = THREE.MathUtils.damp(sh.crystal.position.y, floatTargetY, 7, delta);
          sh.crystal.rotation.y += delta * 1.15 * speedMult;

          sh.ring.rotation.z += delta * 0.95 * speedMult;
          if (sh.secondaryRing) {
            sh.secondaryRing.rotation.y -= delta * 0.72 * speedMult;
            sh.secondaryRing.rotation.x += delta * 0.35;
          }

          const targetLight =
            sh.baseLightIntensity * (1 + lvlFactor * 0.28) * (isHighlighted ? 1.55 : 1.0);
          sh.light.intensity = THREE.MathUtils.damp(sh.light.intensity, targetLight, 6, delta);

          const targetEmissive = isHighlighted ? 2.15 : 1.15 + lvlFactor * 0.3;
          sh.crystalMat.emissiveIntensity = THREE.MathUtils.damp(
            sh.crystalMat.emissiveIntensity,
            targetEmissive,
            6,
            delta,
          );
          sh.plinthGlowMat.emissiveIntensity = THREE.MathUtils.damp(
            sh.plinthGlowMat.emissiveIntensity,
            isHighlighted ? 1.85 : 0.82,
            6,
            delta,
          );

          if (sh.haloSprite) {
            sh.haloSprite.position.y = sh.crystal.position.y;
            const baseScale = cfg.id === 'pro' ? 2.15 : 1.55;
            const pulse =
              baseScale *
              (isHighlighted ? 1.32 : 1.0 + lvlFactor * 0.14) *
              (0.94 + Math.sin(elapsed * 2.4 + idx) * 0.08);
            sh.haloSprite.scale.set(pulse, pulse, 1);
          }
        });

        // 5) Animate 160 Instanced Sakura Petals (1 draw call)
        for (let i = 0; i < SAKURA_COUNT; i++) {
          const p = petals[i];
          const windGust = Math.sin(elapsed * 0.8 + p.phase) * 0.24;
          p.x += (p.vx + windGust) * delta;
          p.y += p.vy * delta;
          p.z += (p.vz + Math.cos(elapsed * 0.65 + p.phase) * 0.14) * delta;

          p.rotX += p.spinX * delta;
          p.rotY += p.spinY * delta;
          p.rotZ += p.spinZ * delta;

          if (p.y < -0.4 || p.x > 7.8 || p.z > 7.5) {
            p.x = -7.2 + Math.random() * 10.5;
            p.y = 4.6 + Math.random() * 2.4;
            p.z = -6.8 + Math.random() * 11.0;
          }

          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          sakuraMesh.setMatrixAt(i, dummy.matrix);
        }
        sakuraMesh.instanceMatrix.needsUpdate = true;

        // 6) Animate 80-Particle Dynamic 3D Celebration Burst Pool
        let burstDirty = false;
        for (let i = 0; i < BURST_COUNT; i++) {
          const b = burstPool[i];
          if (!b.active) continue;
          burstDirty = true;
          b.life += delta;
          if (b.life >= b.maxLife) {
            b.active = false;
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            burstMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }

          b.vy -= 4.2 * delta; // graceful gravity
          b.vx *= 1 - 0.6 * delta;
          b.vz *= 1 - 0.6 * delta;
          b.x += b.vx * delta;
          b.y += b.vy * delta;
          b.z += b.vz * delta;
          b.rotX += b.spinX * delta;
          b.rotY += b.spinY * delta;

          const progress = b.life / b.maxLife;
          const fadeScale = b.baseScale * Math.sin((1 - progress) * Math.PI * 0.5);

          dummy.position.set(b.x, b.y, b.z);
          dummy.rotation.set(b.rotX, b.rotY, 0);
          dummy.scale.setScalar(Math.max(0.001, fadeScale));
          dummy.updateMatrix();
          burstMesh.setMatrixAt(i, dummy.matrix);
        }
        if (burstDirty) {
          burstMesh.instanceMatrix.needsUpdate = true;
        }

        if (burstLightEnergy > 0.05) {
          burstLightEnergy = THREE.MathUtils.damp(burstLightEnergy, 0, 4.5, delta);
          burstLight.intensity = burstLightEnergy;
        } else if (burstLight.intensity !== 0) {
          burstLight.intensity = 0;
        }

        // 7) Render Frame
        renderer.render(scene, camera);

        // Undo micro-shake before projecting pins / next frame OrbitControls
        if (appliedShake) {
          camera.position.sub(shakeOffset);
        }

        // 8) Project 5 Shrine Positions to Non-Overlapping 2D Floating Pins (clamped [14%..86%] width)
        if (canInteract) {
          const minX = Math.max(viewportWidth * 0.14, 52);
          const maxX = Math.min(viewportWidth * 0.86, viewportWidth - 52);
          const padTop = viewportWidth < 460 ? 104 : 98;
          const padBottom = viewportWidth < 460 ? 154 : 138;

          for (let i = 0; i < SHRINE_CONFIGS.length; i++) {
            const cfg = SHRINE_CONFIGS[i];
            const sh = shrines[cfg.id];
            projectVec.copy(sh.pinAnchor).project(camera);

            const isInFront = projectVec.z >= -1 && projectVec.z <= 1;
            const px = (projectVec.x * 0.5 + 0.5) * viewportWidth;
            const py = (-projectVec.y * 0.5 + 0.5) * viewportHeight;

            projectedPins[i].x = THREE.MathUtils.clamp(px, minX, Math.max(minX, maxX));
            projectedPins[i].y = THREE.MathUtils.clamp(
              py,
              padTop,
              Math.max(padTop, viewportHeight - padBottom),
            );
            projectedPins[i].visible = isInFront;
          }

          // Pairwise non-overlapping repulsion pass so pins never stack on top of each other
          const minDx = viewportWidth < 460 ? 104 : 122;
          const minDy = 38;
          for (let iter = 0; iter < 3; iter++) {
            for (let i = 0; i < projectedPins.length; i++) {
              const a = projectedPins[i];
              if (!a.visible) continue;
              for (let j = i + 1; j < projectedPins.length; j++) {
                const b = projectedPins[j];
                if (!b.visible) continue;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
                  const pushY = (minDy - Math.abs(dy)) * 0.52;
                  if (dy >= 0) {
                    a.y -= pushY;
                    b.y += pushY;
                  } else {
                    a.y += pushY;
                    b.y -= pushY;
                  }
                  a.y = THREE.MathUtils.clamp(a.y, padTop, Math.max(padTop, viewportHeight - padBottom));
                  b.y = THREE.MathUtils.clamp(b.y, padTop, Math.max(padTop, viewportHeight - padBottom));
                }
              }
            }
          }

          for (let i = 0; i < projectedPins.length; i++) {
            const pin = projectedPins[i];
            const el = pinRefs.current[pin.id];
            if (!el) continue;
            if (pin.visible) {
              el.style.transform = `translate3d(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
              el.style.opacity = '1';
              el.style.pointerEvents = 'auto';
            } else {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            }
          }
        } else {
          for (let i = 0; i < SHRINE_CONFIGS.length; i++) {
            const el = pinRefs.current[SHRINE_CONFIGS[i].id];
            if (el && el.style.opacity !== '0') {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            }
          }
        }
      });
    } catch {
      setWebglFailed(true);
    }

    return () => {
      syncControlsRef.current = null;
      triggerEffectRef.current = null;

      cleanupListeners.forEach((fn) => fn());
      resizeObserver?.disconnect();

      if (renderer) {
        renderer.setAnimationLoop(null);
      }

      if (timer) {
        timer.disconnect();
        timer.dispose();
      }

      controls?.dispose();
      envRenderTarget?.dispose();

      // Thoroughly dispose all scene geometries, materials, and textures
      if (scene) {
        const geometries = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();
        const textures = new Set<THREE.Texture>(extraTextures);

        scene.traverse((obj) => {
          const meshLike = obj as THREE.Mesh;
          if (meshLike.geometry && typeof meshLike.geometry.dispose === 'function') {
            geometries.add(meshLike.geometry);
          }
          const mat = meshLike.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => materials.add(m));
          } else if (mat) {
            materials.add(mat);
          }
        });

        materials.forEach((mat) => {
          const matRecord = mat as unknown as Record<string, unknown>;
          for (const key of Object.keys(matRecord)) {
            const val = matRecord[key];
            if (val instanceof THREE.Texture) {
              textures.add(val);
            }
          }
          mat.dispose();
        });
        geometries.forEach((geo) => geo.dispose());
        textures.forEach((tex) => tex.dispose());
      }

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  const isMy = lang === 'my';
  const showInteractivePins = interactive && activeStation === 'home';

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 70% 55% at 54% 24%, rgba(230, 72, 96, 0.22), rgba(234, 179, 84, 0.08) 38%, #060A15 74%)',
      }}
    >
      {webglFailed ? (
        /* Graceful midnight Kyoto gradient fallback for no-GPU / headless browsers */
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6">
          <div
            className="w-40 h-40 rounded-full opacity-75 blur-xl pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(247, 207, 134, 0.85) 0%, rgba(230, 72, 96, 0.45) 55%, transparent 75%)',
            }}
          />
          {showInteractivePins && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 max-w-md z-10">
              {SHRINE_CONFIGS.map((shrine) => (
                <button
                  key={shrine.id}
                  type="button"
                  onClick={() => onSelectStation(shrine.id)}
                  className="px-3 py-1.5 rounded-full bg-[#070B14]/85 border border-slate-700/80 hover:border-slate-400 text-xs font-semibold text-[#F2F5FA] flex items-center gap-2 transition cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: shrine.accentCss }}
                  />
                  <span className={isMy ? 'font-my-heading' : 'font-latin'}>
                    {isMy ? shrine.labelMy : shrine.labelEn}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div
            ref={containerRef}
            className="absolute inset-0 w-full h-full"
            aria-label="KaigoPass 3D Kyoto Sanctuary Island"
          />

          {/* Projected 2D Floating Landmark Pins over 3D Shrines */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {SHRINE_CONFIGS.map((shrine) => {
              const isHovered = hoveredPin === shrine.id;
              return (
                <button
                  key={shrine.id}
                  ref={(el) => {
                    pinRefs.current[shrine.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectStation(shrine.id)}
                  onMouseEnter={() => {
                    hoveredStationRef.current = shrine.id;
                    setHoveredPin(shrine.id);
                  }}
                  onMouseLeave={() => {
                    if (hoveredStationRef.current === shrine.id) {
                      hoveredStationRef.current = null;
                      setHoveredPin(null);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    opacity: 0,
                    pointerEvents: 'none',
                    borderColor: isHovered ? shrine.accentCss : 'rgba(148, 163, 184, 0.28)',
                    boxShadow: isHovered
                      ? `0 0 18px ${shrine.accentCss}55`
                      : '0 4px 16px rgba(2, 6, 18, 0.6)',
                  }}
                  className="px-2 sm:px-2.5 py-1 rounded-full bg-[#070B14]/84 backdrop-blur-md border text-[11px] font-semibold text-[#F2F5FA] flex items-center gap-1.5 max-w-[136px] sm:max-w-none whitespace-nowrap transition-[border-color,box-shadow,background-color] duration-150 hover:bg-[#111A2E]/95 cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: shrine.accentCss,
                      boxShadow: `0 0 8px ${shrine.accentCss}`,
                    }}
                  />
                  <span className={`truncate ${isMy ? 'font-my-heading leading-snug' : 'font-latin'}`}>
                    {isMy ? shrine.labelMy : shrine.labelEn}
                  </span>
                  <span className="hidden sm:inline font-jp text-[10px] text-slate-400">
                    {shrine.jp}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default KaigoWorld3D;
