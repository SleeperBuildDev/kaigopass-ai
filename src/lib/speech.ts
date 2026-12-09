// Browser Japanese TTS (ja-JP), Real Microphone Meter (AnalyserNode),
// Streaming Web Speech Recognition, and MediaRecorder Fallback for Android, iOS & Desktop.
// Strictly Zero-Emoji, NFC Burmese Unicode throughout.

export const MIC_STATE_EVENT = 'kp-mic-state';

export type VoiceSessionMode = 'speech-and-mic' | 'speech-only' | 'recorder-only';

export type VoiceErrorCode =
  | 'insecure-context'
  | 'not-allowed'
  | 'no-microphone'
  | 'audio-capture'
  | 'no-speech'
  | 'network'
  | 'service-not-allowed'
  | 'unsupported-stt'
  | 'start-failed';

export interface VoiceErrorInfo {
  code: VoiceErrorCode;
  my: string;
  en: string;
  recoverable?: boolean;
}

export interface KeigoVoiceSessionCallbacks {
  onStateChange: (state: 'starting' | 'listening' | 'processing' | 'idle') => void;
  onModeChange?: (mode: VoiceSessionMode) => void;
  onTranscript: (payload: { finalText: string; interimText: string }) => void;
  onLevels: (bars: number[], peak: number) => void;
  onRecordedAudio?: (blob: Blob, objectUrl: string, mimeType: string) => void;
  onError: (err: VoiceErrorInfo) => void;
}

export interface KeigoVoiceSession {
  stop: () => void;
  abort: () => void;
}

interface SpeechRecResultItem {
  transcript: string;
  confidence?: number;
}

interface SpeechRecResult extends ArrayLike<SpeechRecResultItem> {
  isFinal?: boolean;
}

interface SpeechRecEvent {
  resultIndex?: number;
  results: ArrayLike<SpeechRecResult>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string; message?: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecConstructor = new () => BrowserSpeechRecognition;

const ZERO_BARS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

function getSpeechRecognitionCtor(): SpeechRecConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecConstructor) : null;
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

export function dispatchMicState(recording: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent<{ recording: boolean }>(MIC_STATE_EVENT, {
        detail: { recording },
      }),
    );
  } catch {
    // Ignore environments without CustomEvent support
  }
}

