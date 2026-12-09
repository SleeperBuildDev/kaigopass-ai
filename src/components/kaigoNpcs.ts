import * as THREE from 'three';
import { KYOTO, VoxelBuilder, shade, type BuildingId, type ToonKit } from './kaigoVoxel';

export interface NpcDialogueLine {
  ja: string;
  reading: string;
  my: string;
  en: string;
}

export interface NpcProfile {
  id: string;
  nameMy: string;
  nameEn: string;
  nameJp: string;
  roleMy: string;
  roleEn: string;
  accentHex: string;
  portraitDataUrl: string;
  lines: NpcDialogueLine[];
  tipXpReward: number;
  suggestedBuilding?: BuildingId;
  suggestedLabelMy?: string;
  suggestedLabelEn?: string;
  externalUrl?: string;
  externalLabelMy?: string;
  externalLabelEn?: string;
}

export interface TownNpcsBundle {
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  profiles: NpcProfile[];
  getProfile: (id: string) => NpcProfile | undefined;
  getNpcPosition: (id: string, out: THREE.Vector3) => boolean;
  findNearbyNpc: (px: number, pz: number, radius?: number) => NpcProfile | null;
  setTalkingNpc: (id: string | null) => void;
  update: (dt: number, t: number, playerX: number, playerZ: number) => void;
  dispose: () => void;
}

// ============================================================================
// Internal Appearance & Blueprint Types
// ============================================================================
type HairStyle =
  | 'bob'
  | 'short'
  | 'chef_toque'
  | 'ponytail'
  | 'railway_cap'
  | 'silver_bun'
  | 'long_wave'
  | 'shiba';

interface NpcAppearance {
  kind: 'human' | 'shiba';
  scale: number;
  skinHex: string;
  hairHex: string;
  hairStyle: HairStyle;
  topHex: string;
  topAccentHex: string;
  bottomHex: string;
  shoeHex: string;
  glasses?: boolean;
  mustache?: boolean;
  elderSmile?: boolean;
  backpackHex?: string;
  clipboard?: boolean;
  notebook?: boolean;
  scarfHex?: string;
  hairClipHex?: string;
  cane?: boolean;
  apron?: boolean;
  bandanaHex?: string;
  brassButtons?: boolean;
  obiHex?: string;
}

interface NpcBlueprint {
  id: string;
  nameMy: string;
  nameEn: string;
  nameJp: string;
  roleMy: string;
  roleEn: string;
  accentHex: string;
  tipXpReward: number;
  suggestedBuilding?: BuildingId;
  suggestedLabelMy?: string;
  suggestedLabelEn?: string;
  externalUrl?: string;
  externalLabelMy?: string;
  externalLabelEn?: string;
  lines: NpcDialogueLine[];
  startX: number;
  startZ: number;
  homeYaw: number;
  waypoints?: ReadonlyArray<[number, number]>;
  walkSpeed?: number;
  appearance: NpcAppearance;
}

