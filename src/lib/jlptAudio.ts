// Zero-Lag Web Audio Sprite Engine for JLPT N5-N1 + Kana/Kanji Lessons
// Loads per-unit Japanese (Tokyo Neural) & Burmese Teacher (Yangon Gemini) sprite packs lazily,
// decodes into an LRU AudioBuffer cache, and plays sample-accurate slices at 0ms latency.
// Zero Unicode emojis, iOS Safari & Android Chrome gesture-safe.

import type { JlptLevel } from '../data/jlptTypes';
import { stopSpeaking } from './speech';
import { stopVoice } from './gameAudio';

export type JlptAudioLang = 'jp' | 'my';

export interface JlptAudioState {
  isPlaying: boolean;
  activeKey: string | null;
  activeLang: JlptAudioLang | null;
  playCount: number;
  lastKey: string | null;
  lastLang: JlptAudioLang | null;
  lastPack: string | null;
  lastSource: 'sprite' | 'tts' | null;
}

export interface JlptSequenceStep {
  lang: JlptAudioLang;
  text: string;
  rate?: number;
  delayAfterMs?: number;
}

interface SpritePack {
  packId: string;
  lang: JlptAudioLang;
  entries: Map<string, [number, number]>;
  buffer: AudioBuffer | null;
  rawArrayBuffer: ArrayBuffer | null;
  loadedAt: number;
}

interface RawSpriteIndex {
  pack?: string;
  lang?: string;
  audio?: string;
  entries?: Record<string, [number, number] | { start_s?: number; end_s?: number; start?: number; end?: number }>;
}

const MAX_PACKS_PER_LANG = 8;
const PINNED_PACK = 'kanji';
const INFLIGHT_WAIT_MS = 4500;

// Shared exact key functions (bit-for-bit aligned with Python sprite builders)
export function normAudioText(s: string): string {
  return String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function audioKey(s: string): string {
  const bytes = new TextEncoder().encode(normAudioText(s));
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ bytes[i], 0x01000193) >>> 0;
  }
  return `k_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function hasJapaneseText(s: string): boolean {
  return /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(s || '');
}

export function getUnitPackId(
  level: JlptLevel | 'kanji' | 'placement',
  unitNumber?: number | 'mock',
): string {
  if (level === 'kanji' || level === 'placement') return level;
  const lvl = level.toLowerCase();
  if (unitNumber === 'mock' || unitNumber === undefined) {
    return `${lvl}_mock`;
  }
  const num = Math.max(1, Math.floor(unitNumber));
  return `${lvl}_u${String(num).padStart(2, '0')}`;
}

function getAudioBaseUrl(): string {
  const base =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ??
    './';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}audio/jlpt/`;
}

function cleanJapaneseFallback(raw: string): string {
  let out = normAudioText(raw);
  // Strip parenthetical Burmese/romaji notes like "あ (a / အ)"
  out = out.replace(/[（(][^）)]*[）)]/g, ' ');
  // Strip Burmese script & pitch accent markers
  out = out.replace(/[\u1000-\u109F\uAA60-\uAA7F]/g, ' ');
  out = out.replace(/[＼\\〜～]/g, '');
  return out.replace(/\s+/g, ' ').trim();
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  return typeof ctor === 'function' ? ctor : null;
}

// =============================================================================
// SINGLETON WEB AUDIO ENGINE & LRU PACK CACHES
// =============================================================================

let sharedCtx: AudioContext | null = null;
let speechGain: GainNode | null = null;
let unlockedSilentPlayed = false;

let activeSource: AudioBufferSourceNode | null = null;
let activeNodeGain: GainNode | null = null;
let activeEndTimer: number | null = null;
let sequenceTimer: number | null = null;
let playbackGeneration = 0;

const jpPackCache = new Map<string, SpritePack>();
const myPackCache = new Map<string, SpritePack>();
const inflightPackLang = new Map<string, Promise<boolean>>();
const inflightCombined = new Map<string, Promise<boolean>>();
const failedPackLang = new Map<string, number>();
const FAILED_RETRY_COOLDOWN_MS = 15000;

