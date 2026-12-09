// Complete KaigoPass AI Game Sound Engine:
// 1) Procedural Japanese Yo-scale Web Audio SFX (footsteps, shoji doors, chimes, barks, birds, flips, fanfares)
// 2) Studio-recorded Burmese & Japanese MP3 Voice Clip player with smooth BGM ducking
// 100% offline-capable, zero emojis, iOS Safari / Android Chrome gesture-safe.

const MUTE_STORAGE_KEY = 'kp_sfx_muted';
const BGM_MUTE_STORAGE_KEY = 'kp_bgm_muted';

export type VoiceClipId =
  | 'greet_morning'
  | 'greet_afternoon'
  | 'greet_evening'
  | 'greet_night'
  | 'enter_exam'
  | 'enter_keigo'
  | 'enter_vocab'
  | 'enter_resume'
  | 'enter_pro'
  | 'fb_correct_1'
  | 'fb_correct_2'
  | 'fb_wrong'
  | 'fb_batch_done'
  | 'fb_level_up'
  | 'npc_sensei_sato'
  | 'npc_ko_aung'
  | 'npc_chef_takahashi'
  | 'npc_ma_hnin'
  | 'npc_station_tanaka'
  | 'npc_obaa_yuki'
  | 'npc_mochi_shiba'
  | 'npc_maya_cofounder';

export const NPC_VOICE_MAP: Record<string, VoiceClipId> = {
  sensei_sato: 'npc_sensei_sato',
  ko_aung: 'npc_ko_aung',
  maya_cofounder: 'npc_maya_cofounder',
  chef_takahashi: 'npc_chef_takahashi',
  ma_hnin: 'npc_ma_hnin',
  station_tanaka: 'npc_station_tanaka',
  obaa_yuki: 'npc_obaa_yuki',
  mochi_shiba: 'npc_mochi_shiba',
};

// Japanese Yo pentatonic scale frequencies (Hz): D4, E4, G4, A4, B4, D5, E5, G5, A5
const YO_SCALE = {
  B3: 246.94,
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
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
let noiseBuffer: AudioBuffer | null = null;
let mutedFallback = false;
let bgmMutedFallback = false;

let activeVoiceEl: HTMLAudioElement | null = null;
let voiceSpeaking = false;
const speakingListeners = new Set<(speaking: boolean) => void>();
const muteListeners = new Set<(muted: boolean) => void>();

interface ToneSpec {
  freq: number;
  slideToFreq?: number;
  type: OscillatorType;
  startOffset: number;
  attack: number;
  decay: number;
  peakGain: number;
}

function notifySpeaking(flag: boolean): void {
  if (voiceSpeaking === flag) return;
  voiceSpeaking = flag;
  speakingListeners.forEach((fn) => {
    try {
      fn(flag);
    } catch {
      // ignore listener error
    }
  });
}

export function onVoiceSpeakingChange(fn: (speaking: boolean) => void): () => void {
  speakingListeners.add(fn);
  return () => speakingListeners.delete(fn);
}

export function onMuteChange(fn: (muted: boolean) => void): () => void {
  muteListeners.add(fn);
  return () => muteListeners.delete(fn);
}

export function isVoiceSpeaking(): boolean {
  return voiceSpeaking;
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
    // ignore storage errors
  }
  if (m) {
    stopVoice();
  }
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(m ? 0.0001 : 0.88, audioCtx.currentTime, 0.03);
  }
  muteListeners.forEach((fn) => {
    try {
      fn(Boolean(m));
    } catch {
      // ignore
    }
  });
}

export function isBgmMuted(): boolean {
  try {
    const raw = localStorage.getItem(BGM_MUTE_STORAGE_KEY);
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    return bgmMutedFallback;
  }
  return bgmMutedFallback;
}

export function setBgmMuted(m: boolean): void {
  bgmMutedFallback = Boolean(m);
  try {
    localStorage.setItem(BGM_MUTE_STORAGE_KEY, m ? '1' : '0');
  } catch {
    // ignore
  }
}

