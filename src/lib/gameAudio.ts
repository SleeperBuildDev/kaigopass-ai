// Procedural Japanese pentatonic (Yo-scale) Web Audio SFX engine
// 100% offline, zero external audio assets, zero emojis.

const MUTE_STORAGE_KEY = 'kp_sfx_muted';

// Japanese Yo pentatonic scale frequencies (Hz): D4, E4, G4, A4, B4, D5, E5, G5
const YO_SCALE = {
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
} as const;

const YO_NOTES: readonly number[] = [
  YO_SCALE.D4,
  YO_SCALE.E4,
  YO_SCALE.G4,
  YO_SCALE.A4,
  YO_SCALE.B4,
  YO_SCALE.D5,
  YO_SCALE.E5,
  YO_SCALE.G5,
];

let audioCtx: AudioContext | null = null;
let masterFilter: BiquadFilterNode | null = null;
let masterGain: GainNode | null = null;
let mutedFallback = false;

interface ToneSpec {
  freq: number;
  slideToFreq?: number;
  type: OscillatorType;
  startOffset: number;
  attack: number;
  decay: number;
  peakGain: number;
}

export function isSfxMuted(): boolean {
  try {
    const raw = localStorage.getItem(MUTE_STORAGE_KEY);
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    return mutedFallback;
  }
  return mutedFallback;
}

export function setSfxMuted(m: boolean): void {
  mutedFallback = Boolean(m);
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, m ? '1' : '0');
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function getAudioBus(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined' || isSfxMuted()) return null;

  try {
    if (!audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;

      audioCtx = new AudioCtxCtor();

      // Warm master lowpass keeps harmonics gentle and studio-refined
      masterFilter = audioCtx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.setValueAtTime(3800, audioCtx.currentTime);
      masterFilter.Q.setValueAtTime(0.7, audioCtx.currentTime);

      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.85, audioCtx.currentTime);

      masterFilter.connect(masterGain);
      masterGain.connect(audioCtx.destination);
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }

    return masterFilter ? { ctx: audioCtx, destination: masterFilter } : null;
  } catch {
    return null;
  }
}

function scheduleTone(ctx: AudioContext, destination: AudioNode, spec: ToneSpec): void {
  const now = ctx.currentTime + Math.max(0, spec.startOffset);
  const attackEnd = now + Math.max(0.004, spec.attack);
  const stopTime = attackEnd + Math.max(0.03, spec.decay);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = spec.type;
  osc.frequency.setValueAtTime(spec.freq, now);
  if (spec.slideToFreq && spec.slideToFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(spec.slideToFreq, stopTime);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(spec.peakGain, attackEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

  osc.connect(gain);
  gain.connect(destination);

  osc.start(now);
  osc.stop(stopTime + 0.015);
  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // already disconnected
    }
  };
}

/** Crisp wooden koto-tap UI click */
export function playClick(): void {
  const bus = getAudioBus();
  if (!bus) return;

  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.A4,
    slideToFreq: YO_SCALE.D5,
    type: 'triangle',
    startOffset: 0,
    attack: 0.005,
    decay: 0.065,
    peakGain: 0.11,
  });

  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.D5,
    type: 'sine',
    startOffset: 0.008,
    attack: 0.005,
    decay: 0.05,
    peakGain: 0.045,
  });
}

/** Airy Torii shrine portal chime when transitioning between 3D stations */
export function playPortal(): void {
  const bus = getAudioBus();
  if (!bus) return;

  const phrase = [YO_SCALE.D4, YO_SCALE.A4, YO_SCALE.D5, YO_SCALE.E5];
  phrase.forEach((freq, index) => {
    const offset = index * 0.048;
    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'sine',
      startOffset: offset,
      attack: 0.018,
      decay: 0.36 + index * 0.05,
      peakGain: 0.085 - index * 0.008,
    });
    scheduleTone(bus.ctx, bus.destination, {
      freq: freq * 0.5,
      type: 'triangle',
      startOffset: offset,
      attack: 0.02,
      decay: 0.24,
      peakGain: 0.03,
    });
  });
}