function isPackLangCoolingDown(cacheKey: string): boolean {
  const ts = failedPackLang.get(cacheKey);
  if (ts === undefined) return false;
  if (Date.now() - ts >= FAILED_RETRY_COOLDOWN_MS) {
    failedPackLang.delete(cacheKey);
    return false;
  }
  return true;
}

let state: JlptAudioState = {
  isPlaying: false,
  activeKey: null,
  activeLang: null,
  playCount: 0,
  lastKey: null,
  lastLang: null,
  lastPack: null,
  lastSource: null,
};

const listeners = new Set<(next: JlptAudioState) => void>();

function emitState(patch: Partial<JlptAudioState>): void {
  state = { ...state, ...patch };
  const snapshot = { ...state };
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getJlptAudioState(): JlptAudioState {
  return { ...state };
}

export function subscribeJlptAudioState(
  cb: (next: JlptAudioState) => void,
): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getOrCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedCtx || sharedCtx.state === 'closed') {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return null;
      sharedCtx = new Ctor();
      speechGain = sharedCtx.createGain();
      speechGain.gain.setValueAtTime(1.0, sharedCtx.currentTime);
      speechGain.connect(sharedCtx.destination);
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/**
 * Synchronously creates/resumes shared AudioContext inside a user tap gesture
 * so iOS Safari and Android Chrome allow automatic playback on subsequent cards.
 */
export function unlockJlptAudio(): AudioContext | null {
  const ctx = getOrCreateContext();
  if (!ctx) return null;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (!unlockedSilentPlayed) {
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
      unlockedSilentPlayed = true;
    }
  } catch {
    // ignore unlock errors
  }
  return ctx;
}

function getCache(lang: JlptAudioLang): Map<string, SpritePack> {
  return lang === 'jp' ? jpPackCache : myPackCache;
}

function touchCacheEntry(cache: Map<string, SpritePack>, packId: string, pack: SpritePack): void {
  cache.delete(packId);
  pack.loadedAt = Date.now();
  cache.set(packId, pack);
  if (cache.size > MAX_PACKS_PER_LANG) {
    for (const key of cache.keys()) {
      if (key === PINNED_PACK || key === packId) continue;
      cache.delete(key);
      if (cache.size <= MAX_PACKS_PER_LANG) break;
    }
  }
}

function parseEntries(raw: RawSpriteIndex | null): Map<string, [number, number]> {
  const map = new Map<string, [number, number]>();
  if (!raw || typeof raw !== 'object') return map;
  const source =
    raw.entries && typeof raw.entries === 'object'
      ? raw.entries
      : (raw as unknown as Record<string, unknown>);
  for (const [k, val] of Object.entries(source)) {
    if (!k.startsWith('k_')) continue;
    if (Array.isArray(val) && val.length >= 2) {
      const s = Number(val[0]);
      const e = Number(val[1]);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s + 0.01) {
        map.set(k, [s, e]);
      }
    } else if (val && typeof val === 'object') {
      const obj = val as { start_s?: unknown; end_s?: unknown; start?: unknown; end?: unknown };
      const s = Number(obj.start_s ?? obj.start);
      const e = Number(obj.end_s ?? obj.end);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s + 0.01) {
        map.set(k, [s, e]);
      }
    }
  }
  return map;
}

async function decodeBufferSafe(
  ctx: AudioContext,
  arrBuf: ArrayBuffer,
): Promise<AudioBuffer | null> {
  try {
    // Clone so detached buffers never break retries
    const copy = arrBuf.slice(0);
    return await new Promise<AudioBuffer | null>((resolve) => {
      try {
        const p = ctx.decodeAudioData(
          copy,
          (decoded) => resolve(decoded),
          () => resolve(null),
        );
        if (p && typeof p.then === 'function') {
          p.then((decoded) => resolve(decoded)).catch(() => resolve(null));
        }
      } catch {
        resolve(null);
      }
    });
  } catch {
    return null;
  }
}

