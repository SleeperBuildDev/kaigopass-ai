import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  CreditCard,
  Users,
  BookOpen,
  Settings,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Copy,
  Upload,
  Plus,
  Trash2,
  Megaphone,
  Loader2,
  LogOut,
  Eye,
  Gem,
} from 'lucide-react';
import {
  adminCreateCoupons,
  adminDeleteQuestion,
  adminGrantGems,
  adminLogin,
  adminReviewPayment,
  adminSaveQuestion,
  adminSaveSettings,
  adminToggleCoupon,
  adminUpdateStudentPlan,
  compressImageToDataUrl,
  FALLBACK_SETTINGS,
  fetchAdminDashboard,
  formatMmk,
  grantStudentSubscription,
  resolvePlanIdToTrack,
  TRACK_CODES,
  type AppSettings,
  type CouponRecord,
  type PaymentRecord,
  type StudentProfile,
  type TrackCode,
} from './lib/api';
import { getGemPackById } from './openworld/cosmeticsCatalog';
import { MARKETING_POSTS } from './data/marketingPosts';
import type { SSWQuestion } from './data/questionsKaigo';

type AdminTab = 'overview' | 'payments' | 'students' | 'questions' | 'settings';

const TRACK_BADGE_STYLE: Record<TrackCode | 'gems', { label: string; badgeCls: string; bonusGems: number }> = {
  ssw_pro: {
    label: 'SSW PRO',
    badgeCls: 'bg-[#132A23] border border-[#22C59B]/50 text-[#22C59B]',
    bonusGems: 300,
  },
  jlpt_n5: {
    label: 'JLPT N5',
    badgeCls: 'bg-[#2B1626] border border-[#F472B6]/50 text-[#F472B6]',
    bonusGems: 0,
  },
  jlpt_n4: {
    label: 'JLPT N4',
    badgeCls: 'bg-[#122923] border border-[#28C295]/50 text-[#28C295]',
    bonusGems: 0,
  },
  jlpt_n3: {
    label: 'JLPT N3',
    badgeCls: 'bg-[#292111] border border-[#F0B44C]/50 text-[#F0B44C]',
    bonusGems: 0,
  },
  jlpt_n2: {
    label: 'JLPT N2',
    badgeCls: 'bg-[#132035] border border-[#60A5FA]/50 text-[#60A5FA]',
    bonusGems: 0,
  },
  jlpt_n1: {
    label: 'JLPT N1',
    badgeCls: 'bg-[#2E1419] border border-[#E5534B]/50 text-[#FF8F8C]',
    bonusGems: 0,
  },
  all_access: {
    label: 'VIP ALL-ACCESS',
    badgeCls: 'bg-[#2A200D] border border-[#EAB354]/60 text-[#EAB354]',
    bonusGems: 300,
  },
  gems: {
    label: 'KP GEMS',
    badgeCls: 'bg-[#0E2A3A] border border-[#38BDF8]/60 text-[#38BDF8]',
    bonusGems: 0,
  },
};

const JLPT_PRICE_FIELDS: ReadonlyArray<{ key: keyof AppSettings; label: string; fallback: string }> = [
  { key: 'price_jlpt_n5_30_mmk', label: 'JLPT N5 30d (MMK)', fallback: '15000' },
  { key: 'price_jlpt_n5_90_mmk', label: 'JLPT N5 90d Pass (MMK)', fallback: '39000' },
  { key: 'price_jlpt_n4_30_mmk', label: 'JLPT N4 30d (MMK)', fallback: '20000' },
  { key: 'price_jlpt_n4_90_mmk', label: 'JLPT N4 90d Pass (MMK)', fallback: '55000' },
  { key: 'price_jlpt_n3_30_mmk', label: 'JLPT N3 30d (MMK)', fallback: '29000' },
  { key: 'price_jlpt_n3_120_mmk', label: 'JLPT N3 120d Pass (MMK)', fallback: '79000' },
  { key: 'price_jlpt_n2_30_mmk', label: 'JLPT N2 30d (MMK)', fallback: '39000' },
  { key: 'price_jlpt_n2_120_mmk', label: 'JLPT N2 120d Pass (MMK)', fallback: '109000' },
  { key: 'price_jlpt_n1_30_mmk', label: 'JLPT N1 30d (MMK)', fallback: '49000' },
  { key: 'price_jlpt_n1_150_mmk', label: 'JLPT N1 150d Pass (MMK)', fallback: '139000' },
  { key: 'price_all_access_30_mmk', label: 'VIP All-Access 30d (MMK)', fallback: '69000' },
  { key: 'price_all_access_90_mmk', label: 'VIP All-Access 90d (MMK)', fallback: '180000' },
];

