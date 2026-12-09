// Open-World Lazy Per-Town Voice Clip Loader, Manifest Cache, Speech Fallback,
// Automatic BGM Ducking (kyotoBgm), and Door / Stair / Coin / Event SFX Hooks.
// Strictly Zero-Emoji, Mobile-Safe, Zero Extra AudioContexts.

import {
  getAudioContextAndBus,
  isSfxMuted,
  playBark,
  playCorrect,
  playDoorClose,
  playDoorOpen,
  playLevelUp,
  playNpcPop,
  playWrong,
  playXpSparkle,
  stopVoice,
} from '../lib/gameAudio';
import { kyotoBgm } from '../lib/gameMusic';
import { speakJapanese, stopSpeaking } from '../lib/speech';
import type { TownId } from './worldTypes';

export interface OpenWorldClipEntry {
  path: string;
  duration?: number;
  townId?: string;
}

export interface OpenWorldAudioManifest {
  version?: number;
  clips: Record<string, string | OpenWorldClipEntry>;
}

export interface PlayOpenWorldVoiceOptions {
  townId?: TownId;
  fallbackJa?: string;
  fallbackMy?: string;
  volume?: number;
  onEnd?: () => void;
}

function getAssetPrefix(): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  return base.endsWith('/') ? base : `${base}/`;
}

function inferRelativeClipPath(clipId: string, townId?: TownId): string {
  if (clipId.startsWith('ow_gate_')) return `gates/${clipId}.mp3`;
  if (clipId.startsWith('ow_evt_')) return `events/${clipId}.mp3`;
  if (clipId.startsWith('ow_town_')) {
    const match = clipId.match(/town(\d)/);
    if (match && match[1] !== '0') return `town${match[1]}/${clipId}.mp3`;
    return `events/${clipId}.mp3`;
  }
  const townMatch = clipId.match(/_t([1-5])_/);
  if (townMatch) return `town${townMatch[1]}/${clipId}.mp3`;
  if (townId && townId !== 'town0') return `${townId}/${clipId}.mp3`;
  return `town1/${clipId}.mp3`;
}

class OpenWorldAudioController {
  private manifest: Record<string, OpenWorldClipEntry> | null = null;
  private manifestPromise: Promise<Record<string, OpenWorldClipEntry>> | null = null;
  private failedClipIds = new Set<string>();
  private preloadedTowns = new Set<TownId>();
  private activeEl: HTMLAudioElement | null = null;
  private activeToken = 0;
  private duckedByOpenWorld = false;

  private setDucked(ducked: boolean): void {
    if (this.duckedByOpenWorld === ducked) return;
    this.duckedByOpenWorld = ducked;
    try {
      kyotoBgm.setQuietMode(ducked);
    } catch {
      // ignore if BGM is not started yet
    }
  }

  public async loadManifest(): Promise<Record<string, OpenWorldClipEntry>> {
    if (this.manifest) return this.manifest;
    if (typeof window === 'undefined') {
      this.manifest = {};
      return this.manifest;
    }
    if (!this.manifestPromise) {
      this.manifestPromise = fetch(`${getAssetPrefix()}audio/openworld/manifest.json`, {
        cache: 'no-cache',
      })
        .then(async (res) => {
          if (!res.ok) return {};
          const raw = (await res.json()) as OpenWorldAudioManifest | Record<string, string | OpenWorldClipEntry>;
          const source =
            raw && typeof raw === 'object' && 'clips' in raw && raw.clips && typeof raw.clips === 'object'
              ? (raw.clips as Record<string, string | OpenWorldClipEntry>)
              : (raw as Record<string, string | OpenWorldClipEntry>);
          const normalized: Record<string, OpenWorldClipEntry> = {};
          for (const [id, val] of Object.entries(source)) {
            if (typeof val === 'string') {
              normalized[id] = { path: val };
            } else if (val && typeof val === 'object' && typeof val.path === 'string') {
              normalized[id] = {
                path: val.path,
                duration: typeof val.duration === 'number' ? val.duration : undefined,
                townId: typeof val.townId === 'string' ? val.townId : undefined,
              };
            }
          }
          this.manifest = normalized;
          return normalized;
        })
        .catch(() => {
          this.manifest = {};
          return {};
        });
    }
    return this.manifestPromise;
  }

  public preloadTownVoices(townId: TownId): void {
    if (typeof window === 'undefined' || this.preloadedTowns.has(townId)) return;
    this.preloadedTowns.add(townId);
    void this.loadManifest();
  }

  public stopVoice(): void {
    this.activeToken += 1;
    if (this.activeEl) {
      const el = this.activeEl;
      this.activeEl = null;
      try {
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore
      }
    }
    stopSpeaking();
    this.setDucked(false);
  }

  private resolveClipUrl(clipId: string, townId?: TownId): string {
    const entry = this.manifest?.[clipId];
    const rel = entry?.path ? entry.path.replace(/^\/+/, '') : inferRelativeClipPath(clipId, townId);
    if (rel.startsWith('audio/openworld/')) {
      return `${getAssetPrefix()}${rel}`;
    }
    return `${getAssetPrefix()}audio/openworld/${rel}`;
  }

