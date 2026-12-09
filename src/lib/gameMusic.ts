// Hybrid Kyoto 4-Cycle Background Music Engine:
// 1) Plays custom mastered seamless-looping Gemini MP3 songs from public/audio/bgm/
//    (seeded synchronously for instant iOS Safari / Android Chrome gesture playback,
//    with optional overrides from public/audio/bgm/tracks.json, smooth ~700ms crossfades,
//    automatic voice ducking, and instant microphone recording mute/pause).
// 2) Gracefully falls back to subtle procedural Kyoto lo-fi synthesis ONLY if a custom
//    MP3 slot is disabled or triggers an HTMLAudioElement error event.

import {
  getAudioContextAndBus,
  isBgmMuted,
  isSfxMuted,
  isVoiceSpeaking,
  onMuteChange,
  onVoiceSpeakingChange,
} from './gameAudio';
import type { ResolvedDayPeriod } from '../components/kaigoDaytime';

type TrackManifest = Partial<Record<ResolvedDayPeriod, string | null>>;

interface Mp3TrackHandle {
  el: HTMLAudioElement;
  url: string;
  volume: number;
  fadeFrom: number;
  fadeTarget: number;
  fadeStartMs: number;
  fadeDurationMs: number;
  hasStartedPlaying: boolean;
  playInFlight: boolean;
  playToken: number;
  cleanupListeners: () => void;
}

interface SongSpec {
  bpm: number;
  swing: number;
  seed: number;
  chords: number[][];
  scale: number[];
  rhythm: number[][];
  lead: 'koto' | 'marimba' | 'ep' | 'vibes';
  leadVol: number;
  padVol: number;
  bassVol: number;
}

const DEFAULT_TRACK_MANIFEST: Record<ResolvedDayPeriod, string> = {
  morning: 'bgm_morning.mp3',
  afternoon: 'bgm_afternoon.mp3',
  evening: 'bgm_evening.mp3',
  night: 'bgm_night.mp3',
};

const FALLBACK_SONGS: Record<ResolvedDayPeriod, SongSpec> = {
  morning: {
    bpm: 80,
    swing: 0,
    seed: 19,
    chords: [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 69]],
    scale: [62, 64, 66, 69, 71, 74, 76, 78, 81],
    rhythm: [[0, 6, 8, 12], [0, 4, 10], [2, 8, 12], [0, 8]],
    lead: 'koto',
    leadVol: 0.065,
    padVol: 0.024,
    bassVol: 0.085,
  },
  afternoon: {
    bpm: 94,
    swing: 0.05,
    seed: 41,
    chords: [[55, 59, 62, 67], [60, 64, 67, 71], [52, 55, 59, 62], [50, 54, 57, 62]],
    scale: [67, 69, 71, 74, 76, 79, 81, 83],
    rhythm: [[0, 4, 8, 12], [0, 6, 10], [2, 6, 12], [0, 8]],
    lead: 'marimba',
    leadVol: 0.062,
    padVol: 0.018,
    bassVol: 0.09,
  },
  evening: {
    bpm: 78,
    swing: 0.12,
    seed: 67,
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
    scale: [65, 67, 69, 72, 74, 77, 79, 81],
    rhythm: [[0, 6, 10], [2, 8, 12], [0, 4, 8], [4, 10]],
    lead: 'ep',
    leadVol: 0.06,
    padVol: 0.022,
    bassVol: 0.1,
  },
  night: {
    bpm: 62,
    swing: 0.06,
    seed: 89,
    chords: [[51, 55, 58, 62], [53, 56, 60, 63], [55, 58, 62, 65], [48, 51, 55, 58]],
    scale: [63, 65, 67, 70, 72, 74, 75, 77, 79],
    rhythm: [[0, 6], [4, 10], [0, 8], [6, 12]],
    lead: 'vibes',
    leadVol: 0.06,
    padVol: 0.024,
    bassVol: 0.1,
  },
};

const mtof = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate16Bars(spec: SongSpec): Array<Array<[number, number]>> {
  const rand = mulberry32(spec.seed);
  const bars: Array<Array<[number, number]>> = [];
  let idx = 3;
  for (let b = 0; b < 8; b += 1) {
    const pat = spec.rhythm[Math.floor(rand() * spec.rhythm.length)];
    const notes: Array<[number, number]> = [];
    for (const step of pat) {
      idx = Math.max(0, Math.min(spec.scale.length - 1, idx + Math.round((rand() - 0.5) * 3)));
      notes.push([step, spec.scale[idx]]);
    }
    bars.push(notes);
  }
  return [...bars, ...bars.slice(0, 4), ...bars.slice(4)];
}

