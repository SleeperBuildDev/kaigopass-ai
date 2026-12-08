export type MarketingPlatform = 'facebook' | 'telegram' | 'tiktok';

export interface MarketingPost {
  id: string;
  platform: MarketingPlatform;
  category: string;
  title_en: string;
  title_my: string;
  best_time_mmt: string;
  hook: string;
  body: string;
  first_comment?: string;
  hashtags: string[];
  video_file?: string;
}

export const MARKETING_POSTS: MarketingPost[] = [
  // =========================================================================
  // FACEBOOK LAUNCH POSTS (5)
  // =========================================================================
  {
    id: 'FB-01',
    platform: 'facebook',
    category: 'Official Launch',
    title_en: 'Official Launch + Free 15-Min Diagnostic Hook',
    title_my: 'တရားဝင်မိတ်ဆက်ပို့စ် — ၁၅ မိနစ် အခမဲ့ Diagnostic',
    best_time_mmt: '7:30 PM - 9:00 PM MMT',
    hook: 'ဂျပန် Tokutei Ginou (SSW) စာမေးပွဲဖြေမည့်သူတိုင်း မဖြေခင် ၁၅ မိနစ် အခမဲ့စမ်းစစ်ကြည့်သင့်တဲ့ App အသစ် — KaigoPass AI တရားဝင်စတင်လိုက်ပါပြီ။',
    body: `ဂျပန် Tokutei Ginou (SSW) စာမေးပွဲဖြေမည့်သူတိုင်း မဖြေခင် ၁၅ မိနစ် အခမဲ့စမ်းစစ်ကြည့်သင့်တဲ့ App အသစ် — KaigoPass AI တရားဝင်စတင်လိုက်ပါပြီ။

မြန်မာနိုင်ငံမှာ Kaigo (介護)၊ Food Service (外食業)၊ Food Manufacturing (飲食料品製造) နဲ့ JFT-Basic စာမေးပွဲတွေ ဖြေဖို့ ပြင်ဆင်နေတဲ့ လူငယ်တော်တော်များများ ကြုံနေရတဲ့ ပြဿနာ ၃ ခု ရှိပါတယ်။

၁။ သင်တန်းကြေး ၁၈၅,၀၀၀ မှ ၂၅၀,၀၀၀ ကျပ်အထိ ကုန်ကျပေမယ့် Prometric CBT ကွန်ပျူတာစာမေးပွဲပုံစံအတိုင်း အချိန်ကိုက်လေ့ကျင့်ခွင့် မရတာ။
၂။ ဂျပန်စာမေးခွန်းအဖြေမှန်ကိုသာ အလွတ်ကျက်မိပြီး ဘာကြောင့်မှန်တယ်၊ ဘာကြောင့် ကျန်တဲ့ရွေးချယ်စရာတွေက ထောင်ချောက်ဖြစ်နေတယ်ဆိုတာ မြန်မာလို ရှင်းရှင်းလင်းလင်း မသိတာ။
၃။ စာမေးပွဲအောင်ပြီးမှ အလုပ်ရှင်အင်တာဗျူးမှာ Keigo (敬語) အသုံးအနှုန်းမှားလို့ အမှတ်လျော့ရတာ။

ဒါတွေအားလုံးကို ဖုန်းတစ်လုံးတည်းနဲ့ ဖြေရှင်းနိုင်ဖို့ KaigoPass AI ကို တည်ဆောက်ထားပါတယ်။

KaigoPass AI မှာ ဘာတွေပါဝင်သလဲ —
- Prometric ပုံစံ CBT Exam Simulator — ဘာသာရပ် ၅ မျိုးလုံးအတွက် မေးခွန်း ၁၂၀ ကျော်၊ Furigana ဖွင့်/ပိတ်ခလုတ်၊ မြန်မာဘာသာပြန်နှင့် အသေးစိတ်ရှင်းလင်းချက်
- AI Keigo Interview Dojo — တကယ့်ဂျပန်အလုပ်ရှင် အင်တာဗျူးအခြေအနေ ၁၂ မျိုး၊ ဂျပန်အသံထွက် 1.0x / 0.7x နှင့် ယဉ်ကျေးမှုအဆင့် အမှတ်ပေးစနစ်
- SSW Workplace Vocab Vault — လုပ်ငန်းခွင်သုံး Kanji နှင့် ဝေါဟာရ Flashcard ၁၅၀ ကတ်
- JIS စံချိန်မီ Rirekisho (履歴書) Builder — မြန်မာလိုဖြည့်ပြီး ဂျပန်စံချိန်မီ PDF Resume တန်းထုတ်နိုင်
- Android & iPhone Offline PWA — ရန်ကုန်မီးပျက်ချိန်၊ လိုင်းနှေးချိန်မှာပါ ဆက်လေ့ကျင့်နိုင်

ငွေတစ်ပြားမှ မကုန်ဘဲ အရင်စမ်းကြည့်နိုင်ပါတယ်။
Link ကိုနှိပ်ပြီး ၁၅ မိနစ် အခမဲ့ Prometric Diagnostic ကို အခုပဲ စမ်းဖြေကြည့်လိုက်ပါ — မိမိအားနည်းတဲ့ ကဏ္ဍနဲ့ အောင်မြင်နိုင်ခြေရာခိုင်နှုန်းကို ချက်ချင်းသိရပါမယ်။

အခမဲ့စမ်းဖြေရန် — https://sleeperbuilddev.github.io/kaigopass-ai/

(မှတ်ချက် — KaigoPass AI သည် စာမေးပွဲနှင့် ဘာသာစကားလေ့ကျင့်ရေး Software သာဖြစ်ပြီး ဗီဇာ သို့မဟုတ် အလုပ်အကိုင်အေဂျင်စီ ဝန်ဆောင်မှုမဟုတ်ပါ။)`,
    hashtags: ['#KaigoPassAI', '#JapanSSW', '#TokuteiGinou', '#KaigoMyanmar', '#SSWExam', '#JFTBasic', '#MyanmarToJapan'],
  },
  {
    id: 'FB-02',
    platform: 'facebook',
    category: 'Interactive Quiz',
    title_en: 'Interactive Kaigo Prometric Trick Question (Answer in Comments)',
    title_my: 'Kaigo ထောင်ချောက်မေးခွန်း — Dementia 帰宅願望',
    best_time_mmt: '12:30 PM - 1:30 PM MMT',
    hook: 'Kaigo စာမေးပွဲဖြေမယ့်သူ ၁၀ ယောက်မှာ ၇ ယောက် မှားတတ်တဲ့ Prometric ထောင်ချောက်မေးခွန်း — သင်ဆိုရင် ဘယ်တစ်ခုရွေးမလဲ။',
    body: `Kaigo စာမေးပွဲဖြေမယ့်သူ ၁၀ ယောက်မှာ ၇ ယောက် မှားတတ်တဲ့ Prometric ထောင်ချောက်မေးခွန်း — သင်ဆိုရင် ဘယ်တစ်ခုရွေးမလဲ။

[မေးခွန်း — 介護技能評価試験 / Dementia Care]
認知症のある利用者が夕方になると「家に帰ります」と言って落ち着かなくなった。介護職の対応として、最も適切なものを１つ選びなさい。

(မြန်မာလို — မှတ်ဉာဏ်ချို့ယွင်းရောဂါ 認知症 ရှိတဲ့ အဘိုးအဘွားတစ်ဦးက ညနေခင်းရောက်လာရင် 「အိမ်ပြန်မယ်」 လို့ပြောပြီး စိတ်မငြိမ်ဖြစ်လာပါတယ်။ ခိုင်းဂိုးဝန်ထမ်းအနေနဲ့ အသင့်လျော်ဆုံး ဘယ်လိုတုံ့ပြန်မလဲ။)

A) 「おうちが恋しいのですね」と気持ちを受け止め、温かいお茶をすすめるなどして安心感を与える。
(「အိမ်ကို သတိရနေတာလား」 လို့ ခံစားချက်ကို နားလည်လက်ခံပေးပြီး လက်ဖက်ရည်နွေးနွေးတိုက်ကာ စိတ်အေးချမ်းမှုပေးသည်။)

B) 「ここは施設なので帰れません」と強い口調で事実を説明して納得させる。
(「ဒီနေရာက ဂေဟာမို့ ပြန်လို့မရဘူး」 လို့ လေသံမာမာနဲ့ အမှန်တရားကို ရှင်းပြပြီး လက်ခံစေသည်။)

C) 外へ出て行かないように、黙って出入口の鍵を閉めて自室に閉じ込める。
(အပြင်မထွက်သွားအောင် ဘာမှမပြောဘဲ တံခါးသော့ခတ်ပြီး အခန်းထဲ ပိတ်ထားသည်။)

D) 「そんなことを言わないでください」と注意し、話題を無視して離れる。
(「အဲဒီလို မပြောပါနဲ့」 လို့ သတိပေးပြီး စကားလမ်းကြောင်းကို လျစ်လျူရှု၍ ထွက်သွားသည်။)

သင့်အဖြေ (A / B / C / D) ကို Comment မှာ အရင်ရေးခဲ့ပါ။
အဖြေမှန်နဲ့ ဂျပန် MHLW စည်းမျဉ်းအရ ကျန်တဲ့ရွေးချယ်စရာတွေ ဘာကြောင့် ဥပဒေနဲ့ပါ ငြိစွန်းနေသလဲဆိုတဲ့ အသေးစိတ်ရှင်းလင်းချက်ကို ပထမဆုံး Comment မှာ ဖော်ပြထားပါတယ်။

ဒီလို တကယ့် Prometric ပုံစံ မေးခွန်းတွေနဲ့ ၁၅ မိနစ် အခမဲ့စစ်ဆေးချင်ရင် ဒီမှာစမ်းဖြေပါ —
https://sleeperbuilddev.github.io/kaigopass-ai/`,
    first_comment: `အဖြေမှန် — (A) ဖြစ်ပါတယ်။

ဘာကြောင့်လဲ —
မှတ်ဉာဏ်ချို့ယွင်းရောဂါ (認知症) ရှိသူတွေ ညနေခင်းမှာ စိုးရိမ်စိတ်တက်ပြီး အိမ်ပြန်ချင်လာတာကို 帰宅願望 (きたくがんぼう) သို့မဟုတ် 夕暮れ症候群 (Sundowning) လို့ ခေါ်ပါတယ်။

- (A) မှန်ကန်ရခြင်း — MHLW စောင့်ရှောက်မှုမူအရ ခံစားချက်ကို မငြင်းပယ်ဘဲ နားလည်လက်ခံပေးခြင်း (受容・共感) နှင့် လက်ဖက်ရည်နွေးနွေးတိုက်ခြင်းကဲ့သို့ စိတ်အေးချမ်းရာဘက်သို့ ညင်သာစွာ အာရုံပြောင်းပေးခြင်းသည် အမှန်ကန်ဆုံးဖြစ်ပါတယ်။
- (B) မှားရခြင်း — အတင်းအကျပ် အမှန်တရားပြောပြီး ငြင်းဆိုခြင်းသည် စိုးရိမ်စိတ်နှင့် ဒေါသ (BPSD) ကို ပိုမိုပြင်းထန်စေပါတယ်။
- (C) မှားရခြင်း — အခန်းသော့ခတ်ပိတ်ထားခြင်းသည် ဂျပန်ဥပဒေအရ တရားမဝင် ခန္ဓာကိုယ်ချုပ်နှောင်ကန့်သတ်မှု (身体拘束) မြောက်ပါတယ်။

အလားတူ Kaigo နှင့် Food Service မေးခွန်း ၁၂၀ ကျော်ကို မြန်မာရှင်းလင်းချက်အပြည့်အစုံနဲ့ လေ့ကျင့်ရန် — https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#KaigoExam', '#KaigoSkills', '#JapanSSW', '#KaigoPassAI', '#PrometricQuiz', '#MyanmarCaregiver'],
  },
  {
    id: 'FB-03',
    platform: 'facebook',
    category: 'Keigo Interview Guide',
    title_en: '5 Keigo Mistakes That Fail Japan SSW Interviews',
    title_my: 'ဂျပန် SSW အင်တာဗျူးကျစေတတ်တဲ့ Keigo အမှား ၅ ခု',
    best_time_mmt: '8:00 PM MMT',
    hook: 'JFT-Basic နဲ့ SSW စာမေးပွဲအောင်ပြီးမှ ဂျပန်အလုပ်ရှင် အင်တာဗျူးမှာ ကျရှုံးသွားတတ်တဲ့ Keigo (敬語) အမှားကြီး ၅ ခု။',
    body: `JFT-Basic နဲ့ SSW စာမေးပွဲအောင်ပြီးမှ ဂျပန်အလုပ်ရှင် အင်တာဗျူးမှာ ကျရှုံးသွားတတ်တဲ့ Keigo (敬語) အမှားကြီး ၅ ခု။

ဂျပန်လုပ်ငန်းခွင် (အထူးသဖြင့် 介護 ဂေဟာများနဲ့ 外食業 စားသောက်ဆိုင်များ) က အင်တာဗျူးစစ်သူတွေဟာ ဂျပန်စာသဒ္ဒါထက် 「ယဉ်ကျေးမှုအဆင့်နဲ့ လူမှုဆက်ဆံရေးသိတတ်မှု (マナー・敬語)」 ကို ပိုပြီးအမှတ်ပေးပါတယ်။ မြန်မာကျောင်းသားတွေ အမှားအများဆုံး ၅ ချက်ကို စစ်ကြည့်ပါ —

၁။ ကိုယ့်နာမည်မိတ်ဆက်ရာမှာ 「〜です」 သက်သက်သုံးခြင်း
- ရှောင်ရန် — 「わたしは 〇〇 です。」 (သာမန်အဆင့်သာ)
- အမှန် — 「〇〇 と申します (もうします)。よろしくお願いいたします。」 (Kenjougo နှိမ့်ချယဉ်ကျေးမှု)

၂။ အင်တာဗျူးမေးခွန်းကို သဘောပေါက်ကြောင်း 「わかりました」 ဟု ဖြေခြင်း
- ရှောင်ရန် — 「はい、わかりました。」 (အထက်လူကြီးနဲ့ ဧည့်သည်ရှေ့မှာ လျော့ရဲသည်ဟု ယူဆခံရနိုင်)
- အမှန် — 「はい、かしこまりました。」 သို့မဟုတ် 「承知いたしました (しょうちいたしました)。」

၃။ ဧည့်သည် သို့မဟုတ် အဘိုးအဘွားကို နေရာချပေးရာမှာ 「座ってください」 ဟု ခိုင်းသလိုပြောခြင်း
- ရှောင်ရန် — 「ここに座ってください。」
- အမှန် — 「こちらにお掛けください (おかけください)。」 သို့မဟုတ် 「お席へご案内いたします。」

၄။ ဟင်းပွဲချပေးရာမှာ 「〜になります」 (Baito Keigo) မှားသုံးခြင်း
- ရှောင်ရန် — 「こちら、ハンバーグになります。」 (ပြောင်းလဲသွားသည်ဟု အဓိပ္ပာယ်ပေါက်၍ မှားယွင်း)
- အမှန် — 「お待たせいたしました。ハンバーグでございます。」

၅။ အမှားလုပ်မိချိန် 「すみません」 တစ်လုံးတည်း ပြောခြင်း
- ရှောင်ရန် — 「すみません、間違えました。」
- အမှန် — 「大変申し訳ございません (たいへんもうしわけございません)。すぐに確認いたします。」

စာအုပ်ထဲမှာ ဖတ်ရုံနဲ့ အင်တာဗျူးချိန်မှာ ပါးစပ်က တန်းမထွက်ပါဘူး။ အသံနဲ့ ထပ်ခါတလဲလဲ လေ့ကျင့်ထားမှ တကယ့် Zoom Interview မှာ မကြောက်မရွံ့ ဖြေနိုင်မှာပါ။

KaigoPass AI ရဲ့ AI Keigo Interview Dojo မှာ တကယ့် SSW အင်တာဗျူးအခြေအနေ ၁၂ မျိုးကို ဂျပန်အသံထွက် (ပုံမှန် 1.0x နဲ့ နှေးနှုန်း 0.7x) နားထောင်ပြီး ကိုယ်တိုင်အသံသွင်း သို့မဟုတ် စာရိုက်ဖြေဆိုကာ ယဉ်ကျေးမှုအမှတ် (Teineigo / Sonkeigo / Kenjougo) ကို ချက်ချင်းစစ်ဆေးနိုင်ပါတယ်။

အခမဲ့ Keigo Drill ၂ ခုကို အခုပဲ စမ်းလေ့ကျင့်ကြည့်ပါ —
https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#JapanInterview', '#Keigo', '#SSWInterview', '#KaigoPassAI', '#JapaneseForMyanmar', '#TokuteiGinou'],
  },
  {
    id: 'FB-04',
    platform: 'facebook',
    category: 'Offline PWA Advantage',
    title_en: 'Why Mobile PWA + Offline Study Beats Textbooks During Yangon Blackouts',
    title_my: 'ရန်ကုန်မီးပျက်ချိန် Offline Mobile PWA ဖြင့် စာမေးပွဲပြင်ဆင်နည်း',
    best_time_mmt: '9:00 PM MMT',
    hook: 'ရန်ကုန်မှာ ၄ နာရီလာ ၈ နာရီပျက် မီးပျက်နေချိန်၊ ဖုန်းလိုင်းပါ နှေးနေချိန်မှာ SSW စာမေးပွဲအတွက် ဘယ်လို ဆက်လေ့ကျင့်မလဲ။',
    body: `ရန်ကုန်မှာ ၄ နာရီလာ ၈ နာရီပျက် မီးပျက်နေချိန်၊ ဖုန်းလိုင်းပါ နှေးနေချိန်မှာ SSW စာမေးပွဲအတွက် ဘယ်လို ဆက်လေ့ကျင့်မလဲ။

စာမေးပွဲရက်က နီးလာပြီ၊ မီးကပျက်၊ Wi-Fi ကပြတ်၊ စာအုပ်အထူကြီးတွေ ဖတ်ဖို့ကလည်း ညဘက်မီးအလင်းရောင်မရှိ — ဒီအခြေအနေကို မြန်မာကျောင်းသားတိုင်း နေ့တိုင်းဖြတ်သန်းနေရပါတယ်။

စာအုပ်နဲ့ PDF ဖတ်တာထက် Offline Mobile App နဲ့ လေ့ကျင့်တာက ဘာကြောင့် စာမေးပွဲအောင်နှုန်း ပိုမြင့်သလဲ —

၁။ မီးပျက်ချိန်၊ ဘတ်စ်ကားစီးချိန်၊ အလုပ်နားချိန် ၁၀ မိနစ်ရတိုင်း ဖုန်းဖွင့်ပြီး တန်းဖြေနိုင်တယ်။
KaigoPass AI ကို Offline-first PWA အဖြစ် တည်ဆောက်ထားလို့ တစ်ကြိမ်ဖွင့်ပြီး ဖုန်း Home Screen မှာ Add လုပ်ထားရုံနဲ့ မေးခွန်း ၁၂၀ ကျော်နဲ့ Flashcard ၁၅၀ ကတ်ကို အင်တာနက်လိုင်းပြတ်နေချိန်မှာပါ ဆက်လက်လေ့ကျင့်နိုင်ပါတယ်။

၂။ Dark Midnight Exam Desk ဒီဇိုင်းကြောင့် မီးပျက်တဲ့အခန်းထဲမှာ မျက်စိမစူးဘူး၊ ဖုန်းဘက်ထရီလည်း ပိုခံတယ်။
စာရွက်ဖြူဖြူ၊ PDF ဖြူဖြူတွေလို မျက်လုံးမညောင်းစေဘဲ OLED ဖုန်းဘက်ထရီကို သက်သာစေတဲ့ Deep Indigo Dark UI နဲ့ မြန်မာစာ Padauk / Sanpya ဖောင့်တွေကို သေချာချိန်ညှိထားပါတယ်။

၃။ စာအုပ်လို အဖြေကို မျက်စိအောက်မှာ ခိုးကြည့်မိတာမျိုး မရှိဘူး — တကယ့် Prometric CBT အချိန်ကိုက်စနစ်နဲ့ လေ့ကျင့်ရတယ်။
အဖြေမှားသွားတာနဲ့ ဘယ် Kanji ကြောင့် မှားသွားသလဲ၊ ဘယ်အချက်က ထောင်ချောက်လဲဆိုတာ ချက်ချင်း မြန်မာလို ရှင်းပြပေးလို့ တစ်ခါမှားပြီးရင် နောက်တစ်ခါ မမေ့တော့ပါဘူး။

Android (Chrome -> Add to Home Screen) ရော iPhone (Safari -> Share -> Add to Home Screen) မှာပါ App Store / Play Store ဒေါင်းစရာမလိုဘဲ ၁၀ စက္ကန့်အတွင်း ဖုန်းထဲထည့်သွင်းနိုင်ပါတယ်။

ဒီညပဲ ဖုန်းထဲထည့်ပြီး ၁၅ မိနစ် အခမဲ့ Diagnostic စမ်းဖြေထားလိုက်ပါ —
https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#KaigoPassAI', '#OfflineStudy', '#SSWMyanmar', '#YangonStudents', '#KaigoPrep', '#JFTBasic'],
  },
  {
    id: 'FB-05',
    platform: 'facebook',
    category: 'JIS Rirekisho & Pro Offer',
    title_en: 'JIS Rirekisho Resume Guide + KBZPay Pro Pass Announcement',
    title_my: 'ဂျပန်စံချိန်မီ JIS 履歴書 လမ်းညွှန်နှင့် KBZPay Pro Plan များ',
    best_time_mmt: '7:00 PM MMT',
    hook: 'ဂျပန် SSW အလုပ်လျှောက်ရာမှာ စာမေးပွဲအောင်ရုံနဲ့ မပြီးသေးပါဘူး — ဂျပန်စံချိန်မီ JIS 履歴書 (Rirekisho) CV ကို စနစ်တကျ ရေးတတ်ဖို့လည်း အရေးကြီးပါတယ်။',
    body: `ဂျပန် SSW အလုပ်လျှောက်ရာမှာ စာမေးပွဲအောင်ရုံနဲ့ မပြီးသေးပါဘူး — ဂျပန်စံချိန်မီ JIS 履歴書 (Rirekisho) CV ကို စနစ်တကျ ရေးတတ်ဖို့လည်း အရေးကြီးပါတယ်။

မြန်မာလူငယ်အများစုဟာ Word သို့မဟုတ် Canva နဲ့ ရိုးရိုး CV တွေ ဆွဲပြီး ပို့မိကြပေမယ့် ဂျပန်အလုပ်ရှင်နဲ့ ဂေဟာအများစုက ဂျပန်စံချိန်မီ JIS 履歴書 ဖောင်ပုံစံကိုသာ တရားဝင်လက်ခံကြပါတယ်။

Rirekisho ဖြည့်ရာမှာ သတိထားရမယ့် အချက် ၄ ချက် —
- ခုနှစ်သက္ကရာဇ် (西暦 2026 年 သို့မဟုတ် 和暦 令和 8 年) ကို စာရွက်တစ်ခုလုံး တစ်ပုံစံတည်း ညီညွတ်အောင်ရေးရမည်။
- ပညာရေး (学歴) နဲ့ အလုပ်အတွေ့အကြုံ (職歴) ကို အချိန်စဉ်အလိုက် ခွဲရေးပြီး အဆုံးမှာ 「以上」 ဟု ပိတ်ရမည်။
- လျှောက်ထားရခြင်းအကြောင်းရင်း (志望動機) မှာ မိမိဘာကြောင့် ဂျပန်မှာ 介護 သို့မဟုတ် 外食業 လုပ်ချင်ကြောင်း တိကျတဲ့အကြောင်းပြချက် ပါရမည်။
- အောင်လက်မှတ် (免許・資格) မှာ JLPT / JFT-Basic နဲ့ SSW Exam ဖြေဆိုအောင်မြင်ထားတဲ့ လ/နှစ်ကို အတိအကျ ဖော်ပြရမည်။

KaigoPass AI Pro ထဲမှာ မြန်မာလို အဆင့်ဆင့်ဖြည့်သွင်းရုံနဲ့ ဂျပန်စံချိန်မီ JIS 履歴書 ကို ဖုန်းပေါ်ကနေတင် PDF တန်းထုတ်နိုင်တဲ့ Resume Studio ပါဝင်ပြီးသား ဖြစ်ပါတယ်။

KaigoPass AI Pro — KBZPay ဖြင့် လွယ်ကူစွာ ဝယ်ယူနိုင်သော Plan များ —
- Free Diagnostic — 0 MMK (၁၅ မိနစ် အခမဲ့ Diagnostic + နမူနာမေးခွန်း ၁၀ ပုဒ် + Keigo Drill ၂ ခု + Flashcard ၃၀ ကတ်)
- Monthly Pro — 45,000 MMK / ၁ လ (သင်တန်းကြေးများထက် ၇၅% သက်သာ — ဘာသာရပ် ၅ မျိုးလုံး မေးခွန်း ၁၂၀ ကျော် + Keigo ၁၂ မျိုး + Flashcard ၁၅၀ + JIS Rirekisho PDF)
- 60-Day Exam Pass — 95,000 MMK / ရက် ၆၀ (စာမေးပွဲနီးသူများအတွက် အသင့်လျော်ဆုံး — Full Pro + Exam-Week Mistake Clinic + Readiness Certificate)
- Japan Diaspora / SSW-2 Pass — 180,000 MMK / ရက် ၉၀ (ဂျပန်၊ ထိုင်း၊ မလေးရှားရောက် မြန်မာများအတွက်)

KBZPay ငွေလွှဲပြီး နောက်ဆုံး Transaction ID ဂဏန်း ၆ လုံးနှင့် ပြေစာပုံတင်လိုက်ရုံဖြင့် မနက် ၉:၀၀ မှ ည ၁၁:၀၀ အတွင်း ၁၅ မိနစ်အတွင်း စစ်ဆေးပြီး Pro ချက်ချင်းဖွင့်ပေးပါတယ်။

အရင်ဆုံး အခမဲ့စမ်းသုံးကြည့်ပြီးမှ ဆုံးဖြတ်ပါ —
https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#Rirekisho', '#JapanSSW', '#KaigoPassAI', '#KBZPay', '#KaigoMyanmar', '#SSWExamPrep'],
  },

  // =========================================================================
  // TELEGRAM CHANNEL POSTS (5)
  // =========================================================================
  {
    id: 'TG-01',
    platform: 'telegram',
    category: 'Pinned Welcome & Install Guide',
    title_en: 'Pinned Welcome & Android/iOS Offline App Install Guide',
    title_my: 'Telegram Channel ကြိုဆိုစာနှင့် Android/iPhone ထည့်သွင်းနည်း',
    best_time_mmt: 'Pin Permanently',
    hook: 'KaigoPass AI Official Telegram Channel မှ ကြိုဆိုပါတယ်။',
    body: `KaigoPass AI Official Telegram Channel မှ ကြိုဆိုပါတယ်။

ဤ Channel တွင် ဂျပန် Tokutei Ginou (SSW) စာမေးပွဲ (介護技能 / 介護日本語 / 外食業 / 飲食料品製造 / JFT-Basic) ဖြေဆိုမည့် မြန်မာကျောင်းသားများအတွက် —
- နေ့စဉ် Prometric ပုံစံ Quiz နှင့် မြန်မာရှင်းလင်းချက်
- စာမေးပွဲအမေးများဆုံး Kanji နှင့် လုပ်ငန်းခွင်ဝေါဟာရ မှတ်စုများ
- ဂျပန်အလုပ်ရှင် အင်တာဗျူး Keigo လမ်းညွှန်များ
- အထူး Promo Code နှင့် App Update သတင်းများကို နေ့စဉ် မျှဝေပေးနေပါသည်။

[အဆင့် ၁ — ၁၅ မိနစ် အခမဲ့ Diagnostic စမ်းဖြေရန်]
App Link -> https://sleeperbuilddev.github.io/kaigopass-ai/

[အဆင့် ၂ — ဖုန်း Home Screen တွင် Offline App အဖြစ် ထည့်သွင်းနည်း]
ရန်ကုန်မီးပျက်ချိန်နှင့် အင်တာနက်လိုင်းနှေးချိန်များတွင်ပါ ဆက်လက်လေ့ကျင့်နိုင်ရန် ဖုန်းတွင် Install လုပ်ထားပါ —

Android ဖုန်းအတွက် (Chrome Browser) —
1. Chrome ဖြင့် https://sleeperbuilddev.github.io/kaigopass-ai/ ကို ဖွင့်ပါ။
2. ညာဘက်အပေါ်ထောင့်ရှိ အစက် ၃ စက် (Menu) ကို နှိပ်ပါ။
3. "Add to Home screen" သို့မဟုတ် "Install app" ကို ရွေးပြီး Install နှိပ်ပါ။

iPhone / iPad အတွက် (Safari Browser) —
1. Safari ဖြင့် https://sleeperbuilddev.github.io/kaigopass-ai/ ကို ဖွင့်ပါ။
2. မျက်နှာပြင်အောက်ခြေ အလယ်ရှိ Share ခလုတ် (အပေါ်မြားပါ လေးထောင့်ကွက်) ကို နှိပ်ပါ။
3. အောက်သို့ဆွဲချပြီး "Add to Home Screen" ကို ရွေးကာ "Add" နှိပ်ပါ။

မှတ်ချက် — KaigoPass AI သည် စာမေးပွဲနှင့် ဘာသာစကားလေ့ကျင့်ရေး Software ဝန်ဆောင်မှုသာ ဖြစ်ပါသည်။ ဗီဇာအာမခံခြင်း သို့မဟုတ် အေဂျင်စီဝန်ဆောင်မှု မဟုတ်ပါ။`,
    hashtags: ['#KaigoPassAI', '#SSWMyanmar'],
  },
  {
    id: 'TG-02',
    platform: 'telegram',
    category: 'Daily Prometric Quiz #1',
    title_en: 'Daily Prometric Quiz #1 — Kaigo Body Mechanics (KS-02)',
    title_my: 'နေ့စဉ် Quiz #01 — ခိုင်းဂိုး Body Mechanics နှင့် ခါးနာကာကွယ်ရေး',
    best_time_mmt: '1:00 PM MMT',
    hook: '[Daily Prometric Quiz #01 — 介護技能評価試験 / Body Mechanics]',
    body: `[Daily Prometric Quiz #01 — 介護技能評価試験 / Body Mechanics]

မေးခွန်း —
ボディメカニクスを活用した腰痛予防の姿勢として、正しいものを１つ選びなさい。

(မြန်မာလို — Body Mechanics ကို အသုံးချ၍ ခါးနာခြင်းမှ ကာကွယ်သည့် ကိုယ်နေဟန်ထားအဖြစ် မှန်ကန်သောတစ်ခုကို ရွေးချယ်ပါ။)

A) 両足を閉じて立ち、支持基底面を狭くする。
(ခြေထောက်နှစ်ဖက်ကို စုရပ်၍ ထောက်ကန်ဧရိယာကို ကျဉ်းအောင်ထားသည်။)

B) 膝を伸ばしたまま、腰を深く曲げて持ち上げる。
(ဒူးကို ဖြောင့်ထားလျက် ခါးကို နက်နက်ကုန်း၍ မတင်သည်။)

C) 足を前後に広く開き、膝を曲げて重心を低くする。
(ခြေထောက်ကို ရှေ့နောက်ကျယ်ကျယ်ချဲပြီး ဒူးကွေး၍ ဆွဲငင်အားဗဟိုကို နိမ့်အောင်ထားသည်။)

D) 利用者との距離を十分に離して、腕の力だけで支える。
(စောင့်ရှောက်ခံရသူနှင့် အကွာအဝေးခွာထားပြီး လက်မောင်းအားသက်သက်ဖြင့် ထိန်းမသည်။)

---
[အဖြေမှန်နှင့် ရှင်းလင်းချက် — Spoiler ဖွင့်ဖတ်ပါ]
||အဖြေမှန် — (C) ဖြစ်ပါသည်။
Body Mechanics မူအရ ခြေထောက်ကို ရှေ့နောက်ကျယ်ကျယ်ချဲခြင်းဖြင့် ထောက်ကန်ဧရိယာ (支持基底面 - しじきていめん) ကို ကျယ်စေပြီး ဒူးကွေး၍ ဆွဲငင်အားဗဟို (重心 - じゅうしん) ကို နိမ့်ထားမှသာ ခါးရိုးပေါ် ဝန်အားမကျဘဲ ဘေးကင်းစွာ ရွှေ့ပြောင်းကူညီနိုင်ပါသည်။||

Key Kanji မှတ်စု —
- 支持基底面 (しじきていめん) — ခြေထောက်ဖြင့် ထောက်ကန်ထားသော ကြမ်းပြင်ဧရိယာ
- 重心 (じゅうしん) — ခန္ဓာကိုယ်၏ ဆွဲငင်အားဗဟိုချက်
- 腰痛予防 (ようつうよぼう) — ခါးနာခြင်းမှ ကာကွယ်ခြင်း

CBT အချိန်ကိုက်လေ့ကျင့်ရန် -> https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#DailyQuiz', '#KaigoSkills', '#KaigoPassAI'],
  },
  {
    id: 'TG-03',
    platform: 'telegram',
    category: 'Daily Prometric Quiz #2',
    title_en: 'Daily Prometric Quiz #2 — Food Service Norovirus HACCP (FS-02)',
    title_my: 'နေ့စဉ် Quiz #02 — 外食業 Norovirus ပိုးသတ်နည်း',
    best_time_mmt: '1:00 PM MMT',
    hook: '[Daily Prometric Quiz #02 — 外食業 / HACCP & Hygiene]',
    body: `[Daily Prometric Quiz #02 — 外食業 / HACCP & Hygiene]

မေးခွန်း —
ノロウイルスの消毒や予防について、正しいものはどれですか。

(မြန်မာလို — Norovirus ပိုးသတ်ခြင်းနှင့် ကာကွယ်ခြင်းနှင့်ပတ်သက်၍ မှန်ကန်သောအချက်မှာ အဘယ်နည်း။)

A) アルコール消毒だけで完全に死滅させられる。
(အယ်လ်ကိုဟောဖြန်းရုံဖြင့် လုံးဝသေစေနိုင်သည်။)

B) 食品の中心温度を85〜90℃で90秒以上加熱し、器具は次亜塩素酸ナトリウムで消毒する。
(အစားအစာအလယ်အပူချိန် 85-90℃ တွင် စက္ကန့် ၉၀ နှင့်အထက် အပူပေးပြီး ပစ္စည်းများကို Sodium Hypochlorite ဖြင့် ပိုးသတ်ရမည်။)

C) 冷蔵庫で冷やせばノロウイルスは死滅する。
(ရေခဲသေတ္တာထဲတွင် အအေးခံထားပါက Norovirus သေသွားသည်။)