export function speakJapanese(text: string, rate = 0.92): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = Math.max(0.5, Math.min(1.4, rate));
    utter.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const jaVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
    const preferred =
      jaVoices.find((v) => /google|kyoko|o-ren|haruka|nanami|ayumi|natural/i.test(v.name)) ||
      jaVoices[0];
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
  } catch {
    // Silent fallback when TTS engine unavailable
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function supportsJapaneseRecognition(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function supportsMediaRecording(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
}

export function formatVoiceError(code: VoiceErrorCode): VoiceErrorInfo {
  switch (code) {
    case 'insecure-context':
      return {
        code,
        my: 'မိုက်ခရိုဖုန်းအသုံးပြုရန် HTTPS လုံခြုံသောလင့်ခ်ဖြင့် ဖွင့်ရန်လိုအပ်ပါသည်။ အောက်တွင် စာရိုက်၍ သို့မဟုတ် Keigo စကားစုများနှိပ်၍ ဖြေဆိုနိုင်ပါသည်။',
        en: 'Microphone access requires a secure HTTPS page. Open the HTTPS link, or type/tap Keigo phrases below.',
      };
    case 'not-allowed':
      return {
        code,
        my: 'မိုက်ခရိုဖုန်းခွင့်ပြုချက် ပိတ်ထားပါသည်။ ဘရောက်ဇာလိပ်စာဘားရှိ Lock/Site Settings မှ Microphone ကို Allow ပြောင်းပေးပြီး ထပ်မံနှိပ်ပါ။',
        en: 'Microphone permission is blocked. Open your browser Site Settings (lock icon in the address bar), set Microphone to Allow, and tap again.',
      };
    case 'no-microphone':
      return {
        code,
        my: 'မိုက်ခရိုဖုန်း မတွေ့ရှိပါ။ နားကြပ်/မိုက်ခရိုဖုန်း ချိတ်ဆက်မှုကို စစ်ဆေးပါ သို့မဟုတ် အောက်တွင် စာရိုက်၍ ဖြေဆိုပါ။',
        en: 'No microphone was detected on this device. Check your headset/mic connection or type your reply below.',
      };
    case 'audio-capture':
      return {
        code,
        my: 'မိုက်ခရိုဖုန်းကို အခြား App တစ်ခုက အသုံးပြုနေပုံရပါသည်။ အခြားအသံဖမ်း/ဖုန်းခေါ် App များကို ပိတ်ပြီး ထပ်မံစမ်းကြည့်ပါ။',
        en: 'Could not capture microphone audio (another app may be using it). Close other voice apps and try again.',
        recoverable: true,
      };
    case 'no-speech':
      return {
        code,
        my: 'ဂျပန်စကားသံ မကြားရသေးပါ။ မိုက်ခရိုဖုန်းအနီးသို့ကပ်၍ ရှင်းရှင်းလင်းလင်း ထပ်မံပြောကြည့်ပါ။',
        en: 'No Japanese speech was heard yet. Speak clearly closer to your microphone and try again.',
        recoverable: true,
      };
    case 'network':
      return {
        code,
        my: 'ဘရောက်ဇာ၏ အသံမှစာသားပြောင်းစနစ် ချိတ်ဆက်မှုပြတ်တောက်နေပါသည်။ Chrome သို့မဟုတ် Safari တွင် အင်တာနက်လိုင်းစစ်ဆေးပြီး ထပ်စမ်းပါ၊ သို့မဟုတ် အောက်တွင် စာရိုက်ဖြေဆိုနိုင်ပါသည်။',
        en: 'Browser speech-to-text network error. Check your connection in Chrome/Safari, or review your recording and type/tap phrases below.',
        recoverable: true,
      };
    case 'service-not-allowed':
      return {
        code,
        my: 'ဤဘရောက်ဇာ (သို့မဟုတ် In-App Browser) တွင် တိုက်ရိုက်ဂျပန်အသံမှစာသားပြောင်းစနစ် ပိတ်ထားပါသည်။ Android Chrome သို့မဟုတ် iOS Safari တွင်ဖွင့်၍ သုံးပါ။',
        en: 'Live Japanese speech-to-text is restricted in this browser/in-app view. Open this page in Chrome or Safari for live dictation.',
        recoverable: true,
      };
    case 'unsupported-stt':
      return {
        code,
        my: 'ဤဘရောက်ဇာတွင် တိုက်ရိုက်ဂျပန်အသံမှစာသားပြောင်းစနစ် မပါဝင်ပါ။ Android Chrome သို့မဟုတ် iOS Safari တွင်ဖွင့်ပါ၊ သို့မဟုတ် အသံဖမ်းနားထောင်ပြီး Keigo စကားစုများဖြင့် ဖြေဆိုနိုင်ပါသည်။',
        en: 'Live browser speech-to-text is unavailable here. Open in Chrome or Safari for live dictation, or use voice playback + Keigo chips below.',
        recoverable: true,
      };
    default:
      return {
        code: 'start-failed',
        my: 'မိုက်ခရိုဖုန်း စတင်ရာတွင် အခက်အခဲရှိခဲ့ပါသည်။ ခေတ္တစောင့်ပြီး ထပ်မံနှိပ်ကြည့်ပါ။',
        en: 'Could not start voice recording. Wait a moment and tap the microphone again.',
        recoverable: true,
      };
  }
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore unsupported check
    }
  }
  return '';
}

function mapMediaError(err: unknown): VoiceErrorCode {
  const name = typeof err === 'object' && err && 'name' in err ? String((err as { name: unknown }).name) : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'not-allowed';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'no-microphone';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return 'audio-capture';
  }
  return 'start-failed';
}

