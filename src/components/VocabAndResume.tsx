import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, CheckCircle2, RotateCw, Lock, Printer, FileText, BookMarked, Sparkles } from 'lucide-react';
import type { VocabCard } from '../data/vocabDeck';
import { speakJapanese } from '../lib/speech';
import type { StudentProfile } from '../lib/api';

interface VocabAndResumeProps {
  cards: VocabCard[];
  lang: 'my' | 'en';
  student: StudentProfile | null;
  initialSubTab?: 'vocab' | 'resume';
  onSubTabChange?: (subTab: 'vocab' | 'resume') => void;
  onRequireUpgrade: () => void;
  onGameEvent?: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
}

const MOTIVATION_TEMPLATES = {
  kaigo: {
    label: 'Kaigo Nursing Care (介護)',
    ja: '私はミャンマーで高齢者の方のお世話をした経験があり、日本の高い介護技術と相手を尊重する心を学びたいと考えております。特定技能（介護）として、利用者様が毎日安心して笑顔で過ごせるよう、丁寧な声かけと安全な介助に努めてまいります。',
    my: 'မြန်မာနိုင်ငံတွင် သက်ကြီးရွယ်အိုပြုစုစောင့်ရှောက်ခဲ့သော အတွေ့အကြုံရှိပြီး ဂျပန်နိုင်ငံ၏ အဆင့်မြင့် Kaigo နည်းစနစ်နှင့် လေးစားမှုစိတ်ဓာတ်ကို လေ့လာလိုပါသည်။ အသုံးပြုသူများ နေ့စဉ်စိတ်ချမ်းသာစွာ နေထိုင်နိုင်ရန် ဂရုတစိုက် ပြုစုဆောင်ရွက်သွားပါမည်။',
  },
  food: {
    label: 'Food Service (外食業)',
    ja: '日本の清潔な衛生管理（HACCP）と心のこもったおもてなしに深く感銘を受けました。特定技能（外食業）として、安全な調理作業と丁寧な接客を徹底し、お客様に喜んでいただける店舗づくりに貢献したいと考えております。',
    my: 'ဂျပန်နိုင်ငံ၏ HACCP သန့်ရှင်းရေးစနစ်နှင့် စေတနာပါသော ဧည့်ဝတ်ပြုမှုကို လေးစားမိပါသည်။ Food Service ဝန်ထမ်းအဖြစ် ဘေးကင်းသောချက်ပြုတ်မှုနှင့် ယဉ်ကျေးသောဝန်ဆောင်မှုဖြင့် ဆိုင်တိုးတက်အောင် ကြိုးစားဆောင်ရွက်သွားပါမည်။',
  },
  mfg: {
    label: 'Food Manufacturing (飲食料品製造)',
    ja: '日本の食品製造現場における徹底した品質管理と5S活動に強い関心を持っております。決められた衛生ルールと安全手順を正確に守り、安心・安全な食品を届けるチームの一員として責任を持って働きたいです。',
    my: 'ဂျပန်အစားအသောက်စက်ရုံများ၏ တိကျသောအရည်အသွေးထိန်းသိမ်းမှုနှင့် 5S စနစ်ကို စိတ်ဝင်စားပါသည်။ စည်းကမ်းနှင့် ဘေးကင်းရေးလမ်းညွှန်များကို တိကျစွာလိုက်နာပြီး တာဝန်ကျေပွန်စွာ ထမ်းဆောင်သွားပါမည်။',
  },
};

