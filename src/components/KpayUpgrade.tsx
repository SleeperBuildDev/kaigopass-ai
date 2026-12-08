import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Upload,
  ShieldCheck,
  Clock,
  Ticket,
  Loader2,
  Building2,
  RefreshCw,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  formatMmk,
  redeemCoupon,
  submitKpayPayment,
  type AppSettings,
  type PaymentRecord,
  type StudentProfile,
} from '../lib/api';

interface KpayUpgradeProps {
  lang: 'my' | 'en';
  settings: AppSettings;
  student: StudentProfile | null;
  payments: PaymentRecord[];
  onRequireAuth: () => void;
  onPaymentSubmitted: () => void;
  onStudentUpdated: (s: StudentProfile) => void;
}

export const KpayUpgrade: React.FC<KpayUpgradeProps> = ({
  lang,
  settings,
  student,
  payments,
  onRequireAuth,
  onPaymentSubmitted,
  onStudentUpdated,
}) => {
  const isMy = lang === 'my';

  const plans = [
    {
      id: 'monthly',
      titleMy: 'လစဉ် Pro Pass (၃၀ ရက်)',
      titleEn: 'Monthly Pro Pass (30 Days)',
      price: Number(settings.price_monthly_mmk || 45000),
      tag: isMy ? 'စတင်လေ့ကျင့်ရန်' : 'Starter',
      perksMy: ['SSW မေးခွန်း ၁၂၀+ လုံး (ကဏ္ဍ ၅ မျိုး)', 'AI Keigo အင်တာဗျူး ၁၂ မျိုး', 'Offline ဝေါဟာရ Flashcards ၁၂၀', 'JIS ကိုယ်ရေးရာဇဝင် PDF ထုတ်ယူခွင့်'],
      perksEn: ['Full 120+ SSW CBT bank (5 tracks)', 'All 12 AI Keigo interview drills', '120 offline workplace flashcards', 'JIS Rirekisho PDF resume builder'],
    },
    {
      id: 'exam60',
      titleMy: '၆၀ ရက် Exam Pass (အတန်ဆုံး)',
      titleEn: '60-Day Exam Pass (Best Value)',
      price: Number(settings.price_exam60_mmk || 95000),
      tag: isMy ? 'အရွေးအများဆုံး' : 'Most Popular',
      highlight: true,
      perksMy: ['Pro လုပ်ဆောင်ချက်အားလုံး ၆၀ ရက် အပြည့်', 'Prometric အချိန်မှတ်စာမေးပွဲ အကန့်အသတ်မရှိ', 'အမှားပြန်လည်စစ်ဆေးခန်း နှင့် Readiness Report', 'KBZPay ၁၅ မိနစ်အတွင်း အမြန်စစ်ဆေးဖွင့်လှစ်'],
      perksEn: ['Full Pro access for 60 full days', 'Unlimited timed Prometric mock exams', 'Mistake Clinic & Readiness Scorecard', 'Priority 15-minute KBZPay activation'],
    },
    {
      id: 'diaspora',
      titleMy: 'Japan SSW-2 / နိုင်ငံခြားရောက် Pass (၉၀ ရက်)',
      titleEn: 'Japan SSW-2 / Diaspora Pass (90 Days)',
      price: Number(settings.price_diaspora_mmk || 180000),
      tag: 'JP / TH / MY',
      perksMy: ['၉၀ ရက် အပြည့်အဝ အသုံးပြုခွင့်', 'ဂျပန်ရောက်ပြီးသူများအတွက် SSW-2 နှင့် အဆင့်မြင့် Keigo', 'မိသားစုမှ မြန်မာ KBZPay ဖြင့် ဝယ်ယူပေးနိုင်သည်', 'အသစ်တိုးမေးခွန်းအားလုံး အလိုအလျောက်ရရှိ'],
      perksEn: ['90 days full platform access', 'Advanced Keigo & SSW-2 track prep', 'Payable via family KBZPay in Myanmar', 'All newly added CMS questions included'],
    },
  ];

  const [selectedPlan, setSelectedPlan] = useState(plans[1]);
  const [txId, setTxId] = useState('');
  const [senderName, setSenderName] = useState(student?.name || '');
  const [slipPreview, setSlipPreview] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Coupon state
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function copyPhone() {
    navigator.clipboard?.writeText(settings.kpay_phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSlipFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const dataUrl = await compressImageToDataUrl(f, 900, 0.72);
      setSlipPreview(dataUrl);
    } catch {
      setMsg({ type: 'err', text: 'Failed to process slip image. Please select a JPG/PNG screenshot.' });
    }
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!student) {
      onRequireAuth();
      return;
    }
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await submitKpayPayment({
        student_phone: student.phone,
        student_name: student.name,
        plan_id: selectedPlan.id,
        amount_mmk: selectedPlan.price,
        kpay_tx_id: txId,
        sender_name: senderName || student.name,
        slip_image: slipPreview,
      });
      if (!res.ok) {
        setMsg({ type: 'err', text: res.error || 'Submission failed.' });
      } else {
        setMsg({
          type: 'ok',
          text: `${res.message_my || 'Submitted!'} (Order: ${res.order_code})`,
        });
        setTxId('');
        setSlipPreview('');
        onPaymentSubmitted();
      }
    } catch (ex) {
      setMsg({ type: 'err', text: ex instanceof Error ? ex.message : 'Network error' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!student) {
      onRequireAuth();
      return;
    }
    setCouponMsg(null);
    setCouponLoading(true);
    try {
      const res = await redeemCoupon({ student_phone: student.phone, code: couponCode });
      if (!res.ok || !res.student) {
        setCouponMsg({ type: 'err', text: res.error || 'Invalid coupon' });
      } else {
        onStudentUpdated(res.student);
        setCouponCode('');
        setCouponMsg({
          type: 'ok',
          text: isMy
            ? `ကူပွန်အောင်မြင်ပါသည်။ Pro အကောင့် ${res.duration_days} ရက် ချက်ချင်းဖွင့်ပေးပြီးပါပြီ။`
            : `Coupon activated! Pro unlocked for ${res.duration_days} days.`,
        });
      }
    } catch {
      setCouponMsg({ type: 'err', text: 'Network error' });
    } finally {
      setCouponLoading(false);
    }
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-medium text-[#EAB354] mb-1">KBZPay Instant Upgrade</p>
        <h2 className={isMy ? 'font-my-display text-2xl sm:text-3xl font-bold text-white' : 'text-2xl sm:text-3xl font-bold text-white'}>
          {isMy ? 'KBZPay ဖြင့် Pro အကောင့် ဖွင့်လှစ်ရန်' : 'Upgrade to Pro with KBZPay'}
        </h2>
        <p className={`text-sm text-slate-300 mt-1.5 max-w-2xl ${isMy ? 'font-my-body' : ''}`}>
          {isMy
            ? 'သင်တန်းကျောင်းတက်လျှင် ၂ သိန်းမှ ၅ သိန်းကျပ် ကုန်ကျသော်လည်း KaigoPass AI ဖြင့် ၄၅,၀၀၀ ကျပ်မှစတင်၍ ဖုန်းထဲတွင် ၂၄ နာရီ Offline လေ့ကျင့်နိုင်ပါပြီ။'
            : 'Undercut 200k-500k MMK classes by 75%. Pay directly via KBZPay, upload your slip, and unlock full access within 15 minutes.'}
        </p>
      </div>

      {/* Active Pro Banner */}
      {student?.is_pro && (
        <div className="rounded-2xl border border-[#22C59B]/45 bg-[#0C1D1B] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#22C59B] shrink-0" />
            <div>
              <div className="text-sm font-bold text-white">
                {isMy ? `Pro အကောင့် ဖွင့်လှစ်ထားပြီးဖြစ်ပါသည် (${student.plan.toUpperCase()})` : `Pro Active (${student.plan.toUpperCase()})`}
              </div>
              <div className="text-xs text-slate-300">
                {isMy ? 'သက်တမ်းကုန်ဆုံးရက် - ' : 'Valid until: '}
                {student.plan_expires_at ? student.plan_expires_at.slice(0, 10) : '-'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onPaymentSubmitted}
            className="px-3.5 py-2 rounded-lg bg-[#151F35] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isMy ? 'အခြေအနေစစ်ရန်' : 'Refresh'}</span>
          </button>
        </div>
      )}

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const active = selectedPlan.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPlan(p)}
              className={`text-left rounded-2xl p-5 border transition flex flex-col justify-between gap-4 cursor-pointer ${
                active
                  ? 'bg-[#151F35] border-[#E64860] ring-1 ring-[#E64860]/50'
                  : 'desk-card hover:border-slate-600'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-md ${
                    p.highlight ? 'bg-[#E64860] text-white' : 'bg-[#070B14] text-[#EAB354] border border-slate-800'
                  }`}>
                    {p.tag}
                  </span>
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    active ? 'border-[#E64860]' : 'border-slate-600'
                  }`}>
                    {active && <div className="w-2 h-2 rounded-full bg-[#E64860]" />}
                  </div>
                </div>

                <div>
                  <h3 className={isMy ? 'font-my-heading text-base font-bold text-white' : 'text-base font-bold text-white'}>
                    {isMy ? p.titleMy : p.titleEn}
                  </h3>
                  <div className="text-2xl font-extrabold font-latin text-white mt-1.5">{formatMmk(p.price)}</div>
                </div>

                <ul className="space-y-2 pt-2 border-t border-slate-800/80">
                  {(isMy ? p.perksMy : p.perksEn).map((pk, pi) => (
                    <li key={pi} className="flex items-start gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#22C59B] shrink-0 mt-0.5" />
                      <span className={isMy ? 'font-my-body' : ''}>{pk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      {/* KBZPay Checkout Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Step 1: KBZPay Account / QR */}
        <div className="lg:col-span-5 desk-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#22C59B]">
            <ShieldCheck className="w-4 h-4" />
            <span>{isMy ? 'အဆင့် (၁) KBZPay ဖြင့် ငွေလွှဲပါ' : 'Step 1: Transfer via KBZPay'}</span>
          </div>

          {settings.kpay_qr_image ? (
            <div className="p-3 rounded-xl bg-white max-w-[230px] mx-auto">
              <img src={settings.kpay_qr_image} alt="KBZPay QR" className="w-full h-auto rounded-lg" />
            </div>
          ) : (
            <div className="rounded-xl bg-[#0057B8]/20 border border-[#0057B8]/50 p-4 space-y-2">
              <div className="text-xs font-bold text-sky-300">KBZPay Official Account</div>
              <div className="text-xl font-extrabold font-latin tracking-wide text-white">{settings.kpay_phone}</div>
              <div className="text-xs text-slate-300">{settings.kpay_name}</div>
            </div>
          )}

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#070B14] border border-slate-800">
            <div>
              <div className="text-[11px] text-slate-400">KBZPay Number</div>
              <div className="text-sm font-bold text-white font-latin">{settings.kpay_phone}</div>
              <div className="text-xs text-slate-400">{settings.kpay_name}</div>
            </div>
            <button
              type="button"
              onClick={copyPhone}
              className="px-3 py-2 rounded-lg bg-[#151F35] border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#EAB354]" />
              <span>{copied ? (isMy ? 'ကူးပြီး' : 'Copied') : (isMy ? 'ကူးယူရန်' : 'Copy')}</span>
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#070B14] border border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">{isMy ? 'လွှဲရမည့်ပမာဏ' : 'Exact Amount'}</span>
            <span className="text-base font-extrabold text-[#EAB354] font-latin">{formatMmk(selectedPlan.price)}</span>
          </div>

          <p className="font-my-body text-xs text-slate-400">
            {isMy
              ? 'ငွေလွှဲပြီးပါက KBZPay ပြေစာ (Screenshot) နှင့် နောက်ဆုံး Transaction ID ဂဏန်း ၆ လုံးကို ညာဘက်တွင် တင်ပေးပါ။'
              : 'After transferring, submit your 6-digit KBZPay Transaction ID and receipt screenshot in Step 2.'}
          </p>
        </div>

        {/* Step 2: Slip Upload Form */}
        <div className="lg:col-span-7 desk-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#E64860]">
              {isMy ? 'အဆင့် (၂) KBZPay ပြေစာ တင်သွင်းပါ' : 'Step 2: Submit KBZPay Receipt'}
            </span>
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> 15-min SLA
            </span>
          </div>

          <form onSubmit={handleSubmitOrder} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5 font-my-body">
                  {isMy ? 'KBZPay Transaction ID (နောက်ဆုံး ၆ လုံးအထက်)' : 'KBZPay Transaction ID (min 6 digits)'}
                </label>
                <input
                  required
                  minLength={6}
                  value={txId}
                  onChange={(e) => setTxId(e.target.value)}
                  placeholder="e.g. 849201"
                  className="w-full px-3.5 py-3 rounded-xl bg-[#070B14] border border-slate-700 text-white text-sm font-latin focus:border-[#E64860] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5 font-my-body">
                  {isMy ? 'KBZPay ငွေလွှဲသူအမည်' : 'KBZPay Sender Account Name'}
                </label>
                <input
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder={isMy ? 'ဥပမာ - Su Myat Noe' : 'Sender account name'}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#070B14] border border-slate-700 text-white text-sm focus:border-[#E64860] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1.5 font-my-body">
                {isMy ? 'ငွေလွှဲပြေစာ Screenshot ပုံတင်ရန်' : 'Upload KBZPay Slip Screenshot'}
              </label>
              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-slate-700 bg-[#070B14] hover:border-[#E64860] cursor-pointer transition">
                <Upload className="w-5 h-5 text-slate-400" />
                <span className="text-xs text-slate-300">
                  {slipPreview
                    ? isMy ? 'ပြေစာပုံ ရွေးချယ်ပြီးပါပြီ (ပြောင်းလဲရန်နှိပ်ပါ)' : 'Slip selected (tap to change)'
                    : isMy ? 'ဖုန်း Gallery မှ KBZPay ပြေစာပုံ ရွေးချယ်ရန်' : 'Tap to upload KBZPay screenshot'}
                </span>
                <input type="file" accept="image/*" onChange={handleSlipFile} className="hidden" />
              </label>
              {slipPreview && (
                <img src={slipPreview} alt="Receipt preview" className="mt-2.5 h-32 w-auto rounded-lg border border-slate-700" />
              )}
            </div>

            {msg && (
              <div className={`p-3.5 rounded-xl border text-xs font-my-body ${
                msg.type === 'ok'
                  ? 'bg-[#22C59B]/15 border-[#22C59B]/40 text-[#9cf2d8]'
                  : 'bg-[#E64860]/15 border-[#E64860]/40 text-[#ff9aa9]'
              }`}>
                {msg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#E64860] hover:bg-[#d63d54] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span className={isMy ? 'font-my-heading' : ''}>
                {student
                  ? isMy ? `ပြေစာတင်သွင်းမည် (${formatMmk(selectedPlan.price)})` : `Submit Slip (${formatMmk(selectedPlan.price)})`
                  : isMy ? 'အကောင့်ဝင်ပြီး ပြေစာတင်သွင်းမည်' : 'Sign In & Submit KBZPay Slip'}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Coupon Redeemer + B2B School Pack */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form onSubmit={handleCoupon} className="desk-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#EAB354]">
            <Ticket className="w-4 h-4" />
            <span>{isMy ? 'သင်တန်းကျောင်း သို့မဟုတ် Promo ကူပွန်ကုဒ် ရှိပါသလား?' : 'Have a School or Promo Coupon Code?'}</span>
          </div>
          <div className="flex gap-2">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="e.g. KAIGO7FREE"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-slate-700 text-white text-sm uppercase font-latin"
            />
            <button
              type="submit"
              disabled={couponLoading || !couponCode.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#EAB354] hover:bg-[#dca442] text-[#070B14] font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              {couponLoading ? '...' : isMy ? 'အသုံးပြုမည်' : 'Redeem'}
            </button>
          </div>
          {couponMsg && (
            <p className={`text-xs font-my-body ${couponMsg.type === 'ok' ? 'text-[#22C59B]' : 'text-[#ff8fa0]'}`}>
              {couponMsg.text}
            </p>
          )}
        </form>

        <div className="desk-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#22C59B]">
            <Building2 className="w-4 h-4" />
            <span>{isMy ? 'ဂျပန်ဘာသာသင်တန်းကျောင်းများအတွက် (B2B School Pack)' : 'For Myanmar Japanese Language Schools (B2B)'}</span>
          </div>
          <p className="font-my-body text-xs text-slate-300">
            {isMy
              ? `ကျောင်းသား ၃၀ ဦးစာ Pro Coupon ကုဒ်များကို တစ်လလျှင် ${formatMmk(settings.price_school_mmk || 600000)} ဖြင့် ဝယ်ယူပြီး သင်တန်းသားများအားလုံး Prometric အောင်ချက်မြှင့်တင်နိုင်ပါသည်။`
              : `Equip 30 students with full SSW CBT + Keigo Pro codes for ${formatMmk(settings.price_school_mmk || 600000)}/month.`}
          </p>
        </div>
      </div>

      {/* Student Order History */}
      {payments.length > 0 && (
        <div className="desk-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-my-heading text-sm font-bold text-white">
              {isMy ? 'သင်၏ KBZPay ငွေပေးချေမှု မှတ်တမ်း' : 'Your KBZPay Orders'}
            </h3>
            <button type="button" onClick={onPaymentSubmitted} className="text-xs text-[#22C59B] flex items-center gap-1 cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.order_code} className="p-3 rounded-xl bg-[#070B14] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-white font-latin">{p.order_code}</span>
                  <span className="text-slate-400 ml-2">TxID: {p.kpay_tx_id}</span>
                  <div className="text-slate-400 mt-0.5">{formatMmk(p.amount_mmk)} ({p.plan_id})</div>
                  {p.admin_note && <div className="text-[#EAB354] font-my-body mt-0.5">{p.admin_note}</div>}
                </div>
                <span className={`px-2.5 py-1 rounded-md font-bold uppercase text-[11px] ${
                  p.status === 'approved'
                    ? 'bg-[#22C59B]/20 text-[#22C59B]'
                    : p.status === 'rejected'
                      ? 'bg-[#E64860]/20 text-[#ff8fa0]'
                      : 'bg-[#EAB354]/20 text-[#EAB354]'
                }`}>
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
