import React, { useState } from 'react';
import { X, Phone, User, Lock, ShieldCheck, Loader2 } from 'lucide-react';
import {
  loginStudent,
  registerStudent,
  type StudentProfile,
  type ExamAttemptRecord,
  type PaymentRecord,
} from '../lib/api';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'my' | 'en';
  onSuccess: (data: {
    token: string;
    student: StudentProfile;
    attempts?: ExamAttemptRecord[];
    payments?: PaymentRecord[];
  }) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, lang, onSuccess }) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [sector, setSector] = useState('kaigo_skills');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;
  const isMy = lang === 'my';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await registerStudent({ phone, name, pin, sector });
        if (!res.ok || !res.token || !res.student) {
          setErr(res.error || 'Registration failed.');
        } else {
          onSuccess({ token: res.token, student: res.student, attempts: [], payments: [] });
          onClose();
        }
      } else {
        const res = await loginStudent({ phone, pin });
        if (!res.ok || !res.token || !res.student) {
          setErr(res.error || 'Login failed.');
        } else {
          onSuccess({
            token: res.token,
            student: res.student,
            attempts: res.attempts || [],
            payments: res.payments || [],
          });
          onClose();
        }
      }
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#1B1E27] shadow-2xl overflow-hidden safe-bottom">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#242836] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#23B98E]" strokeWidth={2.2} />
            </div>
            <h3
              className={
                isMy
                  ? 'font-my-heading text-lg font-bold text-[#F5F2EC] truncate'
                  : 'font-bold text-lg text-[#F5F2EC] truncate'
              }
            >
              {mode === 'register'
                ? isMy
                  ? 'ကျောင်းသားအကောင့် ဖွင့်မည်'
                  : 'Create Student Account'
                : isMy
                  ? 'အကောင့် ဝင်ရောက်မည်'
                  : 'Student Sign In'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer transition shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        <div className="px-6 pb-6 space-y-5">
          {/* Segmented Mode Pill */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#0D0F14]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErr('');
              }}
              className={`py-2.5 text-sm font-bold rounded-xl transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#242836] text-[#F5F2EC] shadow-sm'
                  : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'အကောင့်အသစ်' : 'New Account'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErr('');
              }}
              className={`py-2.5 text-sm font-bold rounded-xl transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#242836] text-[#F5F2EC] shadow-sm'
                  : 'text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
            >
              <span className={isMy ? 'font-my-heading' : ''}>
                {isMy ? 'အကောင့်ဝင်ရန်' : 'Sign In'}
              </span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                  isMy ? 'font-my-body' : ''
                }`}
              >
                {isMy ? 'ဖုန်းနံပါတ် (Email မလိုအပ်ပါ)' : 'Phone Number (No email needed)'}
              </label>
              <div className="relative">
                <Phone
                  className="w-4 h-4 text-[#A1A6B4] absolute left-4 top-1/2 -translate-y-1/2"
                  strokeWidth={2.2}
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09-xxxxxxxxx"
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm font-latin focus:border-[#23B98E] focus:outline-none transition"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label
                    className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                      isMy ? 'font-my-body' : ''
                    }`}
                  >
                    {isMy ? 'အမည်' : 'Full Name'}
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-[#A1A6B4] absolute left-4 top-1/2 -translate-y-1/2"
                      strokeWidth={2.2}
                    />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isMy ? 'ဥပမာ - မေသက်ခိုင်' : 'e.g. May Thet Khine'}
                      className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm focus:border-[#23B98E] focus:outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label
                    className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                      isMy ? 'font-my-body' : ''
                    }`}
                  >
                    {isMy ? 'ဖြေဆိုမည့် SSW လုပ်ငန်းကဏ္ဍ' : 'Target SSW Sector'}
                  </label>
                  <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] text-sm focus:border-[#23B98E] focus:outline-none transition"
                  >
                    <option value="kaigo_skills">Kaigo Nursing Care (介護)</option>
                    <option value="food_service">Food Service (外食業)</option>
                    <option value="food_mfg">Food Manufacturing (飲食料品製造)</option>
                    <option value="jft_hospitality">JFT-Basic A2 &amp; Hospitality (宿泊)</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label
                className={`block text-xs font-semibold text-[#A1A6B4] mb-1.5 ${
                  isMy ? 'font-my-body' : ''
                }`}
              >
                {isMy ? 'လျှို့ဝှက် PIN (ဂဏန်း ၄ လုံး)' : '4-Digit Secret PIN'}
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#A1A6B4] absolute left-4 top-1/2 -translate-y-1/2"
                  strokeWidth={2.2}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  maxLength={8}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="****"
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] text-sm font-latin focus:border-[#23B98E] focus:outline-none transition"
                />
              </div>
            </div>

            {err && (
              <div className="p-3.5 rounded-2xl bg-[#2D151B] border border-[#E5534B]/50 text-xs text-[#FFB3B0] font-my-body">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile btn-vermilion w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span className={isMy ? 'font-my-heading' : ''}>
                {mode === 'register'
                  ? isMy
                    ? 'အခမဲ့ အကောင့်ဖွင့်မည်'
                    : 'Create Free Account'
                  : isMy
                    ? 'အကောင့်ဝင်ရောက်မည်'
                    : 'Sign In'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
