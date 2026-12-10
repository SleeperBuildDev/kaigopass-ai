import React from 'react';
import { X, Download, Share, PlusSquare, Smartphone, WifiOff, CheckCircle2 } from 'lucide-react';

interface InstallSheetProps {
  open: boolean;
  onClose: () => void;
  lang: 'my' | 'en';
  deferredPrompt: { prompt: () => Promise<void> } | null;
  onAndroidInstall: () => void;
}

export const InstallSheet: React.FC<InstallSheetProps> = ({
  open,
  onClose,
  lang,
  deferredPrompt,
  onAndroidInstall,
}) => {
  if (!open) return null;

  const isMy = lang === 'my';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-t-[28px] sm:rounded-[28px] bg-[#1B1E27] shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto safe-bottom">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./icons/icon-192.png"
              alt="KaigoPass AI"
              className="w-10 h-10 rounded-xl shrink-0"
            />
            <div className="min-w-0">
              <h3
                className={
                  isMy
                    ? 'font-my-heading text-base sm:text-lg font-bold text-[#F5F2EC]'
                    : 'font-latin text-base sm:text-lg font-bold text-[#F5F2EC]'
                }
              >
                {isMy ? 'ဖုန်းပေါ်တွင် App အဖြစ် ထည့်သွင်းရန်' : 'Install KaigoPass AI on Your Phone'}
              </h3>
              <p className="text-xs text-[#A1A6B4]">Android Chrome &amp; iPhone Safari</p>
            </div>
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

        <div className="px-6 pb-6 space-y-4">
          {/* Calm Offline Value Callout */}
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#132A23]">
            <WifiOff className="w-5 h-5 text-[#23B98E] shrink-0 mt-0.5" strokeWidth={2.2} />
            <p className={isMy ? 'font-my-body text-sm text-[#F5F2EC]' : 'text-sm text-[#F5F2EC]'}>
              {isMy
                ? 'App အဖြစ် ထည့်သွင်းထားပါက မီးပျက်ချိန်နှင့် အင်တာနက်လိုင်းနှေးချိန်များတွင်ပါ CBT မေးခွန်း ၁,၂၅၀+ နှင့် Flashcards ၃၀၀ ကို Offline ဆက်လက်လေ့ကျင့်နိုင်ပါသည်။'
                : 'Installing adds a home-screen icon and caches all 1,250+ CBT questions and 300 flashcards for offline study during blackouts.'}
            </p>
          </div>

          {/* Android Section */}
          <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#23B98E]" strokeWidth={2.2} />
                <span className="font-bold text-sm text-[#F5F2EC]">Android (Chrome)</span>
              </div>
              <span className="text-xs text-[#23B98E] font-semibold">
                {isMy ? 'တစ်ချက်နှိပ် ထည့်ရန်' : 'One-Tap Install'}
              </span>
            </div>

            {deferredPrompt ? (
              <button
                type="button"
                onClick={onAndroidInstall}
                className="btn-tactile btn-jade w-full min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" strokeWidth={2.2} />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'Android ဖုန်းတွင် ချက်ချင်းထည့်သွင်းမည်' : 'Install Now on Android'}
                </span>
              </button>
            ) : (
              <ol className={`space-y-2.5 text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#23B98E] shrink-0 mt-1" strokeWidth={2.2} />
                  <span>
                    {isMy
                      ? '၁။ Chrome ဘရောက်ဇာ၏ ညာဘက်အပေါ်ထောင့်ရှိ အစက် ၃ စက် (Menu) ကို နှိပ်ပါ။'
                      : '1. Tap the three-dot menu at the top-right corner of Chrome.'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#23B98E] shrink-0 mt-1" strokeWidth={2.2} />
                  <span>
                    {isMy
                      ? '၂။ "Add to Home screen" သို့မဟုတ် "Install app" ကို ရွေးချယ်ပြီး Install နှိပ်ပါ။'
                      : '2. Select "Add to Home screen" or "Install app" and confirm.'}
                  </span>
                </li>
              </ol>
            )}
          </div>

          {/* iPhone Safari Section */}
          <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#E6AE4C]" strokeWidth={2.2} />
                <span className="font-bold text-sm text-[#F5F2EC]">iPhone / iPad (Safari)</span>
              </div>
              <span className="text-xs text-[#E6AE4C] font-semibold">
                {isMy ? '၃ စက္ကန့်' : '3-Second Setup'}
              </span>
            </div>

            <ol className={`space-y-2.5 text-sm text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
              <li className="flex items-start gap-2.5">
                <Share className="w-4 h-4 text-[#E6AE4C] shrink-0 mt-1" strokeWidth={2.2} />
                <span>
                  {isMy
                    ? '၁။ Safari ဖြင့် ဝင်ရောက်ပြီး ဖန်သားပြင်အောက်ခြေ အလယ်ရှိ Share ခလုတ်ကို နှိပ်ပါ။'
                    : '1. Open this site in Safari and tap the Share icon at the bottom center.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <PlusSquare className="w-4 h-4 text-[#E6AE4C] shrink-0 mt-1" strokeWidth={2.2} />
                <span>
                  {isMy
                    ? '၂။ အောက်သို့ဆွဲချပြီး "Add to Home Screen" ကို ရွေးချယ်ပါ။'
                    : '2. Scroll down and tap "Add to Home Screen".'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#23B98E] shrink-0 mt-1" strokeWidth={2.2} />
                <span>
                  {isMy
                    ? '၃။ ညာဘက်အပေါ်ရှိ "Add" ကို နှိပ်လိုက်ပါက iPhone တွင် App တစ်ခုလို အသုံးပြုနိုင်ပါပြီ။'
                    : '3. Tap "Add" at the top right to launch full-screen like a native iOS app.'}
                </span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