const NPC_BLUEPRINTS: readonly NpcBlueprint[] = [
  {
    id: 'sensei_sato',
    nameMy: 'ဆရာမ Sato',
    nameEn: 'Sensei Sato',
    nameJp: '介護先生',
    roleMy: 'စာမေးပွဲနည်းပြဆရာမ',
    roleEn: 'Kaigo Exam Instructor',
    accentHex: '#E5534B',
    tipXpReward: 10,
    suggestedBuilding: 'exam',
    suggestedLabelMy: 'စာမေးပွဲခန်းမသို့ ဝင်မယ်',
    suggestedLabelEn: 'Enter Exam Hall',
    startX: -2.4,
    startZ: -5.8,
    homeYaw: 0.42,
    lines: [
      {
        ja: 'ようこそ！介護試験のコツを教えますね。',
        reading: 'Youkoso! Kaigo shiken no kotsu o oshiemasu ne.',
        my: 'ကြိုဆိုပါတယ်နော်။ ဂျပန်စောင့်ရှောက်ရေးစာမေးပွဲအတွက် အရေးကြီးဆုံးအချက်တွေကို ဆရာမ ပြောပြမယ်။',
        en: 'Welcome! Let me share the golden tips for passing the Japan Caregiving exam.',
      },
      {
        ja: '片麻痺の着替えは「脱健着患（だっけんちゃっかん）」が基本ですよ。',
        reading: 'Katamahi no kigae wa "Dakken-Chakkan" ga kihon desu yo.',
        my: 'တစ်ခြမ်းလေဖြတ်လူနာ အဝတ်လဲပေးတဲ့အခါ ကောင်းတဲ့ဘက်က စချွတ်ပြီး မသန်တဲ့ဘက်က စဝတ်ပေးရပါတယ် (Dakken-Chakkan)။',
        en: 'For hemiplegia dressing, remember Dakken-Chakkan: undress the healthy side first, dress the affected side first.',
      },
      {
        ja: '認知症の方には、否定せず穏やかに寄り添うことが一番大切です。',
        reading: 'Ninchishou no kata ni wa, hitei sezu odayaka ni yorisou koto ga ichiban taisetsu desu.',
        my: 'မှတ်ဉာဏ်ချို့ယွင်းတဲ့ သက်ကြီးရွယ်အိုတွေကို ငြင်းပယ်မပြောဘဲ နွေးထွေးညင်သာစွာ နားထောင်ပေးတာက စာမေးပွဲမှာ အမြဲအမှတ်ရတဲ့ အဖြေပါပဲ။',
        en: 'For dementia care, never contradict; validate gently and stay calm beside them. That always scores full marks.',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 0.98,
      skinHex: '#F4CCA9',
      hairHex: '#251F26',
      hairStyle: 'bob',
      topHex: '#EFE3CE',
      topAccentHex: '#5B8F78',
      bottomHex: '#2D3A54',
      shoeHex: '#5C3C28',
      glasses: true,
      clipboard: true,
    },
  },
  {
    id: 'ko_aung',
    nameMy: 'ကိုအောင်',
    nameEn: 'Ko Aung',
    nameJp: '先輩介護士',
    roleMy: 'ဂျပန်ရောက် စီနီယာကဲဂို',
    roleEn: 'Myanmar Senior Kaigo',
    accentHex: '#3D86C4',
    tipXpReward: 10,
    suggestedBuilding: 'exam',
    suggestedLabelMy: 'Batch 10 ခုလုံး လေ့ကျင့်မယ်',
    suggestedLabelEn: 'Practice All 10 Batches',
    startX: 2.8,
    startZ: 2.2,
    homeYaw: -0.5,
    waypoints: [
      [2.8, 1.5],
      [2.8, 5.2],
    ],
    walkSpeed: 1.05,
    lines: [
      {
        ja: 'おはよう！ミャンマーから一緒に頑張ろうね！',
        reading: 'Ohayou! Myanmaa kara issho ni ganbarou ne!',
        my: 'မင်္ဂလာပါ ညီလေးညီမလေးရေ။ ကိုအောင်လည်း ဒီကနေပဲ စလေ့ကျင့်ပြီး အခု ဂျပန်မှာ ကဲဂိုအလုပ် ဝင်နေပြီဗျ။',
        en: 'Good morning! I started right here from Myanmar and now I am working happily in Japan as a caregiver.',
      },
      {
        ja: '日本の介護職は給料も安定していて、やりがいがいっぱいですよ。',
        reading: 'Nihon no kaigoshoku wa kyuuryou mo antei shite ite, yarigai ga ippai desu yo.',
        my: 'ဂျပန်ကဲဂိုအလုပ်က လစာလည်း တည်ငြိမ်သလို အဘိုးအဘွားတွေရဲ့ ကျေးဇူးတင်အပြုံးကို မြင်ရတိုင်း တကယ်ကြည်နူးရပါတယ်။',
        en: 'Caregiving in Japan offers a steady salary and huge fulfillment every time the elders smile and thank you.',
      },
      {
        ja: '試験場の10バッチを全部クリアすれば、本番も絶対大丈夫！',
        reading: 'Shikenjou no juu-batchi o zenbu kuria sureba, honban mo zettai daijoubu!',
        my: 'စာမေးပွဲခန်းမထဲက Batch 10 ခုလုံးကို သေချာပြီးအောင် လေ့ကျင့်ထားရင် တကယ့်စာမေးပွဲမှာ အေးဆေးအောင်မှာ သေချာတယ်နော်။',
        en: 'Finish all 10 batches inside the Exam Hall and you will walk into the real test with total confidence.',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 1.02,
      skinHex: '#E9BC94',
      hairHex: '#1F1B22',
      hairStyle: 'short',
      topHex: '#3D86C4',
      topAccentHex: '#F3F6FA',
      bottomHex: '#26344C',
      shoeHex: '#EFECE6',
    },
  },
  {
    id: 'maya_cofounder',
    nameMy: 'မာရာ (Maya)',
    nameEn: 'Maya',
    nameJp: '共同創設者 マヤ',
    roleMy: 'KaigoPass AI ပူးတွဲတည်ထောင်သူ',
    roleEn: 'Co-Founder, KaigoPass AI',
    accentHex: '#C83E52',
    tipXpReward: 15,
    externalUrl: 'https://www.writermaya.com',
    externalLabelMy: 'ဟုတ်ကဲ့ — writermaya.com သို့ သွားမယ်',
    externalLabelEn: 'Yes — Visit writermaya.com',
    startX: -2.15,
    startZ: 2.05,
    homeYaw: 0.62,
    lines: [
      {
        ja: 'はじめまして！KaigoPass AI 共同創設者のマヤです。',
        reading: 'Hajimemashite! KaigoPass AI kyoudou-sousetsusha no Maya desu.',
        my: 'မင်္ဂလာပါရှင်၊ မာရာ (Maya) ပါ။ KaigoPass AI ရဲ့ ပူးတွဲတည်ထောင်သူဖြစ်ပြီး ဂျပန် SSW ခရီးစဉ်ကို ကြိုးစားနေတဲ့ သင်တန်းသားအားလုံးကို နွေးထွေးစွာ ကြိုဆိုပါတယ်ရှင်။',
        en: 'Nice to meet you! I am Maya, Co-Founder of KaigoPass AI. Warmest welcome to our Kyoto town as you prepare for your Japan SSW journey.',
      },
      {
        ja: 'この京都の町で、試験・敬語・漢字を毎日少しずつ楽しんでね。',
        reading: 'Kono Kyouto no machi de, shiken, keigo, kanji o mainichi sukoshi zutsu tanoshinde ne.',
        my: 'ဒီကျိုတိုမြို့လေးထဲမှာ စာမေးပွဲခန်းမ၊ Keigo စကားပြောဒိုဂျိုနဲ့ ဝေါဟာရစာကြည့်တိုက်တွေကို နေ့တိုင်း နည်းနည်းစီ ပျော်ပျော်ရွှင်ရွှင် လေ့ကျင့်သွားရင် ဂျပန်အိပ်မက်ဆီ အမြန်ဆုံး ရောက်နိုင်မှာပါရှင်။',
        en: 'Explore the Exam Hall, Keigo Dojo, and Kanji Library a little every day in this Kyoto town — steady daily practice will carry you straight to your Japan dream.',
      },
      {
        ja: 'よかったら、私のウェブサイト writermaya.com にも遊びに来ませんか？',
        reading: 'Yokattara, watashi no webusaito writermaya.com ni mo asobi ni kimasen ka?',
        my: 'မာရာရဲ့ ကိုယ်ပိုင်ဝက်ဘ်ဆိုက် www.writermaya.com မှာလည်း မြန်မာဇာတ်ညွှန်းရေးနည်း၊ ပုံပြင်တွေနဲ့ ဖန်တီးမှုသင်ခန်းစာတွေ မျှဝေထားပါတယ်။ အခု တစ်ခါတည်း သွားလည်ကြည့်ချင်သလားရှင်။',
        en: 'Would you also like to visit my personal website www.writermaya.com for Burmese scriptwriting, stories, and creative lessons? Tap Yes below to open it right now!',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 0.97,
      skinHex: '#F3C9A6',
      hairHex: '#1F1822',
      hairStyle: 'long_wave',
      topHex: '#8C2334',
      topAccentHex: '#FAF3E6',
      bottomHex: '#2C232A',
      shoeHex: '#5A2A2E',
      scarfHex: '#E8B852',
      hairClipHex: '#F0B44C',
      notebook: true,
    },
  },
  {
    id: 'chef_takahashi',
    nameMy: 'စားဖိုမှူး Takahashi',
    nameEn: 'Chef Takahashi',
    nameJp: '料理長',
    roleMy: 'ရာမန်ဆိုင် စားဖိုမှူး',
    roleEn: 'Ramen Master & Hygiene Mentor',
    accentHex: '#F0B44C',
    tipXpReward: 10,
    suggestedBuilding: 'keigo',
    suggestedLabelMy: 'စကားပြောဒိုဂျိုသို့ သွားမယ်',
    suggestedLabelEn: 'Visit Keigo Dojo',
    startX: -5.4,
    startZ: 8.6,
    homeYaw: 0.08,
    lines: [
      {
        ja: 'いらっしゃいませ！温かいラーメンでもどうだい？',
        reading: 'Irasshaimase! Atatakai raamen demo dou dai?',
        my: 'ကြွပါခင်ဗျာ။ စာကျက်ရတာ ပင်ပန်းနေပြီလား။ ရာမန်ပူပူလေးရနံ့နဲ့အတူ ဂျပန်စကားယဉ်ကျေးမှု လေ့လာသွားဦးနော်။',
        en: 'Welcome in! Tired from studying? Enjoy the ramen aroma and pick up a quick hygiene and Keigo tip.',
      },
      {
        ja: '食品衛生の危険温度帯は10℃から60℃！しっかり覚えておけよ。',
        reading: 'Shokuhin eisei no kiken ondotai wa juu-do kara rokujuu-do! Shikkari oboete oke yo.',
        my: 'အစားအသောက်ဘေးကင်းရေး HACCP စည်းမျဉ်းမှာ ဘက်တီးရီးယားပေါက်ပွားလွယ်တဲ့ အန္တရာယ်အပူချိန်ဇုန်က 10°C ကနေ 60°C ကြားဖြစ်တယ်ဆိုတာ သေချာမှတ်ထားနော်။',
        en: 'In HACCP food hygiene, 10C to 60C is the bacterial danger zone. Keep hot food hot and cold food cold!',
      },
      {
        ja: '敬語道場で「いらっしゃいませ」と「かしこまりました」を練習するといいぞ！',
        reading: 'Keigo doujou de "Irasshaimase" to "Kashikomarimashita" o renshuu suru to ii zo!',
        my: 'စကားပြောဒိုဂျိုမှာ "Irasshaimase" နဲ့ "Kashikomarimashita" လို ယဉ်ကျေးတဲ့ ခဲဂိုစကားတွေကို နေ့တိုင်း အသံထွက်လေ့ကျင့်ကြည့်ပါ။',
        en: 'Practice polite Keigo like "Irasshaimase" and "Kashikomarimashita" over at the Keigo Dojo!',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 1.03,
      skinHex: '#F1C59F',
      hairHex: '#352D2C',
      hairStyle: 'chef_toque',
      topHex: '#F6F1E7',
      topAccentHex: '#D84E45',
      bottomHex: '#2E313D',
      shoeHex: '#382B26',
      mustache: true,
      apron: true,
      bandanaHex: '#D84E45',
    },
  },
  {
    id: 'ma_hnin',
    nameMy: 'မနှင်း',
    nameEn: 'Ma Hnin',
    nameJp: 'SSW合格者',
    roleMy: 'SSW စာမေးပွဲအောင်ပြီးသူ',
    roleEn: 'SSW Exam Passer',
    accentHex: '#28C295',
    tipXpReward: 10,
    suggestedBuilding: 'vocab',
    suggestedLabelMy: 'ဝေါဟာရစာကြည့်တိုက် ဝင်မယ်',
    suggestedLabelEn: 'Open Kanji Library',
    startX: 7.4,
    startZ: 2.2,
    homeYaw: -1.57,
    waypoints: [
      [6.2, 2.2],
      [8.6, 2.2],
    ],
    walkSpeed: 0.95,
    lines: [
      {
        ja: 'こんにちは！私は毎日漢字カードをコツコツ覚えました。',
        reading: 'Konnichiwa! Watashi wa mainichi kanji kaado o kotsukotsu oboemashita.',
        my: 'မင်္ဂလာပါရှင်။ မနှင်းကတော့ ဝေါဟာရကတ်ပြားလေးတွေကို နေ့တိုင်း ဖြည်းဖြည်းချင်း ကျက်ရင်း SSW စာမေးပွဲကို တစ်ခါတည်း အောင်ခဲ့တာပါ။',
        en: 'Hello! I passed the SSW exam on my first try by steadily reviewing Kanji flashcards every single day.',
      },
      {
        ja: '朝15分、夜15分だけで300語が自然に頭に入りますよ。',
        reading: 'Asa juugo-fun, yoru juugo-fun dake de sanbyaku-go ga shizen ni atama ni hairimasu yo.',
        my: 'မနက် ၁၅ မိနစ်၊ ည ၁၅ မိနစ်လောက်ပဲ အချိန်ပေးရင်တောင် ကဲဂိုဝေါဟာရ အလုံး ၃၀၀ က သူ့အလိုလို မှတ်မိလာပါလိမ့်မယ်။',
        en: 'Just 15 minutes in the morning and 15 minutes at night makes all 300 caregiving words stick naturally.',
      },
      {
        ja: '特に「排泄」「入浴」「移乗」の漢字は図書館で必ずチェックしてね！',
        reading: 'Toku ni "Haisetsu", "Nyuuyoku", "Ijou" no kanji wa toshokan de kanarazu chekku shite ne!',
        my: 'အထူးသဖြင့် ရေချိုးပေးခြင်း (入浴)၊ ရွှေ့ပြောင်းပေးခြင်း (移乗) နဲ့ သန့်စင်ခန်းကူညီခြင်း (排泄) ကန်ဂျီတွေကို စာကြည့်တိုက်မှာ သေချာဖတ်ထားနော်။',
        en: 'Be sure to review Bathing (Nyuuyoku), Transfer (Ijou), and Toileting (Haisetsu) in the Kanji Library!',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 0.95,
      skinHex: '#F3C8A4',
      hairHex: '#231C24',
      hairStyle: 'ponytail',
      topHex: '#EC8CA9',
      topAccentHex: '#FAF3E8',
      bottomHex: '#353C52',
      shoeHex: '#6E4530',
      backpackHex: '#BD8652',
    },
  },
  {
    id: 'station_tanaka',
    nameMy: 'ဘူတာရုံမှူး Tanaka',
    nameEn: 'Station Master Tanaka',
    nameJp: '駅長',
    roleMy: 'တိုကျိုဘူတာရုံမှူး',
    roleEn: 'Tokyo Station Master',
    accentHex: '#6CA6E8',
    tipXpReward: 10,
    suggestedBuilding: 'pro',
    suggestedLabelMy: 'KBZPay ဝင်ပေါက် ကြည့်မယ်',
    suggestedLabelEn: 'Visit Ticket Gate',
    startX: 7.4,
    startZ: 9.6,
    homeYaw: -0.45,
    lines: [
      {
        ja: '出発進行！東京行きの準備は順調ですか？',
        reading: 'Shuppatsu shinkou! Toukyou-iki no junbi wa junchou desu ka?',
        my: 'ခရီးစဉ်စတင်ဖို့ အဆင်သင့်ဖြစ်ပြီလားခင်ဗျာ။ တိုကျိုကို သွားမယ့် သင်တန်းသားတွေအတွက် အရေးကြီးတဲ့ လက်မှတ်နဲ့ စာရွက်စာတမ်းအချက်လေး ပြောပြမယ်။',
        en: 'All aboard! Are your Tokyo preparations on track? Let me share two essential departure tips.',
      },
      {
        ja: '日本の面接では、JIS規格の履歴書を丁寧に書くことが信頼につながります。',
        reading: 'Nihon no mensetsu de wa, JIS kikaku no rirekisho o teinei ni kaku koto ga shinrai ni tsunagarimasu.',
        my: 'ဂျပန်အင်တာဗျူးတွေမှာ JIS စံချိန်မီ ကိုယ်ရေးရာဇဝင် (Rirekisho) ကို သေသပ်မှန်ကန်စွာ ပြင်ဆင်ထားတာက အလုပ်ရှင်ရဲ့ ယုံကြည်မှုကို ရစေပါတယ်။',
        en: 'In Japanese interviews, a neat standard JIS Rirekisho resume builds immediate trust with employers.',
      },
      {
        ja: 'ゲートでコード「KAIGO7FREE」を使えば、7日間無料でPro機能を体験できますよ！',
        reading: 'Geeto de koodo "KAIGO7FREE" o tsukaeba, nanokakan muryou de Puro kinou o taiken dekimasu yo!',
        my: 'KBZPay ဝင်ပေါက်မှာ "KAIGO7FREE" ကုဒ်လေး ရိုက်ထည့်လိုက်ရင် Pro လေ့ကျင့်ခန်းအားလုံးကို ၇ ရက်တိတိ အခမဲ့ စမ်းသပ်အသုံးပြုနိုင်ပါတယ်ခင်ဗျာ။',
        en: 'Enter promo code KAIGO7FREE at the Ticket Gate to unlock 7 full days of Pro access for free!',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 1.02,
      skinHex: '#F0C5A0',
      hairHex: '#2E2B32',
      hairStyle: 'railway_cap',
      topHex: '#1E2E52',
      topAccentHex: '#F0B44C',
      bottomHex: '#1A243C',
      shoeHex: '#222128',
      brassButtons: true,
    },
  },
  {
    id: 'obaa_yuki',
    nameMy: 'အဘွား Yuki',
    nameEn: 'Obaa-chan Yuki',
    nameJp: '82歳',
    roleMy: 'ကျိုတိုရွာမှ အဘွား (၈၂ နှစ်)',
    roleEn: 'Kyoto Elder Resident (82)',
    accentHex: '#C274B0',
    tipXpReward: 10,
    suggestedBuilding: 'keigo',
    suggestedLabelMy: 'စကားပြောလေ့ကျင့်မယ်',
    suggestedLabelEn: 'Practice Koe-kake',
    startX: 3.4,
    startZ: -6.5,
    homeYaw: -0.68,
    lines: [
      {
        ja: 'あら、こんにちは。今日も桜と鯉がとてもきれいですねえ。',
        reading: 'Ara, konnichiwa. Kyou mo sakura to koi ga totemo kirei desu nee.',
        my: 'အို မင်္ဂလာပါ မြေးလေးရယ်။ ဒီနေ့လည်း ချယ်ရီပန်းတွေနဲ့ ကွိုင်ငါးလေးတွေက သိပ်လှနေတာပဲနော်။',
        en: 'Oh, hello dear! Both the cherry blossoms and the koi fish look so peaceful today, do they not?',
      },
      {
        ja: '「お元気ですか？」「少し休みましょうか」と優しく声かけしてくれると安心するわ。',
        reading: '"Ogenki desu ka?" "Sukoshi yasumimashou ka" to yasashiku koekake shite kureru to anshin suru wa.',
        my: '"နေကောင်းရဲ့လား အဘွား"၊ "ခဏလောက် နားကြမလား" လို့ ညင်ညင်သာသာလေး နှုတ်ဆက်စကားပြောပေးရင် အဘွားတို့ စိတ်ထဲ သိပ်နွေးထွေးရတာပဲ။',
        en: 'Gentle check-ins like "How are you feeling?" or "Shall we rest a moment?" make us elders feel truly safe.',
      },
      {
        ja: 'ゆっくり、目線を合わせて話してくれる介護士さんが一番大好きよ。',
        reading: 'Yukkuri, mesen o awasete hanashite kureru kaigoshi-san ga ichiban daisuki yo.',
        my: 'အဘွားတို့နဲ့ မျက်လုံးချင်းတန်းတူ ကြည့်ပြီး ဖြည်းဖြည်းချင်း ပြုံးပြုံးလေး စကားပြောပေးတဲ့ စောင့်ရှောက်သူလေးတွေကို အဘွား အချစ်ဆုံးပါပဲကွယ်။',
        en: 'Caregivers who meet our eye level and speak unhurriedly with a warm smile are my absolute favorite.',
      },
    ],
    appearance: {
      kind: 'human',
      scale: 0.9,
      skinHex: '#F3CBB0',
      hairHex: '#D8D6DF',
      hairStyle: 'silver_bun',
      topHex: '#854D7A',
      topAccentHex: '#FAF0E2',
      bottomHex: '#713F68',
      shoeHex: '#A67A52',
      elderSmile: true,
      obiHex: '#E8C476',
      cane: true,
    },
  },
  {
    id: 'mochi_shiba',
    nameMy: 'Shiba ခွေးလေး Mochi',
    nameEn: 'Mochi the Shiba Inu',
    nameJp: '柴犬モチ',
    roleMy: 'ရွာစောင့်ကံကောင်းခွေးလေး',
    roleEn: 'Lucky Village Shiba Inu',
    accentHex: '#E09248',
    tipXpReward: 5,
    suggestedBuilding: 'resume',
    suggestedLabelMy: 'အလုပ်လျှောက်လွှာရုံး ကြည့်မယ်',
    suggestedLabelEn: 'Open Career Office',
    startX: 2.3,
    startZ: 13.6,
    homeYaw: -2.35,
    lines: [
      {
        ja: 'ワン！ワン！（ようこそ！今日も会えてうれしいワン！）',
        reading: 'Wan! Wan! (Youkoso! Kyou mo aete ureshii wan!)',
        my: 'ဝုတ်! ဝုတ်! (ကြိုဆိုပါတယ်နော်။ ဒီနေ့လည်း ရွာလေးကို လာလည်ပေးလို့ Mochi အရမ်းပျော်နေပြီ ဝုတ်!)',
        en: 'Woof! Woof! (Welcome! Mochi is so happy to see you studying in the village today!)',
      },
      {
        ja: 'クゥン、ワン！（君の努力はちゃんと実るよ！＋5 XPの幸運をあげるワン！）',
        reading: 'Kun, wan! (Kimi no doryoku wa chanto minoru yo! Purasu go XP no kouun o ageru wan!)',
        my: 'ဝုတ်! ဝုတ်! (နေ့တိုင်း ကြိုးစားနေတာမို့ စာမေးပွဲအောင်မှာ အသေအချာပဲ။ ကံကောင်းစေဖို့ Mochi က +5 XP လက်ဆောင်ပေးလိုက်ပြီနော်!)',
        en: 'Woof! (Your daily effort is sure to bloom! Mochi shares a +5 XP good-luck charm with you!)',
      },
      {
        ja: 'ワンッ！（履歴書工房でかっこいい履歴書も作ってみてね！）',
        reading: 'Wan! (Rirekisho koubou de kakkoii rirekisho mo tsukutte mite ne!)',
        my: 'ဝုတ်! (အလုပ်လျှောက်လွှာရုံးမှာလည်း ဂျပန်စံချိန်မီ Rirekisho လှလှလေး စမ်းလုပ်ကြည့်ဦးနော် ဝုတ်!)',
        en: 'Woof! (Drop by the Career Office too and craft your crisp Japanese Rirekisho resume!)',
      },
    ],
    appearance: {
      kind: 'shiba',
      scale: 1.0,
      skinHex: '#D98A46',
      hairHex: '#F7EDE0',
      hairStyle: 'shiba',
      topHex: '#D84E45',
      topAccentHex: '#F0B44C',
      bottomHex: '#D98A46',
      shoeHex: '#F7EDE0',
    },
  },
];

// ============================================================================
// Crisp Drawn 128x128 Face Canvas (for 3D Blocky Heads)
// ============================================================================
function drawHumanNpcFace(
  ctx: CanvasRenderingContext2D,
  app: NpcAppearance,
  blink: boolean,
  happy: boolean,
): void {
  const s = 128;
  ctx.fillStyle = app.skinHex;
  ctx.fillRect(0, 0, s, s);

  // Rosy warm cheeks
  ctx.fillStyle = KYOTO.blush;
  ctx.globalAlpha = happy ? 0.62 : 0.42;
  ctx.beginPath();
  ctx.ellipse(29, 82, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(99, 82, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eyes
  ctx.strokeStyle = '#241B22';
  ctx.fillStyle = '#241B22';
  ctx.lineCap = 'round';

  if (happy || app.elderSmile) {
    ctx.lineWidth = 5.5;
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.arc(ex, 66, 9.5, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  } else if (blink) {
    ctx.lineWidth = 5;
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.moveTo(ex - 9, 64);
      ctx.quadraticCurveTo(ex, 69, ex + 9, 64);
      ctx.stroke();
    }
  } else {
    for (const ex of [42, 86]) {
      ctx.beginPath();
      ctx.ellipse(ex, 62, 8, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.4, 58, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 2.8, 66, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241B22';
    }
  }

  // Eyebrows
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = app.hairStyle === 'silver_bun' ? '#8C8996' : '#2D2228';
  ctx.beginPath();
  ctx.moveTo(33, 45);
  ctx.quadraticCurveTo(42, 41, 51, 45);
  ctx.moveTo(77, 45);
  ctx.quadraticCurveTo(86, 41, 95, 45);
  ctx.stroke();

  // Optional crisp thin round glasses (Sensei Sato)
  if (app.glasses) {
    ctx.strokeStyle = '#503932';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(42, 62, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(86, 62, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(58, 62);
    ctx.lineTo(70, 62);
    ctx.stroke();
  }

  // Optional hearty chef mustache (Chef Takahashi)
  if (app.mustache) {
    ctx.fillStyle = '#382C2A';
    ctx.beginPath();
    ctx.ellipse(52, 82, 14, 6.5, -0.18, 0, Math.PI * 2);
    ctx.ellipse(76, 82, 14, 6.5, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm smile
  ctx.strokeStyle = '#3B2326';
  ctx.lineWidth = 4.2;
  const mouthY = app.mustache ? 88 : 82;
  if (happy) {
    ctx.fillStyle = '#D66468';
    ctx.beginPath();
    ctx.arc(64, mouthY, 10.5, 0.06 * Math.PI, 0.94 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(64, mouthY - 2, 10, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }
}

function drawShibaFace(ctx: CanvasRenderingContext2D, blink: boolean, happy: boolean): void {
  const s = 128;
  // Warm ginger fur upper head
  ctx.fillStyle = '#D98A46';
  ctx.fillRect(0, 0, s, s);

  // Fluffy cream Shiba lower cheeks & muzzle mask
  ctx.fillStyle = '#F8EFE0';
  ctx.beginPath();
  ctx.ellipse(64, 96, 56, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(34, 84, 24, 20, 0, 0, Math.PI * 2);
  ctx.ellipse(94, 84, 24, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic Shiba cream eyebrow dots (maro!)
  ctx.fillStyle = '#FAF2E4';
  ctx.beginPath();
  ctx.ellipse(42, 42, 8, 6, -0.2, 0, Math.PI * 2);
  ctx.ellipse(86, 42, 8, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = '#F2958B';
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(26, 84, 11, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(102, 84, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Expressive eyes
  ctx.strokeStyle = '#241B22';
  ctx.fillStyle = '#241B22';
  ctx.lineCap = 'round';
  if (happy) {
    ctx.lineWidth = 6;
    for (const ex of [41, 87]) {
      ctx.beginPath();
      ctx.arc(ex, 63, 9.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (blink) {
    ctx.lineWidth = 5;
    for (const ex of [41, 87]) {
      ctx.beginPath();
      ctx.moveTo(ex - 8, 62);
      ctx.quadraticCurveTo(ex, 67, ex + 8, 62);
      ctx.stroke();
    }
  } else {
    for (const ex of [41, 87]) {
      ctx.beginPath();
      ctx.arc(ex, 61, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.5, 57.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241B22';
    }
  }

  // Cute shiny dark button nose
  ctx.fillStyle = '#261C22';
  ctx.beginPath();
  ctx.ellipse(64, 78, 9.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6A5B64';
  ctx.beginPath();
  ctx.ellipse(61.5, 76, 3, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy doggy W-mouth + tiny pink tongue when excited!
  ctx.strokeStyle = '#382224';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 85);
  ctx.lineTo(64, 92);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54, 93, 10, 0.05 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(74, 93, 10, 0.15 * Math.PI, 0.95 * Math.PI);
  ctx.stroke();
  if (happy) {
    ctx.fillStyle = '#EC7A86';
    ctx.beginPath();
    ctx.ellipse(64, 103, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

// ============================================================================
// 128x128 Hand-Drawn Cartoon Portrait Generator (for Maya-Style Dialogue Box!)
// ============================================================================
function renderNpcPortrait(bp: NpcBlueprint): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const app = bp.appearance;

  // Soft radial tinted portrait backdrop
  const bg = ctx.createRadialGradient(64, 54, 10, 64, 64, 68);
  bg.addColorStop(0, '#FFF8EC');
  bg.addColorStop(0.75, '#F3E5CF');
  bg.addColorStop(1, bp.accentHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle decorative halo circle behind character
  ctx.fillStyle = bp.accentHex;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.arc(64, 66, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (app.kind === 'shiba') {
    // Shiba body & red collar + gold bell
    ctx.fillStyle = '#D98A46';
    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(30, 92, 68, 42, 16);
    ctx.fill();
    ctx.stroke();

    // Cream chest fluff
    ctx.fillStyle = '#F8EFE0';
    ctx.beginPath();
    ctx.ellipse(64, 114, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Red collar + gold bell
    ctx.fillStyle = '#D84E45';
    ctx.fillRect(34, 92, 60, 12);
    ctx.strokeRect(34, 92, 60, 12);
    ctx.fillStyle = '#F0B44C';
    ctx.beginPath();
    ctx.arc(64, 106, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Perky triangular Shiba ears
    const drawEar = (cx: number, dir: -1 | 1) => {
      ctx.fillStyle = '#D98A46';
      ctx.beginPath();
      ctx.moveTo(cx - dir * 10, 44);
      ctx.lineTo(cx + dir * 8, 14);
      ctx.lineTo(cx + dir * 20, 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F7DEC8';
      ctx.beginPath();
      ctx.moveTo(cx - dir * 4, 42);
      ctx.lineTo(cx + dir * 7, 23);
      ctx.lineTo(cx + dir * 13, 44);
      ctx.closePath();
      ctx.fill();
    };
    drawEar(36, -1);
    drawEar(92, 1);

    // Blocky rounded Shiba head
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(24, 34, 80, 66, 20);
    ctx.clip();
    ctx.translate(24, 28);
    ctx.scale(80 / 128, 74 / 128);
    drawShibaFace(ctx, false, true);
    ctx.restore();

    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(24, 34, 80, 66, 20);
    ctx.stroke();
  } else {
    // Shoulders & outfit collar
    ctx.lineWidth = 4;
    ctx.strokeStyle = KYOTO.outline;
    ctx.fillStyle = app.topHex;
    ctx.beginPath();
    ctx.roundRect(22, 92, 84, 46, 18);
    ctx.fill();
    ctx.stroke();

    // Inner collar / V-front / Kimono wrap / Bandana
    if (app.obiHex) {
      // Kimono V-collar
      ctx.fillStyle = app.topAccentHex;
      ctx.beginPath();
      ctx.moveTo(46, 92);
      ctx.lineTo(64, 118);
      ctx.lineTo(82, 92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (app.bandanaHex) {
      ctx.fillStyle = app.bandanaHex;
      ctx.beginPath();
      ctx.moveTo(42, 92);
      ctx.lineTo(64, 114);
      ctx.lineTo(86, 92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (app.scarfHex) {
      // Cream inner blouse + warm gold author's scarf & founder lapel pin (Maya)
      ctx.fillStyle = app.topAccentHex;
      ctx.fillRect(52, 94, 24, 34);
      ctx.fillStyle = app.scarfHex;
      ctx.beginPath();
      ctx.roundRect(38, 90, 52, 16, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(66, 102, 16, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = KYOTO.gold;
      ctx.beginPath();
      ctx.arc(44, 113, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = app.topAccentHex;
      ctx.fillRect(52, 94, 24, 34);
      if (app.brassButtons) {
        ctx.fillStyle = '#F0B44C';
        ctx.beginPath();
        ctx.arc(46, 108, 3.5, 0, Math.PI * 2);
        ctx.arc(82, 108, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Back hair / ponytail / long_wave / silver bun silhouette behind head
    ctx.fillStyle = app.hairHex;
    if (app.hairStyle === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(98, 70, 15, 22, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (app.hairStyle === 'long_wave') {
      ctx.beginPath();
      ctx.roundRect(19, 32, 90, 88, 22);
      ctx.fill();
      ctx.stroke();
    } else if (app.hairStyle === 'bob') {
      ctx.beginPath();
      ctx.roundRect(24, 36, 80, 62, 16);
      ctx.fill();
      ctx.stroke();
    } else if (app.hairStyle === 'silver_bun') {
      ctx.beginPath();
      ctx.arc(64, 22, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Head square with clipped crisp face
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(30, 34, 68, 62, 14);
    ctx.clip();
    ctx.translate(30, 32);
    ctx.scale(68 / 128, 66 / 128);
    drawHumanNpcFace(ctx, app, false, false);
    ctx.restore();

    ctx.strokeStyle = KYOTO.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(30, 34, 68, 62, 14);
    ctx.stroke();

    // Hair bangs / Hats on top of head
    ctx.fillStyle = app.hairHex;
    if (app.hairStyle === 'chef_toque') {
      // Iconic tall white pleated chef hat!
      ctx.fillStyle = '#FAF6EE';
      ctx.beginPath();
      ctx.roundRect(30, 26, 68, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(46, 20, 15, 0, Math.PI * 2);
      ctx.arc(64, 15, 16, 0, Math.PI * 2);
      ctx.arc(82, 20, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (app.hairStyle === 'railway_cap') {
      // Crisp navy railway station-master peaked cap with gold band!
      ctx.fillStyle = '#1E2E52';
      ctx.beginPath();
      ctx.roundRect(26, 16, 76, 26, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F0B44C';
      ctx.fillRect(28, 34, 72, 6);
      ctx.fillStyle = '#141A2B';
      ctx.beginPath();
      ctx.roundRect(22, 39, 84, 8, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D84E45';
      ctx.beginPath();
      ctx.arc(64, 26, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (app.hairStyle === 'long_wave') {
      // Stylish side-swept bangs + golden author hairclip (Maya)
      ctx.beginPath();
      ctx.roundRect(26, 22, 76, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(26, 36, 11, 44);
      ctx.fillRect(91, 36, 11, 44);
      // Warm golden hairclip bar accent
      ctx.fillStyle = app.hairClipHex ?? KYOTO.gold;
      ctx.beginPath();
      ctx.roundRect(75, 34, 16, 6, 3);
      ctx.fill();
      ctx.stroke();
    } else {
      // Sculpted blocky bangs across forehead
      ctx.beginPath();
      ctx.roundRect(28, 24, 72, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(28, 36, 10, 22);
      ctx.fillRect(90, 36, 10, 22);
    }
  }

  // Crisp outer portrait frame ring
  ctx.strokeStyle = bp.accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  return canvas.toDataURL('image/png');
}

// ============================================================================
// Crisp Floating Golden Speech-Bubble Marker Texture (ZERO Emojis!)
// ============================================================================
function createSpeechBubbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 96);

    // Rounded golden-cream bubble body + bottom speech pointer
    ctx.fillStyle = '#FFF6DF';
    ctx.strokeStyle = '#221926';
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(28, 12);
    ctx.lineTo(100, 12);
    ctx.quadraticCurveTo(116, 12, 116, 28);
    ctx.lineTo(116, 54);
    ctx.quadraticCurveTo(116, 70, 100, 70);
    ctx.lineTo(74, 70);
    ctx.lineTo(64, 86);
    ctx.lineTo(54, 70);
    ctx.lineTo(28, 70);
    ctx.quadraticCurveTo(12, 70, 12, 54);
    ctx.lineTo(12, 28);
    ctx.quadraticCurveTo(12, 12, 28, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner warm gold accent rim
    ctx.strokeStyle = '#F0B44C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(18, 18, 92, 46, 12);
    ctx.stroke();

    // Three crisp golden-amber dialogue dots
    ctx.fillStyle = '#C97B24';
    for (const dx of [44, 64, 84]) {
      ctx.beginPath();
      ctx.arc(dx, 41, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// ============================================================================
// Build All 8 Animated Talkable 3D NPCs
// ============================================================================
interface LiveNpcActor {
  profile: NpcProfile;
  bp: NpcBlueprint;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armL?: THREE.Group;
  armR?: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
  tailGroup?: THREE.Group;
  earL?: THREE.Group;
  earR?: THREE.Group;
  bubbleSprite: THREE.Sprite;
  bubbleBaseY: number;
  bubbleScale: number;
  faceCtx: CanvasRenderingContext2D | null;
  faceTex: THREE.CanvasTexture;
  faceState: string;
  blinkTimer: number;
  blinkHold: number;
  waypointIdx: number;
  pauseTimer: number;
  walkPhase: number;
  yaw: number;
}

export function buildTownNpcs(kit: ToonKit): TownNpcsBundle {
  const group = new THREE.Group();
  const hitMeshes: THREE.Object3D[] = [];
  const profiles: NpcProfile[] = [];
  const actors: LiveNpcActor[] = [];
  const profileMap = new Map<string, NpcProfile>();
  const actorMap = new Map<string, LiveNpcActor>();

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  // Shared invisible hit material (zero pixel fill cost, 100% raycastable!)
  const sharedHitMat = new THREE.MeshBasicMaterial({ visible: false });
  ownedMats.push(sharedHitMat);

  // Shared golden floating speech-bubble texture
  const bubbleTex = createSpeechBubbleTexture();
  ownedTex.push(bubbleTex);

  const facePlaneGeo = new THREE.PlaneGeometry(0.38, 0.35);
  const shibaFaceGeo = new THREE.PlaneGeometry(0.32, 0.28);
  ownedGeos.push(facePlaneGeo, shibaFaceGeo);

  const buildHumanRig = (bp: NpcBlueprint, idx: number): LiveNpcActor => {
    const app = bp.appearance;
    const root = new THREE.Group();
    root.position.set(bp.startX, 0, bp.startZ);
    root.rotation.y = bp.homeYaw;

    const shadow = kit.blobShadow(0.36 * app.scale, 0.33 * app.scale, 0.094);
    root.add(shadow);

    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(app.scale);
    root.add(bodyPivot);

    // 1. Torso + Distinct Outfit & Props
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.42, 0);
    bodyPivot.add(torsoGroup);

    const tv = new VoxelBuilder();
    tv.box(0, 0.17, 0, 0.34, 0.35, 0.22, app.topHex);
    if (app.obiHex) {
      // Kimono front wrap & wide woven obi sash (Obaa Yuki)
      tv.box(0, 0.24, 0.105, 0.13, 0.18, 0.03, app.topAccentHex);
      tv.box(0, 0.09, 0, 0.37, 0.12, 0.25, app.obiHex);
      tv.box(0, 0.1, -0.15, 0.22, 0.16, 0.1, app.obiHex); // kimono obi bow at back
    } else {
      tv.box(0, 0.19, 0.105, 0.12, 0.25, 0.03, app.topAccentHex);
      tv.box(0, 0.02, 0, 0.35, 0.06, 0.23, shade(app.topHex, 0.78));
    }
    if (app.apron) {
      // Crisp white chef apron & red neck bandana (Chef Takahashi)
      tv.box(0, 0.09, 0.115, 0.32, 0.28, 0.03, '#FAF7F0');
      tv.box(0, 0.33, 0.02, 0.31, 0.07, 0.24, app.bandanaHex ?? KYOTO.vermilion);
      tv.box(0.05, 0.26, 0.125, 0.09, 0.1, 0.03, shade(app.bandanaHex ?? KYOTO.vermilion, 0.85));
    }
    if (app.brassButtons) {
      // Station-master double brass buttons + gold shoulder epaulets!
      for (const bx of [-0.075, 0.075]) {
        tv.box(bx, 0.24, 0.12, 0.035, 0.035, 0.02, KYOTO.gold);
        tv.box(bx, 0.14, 0.12, 0.035, 0.035, 0.02, KYOTO.gold);
      }
      tv.box(-0.15, 0.35, 0, 0.09, 0.035, 0.16, KYOTO.gold);
      tv.box(0.15, 0.35, 0, 0.09, 0.035, 0.16, KYOTO.gold);
    }
    if (app.backpackHex) {
      // Student backpack (Ma Hnin)
      tv.box(0, 0.18, -0.17, 0.26, 0.28, 0.14, app.backpackHex);
      tv.box(0, 0.25, -0.22, 0.27, 0.1, 0.06, shade(app.backpackHex, 0.78));
      tv.box(0, 0.18, -0.245, 0.05, 0.05, 0.03, KYOTO.gold);
    }
    if (app.scarfHex) {
      // Stylish cream-gold draped scarf + golden co-founder lapel pin (Maya)
      tv.box(0, 0.335, 0.015, 0.35, 0.075, 0.25, app.scarfHex);
      tv.box(0.08, 0.21, 0.125, 0.085, 0.19, 0.035, shade(app.scarfHex, 0.92));
      tv.box(-0.095, 0.23, 0.12, 0.04, 0.04, 0.025, KYOTO.gold);
    }
    const torsoMesh = tv.mesh(kit, { outline: true, px: 1.65 });
    ownedGeos.push(torsoMesh.geometry);
    torsoMesh.raycast = () => {};
    torsoGroup.add(torsoMesh);

    // 2. Head + Hair / Hat + Drawn Canvas Face
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.37, 0);
    torsoGroup.add(headGroup);

    const hv = new VoxelBuilder();
    hv.box(0, 0.22, 0, 0.41, 0.4, 0.39, app.skinHex);
    hv.box(-0.215, 0.2, 0, 0.05, 0.09, 0.08, shade(app.skinHex, 0.93));
    hv.box(0.215, 0.2, 0, 0.05, 0.09, 0.08, shade(app.skinHex, 0.93));

    if (app.hairStyle === 'bob') {
      hv.box(0, 0.41, -0.01, 0.46, 0.11, 0.44, app.hairHex);
      hv.box(0, 0.22, -0.18, 0.46, 0.38, 0.1, app.hairHex);
      hv.box(-0.215, 0.22, -0.01, 0.08, 0.34, 0.36, app.hairHex);
      hv.box(0.215, 0.22, -0.01, 0.08, 0.34, 0.36, app.hairHex);
      hv.box(-0.1, 0.36, 0.2, 0.18, 0.09, 0.05, app.hairHex);
      hv.box(0.11, 0.35, 0.2, 0.16, 0.1, 0.05, app.hairHex);
    } else if (app.hairStyle === 'short') {
      hv.box(0, 0.42, -0.01, 0.45, 0.11, 0.43, app.hairHex);
      hv.box(0, 0.47, 0.01, 0.36, 0.06, 0.35, app.hairHex);
      hv.box(0, 0.26, -0.18, 0.44, 0.3, 0.09, app.hairHex);
      hv.box(-0.21, 0.3, -0.02, 0.07, 0.2, 0.34, app.hairHex);
      hv.box(0.21, 0.3, -0.02, 0.07, 0.2, 0.34, app.hairHex);
      hv.box(0, 0.37, 0.2, 0.34, 0.08, 0.05, app.hairHex);
    } else if (app.hairStyle === 'chef_toque') {
      // Hair under toque + Iconic tall pleated white chef hat!
      hv.box(0, 0.28, -0.18, 0.43, 0.22, 0.08, app.hairHex);
      hv.box(0, 0.43, 0, 0.45, 0.12, 0.44, '#F5EFE5'); // chef hat headband
      hv.box(0, 0.62, -0.01, 0.5, 0.28, 0.48, '#FAF7F0'); // tall puffed toque crown
      hv.box(0, 0.77, -0.01, 0.42, 0.09, 0.4, '#FFFFFF');
    } else if (app.hairStyle === 'ponytail') {
      hv.box(0, 0.41, -0.01, 0.45, 0.11, 0.44, app.hairHex);
      hv.box(0, 0.24, -0.18, 0.44, 0.34, 0.09, app.hairHex);
      hv.box(-0.21, 0.26, -0.01, 0.075, 0.28, 0.35, app.hairHex);
      hv.box(0.21, 0.26, -0.01, 0.075, 0.28, 0.35, app.hairHex);
      hv.box(-0.08, 0.36, 0.2, 0.18, 0.09, 0.05, app.hairHex);
      hv.box(0.11, 0.36, 0.2, 0.15, 0.09, 0.05, app.hairHex);
      // Cute tied ponytail + sakura ribbon at back!
      hv.box(0, 0.28, -0.25, 0.12, 0.08, 0.08, '#EC8CA9');
      hv.boxRot(0, 0.16, -0.32, 0.14, 0.28, 0.13, app.hairHex, 0.24, 0, 0);
    } else if (app.hairStyle === 'railway_cap') {
      hv.box(0, 0.26, -0.18, 0.43, 0.24, 0.08, app.hairHex);
      // Crisp navy railway peaked cap with gold band, red badge & black visor
      hv.box(0, 0.42, 0.02, 0.46, 0.09, 0.46, '#1E2E52');
      hv.box(0, 0.52, -0.01, 0.5, 0.14, 0.49, '#243866');
      hv.box(0, 0.44, 0.23, 0.44, 0.045, 0.04, KYOTO.gold);
      hv.box(0, 0.52, 0.24, 0.08, 0.08, 0.03, KYOTO.vermilion); // emblem
      hv.box(0, 0.39, 0.27, 0.42, 0.04, 0.14, '#161A26'); // glossy visor
    } else if (app.hairStyle === 'silver_bun') {
      hv.box(0, 0.41, -0.01, 0.45, 0.11, 0.44, app.hairHex);
      hv.box(0, 0.26, -0.18, 0.44, 0.3, 0.09, app.hairHex);
      hv.box(-0.21, 0.28, -0.02, 0.07, 0.24, 0.34, app.hairHex);
      hv.box(0.21, 0.28, -0.02, 0.07, 0.24, 0.34, app.hairHex);
      hv.box(0, 0.48, -0.1, 0.18, 0.16, 0.18, shade(app.hairHex, 0.94)); // tidy silver bun!
      hv.box(0, 0.45, -0.12, 0.24, 0.04, 0.04, '#C274B0'); // plum hairpin
    } else if (app.hairStyle === 'long_wave') {
      // Stylish long flowing dark wavy hair + side-swept bangs & golden hairclip (Maya)
      hv.box(0, 0.415, -0.01, 0.46, 0.11, 0.45, app.hairHex);
      hv.box(0, 0.465, -0.02, 0.38, 0.045, 0.36, shade(app.hairHex, 1.25));
      hv.box(0, 0.14, -0.19, 0.46, 0.54, 0.11, app.hairHex); // long flowing back drape
      hv.box(0, -0.08, -0.2, 0.4, 0.2, 0.1, shade(app.hairHex, 0.92)); // soft lower wave
      hv.box(-0.22, 0.16, -0.01, 0.085, 0.46, 0.36, app.hairHex); // left framing lock
      hv.box(0.22, 0.16, -0.01, 0.085, 0.46, 0.36, app.hairHex); // right framing lock
      hv.box(-0.21, -0.05, 0.03, 0.075, 0.16, 0.14, app.hairHex);
      hv.box(0.21, -0.05, 0.03, 0.075, 0.16, 0.14, app.hairHex);
      hv.box(-0.07, 0.365, 0.2, 0.24, 0.095, 0.055, app.hairHex); // side-swept bangs
      hv.box(0.13, 0.355, 0.2, 0.14, 0.11, 0.055, app.hairHex);
      hv.box(0.14, 0.34, 0.225, 0.095, 0.035, 0.025, app.hairClipHex ?? KYOTO.gold); // golden clip
    }

    const headMesh = hv.mesh(kit, { outline: true, px: 1.7 });
    ownedGeos.push(headMesh.geometry);
    headMesh.raycast = () => {};
    headGroup.add(headMesh);

    // Drawn Canvas Face on +Z front of cube head
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 128;
    faceCanvas.height = 128;
    const faceCtx = faceCanvas.getContext('2d');
    if (faceCtx) drawHumanNpcFace(faceCtx, app, false, false);
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    ownedTex.push(faceTex);

    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
    ownedMats.push(faceMat);
    const facePlane = new THREE.Mesh(facePlaneGeo, faceMat);
    facePlane.position.set(0, 0.2, 0.199);
    facePlane.raycast = () => {};
    headGroup.add(facePlane);

    // 3. Articulated Arms (+ optional Clipboard for Sensei or Wooden Cane for Obaa Yuki!)
    const buildArm = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.22, 0.3, 0);
      const av = new VoxelBuilder();
      const sleeveHex = app.obiHex ? app.topHex : app.topHex;
      av.box(0, -0.1, 0, 0.11, 0.22, 0.11, sleeveHex);
      av.box(0, -0.22, 0, 0.105, 0.04, 0.105, app.brassButtons ? '#FAF8F4' : app.topAccentHex);
      av.box(0, -0.275, 0, 0.092, 0.085, 0.092, app.brassButtons ? '#FAF8F4' : app.skinHex); // white gloves for Tanaka!
      if (app.clipboard && side === -1) {
        av.box(-0.04, -0.28, 0.09, 0.16, 0.22, 0.03, KYOTO.wood);
        av.box(-0.04, -0.28, 0.108, 0.12, 0.17, 0.015, '#FAF6EC');
      }
      if (app.notebook && side === -1) {
        // Golden-accented maroon writer's notebook + golden pen (Maya)
        av.box(-0.045, -0.27, 0.095, 0.15, 0.2, 0.04, '#6E1F2A');
        av.box(-0.045, -0.27, 0.112, 0.12, 0.17, 0.018, '#FAF5EB');
        av.box(-0.105, -0.27, 0.095, 0.035, 0.205, 0.045, KYOTO.gold);
        av.box(-0.04, -0.23, 0.118, 0.085, 0.028, 0.015, KYOTO.gold);
        av.boxRot(-0.01, -0.28, 0.13, 0.024, 0.17, 0.024, '#F5C963', 0, 0, 0.42);
      }
      if (app.cane && side === -1) {
        av.cyl(-0.02, -0.7, -0.26, 0.06, 0.024, KYOTO.woodDark, 6);
        av.box(-0.02, -0.26, 0.09, 0.045, 0.045, 0.1, KYOTO.wood);
      }
      const armMesh = av.mesh(kit, { outline: true, px: 1.45 });
      ownedGeos.push(armMesh.geometry);
      armMesh.raycast = () => {};
      pivot.add(armMesh);
      return pivot;
    };
    const armL = buildArm(1);
    const armR = buildArm(-1);
    torsoGroup.add(armL, armR);

    // 4. Articulated Legs + Shoes
    const buildLeg = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.095, 0.42, 0);
      const lv = new VoxelBuilder();
      lv.box(0, -0.16, 0, 0.135, 0.32, 0.14, app.bottomHex);
      lv.box(0, -0.36, 0.024, 0.145, 0.11, 0.19, app.shoeHex);
      const legMesh = lv.mesh(kit, { outline: true, px: 1.45 });
      ownedGeos.push(legMesh.geometry);
      legMesh.raycast = () => {};
      pivot.add(legMesh);
      return pivot;
    };
    const legL = buildLeg(1);
    const legR = buildLeg(-1);
    bodyPivot.add(legL, legR);

    // 5. Forgiving Click/Tap Hitbox (tagged userData.npcId!)
    const hitGeo = new THREE.BoxGeometry(0.95, 1.65, 0.95);
    ownedGeos.push(hitGeo);
    const hitMesh = new THREE.Mesh(hitGeo, sharedHitMat);
    hitMesh.position.set(0, 0.82, 0);
    hitMesh.userData.npcId = bp.id;
    root.add(hitMesh);
    hitMeshes.push(hitMesh);

    // 6. Floating Golden Speech-Bubble Marker above Head
    const bubbleMat = new THREE.SpriteMaterial({
      map: bubbleTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    ownedMats.push(bubbleMat);
    const bubbleSprite = new THREE.Sprite(bubbleMat);
    const bubbleBaseY = (app.hairStyle === 'chef_toque' ? 1.82 : 1.64) * app.scale;
    bubbleSprite.position.set(0, bubbleBaseY, 0);
    bubbleSprite.scale.set(0.001, 0.001, 1);
    bubbleSprite.visible = false;
    bubbleSprite.raycast = () => {};
    root.add(bubbleSprite);

    group.add(root);

    const profile: NpcProfile = {
      id: bp.id,
      nameMy: bp.nameMy,
      nameEn: bp.nameEn,
      nameJp: bp.nameJp,
      roleMy: bp.roleMy,
      roleEn: bp.roleEn,
      accentHex: bp.accentHex,
      portraitDataUrl: renderNpcPortrait(bp),
      lines: bp.lines,
      tipXpReward: bp.tipXpReward,
      suggestedBuilding: bp.suggestedBuilding,
      suggestedLabelMy: bp.suggestedLabelMy,
      suggestedLabelEn: bp.suggestedLabelEn,
      externalUrl: bp.externalUrl,
      externalLabelMy: bp.externalLabelMy,
      externalLabelEn: bp.externalLabelEn,
    };

    return {
      profile,
      bp,
      root,
      bodyPivot,
      torsoGroup,
      headGroup,
      armL,
      armR,
      legL,
      legR,
      bubbleSprite,
      bubbleBaseY,
      bubbleScale: 0,
      faceCtx,
      faceTex,
      faceState: 'normal',
      blinkTimer: 1.8 + idx * 0.65,
      blinkHold: 0,
      waypointIdx: 1,
      pauseTimer: 0,
      walkPhase: idx * 1.1,
      yaw: bp.homeYaw,
    };
  };

  const buildShibaRig = (bp: NpcBlueprint, idx: number): LiveNpcActor => {
    const root = new THREE.Group();
    root.position.set(bp.startX, 0, bp.startZ);
    root.rotation.y = bp.homeYaw;

    const shadow = kit.blobShadow(0.34, 0.36, 0.094);
    root.add(shadow);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Sitting chunky Shiba Inu body, fluffy cream belly, paws & red collar + gold bell!
    const torsoGroup = new THREE.Group();
    bodyPivot.add(torsoGroup);

    const bv = new VoxelBuilder();
    bv.box(0, 0.24, -0.02, 0.34, 0.36, 0.38, '#D98A46'); // ginger torso
    bv.box(0, 0.22, 0.14, 0.24, 0.28, 0.1, '#F8EFE0'); // cream chest fluff
    // Sitting hind haunches
    bv.box(-0.14, 0.12, -0.1, 0.14, 0.22, 0.24, '#CD7C39');
    bv.box(0.14, 0.12, -0.1, 0.14, 0.22, 0.24, '#CD7C39');
    // Neat front paws
    bv.box(-0.09, 0.1, 0.16, 0.1, 0.2, 0.12, '#D98A46');
    bv.box(0.09, 0.1, 0.16, 0.1, 0.2, 0.12, '#D98A46');
    bv.box(-0.09, 0.04, 0.21, 0.105, 0.08, 0.12, '#F8EFE0'); // cream paw tips
    bv.box(0.09, 0.04, 0.21, 0.105, 0.08, 0.12, '#F8EFE0');
    // Bright Red Collar + Golden Bell!
    bv.box(0, 0.39, 0.04, 0.33, 0.07, 0.33, KYOTO.vermilion);
    bv.box(0, 0.34, 0.22, 0.085, 0.085, 0.085, KYOTO.gold);
    const bodyMesh = bv.mesh(kit, { outline: true, px: 1.65 });
    ownedGeos.push(bodyMesh.geometry);
    bodyMesh.raycast = () => {};
    torsoGroup.add(bodyMesh);

    // Articulated Shiba Head + Fluffy Cheeks + Bouncy Triangular Ears
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.42, 0.05);
    torsoGroup.add(headGroup);

    const hv = new VoxelBuilder();
    hv.box(0, 0.16, 0, 0.36, 0.32, 0.34, '#D98A46'); // main blocky Shiba head
    hv.box(0, 0.12, 0.16, 0.2, 0.14, 0.12, '#F8EFE0'); // cream muzzle block
    hv.box(-0.18, 0.12, 0.04, 0.07, 0.14, 0.18, '#F8EFE0'); // cheek puff L
    hv.box(0.18, 0.12, 0.04, 0.07, 0.14, 0.18, '#F8EFE0'); // cheek puff R
    const headMesh = hv.mesh(kit, { outline: true, px: 1.7 });
    ownedGeos.push(headMesh.geometry);
    headMesh.raycast = () => {};
    headGroup.add(headMesh);

    // Bouncy Perky Ears
    const buildEar = (side: -1 | 1): THREE.Group => {
      const ep = new THREE.Group();
      ep.position.set(side * 0.13, 0.31, 0.02);
      const ev = new VoxelBuilder();
      ev.box(0, 0.07, 0, 0.11, 0.15, 0.08, '#D98A46');
      ev.box(0, 0.06, 0.032, 0.06, 0.09, 0.03, '#F6DEC8');
      const em = ev.mesh(kit, { outline: true, px: 1.5 });
      ownedGeos.push(em.geometry);
      em.raycast = () => {};
      ep.add(em);
      return ep;
    };
    const earL = buildEar(1);
    const earR = buildEar(-1);
    headGroup.add(earL, earR);

    // Animated Shiba Canvas Face
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 128;
    faceCanvas.height = 128;
    const faceCtx = faceCanvas.getContext('2d');
    if (faceCtx) drawShibaFace(faceCtx, false, false);
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    ownedTex.push(faceTex);

    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
    ownedMats.push(faceMat);
    const facePlane = new THREE.Mesh(shibaFaceGeo, faceMat);
    facePlane.position.set(0, 0.16, 0.175);
    facePlane.raycast = () => {};
    headGroup.add(facePlane);

    // Articulated Fluffy Curled Shiba Tail (wags joyously!)
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.28, -0.2);
    torsoGroup.add(tailGroup);
    const tv = new VoxelBuilder();
    tv.boxRot(0, 0.1, -0.06, 0.12, 0.24, 0.12, '#D98A46', -0.45, 0, 0);
    tv.box(0, 0.21, -0.02, 0.13, 0.13, 0.15, '#F8EFE0'); // curled fluffy cream tip!
    const tailMesh = tv.mesh(kit, { outline: true, px: 1.5 });
    ownedGeos.push(tailMesh.geometry);
    tailMesh.raycast = () => {};
    tailGroup.add(tailMesh);

    // Forgiving Click/Tap Hitbox
    const hitGeo = new THREE.BoxGeometry(0.9, 1.1, 0.9);
    ownedGeos.push(hitGeo);
    const hitMesh = new THREE.Mesh(hitGeo, sharedHitMat);
    hitMesh.position.set(0, 0.55, 0);
    hitMesh.userData.npcId = bp.id;
    root.add(hitMesh);
    hitMeshes.push(hitMesh);

    // Floating Golden Speech-Bubble Marker
    const bubbleMat = new THREE.SpriteMaterial({
      map: bubbleTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    ownedMats.push(bubbleMat);
    const bubbleSprite = new THREE.Sprite(bubbleMat);
    const bubbleBaseY = 1.12;
    bubbleSprite.position.set(0, bubbleBaseY, 0);
    bubbleSprite.scale.set(0.001, 0.001, 1);
    bubbleSprite.visible = false;
    bubbleSprite.raycast = () => {};
    root.add(bubbleSprite);

    group.add(root);

    const profile: NpcProfile = {
      id: bp.id,
      nameMy: bp.nameMy,
      nameEn: bp.nameEn,
      nameJp: bp.nameJp,
      roleMy: bp.roleMy,
      roleEn: bp.roleEn,
      accentHex: bp.accentHex,
      portraitDataUrl: renderNpcPortrait(bp),
      lines: bp.lines,
      tipXpReward: bp.tipXpReward,
      suggestedBuilding: bp.suggestedBuilding,
      suggestedLabelMy: bp.suggestedLabelMy,
      suggestedLabelEn: bp.suggestedLabelEn,
      externalUrl: bp.externalUrl,
      externalLabelMy: bp.externalLabelMy,
      externalLabelEn: bp.externalLabelEn,
    };

    return {
      profile,
      bp,
      root,
      bodyPivot,
      torsoGroup,
      headGroup,
      tailGroup,
      earL,
      earR,
      bubbleSprite,
      bubbleBaseY,
      bubbleScale: 0,
      faceCtx,
      faceTex,
      faceState: 'normal',
      blinkTimer: 2.1 + idx * 0.4,
      blinkHold: 0,
      waypointIdx: 0,
      pauseTimer: 0,
      walkPhase: 0,
      yaw: bp.homeYaw,
    };
  };

  for (let i = 0; i < NPC_BLUEPRINTS.length; i++) {
    const bp = NPC_BLUEPRINTS[i];
    const actor = bp.appearance.kind === 'shiba' ? buildShibaRig(bp, i) : buildHumanRig(bp, i);
    actors.push(actor);
    profiles.push(actor.profile);
    profileMap.set(bp.id, actor.profile);
    actorMap.set(bp.id, actor);
  }

  let talkingNpcId: string | null = null;

  const refreshActorFace = (actor: LiveNpcActor, blink: boolean, happy: boolean) => {
    const next = happy ? 'happy' : blink ? 'blink' : 'normal';
    if (next === actor.faceState || !actor.faceCtx) return;
    actor.faceState = next;
    if (actor.bp.appearance.kind === 'shiba') {
      drawShibaFace(actor.faceCtx, blink, happy);
    } else {
      drawHumanNpcFace(actor.faceCtx, actor.bp.appearance, blink, happy);
    }
    actor.faceTex.needsUpdate = true;
  };

  // ==========================================================================
  // Frame Update Loop (Strolling, Turning Toward Player, Blinking, Bubbles!)
  // ==========================================================================
  const update = (dt: number, t: number, playerX: number, playerZ: number) => {
    const safeDt = Math.min(dt, 0.08);

    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      const dxPlayer = playerX - a.root.position.x;
      const dzPlayer = playerZ - a.root.position.z;
      const distPlayer = Math.hypot(dxPlayer, dzPlayer);
      const isTalking = talkingNpcId === a.bp.id;
      const isNear = distPlayer <= 4.2;

      // 1. Natural blinking & happy smile when talking!
      if (isTalking) {
        refreshActorFace(a, false, true);
      } else {
        a.blinkTimer -= safeDt;
        if (a.blinkTimer <= 0) {
          a.blinkHold = 0.13;
          a.blinkTimer = 2.6 + ((Math.sin(t * 1.7 + i * 3.1) * 0.5 + 0.5) * 2.4);
        }
        if (a.blinkHold > 0) {
          a.blinkHold = Math.max(0, a.blinkHold - safeDt);
          refreshActorFace(a, true, false);
        } else {
          refreshActorFace(a, false, false);
        }
      }

      // 2. Strolling waypoints vs Pausing & Turning to Player
      let isWalking = false;
      let desiredYaw = a.bp.homeYaw;

      if (isTalking) {
        desiredYaw = Math.atan2(dxPlayer, dzPlayer);
      } else if (distPlayer < 2.5) {
        // Politely glance & orient subtly toward nearby passing player
        desiredYaw = Math.atan2(dxPlayer, dzPlayer);
      } else if (a.bp.waypoints && a.bp.waypoints.length >= 2) {
        if (a.pauseTimer > 0) {
          a.pauseTimer -= safeDt;
          desiredYaw = a.yaw;
        } else {
          const [tx, tz] = a.bp.waypoints[a.waypointIdx];
          const wx = tx - a.root.position.x;
          const wz = tz - a.root.position.z;
          const d = Math.hypot(wx, wz);
          const spd = a.bp.walkSpeed ?? 1.0;
          if (d < 0.14) {
            a.waypointIdx = (a.waypointIdx + 1) % a.bp.waypoints.length;
            a.pauseTimer = 2.0;
          } else {
            const step = Math.min(d, spd * safeDt);
            a.root.position.x += (wx / d) * step;
            a.root.position.z += (wz / d) * step;
            desiredYaw = Math.atan2(wx, wz);
            isWalking = true;
          }
        }
      }

      a.yaw += shortestAngleDiff(a.yaw, desiredYaw) * Math.min(1, safeDt * 7.5);
      a.root.rotation.y = a.yaw;

      // 3. Articulated Limb / Tail / Ear Animations
      if (a.bp.appearance.kind === 'shiba') {
        const wagFreq = isTalking ? 16.5 : isNear ? 11.5 : 6.2;
        const wagAmp = isTalking ? 0.48 : isNear ? 0.36 : 0.22;
        if (a.tailGroup) {
          a.tailGroup.rotation.z = Math.sin(t * wagFreq) * wagAmp;
        }
        const hop = isTalking ? Math.abs(Math.sin(t * 7.5)) * 0.08 : Math.sin(t * 2.6 + i) * 0.012;
        a.bodyPivot.position.y = Math.max(0, hop);
        a.headGroup.rotation.z = Math.sin(t * 1.6) * (isTalking ? 0.14 : 0.06);
        a.headGroup.rotation.y = isTalking ? 0 : Math.sin(t * 0.9) * 0.16;
        if (a.earL && a.earR) {
          const earBounce = Math.sin(t * (isTalking ? 10 : 3.2)) * 0.09;
          a.earL.rotation.z = -0.06 + earBounce;
          a.earR.rotation.z = 0.06 - earBounce;
        }
      } else {
        if (isWalking) {
          a.walkPhase += safeDt * 7.6;
          const swing = Math.sin(a.walkPhase) * 0.56;
          a.bodyPivot.position.y = Math.abs(Math.sin(a.walkPhase)) * 0.065;
          a.torsoGroup.rotation.x = 0.07;
          a.headGroup.rotation.y = THREE.MathUtils.damp(a.headGroup.rotation.y, 0, 6, safeDt);
          if (a.legL && a.legR && a.armL && a.armR) {
            a.legL.rotation.x = swing;
            a.legR.rotation.x = -swing;
            a.armL.rotation.x = -swing * 0.78;
            a.armR.rotation.x = swing * 0.78;
            a.armL.rotation.z = 0.08;
            a.armR.rotation.z = -0.08;
          }
        } else {
          const breath = Math.sin(t * 2.1 + i * 1.3);
          a.bodyPivot.position.y = THREE.MathUtils.damp(a.bodyPivot.position.y, breath * 0.014, 8, safeDt);
          a.torsoGroup.rotation.x = THREE.MathUtils.damp(a.torsoGroup.rotation.x, isTalking ? 0.03 : 0, 8, safeDt);
          a.headGroup.rotation.y = isTalking
            ? Math.sin(t * 2.4) * 0.08
            : Math.sin(t * 0.75 + i * 1.7) * 0.15;
          a.headGroup.rotation.x = isTalking ? Math.sin(t * 4.2) * 0.06 : Math.sin(t * 1.1 + i) * 0.025;
          if (a.legL && a.legR && a.armL && a.armR) {
            a.legL.rotation.x = THREE.MathUtils.damp(a.legL.rotation.x, 0, 9, safeDt);
            a.legR.rotation.x = THREE.MathUtils.damp(a.legR.rotation.x, 0, 9, safeDt);
            // Warm gentle greeting wave with left arm while talking!
            const waveX = isTalking ? -0.95 + Math.sin(t * 5.8) * 0.22 : 0;
            const waveZ = isTalking ? 0.28 + Math.sin(t * 5.8) * 0.14 : 0.08 + breath * 0.02;
            a.armL.rotation.x = THREE.MathUtils.damp(a.armL.rotation.x, waveX, 8, safeDt);
            a.armL.rotation.z = THREE.MathUtils.damp(a.armL.rotation.z, waveZ, 8, safeDt);
            a.armR.rotation.x = THREE.MathUtils.damp(a.armR.rotation.x, 0, 9, safeDt);
            a.armR.rotation.z = THREE.MathUtils.damp(a.armR.rotation.z, -0.08 - breath * 0.02, 8, safeDt);
          }
        }
      }

      // 4. Floating Golden Speech-Bubble Marker (smoothly pops in within 4.2m!)
      const targetBubble = isNear || isTalking ? (isTalking ? 1.12 : 1.0) : 0;
      a.bubbleScale = THREE.MathUtils.damp(a.bubbleScale, targetBubble, 10, safeDt);
      if (a.bubbleScale > 0.03) {
        a.bubbleSprite.visible = true;
        const pulse = 1 + Math.sin(t * 3.6 + i) * 0.06;
        a.bubbleSprite.scale.set(0.62 * a.bubbleScale * pulse, 0.46 * a.bubbleScale * pulse, 1);
        a.bubbleSprite.position.y = a.bubbleBaseY + Math.sin(t * 3.2 + i * 0.9) * 0.065;
      } else {
        a.bubbleSprite.visible = false;
      }
    }
  };

  return {
    group,
    hitMeshes,
    profiles,
    getProfile(id: string) {
      return profileMap.get(id);
    },
    getNpcPosition(id: string, out: THREE.Vector3) {
      const actor = actorMap.get(id);
      if (!actor) return false;
      out.copy(actor.root.position);
      return true;
    },
    findNearbyNpc(px: number, pz: number, radius = 2.4) {
      let best: NpcProfile | null = null;
      let bestDistSq = radius * radius;
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        const dx = px - a.root.position.x;
        const dz = pz - a.root.position.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= bestDistSq) {
          bestDistSq = d2;
          best = a.profile;
        }
      }
      return best;
    },
    setTalkingNpc(id: string | null) {
      talkingNpcId = id;
    },
    update,
    dispose() {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTex.forEach((tx) => tx.dispose());
    },
  };
}
