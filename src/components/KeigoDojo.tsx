import React, { useState } from 'react';
import { Mic, MicOff, Volume2, Send, Lock, CheckCircle2, AlertTriangle, Sparkles, Loader2 } from 'lucide-react';
import type { KeigoScenario } from '../data/keigoScenarios';
import { speakJapanese, startJapaneseRecognition, supportsJapaneseRecognition } from '../lib/speech';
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

export const KeigoDojo: React.FC<KeigoDojoProps> = ({
  scenarios,
  lang,
  student,
  onRequireUpgrade,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  const [selectedId, setSelectedId] = useState(scenarios[0]?.id || '');
  const [answer, setAnswer] = useState('');
  const [listening, setListening] = useState(false);
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  const [voiceErr, setVoiceErr] = useState('');
  const [showModel, setShowModel] = useState(false);
  const [grading, setGrading] = useState(false);
  const [grade, setGrade] = useState<KeigoGradeResult | null>(null);

  const current = scenarios.find((s) => s.id === selectedId) || scenarios[0];
  const locked = current && !current.isFree && !isPro;

  function selectScenario(sc: KeigoScenario) {
    setSelectedId(sc.id);
    setAnswer('');
    setGrade(null);
    setShowModel(false);
    setVoiceErr('');
  }

  function toggleVoice() {
    if (listening && stopFn) {
      stopFn();
      setListening(false);
      return;
    }
    setVoiceErr('');
    setListening(true);
    const stop = startJapaneseRecognition(
      (txt) => setAnswer((prev) => (prev ? `${prev} ${txt}` : txt)),
      () => setListening(false),
      (err) => setVoiceErr(err)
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
      // ignore
    } finally {
      setGrading(false);
    }
  }

  if (!current) return null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#EAB354] mb-1">AI Japanese Keigo Interview Coach</p>
        <h2 className={isMy ? 'font-my-display text-2xl sm:text-3xl font-bold text-white' : 'text-2xl sm:text-3xl font-bold text-white'}>
          {isMy ? 'ဂျပန် SSW အင်တာဗျူး နှင့် Keigo လေ့ကျင့်ခန်း' : 'SSW Hiring & Workplace Keigo Dojo'}
        </h2>
      </div>

      {/* Scenario Selector Strip */}
      <div className="flex gap-2.5 overflow-x-auto pb-2 -mx-1 px-1">
        {scenarios.map((sc, i) => {
          const isLock = !sc.isFree && !isPro;
          const active = sc.id === current.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => selectScenario(sc)}
              className={`shrink-0 w-56 text-left p-3.5 rounded-xl border transition cursor-pointer ${
                active
                  ? 'bg-[#151F35] border-[#E64860] text-white'
                  : 'bg-[#0E1525] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#EAB354] font-semibold">Drill {i + 1} / {sc.difficulty}</span>
                {isLock && <Lock className="w-3.5 h-3.5 text-slate-400" />}
              </div>
              <div className={`text-xs font-bold line-clamp-2 ${isMy ? 'font-my-heading' : ''}`}>
                {isMy ? sc.title_my : sc.title_en}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Scenario Stage */}
      {locked ? (
        <div className="desk-card rounded-2xl p-6 text-center space-y-4">
          <Lock className="w-8 h-8 text-[#EAB354] mx-auto" />
          <h3 className={isMy ? 'font-my-heading text-lg font-bold text-white' : 'text-lg font-bold text-white'}>
            {isMy ? 'ဤ Keigo အင်တာဗျူးလေ့ကျင့်ခန်းသည် Pro အကောင့်အတွက် ဖြစ်ပါသည်' : 'Unlock All 12 SSW Keigo Interview Drills'}
          </h3>
          <p className="font-my-body text-sm text-slate-300 max-w-md mx-auto">
            {isMy
              ? 'ဂျပန် Caregiving, Food Service နှင့် အလုပ်ရှင်အင်တာဗျူး ၁၂ မျိုးလုံးကို AI Keigo အမှတ်ပေးစနစ်ဖြင့် လေ့ကျင့်နိုင်ရန် Pro ဖွင့်လှစ်ပါ။'
              : 'Upgrade with KBZPay to access all 12 real Japan hiring and workplace Keigo drills with AI politeness scoring.'}
          </p>
          <button
            type="button"
            onClick={onRequireUpgrade}
            className="px-6 py-3 rounded-xl bg-[#E64860] hover:bg-[#d63d54] text-white text-sm font-semibold cursor-pointer"
          >
            {isMy ? 'KBZPay ဖြင့် Pro ဖွင့်မည်' : 'Unlock Pro via KBZPay'}
          </button>
        </div>
      ) : (
        <div className="desk-card rounded-2xl p-5 sm:p-6 space-y-5">
          {/* Context & Interviewer Prompt */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#22C59B] px-2.5 py-1 rounded-md bg-[#22C59B]/10 border border-[#22C59B]/25">
                {current.interviewer_role_ja} ({current.interviewer_role_my})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakJapanese(current.prompt_ja, 0.92)}
                  className="px-3 py-1.5 rounded-lg bg-[#151F35] border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#EAB354]" />
                  <span>{isMy ? 'မေးခွန်းနားထောင်' : 'Play Prompt'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => speakJapanese(current.prompt_ja, 0.72)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-300 cursor-pointer"
                >
                  0.7x
                </button>
              </div>
            </div>

            <p className="font-my-body text-xs text-slate-400">{current.context_my}</p>

            <div className="p-4 rounded-xl bg-[#070B14] border border-slate-800 space-y-1.5">
              <p className="font-jp text-base sm:text-lg font-bold text-white">{current.prompt_ja}</p>
              <p className="font-jp text-xs text-[#EAB354]">{current.prompt_reading}</p>
              <p className="font-my-body text-sm text-slate-300 pt-1">{current.prompt_my}</p>
            </div>
          </div>

          {/* Student Response Area */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                {isMy ? 'သင်၏ ဂျပန် Keigo အဖြေ (အသံဖြင့်ပြောပါ သို့မဟုတ် စာရိုက်ပါ)' : 'Your Japanese Keigo Response (Speak or Type)'}
              </label>
              {supportsJapaneseRecognition() && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                    listening
                      ? 'bg-[#E64860] text-white'
                      : 'bg-[#151F35] border border-slate-700 text-slate-200 hover:border-[#E64860]'
                  }`}
                >
                  {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#E64860]" />}
                  <span>{listening ? (isMy ? 'ရပ်မည်' : 'Stop Mic') : (isMy ? 'ဂျပန်အသံဖြင့်ဖြေမည်' : 'Speak Japanese')}</span>
                </button>
              )}
            </div>

            <textarea
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="例：はい、承知いたしました。ただいま確認いたします。"
              className="w-full p-3.5 rounded-xl bg-[#070B14] border border-slate-700/80 text-white font-jp text-sm focus:border-[#E64860] focus:outline-none"
            />
            {voiceErr && <p className="text-xs text-[#ff8fa0]">{voiceErr}</p>}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={grading || !answer.trim()}
                onClick={handleGrade}
                className="px-5 py-3 rounded-xl bg-[#E64860] hover:bg-[#d63d54] disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                {grading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isMy ? 'AI ဖြင့် Keigo အမှတ်စစ်မည်' : 'Grade My Keigo'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowModel((m) => !m)}
                className="px-4 py-3 rounded-xl bg-[#151F35] border border-slate-700 text-slate-200 text-sm font-semibold cursor-pointer"
              >
                {showModel ? (isMy ? 'စံပြအဖြေ ပိတ်မည်' : 'Hide Model Answer') : (isMy ? 'စံပြ Keigo အဖြေကြည့်မည်' : 'Show Model Answer')}
              </button>
            </div>
          </div>

          {/* AI Grade Result */}
          {grade && (
            <div className="rounded-xl bg-[#08121E] border border-[#22C59B]/35 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#22C59B]" />
                  <span className="text-sm font-bold text-white">{grade.level}</span>
                </div>
                <span className={`text-xl font-extrabold font-latin ${grade.score >= 75 ? 'text-[#22C59B]' : 'text-[#EAB354]'}`}>
                  {grade.score}/100
                </span>
              </div>
              <p className="font-my-body text-sm text-slate-200">{grade.politeness_my}</p>
              <p className="font-my-body text-xs text-[#EAB354]">{grade.tip_my}</p>
              {grade.matched_markers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {grade.matched_markers.map((m, mi) => (
                    <span key={mi} className="px-2.5 py-1 rounded-md bg-[#22C59B]/15 border border-[#22C59B]/35 text-[#22C59B] font-jp text-xs flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {m}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Model Answer + Common Myanmar Mistake */}
          {showModel && (
            <div className="rounded-xl bg-[#070B14] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#22C59B]">
                  {isMy ? 'ဂျပန်လုပ်ငန်းခွင် စံပြ Keigo အဖြေ' : 'Model Polite Japanese Answer'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => speakJapanese(current.model_answer_ja, 0.9)}
                    className="px-2.5 py-1 rounded-lg bg-[#151F35] text-xs text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#22C59B]" /> Normal
                  </button>
                  <button
                    type="button"
                    onClick={() => speakJapanese(current.model_answer_ja, 0.7)}
                    className="px-2.5 py-1 rounded-lg bg-[#151F35] text-xs text-slate-300 cursor-pointer"
                  >
                    0.7x Slow
                  </button>
                </div>
              </div>
              <p className="font-jp text-base font-bold text-white">{current.model_answer_ja}</p>
              <p className="font-jp text-xs text-[#EAB354]">{current.model_answer_reading}</p>
              <p className="font-my-body text-sm text-slate-300">{current.model_answer_my}</p>

              <div className="pt-2 border-t border-slate-800 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#E64860] shrink-0 mt-1" />
                <p className="font-my-body text-xs text-slate-300">
                  <strong className="text-[#ff8fa0]">{isMy ? 'မြန်မာကျောင်းသားများ မှားလေ့ရှိသောအချက် - ' : 'Common Mistake: '}</strong>
                  {current.common_mistake_my}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
