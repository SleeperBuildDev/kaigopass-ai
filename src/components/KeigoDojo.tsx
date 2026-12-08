import React, { useMemo, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  Send,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
} from 'lucide-react';
import type { KeigoScenario } from '../data/keigoScenarios';
import {
  speakJapanese,
  startJapaneseRecognition,
  supportsJapaneseRecognition,
} from '../lib/speech';
import { playClick } from '../lib/gameAudio';
import { gradeKeigoResponse, type KeigoGradeResult, type StudentProfile } from '../lib/api';

interface KeigoDojoProps {
  scenarios: KeigoScenario[];
  lang: 'my' | 'en';
  student: StudentProfile | null;
  onRequireUpgrade: () => void;
  onGameEvent?: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
}

const DEFAULT_STARTER_CHIPS = ['失礼いたします', '承知いたしました', '恐れ入りますが'];

const KEIGO_CATEGORY_TABS: ReadonlyArray<{
  id: 'all' | KeigoScenario['sector'];
  my: string;
  en: string;
}> = [
  { id: 'all', my: 'အားလုံး', en: 'All' },
  { id: 'kaigo', my: 'ခိုင်းဂိုး', en: 'Kaigo' },
  { id: 'food_hospitality', my: 'ဧည့်ခံနှင့် စားသောက်ဆိုင်', en: 'Food & Hotel' },
  { id: 'hiring_interview', my: 'အင်တာဗျူး', en: 'Interview' },
];

