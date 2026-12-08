import * as THREE from 'three';

export type DayPeriodMode = 'auto' | 'morning' | 'afternoon' | 'evening' | 'night';
export type ResolvedDayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export interface DaytimePalette {
  period: ResolvedDayPeriod;
  sunColor: string;
  sunIntensity: number;
  sunDir: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skyGlow: string;
  skyBelow: string;
  fogColor: string;
  fogDensity: number;
  fujiSlopeDark: string;
  fujiSlopeLit: string;
  fujiSnowShadow: string;
  fujiSnowLit: string;
  fujiMist: string;
  farHill: string;
  nearHill: string;
  groundTint: string;
  exposure: number;
  lamps: number;     // 0..1 street lanterns & pools
  windows: number;   // 0..1 warm shoji windows
  stars: number;     // 0..1 night starfield
  moon: number;      // 0..1 night moon disc
  sunDisc: number;   // 0..1 daytime/sunset sun disc
  glareOpacity: number;
  glareColor: string;
  glareXPercent: number;
  glareYPercent: number;
  gradeColor: string;
  gradeOpacity: number;
  vignette: number;
}

const PERIOD_LOOKS: Record<ResolvedDayPeriod, DaytimePalette> = {
  morning: {
    period: 'morning',
    sunColor: '#FFCBA0',
    sunIntensity: 2.35,
    sunDir: [11, 7.5, 8.5],
    hemiSky: '#FCE2CC',
    hemiGround: '#8B7968',
    hemiIntensity: 1.48,
    skyZenith: '#7CA8DB',
    skyMid: '#DFBFC8',
    skyHorizon: '#FCD5B2',
    skyGlow: '#FFE6B8',
    skyBelow: '#3B4248',
    fogColor: '#CFAFBC',
    fogDensity: 0.0068,
    fujiSlopeDark: '#4B527A',
    fujiSlopeLit: '#797EA8',
    fujiSnowShadow: '#C9C4DC',
    fujiSnowLit: '#FFF2E6',
    fujiMist: '#D8B9C2',
    farHill: '#635C82',
    nearHill: '#444F5E',
    groundTint: '#486B58',
    exposure: 1.03,
    lamps: 0.15,
    windows: 0.22,
    stars: 0.0,
    moon: 0.0,
    sunDisc: 1.0,
    glareOpacity: 0.88,
    glareColor: '#FFD699',
    glareXPercent: 82,
    glareYPercent: 14,
    gradeColor: '#FFB88E',
    gradeOpacity: 0.05,
    vignette: 0.14,
  },
  afternoon: {
    period: 'afternoon',
    sunColor: '#FFF3DE',
    sunIntensity: 2.55,
    sunDir: [-5, 16, 8],
    hemiSky: '#E6F3FF',
    hemiGround: '#8D8974',
    hemiIntensity: 1.56,
    skyZenith: '#4D99E2',
    skyMid: '#98CCF4',
    skyHorizon: '#EDE9DA',
    skyGlow: '#FFF7DF',
    skyBelow: '#3F524C',
    fogColor: '#B5D2EB',
    fogDensity: 0.0052,
    fujiSlopeDark: '#3E5782',
    fujiSlopeLit: '#6585B2',
    fujiSnowShadow: '#C2D4EA',
    fujiSnowLit: '#FFFFFF',
    fujiMist: '#BDD5EA',
    farHill: '#55759B',
    nearHill: '#3F6462',
    groundTint: '#557D5D',
    exposure: 0.98,
    lamps: 0.0,
    windows: 0.08,
    stars: 0.0,
    moon: 0.0,
    sunDisc: 0.92,
    glareOpacity: 0.72,
    glareColor: '#FFF4D4',
    glareXPercent: 22,
    glareYPercent: 10,
    gradeColor: '#FFFFFF',
    gradeOpacity: 0.0,
    vignette: 0.1,
  },
  evening: {
    period: 'evening',
    sunColor: '#FFA15E',
    sunIntensity: 2.38,
    sunDir: [-12, 4.8, 6.5],
    hemiSky: '#F3B896',
    hemiGround: '#6B4D5A',
    hemiIntensity: 1.38,
    skyZenith: '#3E3A6C',
    skyMid: '#9C526D',
    skyHorizon: '#F39460',
    skyGlow: '#FFC576',
    skyBelow: '#241F30',
    fogColor: '#8B5568',
    fogDensity: 0.0082,
    fujiSlopeDark: '#352A54',
    fujiSlopeLit: '#6A476E',
    fujiSnowShadow: '#B48DB0',
    fujiSnowLit: '#FFD8BF',
    fujiMist: '#9B6070',
    farHill: '#4A365A',
    nearHill: '#2F2C45',
    groundTint: '#3A5248',
    exposure: 1.04,
    lamps: 0.82,
    windows: 0.86,
    stars: 0.22,
    moon: 0.25,
    sunDisc: 0.96,
    glareOpacity: 0.96,
    glareColor: '#FF9E57',
    glareXPercent: 16,
    glareYPercent: 18,
    gradeColor: '#FF7D42',
    gradeOpacity: 0.07,
    vignette: 0.2,
  },
  night: {
    period: 'night',
    sunColor: '#A6BDF8',
    sunIntensity: 1.15,
    sunDir: [-6, 13, 7.5],
    hemiSky: '#5C6EA0',
    hemiGround: '#2A2540',
    hemiIntensity: 1.24,
    skyZenith: '#0E152E',
    skyMid: '#212246',
    skyHorizon: '#3B3560',
    skyGlow: '#5C446E',
    skyBelow: '#141622',
    fogColor: '#1E1D33',
    fogDensity: 0.0102,
    fujiSlopeDark: '#1E1C36',
    fujiSlopeLit: '#38325C',
    fujiSnowShadow: '#8B7DA6',
    fujiSnowLit: '#DCE4FA',
    fujiMist: '#2E2847',
    farHill: '#24203C',
    nearHill: '#191B2E',
    groundTint: '#263C39',
    exposure: 1.1,
    lamps: 1.0,
    windows: 1.0,
    stars: 1.0,
    moon: 1.0,
    sunDisc: 0.0,
    glareOpacity: 0.0,
    glareColor: '#A6BDF8',
    glareXPercent: 20,
    glareYPercent: 16,
    gradeColor: '#1C2E66',
    gradeOpacity: 0.06,
    vignette: 0.28,
  },
};