async function loadPackLang(packId: string, lang: JlptAudioLang): Promise<boolean> {
  if (typeof window === 'undefined' || !packId) return false;
  const cache = getCache(lang);
  const existing = cache.get(packId);
  if (existing) {
    touchCacheEntry(cache, packId, existing);
    if (!existing.buffer && existing.rawArrayBuffer) {
      const ctx = getOrCreateContext();
      if (ctx) {
        const decoded = await decodeBufferSafe(ctx, existing.rawArrayBuffer);
        if (decoded) {
          existing.buffer = decoded;
          existing.rawArrayBuffer = null;
        }
      }
    }
    return Boolean(existing.buffer && existing.entries.size > 0);
  }

  const cacheKey = `${packId}:${lang}`;
  if (isPackLangCoolingDown(cacheKey)) return false;

  const existingPromise = inflightPackLang.get(cacheKey);
  if (existingPromise) return existingPromise;

  const baseUrl = getAudioBaseUrl();
  const jsonUrl = `${baseUrl}${packId}_${lang}.json`;
  const mp3Url = `${baseUrl}${packId}_${lang}.mp3`;

  const promise = (async () => {
    try {
      const [jsonRes, mp3Res] = await Promise.all([
        fetch(jsonUrl),
        fetch(mp3Url),
      ]);
      if (!jsonRes.ok || !mp3Res.ok) {
        failedPackLang.set(cacheKey, Date.now());
        return false;
      }
      const [rawIndex, rawMp3] = await Promise.all([
        jsonRes.json() as Promise<RawSpriteIndex>,
        mp3Res.arrayBuffer(),
      ]);
      const entries = parseEntries(rawIndex);
      if (entries.size === 0 || rawMp3.byteLength < 128) {
        failedPackLang.set(cacheKey, Date.now());
        return false;
      }
      failedPackLang.delete(cacheKey);

      let decoded: AudioBuffer | null = null;
      const ctx = getOrCreateContext();
      if (ctx) {
        decoded = await decodeBufferSafe(ctx, rawMp3);
      }

      const pack: SpritePack = {
        packId,
        lang,
        entries,
        buffer: decoded,
        rawArrayBuffer: decoded ? null : rawMp3,
        loadedAt: Date.now(),
      };
      touchCacheEntry(cache, packId, pack);
      return true;
    } catch {
      return false;
    } finally {
      inflightPackLang.delete(cacheKey);
    }
  })();

  inflightPackLang.set(cacheKey, promise);
  return promise;
}

/**
 * Lazily fetches & decodes a unit's JP + MY audio sprite packs in parallel.
 * Safe to call repeatedly; deduplicates in-flight loads and fails silently if unavailable.
 */
export function preloadJlptAudioPack(packId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !packId) return Promise.resolve(false);
  const existing = inflightCombined.get(packId);
  if (existing) return existing;

  const p = Promise.all([
    loadPackLang(packId, 'jp'),
    loadPackLang(packId, 'my'),
  ])
    .then(([jpOk, myOk]) => jpOk || myOk)
    .catch(() => false)
    .finally(() => {
      inflightCombined.delete(packId);
    });

  inflightCombined.set(packId, p);
  return p;
}

export function ensureJlptPackLoaded(
  packId: string,
  lang: JlptAudioLang,
): Promise<boolean> {
  return loadPackLang(packId, lang);
}

