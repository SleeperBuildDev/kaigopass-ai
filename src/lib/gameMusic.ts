// Procedural 4-Cycle Kyoto Background Music Engine (inspired by WriterMaya's music.js)
// Zero external music files, silky Web Audio synthesis with soft room reverb & automatic voice ducking!

import {
  getAudioContextAndBus,
  isBgmMuted,
  isSfxMuted,
  isVoiceSpeaking,
  onMuteChange,
  onVoiceSpeakingChange,
} from './gameAudio';
import type { ResolvedDayPeriod } from '../components/kaigoDaytime';

interface SongSpec {
  name: string;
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
  softPerc: boolean;
}

const SONGS: Record<ResolvedDayPeriod, SongSpec> = {
  morning: {
    name: 'Sakura Dawn',
    bpm: 84,
    swing: 0,
    seed: 19,
    // Dmaj9 -> Bm7 -> Gmaj7 -> A6 (Japanese pastoral dawn feel)
    chords: [
      [62, 66, 69, 73],
      [59, 62, 66, 69],
      [55, 59, 62, 66],
      [57, 61, 64, 69],
    ],
    scale: [62, 64, 66, 69, 71, 74, 76, 78, 81],
    rhythm: [
      [0, 6, 8, 12],
      [0, 4, 10],
      [2, 8, 12, 14],
      [0, 8],
    ],
    lead: 'koto',
    leadVol: 0.09,
    padVol: 0.032,
    bassVol: 0.11,
    softPerc: false,
  },
  afternoon: {
    name: 'Kyoto Stroll',
    bpm: 100,
    swing: 0.06,
    seed: 41,
    // G -> C -> Em -> D (bright sunny spring village stroll)
    chords: [
      [55, 59, 62, 67],
      [60, 64, 67, 71],
      [52, 55, 59, 62],
      [50, 54, 57, 62],
    ],
    scale: [67, 69, 71, 74, 76, 79, 81, 83],
    rhythm: [
      [0, 4, 6, 10, 12],
      [0, 2, 6, 10, 14],
      [0, 4, 8, 12],
      [2, 6, 10, 14],
    ],
    lead: 'marimba',
    leadVol: 0.09,
    padVol: 0.022,
    bassVol: 0.13,
    softPerc: true,
  },
  evening: {
    name: 'Golden Lanterns',
    bpm: 82,
    swing: 0.14,
    seed: 67,
    // Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (warm golden sunset lo-fi)
    chords: [
      [53, 57, 60, 64],
      [52, 55, 59, 62],
      [50, 53, 57, 60],
      [48, 52, 55, 59],
    ],
    scale: [65, 67, 69, 72, 74, 77, 79, 81],
    rhythm: [
      [0, 6, 10],
      [2, 8, 12],
      [0, 4, 8, 14],
      [4, 10],
    ],
    lead: 'ep',
    leadVol: 0.075,
    padVol: 0.028,
    bassVol: 0.14,
    softPerc: true,
  },
  night: {
    name: 'Midnight Festival',
    bpm: 64,
    swing: 0.08,
    seed: 89,
    // Ebmaj7 -> Fm7 -> Gm7 -> Cm7 (cozy lantern-lit Kyoto lullaby)
    chords: [
      [51, 55, 58, 62],
      [53, 56, 60, 63],
      [55, 58, 62, 65],
      [48, 51, 55, 58],
    ],
    scale: [63, 65, 67, 70, 72, 74, 75, 77, 79],
    rhythm: [
      [0, 6],
      [4, 10],
      [0, 8, 12],
      [6, 12],
    ],
    lead: 'vibes',
    leadVol: 0.075,
    padVol: 0.032,
    bassVol: 0.14,
    softPerc: false,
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

const BASE_BGM_VOL = 0.26;
const DUCKED_VOL = 0.055; // gently whispers beneath Burmese/Japanese voiceovers!
const QUIET_ROOM_VOL = 0.12; // softer inside timed exams / rooms

class KyotoBgmController {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private period: ResolvedDayPeriod = 'evening';
  private started = false;
  private inQuietMode = false;
  private timerId: number | null = null;
  private barIndex = 0;
  private stepIndex = 0;
  private nextStepTime = 0;
  private bars: Array<Array<[number, number]>> = generate16Bars(SONGS.evening);
  private unsubVoice: (() => void) | null = null;
  private unsubMute: (() => void) | null = null;

  public start(initialPeriod: ResolvedDayPeriod): void {
    this.period = initialPeriod;
    this.bars = generate16Bars(SONGS[initialPeriod]);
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
      this.nextStepTime = this.ctx.currentTime + 0.12;
      this.timerId = window.setInterval(() => this.tick(), 110);
    }
    this.syncGain();
  }

  public setPeriod(nextPeriod: ResolvedDayPeriod): void {
    if (this.period === nextPeriod) return;
    this.period = nextPeriod;
    this.bars = generate16Bars(SONGS[nextPeriod]);
    this.barIndex = 0;
    this.stepIndex = 0;
    // Gentle dip crossfade into the new time-of-day melody
    if (this.ctx && this.outGain) {
      const now = this.ctx.currentTime;
      this.outGain.gain.cancelScheduledValues(now);
      this.outGain.gain.setTargetAtTime(0.02, now, 0.18);
      window.setTimeout(() => this.syncGain(), 320);
    }
  }

  public setQuietMode(quiet: boolean): void {
    this.inQuietMode = quiet;
    this.syncGain();
  }

  public syncGain(): void {
    if (!this.ctx || !this.outGain) return;
    const silent = isSfxMuted() || isBgmMuted() || !this.started;
    let target = silent ? 0.0001 : this.inQuietMode ? QUIET_ROOM_VOL : BASE_BGM_VOL;
    if (!silent && isVoiceSpeaking()) {
      target = DUCKED_VOL;
    }
    this.outGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  public stop(): void {
    this.started = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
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

  private tick(): void {
    if (!this.ctx || !this.outGain || !this.started) return;
    if (this.ctx.state !== 'running' || isSfxMuted() || isBgmMuted()) {
      this.nextStepTime = this.ctx.currentTime + 0.15;
      return;
    }

    const spec = SONGS[this.period];
    const sixteenth = 60 / spec.bpm / 4;
    const ahead = this.ctx.currentTime + 0.34;

    while (this.nextStepTime < ahead) {
      const swingShift = this.stepIndex % 2 === 1 ? sixteenth * spec.swing : 0;
      const t = this.nextStepTime + swingShift;
      const chord = spec.chords[this.barIndex % spec.chords.length];

      // Warm chord pad & gentle bass on bar downbeat
      if (this.stepIndex === 0) {
        this.playPadChord(chord, t, sixteenth * 15, spec.padVol);
        this.playBassNote(chord[0] - 12, t, sixteenth * 7.5, spec.bassVol);
      } else if (this.stepIndex === 8) {
        this.playBassNote(chord[0] - 12 + (this.barIndex % 2 === 0 ? 7 : 0), t, sixteenth * 7, spec.bassVol * 0.8);
      }

      // Soft wooden percussive tick for afternoon/evening groove
      if (spec.softPerc && (this.stepIndex === 4 || this.stepIndex === 12)) {
        this.playWoodTick(t, 0.032);
      }

      // Seeded melodic phrase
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
    const freq = mtof(midi);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (kind === 'koto') {
      osc.type = 'triangle';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    } else if (kind === 'marimba') {
      osc.type = 'sine';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    } else if (kind === 'ep') {
      osc.type = 'triangle';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    } else {
      osc.type = 'sine';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    }

    osc.frequency.setValueAtTime(freq, t);
    osc.connect(g);
    g.connect(this.outGain);
    osc.start(t);
    osc.stop(t + 1.05);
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
      g.gain.linearRampToValueAtTime(perNote, t + 0.22);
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

  private playWoodTick(t: number, vol: number): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.04);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(g);
    g.connect(this.outGain);
    osc.start(t);
    osc.stop(t + 0.065);
  }
}

export const kyotoBgm = new KyotoBgmController();