const HOUR_KEYS: ReadonlyArray<[number, ResolvedDayPeriod]> = [
  [0, 'night'],
  [4.4, 'night'],
  [5.6, 'morning'],
  [9.4, 'morning'],
  [10.6, 'afternoon'],
  [15.4, 'afternoon'],
  [16.4, 'evening'],
  [18.4, 'evening'],
  [19.6, 'night'],
  [24, 'night'],
];

const _cA = new THREE.Color();
const _cB = new THREE.Color();

function lerpHex(a: string, b: string, f: number): string {
  return '#' + _cA.set(a).lerp(_cB.set(b), f).getHexString(THREE.SRGBColorSpace);
}

function lerpNum(a: number, b: number, f: number): number {
  return a + (b - a) * f;
}

export function periodForHour(hour: number): ResolvedDayPeriod {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'afternoon';
  if (h >= 16 && h < 19) return 'evening';
  return 'night';
}

export function readQueryPeriodOverride(): ResolvedDayPeriod | number | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('time');
    if (t !== null && t !== '' && Number.isFinite(Number(t))) {
      return Number(t);
    }
    const p = params.get('period')?.toLowerCase();
    if (p === 'morning' || p === 'afternoon' || p === 'evening' || p === 'night') {
      return p;
    }
    if (p === 'noon' || p === 'day') return 'afternoon';
  } catch {
    // ignore URL parsing errors
  }
  return null;
}

export function samplePaletteForHour(hour: number): DaytimePalette {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < HOUR_KEYS.length - 2 && h >= HOUR_KEYS[i + 1][0]) i++;
  const [h0, pA] = HOUR_KEYS[i];
  const [h1, pB] = HOUR_KEYS[i + 1];
  let f = h1 > h0 ? (h - h0) / (h1 - h0) : 0;
  f = f * f * (3 - 2 * f);
  return blendPalettes(PERIOD_LOOKS[pA], PERIOD_LOOKS[pB], f, periodForHour(h));
}