function clearTimersAndNodes(): void {
  if (activeEndTimer !== null) {
    window.clearTimeout(activeEndTimer);
    activeEndTimer = null;
  }
  if (sequenceTimer !== null) {
    window.clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
  if (activeSource) {
    const src = activeSource;
    activeSource = null;
    try {
      src.onended = null;
      src.stop();
    } catch {
      // ignore already-stopped node
    }
    try {
      src.disconnect();
    } catch {
      // ignore
    }
  }
  if (activeNodeGain) {
    const g = activeNodeGain;
    activeNodeGain = null;
    try {
      g.disconnect();
    } catch {
      // ignore
    }
  }
}

/**
 * Immediately stops active sprite playback, cancels queued teacher chains,
 * and stops browser speechSynthesis / NPC voices so two voices never overlap.
 */
export function stopAllJlptAudio(): void {
  playbackGeneration += 1;
  clearTimersAndNodes();
  stopSpeaking();
  stopVoice();
  if (state.isPlaying || state.activeKey !== null || state.activeLang !== null) {
    emitState({
      isPlaying: false,
      activeKey: null,
      activeLang: null,
    });
  }
}

interface ClipMatch {
  pack: SpritePack;
  key: string;
  range: [number, number];
}

function findLoadedClip(
  lang: JlptAudioLang,
  candidateTexts: string[],
  packIds?: string[],
): ClipMatch | null {
  const cache = getCache(lang);
  if (cache.size === 0) return null;

  const keys: string[] = [];
  const seenKeys = new Set<string>();
  for (const t of candidateTexts) {
    if (!t) continue;
    const k = audioKey(t);
    if (!seenKeys.has(k)) {
      seenKeys.add(k);
      keys.push(k);
    }
  }
  if (keys.length === 0) return null;

  const orderedPackIds: string[] = [];
  const seenPacks = new Set<string>();
  const addPackId = (id?: string) => {
    if (!id || seenPacks.has(id)) return;
    seenPacks.add(id);
    orderedPackIds.push(id);
  };

  if (packIds) {
    for (const id of packIds) addPackId(id);
  }
  addPackId(PINNED_PACK);
  for (const id of cache.keys()) addPackId(id);

  for (const pid of orderedPackIds) {
    const pack = cache.get(pid);
    if (!pack || (!pack.buffer && !pack.rawArrayBuffer)) continue;
    for (const k of keys) {
      const range = pack.entries.get(k);
      if (range) {
        touchCacheEntry(cache, pid, pack);
        return { pack, key: k, range };
      }
    }
  }
  return null;
}

export function isJlptClipLoaded(
  lang: JlptAudioLang,
  text: string,
  packIds?: string[],
): boolean {
  const candidates =
    lang === 'jp'
      ? [text, cleanJapaneseFallback(text)]
      : [text];
  return Boolean(findLoadedClip(lang, candidates, packIds));
}

async function waitForRequestedPacks(
  lang: JlptAudioLang,
  packIds?: string[],
): Promise<void> {
  if (!packIds || packIds.length === 0) return;
  const cache = getCache(lang);
  const waits: Promise<boolean>[] = [];

  for (const pid of packIds) {
    if (!pid) continue;
    const cacheKey = `${pid}:${lang}`;
    if (cache.has(pid) || isPackLangCoolingDown(cacheKey)) continue;
    waits.push(loadPackLang(pid, lang));
  }
  if (waits.length === 0) return;

  await Promise.race([
    Promise.allSettled(waits),
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, INFLIGHT_WAIT_MS);
    }),
  ]);
}

