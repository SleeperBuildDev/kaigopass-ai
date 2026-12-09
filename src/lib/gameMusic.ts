// Hybrid Kyoto 4-Cycle Background Music Engine:
// 1) Automatically plays custom seamless-looping Gemini MP3 songs placed in public/audio/bgm/
//    and listed in public/audio/bgm/tracks.json (with smooth crossfade & automatic voice ducking!)
// 2) Gracefully uses subtle procedural Kyoto lo-fi synthesis whenever a custom MP3 slot is empty.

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

  // Custom MP3 loop layer (populated via public/audio/bgm/tracks.json!)
  private manifest: TrackManifest = {};
  private manifestLoaded = false;
  private activeMp3: HTMLAudioElement | null = null;
  private activeMp3Url = '';
  private mp3FadeTimer: number | null = null;

  // Procedural fallback layer (active only when no MP3 exists for current period)
  private timerId: number | null = null;
  private barIndex = 0;
  private stepIndex = 0;
  private nextStepTime = 0;
  private bars: Array<Array<[number, number]>> = generate16Bars(FALLBACK_SONGS.evening);
  private unsubVoice: (() => void) | null = null;
  private unsubMute: (() => void) | null = null;

  private async ensureManifest(): Promise<void> {
    if (this.manifestLoaded || typeof window === 'undefined') return;
    this.manifestLoaded = true;
    try {
      const res = await fetch(`${getAssetPrefix()}audio/bgm/tracks.json`, { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as TrackManifest;
        this.manifest = data || {};
        if (this.started) {
          this.activateCurrentTrack();
        }
      }
    } catch {
      // keep synth fallback silently
    }
  }

  private getTrackUrlFor(period: ResolvedDayPeriod): string | null {
    const file = this.manifest[period] || this.manifest.afternoon || this.manifest.morning || null;
    if (!file) return null;
    return `${getAssetPrefix()}audio/bgm/${file}`;
  }

  public start(initialPeriod: ResolvedDayPeriod): void {
    this.period = initialPeriod;
    this.bars = generate16Bars(FALLBACK_SONGS[initialPeriod]);
    const bus = getAudioContextAndBus();
    if (!bus) return;

    if (!this.ctx || !this.outGain) {
      this.ctx = bus.ctx;
      this.outGain = this.ctx.createGain();
      this.outGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.outGain.connect(bus.destination);

      this.unsubVoice = onVoiceSpeakingChange(() => this.syncGain());
      this.unsubMute = onMuteChange(() => this.syncGain());
    }

    if (!this.started) {
      this.started = true;
      this.barIndex = 0;
      this.stepIndex = 0;
      this.nextStepTime = this.ctx.currentTime + 0.14;
      this.timerId = window.setInterval(() => this.tickSynth(), 120);
      this.mp3FadeTimer = window.setInterval(() => this.tickMp3Volume(), 60);
    }

    void this.ensureManifest();
    this.activateCurrentTrack();
    this.syncGain();
  }

  private activateCurrentTrack(): void {
    const nextUrl = this.getTrackUrlFor(this.period);
    if (!nextUrl) {
      this.stopMp3();
      this.syncGain();
      return;
    }
    if (this.activeMp3 && this.activeMp3Url === nextUrl) {
      if (this.activeMp3.paused && !isSfxMuted() && !isBgmMuted()) {
        void this.activeMp3.play().catch(() => {});
      }
      this.syncGain();
      return;
    }

    this.stopMp3();
    try {
      const el = new Audio(nextUrl);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.01;
      this.activeMp3 = el;
      this.activeMp3Url = nextUrl;
      if (!isSfxMuted() && !isBgmMuted()) {
        void el.play().catch(() => {});
      }
    } catch {
      this.stopMp3();
    }
    this.syncGain();
  }

  private stopMp3(): void {
    if (this.activeMp3) {
      try {
        this.activeMp3.pause();
        this.activeMp3.src = '';
      } catch {
        // ignore
      }
      this.activeMp3 = null;
      this.activeMp3Url = '';
    }
  }

  private getTargetMp3Volume(): number {
    if (!this.started || isSfxMuted() || isBgmMuted()) return 0;
    if (isVoiceSpeaking()) return DUCKED_MP3_VOL;
    return this.inQuietMode ? QUIET_MP3_VOL : BASE_MP3_VOL;
  }

  private tickMp3Volume(): void {
    if (!this.activeMp3) return;
    const target = this.getTargetMp3Volume();
    if (target <= 0.001) {
      const next = Math.max(0, this.activeMp3.volume - 0.045);
      this.activeMp3.volume = next;
      if (next <= 0.002 && !this.activeMp3.paused) {
        this.activeMp3.pause();
      }
      return;
    }
    if (this.activeMp3.paused) {
      void this.activeMp3.play().catch(() => {});
    }
    const diff = target - this.activeMp3.volume;
    this.activeMp3.volume = Math.max(0, Math.min(1, this.activeMp3.volume + diff * 0.22));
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
    if (this.ctx && this.outGain && !this.activeMp3) {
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
    if (this.activeMp3 && !isSfxMuted() && !isBgmMuted() && this.started && this.activeMp3.paused) {
      void this.activeMp3.play().catch(() => {});
    }
    if (!this.ctx || !this.outGain) return;
    // Mute synth completely whenever a custom Gemini MP3 song is active!
    const silent = isSfxMuted() || isBgmMuted() || !this.started || Boolean(this.activeMp3);
    let target = silent ? 0.0001 : this.inQuietMode ? QUIET_SYNTH_VOL : BASE_SYNTH_VOL;
    if (!silent && isVoiceSpeaking()) {
      target = DUCKED_SYNTH_VOL;
    }
    this.outGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  public stop(): void {
    this.started = false;
    this.stopMp3();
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
    this.unsubVoice?.();
    this.unsubMute?.();
    this.unsubVoice = null;
    this.unsubMute = null;
  }

  private tickSynth(): void {
    if (!this.ctx || !this.outGain || !this.started || this.activeMp3) return;
    if (this.ctx.state !== 'running' || isSfxMuted() || isBgmMuted()) {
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