function mapRecognitionError(errorCode: string): VoiceErrorCode {
  switch (errorCode) {
    case 'not-allowed':
      return 'not-allowed';
    case 'service-not-allowed':
      return 'service-not-allowed';
    case 'audio-capture':
      return 'audio-capture';
    case 'no-speech':
      return 'no-speech';
    case 'network':
      return 'network';
    default:
      return 'start-failed';
  }
}

export function startKeigoVoiceSession(callbacks: KeigoVoiceSessionCallbacks): KeigoVoiceSession {
  // Always silence active Japanese TTS and duck BGM immediately inside user gesture
  stopSpeaking();
  dispatchMicState(true);

  if (typeof window === 'undefined') {
    dispatchMicState(false);
    return { stop: () => {}, abort: () => {} };
  }

  if (window.isSecureContext === false) {
    dispatchMicState(false);
    callbacks.onError(formatVoiceError('insecure-context'));
    callbacks.onStateChange('idle');
    return { stop: () => {}, abort: () => {} };
  }

  const RecCtor = getSpeechRecognitionCtor();
  const canGetUserMedia = supportsMediaRecording();

  if (!RecCtor && !canGetUserMedia) {
    dispatchMicState(false);
    callbacks.onError(formatVoiceError('unsupported-stt'));
    callbacks.onStateChange('idle');
    return { stop: () => {}, abort: () => {} };
  }

  let closed = false;
  let userStopped = false;
  let aborted = false;
  let mode: VoiceSessionMode = RecCtor && canGetUserMedia ? 'speech-and-mic' : RecCtor ? 'speech-only' : 'recorder-only';

  let mediaStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId = 0;
  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let recorderMime = '';
  let recognition: BrowserSpeechRecognition | null = null;
  let retriedSpeechSolo = false;

  let latestFinal = '';
  let latestInterim = '';

  const stopMeterAndStream = (discardAudio: boolean) => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    callbacks.onLevels(ZERO_BARS, 0);

    if (mediaRecorder) {
      const rec = mediaRecorder;
      mediaRecorder = null;
      try {
        if (discardAudio) {
          rec.ondataavailable = null;
          rec.onstop = null;
        }
        if (rec.state !== 'inactive') {
          if (!discardAudio) {
            try {
              rec.requestData();
            } catch {
              // ignore if requestData unsupported
            }
          }
          rec.stop();
        }
      } catch {
        // ignore recorder stop errors
      }
    }

    if (mediaStream) {
      const stream = mediaStream;
      mediaStream = null;
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
    }

    if (audioCtx) {
      const ctx = audioCtx;
      audioCtx = null;
      try {
        void ctx.close();
      } catch {
        // ignore
      }
    }
  };

  const finishSession = (discardAudio: boolean) => {
    if (closed) return;
    closed = true;

    // Commit any trailing interim text when user stops normally so nothing spoken is lost
    if (!discardAudio && latestInterim.trim()) {
      const merged = latestFinal ? `${latestFinal}${latestInterim}` : latestInterim;
      latestFinal = merged;
      latestInterim = '';
      callbacks.onTranscript({ finalText: latestFinal, interimText: '' });
    }

    if (recognition) {
      const r = recognition;
      recognition = null;
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      try {
        if (discardAudio) r.abort();
        else r.stop();
      } catch {
        // ignore
      }
    }

    stopMeterAndStream(discardAudio);
    dispatchMicState(false);
    callbacks.onStateChange('idle');
  };

  const attachAudioMeterAndRecorder = (stream: MediaStream) => {
    mediaStream = stream;

    // 1. Live AnalyserNode audio level meter (12 bars)
    const AudioCtxCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtxCtor) {
      try {
        const ctx = new AudioCtxCtor();
        audioCtx = ctx;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const timeData = new Uint8Array(analyser.fftSize);
        const barCount = 12;

        const tick = () => {
          if (closed || !audioCtx) return;
          analyser.getByteFrequencyData(freqData);
          analyser.getByteTimeDomainData(timeData);

          let sumSq = 0;
          for (let i = 0; i < timeData.length; i++) {
            const v = (timeData[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / timeData.length);
          const peak = Math.min(1, rms * 3.4);

          const bars: number[] = [];
          // Focus on speech frequency bins (bins 2..48)
          const startBin = 2;
          const endBin = Math.min(freqData.length, 50);
          const step = Math.max(1, Math.floor((endBin - startBin) / barCount));
          for (let b = 0; b < barCount; b++) {
            let acc = 0;
            for (let k = 0; k < step; k++) {
              acc += freqData[startBin + b * step + k] || 0;
            }
            const avg = acc / (step * 255);
            bars.push(Math.min(1, Math.max(avg * 1.45, peak * 0.45)));
          }
          callbacks.onLevels(bars, peak);
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        // Meter unavailable, continue recording cleanly
      }
    }

    // 2. MediaRecorder voice clip capture (playback + optional Whisper transcription fallback)
    if (typeof MediaRecorder !== 'undefined') {
      try {
        recorderMime = pickSupportedRecorderMime();
        recordedChunks = [];
        const mr = recorderMime
          ? new MediaRecorder(stream, { mimeType: recorderMime })
          : new MediaRecorder(stream);
        mediaRecorder = mr;
        mr.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunks.push(ev.data);
          }
        };
        mr.onstop = () => {
          if (aborted || recordedChunks.length === 0) return;
          const finalMime = recorderMime || recordedChunks[0]?.type || 'audio/webm';
          const blob = new Blob(recordedChunks, { type: finalMime });
          if (blob.size > 400 && callbacks.onRecordedAudio) {
            const url = URL.createObjectURL(blob);
            callbacks.onRecordedAudio(blob, url, finalMime);
          }
        };
        mr.start(250);
      } catch {
        // MediaRecorder optional; live meter and STT still proceed
      }
    }
  };

  const launchRecognition = () => {
    if (!RecCtor || closed) return false;
    try {
      const rec = new RecCtor();
      recognition = rec;
      rec.lang = 'ja-JP';
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.continuous = !isMobileBrowser();

      rec.onstart = () => {
        if (closed) return;
        callbacks.onModeChange?.(mode);
        callbacks.onStateChange('listening');
      };

      rec.onresult = (event) => {
        if (closed) return;
        let finalStr = '';
        let interimStr = '';
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item?.[0]?.transcript || '';
          if (!text) continue;
          if (item.isFinal) {
            finalStr += text;
          } else {
            interimStr += text;
          }
        }
        latestFinal = finalStr;
        latestInterim = interimStr;
        callbacks.onTranscript({ finalText: finalStr, interimText: interimStr });
      };

      rec.onerror = (event) => {
        if (closed) return;
        const errCode = String(event?.error || '');
        if (errCode === 'aborted' && userStopped) {
          return;
        }

        // Android/iOS exclusive microphone fallback: release getUserMedia stream and run SpeechRecognition solo
        if (
          (errCode === 'audio-capture' || errCode === 'aborted') &&
          mediaStream &&
          !retriedSpeechSolo &&
          !userStopped
        ) {
          retriedSpeechSolo = true;
          stopMeterAndStream(true);
          mode = 'speech-only';
          callbacks.onModeChange?.(mode);
          window.setTimeout(() => {
            if (!closed && !userStopped) {
              const ok = launchRecognition();
              if (!ok) {
                callbacks.onError(formatVoiceError('audio-capture'));
                finishSession(true);
              }
            }
          }, 120);
          return;
        }

        // If mic stream IS already granted & MediaRecorder is recording, a recognition
        // not-allowed/service-not-allowed/network error means browser STT is blocked (e.g.
        // iOS Dictation off or in-app WebView), NOT mic permission — keep MediaRecorder alive!
        if (
          (errCode === 'service-not-allowed' || errCode === 'network' || (errCode === 'not-allowed' && Boolean(mediaStream))) &&
          mediaRecorder &&
          mediaRecorder.state === 'recording'
        ) {
          recognition = null;
          mode = 'recorder-only';
          callbacks.onModeChange?.(mode);
          const effectiveCode: VoiceErrorCode =
            errCode === 'not-allowed' ? 'service-not-allowed' : mapRecognitionError(errCode);
          callbacks.onError(formatVoiceError(effectiveCode));
          return;
        }

        if (errCode === 'no-speech') {
          callbacks.onError(formatVoiceError('no-speech'));
          finishSession(false);
          return;
        }

        callbacks.onError(formatVoiceError(mapRecognitionError(errCode)));
        finishSession(errCode === 'not-allowed');
      };

      rec.onend = () => {
        if (closed) return;
        // If we are switching to recorder-only or solo retry, don't tear down
        if (mode === 'recorder-only' || recognition !== rec) return;
        finishSession(false);
      };

      rec.start();
      return true;
    } catch {
      return false;
    }
  };

  callbacks.onStateChange('starting');

  if (canGetUserMedia) {
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((stream) => {
        if (closed || userStopped) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }
        attachAudioMeterAndRecorder(stream);

        if (RecCtor) {
          mode = 'speech-and-mic';
          callbacks.onModeChange?.(mode);
          const started = launchRecognition();
          if (!started) {
            mode = 'recorder-only';
            callbacks.onModeChange?.(mode);
            callbacks.onStateChange('listening');
            callbacks.onError(formatVoiceError('unsupported-stt'));
          } else {
            callbacks.onStateChange('listening');
          }
        } else {
          mode = 'recorder-only';
          callbacks.onModeChange?.(mode);
          callbacks.onStateChange('listening');
        }
      })
      .catch((err) => {
        if (closed || userStopped) return;
        const mapped = mapMediaError(err);
        // If permission was NOT denied and Web Speech exists, try speech-only fallback
        if (mapped !== 'not-allowed' && mapped !== 'no-microphone' && RecCtor) {
          mode = 'speech-only';
          callbacks.onModeChange?.(mode);
          if (launchRecognition()) {
            callbacks.onStateChange('listening');
            return;
          }
        }
        callbacks.onError(formatVoiceError(mapped));
        finishSession(true);
      });
  } else if (RecCtor) {
    mode = 'speech-only';
    callbacks.onModeChange?.(mode);
    if (!launchRecognition()) {
      callbacks.onError(formatVoiceError('start-failed'));
      finishSession(true);
    }
  }

  return {
    stop: () => {
      userStopped = true;
      finishSession(false);
    },
    abort: () => {
      userStopped = true;
      aborted = true;
      finishSession(true);
    },
  };
}