export const KeigoDojo: React.FC<KeigoDojoProps> = ({
  scenarios,
  lang,
  student,
  onRequireUpgrade,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  const [category, setCategory] = useState<'all' | KeigoScenario['sector']>('all');
  const [selectedId, setSelectedId] = useState(scenarios[0]?.id || '');
  const [answer, setAnswer] = useState('');
  const [listening, setListening] = useState(false);
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  const [voiceErr, setVoiceErr] = useState('');
  const [showModel, setShowModel] = useState(false);
  const [grading, setGrading] = useState(false);
  const [grade, setGrade] = useState<KeigoGradeResult | null>(null);

  const visibleScenarios = useMemo(() => {
    if (category === 'all') return scenarios;
    return scenarios.filter((s) => s.sector === category);
  }, [scenarios, category]);

  const foundIdx = visibleScenarios.findIndex((s) => s.id === selectedId);
  const currentIndex = foundIdx >= 0 ? foundIdx : 0;
  const current = visibleScenarios[currentIndex] || scenarios[0];
  const locked = current && !current.isFree && !isPro;

  const starterChips = useMemo(() => {
    if (!current) return DEFAULT_STARTER_CHIPS;
    const markers = (current.required_markers || []).filter(Boolean).slice(0, 3);
    return markers.length > 0 ? markers : DEFAULT_STARTER_CHIPS;
  }, [current]);

  function selectScenario(sc: KeigoScenario) {
    playClick();
    setSelectedId(sc.id);
    setAnswer('');
    setGrade(null);
    setShowModel(false);
    setVoiceErr('');
  }

  function insertChip(phrase: string) {
    playClick();
    setAnswer((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${phrase}。`;
      if (trimmed.includes(phrase)) return prev;
      return `${trimmed} ${phrase}。`;
    });
  }

  function toggleVoice() {
    if (!supportsJapaneseRecognition()) {
      setVoiceErr(
        isMy
          ? 'ဤဘရောက်ဇာတွင် ဂျပန်အသံဖမ်းစနစ် မရရှိနိုင်ပါ။ အောက်ပါ Keigo စကားစုများကို နှိပ်၍ သို့မဟုတ် စာရိုက်၍ ဖြေဆိုနိုင်ပါသည်။'
          : 'Voice recognition is not supported on this browser. Tap the Keigo phrase chips or type your reply below.',
      );
      return;
    }
    if (listening && stopFn) {
      stopFn();
      setListening(false);
      return;
    }
    playClick();
    setVoiceErr('');
    setListening(true);
    const stop = startJapaneseRecognition(
      (txt) => setAnswer((prev) => (prev ? `${prev} ${txt}` : txt)),
      () => setListening(false),
      (err) => setVoiceErr(err),
    );
    setStopFn(() => stop);
  }

  async function handleGrade() {
    if (!current || !answer.trim()) return;
    setGrading(true);
    try {
      const res = await gradeKeigoResponse({
        scenario_id: current.id,
        prompt_ja: current.prompt_ja,
        model_answer_ja: current.model_answer_ja,
        required_markers: current.required_markers,
        user_response_ja: answer,
      });
      if (res.ok) {
        setGrade(res.result);
        if (res.result.score >= 65) {
          onGameEvent?.('correct', 40, 'keigo');
        } else {
          onGameEvent?.('wrong', 0);
        }
      }
    } catch {
      // ignore network failure gracefully
    } finally {
      setGrading(false);
    }
  }

  if (!current) return null;

  return (
    <div className="max-w-[640px] mx-auto space-y-5">
      {/* Direct Headline */}
      <div className="flex items-end justify-between gap-3">
        <h2
          className={
            isMy
              ? 'font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
              : 'text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
          }
        >
          {isMy ? 'ဂျပန် Keigo အင်တာဗျူး လေ့ကျင့်ခန်း' : 'Japanese Keigo Interview Dojo'}
        </h2>
        <span className="text-xs font-bold font-latin text-[#A1A6B4] shrink-0">
          {currentIndex + 1} / {visibleScenarios.length}
        </span>
      </div>

      {/* Category Filter Tabs (All | Kaigo | Food & Hotel | Interview) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {KEIGO_CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playClick();
                setCategory(tab.id);
                const nextList =
                  tab.id === 'all' ? scenarios : scenarios.filter((s) => s.sector === tab.id);
                if (nextList[0]) {
                  setSelectedId(nextList[0].id);
                  setAnswer('');
                  setGrade(null);
                  setShowModel(false);
                  setVoiceErr('');
                }
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#F0B44C] text-[#1F1504]'
                  : 'bg-[#1B1E27] text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
            >
              <span className={isMy ? 'font-my-heading' : ''}>{isMy ? tab.my : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* Clean Horizontal Lesson Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {visibleScenarios.map((sc, i) => {
          const isLock = !sc.isFree && !isPro;
          const active = sc.id === current.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => selectScenario(sc)}
              className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-[#23B98E] text-[#091813]'
                  : 'bg-[#1B1E27] text-[#A1A6B4] hover:bg-[#242836] hover:text-[#F5F2EC]'
              }`}
            >
              <span className="font-latin">{i + 1}</span>
              <span className={`max-w-[130px] truncate ${isMy ? 'font-my-heading' : ''}`}>
                {isMy ? sc.title_my : sc.title_en}
              </span>
              {isLock && <Lock className="w-3 h-3 shrink-0 opacity-80" strokeWidth={2.2} />}
            </button>
          );
        })}
      </div>

      {/* Active Dialogue Stage */}
      {locked ? (
        <div className="rounded-[28px] bg-[#1B1E27] p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#242836] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6 text-[#E6AE4C]" strokeWidth={2.2} />
          </div>
          <h3
            className={
              isMy
                ? 'font-my-heading text-lg font-bold text-[#F5F2EC]'
                : 'text-lg font-bold text-[#F5F2EC]'
            }
          >
            {isMy
              ? `Keigo အင်တာဗျူး ${scenarios.length} မျိုးလုံး ဖွင့်လှစ်ရန်`
              : `Unlock All ${scenarios.length} Keigo Interview Drills`}
          </h3>
          <p className="font-my-body text-sm text-[#A1A6B4] max-w-md mx-auto">
            {isMy
              ? `Caregiving၊ Food Service နှင့် ဂျပန်အလုပ်ရှင်အင်တာဗျူး ${scenarios.length} မျိုးလုံးကို AI Keigo အမှတ်ပေးစနစ်ဖြင့် လေ့ကျင့်နိုင်ရန် Pro ဖွင့်လှစ်ပါ။`
              : `Upgrade with KBZPay to practice all ${scenarios.length} real hiring and workplace Keigo dialogues with AI politeness grading.`}
          </p>
          <button
            type="button"
            onClick={onRequireUpgrade}
            className="btn-tactile btn-vermilion px-6 min-h-[52px] rounded-2xl text-sm font-bold cursor-pointer"
          >
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'KBZPay ဖြင့် Pro ဖွင့်မည်' : 'Unlock Pro via KBZPay'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Calm Situation Note */}
          <p className="font-my-body text-sm text-[#A1A6B4] px-1">{current.context_my}</p>

          {/* Chat-Style Japanese Interviewer Speech Bubble */}
          <div className="rounded-[24px] rounded-tl-md bg-[#1B1E27] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#132A23] text-[#23B98E] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <div className="font-jp text-xs font-bold text-[#23B98E] truncate">
                    {current.interviewer_role_ja}
                  </div>
                  <div className="font-my-body text-[11px] text-[#A1A6B4] truncate">
                    {current.interviewer_role_my}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => speakJapanese(current.prompt_ja, 0.92)}
                  className="w-10 h-10 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#E6AE4C] flex items-center justify-center cursor-pointer transition"
                  aria-label={isMy ? 'မေးခွန်းနားထောင်' : 'Play Japanese prompt'}
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => speakJapanese(current.prompt_ja, 0.72)}
                  className="h-9 px-2.5 rounded-full bg-[#0D0F14] text-xs font-bold font-latin text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer transition"
                >
                  0.7x
                </button>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="font-jp text-[19px] sm:text-[20px] font-bold text-[#F5F2EC] leading-relaxed">
                {current.prompt_ja}
              </p>
              <p className="font-jp text-xs text-[#E6AE4C]">{current.prompt_reading}</p>
              <p className="font-my-body text-sm text-[#A1A6B4] pt-0.5">{current.prompt_my}</p>
            </div>
          </div>

          {/* Thumb-First Microphone & Response Composer */}
          <div className="rounded-[24px] bg-[#1B1E27] p-5 space-y-4">
            {/* Centered 64px Pulsing Microphone Button */}
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="relative flex items-center justify-center">
                {listening && (
                  <span className="absolute inset-0 rounded-full bg-[#E05263]/35 animate-ping" />
                )}
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={listening ? 'Stop recording' : 'Speak Japanese'}
                  className={`relative btn-tactile btn-vermilion w-16 h-16 rounded-full flex items-center justify-center cursor-pointer ${
                    listening ? 'ring-4 ring-[#E05263]/40' : ''
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-6 h-6" strokeWidth={2.2} />
                  ) : (
                    <Mic className="w-6 h-6" strokeWidth={2.2} />
                  )}
                </button>
              </div>
              <span
                className={`text-xs font-semibold ${
                  listening ? 'text-[#E05263]' : 'text-[#A1A6B4]'
                } ${isMy ? 'font-my-body' : ''}`}
              >
                {listening
                  ? isMy
                    ? 'ဂျပန်စကား နားထောင်နေပါသည် — ရပ်ရန် ထပ်နှိပ်ပါ'
                    : 'Listening in Japanese — tap to stop'
                  : isMy
                    ? 'မိုက်ခရိုဖုန်းနှိပ်၍ ဂျပန်လိုပြောပါ သို့မဟုတ် အောက်တွင်ရိုက်ပါ'
                    : 'Tap mic to speak Japanese or use phrase chips below'}
              </span>
            </div>

            {voiceErr && (
              <p className="text-xs text-[#FF8F8C] text-center font-my-body">{voiceErr}</p>
            )}

            {/* Tappable Polite Keigo Starter Phrase Chips */}
            <div className="space-y-2">
              <div className={`text-xs font-semibold text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? 'အသုံးဝင်သော ယဉ်ကျေး Keigo စကားစုများ (နှိပ်၍ထည့်ပါ)' : 'Tap polite Keigo phrases to insert'}
              </div>
              <div className="flex flex-wrap gap-2">
                {starterChips.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => insertChip(phrase)}
                    className="px-3.5 py-2 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-jp font-semibold text-[#F5F2EC] cursor-pointer transition active:translate-y-0.5"
                  >
                    + {phrase}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Sunken Response Textarea */}
            <textarea
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="例：はい、承知いたしました。ただいま確認いたします。"
              className="w-full p-4 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] font-jp text-sm focus:border-[#23B98E] focus:outline-none transition"
            />

            {/* Primary Grade CTA */}
            <button
              type="button"
              disabled={grading || !answer.trim()}
              onClick={handleGrade}
              className={`btn-tactile w-full min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition ${
                answer.trim()
                  ? 'btn-jade'
                  : 'bg-[#242836] text-[#6E6C67] cursor-not-allowed'
              }`}
            >
              {grading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" strokeWidth={2.2} />
              )}
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'Keigo အမှတ်စစ်ဆေးမည်' : 'Grade My Keigo'}
              </span>
            </button>
          </div>

          {/* Instant AI Feedback Card */}
          {grade && (
            <div
              className={`rounded-[24px] p-5 space-y-3.5 ${
                grade.score >= 65
                  ? 'bg-[#132A23] border-t-2 border-[#28C295]'
                  : 'bg-[#2D151B] border-t-2 border-[#E5534B]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className={`w-5 h-5 ${
                      grade.score >= 65 ? 'text-[#28C295]' : 'text-[#E6AE4C]'
                    }`}
                    strokeWidth={2.2}
                  />
                  <span className="text-base font-bold text-[#F5F2EC]">{grade.level}</span>
                </div>
                <span
                  className={`text-2xl font-extrabold font-latin ${
                    grade.score >= 75
                      ? 'text-[#28C295]'
                      : grade.score >= 65
                        ? 'text-[#E6AE4C]'
                        : 'text-[#FF8F8C]'
                  }`}
                >
                  {grade.score}/100
                </span>
              </div>

              <p className="font-my-body text-sm text-[#F5F2EC]">{grade.politeness_my}</p>
              <p className="font-my-body text-xs text-[#E6AE4C]">{grade.tip_my}</p>

              {grade.matched_markers.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {grade.matched_markers.map((m, mi) => (
                    <span
                      key={mi}
                      className="px-3 py-1 rounded-full bg-[#12141A]/60 text-[#28C295] font-jp text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                      {m}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Model Answer & Common Mistake */}
          <div className="rounded-[24px] bg-[#1B1E27] overflow-hidden">
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowModel((m) => !m);
              }}
              className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/60 transition"
            >
              <span
                className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}
              >
                {isMy ? 'စံပြ Keigo အဖြေနှင့် သတိပြုရန်အချက်' : 'Model Answer & Common Mistake'}
              </span>
              {showModel ? (
                <ChevronUp className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
              )}
            </button>

            {showModel && (
              <div className="px-5 pb-5 space-y-4">
                <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#23B98E]">
                      {isMy ? 'ဂျပန်လုပ်ငန်းခွင် စံပြအဖြေ' : 'Model Polite Reply'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakJapanese(current.model_answer_ja, 0.9)}
                        className="px-3 py-1.5 rounded-full bg-[#242836] text-xs font-semibold text-[#F5F2EC] flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#23B98E]" strokeWidth={2.2} />
                        <span>Normal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakJapanese(current.model_answer_ja, 0.7)}
                        className="px-2.5 py-1.5 rounded-full bg-[#1B1E27] text-xs font-bold font-latin text-[#A1A6B4] cursor-pointer"
                      >
                        0.7x
                      </button>
                    </div>
                  </div>
                  <p className="font-jp text-base font-bold text-[#F5F2EC] leading-relaxed">
                    {current.model_answer_ja}
                  </p>
                  <p className="font-jp text-xs text-[#E6AE4C]">{current.model_answer_reading}</p>
                  <p className="font-my-body text-sm text-[#A1A6B4]">{current.model_answer_my}</p>
                </div>

                <div className="rounded-2xl bg-[#2D151B]/70 p-4 flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-4 h-4 text-[#E5534B] shrink-0 mt-1"
                    strokeWidth={2.2}
                  />
                  <p className="font-my-body text-xs text-[#F5F2EC]">
                    <strong className="text-[#FF8F8C]">
                      {isMy ? 'သတိပြုရန်အချက် - ' : 'Common Mistake: '}
                    </strong>
                    {current.common_mistake_my}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