function playDecodedSlice(
  match: ClipMatch,
  rate: number,
  gen: number,
  onEnd?: () => void,
): boolean {
  if (gen !== playbackGeneration) return false;
  const ctx = getOrCreateContext();
  if (!ctx || !speechGain || !match.pack.buffer) return false;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const buf = match.pack.buffer;
    const safeRate = Math.max(0.55, Math.min(1.4, rate || 1.0));
    const safeStart = Math.max(0, Math.min(match.range[0], Math.max(0, buf.duration - 0.02)));
    const rawDur = match.range[1] - safeStart;
    const safeDur = Math.max(0.02, Math.min(rawDur, buf.duration - safeStart));
    const wallMs = Math.max(80, Math.ceil((safeDur / safeRate) * 1000));

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(safeRate, ctx.currentTime);

    const nodeGain = ctx.createGain();
    const now = ctx.currentTime;
    const wallSec = safeDur / safeRate;
    if (wallSec > 0.04) {
      nodeGain.gain.setValueAtTime(0.001, now);
      nodeGain.gain.linearRampToValueAtTime(1.0, now + 0.004);
      nodeGain.gain.setValueAtTime(1.0, now + Math.max(0.006, wallSec - 0.006));
      nodeGain.gain.linearRampToValueAtTime(0.001, now + wallSec);
    } else {
      nodeGain.gain.setValueAtTime(1.0, now);
    }

    src.connect(nodeGain);
    nodeGain.connect(speechGain);

    activeSource = src;
    activeNodeGain = nodeGain;

    let ended = false;
    const finishOnce = () => {
      if (ended) return;
      ended = true;
      if (activeEndTimer !== null) {
        window.clearTimeout(activeEndTimer);
        activeEndTimer = null;
      }
      if (activeSource === src) {
        activeSource = null;
      }
      if (activeNodeGain === nodeGain) {
        activeNodeGain = null;
      }
      try {
        src.disconnect();
        nodeGain.disconnect();
      } catch {
        // ignore
      }
      if (gen === playbackGeneration) {
        emitState({
          isPlaying: false,
          activeKey: null,
          activeLang: null,
        });
        onEnd?.();
      }
    };

    src.onended = finishOnce;
    activeEndTimer = window.setTimeout(finishOnce, wallMs + 320);

    emitState({
      isPlaying: true,
      activeKey: match.key,
      activeLang: match.pack.lang,
      playCount: state.playCount + 1,
      lastKey: match.key,
      lastLang: match.pack.lang,
      lastPack: `${match.pack.packId}_${match.pack.lang}`,
      lastSource: 'sprite',
    });

    src.start(0, safeStart, safeDur);
    return true;
  } catch {
    return false;
  }
}

function playBrowserJapaneseFallback(
  text: string,
  rate: number,
  gen: number,
  keyForTelemetry: string,
  onEnd?: () => void,
): void {
  if (gen !== playbackGeneration) return;
  const clean = cleanJapaneseFallback(text);
  if (!clean) {
    onEnd?.();
    return;
  }

  emitState({
    isPlaying: true,
    activeKey: keyForTelemetry,
    activeLang: 'jp',
    playCount: state.playCount + 1,
    lastKey: keyForTelemetry,
    lastLang: 'jp',
    lastPack: 'tts_fallback',
    lastSource: 'tts',
  });

  if (typeof window === 'undefined') {
    emitState({ isPlaying: false, activeKey: null, activeLang: null });
    onEnd?.();
    return;
  }

  if (!('speechSynthesis' in window)) {
    activeEndTimer = globalThis.setTimeout(() => {
      if (gen === playbackGeneration) {
        emitState({ isPlaying: false, activeKey: null, activeLang: null });
        onEnd?.();
      }
    }, 180) as unknown as number;
    return;
  }

  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (activeEndTimer !== null) {
      window.clearTimeout(activeEndTimer);
      activeEndTimer = null;
    }
    if (gen === playbackGeneration) {
      emitState({ isPlaying: false, activeKey: null, activeLang: null });
      onEnd?.();
    }
  };

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'ja-JP';
    utter.rate = Math.max(0.55, Math.min(1.4, rate || 0.94));
    utter.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const jaVoices = voices.filter((v) =>
      v.lang.toLowerCase().startsWith('ja'),
    );
    const preferred =
      jaVoices.find((v) =>
        /google|kyoko|o-ren|haruka|nanami|ayumi|natural/i.test(v.name),
      ) || jaVoices[0];
    if (preferred) utter.voice = preferred;
    utter.onend = finishOnce;
    utter.onerror = finishOnce;

    // Safety timeout in case headless browser drops speechSynthesis.onend
    const estMs = Math.max(900, Math.min(9000, clean.length * 220 + 600));
    activeEndTimer = window.setTimeout(finishOnce, estMs);
    window.speechSynthesis.speak(utter);
  } catch {
    finishOnce();
  }
}

