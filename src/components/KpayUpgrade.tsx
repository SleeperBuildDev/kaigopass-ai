import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Upload,
  ShieldCheck,
  Clock,
  Ticket,
  Loader2,
  Building2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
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
import { playClick } from '../lib/gameAudio';

interface KpayUpgradeProps {
  lang: 'my' | 'en';
  settings: AppSettings;
  student: StudentProfile | null;
  payments: PaymentRecord[];
  questionCount?: number;
  lessonCount?: number;
  keigoCount?: number;
  vocabCount?: number;
  onRequireAuth: () => void;
  onPaymentSubmitted: () => void;
  onStudentUpdated: (s: StudentProfile) => void;
}

export const KpayUpgrade: React.FC<KpayUpgradeProps> = ({
  lang,
  settings,
  student,
  payments,
  questionCount = 1280,
  lessonCount = 25,
  keigoCount = 30,
  vocabCount = 300,
  onRequireAuth,
  onPaymentSubmitted,
  onStudentUpdated,
}) => {
  const isMy = lang === 'my';
  const qLabel = `${questionCount.toLocaleString()}+`;

  const plans = useMemo(
    () => [
      {
        id: 'monthly',
        titleMy: 'လစဉ် Pro Pass (၃၀ ရက်)',
        titleEn: 'Monthly Pro Pass (30 Days)',
        price: Number(settings.price_monthly_mmk || 45000),
        badge: isMy ? '၃၀ ရက်' : '30 Days',
        popular: false,
        perksMy: [
          `SSW မေးခွန်း ${qLabel} (အသုတ် ၁၀ သုတ်) နှင့် သင်ခန်းစာ ${lessonCount} ခန်း`,
          `AI Keigo အင်တာဗျူး ${keigoCount} မျိုး`,
          `Offline ဝေါဟာရ Flashcards ${vocabCount} နှင့် JIS Resume`,
        ],
        perksEn: [
          `Full ${qLabel} SSW CBT bank (10 batches) & ${lessonCount} study lessons`,
          `All ${keigoCount} AI Keigo interview dialogues`,
          `${vocabCount} offline flashcards & printable JIS Resume`,
        ],
      },
      {
        id: 'exam60',
        titleMy: '၆၀ ရက် Exam Pass',
        titleEn: '60-Day Exam Pass',
        price: Number(settings.price_exam60_mmk || 95000),
        badge: isMy ? 'အရွေးအများဆုံး' : 'Best Value',
        popular: true,
        perksMy: [
          'Pro လုပ်ဆောင်ချက်အားလုံး ၆၀ ရက် အပြည့်',
          'Prometric အချိန်မှတ်စာမေးပွဲနှင့် အမှားပြန်စစ်ခန်း',
          'KBZPay ၁၅ မိနစ်အတွင်း အမြန်စစ်ဆေးဖွင့်လှစ်ပေးခြင်း',
        ],
        perksEn: [
          'Full Pro access for 60 days',
          'Unlimited timed Prometric exams & mistake review',
          'Priority 15-minute KBZPay activation',
        ],
      },
      {
        id: 'diaspora',
        titleMy: 'Japan SSW-2 / နိုင်ငံခြားရောက် Pass (၉၀ ရက်)',
        titleEn: 'Japan SSW-2 / Diaspora Pass (90 Days)',
        price: Number(settings.price_diaspora_mmk || 180000),
        badge: isMy ? '၉၀ ရက်' : '90 Days',
        popular: false,
        perksMy: [
          '၉၀ ရက် အပြည့်အဝ အသုံးပြုခွင့်',
          'ဂျပန်ရောက်ပြီးသူများအတွက် SSW-2 နှင့် အဆင့်မြင့် Keigo',
          'မိသားစုမှ မြန်မာ KBZPay ဖြင့် ဝယ်ယူပေးနိုင်သည်',
        ],
        perksEn: [
          '90 days full platform access',
          'Advanced Keigo & SSW-2 career prep',
          'Payable via family KBZPay in Myanmar',
        ],
      },
    ],
    [settings, isMy, qLabel, lessonCount, keigoCount, vocabCount],
  );

  const [selectedPlanId, setSelectedPlanId] = useState<string>('exam60');
  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[1];

  const [txId, setTxId] = useState('');
  const [senderName, setSenderName] = useState(student?.name || '');
  const [slipPreview, setSlipPreview] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Quiet expandable coupon row
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function copyPhone() {
    playClick();
    navigator.clipboard?.writeText(settings.kpay_phone);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function handleSlipFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const dataUrl = await compressImageToDataUrl(f, 900, 0.72);
      setSlipPreview(dataUrl);
    } catch {
      setMsg({
        type: 'err',
        text: isMy
          ? 'ပြေစာပုံ ဖတ်မရပါ။ JPG သို့မဟုတ် PNG Screenshot ပုံကို ရွေးချယ်ပေးပါ။'
          : 'Failed to process slip image. Please select a JPG/PNG screenshot.',
      });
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
          text: `${res.message_my || 'Submitted!'} (${res.order_code})`,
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
            ? `ကူပွန်အောင်မြင်ပါသည်။ Pro အကောင့် ${res.duration_days} ရက် ချက်ချင်းဖွင့်ပေးပြီးပါပြီ။`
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
    <div className="max-w-[680px] mx-auto space-y-6">
      {/* Direct Headline + Calm Value Contrast */}
      <div className="space-y-1.5">
        <h2
          className={
            isMy
              ? 'font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
              : 'text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
          }
        >
          {isMy ? 'KBZPay ဖြင့် Pro ဖွင့်လှစ်ရန်' : 'Upgrade to Pro with KBZPay'}
        </h2>
        <p className={`text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
          {isMy
            ? 'သင်တန်းကျောင်းတက်လျှင် ၂ သိန်းမှ ၅ သိန်းကျပ် ကုန်ကျသော်လည်း KaigoPass AI ဖြင့် ၄၅,၀၀၀ ကျပ်မှစတင်၍ ၂၄ နာရီ Offline လေ့ကျင့်နိုင်ပါပြီ။'
            : 'Save 75% vs 200k-500k MMK classes. Pay via KBZPay, upload your receipt, and unlock full access within 15 minutes.'}
        </p>
      </div>

      {/* Active Pro Banner */}
      {student?.is_pro && (
        <div className="rounded-[24px] bg-[#132A23] border border-[#28C295]/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#28C295] shrink-0" strokeWidth={2.2} />
            <div>
              <div className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
                {isMy
                  ? `Pro အကောင့် ဖွင့်လှစ်ထားပြီးဖြစ်ပါသည် (${student.plan.toUpperCase()})`
                  : `Pro Active (${student.plan.toUpperCase()})`}
              </div>
              <div className="text-xs text-[#A1A6B4]">
                {isMy ? 'သက်တမ်းကုန်ဆုံးရက် - ' : 'Valid until: '}
                {student.plan_expires_at ? student.plan_expires_at.slice(0, 10) : '-'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onPaymentSubmitted}
            className="px-3.5 py-2 rounded-xl bg-[#242836] text-xs font-bold text-[#F5F2EC] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>{isMy ? 'အခြေအနေစစ်ရန်' : 'Refresh'}</span>
          </button>
        </div>
      )}

      {/* Clean 3-Tier Vertical Plan Picker */}
      <div className="space-y-3">
        {plans.map((p) => {
          const active = selectedPlan.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                playClick();
                setSelectedPlanId(p.id);
              }}
              className={`w-full text-left rounded-[22px] p-4 sm:p-5 transition cursor-pointer ${
                active
                  ? 'bg-[#242836] border-2 border-[#F0B44C] shadow-[0_4px_0_#0A0C10]'
                  : 'bg-[#1B1E27] border-2 border-transparent hover:bg-[#212531]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active ? 'border-[#F0B44C]' : 'border-[#6E6C67]'
                    }`}
                  >
                    {active && <div className="w-2.5 h-2.5 rounded-full bg-[#F0B44C]" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={
                          isMy
                            ? 'font-my-heading text-base font-bold text-[#F5F2EC]'
                            : 'text-base font-bold text-[#F5F2EC]'
                        }
                      >
                        {isMy ? p.titleMy : p.titleEn}
                      </h3>
                      {p.popular && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F0B44C] text-[#1F1504] text-[11px] font-bold">
                          {p.badge}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-lg sm:text-xl font-extrabold font-latin text-[#F5F2EC] shrink-0">
                  {formatMmk(p.price)}
                </div>
              </div>

              {/* Expand concise 3 perks only for the active plan */}
              {active && (
                <ul className="mt-4 pt-3.5 border-t border-[#2E3342] space-y-2">
                  {(isMy ? p.perksMy : p.perksEn).map((pk, pi) => (
                    <li
                      key={pi}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#F5F2EC]"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#28C295] shrink-0 mt-0.5"
                        strokeWidth={2.2}
                      />
                      <span className={isMy ? 'font-my-body' : ''}>{pk}</span>
                    </li>
                  ))}
                </ul>
              )}
            </button>
          );
        })}
      </div>

      {/* Trust-First #0057B8 KBZPay Card */}
      <div className="rounded-[24px] bg-[#1B1E27] overflow-hidden">
        {/* Authentic KBZPay Blue Header Strip */}
        <div className="bg-[#0057B8] px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <ShieldCheck className="w-5 h-5 shrink-0" strokeWidth={2.2} />
            <span>{isMy ? 'KBZPay တရားဝင် ငွေလွှဲအကောင့်' : 'KBZPay Official Account'}</span>
          </div>
          <span className="text-xs font-semibold text-white/90 flex items-center gap-1 shrink-0">
            <Clock className="w-3.5 h-3.5" strokeWidth={2.2} />
            15 min
          </span>
        </div>

        <div className="p-5 space-y-4">
          {settings.kpay_qr_image && (
            <div className="p-3 rounded-2xl bg-white max-w-[210px] mx-auto">
              <img
                src={settings.kpay_qr_image}
                alt="KBZPay QR"
                className="w-full h-auto rounded-xl"
              />
            </div>
          )}

          {/* Large Phone Number + Tactile Copy Button */}
          <div className="rounded-2xl bg-[#0D0F14] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[#A1A6B4]">
                {(settings.kpay_name || 'KaigoPass Myanmar').replace(/\s*\(Update in Admin Settings\)\s*/i, '').trim() || 'KaigoPass Myanmar'}
              </div>
              <div className="text-xl font-extrabold font-latin text-[#F5F2EC] mt-0.5 truncate">
                {settings.kpay_phone}
              </div>
            </div>
            <button
              type="button"
              onClick={copyPhone}
              className="btn-tactile btn-neutral px-4 min-h-[44px] rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#28C295]" strokeWidth={2.4} />
              ) : (
                <Copy className="w-4 h-4 text-[#F0B44C]" strokeWidth={2.2} />
              )}
              <span>
                {copied ? (isMy ? 'ကူးပြီး' : 'Copied') : isMy ? 'ကူးယူရန်' : 'Copy'}
              </span>
            </button>
          </div>

          {/* Exact Amount Lock Row */}
          <div className="rounded-2xl bg-[#0D0F14] px-4 py-3.5 flex items-center justify-between">
            <span className={`text-xs font-semibold text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
              {isMy ? 'လွှဲရမည့် တိကျသောပမာဏ' : 'Exact Transfer Amount'}
            </span>
            <span className="text-base font-extrabold font-latin text-[#F0B44C]">
              {formatMmk(selectedPlan.price)}
            </span>
          </div>
        </div>
      </div>

      {/* Clean Slip Upload Form */}
      <form onSubmit={handleSubmitOrder} className="rounded-[24px] bg-[#1B1E27] p-5 space-y-4">
        <h3 className={`text-base font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
          {isMy ? 'KBZPay ပြေစာ တင်သွင်းရန်' : 'Submit KBZPay Receipt'}
        </h3>

        {/* Rounded Slip Upload Dropzone */}
        <div>
          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#2E3342] bg-[#0D0F14] hover:border-[#28C295] cursor-pointer transition text-center">
            <Upload className="w-5 h-5 text-[#A1A6B4]" strokeWidth={2.2} />
            <span className={`text-xs font-semibold text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
              {slipPreview
                ? isMy
                  ? 'ပြေစာပုံ ရွေးချယ်ပြီးပါပြီ (ပြောင်းလဲရန် နှိပ်ပါ)'
                  : 'Receipt attached (tap to change)'
                : isMy
                  ? 'KBZPay ပြေစာ Screenshot ပုံ ရွေးချယ်တင်ရန်'
                  : 'Tap to upload KBZPay screenshot'}
            </span>
            <input type="file" accept="image/*" onChange={handleSlipFile} className="hidden" />
          </label>
          {slipPreview && (
            <img
              src={slipPreview}
              alt="Receipt preview"
              className="mt-3 h-32 w-auto rounded-xl border border-[#2E3342]"
            />
          )}
        </div>

        {/* 2 Clean Recessed Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                isMy ? 'font-my-body' : ''
              }`}
            >
              {isMy ? 'Transaction ID (နောက်ဆုံး ၆ လုံးအထက်)' : 'Transaction ID (min 6 digits)'}
            </label>
            <input
              required
              minLength={6}
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              placeholder="e.g. 849201"
              className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm font-latin focus:border-[#28C295] focus:outline-none transition"
            />
          </div>
          <div>
            <label
              className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                isMy ? 'font-my-body' : ''
              }`}
            >
              {isMy ? 'KBZPay ငွေလွှဲသူအမည်' : 'KBZPay Sender Name'}
            </label>
            <input
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={isMy ? 'ဥပမာ - Su Myat Noe' : 'Sender account name'}
              className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm focus:border-[#28C295] focus:outline-none transition"
            />
          </div>
        </div>

        {msg && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-my-body ${
              msg.type === 'ok'
                ? 'bg-[#132A23] text-[#6EE7C8]'
                : 'bg-[#2D151B] text-[#FFB3B0]'
            }`}
          >
            {msg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn-tactile btn-vermilion w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span className={isMy ? 'font-my-heading' : ''}>
            {student
              ? isMy
                ? `ပြေစာတင်မည် (${formatMmk(selectedPlan.price)})`
                : `Submit Receipt (${formatMmk(selectedPlan.price)})`
              : isMy
                ? 'အကောင့်ဝင်ပြီး ပြေစာတင်မည်'
                : 'Sign In & Submit Receipt'}
          </span>
        </button>
      </form>

      {/* Quiet Expandable Coupon Row */}
      <div className="rounded-[20px] bg-[#1B1E27] overflow-hidden">
        <button
          type="button"
          onClick={() => {
            playClick();
            setCouponOpen((o) => !o);
          }}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/50 transition"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-[#F0B44C]">
            <Ticket className="w-4 h-4" strokeWidth={2.2} />
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'ကူပွန်ကုဒ် ရှိပါသလား?' : 'Redeem a School or Promo Coupon'}
            </span>
          </span>
          {couponOpen ? (
            <ChevronUp className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
          )}
        </button>

        {couponOpen && (
          <form onSubmit={handleCoupon} className="px-5 pb-5 space-y-3">
            <div className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="KAIGO7FREE"
                className="flex-1 px-4 py-3 rounded-xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm uppercase font-latin focus:border-[#F0B44C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={couponLoading || !couponCode.trim()}
                className="btn-tactile btn-gold px-5 min-h-[46px] rounded-xl text-xs font-bold cursor-pointer"
              >
                {couponLoading ? '...' : isMy ? 'အသုံးပြုမည်' : 'Redeem'}
              </button>
            </div>
            {couponMsg && (
              <p
                className={`text-xs font-my-body ${
                  couponMsg.type === 'ok' ? 'text-[#28C295]' : 'text-[#FF8F8C]'
                }`}
              >
                {couponMsg.text}
              </p>
            )}
          </form>
        )}
      </div>

      {/* Quiet B2B School Note */}
      <div className="rounded-[20px] bg-[#1B1E27] p-4 flex items-start gap-3">
        <Building2 className="w-5 h-5 text-[#28C295] shrink-0 mt-0.5" strokeWidth={2.2} />
        <p className="font-my-body text-xs text-[#A1A6B4]">
          {isMy
            ? `ဂျပန်ဘာသာသင်တန်းကျောင်းများအတွက် ကျောင်းသား ၃၀ ဦးစာ Pro ကုဒ်များကို တစ်လလျှင် ${formatMmk(settings.price_school_mmk || 600000)} ဖြင့် ဝယ်ယူနိုင်ပါသည်။`
            : `Japanese language schools can equip 30 students with Pro codes for ${formatMmk(settings.price_school_mmk || 600000)}/month.`}
        </p>
      </div>

      {/* Student Order History */}
      {payments.length > 0 && (
        <div className="rounded-[24px] bg-[#1B1E27] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}>
              {isMy ? 'ငွေပေးချေမှု မှတ်တမ်း' : 'Your KBZPay Orders'}
            </h3>
            <button
              type="button"
              onClick={onPaymentSubmitted}
              className="text-xs font-bold text-[#28C295] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>{isMy ? 'ပြန်စစ်' : 'Refresh'}</span>
            </button>
          </div>
          <div className="space-y-2">
            {payments.map((p) => (
              <div
                key={p.order_code}
                className="p-3.5 rounded-2xl bg-[#0D0F14] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#F5F2EC] font-latin">{p.order_code}</span>
                  <span className="text-[#A1A6B4] ml-2 font-latin">Tx {p.kpay_tx_id}</span>
                  <div className="text-[#A1A6B4] mt-0.5 font-latin">
                    {formatMmk(p.amount_mmk)} ({p.plan_id})
                  </div>
                  {p.admin_note && (
                    <div className="text-[#F0B44C] font-my-body mt-0.5">{p.admin_note}</div>
                  )}
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-bold text-[11px] ${
                    p.status === 'approved'
                      ? 'bg-[#132A23] text-[#28C295]'
                      : p.status === 'rejected'
                        ? 'bg-[#2D151B] text-[#FF8F8C]'
                        : 'bg-[#F0B44C]/15 text-[#F0B44C]'
                  }`}
                >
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
