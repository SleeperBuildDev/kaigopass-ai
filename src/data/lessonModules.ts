export type LessonSector =
  | 'kaigo_skills'
  | 'kaigo_japanese'
  | 'food_service'
  | 'food_mfg'
  | 'jft_hospitality';

export interface LessonModule {
  id: string; // 'LM-01' .. 'LM-25'
  unitNumber: number; // 1 .. 25
  sector: LessonSector;
  title_my: string;
  title_en: string;
  title_ja: string;
  summary_my: string;
  summary_en: string;
  durationMin: number;
  recommendedBatch: number; // 1..10
  isFree: boolean; // first unit of each sector = true (5 free starter lessons)
  keyPoints_my: string[]; // 4 crisp Burmese Sensei study rules/facts with Japanese terms
  keyPoints_en: string[]; // 4 crisp English study rules/facts
  vocabHighlights: { kanji: string; reading: string; my: string }[]; // 3 essential words
}

export const LESSON_MODULES: LessonModule[] = [
  // =========================================================================
  // KAIGO SKILLS (介護技能評価試験) — 5 Units (LM-01 .. LM-05)
  // =========================================================================
  {
    id: 'LM-01',
    unitNumber: 1,
    sector: 'kaigo_skills',
    title_my: 'လူ့ဂုဏ်သိက္ခာ၊ ကိုယ်ပိုင်စွမ်းရည်ပံ့ပိုးမှုနှင့် ICF ကျင့်ဝတ်',
    title_en: 'Dignity, Independence Support & ICF Care Ethics',
    title_ja: '尊厳の保持・自立支援とICF・介護倫理',
    summary_my:
      'ဂျပန်介護စာမေးပွဲ၏ အခြေခံအကျဆုံးဖြစ်သော 尊厳の保持 (ဂုဏ်သိက္ခာထိန်းသိမ်းခြင်း)၊ 自立支援 (ကိုယ်တိုင်လုပ်နိုင်စွမ်းပံ့ပိုးခြင်း)၊ ICF ဘဝလုပ်ဆောင်နိုင်စွမ်းမော်ဒယ်နှင့် ကိုယ်ရေးလုံခြုံမှုကျင့်ဝတ်များကို စနစ်တကျလေ့လာပါ။',
    summary_en:
      'Master the core foundations of the Japan SSW Kaigo exam: preserving human dignity, supporting residual independence, applying the WHO ICF model, and upholding privacy and abuse-prevention ethics.',
    durationMin: 12,
    recommendedBatch: 1,
    isFree: true,
    keyPoints_my: [
      '自立支援 ဆိုသည်မှာ အားလုံးကိုဝန်ထမ်းကလုပ်ပေးခြင်းမဟုတ်ဘဲ အဘိုးအဘွားကိုယ်တိုင်လုပ်နိုင်သောစွမ်းရည် (残存機能) ကို အသုံးချစေပြီး မလုပ်နိုင်သောအပိုင်းကိုသာ ကူညီပေးခြင်းဖြစ်သည်။',
      'ICF (国際生活機能分類) တွင် 健康状態၊ 心身機能・身体構造၊ 活動၊ 参加 နှင့် 環境因子・個人因子 ဟူသောအချက် ၆ ချက် အပြန်အလှန်ဆက်စပ်နေပြီး "မလုပ်နိုင်သည်" ထက် "လုပ်နိုင်သည်" ကို ဦးစားပေးကြည့်ရသည်။',
      '守秘義務 (လျှို့ဝှက်ချက်ထိန်းသိမ်းရန်တာဝန်) သည် အလုပ်မှထွက်ပြီးနောက်ပိုင်းတွင်ပင် ဆက်လက်တည်ရှိပြီး အဘိုးအဘွားအချက်အလက်ကို SNS သို့မဟုတ် မိသားစုပြင်ပတွင် လုံးဝမပြောရပါ။',
      '身体拘束 (အတင်းအကျပ်ချုပ်နှောင်ခြင်း) ကို မူအားဖြင့်တားမြစ်ထားပြီး အိပ်ရာဘေးတန်း ၄ ဖက်ပတ်ကာခြင်း၊ ဘီးတပ်ကုလားထိုင်ခါးပတ်ဖြင့်ချည်ခြင်းတို့သည် လူ့အခွင့်အရေးချိုးဖောက်မှုဖြစ်နိုင်သည်။',
    ],
    keyPoints_en: [
      'Independence support (Jiritsu Shien) means leveraging the resident’s remaining abilities rather than doing everything for them, assisting only where needed.',
      'The ICF model links Health Condition, Body Functions, Activity, Participation, Environmental Factors, and Personal Factors, focusing on strengths and life participation.',
      'Confidentiality (Shuhi Gimu) continues even after leaving employment; resident records or photos must never be shared casually or posted on social media.',
      'Physical restraint (Shintai Kousoku)—such as surrounding a bed with four rails or tying a resident to a wheelchair—is strictly prohibited except under rare emergency criteria.',
    ],
    vocabHighlights: [
      { kanji: '尊厳の保持', reading: 'そんげんのほじ', my: 'လူ့ဂုဏ်သိက္ခာထိန်းသိမ်းခြင်း' },
      { kanji: '自立支援', reading: 'じりつしえん', my: 'ကိုယ်တိုင်လုပ်နိုင်စွမ်းပံ့ပိုးမှု' },
      { kanji: '守秘義務', reading: 'しゅひぎむ', my: 'လျှို့ဝှက်ချက်ထိန်းသိမ်းရန်တာဝန်' },
    ],
  },
  {
    id: 'LM-02',
    unitNumber: 2,
    sector: 'kaigo_skills',
    title_my: 'Body Mechanics နှင့် ကိုယ်တစ်ခြမ်းလေဖြတ်သူ ရွှေ့ပြောင်းကူညီမှု',
    title_en: 'Body Mechanics & Hemiplegia Mobility Care',
    title_ja: 'ボディメカニクスと片麻痺の移動・移乗介護',
    summary_my:
      'ခါးနာဒဏ်ရာကင်းဝေးစေမည့် ボディメカニクス စည်းမျဉ်း ၈ ချက်၊ ကိုယ်တစ်ခြမ်းလေဖြတ်သူ (片麻痺) အတွက် 脱健着患 အဝတ်လဲနည်း၊ တောင်ဝှေး/လှေကားတက်ဆင်းနည်းနှင့် ဘီးတပ်ကုလားထိုင်ရွှေ့ပြောင်းနည်းများကို လေ့လာပါ။',
    summary_en:
      'Learn the 8 Body Mechanics principles to prevent back injury, hemiplegia dressing rules (healthy side off, affected side on), safe cane/stair sequencing, and wheelchair transfer safety.',
    durationMin: 15,
    recommendedBatch: 2,
    isFree: false,
    keyPoints_my: [
      'ボディメカニクス အခြေခံတွင် ခြေထောက်ချဲ၍ 支持基底面 (ထောက်တည်ဧရိယာ) ကို ကျယ်စေခြင်း၊ ဒူးကွေး၍ 重心 (ဗဟိုချက်) ကို နှိမ့်ခြင်း၊ ခန္ဓာကိုယ်ချင်းနီးကပ်စေခြင်းနှင့် ခါးမလိမ်ဘဲ ခြေထောက်အားသုံးခြင်းတို့ ပါဝင်သည်။',
      'အဝတ်လဲကူညီရာတွင် 脱健着患 (ချွတ်လျှင် 健側 ကောင်းဘက်မှစ၊ ဝတ်လျှင် 患側 လေဖြတ်ဘက်မှစ) စည်းမျဉ်းကို စာမေးပွဲတွင် အမြဲမေးလေ့ရှိသည်။',
      'တောင်ဝှေး (杖) ကို 健側 လက်ဖြင့်ကိုင်ရပြီး စောင့်ရှောက်သူသည် 患側 ဘက်အနောက်နားတွင် ရပ်ကူညီရသည်။ လှေကားတက်လျှင် 杖 → 健側 → 患側၊ လှေကားဆင်းလျှင် 杖 → 患側 → 健側 အစီအစဉ်ဖြစ်သည်။',
      'ဘီးတပ်ကုလားထိုင် (車椅子) သို့ 移乗 မလုပ်မီ ဘရိတ် (ブレーキ) နှစ်ဖက်လုံးချခြင်း၊ ခြေနင်းပြား (フットサポート) ခေါက်တင်ခြင်းနှင့် 健側 ဘက်တွင် ၂၀-၃၀ ဒီဂရီစောင်းထားခြင်းတို့ကို မဖြစ်မနေစစ်ဆေးရမည်။',
    ],
    keyPoints_en: [
      'Core Body Mechanics: widen your base of support, lower your center of gravity by bending knees, stay close to the resident, avoid twisting the spine, and slide horizontally instead of lifting.',
      'Hemiplegia dressing rule (Dakken-Chakkan): undress the healthy side (Kensoku) first, and put sleeves on the affected/paralyzed side (Kansoku) first.',
      'Hold the cane in the healthy hand while the caregiver stands slightly behind on the affected side. Stairs: UP = Cane, Healthy, Affected; DOWN = Cane, Affected, Healthy.',
      'Before any wheelchair transfer, lock both brakes, fold up the footrests, and angle the wheelchair 20-30 degrees on the resident’s healthy side.',
    ],
    vocabHighlights: [
      { kanji: '支持基底面', reading: 'しじきていめん', my: 'ခန္ဓာကိုယ်ထောက်တည်ဧရိယာ' },
      { kanji: '脱健着患', reading: 'だっけんちゃっかん', my: 'ကောင်းဘက်ချွတ်・ထိခိုက်ဘက်ဝတ်' },
      { kanji: '片麻痺', reading: 'かたまひ', my: 'ကိုယ်တစ်ခြမ်းလေဖြတ်ခြင်း' },
    ],
  },
  {
    id: 'LM-03',
    unitNumber: 3,
    sector: 'kaigo_skills',
    title_my: 'မှတ်ဉာဏ်ချို့ယွင်းရောဂါ (認知症) နှင့် စာနာဆက်သွယ်မှု',
    title_en: 'Dementia Understanding & Empathetic Communication',
    title_ja: '認知症の理解と寄り添うコミュニケーション',
    summary_my:
      '認知症 ၏ 中核症状 (အဓိကလက္ခဏာ) နှင့် BPSD (အပြုအမူနှင့်စိတ်ပိုင်းဆိုင်ရာလက္ခဏာ) ကွာခြားချက်၊ Alzheimer/Vascular/Lewy Body အမျိုးအစားများနှင့် ငြင်းဆန်ခြင်းမပြုဘဲ နှစ်သိမ့်ဆက်သွယ်နည်းကို လေ့လာပါ။',
    summary_en:
      'Differentiate core dementia symptoms from BPSD, recognize major dementia types (Alzheimer, Vascular, Lewy Body), and practice calm, non-confrontational validation and redirection.',
    durationMin: 14,
    recommendedBatch: 3,
    isFree: false,
    keyPoints_my: [
      '中核症状 တွင် 記憶障害 (မှတ်ဉာဏ်ပျောက်ခြင်း)၊ 見当識障害 (အချိန်/နေရာ/လူ မခွဲခြားနိုင်ခြင်း) နှင့် 実行機能障害 ပါဝင်ပြီး၊ BPSD တွင် 徘徊 (လျှောက်သွားခြင်း) နှင့် もの盗られ妄想 (ပစ္စည်းခိုးခံရသည်ထင်ခြင်း) တို့ ပါဝင်သည်။',
      'アルツハイマー型認知症 သည် အဖြစ်အများဆုံးဖြစ်ပြီး မကြာသေးမီကအဖြစ်အပျက်ကိုမေ့လွယ်သည်။ レビー小体型認知症 တွင် ထင်ယောင်ထင်မှားမြင်ခြင်း (幻視) နှင့် ပါကင်ဆန်လက္ခဏာများ တွဲဖြစ်တတ်သည်။',
      'မှတ်ဉာဏ်ချို့ယွင်းသူက "အိမ်ပြန်မယ်" သို့မဟုတ် "ပိုက်ဆံအိတ်ပျောက်သွားပြီ" ဟုပြောလျှင် 否定 (တိုက်ရိုက်ငြင်းဆန်ခြင်း) လုံးဝမလုပ်ရ။ 受容・共感 (ခံစားချက်ကိုလက်ခံစာနာ) ပြီး အတူရှာပေးခြင်း သို့မဟုတ် အာရုံပြောင်းပေးရမည်။',
      'စကားပြောရာတွင် အနောက်မှရုတ်တရက်မခေါ်ဘဲ ရှေ့တည့်တည့်မှ မျက်လုံးချင်းတစ်တန်းတည်း (同じ目線) ထား၍ တိုတောင်းရှင်းလင်းသောစကားလုံးများဖြင့် ညင်သာစွာပြောရမည်။',
    ],
    keyPoints_en: [
      'Core symptoms include memory loss, disorientation (time/place/person), and impaired judgment; BPSD (behavioral/psychological symptoms) include wandering and theft delusions.',
      'Alzheimer’s is the most common type (recent memory loss first); Lewy Body Dementia notably features vivid visual hallucinations and Parkinson-like stiffness.',
      'Never argue with or flatly deny a dementia resident’s reality; validate their emotion first (empathy), stay calm, and gently redirect attention.',
      'Approach from the front within their line of sight, match their eye level, speak slowly in short sentences, and use warm non-verbal cues.',
    ],
    vocabHighlights: [
      { kanji: '見当識障害', reading: 'けんとうしきしょうがい', my: 'အချိန်・နေရာ・လူ ခွဲခြားမှုချို့ယွင်းခြင်း' },
      { kanji: '受容と共感', reading: 'じゅようときょうかん', my: 'လက်ခံခြင်းနှင့် စာနာနားလည်ခြင်း' },
      { kanji: '行動・心理症状', reading: 'こうどうしんりしょうじょう', my: 'အပြုအမူနှင့်စိတ်ပိုင်းဆိုင်ရာလက္ခဏာ (BPSD)' },
    ],
  },
  {
    id: 'LM-04',
    unitNumber: 4,
    sector: 'kaigo_skills',
    title_my: 'အစာကျွေးခြင်း၊ အစာသီးကာကွယ်ခြင်း၊ ရေချိုးနှင့် အိမ်သာကူညီမှု',
    title_en: 'Meal/Dysphagia, Bathing & Elimination Support',
    title_ja: '食事・嚥下・入浴・排泄の生活支援技術',
    summary_my:
      '誤嚥 (အစာသီးခြင်း) ကာကွယ်သည့် စားသောက်ပုံအနေအထား၊ ရေချိုးရာတွင် ヒートショック (အပူချိန်ရုတ်တရက်ပြောင်းလဲမှု) ကာကွယ်နည်းနှင့် ဂုဏ်သိက္ခာထိန်းသိမ်းသော 排泄介助 နည်းစနစ်များကို လေ့လာပါ။',
    summary_en:
      'Master safe feeding posture to prevent aspiration pneumonia, heat-shock prevention during bathing, and privacy-first toileting and diaper care techniques.',
    durationMin: 16,
    recommendedBatch: 4,
    isFree: false,
    keyPoints_my: [
      '食事介助 တွင် ခြေဖဝါးကြမ်းထိပြီး မေးစေ့အနည်းငယ်ငုံ့သောအနေအထား (顎を引く) ထားရမည်။ ကိုယ်တစ်ခြမ်းလေဖြတ်သူကို 健側 ပါးစပ်ခြမ်းမှကျွေးပြီး မျိုချပြီးမှ နောက်တစ်လုတ်ခွံ့ရမည်။',
      'အစာစားပြီးတိုင်း 口腔ケア (ခံတွင်းသန့်ရှင်းရေး) ပြုလုပ်ခြင်းနှင့် အရည်သီးလွယ်သူအား とろみ (အပျစ်ဆေး) ထည့်ပေးခြင်းသည် 誤嚥性肺炎 (အစာသီးအဆုတ်ရောင်) ကို ကာကွယ်ပေးသည်။',
      '入浴介助 မတိုင်မီ バイタルサイン စစ်ဆေးပြီး အစာစားပြီးချက်ချင်းရေမချိုးစေရ။ အဝတ်လဲခန်းနှင့် ရေချိုးခန်းအပူချိန်ကွာဟမှုကြောင့်ဖြစ်သော ヒートショック ကာကွယ်ရန် အခန်းကိုကြိုနွေးထားပြီး ရေကို 足元 (ခြေထောက်) မှစလောင်းရမည်။',
      '排泄介助 တွင် လိုက်ကာ/တံခါးပိတ်၍ プライバシー ထိန်းသိမ်းရမည်။ အမျိုးသမီးများကို ဆီးလမ်းကြောင်းပိုးဝင်မှုကာကွယ်ရန် အရှေ့မှအနောက်သို့ (前から後ろへ) သုတ်ပေးပြီး ဆီး/ဝမ်းအရောင်နှင့်အကြိမ်ရေကို မှတ်တမ်းတင်ရမည်။',
    ],
    keyPoints_en: [
      'Seat residents upright with feet flat and chin slightly tucked to prevent aspiration; place food on the unaffected side of the mouth and confirm swallowing before the next bite.',
      'Consistent oral hygiene after meals and properly thickened liquids (Toromi) are essential defenses against aspiration pneumonia.',
      'Before bathing, check vital signs, avoid bathing immediately after meals, warm the changing room to prevent Heat Shock, keep water around 38-41C, and pour from feet upward.',
      'Protect privacy during toileting by closing curtains and doors; wipe females front-to-back to prevent urinary tract infections and observe output color and frequency.',
    ],
    vocabHighlights: [
      { kanji: '誤嚥性肺炎', reading: 'ごえんせいはいえん', my: 'အစာသီးအဆုတ်ရောင်ရောဂါ' },
      { kanji: 'ヒートショック', reading: 'ひーとしょっく', my: 'အပူအအေးကွာဟ၍ သွေးပေါင်ရုတ်တရက်ပြောင်းခြင်း' },
      { kanji: '排泄介助', reading: 'はいせつかいじょ', my: 'အိမ်သာသွား/သေးခံလဲ ကူညီပေးခြင်း' },
    ],
  },
  {
    id: 'LM-05',
    unitNumber: 5,
    sector: 'kaigo_skills',
    title_my: 'バイタル စစ်ဆေးခြင်း၊ ကူးစက်ရောဂါကာကွယ်မှုနှင့် ဘေးအန္တရာယ်စီမံခန့်ခွဲမှု',
    title_en: 'Vitals Observation, Infection Control & Safety',
    title_ja: 'バイタル観察・感染予防とリスクマネジメント',
    summary_my:
      'သွေးပေါင်ချိန်၊ အပူချိန်၊ သွေးခုန်နှုန်း၊ SpO2 ပုံမှန်တန်ဖိုးများ၊ 標準予防策 (Standard Precautions)၊ ノロウイルス ပိုးသတ်နည်းနှင့် ヒヤリハット မတော်တဆမှုကာကွယ်ရေးကို လေ့လာပါ။',
    summary_en:
      'Review normal vital sign ranges, Standard Precautions, Norovirus disinfection with sodium hypochlorite, pressure ulcer prevention, and Hiyari-Hatto risk reporting.',
    durationMin: 15,
    recommendedBatch: 5,
    isFree: false,
    keyPoints_my: [
      'バイタルサイン တွင် 体温 (ကိုယ်အပူချိန်)၊ 脈拍 (တစ်မိနစ် ၆၀-၁၀၀ ခန့်)၊ 呼吸 (၁၂-၂၀ ကြိမ်)၊ 血圧 (သွေးပေါင်) နှင့် SpO2 (ပုံမှန် 96-99%) တို့ကို အဘိုးအဘွားတစ်ဦးချင်းစီ၏ ပုံမှန်တန်ဖိုး (平熱・普段の値) နှင့် နှိုင်းယှဉ်စစ်ဆေးရမည်။',
      '標準予防策 (Standard Precautions) အရ လူတိုင်း၏ သွေး၊ တံတွေး၊ ဆီး၊ ဝမ်း၊ အန်ဖတ်အားလုံးကို ကူးစက်နိုင်ခြေရှိသည်ဟုမှတ်ယူပြီး လက်အိတ်ဝတ်ခြင်းနှင့် 1ケア1手洗い ကို တိကျစွာလိုက်နာရမည်။',
      'ノロウイルス သည် အယ်လ်ကိုဟောဖြင့် မသေနိုင်သောကြောင့် အန်ဖတ်/ဝမ်းရှင်းလင်းရာတွင် 次亜塩素酸ナトリウム (ဆိုဒီယမ်ဟိုက်ပိုကလိုရိုက်) ကို အသုံးပြုပြီး လေဝင်လေထွက်ကောင်းအောင် ပြုလုပ်ရမည်။',
      '褥瘡 (အိပ်ရာနာ) ကာကွယ်ရန် ၂ နာရီတစ်ကြိမ် 体位変換 လုပ်ပေးရမည်ဖြစ်ပြီး ဖြစ်လုနီးပါးအဖြစ်အပျက် (ヒヤリハット) များကို ဖုံးကွယ်မထားဘဲ ချက်ချင်းမျှဝေမှသာ ကြီးမားသောမတော်တဆမှုကို တားဆီးနိုင်မည်။',
    ],
    keyPoints_en: [
      'Always evaluate vital signs (Temp, Pulse 60-100 bpm, Resp 12-20/min, BP, SpO2 96-99%) against each individual resident’s normal baseline.',
      'Under Standard Precautions, treat all blood, body fluids, and excretions as potentially infectious, wearing disposable gloves and washing hands between every care task.',
      'Alcohol sanitizer is ineffective against Norovirus; disinfect vomit or stool spills using properly diluted sodium hypochlorite while ventilating the room.',
      'Reposition bedridden residents roughly every 2 hours to prevent pressure ulcers, and report every near-miss (Hiyari-Hatto) openly to prevent major accidents.',
    ],
    vocabHighlights: [
      { kanji: '標準予防策', reading: 'ひょうじゅんよぼうさく', my: 'အခြေခံကူးစက်ရောဂါကာကွယ်ရေးမူဝါဒ' },
      { kanji: '体位変換', reading: 'たいいへんかん', my: 'အိပ်ရာပေါ် ကိုယ်အနေအထားလှည့်ပေးခြင်း' },
      { kanji: 'ヒヤリハット', reading: 'ひやりはっと', my: 'မတော်တဆဖြစ်လုနီးပါးအဖြစ်အပျက်' },
    ],
  },

  // =========================================================================
  // KAIGO JAPANESE (介護日本語評価試験) — 5 Units (LM-06 .. LM-10)
  // =========================================================================
  {
    id: 'LM-06',
    unitNumber: 6,
    sector: 'kaigo_japanese',
    title_my: 'စောင့်ရှောက်ရေးအခြေခံ Kanji များနှင့် ဂေဟာအတွင်း သတိပေးဆိုင်းဘုတ်များ',
    title_en: 'Essential Care Kanji & Workplace Facility Signs',
    title_ja: '介護の基本漢字と施設内の表示・標識',
    summary_my:
      '介護日本語 စာမေးပွဲတွင် အမေးအများဆုံး နေ့စဉ်စောင့်ရှောက်မှု Kanji အတွဲများ၊ ဂေဟာအခန်းအမည်များနှင့် အန္တရာယ်သတိပေးဆိုင်းဘုတ်များကို ဖတ်ရှုနားလည်နိုင်အောင် လေ့ကျင့်ပါ။',
    summary_en:
      'Build instant recognition of high-frequency caregiving Kanji compounds, room labels, and workplace safety notices tested on the Nursing Care Japanese Exam.',
    durationMin: 10,
    recommendedBatch: 1,
    isFree: true,
    keyPoints_my: [
      'နေ့စဉ်လုပ်ငန်းစဉ် Kanji အတွဲများဖြစ်သော 移乗 (နေရာကူးပြောင်း)၊ 移動 (သွားလာ)၊ 清拭 (ရေပတ်တိုက်)၊ 排泄 (ဆီး/ဝမ်းစွန့်)၊ 服薬 (ဆေးသောက်) တို့၏ အသံထွက်နှင့်အဓိပ္ပာယ်ကို တွဲမှတ်ထားရမည်။',
      'ဂေဟာအတွင်းဆိုင်းဘုတ်များဖြစ်သော 立入禁止 (မဝင်ရ)၊ 土足厳禁 (ဖိနပ်မစီးဝင်ရ)၊ 関係者以外立入禁止 (သက်ဆိုင်သူမှအပ မဝင်ရ) နှင့် 段差注意 (အဆင့်/လှေကားထစ်သတိပြု) တို့ကို ချက်ချင်းဖတ်တတ်ရမည်။',
      'အခန်းအမည်များဖြစ်သော 居室 (အိပ်ခန်း)၊ 食堂 (ထမင်းစားခန်း)၊ 浴室 (ရေချိုးခန်း)၊ 脱衣室 (အဝတ်လဲခန်း)၊ 汚物処理室 (အညစ်အကြေးသန့်စင်ခန်း) တို့သည် စာဖတ်ပုစ္ဆာများတွင် မကြာခဏပါဝင်သည်။',
      '「食前」(အစာမစားမီ)၊ 「食後」(အစာစားပြီး)၊ 「就寝前」(အိပ်ရာမဝင်မီ) ဟူသော ဆေးညွှန်း Kanji များကို မမှားအောင် တိကျစွာခွဲခြားတတ်ရန် အလွန်အရေးကြီးသည်။',
    ],
    keyPoints_en: [
      'Memorize core care-action Kanji pairs together with readings: Ijou (transfer), Idou (mobility), Seishiki (bed bath), Haisetsu (toileting), and Fukuyaku (taking medicine).',
      'Recognize facility signs instantly: Tachiiri Kinshi (No Entry), Dosoku Genkin (No Outdoor Shoes), and Dansa Chuui (Mind the Step).',
      'Learn facility room names frequently tested in reading items: Kyoshitsu (resident room), Shokudou (dining hall), Yokushitsu (bathroom), Datsuishitsu (changing room), and Obutsu Shorishitsu (soiled utility room).',
      'Distinguish medication timing Kanji accurately: Shokuzen (before meals), Shokugo (after meals), and Shuushinmae (before bedtime).',
    ],
    vocabHighlights: [
      { kanji: '服薬', reading: 'ふくやく', my: 'ဆေးသောက်သုံးခြင်း' },
      { kanji: '脱衣室', reading: 'だついしつ', my: 'အဝတ်လဲခန်း (ရေချိုးခန်းဘေး)' },
      { kanji: '段差注意', reading: 'だんさちゅうい', my: 'ကြမ်းပြင်အနိမ့်အမြင့် သတိပြုပါ' },
    ],
  },
  {
    id: 'LM-07',
    unitNumber: 7,
    sector: 'kaigo_japanese',
    title_my: 'ခန္ဓာကိုယ်အစိတ်အပိုင်းများနှင့် ရောဂါလက္ခဏာ အစီရင်ခံပြောဆိုနည်း',
    title_en: 'Body Parts & Accurate Symptom Reporting',
    title_ja: '身体の部位と体調・症状の報告表現',
    summary_my:
      'ခန္ဓာကိုယ်အစိတ်အပိုင်း Kanji များနှင့် ဖျားနာခြင်း၊ မူးဝေခြင်း၊ ဖောရောင်ခြင်း၊ အရေပြားနီမြန်းခြင်းစသည့် လက္ခဏာများကို သူနာပြုထံ တိကျစွာအစီရင်ခံနည်းကို လေ့လာပါ။',
    summary_en:
      'Master Japanese body-part terminology and clear clinical expressions for reporting nausea, dizziness, swelling, skin redness, and shortness of breath to nurses.',
    durationMin: 12,
    recommendedBatch: 2,
    isFree: false,
    keyPoints_my: [
      'စောင့်ရှောက်ရေးတွင် အသုံးများသော ခန္ဓာကိုယ်အစိတ်အပိုင်းများမှာ 背中 (ကျောကုန်း)၊ 腰 (ခါး)၊ 尻・臀部 (တင်ပါး)၊ 膝 (ဒူး)၊ 踵 (ဖနောင့်) နှင့် 皮膚 (အရေပြား) တို့ဖြစ်သည်။',
      'အိပ်ရာနာ (褥瘡) ဖြစ်လွယ်သောအရိုးငေါနေသည့်နေရာများဖြစ်သည့် 仙骨部 (မြီးညှောင့်ရိုး) နှင့် 踵部 (ဖနောင့်) တွင် 発赤 (အရေပြားနီမြန်းခြင်း) ရှိမရှိကို နေ့စဉ်ကြည့်ရှုအစီရင်ခံရသည်။',
      'လက္ခဏာအသုံးအနှုန်းများဖြစ်သော 吐き気 (ပျို့အန်ချင်စိတ်)၊ めまい (ခေါင်းမူးခြင်း)၊ むくみ・浮腫 (ဖောရောင်ခြင်း)၊ 息苦しい (အသက်ရှူကျပ်ခြင်း) နှင့် 食欲不振 (အစာစားချင်စိတ်မရှိခြင်း) တို့ကို ကျွမ်းကျင်ရမည်။',
      'သူနာပြုထံအစီရင်ခံရာတွင် 「顔色が悪いです」(မျက်နှာအရောင်မကောင်းပါ)၊ 「右の足首が腫れています」(ညာဘက်ခြေကျင်းဝတ်ရောင်နေပါသည်) ကဲ့သို့ နေရာနှင့်အခြေအနေကို တိကျစွာတွဲပြောရသည်။',
    ],
    keyPoints_en: [
      'Learn essential anatomical Kanji used daily on the floor: Senaka (back), Koshi (lower back), Hiza (knee), Kakato (heel), and Hifu (skin).',
      'Monitor bony pressure points such as the sacrum (Senkotsubu) and heels for skin redness (Hosseki), which is the earliest warning sign of a pressure ulcer.',
      'Master key symptom phrases: Hakike (nausea), Memai (dizziness), Mukumi/Fushu (edema), Ikigurushii (shortness of breath), and Shokuyoku Fushin (loss of appetite).',
      'Always report both the exact body location and observable state clearly, e.g., “The resident’s right ankle is swollen and their complexion looks pale.”',
    ],
    vocabHighlights: [
      { kanji: '発赤', reading: 'ほっせき', my: 'အရေပြားနီမြန်းခြင်း' },
      { kanji: '吐き気', reading: 'はきけ', my: 'ပျို့အန်ချင်စိတ်ဖြစ်ခြင်း' },
      { kanji: '食欲不振', reading: 'しょくよくふしん', my: 'အစာစားချင်စိတ်လျော့နည်းခြင်း' },
    ],
  },
  {
    id: 'LM-08',
    unitNumber: 8,
    sector: 'kaigo_japanese',
    title_my: 'အလှည့်ကျတာဝန်လွှဲပြောင်းခြင်း (申し送り) နှင့် လုပ်ငန်းညွှန်ကြားချက် နားထောင်နည်း',
    title_en: 'Shift Handover (Moushiokuri) & Listening to Directives',
    title_ja: '申し送り・業務指示の聞き取りと確認',
    summary_my:
      'နေ့ဆိုင်း/ညဆိုင်း 申し送り အချိန်တွင် ခေါင်းဆောင်၏ညွှန်ကြားချက်များကို တိကျစွာနားထောင်မှတ်သားပြီး 復唱 (ပြန်လည်ရွတ်ဆိုအတည်ပြု) ခြင်းဖြင့် အမှားကင်းအောင်လုပ်ဆောင်နည်းကို လေ့လာပါ။',
    summary_en:
      'Learn to accurately comprehend leader directives during shift handovers, track 5W1H details, and use polite confirmation and repeat-back phrases to eliminate errors.',
    durationMin: 13,
    recommendedBatch: 3,
    isFree: false,
    keyPoints_my: [
      '申し送り တွင် いつ (ဘယ်အချိန်)၊ 誰が (ဘယ်သူက)၊ どこで (ဘယ်နေရာမှာ)၊ 何を (ဘာဖြစ်ခဲ့)၊ どうしたか (ဘယ်လိုလုပ်ပြီးပြီ) ဟူသော 5W1H အစီအစဉ်ကို အာရုံစိုက်နားထောင်ရမည်။',
      'ညွှန်ကြားချက်သဒ္ဒါပုံစံများဖြစ်သော 「〜しておいてください」(ကြိုတင်လုပ်ထားပေးပါ)၊ 「〜ないように気をつけてください」(မဖြစ်အောင်သတိထားပါ) နှင့် 「〜済みです」(လုပ်ပြီးသားဖြစ်ပါသည်) တို့ကို ချက်ချင်းနားလည်ရမည်။',
      'အခန်းနံပါတ်၊ ဆေးပမာဏနှင့် အချိန်များကို မမှားစေရန် 「302号室の田中様の検温ですね。承知いたしました」 ဟု ပြန်လည်ရွတ်ဆိုအတည်ပြုခြင်း (復唱) သည် ဂျပန်လုပ်ငန်းခွင်၏ ရွှေစည်းမျဉ်းဖြစ်သည်။',
      'နားမလည်လျှင် မသိကျိုးကျွံမနေဘဲ 「すみません、もう一度ゆっくりおっしゃっていただけますか」 ဟု ယဉ်ကျေးစွာပြန်မေးပြီး မှတ်စု (メモ) ချရေးရမည်။',
    ],
    keyPoints_en: [
      'Focus on 5W1H facts during shift handovers: who, when, where, what occurred, what action was already taken, and what must be monitored next.',
      'Master workplace directive grammar: “-te oite kudasai” (prepare in advance), “-nai you ni ki o tsukete” (take care not to), and “-zumi desu” (already completed).',
      'Always repeat back room numbers, medication instructions, and times (Fukushou) before responding “Shouchi itashimashita” to prevent critical misunderstandings.',
      'Never nod if unsure—politely ask the speaker to repeat more slowly and take concise notes in your pocket memo.',
    ],
    vocabHighlights: [
      { kanji: '復唱', reading: 'ふくしょう', my: 'အတည်ပြုရန် ပြန်လည်ရွတ်ဆိုခြင်း' },
      { kanji: '報告済み', reading: 'ほうこくずみ', my: 'အစီရင်ခံပြီးဖြစ်ကြောင်း' },
      { kanji: '申し送り', reading: 'もうしおくり', my: 'အလှည့်ကျတာဝန်လွှဲပြောင်းခြင်း' },
    ],
  },
  {
    id: 'LM-09',
    unitNumber: 9,
    sector: 'kaigo_japanese',
    title_my: 'အဘိုးအဘွားများအား နွေးထွေးစွာ စကားပြောခြင်း (声かけ) နှင့် Nurse Call တုံ့ပြန်မှု',
    title_en: 'Warm Resident Koe-kake & Nurse Call Etiquette',
    title_ja: '利用者に寄り添う声かけとナースコール対応',
    summary_my:
      'ခန္ဓာကိုယ်မထိမီ ကြိုတင်အသိပေးစကားပြောနည်း (声かけ)၊ အခန်းဝင်ထွက်ယဉ်ကျေးမှုနှင့် ナースコール မြည်ချိန်တွင် စိတ်ချယုံကြည်စေသော တုံ့ပြန်စကားစုများကို လေ့ကျင့်ပါ။',
    summary_en:
      'Practice respectful verbal cues before every care action, proper room-entry etiquette, and calm, reassuring responses to Nurse Call alerts.',
    durationMin: 12,
    recommendedBatch: 4,
    isFree: false,
    keyPoints_my: [
      'အဘိုးအဘွား၏အခန်းသို့ဝင်လျှင် တံခါး ၃ ချက်ခေါက်ပြီး 「失礼いたします。〇〇です」 ဟု မိမိနာမည်ပြောကာ ခွင့်ပြုချက်ရမှ ဝင်ရောက်ရမည်။',
      'いきなり触れない (ရုတ်တရက်မထိရ) — အိပ်ရာမြှင့်ခြင်း၊ လှည့်ပေးခြင်း၊ အဝတ်လဲခြင်းမပြုမီ 「これからベッドを少し上げますね」 ကဲ့သို့ လုပ်မည့်အဆင့်တိုင်းကို ကြိုတင်声かけ လုပ်ရမည်။',
      'ナースコール မြည်ပါက အမြန်ဆုံးဖြေကြား၍ 「お待たせいたしました。どうなさいましたか」 ဟု ညင်သာစွာမေးမြန်းပြီး ချက်ချင်းမသွားနိုင်လျှင်ပင် 「ただいま参りますので、そのままお待ちください」 ဟု စိတ်အေးစေရမည်။',
      'ကလေးတစ်ယောက်ကိုပြောသကဲ့သို့ 「〜ちゃん」「食べてね」 ဟု မသုံးရဘဲ အသက်ကြီးသူလူကြီးတစ်ဦးအဖြစ် 「〇〇様」「召し上がりますか」 ဟု လေးစားမှုရှိသောစကားကို အမြဲသုံးရမည်။',
    ],
    keyPoints_en: [
      'Knock three times before entering a resident’s room, announce “Shitsurei itashimasu” with your name, and wait for acknowledgment.',
      'Never touch a resident or adjust a bed without warning—explain each step aloud in advance (“Koe-kake”) so they feel safe and respected.',
      'Answer Nurse Calls promptly with calm reassurance (“Tadaima mairimasu / Dou nasaimashita ka”), letting them know help is immediately on the way.',
      'Avoid childish or overly casual speech (Tameguchi); address residents respectfully with “-sama” and warm polite language.',
    ],
    vocabHighlights: [
      { kanji: '声かけ', reading: 'こえかけ', my: 'ဂရုတစိုက် ကြိုတင်နှုတ်ဆက်ပြောဆိုခြင်း' },
      { kanji: 'ナースコール', reading: 'なーすこーる', my: 'အကူအညီခေါ်ဆိုသည့်ခလုတ်' },
      { kanji: 'お待たせいたしました', reading: 'おまたせいたしました', my: 'စောင့်ဆိုင်းရသည့်အတွက် အားနာပါသည်' },
    ],
  },
  {
    id: 'LM-10',
    unitNumber: 10,
    sector: 'kaigo_japanese',
    title_my: 'စောင့်ရှောက်မှုမှတ်တမ်း (介護記録) ရေးသားနည်းနှင့် ဆေးဘက်ဆိုင်ရာအတိုကောက်များ',
    title_en: 'Objective Care Records & Vital Abbreviations',
    title_ja: '介護記録の書き方とバイタル・医療略語',
    summary_my:
      '介護記録 တွင် ခန့်မှန်းချက်မပါဘဲ အဖြစ်မှန် (事実) ကိုသာ ရေးသားနည်း၊ အစားအသောက်/ရေသောက်ပမာဏ မှတ်တမ်းတင်နည်းနှင့် လုပ်ငန်းခွင်သုံး BP, P, KT, SpO2 အတိုကောက်များကို လေ့လာပါ။',
    summary_en:
      'Learn how to write objective, fact-based daily care logs and read standard Japanese care-chart abbreviations for vitals, intake, and toileting.',
    durationMin: 13,
    recommendedBatch: 5,
    isFree: false,
    keyPoints_my: [
      '介護記録 တွင် 「機嫌が悪そうだった」(စိတ်တိုနေပုံရသည်) ဟူသော ခန့်မှန်းချက် (推測) ကိုမရေးဘဲ 「『食べたくない』とおっしゃり、昼食を半分残された」 ဟု မြင်တွေ့ကြားသိရသော အဖြစ်မှန် (事実) ကိုသာ ရေးရမည်။',
      'စောင့်ရှောက်မှုဇယားများတွင် BP (血圧 သွေးပေါင်)၊ P သို့မဟုတ် HR (脈拍 သွေးခုန်)၊ KT/BT (体温 ကိုယ်အပူချိန်)၊ SpO2 (အောက်ဆီဂျင်ပြည့်ဝမှု) နှင့် ADL (နေ့စဉ်လုပ်ဆောင်နိုင်စွမ်း) အတိုကောက်များကို အမြဲသုံးသည်။',
      'အစားအသောက်မှတ်တမ်းတွင် 主食 (ထမင်း/ပေါင်မုန့်) နှင့် 副食 (ဟင်း) ကို 10割 (全量摂取)၊ 7割၊ 半量 စသည်ဖြင့် ဂဏန်းတိကျစွာရေးပြီး ရေသောက်ပမာဏကို ml ဖြင့် မှတ်တမ်းတင်သည်။',
      'ဝမ်းသွားမှတ်တမ်းတွင် 普通便 (ပုံမှန်ဝမ်း)၊ 軟便 (ဝမ်းပျော့)၊ 水様便 (ဝမ်းအရည်)၊ 硬便 (ဝမ်းမာ) နှင့် အကြိမ်ရေ/ပမာဏ (多量・中等量・少量) ကို ခွဲခြားမှတ်တမ်းတင်တတ်ရမည်။',
    ],
    keyPoints_en: [
      'Write strictly observable facts rather than personal guesses—record exact quotes and measurable actions instead of subjective labels like “seemed grumpy.”',
      'Master daily chart abbreviations: BP (blood pressure), P/HR (pulse), KT/BT (body temperature), SpO2 (oxygen saturation), and ADL (activities of daily living).',
      'Log meal intake separately for staple food (Shushoku) and side dishes (Fukushoku) in tenths (e.g., 8/10 or full intake), and record hydration in milliliters.',
      'Record bowel movements accurately using standard stool types: normal (Futsuuben), soft (Nanben), watery (Suiyouben), and hard (Kouben), along with volume.',
    ],
    vocabHighlights: [
      { kanji: '全量摂取', reading: 'ぜんりょうせっしゅ', my: 'အစားအစာအားလုံးကုန်အောင်စားခြင်း' },
      { kanji: '主食・副食', reading: 'しゅしょく・ふくしょく', my: 'အဓိကအစာ (ထမင်း)・အရံဟင်း' },
      { kanji: '水様便', reading: 'すいようべん', my: 'ဝမ်းအရည်သွားခြင်း' },
    ],
  },

  // =========================================================================
  // FOOD SERVICE (外食業特定技能1号試験) — 5 Units (LM-11 .. LM-15)
  // =========================================================================
  {
    id: 'LM-11',
    unitNumber: 11,
    sector: 'food_service',
    title_my: 'HACCP သန့်ရှင်းရေးစီမံခန့်ခွဲမှု၊ ဗဟိုအပူချိန်နှင့် အန္တရာယ်အပူချိန်ဇုန်',
    title_en: 'HACCP Core Temperatures & The Danger Zone',
    title_ja: 'HACCP衛生管理と中心温度・危険温度帯',
    summary_my:
      'ဂျပန်စားသောက်ဆိုင်တိုင်း မဖြစ်မနေလိုက်နာရသော HACCP စနစ်၊ အသား/ငါးချက်ပြုတ် 中心温度 စံနှုန်းများနှင့် ဘက်တီးရီးယားအပွားမြန်သော 危険温度帯 (10-60℃) ထိန်းချုပ်နည်းကို လေ့လာပါ။',
    summary_en:
      'Master Japan’s mandatory restaurant HACCP standards, exact core cooking temperatures, refrigeration/freezer thresholds, and Temperature Danger Zone controls.',
    durationMin: 12,
    recommendedBatch: 1,
    isFree: true,
    keyPoints_my: [
      'သာမန်အသားနှင့် ချက်ပြုတ်အစားအစာများအတွက် 中心温度 (အလယ်ဗဟိုအပူချိန်) သည် 75℃ နှင့်အထက် ၁ မိနစ်နှင့်အထက် (75℃以上・1分間以上) ကျက်အောင်ချက်ရမည်။',
      'ကမာ/ဂုံးကဲ့သို့ 二枚貝 (အခွံနှစ်ခြမ်းပါရေသတ္တဝါ) များသည် ノロウイルス အန္တရာယ်ရှိသဖြင့် 85-90℃ တွင် စက္ကန့် ၉၀ နှင့်အထက် (85〜90℃・90秒以上) အပူပေးရမည်။',
      '危険温度帯 (10℃〜60℃) သည် အစာအဆိပ်သင့်ဘက်တီးရီးယားများ အလျင်မြန်ဆုံးပွားများသည့်အပူချိန်ဖြစ်၍ အအေးစာကို 10℃ အောက် (အသား/ငါး 4℃ အောက်)၊ အေးခဲစာကို -15℃ အောက်၊ အပူစာကို 65℃ အထက်တွင် ထိန်းထားရမည်။',
      'HACCP မှတ်တမ်းတွင် ရေခဲသေတ္တာအပူချိန်၊ ဝန်ထမ်းကျန်းမာရေးစစ်ဆေးမှုနှင့် အဓိကဟင်းပွဲချက်ပြုတ်အပူချိန်တို့ကို နေ့စဉ်မပျက်မကွက် ရေးသွင်းသိမ်းဆည်းရသည်။',
    ],
    keyPoints_en: [
      'Cook standard meats and heated foods to a core internal temperature of at least 75C for 1 minute or longer.',
      'For bivalve shellfish (such as oysters) at risk of Norovirus, heat the core to 85-90C for at least 90 seconds.',
      'Keep food out of the Temperature Danger Zone (10C-60C): refrigerate at 10C or below (meat/fish <=4C), freeze at -15C or below, and hot-hold at 65C or above.',
      'Log refrigerator/freezer temperatures, staff health checks, and key cooking CCP temperatures daily under Japan’s mandatory HACCP guidelines.',
    ],
    vocabHighlights: [
      { kanji: '中心温度', reading: 'ちゅうしんおんど', my: 'အစားအစာ၏ အတွင်းအလယ်အပူချိန်' },
      { kanji: '危険温度帯', reading: 'きけんおんどたい', my: 'ဘက်တီးရီးယားအပွားမြန်ဇုန် (10-60℃)' },
      { kanji: '二枚貝', reading: 'にまいがい', my: 'အခွံနှစ်ခြမ်းပါရေသတ္တဝါ (ကမာ/ဂုံး)' },
    ],
  },
  {
    id: 'LM-12',
    unitNumber: 12,
    sector: 'food_service',
    title_my: 'အစာအဆိပ်သင့်ပိုးမွှားများနှင့် ကာကွယ်ရေးအခြေခံမူ ၃ ချက်',
    title_en: 'Food Poisoning Pathogens & 3 Prevention Principles',
    title_ja: '食中毒菌・ノロウイルスと予防の3原則',
    summary_my:
      '食中毒予防の3原則 (မကပ်စေရ・မပွားစေရ・သတ်ပစ်ရ) နှင့် စာမေးပွဲအမေးများသော Campylobacter, Salmonella, O157, 黄色ブドウ球菌, ウェルシュ菌, ノロウイルス တို့၏ လက္ခဏာများကို ခွဲခြားလေ့လာပါ။',
    summary_en:
      'Study the 3 Principles of Food Poisoning Prevention and identify the sources, heat resistance, and controls for Japan’s top exam pathogens.',
    durationMin: 15,
    recommendedBatch: 2,
    isFree: false,
    keyPoints_my: [
      'ဘက်တီးရီးယားအစာအဆိပ်သင့်မှုကာကွယ်ရေး 3原則 မှာ ① つけない (မကပ်စေရ-လက်ဆေး/ခွဲသုံး) ② 増やさない (မပွားစေရ-အအေးခံ) ③ やっつける (သတ်ပစ်ရ-အပူပေးပိုးသတ်) ဖြစ်သည်။',
      'カンピロバクター သည် ကြက်သားအစိမ်း/မကျက်တကျက်တွင် တွေ့ရပြီး、サルモネラ သည် ကြက်ဥအခွံ/အသားစိမ်း၊ 腸管出血性大腸菌 (O157) သည် အမဲသားစိမ်းမှ ကူးစက်တတ်သည်။',
      '黄色ブドウ球菌 (လက်ဒဏ်ရာရှိသူမှထွက်သောအဆိပ်) နှင့် ウェルシュ菌 (ဟင်းအိုးကြီးထဲ အေးသွားချိန်ပွားသောပိုး) တို့သည် အပူဒဏ်ခံနိုင်သဖြင့် ပြန်နွှေးရုံဖြင့် အန္တရာယ်မပျောက်ပါ။',
      'ノロウイルス ကာကွယ်ရေး 4原則 မှာ 持ち込まない・広げない・つけない・やっつける ဖြစ်ပြီး ဝမ်းလျှော/အန်သောဝန်ထမ်းသည် လက္ခဏာပျောက်ပြီး ၄၈ နာရီအထိ အစားအစာမကိုင်ရပါ။',
    ],
    keyPoints_en: [
      'The 3 Principles for bacterial food poisoning are: Do not attach (wash/separate), Do not multiply (rapid chill), and Kill (thorough heating).',
      'Key pathogen sources: Campylobacter (undercooked chicken), Salmonella (eggs/poultry), and E. coli O157 (raw beef and unwashed produce).',
      'Staphylococcus aureus (from hand wounds) produces heat-stable toxins, and Clostridium perfringens (slow-cooled large pots of curry/stew) forms heat-resistant spores—reheating alone cannot fix them.',
      'Norovirus requires the 4 Principles (Don’t bring in, Don’t spread, Don’t attach, Kill); staff with vomiting/diarrhea must stay off food handling until at least 48 hours after recovery.',
    ],
    vocabHighlights: [
      { kanji: '黄色ブドウ球菌', reading: 'おうしょくぶどうきゅうきん', my: 'လက်အနာမှထွက်သော အပူခံအဆိပ်ပိုး' },
      { kanji: 'ウェルシュ菌', reading: 'うぇるしゅきん', my: 'ဟင်းအိုးကြီးအအေးခံရာတွင်ပွားသောပိုး' },
      { kanji: '食中毒予防の3原則', reading: 'しょくちゅうどくよぼうのさんげんそく', my: 'အစာအဆိပ်သင့်ကာကွယ်ရေးမူ ၃ ချက်' },
    ],
  },
  {
    id: 'LM-13',
    unitNumber: 13,
    sector: 'food_service',
    title_my: 'ဥပဒေအရဖော်ပြရမည့် ဓာတ်မတည့်ပစ္စည်း ၈ မျိုးနှင့် တစ်ဆင့်ကူးစက်ညစ်ညမ်းမှု',
    title_en: '8 Mandatory Allergens & Cross-Contamination Control',
    title_ja: '特定原材料8品目と交差汚染・二次汚染防止',
    summary_my:
      'ဂျပန်စားသောက်ကုန်ဥပဒေအရ မဖြစ်မနေဖော်ပြရမည့် 特定原材料 ၈ မျိုး (くるみ ပါဝင်) နှင့် ဓာတ်မတည့်မှုရှိသောဧည့်သည်အား ဘေးကင်းစွာဝန်ဆောင်မှုပေးနည်းကို လေ့လာပါ။',
    summary_en:
      'Memorize Japan’s 8 mandatory labeled allergens (including walnut), prevent kitchen cross-contamination, and respond safely to guest allergen inquiries.',
    durationMin: 12,
    recommendedBatch: 3,
    isFree: false,
    keyPoints_my: [
      'ဂျပန်ဥပဒေအရ 特定原材料 ၈ မျိုး (မဖြစ်မနေဖော်ပြရမည့်ပစ္စည်း) မှာ えび (ပုစွန်)၊ かに (ဂဏန်း)၊ くるみ (သစ်ကြားသီး)၊ 小麦 (ဂျုံ)၊ そば (ပန်းဂျုံ)၊ 卵 (ဥ)၊ 乳 (နို့) နှင့် 落花生 (မြေပဲ) တို့ဖြစ်သည်။',
      'ဧည့်သည်က ဓာတ်မတည့်မှုမေးမြန်းလာပါက မိမိသဘောဖြင့် 「多分大丈夫です」 ဟု ခန့်မှန်းမဖြေရ။ アレルギー表示表 နှင့် မီးဖိုချောင်တာဝန်ခံထံ မဖြစ်မနေစစ်ဆေးပြီးမှ ဖြေရမည်။',
      'ပုစွန်ကြော်ထားသောဆီအိုးတစ်ခုတည်းတွင် အာလူးကြော်ခြင်း သို့မဟုတ် ပန်းဂျုံခေါက်ဆွဲပြုတ်ရေတွင် အူဒုံပြုတ်ခြင်းသည် 交差汚染 (ဓာတ်မတည့်ပစ္စည်းကူးစက်မှု) ဖြစ်စေပြီး အသက်အန္တရာယ် (アナフィラキシー) ရှိနိုင်သည်။',
      'အသားစိမ်း၊ ငါးစိမ်း၊ ဟင်းသီးဟင်းရွက်နှင့် ချက်ပြီးစာများအတွက် စဉ်းတီတုံး (まな板) နှင့် ဓား (包丁) ကို အရောင်ခွဲသုံးခြင်းဖြင့် 二次汚染 ကို ကာကွယ်ရသည်။',
    ],
    keyPoints_en: [
      'Japan’s 8 mandatory allergens (Tokutei Genzairyou) are: Shrimp, Crab, Walnut (added 2023), Wheat, Buckwheat, Egg, Milk, and Peanut.',
      'Never guess when a guest asks about allergens—always check the official allergen chart and confirm with the kitchen chef before answering.',
      'Shared fryer oil, shared boiling water (e.g., soba and udon), or unwashed tongs can trigger life-threatening anaphylaxis via cross-contact.',
      'Use color-coded cutting boards and knives for raw meat, seafood, vegetables, and ready-to-eat items to prevent cross-contamination.',
    ],
    vocabHighlights: [
      { kanji: '特定原材料', reading: 'とくていげんざいりょう', my: 'မဖြစ်မနေဖော်ပြရမည့် ဓာတ်မတည့်ပစ္စည်း ၈ မျိုး' },
      { kanji: '交差汚染', reading: 'こうさおせん', my: 'တစ်ခုမှတစ်ခုသို့ ဓာတ်မတည့်/ပိုးကူးစက်ခြင်း' },
      { kanji: '落花生', reading: 'らっかせい', my: 'မြေပဲ (Peanut)' },
    ],
  },
  {
    id: 'LM-14',
    unitNumber: 14,
    sector: 'food_service',
    title_my: 'မီးဖိုချောင်ကြိုတင်ပြင်ဆင်မှု၊ ဓားဘေးကင်းရေးနှင့် မီးဘေးကာကွယ်ရေး',
    title_en: 'Kitchen Prep, Knife Safety & Grease-Fire Response',
    title_ja: '調理場の仕込み・包丁安全と厨房防火対策',
    summary_my:
      'အေးခဲအသားအရည်ဖျော်နည်း (解凍)၊ မီးဖိုချောင်ဓားကိုင်ဆောင်သယ်ယူနည်း၊ ဆီမီးလောင်မှု (油火災) ငြှိမ်းသတ်နည်းနှင့် ချော်မလဲစေရန်လုပ်ငန်းခွင်ဘေးကင်းရေးတို့ကို လေ့လာပါ။',
    summary_en:
      'Learn hygienic thawing methods, knife-handling and passing safety, emergency grease-fire response, and kitchen slip/burn prevention.',
    durationMin: 13,
    recommendedBatch: 4,
    isFree: false,
    keyPoints_my: [
      'အေးခဲအသား/ငါးကို အခန်းအပူချိန် (常温) တွင် အရည်မဖျော်ရ။ 冷蔵庫内解凍 (ရေခဲသေတ္တာထဲအရည်ဖျော်ခြင်း) သို့မဟုတ် အိတ်လုံပိတ်၍ ရေအေးစီးဖြင့် 流水解凍 လုပ်ရပြီး တစ်ခါအရည်ဖျော်ပြီး ပြန်မခဲရပါ။',
      'ဓား (包丁) ကိုင်သယ်လျှင် ဓားသွားအောက်စိုက်၍ (刃先を下) ကိုယ်နှင့်ကပ်သယ်ရမည်။ လုပ်ဖော်ကိုင်ဖက်နောက်မှဖြတ်လျှင် 「後ろ通ります」 ဟု အသံပေးပြီး ဓားလှီးလျှင် လက်ချောင်းကွေး (猫の手) ထားရမည်။',
      'ဆီဒယ်အိုးမီးစွဲလောင်ပါက (油火災) ရေလုံးဝမလောင်းရ (မီးပိုကြီးပေါက်ကွဲနိုင်သည်)။ ဂတ်စ်မီးပိတ်၍ စိုစွတ်ညှစ်ထားသောအဝတ်ကြီး သို့မဟုတ် အဖုံးဖြင့်လေပိတ်ပြီး 消火器 (မီးသတ်ဆေးဘူး) သုံးရမည်။',
      'မီးဖိုချောင်ကြမ်းပြင်တွင် ဆီ/ရေဖိတ်ကျပါက ချက်ချင်းသုတ်ပြီး 耐滑靴 (ချော်မလဲသောဖိနပ်) စီးရမည်။ အဆီစုပုံသော မီးခိုးခေါင်းတိုင် (ダクト) နှင့် グリーストラップ ကို ပုံမှန်သန့်ရှင်းရသည်။',
    ],
    keyPoints_en: [
      'Never thaw frozen meat at room temperature; thaw inside a refrigerator or sealed under cold running water, and never refreeze thawed ingredients.',
      'Carry knives blade-down close to your side, call out “Ushiro toorimasu” when walking behind coworkers, and curl fingertips inward (“cat’s paw”) while slicing.',
      'Never pour water on a grease/oil fire—it causes explosive flaring. Shut off the gas valve, smother with a lid or damp heavy cloth, or use a fire extinguisher.',
      'Wipe up spills immediately, wear slip-resistant kitchen shoes, and clean exhaust ducts and grease traps regularly to prevent kitchen fires and slips.',
    ],
    vocabHighlights: [
      { kanji: '冷蔵庫内解凍', reading: 'れいぞうこないかいとう', my: 'ရေခဲသေတ္တာအတွင်း အရည်ဖျော်ခြင်း' },
      { kanji: '油火災', reading: 'あぶらかさい', my: 'ဟင်းချက်ဆီမီးလောင်မှု' },
      { kanji: '耐滑靴', reading: 'たいかつぐつ', my: 'ချော်မလဲသော မီးဖိုချောင်ဖိနပ်' },
    ],
  },
  {
    id: 'LM-15',
    unitNumber: 15,
    sector: 'food_service',
    title_my: 'ဂျပန် ဧည့်ဝန်ဆောင်မှု Omotenashi နှင့် တိုင်ကြားမှု (クレーム) ကိုင်တွယ်နည်း',
    title_en: 'Japanese Omotenashi & Handling Customer Complaints',
    title_ja: '日本の接客おもてなしとクレーム初期対応',
    summary_my:
      'ဂျပန်စားသောက်ဆိုင်ဝန်ဆောင်မှုအသုံးအနှုန်း 接客7大用語၊ ရှောင်ကြဉ်ရမည့် バイト敬語 အမှားများနှင့် ဧည့်သည်တိုင်ကြားမှုဖြစ်ပေါ်ချိန် အဆင့်ဆင့်တုံ့ပြန်နည်းကို လေ့လာပါ။',
    summary_en:
      'Master Japan’s essential hospitality phrases, avoid improper part-timer Keigo, serve dishes with proper table etiquette, and handle guest complaints professionally.',
    durationMin: 13,
    recommendedBatch: 5,
    isFree: false,
    keyPoints_my: [
      '接客7大用語 ဖြစ်သော ① いらっしゃいませ ② かしこまりました ③ 少々お待ちくださいませ ④ お待たせいたしました ⑤ 申し訳ございません ⑥ 恐れ入りますが ⑦ ありがとうございました ကို အခြေအနေအလိုက် မှန်ကန်စွာသုံးရမည်။',
      '「こちらがラーメンになります」「コーヒーのほうお持ちしました」 ကဲ့သို့သော バイト敬語 ကိုရှောင်၍ 「こちらがラーメンでございます」「コーヒーをお持ちいたしました」 ဟု မှန်ကန်သော Keigo သုံးရမည်။',
      'ပန်းကန်ချပေးခြင်း (配膳) တွင် ဟင်းပူကြောင်းသတိပေး၍ လက်မပန်းကန်အတွင်းမထိစေဘဲချပေးရပြီး ပန်းကန်သိမ်းလျှင် (下膳) 「お下げしてもよろしいでしょうか」 ဟု ခွင့်တောင်းပြီးမှ သိမ်းရမည်။',
      'クレーム (တိုင်ကြားမှု) ရရှိပါက ① ဦးစွာစိတ်ရင်းဖြင့်တောင်းပန် ② ဆင်ခြေမပေးဘဲ အဆုံးထိနားထောင် (傾聴) ③ အချက်အလက်အတည်ပြု ④ ချက်ချင်း 店長 (မန်နေဂျာ) ထံ အစီရင်ခံရမည်။',
    ],
    keyPoints_en: [
      'Use Japan’s 7 core service phrases accurately—including Irasshaimase, Kashikomarimashita, Omatase itashimashita, Osoreirimasu ga, and Moushiwake gozaimasen.',
      'Avoid improper “Baito Keigo” like “-ni narimasu” or “-no hou”; use proper forms such as “-de gozaimasu” and “o-mochi itashimashita.”',
      'Keep thumbs off the eating surface when serving dishes, warn guests about hot plates, and always ask permission before clearing empty plates.',
      'For complaints: apologize sincerely first, listen calmly without making excuses or blaming the kitchen, verify details, and promptly report to the store manager.',
    ],
    vocabHighlights: [
      { kanji: '接客用語', reading: 'せっきゃくようご', my: 'ဧည့်ဝန်ဆောင်မှုစကားစုများ' },
      { kanji: '配膳・下膳', reading: 'はいぜん・げぜん', my: 'အစားအစာချပေးခြင်း・ပန်းကန်သိမ်းခြင်း' },
      { kanji: '初期対応', reading: 'しょきたいおう', my: 'ကနဦးအဆင့် ချက်ချင်းတုံ့ပြန်ဆောင်ရွက်မှု' },
    ],
  },

  // =========================================================================
  // FOOD MANUFACTURING (飲食料品製造業特定技能1号試験) — 5 Units (LM-16 .. LM-20)
  // =========================================================================
  {
    id: 'LM-16',
    unitNumber: 16,
    sector: 'food_mfg',
    title_my: 'စက်ရုံ 5S လှုပ်ရှားမှုနှင့် ညစ်ညမ်းဇုန်/သန့်ရှင်းဇုန် ခွဲခြားထိန်းချုပ်မှု',
    title_en: '5S Workplace System & Clean/Contaminated Zoning',
    title_ja: '工場の5S活動と汚染区域・清潔区域のゾーニング',
    summary_my:
      'ဂျပန်စားသောက်ကုန်စက်ရုံများ၏ အသက်ဖြစ်သော 5S (整理・整頓・清掃・清潔・躾) အဓိပ္ပာယ်တစ်ခုချင်းစီနှင့် 汚染区域 မှ 清潔区域 သို့ ပိုးမကူးစက်စေရန် ゾーニング စည်းမျဉ်းများကို လေ့လာပါ။',
    summary_en:
      'Understand each pillar of Japan’s 5S factory methodology and how zoning and one-way workflows prevent cross-contamination between raw and packaged food areas.',
    durationMin: 12,
    recommendedBatch: 1,
    isFree: true,
    keyPoints_my: [
      '5S ၏တိကျသောအဓိပ္ပာယ်မှာ ① 整理 (လို/မလိုခွဲ၍ မလိုသည်ဖယ်ရှား) ② 整頓 (ရှာရလွယ်အောင် နေရာသတ်မှတ်စီထား) ③ 清掃 (သန့်ရှင်းရေးလုပ်) ④ 清潔 (ရှေ့ ၃ ချက်ကိုအမြဲထိန်း) ⑤ 躾 (စည်းကမ်းလိုက်နာအလေ့အကျင့်) ဖြစ်သည်။',
      'စက်ရုံကို 汚染区域 (ကုန်ကြမ်းအစိမ်းလက်ခံ/ဆေးကြောနေရာ)၊ 準清潔区域 (ချက်ပြုတ်နေရာ) နှင့် 清潔区域 (ပိုးသတ်ပြီး အအေးခံ/ထုပ်ပိုးနေရာ) ဟူ၍ တင်းကျပ်စွာခွဲခြားထားသည်။',
      '汚染区域 မှ 清潔区域 သို့ ဝန်ထမ်း၊ တွန်းလှည်း သို့မဟုတ် ကိရိယာများ တိုက်ရိုက်မကူးသန်းရဘဲ အဝတ်အစား/ဘွတ်ဖိနပ်အရောင်ခွဲခြား၍ ワンウェイ動線 (တစ်လမ်းသွားလမ်းကြောင်း) ကို လိုက်နာရသည်။',
      'သန့်ရှင်းဇုန်အတွင်း လေဖိအားကို အပြင်ထက်အနည်းငယ်မြင့်ထား (陽圧管理) ခြင်းဖြင့် ဖုန်မှုန့်နှင့် ပိုးမွှားများ အပြင်မှမဝင်နိုင်အောင် တားဆီးထားသည်။',
    ],
    keyPoints_en: [
      'Know all five 5S definitions clearly: Seiri (Sort/discard), Seiton (Set in order), Seisou (Shine/clean), Seiketsu (Standardize), and Shitsuke (Sustain discipline).',
      'Food factories strictly divide areas into Contaminated (raw intake), Semi-Clean (processing), and Clean (post-heat cooling & packaging) zones.',
      'Never move directly from a contaminated zone to a clean zone; follow one-way flow and use color-coded uniforms, boots, and tools for each zone.',
      'Clean zones often maintain slightly positive air pressure so dust and airborne microbes cannot drift in from raw-material areas.',
    ],
    vocabHighlights: [
      { kanji: '整理・整頓', reading: 'せいり・せいとん', my: 'မလိုသည်ဖယ်ရှားခြင်း・နေရာတကျစီထားခြင်း' },
      { kanji: '汚染区域', reading: 'おせんくいき', my: 'ညစ်ညမ်းဇုန် (ကုန်ကြမ်းအစိမ်းဧရိယာ)' },
      { kanji: '清潔区域', reading: 'せいけつくいき', my: 'သန့်ရှင်းဇုန် (ထုပ်ပိုးရေးဧရိယာ)' },
    ],
  },
  {
    id: 'LM-17',
    unitNumber: 17,
    sector: 'food_mfg',
    title_my: 'အရေးကြီးထိန်းချုပ်မှတ် (CCP) — သတ္တုရှာစက်၊ X-Ray နှင့် အပူပေးပိုးသတ်ခြင်း',
    title_en: 'CCP Controls: Metal/X-Ray Detection & Pasteurization',
    title_ja: '重要管理点（CCP）：金属検出・X線検査と加熱殺菌',
    summary_my:
      'HACCP စက်ရုံထုတ်လုပ်ရေးလိုင်း၏ အရေးကြီးထိန်းချုပ်မှတ် (CCP) များဖြစ်သော 金属検出機၊ X線異物検出機၊ 加熱殺菌 စစ်ဆေးနည်းနှင့် စံနှုန်းသွေဖည်မှု (逸脱) ဖြစ်ချိန် ဆောင်ရွက်ရမည့်အဆင့်များကို လေ့လာပါ။',
    summary_en:
      'Learn how Critical Control Points operate on Japanese production lines—testing metal detectors and X-ray units, verifying pasteurization, and handling deviations.',
    durationMin: 15,
    recommendedBatch: 2,
    isFree: false,
    keyPoints_my: [
      '金属検出機 (သတ္တုရှာစက်) သည် သံ (Fe) နှင့် စတီး (SUS) ကို ရှာဖွေပြီး X線異物検出機 (X-Ray စက်) သည် သတ္တုအပြင် အရိုး၊ ဖန်ကွဲ၊ ကျောက်ခဲနှင့် မာသောပလတ်စတစ်များကိုပါ စစ်ဆေးနိုင်သည်။',
      'စက်ကောင်းမွန်ကြောင်းသေချာစေရန် အလုပ်မစမီ၊ လုပ်ငန်းလည်ပတ်နေစဉ်အချိန်မှန်နှင့် အလုပ်ပြီးချိန်တို့တွင် テストピース (Fe / SUS စမ်းသပ်တုံး) ဖြတ်သန်းစစ်ဆေးပြီး မှတ်တမ်းတင်ရသည်။',
      '加熱殺菌 (အပူပေးပိုးသတ်ခြင်း) CCP တွင် သတ်မှတ်အပူချိန် သို့မဟုတ် အချိန်မပြည့်မီသော 逸脱 (စံနှုန်းသွေဖည်မှု) ဖြစ်ပေါ်ပါက ထုတ်လုပ်မှုလိုင်းကို ချက်ချင်းရပ်တန့်ရမည်။',
      '逸脱 ဖြစ်ခဲ့လျှင် နောက်ဆုံးစစ်ဆေးအောင်မြင်ခဲ့ချိန်မှစ၍ ထွက်ရှိသောကုန်ပစ္စည်းအသုတ်အားလုံးကို 隔離 (သီးသန့်ခွဲထား) ပြီး တာဝန်ခံထံ ချက်ချင်းအစီရင်ခံရမည် (မိမိသဘောဖြင့် ပြန်မလွှတ်ရ)။',
    ],
    keyPoints_en: [
      'Metal detectors catch ferrous (Fe) and stainless steel (SUS) fragments, while X-ray detectors also catch bone, glass, stone, and dense plastic.',
      'Verify detector sensitivity with Fe and SUS test pieces before production starts, at scheduled intervals during operation, and at line shutdown.',
      'If a pasteurization CCP falls below its critical temperature or time limit (Deviation / Itsudatsu), stop the line immediately.',
      'Quarantine (Kakuri) every product produced since the last passing check and report to the line supervisor—never release suspect lots on your own judgment.',
    ],
    vocabHighlights: [
      { kanji: '重要管理点', reading: 'じゅうようかんりてん', my: 'အရေးကြီးထိန်းချုပ်မှတ် (CCP)' },
      { kanji: 'テストピース', reading: 'てすとぴーす', my: 'သတ္တုရှာစက်စစ်ဆေးသည့် စမ်းသပ်တုံး' },
      { kanji: '逸脱と隔離', reading: 'いつだつとかくり', my: 'စံနှုန်းသွေဖည်မှုနှင့် သီးသန့်ခွဲထားခြင်း' },
    ],
  },
  {
    id: 'LM-18',
    unitNumber: 18,
    sector: 'food_mfg',
    title_my: 'စားသောက်ကုန်စက်ရုံ ဝတ်စားဆင်ယင်မှု၊ အခန်းဝင်အဆင့်ဆင့်နှင့် တစ်ကိုယ်ရေသန့်ရှင်းရေး',
    title_en: 'Factory Gowning Procedure & Personal Hygiene Rules',
    title_ja: '食品工場の身だしなみ・入室手順と衛生管理',
    summary_my:
      '異物混入 (ဆံပင်/ပြင်ပပစ္စည်းရောနှောမှု) လုံးဝမဖြစ်စေရန် အလုပ်ဝတ်စုံဝတ်ဆင်နည်း၊ 粘着ローラー၊ エアシャワー၊ နှစ်ဆင့်လက်ဆေးနည်းနှင့် ကျန်းမာရေးသတင်းပို့စည်းမျဉ်းများကို လေ့လာပါ။',
    summary_en:
      'Follow Japan’s strict food-factory entry sequence—hairnets, lint rolling, two-step handwashing, air showers, jewelry bans, and daily health reporting.',
    durationMin: 13,
    recommendedBatch: 3,
    isFree: false,
    keyPoints_my: [
      'စက်ရုံထဲသို့ နာရီ၊ လက်စွပ်၊ နားကပ်၊ လက်သည်းဆိုးဆေး၊ မျက်တောင်တုနှင့် ကိုယ်ပိုင်ဖုန်းများ လုံးဝမယူဝင်ရ။ လက်တွင်ဒဏ်ရာရှိလျှင် တာဝန်ခံထံသတင်းပို့၍ သတ္တုရှာစက်မိသော အပြာရောင်ပလာစတာနှင့် လက်အိတ်ဝတ်ရသည်။',
      'အဝတ်လဲရာတွင် ဦးစွာ ヘアネット နှင့် 衛生帽子 ဖြင့် ဆံပင်နှင့်နားရွက်လုံးဝဖုံးအုပ်ပြီးမှ အလုပ်ဝတ်စုံဝတ်ကာ နှာခေါင်းစည်း (マスク) ဖြင့် နှာခေါင်းနှင့်မေးစေ့ကို လုံအောင်အုပ်ရမည်။',
      'အလုပ်ခန်းဝင်အဆင့်ဆင့်မှာ ① 粘着ローラー ဖြင့် အပေါ်မှအောက် ဖုန်/ဆံပင်ဖယ်ရှား ② エアシャワー တွင် ခန္ဓာကိုယ်လှည့်၍ ဖုန်မှုတ် ③ 二段階手洗い (ဆပ်ပြာဖြင့်နှစ်ကြိမ်ဆေး) နှင့် アルコール消毒 ဖြစ်သည်။',
      'ဝမ်းလျှောခြင်း၊ အန်ခြင်း၊ ကိုယ်ပူခြင်း သို့မဟုတ် မိသားစုအတွင်း နိုရိုဗိုင်းရပ်စ်ဖြစ်ပွားပါက စက်ရုံထဲမဝင်မီ ချက်ချင်း 体調チェック တွင် အမှန်အတိုင်းအစီရင်ခံရမည်။',
    ],
    keyPoints_en: [
      'No watches, rings, earrings, nail polish, false eyelashes, or personal phones are permitted; report hand cuts and cover them with metal-detectable blue bandages plus gloves.',
      'Put on the hairnet and hygienic cap first so every strand of hair and both ears are fully covered, then zip the uniform and fit the mask over both nose and chin.',
      'Standard entry flow: adhesive lint roller top-to-bottom (with partner check), rotate inside the air shower, perform two-step handwashing with brushes, then apply alcohol sanitizer.',
      'Honestly report diarrhea, vomiting, fever, or household Norovirus illness during pre-shift health screening before entering production.',
    ],
    vocabHighlights: [
      { kanji: '異物混入', reading: 'いぶつこんにゅう', my: 'ပြင်ပပစ္စည်းရောနှောဝင်ရောက်ခြင်း' },
      { kanji: '粘着ローラー', reading: 'ねんちゃくろーらー', my: 'အဝတ်ပေါ်မှ ဆံပင်/ဖုန်ကပ်ခွာရိုလာ' },
      { kanji: '二段階手洗い', reading: 'にだんかいてあらい', my: 'နှစ်ဆင့်စနစ်တကျ လက်ဆေးခြင်း' },
    ],
  },
  {
    id: 'LM-19',
    unitNumber: 19,
    sector: 'food_mfg',
    title_my: 'စက်ပစ္စည်းဘေးကင်းရေး၊ LOTO လော့ခ်ချစနစ်နှင့် ဓာတုဆေးရည်စည်းမျဉ်းများ',
    title_en: 'Machine Safety, LOTO & Chemical Handling Rules',
    title_ja: '機械の巻き込まれ防止・LOTOと洗浄薬剤ルール',
    summary_my:
      'လည်နေသောစက်ထဲ ညပ်ဆွဲသွင်းခံရမှု (巻き込まれ) ကာကွယ်ရေး၊ စက်သန့်ရှင်း/ပြုပြင်ချိန် LOTO စနစ်နှင့် ဆေးကြောရေးဓာတုဆေးရည် (洗剤・殺菌剤) အန္တရာယ်ကင်းစွာကိုင်တွယ်နည်းကို လေ့လာပါ။',
    summary_en:
      'Prevent entanglement and pinch injuries, execute Lockout/Tagout (LOTO) before cleaning machinery, and handle factory detergents and chlorine sanitizers safely.',
    durationMin: 14,
    recommendedBatch: 4,
    isFree: false,
    keyPoints_my: [
      'စက်ထဲကုန်ပစ္စည်းညပ်ခြင်း (詰まり) သို့မဟုတ် သန့်ရှင်းရေးလုပ်မည်ဆိုပါက စက်လည်နေစဉ် လက်လုံးဝမထည့်ရ။ ဦးစွာစက်ရပ်၍ မိန်းခလုတ်ပိတ်ပြီး ロックアウト・タグアウト (LOTO) ဖြင့် 「点検中・電源入れるな」 ကတ်ချိတ်ရမည်။',
      'လည်ပတ်နေသောရိုလာ၊ မွှေစက်နှင့် ခါးပတ်လိုင်းများအနီးတွင် 巻き込まれ (ညပ်ပါသွားခြင်း) ကာကွယ်ရန် အင်္ကျီလက်ချောင်များနှင့် ချည်လက်အိတ် (軍手) ကို ခွင့်ပြုချက်မရှိဘဲမဝတ်ရ။',
      'အန္တရာယ်တွေ့ပါက မတုံ့ဆိုင်းဘဲ 非常停止ボタン (အရေးပေါ်ရပ်တန့်ခလုတ်) ကိုနှိပ်ပြီး လုပ်ဖော်ကိုင်ဖက်ကို သတိပေးကာ တာဝန်ခံထံ ချက်ချင်းအစီရင်ခံရမည်။',
      '塩素系漂白剤 (ကလိုရင်းပိုးသတ်ဆေး) နှင့် 酸性洗剤 (အက်ဆစ်ဆေးရည်) ကို လုံးဝမရောရ (အဆိပ်ငွေ့ထွက်သည်)။ ဓာတုဆေးရည်ကို ရေသန့်ဘူး/အချိုရည်ဘူးထဲ လုံးဝမပြောင်းထည့်ရပါ။',
    ],
    keyPoints_en: [
      'Never reach into a moving machine to clear a jam; shut it down, switch off the main breaker, apply Lockout/Tagout (LOTO) with a “Do Not Energize” tag, and verify zero motion.',
      'Prevent entanglement near rotating rollers, mixers, and conveyors by securing cuffs and avoiding cotton work gloves (Gunte) around spinning shafts.',
      'Know the location of every Emergency Stop button and press it immediately without hesitation whenever an injury or hazard threatens.',
      'Never mix chlorine sanitizers with acidic detergents (creates lethal chlorine gas), and never decant cleaning chemicals into beverage bottles.',
    ],
    vocabHighlights: [
      { kanji: '巻き込まれ', reading: 'まきこまれ', my: 'လည်နေသောစက်ထဲ ညပ်ဆွဲသွင်းခံရခြင်း' },
      { kanji: '非常停止', reading: 'ひじょうていし', my: 'အရေးပေါ်စက်ရပ်တန့်ခြင်း' },
      { kanji: '塩素ガス', reading: 'えんそがす', my: 'ကလိုရင်းနှင့်အက်ဆစ်ရော၍ထွက်သော အဆိပ်ငွေ့' },
    ],
  },
  {
    id: 'LM-20',
    unitNumber: 20,
    sector: 'food_mfg',
    title_my: 'FIFO အရင်ဝင်အရင်ထုတ်စနစ်၊ ကုန်ပစ္စည်းသိုလှောင်မှုနှင့် Cold Chain ထိန်းသိမ်းခြင်း',
    title_en: 'FIFO Inventory, Hygienic Storage & Cold Chain Control',
    title_ja: '先入れ先出し（FIFO）・在庫保管とコールドチェーン',
    summary_my:
      '先入れ先出し (FIFO) စီမံခန့်ခွဲမှု၊ 賞味期限 နှင့် 消費期限 ကွာခြားချက်၊ ကြမ်းပြင်တိုက်ရိုက်မချခြင်းစည်းမျဉ်းနှင့် ထုတ်လုပ်မှုမှတင်ပို့သည်အထိ コールドチェーン ထိန်းသိမ်းနည်းကို လေ့လာပါ။',
    summary_en:
      'Master FIFO stock rotation, Best-Before vs. Use-By date inspection, hygienic pallet storage, pest control, and unbroken cold-chain temperature management.',
    durationMin: 12,
    recommendedBatch: 5,
    isFree: false,
    keyPoints_my: [
      '先入れ先出し (FIFO) ဆိုသည်မှာ အရင်ရောက်သော/သက်တမ်းပိုနီးသော ကုန်ကြမ်းနှင့်ထုတ်ကုန်ကို အရှေ့ထား၍ ဦးစားပေးအသုံးပြု/တင်ပို့ခြင်းဖြစ်ပြီး သက်တမ်းလွန်မှုကို ကာကွယ်ပေးသည်။',
      '消費期限 သည် ပျက်စီးလွယ်သောအစားအစာ၏ ဘေးကင်းစွာစားနိုင်သည့်နောက်ဆုံးရက်ဖြစ်ပြီး、賞味期限 သည် တာရှည်ခံအစားအစာ၏ အရသာအကောင်းဆုံးရက်ဖြစ်သည်။ ထုပ်ပိုး印字 (ရက်စွဲရိုက်နှိပ်မှု) မပီပြင်လျှင် 不良品 အဖြစ်ဖယ်ရှားရမည်။',
      'ကုန်ကြမ်းအိတ်နှင့် စက္ကူဖာများကို ကြမ်းပြင်ပေါ်တိုက်ရိုက်မချရ (床に直置き厳禁)။ ရေစိုခြင်းနှင့် ပိုးမွှားတက်ခြင်းကာကွယ်ရန် パレット (Pallet) သို့မဟုတ် စင်ပေါ်တွင် နံရံနှင့်ခွာ၍ သိုလှောင်ရသည်။',
      'コールドチェーン (အအေးကွင်းဆက်) မပြတ်စေရန် ကုန်ကြမ်းလက်ခံချိန် (受入れ) မှ သိုလှောင်ခန်း၊ ချက်ပြုတ်ထုပ်ပိုးမှုနှင့် အအေးခန်းကားတင်ပို့ချိန် (出荷) အထိ သတ်မှတ်အပူချိန်ကို အဆက်မပြတ်စစ်ဆေးရသည်။',
    ],
    keyPoints_en: [
      'Practice First-In, First-Out (FIFO) by placing older stock in front and newer stock behind to prevent expiration waste.',
      'Distinguish Use-By (Shouhi Kigen, safety limit for perishables) from Best-Before (Shoumi Kigen, quality limit); reject any package with blurred date printing.',
      'Never place raw materials or boxes directly on the floor; store them on pallets or shelves away from walls to prevent moisture contamination and pests.',
      'Maintain an unbroken Cold Chain from receiving dock to cold storage and refrigerated shipping trucks, checking product and vehicle temperatures at each handoff.',
    ],
    vocabHighlights: [
      { kanji: '先入れ先出し', reading: 'さきいれさきだし', my: 'အရင်ဝင် အရင်ထုတ်စနစ် (FIFO)' },
      { kanji: '印字確認', reading: 'いんじかくにん', my: 'ထုတ်ကုန်ရက်စွဲရိုက်နှိပ်မှု စစ်ဆေးခြင်း' },
      { kanji: '受入れ検査', reading: 'うけいれけんさ', my: 'ကုန်ကြမ်းလက်ခံစစ်ဆေးခြင်း' },
    ],
  },

  // =========================================================================
  // JFT-BASIC & HOSPITALITY (JFT-Basic A2・宿泊接客) — 5 Units (LM-21 .. LM-25)
  // =========================================================================
  {
    id: 'LM-21',
    unitNumber: 21,
    sector: 'jft_hospitality',
    title_my: 'JFT-Basic A2 မဖြစ်မနေ Kanji များနှင့် နေ့စဉ်/လုပ်ငန်းခွင် ဆိုင်းဘုတ်များ',
    title_en: 'JFT-Basic A2 Essential Kanji & Everyday Signs',
    title_ja: 'JFT-Basic A2 必須漢字と生活・職場の表示',
    summary_my:
      'SSW ဗီဇာအတွက် JFT-Basic (အောင်မှတ် 200/250) ၏ Script & Vocabulary နှင့် Reading အပိုင်းများတွင် အမြဲပါဝင်သော ဆိုင်ဖွင့်ချိန်၊ သတိပေးချက်နှင့် လုပ်ငန်းခွင် Kanji များကို လေ့လာပါ။',
    summary_en:
      'Prepare for the JFT-Basic A2 exam (200/250 passing score) by mastering everyday Japanese public signs, store notices, clinic labels, and workplace Kanji.',
    durationMin: 11,
    recommendedBatch: 1,
    isFree: true,
    keyPoints_my: [
      'JFT-Basic သည် CEFR A2 အဆင့်ဖြစ်ပြီး 文字と語彙၊ 会話と表現၊ 聴解၊ 読解 ဟူ၍ အပိုင်း ၄ ပိုင်းပါဝင်ကာ စုစုပေါင်းအမှတ် ၂၅၀ တွင် ၂၀၀ မှတ်နှင့်အထက်ရရှိမှ အောင်မြင်သည်။',
      'ဆိုင်နှင့်အဆောက်အအုံဆိုင်းဘုတ်များဖြစ်သော 営業時間 (ဖွင့်ချိန်)၊ 定休日 (ပုံမှန်ပိတ်ရက်)၊ 準備中 (ပြင်ဆင်နေဆဲ)၊ 満席 (ခုံပြည့်)၊ 無料 (အခမဲ့) နှင့် 割引 (လျှော့ဈေး) တို့ကို ချက်ချင်းဖတ်တတ်ရမည်။',
      'သတိပေးချက်များဖြစ်သော 故障中 (ပျက်နေပါသည်)၊ 清掃中 (သန့်ရှင်းရေးလုပ်နေပါသည်)၊ 禁煙 (ဆေးလိပ်မသောက်ရ)၊ 撮影禁止 (ဓာတ်ပုံမရိုက်ရ) နှင့် 非常口 (အရေးပေါ်ထွက်ပေါက်) တို့သည် စာမေးပွဲအမေးများဆုံးဖြစ်သည်။',
      'မြို့နယ်ရုံးနှင့် ဆေးခန်းသုံး Kanji များဖြစ်သော 受付 (ဧည့်ကြို/လက်ခံ)၊ 記入 (ဖြည့်စွက်)၊ 提出 (တင်သွင်း)၊ 保険証 (ကျန်းမာရေးအာမခံကတ်) နှင့် 在留カード ကို တွဲဖက်လေ့ကျင့်ထားရမည်။',
    ],
    keyPoints_en: [
      'JFT-Basic tests CEFR A2 practical Japanese across four sections—Script & Vocab, Conversation, Listening, and Reading—requiring 200 out of 250 points to pass.',
      'Recognize everyday shop notices: Eigyou Jikan (business hours), Teikyuubi (regular holiday), Junbichuu (preparing/closed), Muryou (free), and Waribiki (discount).',
      'Master facility warnings: Koshouchuu (out of order), Seisouchuu (cleaning in progress), Kinen (no smoking), Satsuei Kinshi (no photos), and Hijouguchi (emergency exit).',
      'Know municipal and clinic Kanji: Uketsuke (reception), Kinyuu (fill in), Teishutsu (submit), Hokenshou (health insurance card), and Zairyuu Kaado (residence card).',
    ],
    vocabHighlights: [
      { kanji: '営業時間', reading: 'えいぎょうじかん', my: 'ဆိုင်ဖွင့်ချိန်・လုပ်ငန်းချိန်' },
      { kanji: '故障中', reading: 'こしょうちゅう', my: 'စက်ပျက်နေပါသည်' },
      { kanji: '提出', reading: 'ていしゅつ', my: 'စာရွက်စာတမ်းတင်သွင်းခြင်း' },
    ],
  },
  {
    id: 'LM-22',
    unitNumber: 22,
    sector: 'jft_hospitality',
    title_my: 'လုပ်ငန်းခွင်သုံး အခြေခံဂျပန်သဒ္ဒါနှင့် ဝိဘတ် (助詞) အသုံးအနှုန်းများ',
    title_en: 'Core Workplace Grammar & Essential Particles',
    title_ja: '職場で必須の日本語文法・助詞と表現パターン',
    summary_my:
      'ဂျပန်လုပ်ငန်းခွင်တွင် ခွင့်တောင်းခြင်း၊ တားမြစ်ချက်နားလည်ခြင်း၊ ကြိုတင်ပြင်ဆင်ခြင်းနှင့် တာဝန်ညွှန်ကြားချက်များအတွက် မရှိမဖြစ်သဒ္ဒါပုံစံများနှင့် 助詞 (に・で・を) ခွဲခြားသုံးနည်းကို လေ့လာပါ။',
    summary_en:
      'Solidify A2/N4 workplace grammar patterns for asking permission, understanding prohibitions and obligations, preparing tasks ahead, and choosing accurate particles.',
    durationMin: 14,
    recommendedBatch: 2,
    isFree: false,
    keyPoints_my: [
      'ခွင့်တောင်းရာတွင် 「〜てもいいですか」(လုပ်လို့ရပါသလား)၊ တားမြစ်ချက်တွင် 「〜てはいけません」(မလုပ်ရပါ)၊ မဖြစ်မနေလုပ်ရမည့်တာဝန်တွင် 「〜なければなりません」(လုပ်ရပါမည်) ပုံစံ ၃ မျိုးကို ခိုင်မာစွာသိရမည်။',
      'လုပ်ငန်းခွင်အမေးများသော 「〜ておきます」(ကြိုတင်လုပ်ထားသည် — ဥပမာ 準備しておきます) နှင့် 「〜てしまいます」(ပြီးဆုံးသွား/မှားလုပ်မိ — ဥပမာ 忘れてしまいました) ကွာခြားချက်ကို မှတ်သားပါ။',
      'ညွှန်ကြားချက်စကား 「〜ようにしてください」(ဖြစ်အောင် ဂရုစိုက်လုပ်ပေးပါ) နှင့် 「〜かもしれません」(ဖြစ်နိုင်ခြေရှိသည်) တို့သည် JFT နှင့် SSW စာမေးပွဲနားထောင်ပုစ္ဆာများတွင် အမြဲပါဝင်သည်။',
      'ဝိဘတ် に (အချိန်တိကျ/ဦးတည်ရာ/တည်ရှိရာ) နှင့် で (အလုပ်လုပ်ရာနေရာ/သုံးစွဲသောကိရိယာ) ကို မမှားအောင်ခွဲသုံးပါ — ဥပမာ 事務所にいます နှင့် 食堂で働きます။',
    ],
    keyPoints_en: [
      'Master the core workplace modal trio: “-te mo ii desu ka” (permission), “-te wa ikemasen” (prohibition), and “-nakereba narimasen” (obligation).',
      'Contrast “-te okimasu” (do something in advance as preparation) with “-te shimaimasu” (completed entirely or accidental regret).',
      'Recognize polite instructions (“-you ni shite kudasai”: please make sure to) and likelihood (“-kamo shiremasen”: might happen) common in JFT listening items.',
      'Distinguish particles cleanly: “ni” for exact time, destination, and existence; “de” for location of an action and tools or means used.',
    ],
    vocabHighlights: [
      { kanji: '準備しておく', reading: 'じゅんびしておく', my: 'ကြိုတင်ပြင်ဆင်ထားခြင်း' },
      { kanji: '気をつける', reading: 'きをつける', my: 'သတိထားဂရုစိုက်ခြင်း' },
      { kanji: '助詞', reading: 'じょし', my: 'ဂျပန်သဒ္ဒါ ဝိဘတ်စကားလုံးများ' },
    ],
  },
  {
    id: 'LM-23',
    unitNumber: 23,
    sector: 'jft_hospitality',
    title_my: 'ဂျပန်နေ့စဉ်ဘဝစကားပြောများနှင့် လုပ်ငန်းခွင်ဆက်သွယ်ရေး',
    title_en: 'Daily Life in Japan & Workplace Dialogues',
    title_ja: '日本での生活会話と職場コミュニケーション',
    summary_my:
      'အလုပ်နောက်ကျ/ခွင့်ယူဖုန်းဆက်နည်း၊ အမှိုက်ခွဲပစ်စည်းကမ်း၊ ဆေးခန်း/စာတိုက်စကားပြောများနှင့် လုပ်ဖော်ကိုင်ဖက်များနှင့် ချောမွေ့စွာပြောဆိုဆက်သွယ်နည်းကို လေ့လာပါ။',
    summary_en:
      'Practice realistic Japanese dialogues for calling in late or sick, sorting household garbage, visiting clinics or post offices, and confirming workplace shifts.',
    durationMin: 12,
    recommendedBatch: 3,
    isFree: false,
    keyPoints_my: [
      'ရထားနောက်ကျ၍ 遅刻 (နောက်ကျ) မည် သို့မဟုတ် ဖျား၍ 欠勤 (အလုပ်နား) မည်ဆိုပါက အလုပ်မစမီ မန်နေဂျာထံ ဖုန်းဖြင့်တိုက်ရိုက်ဆက်သွယ်၍ အကြောင်းရင်းနှင့် ခန့်မှန်းရောက်ချိန်ကို ပြောရမည်။',
      'ဂျပန်တွင် ゴミの分別 (အမှိုက်ခွဲပစ်ခြင်း) အလွန်တင်းကျပ်ပြီး 燃えるゴミ (မီးရှို့နိုင်)၊ 燃えないゴミ (မီးမရှို့နိုင်)၊ 資源ゴミ (ပြန်လည်အသုံးပြုနိုင် — PET ဘူး/ဗူးခွံ/စက္ကူ) ကို သတ်မှတ်ရက်မနက်တွင်သာ စွန့်ပစ်ရသည်။',
      'စကားနားမလည်လျှင် 「すみません、もう一度お願いします」「ゆっくり話していただけますか」「これは日本語で何と言いますか」 ဟု ချက်ချင်းပြန်မေးတတ်ခြင်းသည် JFT စကားပြောပုစ္ဆာတွင် အမှတ်ရစေသည်။',
      'အလုပ်ချိန်ဇယား (シフト) ပြောင်းလဲလိုခြင်း သို့မဟုတ် ခွင့်တောင်းလိုပါက နောက်ဆုံးအချိန်မှမပြောဘဲ ရက်အတော်ကြာကြိုတင်၍ 「ご相談があるのですが」 ဟု ယဉ်ကျေးစွာတိုင်ပင်ရမည်။',
    ],
    keyPoints_en: [
      'If a train delay causes tardiness (Chikoku) or illness causes absence (Kekkin), phone your supervisor before shift start with the reason and expected arrival time.',
      'Follow local municipal garbage sorting strictly: burnable (Moeru Gomi), non-burnable (Moenai Gomi), and recyclables (Shigen Gomi) put out only on designated mornings.',
      'Use polite clarification phrases naturally whenever needed: “Mou ichido onegaishimasu” and “Yukkuri hanashite itadakemasu ka.”',
      'Request shift changes or leave well in advance using “Go-soudan ga aru no desu ga” rather than waiting until the last minute.',
    ],
    vocabHighlights: [
      { kanji: '遅刻・欠勤', reading: 'ちこく・けっきん', my: 'အလုပ်နောက်ကျခြင်း・အလုပ်ပျက်ကွက်ခြင်း' },
      { kanji: '資源ゴミ', reading: 'しげんごみ', my: 'ပြန်လည်အသုံးပြုနိုင်သောအမှိုက်' },
      { kanji: '相談', reading: 'そうだん', my: 'တိုင်ပင်ဆွေးနွေးခြင်း' },
    ],
  },
  {
    id: 'LM-24',
    unitNumber: 24,
    sector: 'jft_hospitality',
    title_my: 'ဟိုတယ် Front Desk ဧည့်ကြိုလုပ်ငန်းနှင့် ဧည့်ခန်းသန့်ရှင်းရေး (客室清掃) စံနှုန်း',
    title_en: 'Hotel Front Desk & Housekeeping Standards',
    title_ja: '宿泊フロント業務と客室清掃の接客基準',
    summary_my:
      'ဟိုတယ် Check-in/Check-out လုပ်ငန်းစဉ်၊ နိုင်ငံခြားဧည့်သည်ပတ်စ်ပို့မိတ္တူစည်းမျဉ်း၊ အိတ်အပ်နှံဝန်ဆောင်မှုနှင့် 客室清掃 တွင် မေ့ကျန်ပစ္စည်းစစ်ဆေးနည်းများကို လေ့လာပါ။',
    summary_en:
      'Learn Japanese hotel front-desk procedures, legal passport verification for overseas guests, luggage service, and meticulous guest-room housekeeping standards.',
    durationMin: 14,
    recommendedBatch: 4,
    isFree: false,
    keyPoints_my: [
      'Check-in လက်ခံရာတွင် ကြိုတင်ဘွတ်ကင်အမည်၊ တည်းခိုရက် (泊数) ကို အတည်ပြုပြီး ဂျပန်旅館業法 (ဟိုတယ်ဥပဒေ) အရ ဂျပန်တွင်နေရပ်လိပ်စာမရှိသော နိုင်ငံခြားဧည့်သည်များ၏ ပတ်စ်ပို့မိတ္တူကို ယဉ်ကျေးစွာကူးယူသိမ်းဆည်းရသည်။',
      'အခန်းကတ်ပေးအပ်ချိန်တွင် Wi-Fi၊ မနက်စာအချိန်နှင့်နေရာ၊ 大浴場 (ရေပူစမ်း) နှင့် Check-out အချိန်တို့ကို ရှင်းလင်းစွာ 館内案内 ရှင်းပြရမည်။',
      '客室清掃 (အခန်းသန့်ရှင်းရေး) မဝင်မီ DND (မနှောင့်ယှက်ရ) ကတ်ချိတ်ထားမထားစစ်ဆေးပြီး တံခါး ၃ ချက်ခေါက်ကာ 「失礼いたします、清掃でございます」 ဟု အသံပေးဝင်ရမည်။',
      'အခန်းသန့်ရှင်းရေးတွင် ခုတင်အောက်၊ အံဆွဲနှင့် ရေချိုးခန်းအတွင်း 忘れ物 (မေ့ကျန်ပစ္စည်း) ရှိမရှိ စစ်ဆေးပြီး တွေ့ရှိပါက တစ်ဦးတည်းမသိမ်းဘဲ အခန်းနံပါတ်နှင့်အချိန်မှတ်တမ်းတင်ကာ ချက်ချင်းフロント သို့အပ်နှံရသည်။',
    ],
    keyPoints_en: [
      'At check-in, confirm guest name and stay duration; under Japan’s Hotel Business Act, politely request and copy passports for non-resident foreign guests.',
      'Hand over the room key card while clearly explaining Wi-Fi access, breakfast hours/venue, public bath hours, and check-out time.',
      'Before entering a room for housekeeping, check for a Do Not Disturb sign, knock three times, and announce “Shitsurei itashimasu, seisou de gozaimasu.”',
      'Inspect drawers, under beds, and bathrooms thoroughly for lost items (Wasuremono); immediately tag any found item with room number and time and turn it in to the Front Desk.',
    ],
    vocabHighlights: [
      { kanji: '旅館業法', reading: 'りょかんぎょうほう', my: 'ဂျပန်ဟိုတယ်နှင့်တည်းခိုခန်းလုပ်ငန်းဥပဒေ' },
      { kanji: '客室清掃', reading: 'きゃくしつせいそう', my: 'ဟိုတယ်ဧည့်ခန်းသန့်ရှင်းရေး' },
      { kanji: '忘れ物', reading: 'わすれもの', my: 'ဧည့်သည်မေ့ကျန်ခဲ့သောပစ္စည်း' },
    ],
  },
  {
    id: 'LM-25',
    unitNumber: 25,
    sector: 'jft_hospitality',
    title_my: 'လုပ်ငန်းခွင် Keigo ယဉ်ကျေးစကား၊ 報連相 နှင့် ဂျပန်လုပ်ငန်းခွင်စည်းကမ်း',
    title_en: 'Business Keigo, Hou-Ren-So & Workplace Manners',
    title_ja: 'ビジネス敬語・報連相と日本の職場マナー',
    summary_my:
      '尊敬語 (တစ်ဖက်သားကိုဂုဏ်တင်)၊ 謙譲語 (မိမိကိုယ်ကိုနှိမ့်ချ) နှင့် 丁寧語 ခွဲခြားသုံးနည်း၊ クッション言葉 ရှေ့ခံစကားများနှင့် ဂျပန်လုပ်ငန်းခွင်၏ အရေးအကြီးဆုံး 報連相 မူဝါဒကို ကျွမ်းကျင်အောင်လေ့လာပါ။',
    summary_en:
      'Master Sonkeigo, Kenjougo, and Teineigo distinctions, polite cushion phrases, and Japan’s golden Hou-Ren-So communication rule for workplace trust.',
    durationMin: 14,
    recommendedBatch: 5,
    isFree: false,
    keyPoints_my: [
      '尊敬語 သည် ဧည့်သည်/အထက်လူကြီး၏လုပ်ရပ်ကို ဂုဏ်တင်ခြင်း (いらっしゃる・召し上がる・おっしゃる) ဖြစ်ပြီး、謙譲語 သည် မိမိ၏လုပ်ရပ်ကိုနှိမ့်ချခြင်း (参る・申す・いたす・拝見する) ဖြစ်သည်။ နှစ်ခုကို မရောထွေးမိအောင် ဂရုစိုက်ရမည်။',
      'ငြင်းဆိုခြင်း သို့မဟုတ် တောင်းဆိုခြင်းမပြုမီ クッション言葉 ဖြစ်သော 「恐れ入りますが」「お手数ですが」「あいにくですが」 တို့ကို ရှေ့မှခံပြောခြင်းဖြင့် ယဉ်ကျေးနူးညံ့စေသည်။',
      '報連相 (報告 အစီရင်ခံ・連絡 ဆက်သွယ်・相談 တိုင်ပင်) ၏ ရွှေစည်းမျဉ်းမှာ 「悪い報告ほど早く」(မကောင်းသောသတင်း/အမှားဖြစ်လေ ပိုမြန်မြန်အစီရင်ခံရလေ) ဖြစ်ပြီး နိဂုံးချုပ်အဖြေ (結論) ကို အရင်ပြောရသည်။',
      'ဂျပန်လုပ်ငန်းခွင်တွင် 5分前行動 (၅ မိနစ်ကြိုတင်အသင့်ဖြစ်နေခြင်း)၊ မနက် 「おはようございます」 နှင့် အလုပ်ဆင်းချိန် 「お先に失礼いたします・お疲れ様でした」 နှုတ်ဆက်မှုသည် အသင်းအဖွဲ့ယုံကြည်မှုကို တည်ဆောက်ပေးသည်။',
    ],
    keyPoints_en: [
      'Keep Sonkeigo (elevating guests/superiors: irassharu, meshiagaru, ossharu) strictly separate from Kenjougo (humbling yourself: mairu, mousu, itasu, haiken suru).',
      'Soften requests or refusals with Cushion Words such as “Osoreirimasu ga,” “Otesuu desu ga,” and “Ainiku desu ga.”',
      'Follow Hou-Ren-So (Report, Contact, Consult): report bad news or mistakes fastest, and state the conclusion first before giving supporting details.',
      'Build strong workplace trust through “5 minutes early” punctuality and consistent Japanese greetings (“Ohayou gozaimasu,” “Otsukaresama deshita,” “Osaki ni shitsurei itashimasu”).',
    ],
    vocabHighlights: [
      { kanji: '尊敬語・謙譲語', reading: 'そんけいご・けんじょうご', my: 'ဂုဏ်တင်ယဉ်ကျေးစကား・နှိမ့်ချယဉ်ကျေးစကား' },
      { kanji: 'クッション言葉', reading: 'くっしょんことば', my: 'နူးညံ့စေသော ရှေ့ခံယဉ်ကျေးစကား' },
      { kanji: '5分前行動', reading: 'ごふんまえこうどう', my: 'သတ်မှတ်ချိန်ထက် ၅ မိနစ်ကြိုတင်လုပ်ဆောင်ခြင်း' },
    ],
  },
];