const BASE_MP3_VOL = 0.34;
const QUIET_MP3_VOL = 0.15;
const DUCKED_MP3_VOL = 0.07;

const BASE_SYNTH_VOL = 0.2;
const QUIET_SYNTH_VOL = 0.09;
const DUCKED_SYNTH_VOL = 0.04;

const CROSSFADE_MS = 700;
const DUCK_DOWN_MS = 180;
const DUCK_UP_MS = 480;
const MUTE_FADE_MS = 220;
const RESUME_FADE_MS = 650;
const FADE_TICK_MS = 33;

const GESTURE_UNLOCK_EVENTS = ['pointerdown', 'touchstart', 'click', 'keydown'] as const;

function getAssetPrefix(): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  return base.endsWith('/') ? base : `${base}/`;
}

class KyotoBgmController {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private period: ResolvedDayPeriod = 'evening';
  private started = false;
  private inQuietMode = false;
  private micRecording = false;
  private pageHidden = false;

  // Custom MP3 loop layer: pre-seeded synchronously so .play() fires inside the user's tap gesture,
  // then optionally overridden by public/audio/bgm/tracks.json.
  private manifest: TrackManifest = { ...DEFAULT_TRACK_MANIFEST };
  private manifestLoaded = false;
  private failedUrls = new Set<string>();
  private activeTrack: Mp3TrackHandle | null = null;
  private fadingOutTracks: Mp3TrackHandle[] = [];
  private mp3FadeTimer: number | null = null;
  private needsGestureUnlock = false;
  private gestureListenersArmed = false;
  private volumeControlSupported: boolean | null = null;

  // Procedural fallback layer (active only when no MP3 exists or MP3 fires an error event)
  private timerId: number | null = null;
  private barIndex = 0;
  private stepIndex = 0;
  private nextStepTime = 0;
  private bars: Array<Array<[number, number]>> = generate16Bars(FALLBACK_SONGS.evening);