export default function AdminApp() {
  const [token, setToken] = useState<string>(() => localStorage.getItem('kp_admin_token') || '');
  const [pinInput, setPinInput] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  const [kpis, setKpis] = useState({
    today_mmk: 0,
    month_mmk: 0,
    total_mmk: 0,
    pending_count: 0,
    approved_count: 0,
    total_students: 0,
    pro_students: 0,
    total_exams: 0,
    avg_pass_rate: 0,
  });
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [customQuestions, setCustomQuestions] = useState<SSWQuestion[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ ...FALLBACK_SETTINGS });
  const [syncError, setSyncError] = useState('');

  // Payment review UI
  const [payFilter, setPayFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [zoomSlip, setZoomSlip] = useState<string>('');
  const [noteByOrder, setNoteByOrder] = useState<Record<string, string>>({});

  // Student search, custom gem grant, per-level subscription & coupon form
  const [stuQuery, setStuQuery] = useState('');
  const [customGemsByPhone, setCustomGemsByPhone] = useState<Record<string, string>>({});
  const [subTrackByPhone, setSubTrackByPhone] = useState<Record<string, TrackCode>>({});
  const [subDaysByPhone, setSubDaysByPhone] = useState<Record<string, number>>({});
  const [cpnPrefix, setCpnPrefix] = useState('SCHOOL');
  const [cpnTrack, setCpnTrack] = useState<TrackCode>('ssw_pro');
  const [cpnCount, setCpnCount] = useState(5);
  const [cpnDays, setCpnDays] = useState(30);
  const [cpnLabel, setCpnLabel] = useState('Yangon School Pack');
  const [lastCodes, setLastCodes] = useState<string[]>([]);

  // Question CMS form
  const [qSector, setQSector] = useState<SSWQuestion['sector']>('kaigo_skills');
  const [qCat, setQCat] = useState('Dignity & Ethics');
  const [qJa, setQJa] = useState('');
  const [qRead, setQRead] = useState('');
  const [qMy, setQMy] = useState('');
  const [qOpts, setQOpts] = useState([
    { ja: '', my: '' },
    { ja: '', my: '' },
    { ja: '', my: '' },
    { ja: '', my: '' },
  ]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExp, setQExp] = useState('');
  const [qFree, setQFree] = useState(false);

  // Settings form
  const [newAdminPin, setNewAdminPin] = useState('');

  function flash(message: string) {
    setToast(message);
    setTimeout(() => setToast(''), 3200);
  }

  async function loadDashboard(activeToken = token) {
    if (!activeToken) return;
    setLoading(true);
    setSyncError('');
    try {
      const res = await fetchAdminDashboard(activeToken);
      if (!res.ok) {
        if (res.error === 'Unauthorized Admin') {
          setToken('');
          localStorage.removeItem('kp_admin_token');
        } else {
          setSyncError(res.error || 'Could not sync live Cloudflare D1 settings.');
        }
        return;
      }
      setKpis(res.kpis);
      setPayments(res.payments || []);
      setStudents(res.students || []);
      setCoupons(res.coupons || []);
      setCustomQuestions((res.custom_questions as SSWQuestion[]) || []);
      setSettings({ ...FALLBACK_SETTINGS, ...(res.settings || {}) });
    } catch {
      setSyncError('Offline or API blocked — turn on VPN and tap Refresh to load/save live D1 prices.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadDashboard(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginErr('');
    setLoginLoading(true);
    try {
      const res = await adminLogin(pinInput);
      if (!res.ok || !res.token) {
        setLoginErr(res.error || 'Wrong Admin PIN');
      } else {
        setToken(res.token);
        localStorage.setItem('kp_admin_token', res.token);
        setPinInput('');
      }
    } catch {
      setLoginErr('Network error');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleReview(orderCode: string, action: 'approve' | 'reject', planId = '') {
    const gemPack = getGemPackById(planId);
    const resolvedTrack = resolvePlanIdToTrack(planId);
    const trackMeta = TRACK_BADGE_STYLE[resolvedTrack];
    const defaultApproveNote = gemPack
      ? `KBZPay verified. +${gemPack.gems} KP Gems credited.`
      : trackMeta.bonusGems > 0
        ? `KBZPay verified. ${trackMeta.label} unlocked (+${trackMeta.bonusGems} Bonus Gems).`
        : `KBZPay verified. ${trackMeta.label} unlocked.`;
    const note = noteByOrder[orderCode] || (action === 'approve' ? defaultApproveNote : 'Transaction ID mismatch. Please resend full slip.');
    const res = await adminReviewPayment(token, { order_code: orderCode, action, admin_note: note });
    if (res.ok) {
      const gemSuffix = res.gems_awarded ? ` (+${res.gems_awarded} Gems)` : '';
      flash(`Order ${orderCode} marked ${action.toUpperCase()}${gemSuffix}`);
      loadDashboard();
    }
  }

  async function handleGrantStudent(phone: string, plan: string, days: number) {
    const res = await adminUpdateStudentPlan(token, { phone, plan, days });
    if (res.ok) {
      flash(`Updated ${phone} to ${plan.toUpperCase()}`);
      loadDashboard();
    }
  }

  async function handleStudentTrackAction(
    phone: string,
    trackCode: TrackCode,
    days: number,
    action: 'grant' | 'revoke',
  ) {
    const res = await grantStudentSubscription(token, {
      phone,
      track_code: trackCode,
      days: action === 'revoke' ? 0 : Math.max(1, Math.round(days || 30)),
      action,
    });
    if (res.ok) {
      const label = TRACK_BADGE_STYLE[trackCode].label;
      flash(
        action === 'revoke'
          ? `Revoked ${label} for ${phone}`
          : `Granted ${label} (+${days}d) for ${phone}`,
      );
      loadDashboard();
    } else if (res.error) {
      flash(res.error);
    }
  }

  async function handleGrantGems(phone: string, deltaGems: number, reason = 'admin_crm_grant') {
    if (!Number.isFinite(deltaGems) || Math.round(deltaGems) === 0) return;
    const delta = Math.round(deltaGems);
    const res = await adminGrantGems(token, { phone, delta_gems: delta, reason });
    if (res.ok) {
      flash(`${delta > 0 ? '+' : ''}${delta} KP Gems for ${phone} (Total: ${res.gems ?? 0})`);
      setCustomGemsByPhone((prev) => ({ ...prev, [phone]: '' }));
      loadDashboard();
    } else if (res.error) {
      flash(res.error);
    }
  }

  async function handleGenerateCoupons(e: React.FormEvent) {
    e.preventDefault();
    const couponPlanId =
      cpnTrack === 'ssw_pro' ? (cpnDays >= 60 ? 'exam60' : 'monthly') : cpnTrack;
    const res = await adminCreateCoupons(token, {
      prefix: cpnPrefix,
      count: cpnCount,
      plan_id: couponPlanId,
      duration_days: cpnDays,
      max_uses: 1,
      label: cpnLabel,
    });
    if (res.ok && res.codes) {
      setLastCodes(res.codes);
      flash(`Created ${res.codes.length} ${TRACK_BADGE_STYLE[cpnTrack].label} coupon codes`);
      loadDashboard();
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminSaveQuestion(token, {
      sector: qSector,
      category: qCat,
      question_ja: qJa,
      reading_ja: qRead,
      question_my: qMy,
      options: qOpts,
      correctIndex: qCorrect,
      explanation_my: qExp,
      key_terms: [],
      isFree: qFree,
    });
    if (res.ok) {
      flash(`Saved custom question ${res.id}`);
      setQJa('');
      setQRead('');
      setQMy('');
      setQExp('');
      setQOpts([{ ja: '', my: '' }, { ja: '', my: '' }, { ja: '', my: '' }, { ja: '', my: '' }]);
      loadDashboard();
    }
  }

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f || !settings) return;
    const dataUrl = await compressImageToDataUrl(f, 650, 0.85);
    setSettings({ ...settings, kpay_qr_image: dataUrl });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...settings, ...(newAdminPin.trim().length >= 4 ? { new_admin_pin: newAdminPin.trim() } : {}) };
    try {
      const res = await adminSaveSettings(token, payload);
      if (res.ok) {
        if (res.new_token) {
          setToken(res.new_token);
          localStorage.setItem('kp_admin_token', res.new_token);
          setNewAdminPin('');
        }
        flash('All prices & settings saved live to Cloudflare D1');
        loadDashboard(res.new_token || token);
      } else {
        flash(res.error || 'Failed to save settings');
      }
    } catch {
      flash('Network error — turn on VPN and try saving again');
    }
  }

  // ===== PIN LOCK SCREEN =====
  if (!token) {
    return (
      <div className="min-h-screen studio-backdrop flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm desk-card rounded-2xl p-6 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <img src="./icons/admin-icon-192.png" alt="KaigoPass Admin" className="w-12 h-12 rounded-xl border border-[#EAB354]/40" />
            <div>
              <h1 className="text-lg font-extrabold text-white">KaigoPass Admin</h1>
              <p className="text-xs text-[#EAB354]">KBZPay &amp; Operations Console</p>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Founder Admin PIN</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                inputMode="numeric"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter 6-digit PIN"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#070B14] border border-slate-700 text-white tracking-widest text-sm focus:border-[#EAB354] focus:outline-none"
              />
            </div>
          </div>

          {loginErr && <p className="text-xs text-[#ff8fa0]">{loginErr}</p>}

          <button
            type="submit"
            disabled={loginLoading}
            className="w-full py-3.5 rounded-xl bg-[#EAB354] hover:bg-[#dca442] text-[#070B14] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loginLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Unlock Admin Console</span>
          </button>

          <a href="./index.html" className="block text-center text-xs text-slate-400 hover:text-white">
            Open Student App
          </a>
        </form>
      </div>
    );
  }

  const filteredPayments = payFilter === 'all' ? payments : payments.filter((p) => p.status === payFilter);
  const filteredStudents = students.filter(
    (s) => s.name.toLowerCase().includes(stuQuery.toLowerCase()) || s.phone.includes(stuQuery)
  );

  const navTabs: { id: AdminTab; icon: React.ComponentType<{ className?: string }>; label: string; badge?: number }[] = [
    { id: 'overview', icon: LayoutDashboard, label: 'KPIs' },
    { id: 'payments', icon: CreditCard, label: 'KBZPay', badge: kpis.pending_count },
    { id: 'students', icon: Users, label: 'CRM' },
    { id: 'questions', icon: BookOpen, label: 'CMS' },
    { id: 'settings', icon: Settings, label: 'Prices' },
  ];

  return (
    <div className="min-h-screen studio-backdrop text-[#F2F5FA] pb-24 md:pb-10">
      {/* Header */}
      <header className="sticky top-0 z-40 glass-bar border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img src="./icons/admin-icon-192.png" alt="Admin" className="w-9 h-9 rounded-lg border border-[#EAB354]/40" />
            <div>
              <div className="font-extrabold text-sm text-white">KaigoPass Admin</div>
              <div className="text-[10px] text-[#EAB354]">Cloudflare D1 Live Sync · v21</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navTabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    active ? 'bg-[#151F35] text-white border border-[#EAB354]/40' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                  {t.badge ? (
                    <span className="px-1.5 py-0.5 rounded bg-[#E64860] text-white text-[10px] font-bold">{t.badge}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
                }
                loadDashboard();
              }}
              className="p-2 rounded-lg bg-[#0E1525] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => { setToken(''); localStorage.removeItem('kp_admin_token'); }}
              className="p-2 rounded-lg bg-[#0E1525] border border-slate-800 text-slate-400 hover:text-[#E64860] cursor-pointer"
              aria-label="Lock"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed top-20 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#22C59B] text-[#070B14] font-bold text-xs shadow-xl">
          {toast}
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        {syncError && (
          <div className="rounded-xl border border-[#E64860]/50 bg-[#1B1018] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#ff8fa0]">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="px-3 py-1 rounded-lg bg-[#E64860] text-white font-bold cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        )}

        {/* ===== OVERVIEW TAB ===== */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <button
              type="button"
              data-testid="admin-quick-prices-btn"
              onClick={() => setTab('settings')}
              className="w-full rounded-2xl border border-[#EAB354]/50 bg-gradient-to-r from-[#1A160D] to-[#11192B] p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-[#EAB354]"
            >
              <div>
                <div className="text-sm font-extrabold text-[#EAB354]">Edit Prices (JLPT N5–N1, SSW &amp; VIP)</div>
                <div className="text-xs text-slate-300 mt-0.5">
                  N5 {formatMmk(settings.price_jlpt_n5_30_mmk || 15000)} · N4 {formatMmk(settings.price_jlpt_n4_30_mmk || 20000)} · N3 {formatMmk(settings.price_jlpt_n3_30_mmk || 29000)} · N2 {formatMmk(settings.price_jlpt_n2_30_mmk || 39000)} · N1 {formatMmk(settings.price_jlpt_n1_30_mmk || 49000)}
                </div>
              </div>
              <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#EAB354] text-[#070B14] font-bold text-xs">
                Edit Prices
              </span>
            </button>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="desk-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Today Revenue</div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#22C59B] mt-1">{formatMmk(kpis.today_mmk)}</div>
                <div className="text-[11px] text-slate-500 mt-1">~${Math.round(kpis.today_mmk / 4500)} USD</div>
              </div>
              <div className="desk-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">This Month</div>
                <div className="text-xl sm:text-2xl font-extrabold text-white mt-1">{formatMmk(kpis.month_mmk)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Total: {formatMmk(kpis.total_mmk)}</div>
              </div>
              <button
                type="button"
                onClick={() => { setPayFilter('pending'); setTab('payments'); }}
                className="text-left rounded-2xl p-4 border border-[#E64860]/50 bg-[#1B1018] cursor-pointer"
              >
                <div className="text-xs text-[#ff8fa0]">Pending KBZPay Slips</div>
                <div className="text-2xl font-extrabold text-white mt-1">{kpis.pending_count}</div>
                <div className="text-[11px] text-[#EAB354] mt-1">Tap to approve now</div>
              </button>
              <div className="desk-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Students (Pro / Total)</div>
                <div className="text-2xl font-extrabold text-[#EAB354] mt-1">
                  {kpis.pro_students} / {kpis.total_students}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Exams: {kpis.total_exams} | Pass: {kpis.avg_pass_rate}%
                </div>
              </div>
            </div>

            {/* Quick Marketing Post Copier inside Admin */}
            <div className="desk-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#EAB354]" />
                  <h2 className="text-sm font-bold text-white">Ready-to-Post Facebook, Telegram &amp; TikTok Copy</h2>
                </div>
                <span className="text-xs text-slate-400">{MARKETING_POSTS.length} Expert Posts</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {MARKETING_POSTS.slice(0, 6).map((mp) => (
                  <div key={mp.id} className="p-3.5 rounded-xl bg-[#070B14] border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#22C59B] uppercase">{mp.platform} / {mp.category}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const fullText = [mp.body, mp.hashtags?.length ? mp.hashtags.join(' ') : ''].filter(Boolean).join('\n\n');
                          navigator.clipboard?.writeText(fullText);
                          flash(`Copied ${mp.title_en}`);
                        }}
                        className="px-2.5 py-1 rounded bg-[#151F35] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>
                    <div className="text-xs font-bold text-white font-my-heading">{mp.title_my}</div>
                    <div className="text-[11px] text-slate-400">{mp.title_en} ({mp.best_time_mmt})</div>
                    <p className="text-xs text-slate-400 font-my-body line-clamp-3">{mp.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ===== KBZPAY APPROVAL DESK ===== */}
        {tab === 'payments' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-white">KBZPay Payment Slip Queue</h2>
              <div className="flex gap-1.5">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPayFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      payFilter === f ? 'bg-[#E64860] text-white' : 'bg-[#0E1525] border border-slate-800 text-slate-400'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredPayments.length === 0 ? (
              <div className="desk-card rounded-2xl p-8 text-center text-sm text-slate-400">
                No {payFilter} KBZPay orders right now.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredPayments.map((p) => {
                  const gemPack = getGemPackById(p.plan_id);
                  const resolvedTrack = resolvePlanIdToTrack(p.plan_id);
                  const trackMeta = TRACK_BADGE_STYLE[resolvedTrack];
                  return (
                  <div key={p.order_code} className="desk-card rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-white">{p.order_code}</span>
                          <span className="px-2 py-0.5 rounded bg-[#151F35] text-[#EAB354] text-xs font-bold">
                            {formatMmk(p.amount_mmk)} ({p.plan_id})
                          </span>
                          {gemPack ? (
                            <span className="px-2 py-0.5 rounded bg-[#0E2A3A] border border-[#38BDF8]/60 text-[#38BDF8] text-xs font-bold flex items-center gap-1">
                              <Gem className="w-3 h-3" /> +{gemPack.gems.toLocaleString('en-US')} KP GEMS
                            </span>
                          ) : (
                            <>
                              <span className={`px-2 py-0.5 rounded text-xs font-bold ${trackMeta.badgeCls}`}>
                                {trackMeta.label}
                              </span>
                              {trackMeta.bonusGems > 0 && (
                                <span className="px-2 py-0.5 rounded bg-[#231E10] border border-[#EAB354]/40 text-[#EAB354] text-[11px] font-semibold flex items-center gap-1">
                                  <Gem className="w-3 h-3" /> +{trackMeta.bonusGems} Bonus
                                </span>
                              )}
                            </>
                          )}
                          {Boolean(p.is_duplicate_tx) && (
                            <span className="px-2 py-0.5 rounded bg-[#E64860]/20 border border-[#E64860] text-[#ff8fa0] text-xs font-bold flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> DUPLICATE TXID
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-300">
                          Student: <strong>{p.student_name}</strong> ({p.student_phone}) | Sender: <strong>{p.sender_name}</strong>
                        </div>
                        <div className="text-xs text-[#22C59B] font-bold">
                          KBZPay TxID: {p.kpay_tx_id}
                        </div>
                      </div>

                      <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase ${
                        p.status === 'approved'
                          ? 'bg-[#22C59B]/20 text-[#22C59B]'
                          : p.status === 'rejected'
                            ? 'bg-[#E64860]/20 text-[#ff8fa0]'
                            : 'bg-[#EAB354]/20 text-[#EAB354]'
                      }`}>
                        {p.status}
                      </span>
                    </div>

                    {p.slip_image && (
                      <div className="flex items-center gap-3">
                        <img
                          src={p.slip_image}
                          alt="KBZPay slip"
                          onClick={() => setZoomSlip(p.slip_image || '')}
                          className="h-28 w-auto rounded-lg border border-slate-700 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomSlip(p.slip_image || '')}
                          className="px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Zoom Slip
                        </button>
                      </div>
                    )}

                    {p.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-800">
                        <input
                          value={noteByOrder[p.order_code] || ''}
                          onChange={(e) => setNoteByOrder({ ...noteByOrder, [p.order_code]: e.target.value })}
                          placeholder="Optional note to student (e.g. Verified / Slip unclear)"
                          className="flex-1 px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReview(p.order_code, 'approve', p.plan_id)}
                            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                              gemPack
                                ? 'bg-[#38BDF8] text-[#070B14]'
                                : 'bg-[#22C59B] text-[#070B14]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {gemPack
                              ? `Approve & Credit +${gemPack.gems.toLocaleString('en-US')} Gems`
                              : `Approve & Unlock ${trackMeta.label}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(p.order_code, 'reject', p.plan_id)}
                            className="px-4 py-2 rounded-xl bg-[#E64860]/20 border border-[#E64860] text-[#ff8fa0] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" /> Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===== STUDENTS & B2B SCHOOL COUPONS ===== */}
        {tab === 'students' && (
          <div className="space-y-6">
            {/* B2B Coupon Generator */}
            <form onSubmit={handleGenerateCoupons} className="desk-card rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#EAB354]">B2B Japanese School &amp; Affiliate Coupon Generator</h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Prefix</label>
                  <input value={cpnPrefix} onChange={(e) => setCpnPrefix(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white uppercase" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Track</label>
                  <select
                    value={cpnTrack}
                    onChange={(e) => setCpnTrack(e.target.value as TrackCode)}
                    className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white"
                  >
                    {TRACK_CODES.map((tc) => (
                      <option key={tc} value={tc}>
                        {TRACK_BADGE_STYLE[tc].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">How Many Codes</label>
                  <input type="number" min={1} max={50} value={cpnCount} onChange={(e) => setCpnCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Duration Days</label>
                  <input type="number" min={1} max={365} value={cpnDays} onChange={(e) => setCpnDays(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Batch Label</label>
                  <input value={cpnLabel} onChange={(e) => setCpnLabel(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white" />
                </div>
              </div>
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#EAB354] text-[#070B14] font-bold text-xs flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Generate Coupon Batch
              </button>

              {lastCodes.length > 0 && (
                <div className="p-3 rounded-xl bg-[#070B14] border border-[#22C59B]/40 flex items-center justify-between gap-3">
                  <div className="text-xs font-mono text-[#22C59B] break-all">{lastCodes.join(', ')}</div>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText(lastCodes.join('\n')); flash('Copied codes!'); }}
                    className="shrink-0 px-3 py-1.5 rounded bg-[#151F35] text-xs text-white cursor-pointer"
                  >
                    Copy All
                  </button>
                </div>
              )}

              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-2 border-t border-slate-800">
                {coupons.map((c) => (
                  <div key={c.code} className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#070B14]">
                    <div>
                      <span className="font-bold text-white font-mono">{c.code}</span>
                      <span className="text-slate-400 ml-2">{c.duration_days}d | {c.used_count}/{c.max_uses} used | {c.label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => adminToggleCoupon(token, c.code, !c.active).then(() => loadDashboard())}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${c.active ? 'bg-[#22C59B]/20 text-[#22C59B]' : 'bg-slate-800 text-slate-400'}`}
                    >
                      {c.active ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </form>

            {/* Student Directory */}
            <div className="desk-card rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">Registered Students ({students.length})</h2>
                <input
                  value={stuQuery}
                  onChange={(e) => setStuQuery(e.target.value)}
                  placeholder="Search phone or name..."
                  className="px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-white"
                />
              </div>

              <div className="space-y-2">
                {filteredStudents.map((s) => {
                  const selectedTrack = subTrackByPhone[s.phone] || 'jlpt_n5';
                  const selectedDays = subDaysByPhone[s.phone] ?? 30;
                  const activeTracks = TRACK_CODES.filter((tc) => Boolean(s.subscriptions?.[tc]?.active));
                  return (
                  <div key={s.phone} className="p-3 rounded-xl bg-[#070B14] border border-slate-800 flex flex-col gap-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white flex flex-wrap items-center gap-2">
                          <span>{s.name} <span className="text-slate-400 font-normal">({s.phone})</span></span>
                          <span className="px-2 py-0.5 rounded bg-[#0E2A3A] text-[#38BDF8] font-bold inline-flex items-center gap-1">
                            <Gem className="w-3 h-3" /> {(s.gems ?? 0).toLocaleString('en-US')} Gems
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#1E1A10] text-[#EAB354] font-semibold">
                            {(s.coins ?? 500).toLocaleString('en-US')} ¥
                          </span>
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          Plan: <strong className={s.is_pro ? 'text-[#22C59B]' : 'text-slate-300'}>{s.plan.toUpperCase()}</strong>
                          {s.plan_expires_at ? ` until ${s.plan_expires_at.slice(0, 10)}` : ''} | Exams: {s.total_exams} | Best: {s.best_score}% | XP: {(s.xp ?? 0).toLocaleString('en-US')} | Duels: {s.duel_wins ?? 0}
                        </div>
                        {activeTracks.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            {activeTracks.map((tc) => {
                              const exp = s.subscriptions?.[tc]?.expires_at?.slice(0, 10);
                              return (
                                <span
                                  key={tc}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${TRACK_BADGE_STYLE[tc].badgeCls}`}
                                >
                                  {TRACK_BADGE_STYLE[tc].label}
                                  {exp ? ` (${exp})` : ''}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" onClick={() => handleGrantStudent(s.phone, 'monthly', 30)} className="px-2.5 py-1 rounded bg-[#22C59B]/20 text-[#22C59B] font-semibold cursor-pointer">+30d Pro</button>
                        <button type="button" onClick={() => handleGrantStudent(s.phone, 'exam60', 60)} className="px-2.5 py-1 rounded bg-[#EAB354]/20 text-[#EAB354] font-semibold cursor-pointer">+60d</button>
                        <button type="button" onClick={() => handleGrantStudent(s.phone, 'free', 0)} className="px-2.5 py-1 rounded bg-slate-800 text-slate-400 cursor-pointer">Revoke Pro</button>
                        <button
                          type="button"
                          onClick={() => handleGrantGems(s.phone, 500, 'admin_quick_500')}
                          className="px-2.5 py-1 rounded bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Gem className="w-3 h-3" /> +500 Gems
                        </button>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={customGemsByPhone[s.phone] ?? ''}
                            onChange={(e) => setCustomGemsByPhone({ ...customGemsByPhone, [s.phone]: e.target.value })}
                            placeholder="+/- Gems"
                            className="w-20 px-2 py-1 rounded bg-[#0E1525] border border-slate-700 text-[11px] text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleGrantGems(s.phone, Number(customGemsByPhone[s.phone] || 0), 'admin_custom_grant')}
                            className="px-2 py-1 rounded bg-[#151F35] hover:bg-[#1E2B48] text-white font-semibold cursor-pointer"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Per-Level JLPT / Track Grant & Revoke Bar */}
                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-400 font-semibold">Per-Level Track:</span>
                      <select
                        value={selectedTrack}
                        onChange={(e) =>
                          setSubTrackByPhone({ ...subTrackByPhone, [s.phone]: e.target.value as TrackCode })
                        }
                        className="px-2.5 py-1 rounded bg-[#0E1525] border border-slate-700 text-[11px] text-white"
                      >
                        {TRACK_CODES.map((tc) => (
                          <option key={tc} value={tc}>
                            {TRACK_BADGE_STYLE[tc].label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={selectedDays}
                        onChange={(e) =>
                          setSubDaysByPhone({ ...subDaysByPhone, [s.phone]: Number(e.target.value || 30) })
                        }
                        className="w-16 px-2 py-1 rounded bg-[#0E1525] border border-slate-700 text-[11px] text-white"
                        aria-label="Track days"
                      />
                      <span className="text-[11px] text-slate-500">days</span>
                      <button
                        type="button"
                        onClick={() => handleStudentTrackAction(s.phone, selectedTrack, selectedDays, 'grant')}
                        className="px-2.5 py-1 rounded bg-[#22C59B]/20 border border-[#22C59B]/40 text-[#22C59B] font-bold text-[11px] cursor-pointer"
                      >
                        Grant Track
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStudentTrackAction(s.phone, selectedTrack, 0, 'revoke')}
                        className="px-2.5 py-1 rounded bg-[#E64860]/20 border border-[#E64860]/40 text-[#ff8fa0] font-bold text-[11px] cursor-pointer"
                      >
                        Revoke Track
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===== LIVE QUESTION BANK CMS ===== */}
        {tab === 'questions' && (
          <div className="space-y-6">
            <form onSubmit={handleAddQuestion} className="desk-card rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">Add Live SSW Question to Cloud Bank</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={qSector} onChange={(e) => setQSector(e.target.value as SSWQuestion['sector'])} className="px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white">
                  <option value="kaigo_skills">Kaigo Skills</option>
                  <option value="kaigo_japanese">Kaigo Japanese</option>
                  <option value="food_service">Food Service</option>
                  <option value="food_mfg">Food Manufacturing</option>
                  <option value="jft_hospitality">JFT &amp; Hospitality</option>
                </select>
                <input value={qCat} onChange={(e) => setQCat(e.target.value)} placeholder="Category" className="px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white" />
                <label className="flex items-center gap-2 text-xs text-slate-300 px-3">
                  <input type="checkbox" checked={qFree} onChange={(e) => setQFree(e.target.checked)} /> Include in Free Sample
                </label>
              </div>
              <input required value={qJa} onChange={(e) => setQJa(e.target.value)} placeholder="Japanese question prompt" className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white font-jp" />
              <input required value={qRead} onChange={(e) => setQRead(e.target.value)} placeholder="Furigana / Hiragana reading" className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white font-jp" />
              <input required value={qMy} onChange={(e) => setQMy(e.target.value)} placeholder="Myanmar Unicode translation" className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white font-my-body" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {qOpts.map((o, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-[#070B14] border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Option {String.fromCharCode(65 + i)}</span>
                      <label className="flex items-center gap-1 text-[#22C59B]">
                        <input type="radio" name="correct" checked={qCorrect === i} onChange={() => setQCorrect(i)} /> Correct
                      </label>
                    </div>
                    <input
                      required
                      value={o.ja}
                      onChange={(e) => setQOpts(qOpts.map((x, xi) => (xi === i ? { ...x, ja: e.target.value } : x)))}
                      placeholder="Japanese choice"
                      className="w-full px-2.5 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-xs text-white font-jp"
                    />
                    <input
                      required
                      value={o.my}
                      onChange={(e) => setQOpts(qOpts.map((x, xi) => (xi === i ? { ...x, my: e.target.value } : x)))}
                      placeholder="Burmese choice"
                      className="w-full px-2.5 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-xs text-white font-my-body"
                    />
                  </div>
                ))}
              </div>

              <textarea required rows={3} value={qExp} onChange={(e) => setQExp(e.target.value)} placeholder="Deep Burmese explanation" className="w-full px-3 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-xs text-white font-my-body" />

              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#E64860] text-white font-bold text-xs cursor-pointer">
                Publish Live Question
              </button>
            </form>

            {customQuestions.length > 0 && (
              <div className="desk-card rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-white">Custom Cloud Questions ({customQuestions.length})</h3>
                {customQuestions.map((cq) => (
                  <div key={cq.id} className="p-3 rounded-xl bg-[#070B14] border border-slate-800 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-[#EAB354]">{cq.id} / {cq.sector}</div>
                      <div className="font-jp text-white mt-0.5">{cq.question_ja}</div>
                      <div className="font-my-body text-slate-400">{cq.question_my}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => adminDeleteQuestion(token, cq.id).then(() => loadDashboard())}
                      className="p-1.5 rounded bg-slate-800 text-slate-400 hover:text-[#E64860] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===== SETTINGS TAB (Prices First, KBZPay QR, Gemini Key, Admin PIN) ===== */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="desk-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">Subscription Pricing (MMK) &amp; Live Config</h2>
                <p className="text-xs text-slate-400 mt-0.5">Edit any N5–N1, VIP, or SSW price below and tap Save to update live KBZPay checkout.</p>
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#22C59B] hover:bg-[#1cb38c] text-[#070B14] font-bold text-xs cursor-pointer">
                Save All Prices
              </button>
            </div>

            {/* Modular JLPT N5-N1 & VIP All-Access Pricing (Top of Tab for Instant Mobile Access) */}
            <div className="p-4 rounded-xl bg-[#0B1120] border border-[#EAB354]/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#EAB354]">Work-in-Japan JLPT N5–N1 &amp; VIP All-Access Pricing (MMK)</h3>
                <span className="text-[11px] text-slate-400">Live synced to KBZPay Checkout</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {JLPT_PRICE_FIELDS.map((pf) => (
                  <div key={pf.key}>
                    <label className="block text-xs text-slate-300 mb-1">{pf.label}</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      data-testid={`admin-setting-${pf.key}`}
                      value={String(settings[pf.key] ?? pf.fallback)}
                      onChange={(e) => setSettings({ ...settings, [pf.key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-700 text-white text-sm font-semibold focus:border-[#EAB354] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* SSW Pricing */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#22C59B]">SSW Pro &amp; School Pricing (MMK)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">SSW Monthly (MMK)</label>
                  <input type="number" inputMode="numeric" value={settings.price_monthly_mmk} onChange={(e) => setSettings({ ...settings, price_monthly_mmk: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">SSW 60-Day Pass (MMK)</label>
                  <input type="number" inputMode="numeric" value={settings.price_exam60_mmk} onChange={(e) => setSettings({ ...settings, price_exam60_mmk: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Diaspora 90d (MMK)</label>
                  <input type="number" inputMode="numeric" value={settings.price_diaspora_mmk} onChange={(e) => setSettings({ ...settings, price_diaspora_mmk: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">School 30-Seat (MMK)</label>
                  <input type="number" inputMode="numeric" value={settings.price_school_mmk} onChange={(e) => setSettings({ ...settings, price_school_mmk: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white text-sm" />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Your KBZPay Phone Number</label>
                <input value={settings.kpay_phone} onChange={(e) => setSettings({ ...settings, kpay_phone: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-slate-700 text-white text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Your KBZPay Account Holder Name</label>
                <input value={settings.kpay_name} onChange={(e) => setSettings({ ...settings, kpay_name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-slate-700 text-white text-sm" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-300">Upload Your KBZPay / MMQR QR Code Image</label>
              <div className="flex flex-wrap items-center gap-4">
                <label className="px-4 py-2.5 rounded-xl bg-[#151F35] border border-slate-700 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#EAB354]" />
                  <span>Select KBZPay QR Screenshot</span>
                  <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
                </label>
                {settings.kpay_qr_image && (
                  <img src={settings.kpay_qr_image} alt="QR" className="h-20 w-20 rounded-lg bg-white p-1" />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Live In-App Announcement Banner (Burmese)</label>
              <textarea rows={2} value={settings.announcement_my} onChange={(e) => setSettings({ ...settings, announcement_my: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-slate-800 text-white font-my-body text-xs" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Optional Gemini API Key (Enables Live LLM Keigo Grading)</label>
                <input type="password" value={settings.gemini_api_key || ''} onChange={(e) => setSettings({ ...settings, gemini_api_key: e.target.value })} placeholder="AIza..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-xs" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Change Admin PIN (Leave blank to keep current)</label>
                <input type="password" inputMode="numeric" value={newAdminPin} onChange={(e) => setNewAdminPin(e.target.value)} placeholder="New 6-digit PIN" className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-slate-800 text-white text-xs" />
              </div>
            </div>

            <button type="submit" className="px-6 py-3 rounded-xl bg-[#22C59B] hover:bg-[#1cb38c] text-[#070B14] font-bold text-sm cursor-pointer">
              Save All Live Settings
            </button>
          </form>
        )}
      </main>

      {/* Slip Zoom Modal */}
      {zoomSlip && (
        <div
          onClick={() => setZoomSlip('')}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <img src={zoomSlip} alt="Zoomed KBZPay Slip" className="max-h-[90vh] max-w-full rounded-xl" />
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-bar border-t border-slate-800 safe-bottom">
        <div className="grid grid-cols-5 px-1 pt-2">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-1.5 cursor-pointer ${
                  active ? 'text-[#EAB354]' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{t.label}</span>
                {t.badge ? (
                  <span className="absolute top-0.5 right-3 px-1 rounded-full bg-[#E64860] text-white text-[9px] font-bold">
                    {t.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
