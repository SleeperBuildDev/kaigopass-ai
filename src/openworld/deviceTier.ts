// Device-Spec Auto-Detection, Mobile Thermal Governor & Adaptive Far-Sight Graphics Profiles
// Dynamically scales draw distance, town streaming budget, shadow map size, pixel ratio,
// FPS pacing, and atmospheric fog clarity separately for mobile phones vs desktop PCs so
// phones stay cool and smooth while preserving full 1.5–2.4 km panoramic skyline far-sight!
// Strictly Zero-Emoji, 100% NFC Burmese Unicode.

import type * as THREE from 'three';

export type DeviceQualityTier = 'ultra' | 'high' | 'medium' | 'low';
export type GraphicsQualityMode = 'auto' | DeviceQualityTier;

export interface DeviceQualityProfile {
  tier: DeviceQualityTier;
  cameraFar: number;
  skyRadius: number;
  fogDensityScale: number;
  fullDetailRadius: number;
  unloadRadius: number;
  maxLoadedTowns: number;
  eagerPreloadAll: boolean;
  preloadDelayMs: number;
  shadowMapSize: number;
  shadowFrustum: number;
  /** How many rendered frames between shadow-map re-bakes while moving (1 = every frame) */
  shadowUpdateInterval: number;
  pixelRatioCap: number;
  detailDensity: number;
  /** Target frame pacing cap (mobile caps prevent 90Hz/120Hz OLED thermal runaway) */
  targetFps: number;
  /** Number of 3D swirling sakura petals around the player */
  petalCount: number;
  /** Distance within which loaded town animations run at full rate */
  townAnimateRadius: number;
  /** Max texture anisotropy (mobile GPUs stay much cooler at <= 2) */
  maxAnisotropy: number;
  labelMy: string;
  labelEn: string;
  shortTag: string;
}

