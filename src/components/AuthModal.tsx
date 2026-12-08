import React, { useState } from 'react';
import { X, Phone, User, Lock, ShieldCheck, Loader2 } from 'lucide-react';
import { loginStudent, registerStudent, type StudentProfile, type ExamAttemptRecord, type PaymentRecord } from '../lib/api';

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-[#0E1525] border border-slate-700/60 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#E64860]" />
            <h3 className={isMy ? 'font-my-heading text-base font-bold text-white' : 'font-bold text-base text-white'}>
              {mode === 'register'
                ? isMy ? 'ကျောင်းသားအကောင့်အသစ် ဖွင့်မည်' : 'Create Student Account'
                : isMy ? 'ကျောင်းသားအကောင့် ဝင်ရောက်မည်' : 'Student Sign In'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#070B14] border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => { setMode('register'); setErr(''); }}
              className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                mode === 'register' ? 'bg-[#151F35] text-white border border-slate-700' : 'text-slate-400'
              }`}
            >
              {isMy ? 'အကောင့်အသစ်' : 'New Account'}
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setErr(''); }}
              className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                mode === 'login' ? 'bg-[#151F35] text-white border border-slate-700' : 'text-slate-400'
              }`}
            >
              {isMy ? 'အကောင့်ဝင်ရန်' : 'Sign In'}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={`block text-xs text-slate-300 mb-1.5 ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? 'ဖုန်းနံပါတ် (Email မလိုအပ်ပါ)' : 'Phone Number (No email needed)'}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09-xxxxxxxxx"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#070B14] border border-slate-700/80 text-white text-sm focus:border-[#E64860] focus:outline-none"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className={`block text-xs text-slate-300 mb-1.5 ${isMy ? 'font-my-body' : ''}`}>
                    {isMy ? 'အမည်' : 'Full Name'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isMy ? 'ဥပမာ - မေသက်ခိုင်' : 'e.g. May Thet Khine'}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#070B14] border border-slate-700/80 text-white text-sm focus:border-[#E64860] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className={`block text-xs text-slate-300 mb-1.5 ${isMy ? 'font-my-body' : ''}`}>
                    {isMy ? 'ဖြေဆိုမည့် SSW လုပ်ငန်းကဏ္ဍ' : 'Target SSW Sector'}
                  </label>
                  <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#070B14] border border-slate-700/80 text-white text-sm focus:border-[#E64860] focus:outline-none"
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
              <label className={`block text-xs text-slate-300 mb-1.5 ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? 'လျှို့ဝှက် PIN (ဂဏန်း ၄ လုံး)' : '4-Digit Secret PIN'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  maxLength={8}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="****"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#070B14] border border-slate-700/80 text-white text-sm tracking-widest focus:border-[#E64860] focus:outline-none"
                />
              </div>
            </div>

            {err && (
              <div className="p-3 rounded-xl bg-[#E64860]/15 border border-[#E64860]/40 text-xs text-[#ff8fa0] font-my-body">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#E64860] hover:bg-[#d63d54] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span className={isMy ? 'font-my-heading' : ''}>
                {mode === 'register'
                  ? isMy ? 'အခမဲ့ အကောင့်ဖွင့်မည်' : 'Create Free Account'
                  : isMy ? 'အကောင့်ဝင်ရောက်မည်' : 'Sign In'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