async function resolveAndPlaySingle(
  lang: JlptAudioLang,
  text: string,
  gen: number,
  opts?: {
    packIds?: string[];
    rate?: number;
    fallbackText?: string;
    disableTtsFallback?: boolean;
    onEnd?: () => void;
  },
): Promise<void> {
  if (gen !== playbackGeneration) return;
  const normalized = normAudioText(text);
  if (!normalized) {
    opts?.onEnd?.();
    return;
  }

  const rate = opts?.rate ?? 1.0;
  const candidates =
    lang === 'jp' ? [normalized, cleanJapaneseFallback(normalized)] : [normalized];

  // Fast 0ms synchronous path when pack is already decoded in memory
  let match = findLoadedClip(lang, candidates, opts?.packIds);

  // If not found yet, wait briefly for requested in-flight pack load(s)
  if (!match && opts?.packIds && opts.packIds.length > 0) {
    await waitForRequestedPacks(lang, opts.packIds);
    if (gen !== playbackGeneration) return;
    match = findLoadedClip(lang, candidates, opts.packIds);
  }

  if (match) {
    if (!match.pack.buffer && match.pack.rawArrayBuffer) {
      const ctx = getOrCreateContext();
      if (ctx) {
        const decoded = await decodeBufferSafe(ctx, match.pack.rawArrayBuffer);
        if (gen !== playbackGeneration) return;
        if (decoded) {
          match.pack.buffer = decoded;
          match.pack.rawArrayBuffer = null;
        }
      }
    }
    if (match.pack.buffer) {
      const started = playDecodedSlice(match, rate, gen, opts?.onEnd);
      if (started) return;
    }
  }

  if (gen !== playbackGeneration) return;

  // Clean fallback: Japanese falls back to browser speechSynthesis (unless disabled); Burmese fails silently
  if (lang === 'jp' && !opts?.disableTtsFallback) {
    const speakText = opts?.fallbackText ?? normalized;
    if (!speakText.startsWith('DIALOGUE:')) {
      playBrowserJapaneseFallback(
        speakText,
        rate,
        gen,
        audioKey(normalized),
        opts?.onEnd,
      );
      return;
    }
  }

  opts?.onEnd?.();
}

export function playJlptJapanese(
  text: string,
  opts?: {
    packIds?: string[];
    rate?: number;
    fallbackText?: string;
    disableTtsFallback?: boolean;
    onEnd?: () => void;
  },
): void {
  if (typeof window === 'undefined') {
    opts?.onEnd?.();
    return;
  }
  stopAllJlptAudio();
  const gen = playbackGeneration;
  void resolveAndPlaySingle('jp', text, gen, opts);
}

export function playJlptBurmese(
  text: string,
  opts?: {
    packIds?: string[];
    onEnd?: () => void;
  },
): void {
  if (typeof window === 'undefined') {
    opts?.onEnd?.();
    return;
  }
  stopAllJlptAudio();
  const gen = playbackGeneration;
  void resolveAndPlaySingle('my', text, gen, opts);
}

/**
 * Plays an ordered bilingual teacher sequence (e.g. Japanese word -> 260ms pause -> Burmese teacher).
 * Automatically aborts if stopAllJlptAudio() or any new play call occurs.
 */
export function playJlptSequence(
  steps: JlptSequenceStep[],
  packIds?: string[],
  onComplete?: () => void,
): void {
  if (typeof window === 'undefined') {
    onComplete?.();
    return;
  }
  stopAllJlptAudio();
  const gen = playbackGeneration;
  const filtered = (steps || []).filter((s) => normAudioText(s.text).length > 0);
  if (filtered.length === 0) {
    onComplete?.();
    return;
  }

  const runStep = (idx: number) => {
    if (gen !== playbackGeneration) return;
    if (idx >= filtered.length) {
      onComplete?.();
      return;
    }
    const item = filtered[idx];
    const next = () => {
      if (gen !== playbackGeneration) return;
      const delay = Math.max(0, item.delayAfterMs ?? 0);
      if (delay > 0 && idx + 1 < filtered.length) {
        sequenceTimer = window.setTimeout(() => {
          sequenceTimer = null;
          runStep(idx + 1);
        }, delay);
      } else {
        runStep(idx + 1);
      }
    };

    void resolveAndPlaySingle(item.lang, item.text, gen, {
      packIds,
      rate: item.rate,
      onEnd: next,
    });
  };

  runStep(0);
}