export async function transcribeJapaneseAudio(
  blob: Blob,
  apiBase: string,
): Promise<{ ok: boolean; text?: string; unavailable?: boolean; error?: string }> {
  if (!blob || blob.size < 500 || blob.size > 4_500_000) {
    return { ok: false, error: 'Audio clip too short or too large.' };
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(`${apiBase}/api/ai/transcribe-ja`, {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'audio/webm',
      },
      body: blob,
      signal: controller.signal,
    });
    if (res.status === 404 || res.status === 501) {
      return { ok: false, unavailable: true };
    }
    const data = (await res.json()) as { ok?: boolean; text?: string; code?: string; error?: string };
    if (data?.ok && data.text && data.text.trim()) {
      return { ok: true, text: data.text.trim() };
    }
    if (data?.code === 'transcription_unavailable') {
      return { ok: false, unavailable: true };
    }
    return { ok: false, error: data?.error || 'Could not transcribe audio.' };
  } catch {
    return { ok: false, unavailable: true };
  } finally {
    window.clearTimeout(timer);
  }
}

// Backwards-compatible simple wrapper (keeps existing API intact)
export function startJapaneseRecognition(
  onResult: (transcript: string) => void,
  onEnd: () => void,
  onError: (msg: string) => void,
): () => void {
  let latest = '';
  const session = startKeigoVoiceSession({
    onStateChange: (state) => {
      if (state === 'idle') {
        if (latest) onResult(latest);
        onEnd();
      }
    },
    onTranscript: ({ finalText, interimText }) => {
      latest = `${finalText}${interimText}`.trim();
    },
    onLevels: () => {},
    onError: (err) => onError(err.en),
  });
  return () => session.stop();
}