export function getPaletteForMode(mode: DayPeriodMode, date = new Date()): DaytimePalette {
  if (mode !== 'auto') {
    return { ...PERIOD_LOOKS[mode], sunDir: [...PERIOD_LOOKS[mode].sunDir] as [number, number, number] };
  }
  const override = readQueryPeriodOverride();
  if (typeof override === 'number') {
    return samplePaletteForHour(override);
  }
  if (override !== null) {
    return { ...PERIOD_LOOKS[override], sunDir: [...PERIOD_LOOKS[override].sunDir] as [number, number, number] };
  }
  const hour = date.getHours() + date.getMinutes() / 60;
  return samplePaletteForHour(hour);
}

export function blendPalettes(
  a: DaytimePalette,
  b: DaytimePalette,
  f: number,
  periodOverride?: ResolvedDayPeriod,
): DaytimePalette {
  const k = THREE.MathUtils.clamp(f, 0, 1);
  return {
    period: periodOverride ?? (k < 0.5 ? a.period : b.period),
    sunColor: lerpHex(a.sunColor, b.sunColor, k),
    sunIntensity: lerpNum(a.sunIntensity, b.sunIntensity, k),
    sunDir: [
      lerpNum(a.sunDir[0], b.sunDir[0], k),
      lerpNum(a.sunDir[1], b.sunDir[1], k),
      lerpNum(a.sunDir[2], b.sunDir[2], k),
    ],
    hemiSky: lerpHex(a.hemiSky, b.hemiSky, k),
    hemiGround: lerpHex(a.hemiGround, b.hemiGround, k),
    hemiIntensity: lerpNum(a.hemiIntensity, b.hemiIntensity, k),
    skyZenith: lerpHex(a.skyZenith, b.skyZenith, k),
    skyMid: lerpHex(a.skyMid, b.skyMid, k),
    skyHorizon: lerpHex(a.skyHorizon, b.skyHorizon, k),
    skyGlow: lerpHex(a.skyGlow, b.skyGlow, k),
    skyBelow: lerpHex(a.skyBelow, b.skyBelow, k),
    fogColor: lerpHex(a.fogColor, b.fogColor, k),
    fogDensity: lerpNum(a.fogDensity, b.fogDensity, k),
    fujiSlopeDark: lerpHex(a.fujiSlopeDark, b.fujiSlopeDark, k),
    fujiSlopeLit: lerpHex(a.fujiSlopeLit, b.fujiSlopeLit, k),
    fujiSnowShadow: lerpHex(a.fujiSnowShadow, b.fujiSnowShadow, k),
    fujiSnowLit: lerpHex(a.fujiSnowLit, b.fujiSnowLit, k),
    fujiMist: lerpHex(a.fujiMist, b.fujiMist, k),
    farHill: lerpHex(a.farHill, b.farHill, k),
    nearHill: lerpHex(a.nearHill, b.nearHill, k),
    groundTint: lerpHex(a.groundTint, b.groundTint, k),
    exposure: lerpNum(a.exposure, b.exposure, k),
    lamps: lerpNum(a.lamps, b.lamps, k),
    windows: lerpNum(a.windows, b.windows, k),
    stars: lerpNum(a.stars, b.stars, k),
    moon: lerpNum(a.moon, b.moon, k),
    sunDisc: lerpNum(a.sunDisc, b.sunDisc, k),
    glareOpacity: lerpNum(a.glareOpacity, b.glareOpacity, k),
    glareColor: lerpHex(a.glareColor, b.glareColor, k),
    glareXPercent: lerpNum(a.glareXPercent, b.glareXPercent, k),
    glareYPercent: lerpNum(a.glareYPercent, b.glareYPercent, k),
    gradeColor: lerpHex(a.gradeColor, b.gradeColor, k),
    gradeOpacity: lerpNum(a.gradeOpacity, b.gradeOpacity, k),
    vignette: lerpNum(a.vignette, b.vignette, k),
  };
}