  public playVoice(clipId: string, opts: PlayOpenWorldVoiceOptions = {}): void {
    if (typeof window === 'undefined' || isSfxMuted()) {
      opts.onEnd?.();
      return;
    }

    stopVoice();
    this.stopVoice();
    const token = ++this.activeToken;

    const triggerFallback = () => {
      if (this.activeToken !== token) return;
      this.setDucked(false);
      if (opts.fallbackJa) {
        this.setDucked(true);
        speakJapanese(opts.fallbackJa, 0.94);
        window.setTimeout(() => {
          if (this.activeToken === token) {
            this.setDucked(false);
            opts.onEnd?.();
          }
        }, Math.min(5200, Math.max(1800, opts.fallbackJa.length * 130)));
      } else {
        opts.onEnd?.();
      }
    };

    if (this.failedClipIds.has(clipId)) {
      triggerFallback();
      return;
    }

    const startPlayback = () => {
      if (this.activeToken !== token || isSfxMuted()) return;
      const url = this.resolveClipUrl(clipId, opts.townId);
      try {
        const el = new Audio(url);
        el.preload = 'auto';
        el.volume = Math.max(0.1, Math.min(1, opts.volume ?? 0.94));
        el.setAttribute('playsinline', '');
        this.activeEl = el;
        this.setDucked(true);

        const cleanupSuccess = () => {
          if (this.activeEl === el) {
            this.activeEl = null;
          }
          if (this.activeToken === token) {
            this.setDucked(false);
            opts.onEnd?.();
          }
        };

        const cleanupError = () => {
          if (this.activeEl === el) {
            this.activeEl = null;
          }
          this.failedClipIds.add(clipId);
          triggerFallback();
        };

        el.onended = cleanupSuccess;
        el.onerror = cleanupError;

        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err: unknown) => {
            if (this.activeToken !== token) return;
            const errName = (err as { name?: string } | null)?.name ?? '';
            if (errName === 'NotAllowedError') {
              // Browser gesture lock — do not permanently mark file missing
              this.setDucked(false);
              opts.onEnd?.();
              return;
            }
            cleanupError();
          });
        }
      } catch {
        this.failedClipIds.add(clipId);
        triggerFallback();
      }
    };

    if (this.manifest) {
      startPlayback();
    } else {
      void this.loadManifest().then(() => startPlayback());
    }
  }
}

export const openWorldAudio = new OpenWorldAudioController();

export function preloadTownVoices(townId: TownId): void {
  openWorldAudio.preloadTownVoices(townId);
}

export function playOpenWorldVoice(clipId: string, opts?: PlayOpenWorldVoiceOptions): void {
  openWorldAudio.playVoice(clipId, opts);
}

export function stopOpenWorldVoice(): void {
  openWorldAudio.stopVoice();
}

// ============================================================================
// Procedural Web Audio Open-World SFX Hooks (Zero Extra AudioContexts!)
// ============================================================================
function playQuickTone(
  freq: number,
  slideTo: number | undefined,
  type: OscillatorType,
  startOffset: number,
  decay: number,
  peakGain: number,
): void {
  if (typeof window === 'undefined' || isSfxMuted()) return;
  const bus = getAudioContextAndBus();
  if (!bus) return;

  const { ctx, destination } = bus;
  const now = ctx.currentTime + Math.max(0, startOffset);
  const stopAt = now + Math.max(0.03, decay);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo && slideTo > 0) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, stopAt);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  osc.connect(gain);
  gain.connect(destination);
  osc.start(now);
  osc.stop(stopAt + 0.02);
  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }
  };
}

export function playOwDoorEnter(): void {
  playDoorOpen();
}

export function playOwDoorExit(): void {
  playDoorClose();
}

export function playOwNpcGreet(isShiba = false): void {
  if (isShiba) {
    playBark();
  } else {
    playNpcPop();
  }
}

export function playOwStairClimb(direction: 'up' | 'down' = 'up'): void {
  const notes = direction === 'up' ? [293.66, 392.0, 493.88, 587.33] : [587.33, 493.88, 392.0, 293.66];
  notes.forEach((f, idx) => {
    playQuickTone(f, f * (direction === 'up' ? 1.04 : 0.96), 'triangle', idx * 0.065, 0.11, 0.09);
  });
}

export function playOwCoinReward(): void {
  playXpSparkle();
  playQuickTone(987.77, 1318.51, 'sine', 0.06, 0.24, 0.085);
}

export function playOwEventAlert(): void {
  // Crisp Kyoto festival drum thump + ascending Yo-scale callout chime
  playQuickTone(138, 86, 'triangle', 0, 0.18, 0.14);
  playQuickTone(138, 92, 'triangle', 0.14, 0.16, 0.11);
  [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
    playQuickTone(freq, undefined, 'sine', 0.12 + i * 0.07, 0.3, 0.09);
  });
}

export function playOwGateBlocked(): void {
  // Polite wooden crossing clack (hyoshigi)
  playQuickTone(420, 310, 'triangle', 0, 0.12, 0.11);
  playQuickTone(310, 240, 'triangle', 0.11, 0.16, 0.09);
}

export function playOwGateUnlock(): void {
  playLevelUp();
}

export function playOwTownArrival(): void {
  const chime = [587.33, 659.25, 783.99, 1174.66];
  chime.forEach((freq, i) => {
    playQuickTone(freq, undefined, 'sine', i * 0.075, 0.45, 0.065);
  });
}

export function playOwQuizResult(correct: boolean, combo = 1): void {
  if (correct) {
    playCorrect(combo);
  } else {
    playWrong();
  }
}
