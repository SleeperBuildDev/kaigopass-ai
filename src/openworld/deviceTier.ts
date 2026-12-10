// Device-Spec Auto-Detection & Adaptive Far-Sight Graphics Profiles for KaigoPass AI Open World
// Dynamically scales draw distance, eager town streaming radius, shadow map size, pixel ratio,
// and atmospheric fog clarity based on the user's phone/PC GPU, RAM, and CPU specs!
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
  pixelRatioCap: number;
  detailDensity: number;
  labelMy: string;
  labelEn: string;
  shortTag: string;
}

export const GRAPHICS_MODE_STORAGE_KEY = 'kp_graphics_mode_v1';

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
    pixelRatioCap: 2.25,
    detailDensity: 1.0,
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
    pixelRatioCap: 2.0,
    detailDensity: 0.88,
    labelMy: 'မြင့် (High 2.4km)',
    labelEn: 'High (2.4 km View)',
    shortTag: 'HIGH',
  },
  medium: {
    tier: 'medium',
    cameraFar: 1800,
    skyRadius: 1550,
    fogDensityScale: 0.34,
    fullDetailRadius: 380,
    unloadRadius: 520,
    maxLoadedTowns: 3,
    eagerPreloadAll: false,
    preloadDelayMs: 650,
    shadowMapSize: 1024,
    shadowFrustum: 34,
    pixelRatioCap: 1.5,
    detailDensity: 0.72,
    labelMy: 'အလယ်အလတ် (Med 1.8km)',
    labelEn: 'Medium (1.8 km View)',
    shortTag: 'MED',
  },
  low: {
    tier: 'low',
    cameraFar: 1300,
    skyRadius: 1120,
    fogDensityScale: 0.44,
    fullDetailRadius: 230,
    unloadRadius: 320,
    maxLoadedTowns: 2,
    eagerPreloadAll: false,
    preloadDelayMs: 900,
    shadowMapSize: 512,
    shadowFrustum: 26,
    pixelRatioCap: 1.25,
    detailDensity: 0.55,
    labelMy: 'ပေါ့ပါး (Low 1.3km)',
    labelEn: 'Low (1.3 km View)',
    shortTag: 'LOW',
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
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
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

  // Software rasterizer fallback (e.g. SwiftShader / llvmpipe) -> still render far vista cleanly on 'high' for desktop QA or 'medium' for mobile
  const isSoftware = /SwiftShader|llvmpipe|Software/i.test(gpuStr);
  const isDesktopGpu = /RTX|GTX|GeForce|Radeon|RX \d|Apple M\d|Intel.*Iris|Intel.*Arc|UHD|Direct3D11/i.test(gpuStr);
  const isFlagshipMobileGpu = /Adreno \(TM\) 7|Apple A1[5-9]|Apple GPU|Mali-G71|Mali-G72|Immortalis|Xclipse/i.test(gpuStr);
  const isBudgetMobileGpu = /Adreno \(TM\) [345]|Mali-G5|Mali-T|PowerVR|IMG/i.test(gpuStr);

  if (!isMobile) {
    if (isDesktopGpu && cores >= 6 && memGb >= 8 && maxTex >= 8192) return 'ultra';
    if (isSoftware) return 'high';
    if (cores >= 4 && memGb >= 4) return 'high';
    return 'medium';
  }

  // Mobile phone / tablet spec classification
  if (isBudgetMobileGpu || memGb <= 2 || cores <= 3 || maxTex < 4096) {
    return 'low';
  }
  if ((isFlagshipMobileGpu || memGb >= 8) && cores >= 6 && maxTex >= 8192) {
    return 'ultra';
  }
  if (memGb >= 6 || (cores >= 6 && !isBudgetMobileGpu) || /iPhone|iPad/i.test(ua)) {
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
): DeviceQualityProfile {
  const effective: DeviceQualityTier = mode === 'auto' ? detectedTier : mode;
  return QUALITY_PROFILES[effective];
}