D) 流水で5秒間すすぐだけで十分に予防できる。
(ရေစီးအောက်တွင် ၅ စက္ကန့်ဆေးရုံဖြင့် လုံလောက်စွာ ကာကွယ်နိုင်သည်။)

---
[အဖြေမှန်နှင့် ရှင်းလင်းချက် — Spoiler ဖွင့်ဖတ်ပါ]
||အဖြေမှန် — (B) ဖြစ်ပါသည်။
外食業 (Food Service) စာမေးပွဲမှာ အမေးအများဆုံး ထောင်ချောက်က Norovirus ကို Alcohol နဲ့ သတ်လို့ရတယ်လို့ မှားဖြေမိတာပါ။ Norovirus သည် အယ်လ်ကိုဟောဖြင့် မသေပါ။ အလယ်အပူချိန် (中心温度) 85-90℃ တွင် စက္ကန့် ၉၀ နှင့်အထက် အပူပေးခြင်းနှင့် 次亜塩素酸ナトリウム (Sodium Hypochlorite) ဖြင့်သာ ပိုးသတ်နိုင်ပါသည်။||

Key Kanji မှတ်စု —
- 消毒 (しょうどく) — ပိုးသတ်ခြင်း
- 中心温度 (ちゅうしんおんど) — အစားအစာ၏ အလယ်အပူချိန်
- 次亜塩素酸ナトリウム (じあえんそさんなとりうむ) — ဆိုဒီယမ်ဟိုက်ပိုကလိုရိုက် ပိုးသတ်ဆေး

