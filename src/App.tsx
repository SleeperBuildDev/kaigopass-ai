import React, { useEffect, useMemo, useState } from 'react';
import {
  Home,
  ClipboardCheck,
  Mic,
  BookOpen,
  CreditCard,
  Download,
  User,
  Volume2,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  WifiOff,
  Smartphone,
  Award,
  LogOut,
} from 'lucide-react';
import { KAIGO_QUESTIONS, type SSWQuestion } from './data/questionsKaigo';
import { SECTOR_QUESTIONS } from './data/questionsSectors';
import { KEIGO_SCENARIOS } from './data/keigoScenarios';
import { VOCAB_DECK } from './data/vocabDeck';
import {
  FALLBACK_SETTINGS,
  fetchBootstrap,
  refreshStudentMe,
  type AppSettings,
  type ExamAttemptRecord,
  type PaymentRecord,
  type StudentProfile,
} from './lib/api';
import { speakJapanese } from './lib/speech';
import { InstallSheet } from './components/InstallSheet';
import { AuthModal } from './components/AuthModal';
import { ExamSimulator } from './components/ExamSimulator';
import { KeigoDojo } from './components/KeigoDojo';
import { VocabAndResume } from './components/VocabAndResume';
import { KpayUpgrade } from './components/KpayUpgrade';

type NavTab = 'home' | 'exam' | 'keigo' | 'vocab' | 'pro';

