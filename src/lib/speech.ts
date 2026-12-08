// Browser Japanese TTS (ja-JP) & Speech Recognition helper for Android + iOS Safari

export function speakJapanese(text: string, rate = 0.92): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = rate;
    utter.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jaVoice) utter.voice = jaVoice;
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
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startJapaneseRecognition(
  onResult: (transcript: string) => void,
  onEnd: () => void,
  onError: (msg: string) => void
): () => void {
  const w = window as unknown as Record<string, new () => {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
    onend: () => void;
    onerror: (e: { error: string }) => void;
    start: () => void;
    stop: () => void;
  }>;
  const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Rec) {
    onError('Browser voice recognition unavailable. Please type your Japanese answer below.');
    onEnd();
    return () => {};
  }
  const rec = new Rec();
  rec.lang = 'ja-JP';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    const t = event.results?.[0]?.[0]?.transcript || '';
    if (t) onResult(t);
  };
  rec.onerror = (event) => {
    onError(event.error === 'not-allowed' ? 'Microphone permission denied.' : `Voice error: ${event.error}`);
    onEnd();
  };
  rec.onend = onEnd;
  rec.start();
  return () => {
    try { rec.stop(); } catch { /* ignore */ }
  };
}
