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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#0E1525] border border-slate-700/60 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <img src="./icons/icon-192.png" alt="KaigoPass AI" className="w-9 h-9 rounded-lg border border-slate-700" />
            <div>
              <h3 className={isMy ? 'font-my-heading text-base font-bold text-white' : 'font-latin text-base font-bold text-white'}>
                {isMy ? 'ဖုန်းပေါ်တွင် App အဖြစ် ထည့်သွင်းရန်' : 'Install KaigoPass AI on Your Phone'}
              </h3>
              <p className="text-xs text-slate-400">Android Chrome &amp; iPhone Safari (PWA)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#151F35] border border-[#22C59B]/25">
            <WifiOff className="w-5 h-5 text-[#22C59B] shrink-0 mt-0.5" />
            <p className={isMy ? 'font-my-body text-sm text-slate-200' : 'text-sm text-slate-200'}>
              {isMy
                ? 'App အဖြစ် ထည့်သွင်းထားပါက ရန်ကုန်မီးပျက်ချိန်နှင့် အင်တာနက်လိုင်းနှေးချိန်များတွင်ပါ CBT မေးခွန်း ၁၂၀+ နှင့် Flashcards များကို Offline ဆက်လက်လေ့ကျင့်နိုင်ပါသည်။'
                : 'Installing adds a home-screen icon and caches all 120+ CBT questions and flashcards for offline study during Yangon blackouts.'}
            </p>
          </div>

          {/* Android Section */}
          <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#22C59B]" />
                <span className="font-semibold text-sm text-white">Android (Chrome)</span>
              </div>
              <span className="text-xs text-[#22C59B] font-medium">One-Tap Install</span>
            </div>
            {deferredPrompt ? (
              <button
                type="button"
                onClick={onAndroidInstall}
                className="w-full py-3 px-4 rounded-xl bg-[#E64860] hover:bg-[#d63d54] text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span className={isMy ? 'font-my-heading' : ''}>
                  {isMy ? 'Android ဖုန်းတွင် ချက်ချင်းထည့်သွင်းမည်' : 'Install Now on Android'}
                </span>
              </button>
            ) : (
              <ol className={`space-y-2 text-sm text-slate-300 ${isMy ? 'font-my-body' : ''}`}>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#22C59B] shrink-0 mt-1" />
                  <span>
                    {isMy
                      ? '၁။ Chrome ဘရောက်ဇာ၏ ညာဘက်အပေါ်ထောင့်ရှိ အစက် ၃ စက် (Menu) ကို နှိပ်ပါ။'
                      : '1. Tap the three-dot menu at the top-right corner of Chrome.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#22C59B] shrink-0 mt-1" />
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
          <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#EAB354]" />
                <span className="font-semibold text-sm text-white">iPhone / iPad (Safari)</span>
              </div>
              <span className="text-xs text-[#EAB354] font-medium">3-Second Setup</span>
            </div>
            <ol className={`space-y-2.5 text-sm text-slate-300 ${isMy ? 'font-my-body' : ''}`}>
              <li className="flex items-start gap-2.5">
                <Share className="w-4 h-4 text-[#EAB354] shrink-0 mt-1" />
                <span>
                  {isMy
                    ? '၁။ Safari ဖြင့် ဝင်ရောက်ပြီး ဖန်သားပြင်အောက်ခြေ အလယ်ရှိ Share ခလုတ်ကို နှိပ်ပါ။'
                    : '1. Open this site in Safari and tap the Share icon at the bottom center.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <PlusSquare className="w-4 h-4 text-[#EAB354] shrink-0 mt-1" />
                <span>
                  {isMy
                    ? '၂။ အောက်သို့ဆွဲချပြီး "Add to Home Screen" ကို ရွေးချယ်ပါ။'
                    : '2. Scroll down and tap "Add to Home Screen".'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#22C59B] shrink-0 mt-1" />
                <span>
                  {isMy
                    ? '၃။ ညာဘက်အပေါ်ရှိ "Add" ကို နှိပ်လိုက်ပါက iPhone တွင် App တစ်ခုလို အသုံးပြုနိုင်ပါပြီ။'
                    : '3. Tap "Add" at the top right. KaigoPass AI now launches full-screen like a native iOS app.'}
                </span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