export const VocabAndResume: React.FC<VocabAndResumeProps> = ({
  cards,
  lang,
  student,
  initialSubTab,
  onSubTabChange,
  onRequireUpgrade,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  const [subTab, setSubTab] = useState<'vocab' | 'resume'>(initialSubTab || 'vocab');
  const [sector, setSector] = useState<'all' | 'kaigo' | 'food_service' | 'food_mfg' | 'jft_hospitality'>('all');
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [known, setKnown] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('kp_known_vocab') || '{}');
    } catch {
      return {};
    }
  });
  const awardedVocabRef = useRef<Set<string>>(
    new Set(Object.keys(known).filter((k) => Boolean(known[k]))),
  );

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  function switchSubTab(nextTab: 'vocab' | 'resume') {
    setSubTab(nextTab);
    onSubTabChange?.(nextTab);
  }

  // JIS Rirekisho state
  const [fullName, setFullName] = useState(student?.name || 'MAY THET KHINE');
  const [katakana, setKatakana] = useState('メイ テッ カイン');
  const [dob, setDob] = useState('2003-05-14');
  const [gender, setGender] = useState('女 (Female)');
  const [phone, setPhone] = useState(student?.phone || '09-790-123-456');
  const [email, setEmail] = useState('applicant@example.com');
  const [address, setAddress] = useState('Yangon, Myanmar');
  const [education, setEducation] = useState('2020年 3月  Basic Education High School (Yangon) 卒業\n2025年 9月  Yangon Japanese Language School 修了');
  const [certs, setCerts] = useState('2025年 12月  JLPT N4 合格\n2026年 6月  介護技能評価試験 (SSW Kaigo Skills) 合格\n2026年 6月  介護日本語評価試験 (SSW Kaigo Japanese) 合格');
  const [motivation, setMotivation] = useState(MOTIVATION_TEMPLATES.kaigo.ja);

  const filtered = useMemo(() => {
    const list = sector === 'all' ? cards : cards.filter((c) => c.sector === sector);
    return isPro ? list : list.slice(0, 30);
  }, [cards, sector, isPro]);

  const totalMatching = sector === 'all' ? cards.length : cards.filter((c) => c.sector === sector).length;
  const knownCount = Object.values(known).filter(Boolean).length;

  function toggleKnown(id: string) {
    const nextVal = !known[id];
    const next = { ...known, [id]: nextVal };
    setKnown(next);
    localStorage.setItem('kp_known_vocab', JSON.stringify(next));

    if (nextVal && !awardedVocabRef.current.has(id)) {
      awardedVocabRef.current.add(id);
      onGameEvent?.('correct', 10, 'vocab');
    }
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#EAB354] mb-1">Offline Study &amp; Career Toolkit</p>
          <h2 className={isMy ? 'font-my-display text-2xl sm:text-3xl font-bold text-white' : 'text-2xl sm:text-3xl font-bold text-white'}>
            {subTab === 'vocab'
              ? isMy ? 'SSW လုပ်ငန်းခွင်သုံး ဝေါဟာရ Flashcards (၁၂၀)' : 'SSW Workplace Vocab Vault (120 Cards)'
              : isMy ? 'ဂျပန် JIS စံချိန်မီ ကိုယ်ရေးရာဇဝင် (履歴書) ဖန်တီးရန်' : 'Japanese JIS Standard Rirekisho Builder'}
          </h2>
        </div>

        <div className="inline-flex rounded-xl bg-[#0E1525] border border-slate-800 p-1 self-start no-print">
          <button
            type="button"
            onClick={() => switchSubTab('vocab')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              subTab === 'vocab' ? 'bg-[#E64860] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>{isMy ? 'ဝေါဟာရ (၁၂၀)' : 'Vocab (120)'}</span>
          </button>
          <button
            type="button"
            onClick={() => switchSubTab('resume')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              subTab === 'resume' ? 'bg-[#E64860] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isMy ? 'JIS ကိုယ်ရေးရာဇဝင်' : 'JIS Resume'}</span>
          </button>
        </div>
      </div>

      {/* ===== VOCAB FLASHCARD VAULT ===== */}
      {subTab === 'vocab' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all', label: isMy ? 'အားလုံး' : 'All' },
                { id: 'kaigo', label: 'Kaigo (介護)' },
                { id: 'food_service', label: 'Food Service' },
                { id: 'food_mfg', label: 'Food Mfg' },
                { id: 'jft_hospitality', label: 'JFT / Hotel' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSector(tab.id as typeof sector)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    sector === tab.id
                      ? 'bg-[#151F35] border-[#EAB354] text-[#EAB354]'
                      : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="text-xs text-[#22C59B] font-semibold">
              {isMy ? `မှတ်မိပြီး - ${knownCount} / ${cards.length}` : `Mastered: ${knownCount} / ${cards.length}`}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filtered.map((c) => {
              const isFlip = Boolean(flipped[c.id]);
              const isKnown = Boolean(known[c.id]);
              return (
                <div
                  key={c.id}
                  className={`desk-card rounded-2xl p-4 flex flex-col justify-between gap-3 transition ${
                    isKnown ? 'border-[#22C59B]/45' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">{c.sector.replace('_', ' ')}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakJapanese(c.kanji, 0.85)}
                        className="p-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-[#EAB354] hover:border-[#EAB354] cursor-pointer"
                        aria-label="Speak word"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleKnown(c.id)}
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          isKnown
                            ? 'bg-[#22C59B]/20 border-[#22C59B] text-[#22C59B]'
                            : 'bg-[#070B14] border-slate-800 text-slate-500 hover:text-white'
                        }`}
                        aria-label="Mark mastered"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div
                    onClick={() => setFlipped((f) => ({ ...f, [c.id]: !f[c.id] }))}
                    className="cursor-pointer space-y-1.5 min-h-[108px]"
                  >
                    <div className="font-jp text-2xl font-bold text-white">{c.kanji}</div>
                    <div className="font-jp text-xs text-[#EAB354]">{c.reading} ({c.romaji})</div>
                    <div className="font-my-heading text-sm font-semibold text-[#22C59B] pt-1">{c.my}</div>
                    <div className="text-xs text-slate-400">{c.en}</div>
                    {isFlip && (
                      <div className="mt-2 pt-2 border-t border-slate-800 space-y-1">
                        <p className="font-jp text-xs text-white">{c.example_ja}</p>
                        <p className="font-my-body text-xs text-slate-300">{c.example_my}</p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setFlipped((f) => ({ ...f, [c.id]: !f[c.id] }))}
                    className="w-full py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-[11px] text-slate-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>{isFlip ? (isMy ? 'ဥပမာဝါကျ ပိတ်ရန်' : 'Hide Example') : (isMy ? 'ဥပမာဝါကျ ကြည့်ရန်' : 'Show Example')}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {!isPro && totalMatching > filtered.length && (
            <div className="rounded-2xl border border-[#E64860]/35 bg-[#150E19] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-[#E64860] shrink-0" />
                <p className="font-my-body text-sm text-slate-200">
                  {isMy
                    ? `ကျန်ရှိသော ဝေါဟာရကတ် ${totalMatching - filtered.length} ခုလုံးကို Offline ဖြင့် လေ့ကျင့်ရန် Pro အကောင့် ဖွင့်လှစ်ပါ။`
                    : `Unlock the remaining ${totalMatching - filtered.length} specialized SSW flashcards with Pro.`}
                </p>
              </div>
              <button
                type="button"
                onClick={onRequireUpgrade}
                className="shrink-0 px-5 py-2.5 rounded-xl bg-[#E64860] text-white text-xs font-bold cursor-pointer"
              >
                {isMy ? 'KBZPay ဖြင့် ဖွင့်မည်' : 'Unlock via KBZPay'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ===== JIS RIREKISHO BUILDER ===== */}
      {subTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Input Form (Hidden during Print) */}
          <div className="lg:col-span-5 desk-card rounded-2xl p-5 space-y-4 no-print">
            <h3 className="font-my-heading text-base font-bold text-white">
              {isMy ? '၁။ သင်၏အချက်အလက်များ ဖြည့်သွင်းပါ' : '1. Enter Your Details'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">{isMy ? 'အမည် (အင်္ဂလိပ်)' : 'Full Name (Romaji)'}</label>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">フリガナ (Katakana)</label>
                <input value={katakana} onChange={(e) => setKatakana(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white font-jp text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">{isMy ? 'မွေးသက္ကရာဇ်' : 'Date of Birth'}</label>
                <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">{isMy ? 'ကျား / မ' : 'Gender'}</label>
                <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm">
                  <option value="女 (Female)">女 (Female)</option>
                  <option value="男 (Male)">男 (Male)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">{isMy ? 'ဖုန်းနံပါတ်' : 'Phone'}</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Email</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">{isMy ? 'လိပ်စာ' : 'Current Address'}</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">学歴・職歴 ({isMy ? 'ပညာအရည်အချင်း နှင့် အလုပ်အတွေ့အကြုံ' : 'Education & Work'})</label>
              <textarea rows={3} value={education} onChange={(e) => setEducation(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white font-jp text-xs" />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">免許・資格 ({isMy ? 'အောင်မြင်ထားသော JLPT / JFT / SSW လက်မှတ်များ' : 'Certificates'})</label>
              <textarea rows={3} value={certs} onChange={(e) => setCerts(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white font-jp text-xs" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#EAB354]" />
                  <span>志望動機 ({isMy ? 'ဂျပန်စံပြအလုပ်လျှောက်ရည်ရွယ်ချက်' : 'Motivation'})</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(MOTIVATION_TEMPLATES).map(([k, tpl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMotivation(tpl.ja)}
                    className="px-2.5 py-1 rounded-lg bg-[#151F35] border border-slate-700 text-[11px] text-slate-200 hover:border-[#EAB354] cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <textarea rows={4} value={motivation} onChange={(e) => setMotivation(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white font-jp text-xs" />
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-3.5 rounded-xl bg-[#22C59B] hover:bg-[#1cb38c] text-[#070B14] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{isMy ? 'JIS ကိုယ်ရေးရာဇဝင် PDF ထုတ်ယူမည် (Print / Save PDF)' : 'Export / Print JIS Rirekisho PDF'}</span>
            </button>
          </div>

          {/* Authentic JIS Rirekisho Preview Sheet */}
          <div className="lg:col-span-7">
            <div className="print-only-sheet rounded-2xl bg-[#101829] border border-slate-700/80 p-5 sm:p-7 space-y-5 font-jp text-slate-100">
              <div className="flex items-end justify-between border-b-2 border-slate-600 pb-3">
                <div>
                  <h3 className="text-2xl font-bold tracking-[0.35em]">履 歴 書</h3>
                  <p className="text-[11px] text-slate-400 font-latin">Japanese Industrial Standards (JIS) SSW Format</p>
                </div>
                <span className="text-xs text-slate-400">{new Date().toISOString().slice(0, 10)} 現在</span>
              </div>

              <div className="grid grid-cols-12 gap-3 border border-slate-700 rounded-lg p-3.5 bg-[#090F1D]">
                <div className="col-span-8 space-y-2">
                  <div className="border-b border-slate-800 pb-1">
                    <span className="text-[10px] text-slate-400 block">フリガナ</span>
                    <span className="text-xs text-[#EAB354]">{katakana}</span>
                  </div>
                  <div className="border-b border-slate-800 pb-1.5">
                    <span className="text-[10px] text-slate-400 block">氏 名</span>
                    <span className="text-lg font-bold">{fullName}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">生年月日</span>
                      <span>{dob}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">性別</span>
                      <span>{gender}</span>
                    </div>
                  </div>
                </div>
                <div className="col-span-4 border border-dashed border-slate-600 rounded flex items-center justify-center text-center p-2 text-[10px] text-slate-400">
                  証明写真<br />30mm x 40mm
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs border border-slate-700 rounded-lg p-3.5 bg-[#090F1D]">
                <div><span className="text-slate-400">現住所: </span>{address}</div>
                <div><span className="text-slate-400">電話: </span>{phone}</div>
                <div className="sm:col-span-2"><span className="text-slate-400">Email: </span>{email}</div>
              </div>

              <div className="border border-slate-700 rounded-lg p-3.5 bg-[#090F1D] space-y-1.5">
                <div className="text-xs font-bold text-[#EAB354] border-b border-slate-800 pb-1">学歴・職歴 (Education &amp; Experience)</div>
                <pre className="whitespace-pre-wrap text-xs font-jp leading-relaxed text-slate-200">{education}</pre>
              </div>

              <div className="border border-slate-700 rounded-lg p-3.5 bg-[#090F1D] space-y-1.5">
                <div className="text-xs font-bold text-[#EAB354] border-b border-slate-800 pb-1">免許・資格 (Licenses &amp; SSW Exams)</div>
                <pre className="whitespace-pre-wrap text-xs font-jp leading-relaxed text-slate-200">{certs}</pre>
              </div>

              <div className="border border-slate-700 rounded-lg p-3.5 bg-[#090F1D] space-y-1.5">
                <div className="text-xs font-bold text-[#EAB354] border-b border-slate-800 pb-1">志望動機・自己PR (Motivation)</div>
                <p className="text-xs leading-relaxed text-slate-200">{motivation}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