  // Global subscriptions
  private listenersAttached = false;
  private unsubVoice: (() => void) | null = null;
  private unsubMute: (() => void) | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      this.pageHidden = Boolean(document.hidden);
    }
    this.attachListeners();
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private canControlVolume(): boolean {
    if (this.volumeControlSupported !== null) return this.volumeControlSupported;
    if (typeof Audio === 'undefined') {
      this.volumeControlSupported = false;
      return false;
    }
    try {
      const probe = new Audio();
      probe.volume = 0.5;
      this.volumeControlSupported = Math.abs(probe.volume - 0.5) < 0.05;
    } catch {
      this.volumeControlSupported = false;
    }
    return this.volumeControlSupported;
  }

  private shouldSilenceBgm(): boolean {
    return !this.started || isSfxMuted() || isBgmMuted() || this.micRecording || this.pageHidden;
  }

  private attachListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = true;
    this.unsubVoice = onVoiceSpeakingChange(() => this.syncGain());
    this.unsubMute = onMuteChange(() => this.syncGain());
    window.addEventListener('kp-mic-state', this.onMicStateEvent);
    window.addEventListener('online', this.onOnline);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private detachListeners(): void {
    if (!this.listenersAttached) return;
    this.listenersAttached = false;
    this.unsubVoice?.();
    this.unsubMute?.();
    this.unsubVoice = null;
    this.unsubMute = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('kp-mic-state', this.onMicStateEvent);
      window.removeEventListener('online', this.onOnline);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private armGestureUnlock(): void {
    if (this.gestureListenersArmed || typeof window === 'undefined') return;
    this.gestureListenersArmed = true;
    for (const evt of GESTURE_UNLOCK_EVENTS) {
      window.addEventListener(evt, this.onUserGesture, { capture: true, passive: true });
    }
  }

  private disarmGestureUnlock(): void {
    if (!this.gestureListenersArmed || typeof window === 'undefined') return;
    this.gestureListenersArmed = false;
    for (const evt of GESTURE_UNLOCK_EVENTS) {
      window.removeEventListener(evt, this.onUserGesture, { capture: true });
    }
  }

  private onUserGesture = (): void => {
    if (!this.started) {
      this.needsGestureUnlock = false;
      this.disarmGestureUnlock();
      return;
    }
    if (this.shouldSilenceBgm()) return;

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (this.activeTrack && this.activeTrack.el.paused && !this.activeTrack.playInFlight) {
      this.activeTrack.el.muted = false;
      this.tryPlayTrack(this.activeTrack);
    } else if (!this.activeTrack) {
      this.needsGestureUnlock = false;
      this.disarmGestureUnlock();
    }
  };

  private onMicStateEvent = (event: Event): void => {
    const detail = (event as CustomEvent<{ recording?: boolean } | null>).detail;
    const nextRecording = Boolean(detail?.recording);
    if (this.micRecording === nextRecording) return;
    this.micRecording = nextRecording;

    if (nextRecording) {
      // Immediately mute & pause all BGM elements to prevent mic echo and Android/iOS audio-focus conflicts.
      this.releaseAllFadingOut();
      if (this.activeTrack) {
        this.pauseTrackSilently(this.activeTrack);
      }
      this.syncGain();
      return;
    }

    // Mic recording stopped: smoothly fade BGM back in.
    if (this.started && !this.shouldSilenceBgm()) {
      if (this.activeTrack) {
        const target = this.getTargetMp3Volume();
        const now = this.nowMs();
        this.activeTrack.el.muted = false;
        this.activeTrack.volume = 0;
        this.activeTrack.fadeFrom = 0;
        this.activeTrack.fadeTarget = target;
        this.activeTrack.fadeStartMs = now;
        this.activeTrack.fadeDurationMs = RESUME_FADE_MS;
        try {
          this.activeTrack.el.volume = 0;
        } catch {
          // ignore
        }
        this.tryPlayTrack(this.activeTrack);
      } else {
        this.activateCurrentTrack();
      }
    }
    this.syncGain();
  };

  private onVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    const hidden = Boolean(document.hidden);
    if (this.pageHidden === hidden) return;
    this.pageHidden = hidden;

    if (hidden) {
      this.releaseAllFadingOut();
      if (this.activeTrack) {
        this.pauseTrackSilently(this.activeTrack);
      }
      this.syncGain();
      return;
    }

    if (this.started && !this.shouldSilenceBgm()) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.activeTrack) {
        const target = this.getTargetMp3Volume();
        const now = this.nowMs();
        this.activeTrack.el.muted = false;
        this.activeTrack.volume = 0;
        this.activeTrack.fadeFrom = 0;
        this.activeTrack.fadeTarget = target;
        this.activeTrack.fadeStartMs = now;
        this.activeTrack.fadeDurationMs = RESUME_FADE_MS;
        try {
          this.activeTrack.el.volume = 0;
        } catch {
          // ignore
        }
        this.tryPlayTrack(this.activeTrack);
      } else {
        this.activateCurrentTrack();
      }
    }
    this.syncGain();
  };

  private onOnline = (): void => {
    if (this.failedUrls.size === 0) return;
    this.failedUrls.clear();
    if (this.started && !this.activeTrack) {
      this.activateCurrentTrack();
    }
  };

  private async ensureManifest(): Promise<void> {
    if (this.manifestLoaded || typeof window === 'undefined') return;
    this.manifestLoaded = true;
    try {
      const res = await fetch(`${getAssetPrefix()}audio/bgm/tracks.json`, { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as TrackManifest;
        if (data && typeof data === 'object') {
          this.manifest = { ...data };
          if (this.started) {
            this.activateCurrentTrack();
          }
        }
      }
    } catch {
      // Keep synchronous DEFAULT_TRACK_MANIFEST; any actual MP3 load error falls back to synth cleanly.
    }
  }

  private getTrackUrlFor(period: ResolvedDayPeriod): string | null {
    const file = period in this.manifest ? this.manifest[period] : DEFAULT_TRACK_MANIFEST[period];
    if (!file || typeof file !== 'string') return null;
    const url = `${getAssetPrefix()}audio/bgm/${file}`;
    if (this.failedUrls.has(url)) return null;
    return url;
  }

  public start(initialPeriod: ResolvedDayPeriod): void {
    if (typeof window === 'undefined') return;
    this.attachListeners();
    this.period = initialPeriod;
    this.bars = generate16Bars(FALLBACK_SONGS[initialPeriod]);
    this.failedUrls.clear();
    if (typeof document !== 'undefined') {
      this.pageHidden = Boolean(document.hidden);
    }

    const bus = getAudioContextAndBus();
    if (bus && (!this.ctx || !this.outGain)) {
      this.ctx = bus.ctx;
      this.outGain = this.ctx.createGain();
      this.outGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.outGain.connect(bus.destination);
    }

    if (!this.started) {
      this.started = true;
      this.barIndex = 0;
      this.stepIndex = 0;
      if (this.ctx) {
        this.nextStepTime = this.ctx.currentTime + 0.14;
      }
      this.timerId = window.setInterval(() => this.tickSynth(), 120);
      this.mp3FadeTimer = window.setInterval(() => this.tickMp3Volume(), FADE_TICK_MS);
    }

    // Start the known default MP3 SYNCHRONOUSLY inside this user gesture so iOS Safari & Android Chrome
    // never reject .play() after async manifest resolution.
    this.needsGestureUnlock = false;
    this.activateCurrentTrack();
    void this.ensureManifest();
    this.syncGain();
  }

  private createTrackHandle(url: string): Mp3TrackHandle {
    const el = new Audio(url);
    el.loop = true;
    el.preload = 'auto';
    el.muted = this.shouldSilenceBgm();
    try {
      el.volume = 0;
    } catch {
      // ignore read-only volume on iOS
    }
    el.setAttribute('playsinline', '');
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;

    const now = this.nowMs();
    const handle: Mp3TrackHandle = {
      el,
      url,
      volume: 0,
      fadeFrom: 0,
      fadeTarget: 0,
      fadeStartMs: now,
      fadeDurationMs: CROSSFADE_MS,
      hasStartedPlaying: false,
      playInFlight: false,
      playToken: 0,
      cleanupListeners: () => {},
    };

    const onPlaying = () => {
      if (this.activeTrack !== handle) return;
      if (!handle.hasStartedPlaying) {
        handle.hasStartedPlaying = true;
        const t = this.nowMs();
        handle.volume = 0;
        handle.fadeFrom = 0;
        handle.fadeStartMs = t;
      }
    };

    const onError = () => {
      if (this.activeTrack === handle) {
        this.failedUrls.add(url);
        this.releaseTrack(handle);
        this.activeTrack = null;
        this.needsGestureUnlock = false;
        this.disarmGestureUnlock();
        this.syncGain();
        return;
      }
      const idx = this.fadingOutTracks.indexOf(handle);
      if (idx !== -1) {
        this.fadingOutTracks.splice(idx, 1);
        this.releaseTrack(handle);
      }
    };

    el.addEventListener('playing', onPlaying);
    el.addEventListener('error', onError);
    handle.cleanupListeners = () => {
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('error', onError);
    };

    return handle;
  }

  private pauseTrackSilently(handle: Mp3TrackHandle): void {
    const now = this.nowMs();
    handle.playToken += 1;
    handle.playInFlight = false;
    handle.volume = 0;
    handle.fadeFrom = 0;
    handle.fadeTarget = 0;
    handle.fadeStartMs = now;
    handle.fadeDurationMs = 1;
    handle.el.muted = true;
    try {
      handle.el.volume = 0;
      if (!handle.el.paused) {
        handle.el.pause();
      }
    } catch {
      // ignore
    }
  }

  private tryPlayTrack(handle: Mp3TrackHandle): void {
    if (this.shouldSilenceBgm() || handle.playInFlight) return;
    const token = ++handle.playToken;
    handle.playInFlight = true;
    try {
      const playPromise = handle.el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (handle.playToken !== token) return;
            handle.playInFlight = false;
            if (this.activeTrack !== handle) {
              if (!this.fadingOutTracks.includes(handle)) {
                this.releaseTrack(handle);
              }
              return;
            }
            if (this.shouldSilenceBgm()) {
              this.pauseTrackSilently(handle);
              return;
            }
            this.needsGestureUnlock = false;
            this.disarmGestureUnlock();
          })
          .catch((err: unknown) => {
            if (handle.playToken !== token) return;
            handle.playInFlight = false;
            if (this.activeTrack !== handle || this.shouldSilenceBgm()) return;
            const name = (err as { name?: string } | null)?.name ?? '';
            if (name === 'NotSupportedError') {
              this.failedUrls.add(handle.url);
              this.releaseTrack(handle);
              this.activeTrack = null;
              this.syncGain();
              return;
            }
            this.needsGestureUnlock = true;
            this.armGestureUnlock();
          });
      } else {
        if (handle.playToken !== token) return;
        handle.playInFlight = false;
        if (this.activeTrack === handle) {
          this.needsGestureUnlock = false;
          this.disarmGestureUnlock();
        }
      }
    } catch (err: unknown) {
      if (handle.playToken !== token) return;
      handle.playInFlight = false;
      const name = (err as { name?: string } | null)?.name ?? '';
      if (name === 'NotSupportedError') {
        this.failedUrls.add(handle.url);
        this.releaseTrack(handle);
        this.activeTrack = null;
        this.syncGain();
        return;
      }
      this.needsGestureUnlock = true;
      this.armGestureUnlock();
    }
  }

  private setTrackFadeTarget(handle: Mp3TrackHandle, nextTarget: number, durationMs: number): void {
    const clamped = Math.max(0, Math.min(1, nextTarget));
    if (Math.abs(handle.fadeTarget - clamped) < 0.001) return;
    const now = this.nowMs();
    this.updateTrackInterpolatedVolume(handle, now);
    handle.fadeFrom = handle.volume;
    handle.fadeTarget = clamped;
    handle.fadeStartMs = now;
    handle.fadeDurationMs = Math.max(1, durationMs);
  }

  private updateTrackInterpolatedVolume(handle: Mp3TrackHandle, now: number): boolean {
    const elapsed = Math.max(0, now - handle.fadeStartMs);
    const t = Math.min(1, elapsed / Math.max(1, handle.fadeDurationMs));
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
    handle.volume = Math.max(0, Math.min(1, handle.fadeFrom + (handle.fadeTarget - handle.fadeFrom) * eased));
    return t >= 1;
  }

  private releaseTrack(handle: Mp3TrackHandle): void {
    handle.playToken += 1;
    handle.playInFlight = false;
    handle.cleanupListeners();
    try {
      handle.el.muted = true;
      handle.el.volume = 0;
      handle.el.pause();
      handle.el.removeAttribute('src');
      handle.el.load();
    } catch {
      // ignore
    }
  }

  private releaseAllFadingOut(): void {
    while (this.fadingOutTracks.length > 0) {
      const track = this.fadingOutTracks.pop();
      if (track) this.releaseTrack(track);
    }
  }

  private releaseAllTracks(): void {
    this.releaseAllFadingOut();
    if (this.activeTrack) {
      this.releaseTrack(this.activeTrack);
      this.activeTrack = null;
    }
  }

  private fadeOutActiveTrack(durationMs: number): void {
    const old = this.activeTrack;
    this.activeTrack = null;
    if (!old) return;

    const now = this.nowMs();
    this.updateTrackInterpolatedVolume(old, now);

    // On iOS Safari (read-only HTMLAudioElement.volume), or if already paused/silent,
    // release cleanly right away so two full-volume tracks never clash.
    if (!this.canControlVolume() || old.el.paused || old.volume <= 0.004) {
      this.releaseTrack(old);
      return;
    }

    old.fadeFrom = old.volume;
    old.fadeTarget = 0;
    old.fadeStartMs = now;
    old.fadeDurationMs = Math.max(120, durationMs);
    this.fadingOutTracks.push(old);

    while (this.fadingOutTracks.length > 3) {
      const oldest = this.fadingOutTracks.shift();
      if (oldest) this.releaseTrack(oldest);
    }
  }

  private activateCurrentTrack(): void {
    const nextUrl = this.getTrackUrlFor(this.period);
    if (!nextUrl) {
      this.fadeOutActiveTrack(CROSSFADE_MS);
      this.syncGain();
      return;
    }

    if (this.activeTrack && this.activeTrack.url === nextUrl) {
      if (!this.shouldSilenceBgm()) {
        this.activeTrack.el.muted = false;
        this.setTrackFadeTarget(this.activeTrack, this.getTargetMp3Volume(), RESUME_FADE_MS);
        if (this.activeTrack.el.paused) {
          this.tryPlayTrack(this.activeTrack);
        }
      }
      this.syncGain();
      return;
    }

    if (this.shouldSilenceBgm()) {
      this.releaseAllTracks();
    } else {
      this.fadeOutActiveTrack(CROSSFADE_MS);
    }

    try {
      const handle = this.createTrackHandle(nextUrl);
      this.activeTrack = handle;
      if (!this.shouldSilenceBgm()) {
        handle.el.muted = false;
        this.setTrackFadeTarget(handle, this.getTargetMp3Volume(), CROSSFADE_MS);
        this.tryPlayTrack(handle);
      } else {
        handle.el.muted = true;
      }
    } catch {
      this.failedUrls.add(nextUrl);
      this.activeTrack = null;
    }

    this.syncGain();
  }

  private getTargetMp3Volume(): number {
    if (this.shouldSilenceBgm()) return 0;
    if (isVoiceSpeaking()) return DUCKED_MP3_VOL;
    return this.inQuietMode ? QUIET_MP3_VOL : BASE_MP3_VOL;
  }

  private tickMp3Volume(): void {
    const now = this.nowMs();

    // 1. Fade out previous crossfading track(s), then pause & release cleanly.
    for (let i = this.fadingOutTracks.length - 1; i >= 0; i -= 1) {
      const track = this.fadingOutTracks[i];
      const done = this.updateTrackInterpolatedVolume(track, now);
      try {
        track.el.volume = track.volume;
      } catch {
        // ignore
      }
      if (done || track.volume <= 0.002 || track.el.paused) {
        this.fadingOutTracks.splice(i, 1);
        this.releaseTrack(track);
      }
    }

    // 2. Fade / manage active track.
    const active = this.activeTrack;
    if (!active) return;

    const target = this.getTargetMp3Volume();
    if (Math.abs(active.fadeTarget - target) > 0.001) {
      const dur =
        target <= 0.001
          ? MUTE_FADE_MS
          : target < active.volume
            ? DUCK_DOWN_MS
            : DUCK_UP_MS;
      this.setTrackFadeTarget(active, target, dur);
    }

    if (target <= 0.001) {
      const done = !this.canControlVolume() || this.updateTrackInterpolatedVolume(active, now);
      try {
        active.el.volume = active.volume;
      } catch {
        // ignore
      }
      if (done || active.volume <= 0.002) {
        this.pauseTrackSilently(active);
      }
      return;
    }

    active.el.muted = false;
    if (active.el.paused) {
      active.volume = 0;
      active.fadeFrom = 0;
      active.fadeStartMs = now;
      try {
        active.el.volume = 0;
      } catch {
        // ignore
      }
      if (!this.needsGestureUnlock && !active.playInFlight) {
        this.tryPlayTrack(active);
      }
      return;
    }

    if (!active.hasStartedPlaying && active.el.currentTime > 0) {
      active.hasStartedPlaying = true;
      active.volume = 0;
      active.fadeFrom = 0;
      active.fadeStartMs = now;
    }

    if (!active.hasStartedPlaying) {
      active.volume = 0;
      active.fadeFrom = 0;
      active.fadeStartMs = now;
      try {
        active.el.volume = 0;
      } catch {
        // ignore
      }
      return;
    }

    this.updateTrackInterpolatedVolume(active, now);
    try {
      active.el.volume = active.volume;
    } catch {
      // ignore
    }
  }

  public setPeriod(nextPeriod: ResolvedDayPeriod): void {
    if (this.period === nextPeriod) return;
    this.period = nextPeriod;
    this.bars = generate16Bars(FALLBACK_SONGS[nextPeriod]);
    this.barIndex = 0;
    this.stepIndex = 0;
    if (this.started) {
      this.activateCurrentTrack();
    }
    if (this.ctx && this.outGain && !this.activeTrack) {
      const now = this.ctx.currentTime;
      this.outGain.gain.cancelScheduledValues(now);
      this.outGain.gain.setTargetAtTime(0.015, now, 0.18);
      window.setTimeout(() => this.syncGain(), 320);
    }
  }

  public setQuietMode(quiet: boolean): void {
    this.inQuietMode = quiet;
    this.syncGain();
  }

  public syncGain(): void {
    if (this.activeTrack) {
      const target = this.getTargetMp3Volume();
      if (target <= 0.001) {
        if (!this.canControlVolume() || this.micRecording || this.pageHidden) {
          this.pauseTrackSilently(this.activeTrack);
        } else {
          this.setTrackFadeTarget(this.activeTrack, 0, MUTE_FADE_MS);
        }
      } else {
        this.activeTrack.el.muted = false;
        const dur = target < this.activeTrack.volume ? DUCK_DOWN_MS : DUCK_UP_MS;
        this.setTrackFadeTarget(this.activeTrack, target, dur);
        if (this.activeTrack.el.paused && !this.needsGestureUnlock && !this.activeTrack.playInFlight) {
          this.tryPlayTrack(this.activeTrack);
        }
      }
    }

    if (!this.ctx || !this.outGain) return;
    // Mute synth completely whenever a custom Gemini MP3 song is active!
    const silent = this.shouldSilenceBgm() || Boolean(this.activeTrack);
    let target = silent ? 0.0001 : this.inQuietMode ? QUIET_SYNTH_VOL : BASE_SYNTH_VOL;
    if (!silent && isVoiceSpeaking()) {
      target = DUCKED_SYNTH_VOL;
    }
    const timeConst = this.micRecording || this.pageHidden ? 0.025 : 0.12;
    this.outGain.gain.setTargetAtTime(target, this.ctx.currentTime, timeConst);
  }

  public stop(): void {
    this.started = false;
    this.needsGestureUnlock = false;
    this.disarmGestureUnlock();
    this.releaseAllTracks();
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.mp3FadeTimer !== null) {
      window.clearInterval(this.mp3FadeTimer);
      this.mp3FadeTimer = null;
    }
    this.syncGain();
  }

  public dispose(): void {
    this.stop();
    this.detachListeners();
    this.micRecording = false;
    this.ctx = null;
    this.outGain = null;
  }

  private tickSynth(): void {
    if (!this.ctx || !this.outGain || !this.started || this.activeTrack) return;
    if (this.ctx.state !== 'running' || this.shouldSilenceBgm()) {
      this.nextStepTime = this.ctx.currentTime + 0.15;
      return;
    }

    const spec = FALLBACK_SONGS[this.period];
    const sixteenth = 60 / spec.bpm / 4;
    const ahead = this.ctx.currentTime + 0.34;

    while (this.nextStepTime < ahead) {
      const swingShift = this.stepIndex % 2 === 1 ? sixteenth * spec.swing : 0;
      const t = this.nextStepTime + swingShift;
      const chord = spec.chords[this.barIndex % spec.chords.length];

      if (this.stepIndex === 0) {
        this.playPadChord(chord, t, sixteenth * 15, spec.padVol);
        this.playBassNote(chord[0] - 12, t, sixteenth * 7.5, spec.bassVol);
      } else if (this.stepIndex === 8) {
        this.playBassNote(chord[0] - 12 + (this.barIndex % 2 === 0 ? 7 : 0), t, sixteenth * 7, spec.bassVol * 0.78);
      }

      const barNotes = this.bars[this.barIndex % this.bars.length];
      for (const [s, midi] of barNotes) {
        if (s === this.stepIndex) {
          this.playLead(spec.lead, midi, t, spec.leadVol);
        }
      }

      this.nextStepTime += sixteenth;
      this.stepIndex += 1;
      if (this.stepIndex >= 16) {
        this.stepIndex = 0;
        this.barIndex = (this.barIndex + 1) % this.bars.length;
      }
    }
  }

  private playLead(kind: SongSpec['lead'], midi: number, t: number, vol: number): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = kind === 'koto' || kind === 'ep' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(mtof(midi), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'marimba' ? 0.28 : 0.68));
    osc.connect(g);
    g.connect(this.outGain);
    osc.start(t);
    osc.stop(t + 0.78);
  }

  private playPadChord(notes: number[], t: number, dur: number, vol: number): void {
    if (!this.ctx || !this.outGain) return;
    const perNote = vol / Math.max(1, notes.length);
    for (const midi of notes) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(mtof(midi), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(perNote, t + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.outGain);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  private playBassNote(midi: number, t: number, dur: number, vol: number): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(mtof(midi), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.outGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }
}

export const kyotoBgm = new KyotoBgmController();