/** Melodic Yo-scale reward chime that rises gracefully with answer streaks */
export function playCorrect(combo = 1): void {
  const bus = getAudioBus();
  if (!bus) return;

  const safeCombo = Math.max(1, Math.min(8, Math.floor(combo || 1)));
  const rootIndex = Math.min(safeCombo - 1, YO_NOTES.length - 3);
  const firstNote = YO_NOTES[rootIndex];
  const secondNote = YO_NOTES[rootIndex + 2];
  const sparkleNote = YO_NOTES[Math.min(rootIndex + 3, YO_NOTES.length - 1)];

  // Warm bell fundamental + soft octave shimmer
  scheduleTone(bus.ctx, bus.destination, {
    freq: firstNote,
    type: 'triangle',
    startOffset: 0,
    attack: 0.008,
    decay: 0.22,
    peakGain: 0.13,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: firstNote * 2,
    type: 'sine',
    startOffset: 0.005,
    attack: 0.01,
    decay: 0.16,
    peakGain: 0.035,
  });

  scheduleTone(bus.ctx, bus.destination, {
    freq: secondNote,
    type: 'triangle',
    startOffset: 0.075,
    attack: 0.01,
    decay: 0.32,
    peakGain: 0.145,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: secondNote * 2,
    type: 'sine',
    startOffset: 0.08,
    attack: 0.012,
    decay: 0.24,
    peakGain: 0.04,
  });

  // Extra top sparkle on 3+ streaks
  if (safeCombo >= 3) {
    scheduleTone(bus.ctx, bus.destination, {
      freq: sparkleNote,
      type: 'sine',
      startOffset: 0.15,
      attack: 0.012,
      decay: 0.36,
      peakGain: 0.11,
    });
  }
}

/** Soft, non-harsh wooden descending tone for incorrect answers */
export function playWrong(): void {
  const bus = getAudioBus();
  if (!bus) return;

  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.E4,
    slideToFreq: YO_SCALE.D4,
    type: 'triangle',
    startOffset: 0,
    attack: 0.01,
    decay: 0.14,
    peakGain: 0.11,
  });

  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.D4,
    slideToFreq: 246.94, // soft B3 landing
    type: 'sine',
    startOffset: 0.095,
    attack: 0.012,
    decay: 0.22,
    peakGain: 0.115,
  });
}

/** Radiant Kyoto shrine fanfare on level-up or quest milestone */
export function playLevelUp(): void {
  const bus = getAudioBus();
  if (!bus) return;

  const arpeggio = [
    YO_SCALE.D4,
    YO_SCALE.E4,
    YO_SCALE.G4,
    YO_SCALE.A4,
    YO_SCALE.B4,
    YO_SCALE.D5,
    YO_SCALE.E5,
    YO_SCALE.G5,
  ];

  arpeggio.forEach((freq, idx) => {
    const startOffset = idx * 0.062;
    const isFinal = idx === arpeggio.length - 1;

    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'triangle',
      startOffset,
      attack: 0.01,
      decay: isFinal ? 0.85 : 0.28,
      peakGain: isFinal ? 0.15 : 0.105,
    });

    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'sine',
      startOffset: startOffset + 0.008,
      attack: 0.014,
      decay: isFinal ? 0.95 : 0.24,
      peakGain: isFinal ? 0.1 : 0.05,
    });
  });

  // Final warm resonant fifth harmony underneath G5
  const chordStart = (arpeggio.length - 1) * 0.062;
  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.D5,
    type: 'sine',
    startOffset: chordStart,
    attack: 0.02,
    decay: 0.9,
    peakGain: 0.095,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.A4,
    type: 'sine',
    startOffset: chordStart + 0.01,
    attack: 0.02,
    decay: 0.85,
    peakGain: 0.075,
  });
}