export function unlockAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;

      audioCtx = new AudioCtxCtor();

      masterFilter = audioCtx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.setValueAtTime(4600, audioCtx.currentTime);
      masterFilter.Q.setValueAtTime(0.65, audioCtx.currentTime);

      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(isSfxMuted() ? 0.0001 : 0.88, audioCtx.currentTime);

      masterFilter.connect(masterGain);
      masterGain.connect(audioCtx.destination);

      // Shared 1.2s white noise buffer for shoji doors, footsteps, paper flips
      const len = Math.floor(audioCtx.sampleRate * 1.2);
      noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function getAudioContextAndBus(): { ctx: AudioContext; destination: AudioNode } | null {
  const ctx = unlockAudio();
  if (!ctx || !masterFilter) return null;
  return { ctx, destination: masterFilter };
}

function getAudioBus(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined' || isSfxMuted()) return null;
  return getAudioContextAndBus();
}

function scheduleTone(ctx: AudioContext, destination: AudioNode, spec: ToneSpec): void {
  const now = ctx.currentTime + Math.max(0, spec.startOffset);
  const attackEnd = now + Math.max(0.003, spec.attack);
  const stopTime = attackEnd + Math.max(0.025, spec.decay);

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
      // ignore
    }
  };
}

function scheduleFilteredNoise(
  ctx: AudioContext,
  destination: AudioNode,
  opts: {
    startOffset?: number;
    duration: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    peakGain: number;
    attack?: number;
  },
): void {
  if (!noiseBuffer) return;
  const now = ctx.currentTime + Math.max(0, opts.startOffset ?? 0);
  const atk = Math.max(0.004, opts.attack ?? 0.01);
  const end = now + opts.duration;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filt = ctx.createBiquadFilter();
  filt.type = opts.filterType;
  filt.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd && opts.freqEnd > 0) {
    filt.frequency.exponentialRampToValueAtTime(opts.freqEnd, end);
  }
  filt.Q.setValueAtTime(opts.q ?? 1.2, now);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(opts.peakGain, now + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, end);

  src.connect(filt);
  filt.connect(g);
  g.connect(destination);

  src.start(now);
  src.stop(end + 0.02);
  src.onended = () => {
    try {
      src.disconnect();
      filt.disconnect();
      g.disconnect();
    } catch {
      // ignore
    }
  };
}

// ============================================================================
// Studio MP3 Game Voice Playback (with smooth BGM ducking & zero overlap)
// ============================================================================
export function stopVoice(): void {
  if (activeVoiceEl) {
    try {
      activeVoiceEl.pause();
      activeVoiceEl.currentTime = 0;
      activeVoiceEl.onended = null;
      activeVoiceEl.onerror = null;
    } catch {
      // ignore
    }
    activeVoiceEl = null;
  }
  notifySpeaking(false);
}

export function playVoice(clipId: VoiceClipId, opts?: { volume?: number; delayMs?: number }): void {
  if (typeof window === 'undefined' || isSfxMuted()) return;
  stopVoice();

  const run = () => {
    if (isSfxMuted()) return;
    try {
      const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
      const prefix = base.endsWith('/') ? base : `${base}/`;
      const el = new Audio(`${prefix}audio/voices/${clipId}.mp3`);
      el.volume = Math.max(0.1, Math.min(1, opts?.volume ?? 0.94));
      el.preload = 'auto';
      activeVoiceEl = el;
      notifySpeaking(true);

      const finish = () => {
        if (activeVoiceEl === el) {
          activeVoiceEl = null;
          notifySpeaking(false);
        }
      };
      el.onended = finish;
      el.onerror = finish;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(finish);
      }
    } catch {
      notifySpeaking(false);
    }
  };

  if (opts?.delayMs && opts.delayMs > 0) {
    window.setTimeout(run, opts.delayMs);
  } else {
    run();
  }
}