Food Service & HACCP မေးခွန်းအပြည့်အစုံလေ့ကျင့်ရန် -> https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#DailyQuiz', '#FoodServiceSSW', '#HACCP', '#KaigoPassAI'],
  },
  {
    id: 'TG-04',
    platform: 'telegram',
    category: 'Vocabulary Cheat Sheet',
    title_en: 'Kaigo Essential Vocabulary Cheat Sheet (20 Critical Kanji)',
    title_my: '介護 စာမေးပွဲအတွက် မဖြစ်မနေကျက်ရမည့် Kanji ၂၀ လုံး',
    best_time_mmt: '8:00 PM MMT',
    hook: '[KaigoPass AI Cheat Sheet — 介護 စာမေးပွဲအတွက် မဖြစ်မနေကျက်ရမည့် Kanji ၂၀ လုံး]',
    body: `[KaigoPass AI Cheat Sheet — 介護 စာမေးပွဲအတွက် မဖြစ်မနေကျက်ရမည့် Kanji ၂၀ လုံး]

Save ထားပြီး ဘတ်စ်ကားစီးချိန်၊ အားလပ်ချိန်တိုင်း ၅ မိနစ် ပြန်ဖတ်ပါ —

[၁။ အခြေခံမူနှင့် လူ့ဂုဏ်သိက္ခာ]
1. 自立支援 (じりつしえん) — ကိုယ်တိုင်ရပ်တည်နိုင်အောင် ကူညီပံ့ပိုးခြင်း
2. 尊厳 (そんげん) — လူ့ဂုဏ်သိက္ခာ
3. 残存能力 (ざんそんのうりょく) — ကျန်ရှိနေသော ကိုယ်တိုင်လုပ်နိုင်စွမ်း
4. 守秘義務 (しゅひぎむ) — ကိုယ်ရေးအချက်အလက် လျှို့ဝှက်ထိန်းသိမ်းရန် တာဝန်
5. 身体拘束 (しんたいこうそく) — ခန္ဓာကိုယ်ချုပ်နှောင်ကန့်သတ်ခြင်း (ဥပဒေအရ တားမြစ်)

[၂။ ခန္ဓာကိုယ်နှင့် ရွှေ့ပြောင်းကူညီခြင်း]
6. 支持基底面 (しじきていめん) — ခြေထောက်ဖြင့် ထောက်ကန်ထားသော ကြမ်းပြင်ဧရိယာ
7. 重心 (じゅうしん) — ဆွဲငင်အားဗဟိုချက်
8. 移乗 (いじょう) — ကုတင်မှ ဘီးတပ်ကုလားထိုင် စသဖြင့် ပြောင်းရွှေ့ပေးခြင်း
9. 健側 (けんそく) — ကျန်းမာကောင်းမွန်သောဘက် (မသန်စွမ်းခြင်းမရှိသည့်ဘက်)
10. 患側 (かんそく) — ရောဂါ သို့မဟုတ် လေဖြတ်ထားသောဘက် (脱健着患 မှတ်ထားပါ)

[၃။ အစာကျွေးခြင်းနှင့် ကျန်းမာရေးစောင့်ရှောက်မှု]
11. 誤嚥 (ごえん) — အစာ သို့မဟုတ် အရည် လေပြွန်ထဲ မှားဝင်ခြင်း (သီးခြင်း)
12. 嚥下 (えんげ) — အစာရေစာ မျိုချခြင်း
13. 褥瘡 (じょくそう) — အိပ်ရာနာ (Bedsores / Pressure ulcer)
14. 体位変換 (たいいへんかん) — ၂ နာရီတစ်ကြိမ် ကိုယ်နေဟန်ထား လှည့်ပြောင်းပေးခြင်း
15. バイタルサイン — အသက်ရှင်မှုလက္ခဏာများ (အပူချိန်၊ သွေးပေါင်၊ နှလုံးခုန်၊ အသက်ရှူနှုန်း)

[၄။ မှတ်ဉာဏ်ချို့ယွင်းရောဂါနှင့် ရောဂါပိုးကာကွယ်ခြင်း]
16. 認知症 (にんちしょう) — မှတ်ဉာဏ်ချို့ယွင်းရောဂါ (Dementia)
17. 受容 (じゅよう) — ခံစားချက်ကို ငြင်းပယ်ခြင်းမပြုဘဲ နားလည်လက်ခံပေးခြင်း
18. 帰宅願望 (きたくがんぼう) — အိမ်ပြန်လိုသော ဆန္ဒဖြစ်ပေါ်ခြင်း
19. 感染症 (かんせんしょう) — ကူးစက်ရောဂါ
20. 申し送り (もうしおくり) — အလုပ်ချိန်အဆိုင်းပြောင်း လွှဲပြောင်းအစီရင်ခံခြင်း (Shift handover)

ဒီဝေါဟာရတွေအပါအဝင် အသံထွက်ပါ Flashcard ၁၅၀ ကတ်ကို Offline လေ့ကျင့်ရန် ->
https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#KaigoKanji', '#KaigoJapanese', '#KaigoPassAI'],
  },
  {
    id: 'TG-05',
    platform: 'telegram',
    category: 'Promo & KBZPay Pro',
    title_en: 'KBZPay Pro & Promo Code KAIGO7FREE Announcement',
    title_my: '၇ ရက် အခမဲ့ Pro Promo Code (KAIGO7FREE) နှင့် KBZPay Plans',
    best_time_mmt: '7:30 PM MMT',
    hook: '[Launch Special — ၇ ရက် အခမဲ့ Pro စမ်းသုံးခွင့် Promo Code: KAIGO7FREE]',
    body: `[Launch Special — ၇ ရက် အခမဲ့ Pro စမ်းသုံးခွင့် Promo Code: KAIGO7FREE]

KaigoPass AI Telegram Channel ကို စောစီးစွာ Join ထားပေးတဲ့ ညီအစ်ကိုမောင်နှမများအတွက် အထူးအခွင့်အရေး —

ငွေမပေးခင် Pro Feature အားလုံးကို ကိုယ်တိုင်စမ်းသုံးကြည့်နိုင်ဖို့ Promo Code [ KAIGO7FREE ] ကို ဖွင့်ပေးလိုက်ပါပြီ။

KAIGO7FREE ဖြင့် ၇ ရက်အတွင်း အပြည့်အစုံ သုံးနိုင်မည့် Feature များ —
- ဘာသာရပ် ၅ မျိုးလုံး (Kaigo Skills / Kaigo Japanese / Food Service / Food Mfg / JFT-Basic) CBT မေးခွန်း ၁၂၀ ကျော်
- AI Keigo Interview Dojo ၁၂ မျိုးလုံး (အသံထွက် 1.0x / 0.7x + AI အမှတ်ပေးစနစ်)
- SSW Flashcard ၁၅၀ ကတ် အပြည့်အစုံ
- JIS 履歴書 (Rirekisho) PDF Resume ထုတ်ယူနိုင်ခွင့်

[Code အသုံးပြုနည်း — ၃၀ စက္ကန့်]
1. https://sleeperbuilddev.github.io/kaigopass-ai/ ကို ဖွင့်ပြီး ဖုန်းနံပါတ် + PIN ၄ လုံးဖြင့် အကောင့်ဖွင့်ပါ။
2. "Upgrade / Pro" ကဏ္ဍထဲဝင်ပြီး Promo Code အကွက်တွင် KAIGO7FREE ဟု ရိုက်ထည့်ကာ Redeem နှိပ်ပါ။

[စာမေးပွဲအောင်တဲ့အထိ ဆက်လက်လေ့ကျင့်လိုသူများအတွက် KBZPay Pro Plans]
- Monthly Pro (30 Days) — 45,000 MMK
- 60-Day Exam Pass — 95,000 MMK (အထူးတန်ဆုံး — Readiness Certificate + Mistake Clinic ပါဝင်)
- Japan Diaspora / SSW-2 Pass (90 Days) — 180,000 MMK
- Japanese Language School Bulk Pack (30 Seats / mo) — 600,000 MMK

KBZPay ငွေလွှဲပြီး နောက်ဆုံး 6-digit TxID နှင့် ပြေစာတင်ပေးရုံဖြင့် မနက် ၉:၀၀ မှ ည ၁၁:၀၀ အတွင်း ၁၅ မိနစ်အတွင်း Pro ဖွင့်ပေးပါသည်။

အခုပဲ KAIGO7FREE ကို စမ်းသုံးကြည့်ပါ -> https://sleeperbuilddev.github.io/kaigopass-ai/`,
    hashtags: ['#KAIGO7FREE', '#KBZPay', '#KaigoPassAI', '#JapanSSW'],
  },

  // =========================================================================
  // TIKTOK / REELS FACELESS VIDEO SCRIPTS (5)
  // =========================================================================
  {
    id: 'TT-01',
    platform: 'tiktok',
    category: 'Kaigo Dementia Quiz',
    title_en: 'TikTok Script #1 — Kaigo Dementia Sundowning Trap (KS-03)',
    title_my: 'TikTok ဗီဒီယို #1 — 認知症 အိမ်ပြန်ချင်သူ ထောင်ချောက်မေးခွန်း',
    best_time_mmt: '7:30 PM MMT',
    video_file: 'marketing/videos/tiktok_01_kaigo_dementia.mp4',
    hook: 'ခိုင်းဂိုးစာမေးပွဲဖြေသူ ၁၀ ယောက်မှာ ၈ ယောက် မှားတတ်တဲ့ မေးခွန်းတစ်ခုကို စမ်းဖြေကြည့်ပါ။',
    body: `[Video: tiktok_01_kaigo_dementia.mp4 | 1080x1920 | ~22s]

Shot 1 (Hook - Burmese VO):
"ခိုင်းဂိုးစာမေးပွဲဖြေသူ ၁၀ ယောက်မှာ ၈ ယောက် မှားတတ်တဲ့ မေးခွန်းတစ်ခုကို စမ်းဖြေကြည့်ပါ။"

Shot 2 (Question - Japanese Nanami VO):
"認知症のある利用者が夕方になると、家に帰りますと言って落ち着かなくなった。最も適切な対応はどれですか。"
Options: A (Accept & comfort with warm tea) / B (Firmly refuse) / C (Lock the door) / D (Scold & ignore)

Shot 3 (5s Animated Torii Crimson Countdown):
Timer 5 -> 4 -> 3 -> 2 -> 1 with studio tick SFX.

Shot 4 (Imperial Gold Reveal - Burmese VO):
"အဖြေမှန်က A ဖြစ်ပါတယ်။ ခံစားချက်ကို မငြင်းပယ်ဘဲ နားလည်လက်ခံပေးပြီး စိတ်အေးချမ်းအောင် အာရုံပြောင်းပေးရပါမယ်။"

Shot 5 (CTA):
"Bio Link မှာ ၁၅ မိနစ် အခမဲ့ စမ်းဖြေကြည့်ပါ။"

---
[Ready TikTok Caption]
ခိုင်းဂိုးစာမေးပွဲဖြေမယ့်သူ ၁၀ ယောက်မှာ ၈ ယောက် မှားတတ်တဲ့ 認知症 (Dementia) မေးခွန်း — သင် မှန်သွားလား Comment မှာ ရေးခဲ့ပါ။ ၁၅ မိနစ် အခမဲ့ Prometric Diagnostic ကို Bio Link မှာ စမ်းဖြေနိုင်ပါတယ်။`,
    hashtags: ['#KaigoMyanmar', '#JapanSSW', '#TokuteiGinou', '#KaigoPassAI', '#PrometricExam', '#JapaneseQuiz'],
  },
  {
    id: 'TT-02',
    platform: 'tiktok',
    category: 'Kaigo Body Mechanics Quiz',
    title_en: 'TikTok Script #2 — Kaigo Body Mechanics & Back Safety (KS-02)',
    title_my: 'TikTok ဗီဒီယို #2 — Body Mechanics ခါးနာကာကွယ်ရေး မေးခွန်း',
    best_time_mmt: '7:30 PM MMT',
    video_file: 'marketing/videos/tiktok_02_kaigo_mobility.mp4',
    hook: 'ခိုင်းဂိုးစာမေးပွဲမှာ မဖြစ်မနေပါတဲ့ ခါးနာကာကွယ်ရေး Body Mechanics မေးခွန်းကို ဖြေကြည့်ပါ။',
    body: `[Video: tiktok_02_kaigo_mobility.mp4 | 1080x1920 | ~22s]

Shot 1 (Hook - Burmese VO):
"ခိုင်းဂိုးစာမေးပွဲမှာ မဖြစ်မနေပါတဲ့ ခါးနာကာကွယ်ရေး Body Mechanics မေးခွန်းကို ဖြေကြည့်ပါ။"

Shot 2 (Question - Japanese Nanami VO):
"ボディメカニクスを活用した腰痛予防の姿勢として、正しいものはどれですか。"
Options: A (Feet together) / B (Straight knees, bend waist) / C (Wide stance, bend knees, low center of gravity) / D (Stand far, lift with arms)

Shot 3 (5s Animated Torii Crimson Countdown):
Timer 5 -> 4 -> 3 -> 2 -> 1 with studio tick SFX.

Shot 4 (Imperial Gold Reveal - Burmese VO):
"အဖြေမှန်က C ဖြစ်ပါတယ်။ ခြေထောက်ကို ရှေ့နောက်ကျယ်ကျယ်ချဲပြီး ဒူးကွေးကာ ဆွဲငင်အားဗဟိုကို နိမ့်ထားရပါမယ်။"

Shot 5 (CTA):
"KaigoPass AI မှာ အခမဲ့ စမ်းဖြေကြည့်ပါ။"

---
[Ready TikTok Caption]
支持基底面 (ထောက်ကန်ဧရိယာ) နဲ့ 重心 (ဆွဲငင်အားဗဟို) ကို သိထားရင် ခိုင်းဂိုးစာမေးပွဲမှာ အမှတ်အသေရပါပြီ။ Bio Link မှာ မေးခွန်း ၁၂၀ ကျော်နဲ့ စမ်းဖြေကြည့်ပါ။`,
    hashtags: ['#KaigoSkills', '#BodyMechanics', '#JapanSSW', '#KaigoPassAI', '#MyanmarToJapan'],
  },
  {
    id: 'TT-03',
    platform: 'tiktok',
    category: 'Food Service HACCP Quiz',
    title_en: 'TikTok Script #3 — Food Service HACCP Danger Temperature Zone (FS-03)',
    title_my: 'TikTok ဗီဒီယို #3 — 外食業 HACCP အန္တရာယ်အပူချိန်ဇုန် မေးခွန်း',
    best_time_mmt: '7:30 PM MMT',
    video_file: 'marketing/videos/tiktok_03_food_haccp.mp4',
    hook: 'ဂျပန်စားသောက်ဆိုင် SSW စာမေးပွဲမှာ အမေးအများဆုံး HACCP အပူချိန်မေးခွန်းကို ဖြေကြည့်ပါ။',
    body: `[Video: tiktok_03_food_haccp.mp4 | 1080x1920 | ~22s]

Shot 1 (Hook - Burmese VO):
"ဂျပန်စားသောက်ဆိုင် SSW စာမေးပွဲမှာ အမေးအများဆုံး HACCP အပူချိန်မေးခွန်းကို ဖြေကြည့်ပါ။"

Shot 2 (Question - Japanese Nanami VO):
"食中毒菌が最も増えやすい危険温度帯は、おおよそ何度から何度ですか。"
Options: A (-18℃ to 0℃) / B (0℃ to 10℃) / C (10℃ to 60℃) / D (75℃ to 100℃)

Shot 3 (5s Animated Torii Crimson Countdown):
Timer 5 -> 4 -> 3 -> 2 -> 1 with studio tick SFX.

Shot 4 (Imperial Gold Reveal - Burmese VO):
"အဖြေမှန်က C — ၁၀ ဒီဂရီမှ ၆၀ ဒီဂရီစင်တီဂရိတ် ဖြစ်ပါတယ်။ အအေးစာကို ၁၀ ဒီဂရီအောက်၊ အပူစာကို ၆၅ ဒီဂရီအထက် ထိန်းသိမ်းရပါမယ်။"

Shot 5 (CTA):
"Bio Link မှာ Food Service စာမေးပွဲ အခမဲ့ စမ်းဖြေကြည့်ပါ။"

---
[Ready TikTok Caption]
外食業 (Food Service) SSW စာမေးပွဲဖြေမယ့်သူတွေ 危険温度帯 (10℃ - 60℃) ကို မမေ့ပါနဲ့။ ၁၅ မိနစ် အခမဲ့ Diagnostic ကို Bio Link မှာ ဖြေကြည့်ပါ။`,
    hashtags: ['#FoodServiceSSW', '#HACCP', '#JapanSSW', '#KaigoPassAI', '#Gaishoku', '#MyanmarInJapan'],
  },
  {
    id: 'TT-04',
    platform: 'tiktok',
    category: 'Keigo Interview Tips',
    title_en: 'TikTok Script #4 — 3 Keigo Phrases That Cost Points in SSW Interviews',
    title_my: 'TikTok ဗီဒီယို #4 — ဂျပန်အင်တာဗျူးမှာ အမှတ်လျော့စေတဲ့ Keigo ၃ ခွန်း',
    best_time_mmt: '8:00 PM MMT',
    hook: 'ဂျပန် SSW အင်တာဗျူးမှာ အမှတ်မလျော့ချင်ရင် ဒီ Keigo အမှား ၃ ခုကို ချက်ချင်းပြင်ပါ။',
    body: `[Faceless Script | 1080x1920 | ~24s]

Shot 1 (Hook - Burmese VO):
"ဂျပန် SSW အင်တာဗျူးမှာ အမှတ်မလျော့ချင်ရင် ဒီ Keigo အမှား ၃ ခုကို ချက်ချင်းပြင်ပါ။"

Shot 2 (Mistake 1 - JP + MY):
Wrong: わかりました -> Right: かしこまりました / 承知いたしました
"သဘောပေါက်ကြောင်းပြောရင် わかりました အစား かしこまりました လို့ သုံးပါ။"

Shot 3 (Mistake 2 - JP + MY):
Wrong: ハンバーグになります -> Right: ハンバーグでございます
"ဟင်းပွဲချပေးရင် 〜になります မသုံးဘဲ 〜でございます လို့ ပြောပါ။"

Shot 4 (Mistake 3 - JP + MY):
Wrong: すみません -> Right: 大変申し訳ございません
"အလုပ်ခွင်အမှားတောင်းပန်ရင် 申し訳ございません ကို သုံးပါ။"

Shot 5 (CTA):
"KaigoPass AI ရဲ့ AI Keigo Dojo မှာ ကိုယ်တိုင်အသံထွက် စမ်းလေ့ကျင့်ကြည့်ပါ။"

---
[Ready TikTok Caption]
စာမေးပွဲအောင်ပြီးမှ အင်တာဗျူးမှာ Keigo အမှားကြောင့် မကျရအောင် Save ထားပြီး လေ့ကျင့်ပါ။ AI Keigo Dojo အခမဲ့စမ်းသုံးရန် Bio Link ကို နှိပ်ပါ။`,
    hashtags: ['#Keigo', '#JapanInterview', '#SSWInterview', '#KaigoPassAI', '#JapaneseLearningMyanmar'],
  },
  {
    id: 'TT-05',
    platform: 'tiktok',
    category: 'Kaigo Meal Safety Quiz',
    title_en: 'TikTok Script #5 — Kaigo Meal Assistance & Aspiration Prevention (KS-04)',
    title_my: 'TikTok ဗီဒီယို #5 — 誤嚥予防 အစာသီးခြင်းကာကွယ်ရေး ကိုယ်နေဟန်ထား',
    best_time_mmt: '7:30 PM MMT',
    hook: 'ခိုင်းဂိုးအစာကျွေးကူညီရာမှာ အစာသီးခြင်းကာကွယ်ဖို့ ဘယ်ကိုယ်နေဟန်ထားက အမှန်လဲ။',
    body: `[Faceless Script | 1080x1920 | ~22s]

Shot 1 (Hook - Burmese VO):
"ခိုင်းဂိုးအစာကျွေးကူညီရာမှာ အစာသီးခြင်းကာကွယ်ဖို့ ဘယ်ကိုယ်နေဟန်ထားက အမှန်လဲ။"

Shot 2 (Question - Japanese Nanami VO):
"食事介助において、誤嚥を予防するための適切な姿勢として、正しいものはどれですか。"
Options: A (Chin raised back) / B (Shallow seat, feet floating) / C (Staff standing above) / D (Deep seat, feet flat on floor, chin slightly tucked)

Shot 3 (5s Animated Torii Crimson Countdown):
Timer 5 -> 4 -> 3 -> 2 -> 1 with studio tick SFX.

Shot 4 (Imperial Gold Reveal - Burmese VO):
"အဖြေမှန်က D ဖြစ်ပါတယ်။ မေးစေ့မော့ထားရင် အစာသီးလွယ်လို့ ခြေဖဝါးကြမ်းထိပြီး မေးစေ့ကို အနည်းငယ်ငုံ့ထားပေးရပါမယ်။"

Shot 5 (CTA):
"Bio Link မှာ ၁၅ မိနစ် အခမဲ့ Diagnostic ဖြေကြည့်ပါ။"

---
[Ready TikTok Caption]
誤嚥 (ごえん - အစာသီးခြင်း) ကာကွယ်ရေးမေးခွန်းက Kaigo စာမေးပွဲမှာ အမြဲပါပါတယ်။ 頸部前屈 (မေးစေ့အနည်းငယ်ငုံ့) လို့ မှတ်ထားပါ။ Bio Link မှာ အခမဲ့စမ်းဖြေပါ။`,
    hashtags: ['#KaigoExam', '#KaigoSkills', '#JapanSSW', '#KaigoPassAI', '#MyanmarCaregiver'],
  },
];