export default function App() {
  const [lang, setLang] = useState<'my' | 'en'>(() => (localStorage.getItem('kp_lang') as 'my' | 'en') || 'my');
  const [tab, setTab] = useState<NavTab>('home');
  const [examInitSector, setExamInitSector] = useState<string>('diagnostic');

  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [customQs, setCustomQs] = useState<SSWQuestion[]>([]);

  const [student, setStudent] = useState<StudentProfile | null>(() => {
    try {
      const raw = localStorage.getItem('kp_student');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [studentToken, setStudentToken] = useState<string>(() => localStorage.getItem('kp_student_token') || '');
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const [installOpen, setInstallOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);

  // Interactive Hero Sample Prometric Question state
  const [sampleChoice, setSampleChoice] = useState<number | null>(null);

  const isMy = lang === 'my';

  const allQuestions = useMemo<SSWQuestion[]>(() => {
    return [...KAIGO_QUESTIONS, ...SECTOR_QUESTIONS, ...customQs];
  }, [customQs]);

  const heroSampleQ = KAIGO_QUESTIONS[0];

  useEffect(() => {
    localStorage.setItem('kp_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    // Register offline PWA Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    fetchBootstrap().then((data) => {
      if (data?.settings) setSettings(data.settings);
      if (Array.isArray(data?.custom_questions)) {
        setCustomQs(data.custom_questions as SSWQuestion[]);
      }
    });
  }, []);

  useEffect(() => {
    if (student?.phone && studentToken) {
      syncStudentProfile(student.phone, studentToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function syncStudentProfile(phone: string, token: string) {
    try {
      const res = await refreshStudentMe(phone, token);
      if (res.ok && res.student) {
        setStudent(res.student);
        localStorage.setItem('kp_student', JSON.stringify(res.student));
        if (res.attempts) setAttempts(res.attempts);
        if (res.payments) setPayments(res.payments);
      }
    } catch {
      // keep cached student offline
    }
  }

  function handleAuthSuccess(data: {
    token: string;
    student: StudentProfile;
    attempts?: ExamAttemptRecord[];
    payments?: PaymentRecord[];
  }) {
    setStudentToken(data.token);
    setStudent(data.student);
    localStorage.setItem('kp_student_token', data.token);
    localStorage.setItem('kp_student', JSON.stringify(data.student));
    if (data.attempts) setAttempts(data.attempts);
    if (data.payments) setPayments(data.payments);
  }

  function handleLogout() {
    setStudent(null);
    setStudentToken('');
    setAttempts([]);
    setPayments([]);
    localStorage.removeItem('kp_student');
    localStorage.removeItem('kp_student_token');
  }

  async function triggerAndroidInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    setDeferredPrompt(null);
    setInstallOpen(false);
  }

  function openExamTrack(sectorId: string) {
    setExamInitSector(sectorId);
    setTab('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const navItems: { id: NavTab; icon: React.ComponentType<{ className?: string }>; my: string; en: string }[] = [
    { id: 'home', icon: Home, my: 'ပင်မ', en: 'Home' },
    { id: 'exam', icon: ClipboardCheck, my: 'CBT စာမေးပွဲ', en: 'Exams' },
    { id: 'keigo', icon: Mic, my: 'Keigo', en: 'Keigo' },
    { id: 'vocab', icon: BookOpen, my: 'ဝေါဟာရ', en: 'Study' },
    { id: 'pro', icon: CreditCard, my: 'KBZPay Pro', en: 'Pro' },
  ];

  return (
    <div className="min-h-screen studio-backdrop text-[#F2F5FA] pb-24 md:pb-12">
      {/* Top Quiet Architectural Header */}
      <header className="sticky top-0 z-40 glass-bar border-b border-slate-800/80 no-print">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTab('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img src="./icons/icon-192.png" alt="KaigoPass AI" className="w-9 h-9 rounded-lg border border-slate-700/80" />
            <div>
              <div className="font-latin font-extrabold text-sm sm:text-base tracking-tight text-white leading-none">
                KaigoPass AI
              </div>
              <div className="text-[10px] text-[#EAB354] font-medium mt-0.5">Japan SSW Exam Studio</div>
            </div>
          </button>

          {/* Desktop Center Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    active ? 'bg-[#151F35] text-white border border-slate-700' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#E64860]' : ''}`} />
                  <span className={isMy ? 'font-my-heading' : ''}>{isMy ? item.my : item.en}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'my' ? 'en' : 'my')}
              className="px-2.5 py-1.5 rounded-lg bg-[#0E1525] border border-slate-800 text-xs font-semibold text-slate-200 hover:border-slate-600 cursor-pointer"
            >
              {lang === 'my' ? 'EN' : 'မြန်မာ'}
            </button>

            <button
              type="button"
              onClick={() => setInstallOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-[#0E1525] border border-[#22C59B]/35 text-xs font-semibold text-[#22C59B] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isMy ? 'App ထည့်ရန်' : 'Install App'}</span>
            </button>

            {student ? (
              <button
                type="button"
                onClick={() => setTab('pro')}
                className="px-2.5 py-1.5 rounded-lg bg-[#151F35] border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <span className={`w-2 h-2 rounded-full ${student.is_pro ? 'bg-[#22C59B]' : 'bg-[#EAB354]'}`} />
                <span className="max-w-[76px] truncate">{student.name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#E64860] hover:bg-[#d63d54] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>{isMy ? 'ဝင်ရန်' : 'Sign In'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 pt-5 sm:pt-7">
        {/* Live Admin Announcement Strip */}
        {tab === 'home' && (settings.announcement_my || settings.announcement_en) && (
          <div className="mb-5 rounded-xl bg-[#0E1525] border border-[#EAB354]/25 px-4 py-2.5 flex items-center justify-between gap-3 no-print">
            <p className={`text-xs text-slate-200 ${isMy ? 'font-my-body' : ''}`}>
              {isMy ? settings.announcement_my : settings.announcement_en}
            </p>
            <button
              type="button"
              onClick={() => openExamTrack('diagnostic')}
              className="shrink-0 text-xs font-bold text-[#EAB354] hover:underline cursor-pointer"
            >
              {isMy ? 'စမ်းဖြေမည်' : 'Start Free'}
            </button>
          </div>
        )}

        {/* ===== HOME / LANDING + LIVE SAMPLE QUESTION ===== */}
        {tab === 'home' && (
          <div className="space-y-10">
            {/* Hero Section */}
            <section className="relative rounded-3xl overflow-hidden border border-slate-800/90 bg-[#0A101E]">
              <img
                src="./assets/hero-banner.webp"
                alt="Tokyo midnight study desk"
                className="absolute inset-0 w-full h-full object-cover opacity-40"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(100deg, rgba(7,11,20,0.96) 0%, rgba(7,11,20,0.84) 55%, rgba(7,11,20,0.52) 100%)',
                }}
              />

              <div className="relative z-10 p-5 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
                <div className="lg:col-span-7 space-y-4 sm:space-y-5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#22C59B]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Official MHLW &amp; OTAFF Syllabus Aligned (2026)</span>
                  </div>

                  <h1 className={isMy ? 'font-my-display text-[26px] sm:text-4xl lg:text-[40px] font-bold text-white py-0.5' : 'text-3xl sm:text-5xl font-extrabold text-white leading-tight'}>
                    {isMy
                      ? 'ဂျပန် SSW စာမေးပွဲနှင့် Keigo အင်တာဗျူးကို ဖုန်းထဲမှတစ်ဆင့် တစ်ကြိမ်တည်းအောင်မြင်အောင် လေ့ကျင့်ပါ'
                      : 'Pass Japan SSW Prometric Exams and Keigo Interviews on Your First Attempt'}
                  </h1>

                  <p className={`text-sm sm:text-base text-slate-300 max-w-xl ${isMy ? 'font-my-body' : ''}`}>
                    {isMy
                      ? 'Kaigo ကျွမ်းကျင်မှု၊ Kaigo ဂျပန်စာ၊ Food Service၊ Food Manufacturing နှင့် JFT-Basic မေးခွန်း ၁၂၀+ ကို မြန်မာဘာသာအသေးစိတ်ရှင်းလင်းချက်၊ ဂျပန်အသံထွက် နှင့် Offline စနစ်ဖြင့် Android နှင့် iPhone နှစ်မျိုးလုံးတွင် လေ့ကျင့်နိုင်ပါပြီ။'
                      : '120+ authentic Prometric-style SSW questions with deep Burmese explanations, AI Japanese Keigo voice coaching, 120 workplace flashcards, and JIS Rirekisho resume export — works offline on Android and iPhone.'}
                  </p>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openExamTrack('diagnostic')}
                      className="px-6 py-3.5 rounded-xl bg-[#E64860] hover:bg-[#d63d54] text-white font-bold text-sm transition cursor-pointer"
                    >
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {isMy ? '၁၅ မိနစ် အခမဲ့ Diagnostic ဖြေဆိုမည်' : 'Start Free 15-Min Diagnostic'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setInstallOpen(true)}
                      className="px-5 py-3.5 rounded-xl bg-[#151F35]/90 hover:bg-[#1e2d4b] border border-slate-700 text-white font-semibold text-sm flex items-center gap-2 transition cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-[#22C59B]" />
                      <span className={isMy ? 'font-my-heading' : ''}>
                        {isMy ? 'Android / iPhone App ထည့်သွင်းရန်' : 'Install on Android & iOS'}
                      </span>
                    </button>
                  </div>

                  {/* Trust Proof Metrics */}
                  <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800/90 max-w-lg">
                    <div>
                      <div className="text-xl sm:text-2xl font-extrabold font-latin text-white">{allQuestions.length}+</div>
                      <div className="text-[11px] text-slate-400 font-my-body">{isMy ? 'Prometric မေးခွန်း' : 'CBT Questions'}</div>
                    </div>
                    <div>
                      <div className="text-xl sm:text-2xl font-extrabold font-latin text-[#EAB354]">12</div>
                      <div className="text-[11px] text-slate-400 font-my-body">{isMy ? 'AI Keigo အင်တာဗျူး' : 'Keigo Drills'}</div>
                    </div>
                    <div>
                      <div className="text-xl sm:text-2xl font-extrabold font-latin text-[#22C59B]">Offline</div>
                      <div className="text-[11px] text-slate-400 font-my-body">{isMy ? 'မီးပျက်ချိန်သုံးနိုင်' : 'Blackout Ready'}</div>
                    </div>
                  </div>
                </div>

                {/* Live Interactive Real Prometric Question Preview (Kills Scam Paranoia on Contact!) */}
                {heroSampleQ && (
                  <div className="lg:col-span-5 rounded-2xl bg-[#0E1525]/95 border border-slate-700/70 p-5 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div>
                        <span className="text-[11px] font-bold text-[#EAB354] block">LIVE PROMETRIC SAMPLE</span>
                        <span className="text-xs text-slate-400">{heroSampleQ.category}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakJapanese(heroSampleQ.question_ja, 0.88)}
                        className="p-2 rounded-lg bg-[#151F35] border border-slate-700 text-[#EAB354] hover:border-[#EAB354] cursor-pointer"
                        aria-label="Listen Japanese question"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-jp text-sm sm:text-base font-bold text-white">{heroSampleQ.question_ja}</p>
                      <p className="font-my-body text-xs sm:text-sm text-slate-300">{heroSampleQ.question_my}</p>
                    </div>

                    <div className="space-y-2">
                      {heroSampleQ.options.map((opt, oi) => {
                        const picked = sampleChoice === oi;
                        const isRight = oi === heroSampleQ.correctIndex;
                        let style = 'bg-[#070B14] border-slate-800 hover:border-slate-600 text-slate-200';
                        if (sampleChoice !== null) {
                          if (isRight) style = 'bg-[#22C59B]/15 border-[#22C59B] text-white';
                          else if (picked) style = 'bg-[#E64860]/15 border-[#E64860] text-white';
                        }
                        return (
                          <button
                            key={oi}
                            type="button"
                            onClick={() => setSampleChoice(oi)}
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition cursor-pointer ${style}`}
                          >
                            <div>
                              <span className="font-jp font-semibold block">{opt.ja}</span>
                              <span className="font-my-body text-slate-400 block">{opt.my}</span>
                            </div>
                            {sampleChoice !== null && isRight && <CheckCircle2 className="w-4 h-4 text-[#22C59B] shrink-0" />}
                            {sampleChoice !== null && picked && !isRight && <XCircle className="w-4 h-4 text-[#E64860] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {sampleChoice !== null && (
                      <div className="p-3 rounded-xl bg-[#070B14] border border-[#EAB354]/35 space-y-1.5">
                        <div className="text-[11px] font-bold text-[#EAB354]">
                          {isMy ? 'မြန်မာဘာသာ ရှင်းလင်းချက်' : 'Burmese Explanation'}
                        </div>
                        <p className="font-my-body text-xs text-slate-200">{heroSampleQ.explanation_my}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 4 Core Study Modules */}
            <section className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-medium text-[#EAB354] mb-1">Complete SSW Toolkit</p>
                  <h2 className={isMy ? 'font-my-display text-xl sm:text-2xl font-bold text-white' : 'text-2xl font-bold text-white'}>
                    {isMy ? 'ဂျပန် SSW အောင်မြင်ရေးအတွက် လိုအပ်သမျှ တစ်နေရာတည်းတွင်' : 'Everything You Need to Pass SSW in One App'}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: ClipboardCheck,
                    accent: 'text-[#E64860]',
                    titleMy: 'Prometric CBT စာမေးပွဲ',
                    titleEn: 'Prometric CBT Simulator',
                    descMy: 'Kaigo၊ Food Service၊ Food Mfg နှင့် JFT မေးခွန်း ၁၂၀+ ကို အချိန်မှတ် ဖြေဆိုနိုင်သည်။',
                    descEn: '120+ timed Prometric questions across all 5 SSW sectors with Burmese breakdowns.',
                    action: () => setTab('exam'),
                  },
                  {
                    icon: Mic,
                    accent: 'text-[#22C59B]',
                    titleMy: 'AI Keigo အင်တာဗျူး',
                    titleEn: 'AI Keigo Voice Dojo',
                    descMy: 'ဂျပန်အသံထွက် နှေး/မြန် နားထောင်ပြီး ယဉ်ကျေးသော Keigo ဖြေဆိုမှုကို AI ဖြင့် အမှတ်စစ်ပါ။',
                    descEn: '12 real Japan hiring and caregiving dialogues with slow/normal JP audio and AI grading.',
                    action: () => setTab('keigo'),
                  },
                  {
                    icon: BookOpen,
                    accent: 'text-[#EAB354]',
                    titleMy: 'ဝေါဟာရ ၁၂၀ + JIS CV',
                    titleEn: '120 Vocab + JIS Resume',
                    descMy: 'လုပ်ငန်းခွင်သုံး Kanji Flashcards ၁၂၀ နှင့် ဂျပန်စံချိန်မီ 履歴書 PDF ချက်ချင်းထုတ်ယူပါ။',
                    descEn: 'Offline audio flashcards plus a print-ready Japanese JIS Rirekisho resume generator.',
                    action: () => setTab('vocab'),
                  },
                  {
                    icon: WifiOff,
                    accent: 'text-sky-400',
                    titleMy: 'Offline နှင့် KBZPay',
                    titleEn: 'Offline PWA + KBZPay',
                    descMy: 'မီးပျက်ချိန် Offline သုံးနိုင်ပြီး KBZPay ဖြင့် ၁၅ မိနစ်အတွင်း Pro ဖွင့်လှစ်နိုင်သည်။',
                    descEn: 'Works on Android & iOS during Yangon blackouts with instant KBZPay slip upgrade.',
                    action: () => setTab('pro'),
                  },
                ].map((card, i) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={card.action}
                      className="desk-card rounded-2xl p-5 text-left hover:border-slate-600 transition space-y-3 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#070B14] border border-slate-800 flex items-center justify-center">
                        <Icon className={`w-5 h-5 ${card.accent}`} />
                      </div>
                      <h3 className={isMy ? 'font-my-heading text-base font-bold text-white' : 'text-base font-bold text-white'}>
                        {isMy ? card.titleMy : card.titleEn}
                      </h3>
                      <p className={`text-xs text-slate-400 ${isMy ? 'font-my-body' : ''}`}>
                        {isMy ? card.descMy : card.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Student Account Dashboard Strip if Signed In */}
            {student && (
              <section className="desk-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#151F35] border border-slate-700 flex items-center justify-center">
                    <Award className={`w-5 h-5 ${student.is_pro ? 'text-[#22C59B]' : 'text-[#EAB354]'}`} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {student.name} ({student.phone})
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {isMy
                        ? `ဖြေဆိုပြီးစာမေးပွဲ - ${student.total_exams} | အမြင့်ဆုံးအမှတ် - ${student.best_score}% | အဆင့် - ${student.is_pro ? 'PRO' : 'FREE'}`
                        : `Exams taken: ${student.total_exams} | Best score: ${student.best_score}% | Plan: ${student.is_pro ? 'PRO' : 'FREE'}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {attempts.length > 0 && (
                    <span className="text-xs text-[#22C59B] font-semibold">
                      Latest: {attempts[0].score_pct}%
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-3.5 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-400 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isMy ? 'ထွက်ရန်' : 'Sign Out'}</span>
                  </button>
                </div>
              </section>
            )}

            {/* Compliance & Editorial Footer */}
            <footer className="border-t border-slate-800/80 pt-6 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                <span className="font-semibold text-slate-300">KaigoPass AI</span>
                <span className="ml-2 font-my-body">
                  {isMy
                    ? 'ဂျပန် SSW စာမေးပွဲနှင့် ဘာသာစကား လေ့ကျင့်ရေးဆော့ဖ်ဝဲ (အလုပ်အကိုင်ပွဲစားအေဂျင်စီ မဟုတ်ပါ)'
                    : 'Independent SSW Exam-Prep & Keigo Software (Not a recruitment broker)'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <a href="./admin.html" className="text-slate-500 hover:text-slate-300">
                  Admin Console
                </a>
                <button type="button" onClick={() => setInstallOpen(true)} className="text-[#22C59B] hover:underline cursor-pointer">
                  Install PWA
                </button>
              </div>
            </footer>
          </div>
        )}

        {/* ===== EXAM TAB ===== */}
        {tab === 'exam' && (
          <ExamSimulator
            questions={allQuestions}
            lang={lang}
            student={student}
            initialSector={examInitSector}
            onRequireUpgrade={() => setTab('pro')}
            onAttemptSaved={() => student && studentToken && syncStudentProfile(student.phone, studentToken)}
          />
        )}

        {/* ===== KEIGO DOJO TAB ===== */}
        {tab === 'keigo' && (
          <KeigoDojo
            scenarios={KEIGO_SCENARIOS}
            lang={lang}
            student={student}
            onRequireUpgrade={() => setTab('pro')}
          />
        )}

        {/* ===== VOCAB + JIS RESUME TAB ===== */}
        {tab === 'vocab' && (
          <VocabAndResume
            cards={VOCAB_DECK}
            lang={lang}
            student={student}
            onRequireUpgrade={() => setTab('pro')}
          />
        )}

        {/* ===== KBZPAY PRO TAB ===== */}
        {tab === 'pro' && (
          <KpayUpgrade
            lang={lang}
            settings={settings}
            student={student}
            payments={payments}
            onRequireAuth={() => setAuthOpen(true)}
            onPaymentSubmitted={() => student && studentToken && syncStudentProfile(student.phone, studentToken)}
            onStudentUpdated={(s) => {
              setStudent(s);
              localStorage.setItem('kp_student', JSON.stringify(s));
            }}
          />
        )}
      </main>

      {/* Familiar Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-bar border-t border-slate-800/90 safe-bottom no-print">
        <div className="grid grid-cols-5 px-1 pt-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg transition cursor-pointer ${
                  active ? 'text-[#E64860]' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className={`text-[10px] font-semibold truncate max-w-full ${isMy ? 'font-my-heading' : ''}`}>
                  {isMy ? item.my : item.en}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <InstallSheet
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        lang={lang}
        deferredPrompt={deferredPrompt}
        onAndroidInstall={triggerAndroidInstall}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        lang={lang}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