// ============================================================================
// Rich Procedural Kyoto Game Sound Effects
// ============================================================================

/** Crisp wooden koto-tap UI click */
export function playClick(): void {
  const bus = getAudioBus();
  if (!bus) return;

  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.A4,
    slideToFreq: YO_SCALE.D5,
    type: 'triangle',
    startOffset: 0,
    attack: 0.004,
    decay: 0.06,
    peakGain: 0.1,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.D5,
    type: 'sine',
    startOffset: 0.007,
    attack: 0.004,
    decay: 0.048,
    peakGain: 0.042,
  });
}

/** Soft cobblestone footstep synced to avatar walk cycle */
export function playStep(side: 'L' | 'R' = 'L'): void {
  const bus = getAudioBus();
  if (!bus) return;
  const pitch = side === 'L' ? 195 + Math.random() * 22 : 228 + Math.random() * 24;

  // Stone tap body
  scheduleTone(bus.ctx, bus.destination, {
    freq: pitch,
    slideToFreq: pitch * 0.55,
    type: 'triangle',
    startOffset: 0,
    attack: 0.003,
    decay: 0.038,
    peakGain: 0.055,
  });
  // Soft shoe-on-cobble grit
  scheduleFilteredNoise(bus.ctx, bus.destination, {
    duration: 0.036,
    filterType: 'bandpass',
    freqStart: side === 'L' ? 1150 : 1380,
    freqEnd: 700,
    q: 1.8,
    peakGain: 0.038,
    attack: 0.003,
  });
}

/** Authentic wooden shoji sliding door + warm chime when entering a building */
export function playDoorOpen(): void {
  const bus = getAudioBus();
  if (!bus) return;

  // Wooden track slide
  scheduleFilteredNoise(bus.ctx, bus.destination, {
    startOffset: 0,
    duration: 0.24,
    filterType: 'bandpass',
    freqStart: 520,
    freqEnd: 1180,
    q: 2.1,
    peakGain: 0.085,
    attack: 0.025,
  });
  // Gentle wooden frame stop knock
  scheduleTone(bus.ctx, bus.destination, {
    freq: 168,
    slideToFreq: 92,
    type: 'triangle',
    startOffset: 0.2,
    attack: 0.004,
    decay: 0.055,
    peakGain: 0.09,
  });
  // Inviting shop-door Kyoto bell chime
  [YO_SCALE.D5, YO_SCALE.G5].forEach((freq, i) => {
    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'sine',
      startOffset: 0.14 + i * 0.075,
      attack: 0.008,
      decay: 0.34,
      peakGain: 0.075,
    });
  });
}

/** Soft sliding shoji close when stepping back out into the town */
export function playDoorClose(): void {
  const bus = getAudioBus();
  if (!bus) return;

  scheduleFilteredNoise(bus.ctx, bus.destination, {
    startOffset: 0,
    duration: 0.2,
    filterType: 'bandpass',
    freqStart: 980,
    freqEnd: 460,
    q: 2.0,
    peakGain: 0.075,
    attack: 0.02,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.G4,
    slideToFreq: YO_SCALE.D4,
    type: 'sine',
    startOffset: 0.08,
    attack: 0.008,
    decay: 0.18,
    peakGain: 0.06,
  });
}

/** Warm marimba bubble pop when starting a chat with a town NPC */
export function playNpcPop(): void {
  const bus = getAudioBus();
  if (!bus) return;

  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.E4,
    slideToFreq: YO_SCALE.A4,
    type: 'sine',
    startOffset: 0,
    attack: 0.005,
    decay: 0.09,
    peakGain: 0.11,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.D5,
    type: 'triangle',
    startOffset: 0.055,
    attack: 0.005,
    decay: 0.14,
    peakGain: 0.09,
  });
}