export const GRAPHICS_MODE_STORAGE_KEY = 'kp_graphics_mode_v1';

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  try {
    if (window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth <= 1024) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

// Desktop PC / Laptop profiles (abundant cooling & dedicated/integrated GPU)
export const QUALITY_PROFILES: Readonly<Record<DeviceQualityTier, DeviceQualityProfile>> = {
  ultra: {
    tier: 'ultra',
    cameraFar: 3200,
    skyRadius: 2700,
    fogDensityScale: 0.2,
    fullDetailRadius: 1200,
    unloadRadius: 1600,
    maxLoadedTowns: 5,
    eagerPreloadAll: true,
    preloadDelayMs: 260,
    shadowMapSize: 2048,
    shadowFrustum: 56,
    shadowUpdateInterval: 1,
    pixelRatioCap: 2.0,
    detailDensity: 1.0,
    targetFps: 60,
    petalCount: 220,
    townAnimateRadius: 280,
    maxAnisotropy: 4,
    labelMy: 'အမြင့်ဆုံး (Ultra 3.2km)',
    labelEn: 'Ultra (3.2 km View)',
    shortTag: 'ULTRA',
  },
  high: {
    tier: 'high',
    cameraFar: 2400,
    skyRadius: 2050,
    fogDensityScale: 0.26,
    fullDetailRadius: 720,
    unloadRadius: 960,
    maxLoadedTowns: 5,
    eagerPreloadAll: true,
    preloadDelayMs: 420,
    shadowMapSize: 1024,
    shadowFrustum: 44,
    shadowUpdateInterval: 1,
    pixelRatioCap: 1.75,
    detailDensity: 0.88,
    targetFps: 60,
    petalCount: 160,
    townAnimateRadius: 220,
    maxAnisotropy: 4,
    labelMy: 'မြင့် (High 2.4km)',
    labelEn: 'High (2.4 km View)',
    shortTag: 'HIGH',
  },
  medium: {
    tier: 'medium',
    cameraFar: 1800,
    skyRadius: 1550,
    fogDensityScale: 0.34,
    fullDetailRadius: 340,
    unloadRadius: 480,
    maxLoadedTowns: 3,
    eagerPreloadAll: false,
    preloadDelayMs: 650,
    shadowMapSize: 1024,
    shadowFrustum: 34,
    shadowUpdateInterval: 2,
    pixelRatioCap: 1.4,
    detailDensity: 0.72,
    targetFps: 60,
    petalCount: 100,
    townAnimateRadius: 160,
    maxAnisotropy: 2,
    labelMy: 'အလယ်အလတ် (Med 1.8km)',
    labelEn: 'Medium (1.8 km View)',
    shortTag: 'MED',
  },
  low: {
    tier: 'low',
    cameraFar: 1300,
    skyRadius: 1120,
    fogDensityScale: 0.44,
    fullDetailRadius: 200,
    unloadRadius: 290,
    maxLoadedTowns: 2,
    eagerPreloadAll: false,
    preloadDelayMs: 900,
    shadowMapSize: 512,
    shadowFrustum: 26,
    shadowUpdateInterval: 3,
    pixelRatioCap: 1.15,
    detailDensity: 0.55,
    targetFps: 45,
    petalCount: 60,
    townAnimateRadius: 120,
    maxAnisotropy: 1,
    labelMy: 'ပေါ့ပါး (Cool 1.3km)',
    labelEn: 'Low / Cool (1.3 km View)',
    shortTag: 'COOL',
  },
};

// Mobile Phone / Tablet Thermal-Safe Profiles:
// Keep full 1.3–2.4 km panoramic skyline far-sight via worldHorizon 2-draw-call Proxy LODs,
// while capping active full-detail chunks, DPR fillrate, shadow rebake rate, and 90/120Hz burn!
export const MOBILE_QUALITY_PROFILES: Readonly<Record<DeviceQualityTier, DeviceQualityProfile>> = {
  ultra: {
    tier: 'ultra',
    cameraFar: 2200,
    skyRadius: 1900,
    fogDensityScale: 0.24,
    fullDetailRadius: 95,
    unloadRadius: 145,
    maxLoadedTowns: 2,
    eagerPreloadAll: false,
    preloadDelayMs: 520,
    shadowMapSize: 1024,
    shadowFrustum: 30,
    shadowUpdateInterval: 1,
    pixelRatioCap: 1.45,
    detailDensity: 0.88,
    targetFps: 45,
    petalCount: 90,
    townAnimateRadius: 135,
    maxAnisotropy: 2,
    labelMy: 'အမြင့်ဆုံး (Ultra 2.2km • 45fps)',
    labelEn: 'Ultra Mobile (2.2 km • 45fps)',
    shortTag: 'ULTRA',
  },
  high: {
    tier: 'high',
    cameraFar: 1650,
    skyRadius: 1450,
    fogDensityScale: 0.3,
    fullDetailRadius: 48,
    unloadRadius: 85,
    maxLoadedTowns: 2,
    eagerPreloadAll: false,
    preloadDelayMs: 650,
    shadowMapSize: 1024,
    shadowFrustum: 26,
    shadowUpdateInterval: 1,
    pixelRatioCap: 1.3,
    detailDensity: 0.78,
    targetFps: 40,
    petalCount: 72,
    townAnimateRadius: 115,
    maxAnisotropy: 2,
    labelMy: 'မြင့် + အေးမြ (High 1.6km • 40fps)',
    labelEn: 'High Balanced (1.6 km • 40fps)',
    shortTag: 'HIGH',
  },
  medium: {
    tier: 'medium',
    cameraFar: 1450,
    skyRadius: 1260,
    fogDensityScale: 0.36,
    fullDetailRadius: 42,
    unloadRadius: 72,
    maxLoadedTowns: 2,
    eagerPreloadAll: false,
    preloadDelayMs: 800,
    shadowMapSize: 1024,
    shadowFrustum: 22,
    shadowUpdateInterval: 1,
    pixelRatioCap: 1.15,
    detailDensity: 0.65,
    targetFps: 30,
    petalCount: 54,
    townAnimateRadius: 95,
    maxAnisotropy: 1,
    labelMy: 'အလယ်အလတ် (Med 1.4km • 30fps)',
    labelEn: 'Medium Cool (1.4 km • 30fps)',
    shortTag: 'MED',
  },
  low: {
    tier: 'low',
    cameraFar: 1150,
    skyRadius: 1000,
    fogDensityScale: 0.44,
    fullDetailRadius: 36,
    unloadRadius: 62,
    maxLoadedTowns: 1,
    eagerPreloadAll: false,
    preloadDelayMs: 1000,
    shadowMapSize: 0, // Contact blob shadows only — ice-cool battery mode!
    shadowFrustum: 16,
    shadowUpdateInterval: 6,
    pixelRatioCap: 1.0,
    detailDensity: 0.5,
    targetFps: 30,
    petalCount: 36,
    townAnimateRadius: 78,
    maxAnisotropy: 1,
    labelMy: 'ဘက်ထရီချွေတာ (Cool 1.1km • 30fps)',
    labelEn: 'Battery Cool (1.1 km • 30fps)',
    shortTag: 'COOL',
  },
};

export function loadSavedGraphicsMode(): GraphicsQualityMode {
  try {
    const raw = localStorage.getItem(GRAPHICS_MODE_STORAGE_KEY);
    if (raw === 'auto' || raw === 'ultra' || raw === 'high' || raw === 'medium' || raw === 'low') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

export function saveGraphicsMode(mode: GraphicsQualityMode): void {
  try {
    localStorage.setItem(GRAPHICS_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export function detectHardwareTier(renderer?: THREE.WebGLRenderer | null): DeviceQualityTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'high';

  const ua = navigator.userAgent || '';
  const isMobile = isMobileDevice();
  const cores = navigator.hardwareConcurrency || 4;
  const memGb = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? (isMobile ? 4 : 8);

  let gpuStr = '';
  let maxTex = 4096;
  if (renderer) {
    try {
      maxTex = renderer.capabilities.maxTextureSize || 4096;
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        gpuStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      }
    } catch {
      // ignore restricted WebGL debug extension
    }
  }

  const isSoftware = /SwiftShader|llvmpipe|Software/i.test(gpuStr);
  const isDesktopGpu = /RTX|GTX|GeForce|Radeon|RX \d|Apple M\d|Intel.*Iris|Intel.*Arc|UHD|Direct3D11/i.test(gpuStr);
  const isFlagshipMobileGpu = /Adreno \(TM\) 7|Apple A1[6-9]|Apple GPU|Mali-G715|Mali-G720|Immortalis|Xclipse/i.test(gpuStr);
  const isBudgetMobileGpu = /Adreno \(TM\) [345]|Mali-G5|Mali-T|PowerVR|IMG/i.test(gpuStr);

  if (!isMobile) {
    if (isDesktopGpu && cores >= 6 && memGb >= 8 && maxTex >= 8192) return 'ultra';
    if (isSoftware) return 'high';
    if (cores >= 4 && memGb >= 4) return 'high';
    return 'medium';
  }

  // Mobile phones NEVER auto-select 'ultra' to prevent thermal throttling & battery drain;
  // users with active coolers can still manually tap ULTRA anytime!
  if (isBudgetMobileGpu || memGb <= 3 || cores <= 3 || maxTex < 4096) {
    return 'low';
  }
  if (isFlagshipMobileGpu || (/iPhone|iPad/i.test(ua) && memGb >= 6) || (memGb >= 8 && cores >= 8)) {
    return 'high';
  }
  if (memGb >= 4 && cores >= 4) {
    return 'medium';
  }
  return 'low';
}

export function resolveQualityProfile(
  mode: GraphicsQualityMode,
  detectedTier: DeviceQualityTier,
  mobileOverride?: boolean,
): DeviceQualityProfile {
  const effective: DeviceQualityTier = mode === 'auto' ? detectedTier : mode;
  const mobile = mobileOverride ?? isMobileDevice();
  return mobile ? MOBILE_QUALITY_PROFILES[effective] : QUALITY_PROFILES[effective];
}