/** Cheerful double Shiba Inu puppy bark for Mochi! */
export function playBark(): void {
  const bus = getAudioBus();
  if (!bus) return;

  [0, 0.17].forEach((offset, idx) => {
    const peak = idx === 0 ? 520 : 590;
    scheduleTone(bus.ctx, bus.destination, {
      freq: peak * 0.72,
      slideToFreq: peak,
      type: 'sawtooth',
      startOffset: offset,
      attack: 0.012,
      decay: 0.065,
      peakGain: 0.075,
    });
    scheduleTone(bus.ctx, bus.destination, {
      freq: peak,
      slideToFreq: peak * 0.62,
      type: 'triangle',
      startOffset: offset + 0.045,
      attack: 0.006,
      decay: 0.075,
      peakGain: 0.095,
    });
  });
}

/** Delicate fluttering sparrow chirp when road birds hop up */
export function playBirdChirp(): void {
  const bus = getAudioBus();
  if (!bus) return;

  [0, 0.095].forEach((offset, idx) => {
    const f0 = idx === 0 ? 2250 : 2550;
    scheduleTone(bus.ctx, bus.destination, {
      freq: f0,
      slideToFreq: f0 * 1.32,
      type: 'sine',
      startOffset: offset,
      attack: 0.005,
      decay: 0.055,
      peakGain: 0.048,
    });
  });
}

/** Crystalline Kyoto glass wind chime (furin) when switching time of day */
export function playWindChime(): void {
  const bus = getAudioBus();
  if (!bus) return;

  const notes = [1174.66, 1567.98, 1760.0, 2349.32]; // D6, G6, A6, D7
  notes.forEach((freq, i) => {
    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'sine',
      startOffset: i * 0.055,
      attack: 0.004,
      decay: 0.55 + i * 0.06,
      peakGain: 0.045 - i * 0.005,
    });
  });
}

/** Crisp paper flip whoosh for Kanji flashcards */
export function playCardFlip(): void {
  const bus = getAudioBus();
  if (!bus) return;

  scheduleFilteredNoise(bus.ctx, bus.destination, {
    duration: 0.11,
    filterType: 'highpass',
    freqStart: 1600,
    freqEnd: 2800,
    q: 0.9,
    peakGain: 0.06,
    attack: 0.012,
  });
  scheduleTone(bus.ctx, bus.destination, {
    freq: YO_SCALE.G4,
    slideToFreq: YO_SCALE.D5,
    type: 'sine',
    startOffset: 0.015,
    attack: 0.004,
    decay: 0.075,
    peakGain: 0.05,
  });
}

/** Radiant Kyoto koto welcome chord when joining the game */
export function playWelcomeChime(): void {
  const bus = getAudioBus();
  if (!bus) return;

  const chord = [YO_SCALE.D4, YO_SCALE.A4, YO_SCALE.D5, YO_SCALE.E5, YO_SCALE.G5, YO_SCALE.A5];
  chord.forEach((freq, idx) => {
    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'triangle',
      startOffset: idx * 0.052,
      attack: 0.008,
      decay: 0.62 + idx * 0.06,
      peakGain: 0.095 - idx * 0.006,
    });
    scheduleTone(bus.ctx, bus.destination, {
      freq: freq * 2,
      type: 'sine',
      startOffset: idx * 0.052 + 0.006,
      attack: 0.01,
      decay: 0.45,
      peakGain: 0.032,
    });
  });
}

/** Sparkle reward chime when earning +XP from NPCs or daily goals */
export function playXpSparkle(): void {
  const bus = getAudioBus();
  if (!bus) return;

  [YO_SCALE.G4, YO_SCALE.B4, YO_SCALE.D5, YO_SCALE.G5].forEach((freq, i) => {
    scheduleTone(bus.ctx, bus.destination, {
      freq,
      type: 'sine',
      startOffset: i * 0.05,
      attack: 0.005,
      decay: 0.28,
      peakGain: 0.085,
    });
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
    slideToFreq: YO_SCALE.B3,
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
