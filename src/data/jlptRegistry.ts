// Unified Work-in-Japan JLPT N5-N1 Registry, Adaptive Placement Test,
// FSRS/SM-2 Spaced Repetition Scheduler, 19/60 Sectional Fail-Guard Pass Probability Engine,
// and Official First-Sunday-of-July/December JLPT Countdown.
// Zero Unicode emojis, zero legacy names, 100% NFC Burmese Unicode.

import type {
  FsrsCardState,
  FsrsRating,
  GlossaryToken,
  JlptLevel,
  JlptLevelCurriculum,
  JlptLevelProgress,
  JlptPassProbability,
  JlptTrackCode,
  JlptUnit,
  PlacementQuestion,
} from './jlptTypes';
import { JLPT_N5_CURRICULUM } from './jlptN5Data';
import { JLPT_N4_CURRICULUM } from './jlptN4Data';
import { JLPT_N3_CURRICULUM } from './jlptN3Data';
import { JLPT_N2_CURRICULUM } from './jlptN2Data';
import { JLPT_N1_CURRICULUM } from './jlptN1Data';

export const JLPT_LEVEL_ORDER: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const JLPT_CURRICULA: Record<JlptLevel, JlptLevelCurriculum> = {
  N5: JLPT_N5_CURRICULUM,
  N4: JLPT_N4_CURRICULUM,
  N3: JLPT_N3_CURRICULUM,
  N2: JLPT_N2_CURRICULUM,
  N1: JLPT_N1_CURRICULUM,
};

export const JLPT_LEVEL_TO_TRACK: Record<JlptLevel, JlptTrackCode> = {
  N5: 'jlpt_n5',
  N4: 'jlpt_n4',
  N3: 'jlpt_n3',
  N2: 'jlpt_n2',
  N1: 'jlpt_n1',
};

export const JLPT_TRACK_TO_LEVEL: Record<JlptTrackCode, JlptLevel> = {
  jlpt_n5: 'N5',
  jlpt_n4: 'N4',
  jlpt_n3: 'N3',
  jlpt_n2: 'N2',
  jlpt_n1: 'N1',
};

export function getJlptCurriculum(level: JlptLevel): JlptLevelCurriculum {
  return JLPT_CURRICULA[level];
}

export function getJlptUnit(
  level: JlptLevel,
  unitId: string
): JlptUnit | undefined {
  return JLPT_CURRICULA[level].units.find((u) => u.id === unitId);
}

// =============================================================================
// 1. ADAPTIVE PLACEMENT TEST (15 Calibrated Work-in-Japan Items · N5 -> N1)
// =============================================================================

export const PLACEMENT_TEST_QUESTIONS: PlacementQuestion[] = [
  // --- N5 Band (3 items) ---
  {
    id: 'pl_n5_1',
    target_level: 'N5',
    skill: 'grammar',
    q_ja: '毎日、工場（　　）安全点検をします。',
    q_my: 'နေ့တိုင်း စက်ရုံ (  ) ဘေးကင်းရေးစစ်ဆေးမှု လုပ်ပါတယ်။ (Burmese မှာ vs に/で)',
    options: ['に', 'で', 'へ', 'を'],
    answer_idx: 1,
    explain_my:
      'လုပ်ဆောင်ချက်ဖြစ်ပွားရာ နေရာအတွက် 「で」 (工場で点検します) ကိုသာ သုံးရသည်။ 「に」 သည် တည်ရှိရာနေရာအတွက်ဖြစ်သည်။',
  },
  {
    id: 'pl_n5_2',
    target_level: 'N5',
    skill: 'vocab',
    q_ja: '職場のドアに「立入禁止」と書いてあります。どういう意味ですか。',
    q_my: 'အလုပ်ခွင်တံခါးပေါ်တွင် 「立入禁止」 ဟု ရေးထားသည်။ ဘာအဓိပ္ပာယ်နည်း။',
    options: [
      'ここで休んでください',
      '中に入ってはいけません',
      '手を洗ってください',
      'すぐ電話してください',
    ],
    answer_idx: 1,
    explain_my:
      '「立入禁止 (たちいりきんし)」 သည် "ဝင်ရောက်ခွင့်မပြု / မဝင်ရ" ဟူသော ဘေးကင်းရေးသတိပေးချက်ဖြစ်သည်။',
  },
  {
    id: 'pl_n5_3',
    target_level: 'N5',
    skill: 'listening',
    audio_ja:
      '店員：お弁当、温めますか。 客：あ、大丈夫です。 店員：かしこまりました。',
    q_ja: 'お客さんはお弁当を温めてほしいですか。',
    q_my: 'ဧည့်သည်က ထမင်းဘူးကို အပူနွှေးစေချင်ပါသလား။',
    options: [
      'はい、温めてほしいです',
      'いいえ、温めなくていいです',
      'はい、2回温めてほしいです',
      'お弁当を買いません',
    ],
    answer_idx: 1,
    explain_my:
      'ဂျပန်စကားပြောတွင် တစ်ခုခုကမ်းလှမ်းခံရချိန် 「大丈夫です」 ဟုဖြေခြင်းသည် "မလိုပါဘူး (No thank you)" ဖြစ်သည်။',
  },

  // --- N4 Band (3 items) ---
  {
    id: 'pl_n4_1',
    target_level: 'N4',
    skill: 'grammar',
    q_ja: '熱がありますので、今日は仕事を休ま（　　）いただけませんか。',
    q_my: 'အဖျားရှိနေလို့ ဒီနေ့ အလုပ်နားခွင့် (  ) ပြုနိုင်မလားခင်ဗျာ။',
    options: ['せて', 'れて', 'られて', 'て'],
    answer_idx: 0,
    explain_my:
      'အထက်လူကြီးထံ ခွင့်တောင်းရာတွင် 「使役て形 + いただけませんか」 (休ませていただけませんか) ကို သုံးရသည်။',
  },
  {
    id: 'pl_n4_2',
    target_level: 'N4',
    skill: 'reading',
    q_ja: '【給与明細メモ】「総支給額220,000円、控除合計38,000円、差引支給額（手取り）182,000円」銀行口座に振り込まれる金額はいくらですか。',
    q_my: 'ဘဏ်အကောင့်ထဲ တကယ်ဝင်လာမည့် လက်ထဲရငွေ (手取り) မှာ မည်မျှနည်း။',
    options: ['220,000円', '38,000円', '182,000円', '258,000円'],
    answer_idx: 2,
    explain_my:
      '「差引支給額（手取り）」 သည် အခွန်နှင့်အာမခံ (控除) ဖြတ်ပြီး ဘဏ်ထဲတကယ်ဝင်မည့် 182,000円 ဖြစ်သည်။',
  },
  {
    id: 'pl_n4_3',
    target_level: 'N4',
    skill: 'listening',
    audio_ja:
      '店長：ごめん、次のシフト始まる前に、この箱あっちの棚に片付けといてくれる？',
    q_ja: '店長は何をお願いしていますか。',
    q_my: 'ဆိုင်မန်နေဂျာက ဘာလုပ်ပေးရန် တောင်းဆိုနေသနည်း။',
    options: [
      '箱をゴミ箱に捨てること',
      '次のシフト前に箱を棚に片付けておくこと',
      'シフトを休むこと',
      '箱を開けて中身を食べること',
    ],
    answer_idx: 1,
    explain_my:
      '「片付けといて」=「片付けておいて」 (ကြိုတင်သိမ်းဆည်းထားပေးပါ) ဖြစ်သည်။',
  },

  // --- N3 Band (3 items) ---
  {
    id: 'pl_n3_1',
    target_level: 'N3',
    skill: 'grammar',
    q_ja: 'お客様からのクレーム（　　）、常に誠実かつ迅速に対応すべきだ。',
    q_my: 'ဖောက်သည်ဆီမှ တိုင်ကြားချက် (  ) အမြဲရိုးသားမြန်ဆန်စွာ တုံ့ပြန်ဆောင်ရွက်သင့်သည်။',
    options: ['にとって', 'に対して', 'として', 'くせに'],
    answer_idx: 1,
    explain_my:
      'တစ်စုံတစ်ခုအပေါ် တုံ့ပြန်ဆောင်ရွက်ခြင်း (対応する) တွဲဖက်မှုမှာ 「に対して」 ဖြစ်သည်။',
  },
  {
    id: 'pl_n3_2',
    target_level: 'N3',
    skill: 'reading',
    q_ja: '「当施設では、ヒヤリハットが起きたら当日中に報告書を提出することになっている。小さな気づきの共有が重大事故を未然に防ぐ。」正しい内容はどれですか。',
    q_my: 'ဤဌာနစည်းကမ်းနှင့် ကိုက်ညီသောအချက်မှာ အဘယ်နည်း။',
    options: [
      'ヒヤリハット報告は月末にまとめて出せばよい',
      '当日中に報告するルールがあり、重大事故を事前に防ぐ目的がある',
      'ケガがなければ報告する必要はない',
      '報告すると給料が下がる',
    ],
    answer_idx: 1,
    explain_my:
      '「当日中に報告書を提出することになっている」 နှင့် 「重大事故を未然に防ぐ」 ဖြစ်သည်။',
  },
  {
    id: 'pl_n3_3',
    target_level: 'N3',
    skill: 'listening',
    audio_ja:
      '女：恐れ入りますが、担当の山田はただいま席を外しております。戻り次第、折り返しご連絡いたしましょうか。',
    q_ja: '山田さんは今どういう状況ですか。',
    q_my: 'ယာမာဒါသည် ယခု မည်သို့သောအခြေအနေတွင် ရှိနေသနည်း။',
    options: [
      '会社を退職した',
      '一時的に席を離れているが、戻ったら折り返し連絡できる',
      '電話に出たくないと言っている',
      '今日は一日中休みである',
    ],
    answer_idx: 1,
    explain_my:
      '「席を外しております」 သည် ခဏနေရာမှထွက်သွားခြင်းဖြစ်ပြီး ပြန်ရောက်တာနဲ့ ပြန်ဆက်ပေးနိုင်ကြောင်း ပြောနေသည်။',
  },

  // --- N2 Band (3 items) ---
  {
    id: 'pl_n2_1',
    target_level: 'N2',
    skill: 'grammar',
    q_ja: 'テストが不十分なまま新システムを公開すれば、重大な障害を引き起こし（　　）。',
    q_my: 'စမ်းသပ်မှုမပြည့်စုံဘဲ စနစ်အသစ်လွှင့်တင်လိုက်ရင် ကြီးမားတဲ့ချွတ်ယွင်းမှု ဖြစ်ပေါ်လာ (  )။',
    options: ['かねる', 'かねない', 'ざるを得ない', 'どころか'],
    answer_idx: 1,
    explain_my:
      'မကောင်းသောအန္တရာယ် ဖြစ်လာနိုင်ခြေရှိကြောင်း သတိပေးရာတွင် 「〜かねない」 ကို သုံးရသည်။ (「かねる」 သည် ယဉ်ကျေးစွာငြင်းခြင်းဖြစ်သည်။)',
  },
  {
    id: 'pl_n2_2',
    target_level: 'N2',
    skill: 'vocab',
    q_ja: '「来月1日（いこう）、旧サーバーから新環境へ（いこう）します。」正しい漢字の組み合わせは？',
    q_my: 'နောက်လ ၁ ရက်နေ့နောက်ပိုင်းမှစ၍ စနစ်သစ်သို့ ကူးပြောင်းမည် — မှန်ကန်သော ကန်ဂျီအတွဲမှာ အဘယ်နည်း။',
    options: ['移行・以降', '以降・移行', '意向・以降', '移行・意向'],
    answer_idx: 1,
    explain_my:
      '「以降」= ...နောက်ပိုင်းမှစ၍၊ 「移行」= စနစ်ကူးပြောင်းခြင်း ဖြစ်သည်။',
  },
  {
    id: 'pl_n2_3',
    target_level: 'N2',
    skill: 'reading',
    q_ja: '二重敬語や不適切なビジネス表現を含まない、上司への最も正しい返答はどれですか。',
    q_my: 'နှစ်ထပ် 敬語 နှင့် မသင့်လျော်သောစကားမပါဘဲ အထက်လူကြီးထံ အမှန်ကန်ဆုံး အဖြေမှာ အဘယ်နည်း။',
    options: [
      '了解しました。資料はご覧になられましたか。',
      'ご苦労様です。資料を拝見させていただきました。',
      '承知いたしました。資料は拝見いたしました。',
      '部長がおっしゃられた通り、すぐやっときます。',
    ],
    answer_idx: 2,
    explain_my:
      '「承知いたしました」「拝見いたしました」 သည် 二重敬語 နှင့် NG စကားမပါသော ၁၀၀% မှန်ကန်သည့် စီးပွားရေး 敬語 ဖြစ်သည်။',
  },

  // --- N1 Band (3 items) ---
  {
    id: 'pl_n1_1',
    target_level: 'N1',
    skill: 'grammar',
    q_ja: '秘密情報の漏洩により、同社はサービスの長期停止（　　）。',
    q_my: 'လျှို့ဝှက်အချက်အလက် ပေါက်ကြားမှုကြောင့် ထိုကုမ္ပဏီသည် ဝန်ဆောင်မှုကာလရှည်ရပ်တန့်ရန် (  )။',
    options: [
      'を禁じ得なかった',
      'を余儀なくされた',
      'に難くなかった',
      'をおいて他になかった',
    ],
    answer_idx: 1,
    explain_my:
      'ပြင်ပအခြေအနေကြောင့် မလွဲမရှောင်သာ ဖိအားပေးခံရခြင်းမှာ 「名詞 + を余儀なくされる」 ဖြစ်သည်။',
  },
  {
    id: 'pl_n1_2',
    target_level: 'N1',
    skill: 'reading',
    q_ja: '【NDA条項】「理由のいかんにかかわらず、甲の事前の書面承諾なく秘密情報を第三者へ開示してはならず、本義務は契約終了後も3年間存続する。」正しい理解は？',
    q_my: 'အထက်ပါ NDA ပုဒ်မအရ မှန်ကန်သော နားလည်မှုမှာ အဘယ်နည်း။',
    options: [
      '契約終了日の翌日から秘密情報を自由に公開できる',
      'どのような理由でも事前書面承諾なしの開示は禁止で、終了後3年間義務が続く',
      '電話で口頭許可を得れば第三者へ開示してよい',
      'やむを得ない理由があれば無断で開示できる',
    ],
    answer_idx: 1,
    explain_my:
      '「理由のいかんにかかわらず」「事前の書面承諾なく〜開示してはならず」「契約終了後も3年間存続」 ဖြစ်သည်။',
  },
  {
    id: 'pl_n1_3',
    target_level: 'N1',
    skill: 'listening',
    audio_ja:
      '男：ご提案の方向性にも一理あると言えなくもないのですが、今期の予算枠を考えますと、一度持ち帰って前向きに検討させてください。',
    q_ja: 'この取引先の発言の「行間（真意）」として最も近いものはどれですか。',
    q_my: 'ဤဖောက်သည်၏ စကားနောက်ကွယ်မှ တကယ့်ဆိုလိုရင်း (行間) နှင့် အနီးစပ်ဆုံးမှာ အဘယ်နည်း။',
    options: [
      'すぐ契約書にサインしたいという強い同意',
      '現行の予算条件での今期契約には難色を示している婉曲的な保留・断り',
      '予算を2倍に増やして全面導入したいという提案',
      '明日中に必ず発注するという約束',
    ],
    answer_idx: 1,
    explain_my:
      '「と言えなくもない」 + ဘတ်ဂျက်ကန့်သတ်ချက် + အဖြေပေးရက်မပါသော 「前向きに検討」 သည် ဂျပန်စီးပွားရေးလောက၏ သွယ်ဝိုက်ငြင်းဆိုမှုဖြစ်သည်။',
  },
];

export interface PlacementEvaluationResult {
  recommendedLevel: JlptLevel;
  totalCorrect: number;
  totalQuestions: number;
  accuracyPct: number;
  levelScores: Record<JlptLevel, { correct: number; total: number }>;
  skillBaseline: {
    vocab: number;
    grammar: number;
    reading: number;
    listening: number;
  };
  summary_my: string;
  nextStep_my: string;
}

export function evaluatePlacementTest(
  answers: Record<string, number>
): PlacementEvaluationResult {
  const levelScores: Record<JlptLevel, { correct: number; total: number }> = {
    N5: { correct: 0, total: 0 },
    N4: { correct: 0, total: 0 },
    N3: { correct: 0, total: 0 },
    N2: { correct: 0, total: 0 },
    N1: { correct: 0, total: 0 },
  };
  const skillBuckets = {
    vocab: { correct: 0, total: 0 },
    grammar: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
    listening: { correct: 0, total: 0 },
  };

  let totalCorrect = 0;
  for (const q of PLACEMENT_TEST_QUESTIONS) {
    levelScores[q.target_level].total += 1;
    skillBuckets[q.skill].total += 1;
    const picked = answers[q.id];
    if (typeof picked === 'number' && picked === q.answer_idx) {
      totalCorrect += 1;
      levelScores[q.target_level].correct += 1;
      skillBuckets[q.skill].correct += 1;
    }
  }

  // Sequential mastery ladder: advance past a level only when >= 2/3 items are mastered.
  let recommendedLevel: JlptLevel = 'N5';
  const passBand = (lvl: JlptLevel): boolean =>
    levelScores[lvl].total > 0 &&
    levelScores[lvl].correct / levelScores[lvl].total >= 0.66;

  if (passBand('N5')) {
    recommendedLevel = 'N4';
    if (passBand('N4')) {
      recommendedLevel = 'N3';
      if (passBand('N3')) {
        recommendedLevel = 'N2';
        if (passBand('N2')) {
          recommendedLevel = 'N1';
        }
      }
    }
  }

  const pct = (c: number, t: number) =>
    t > 0 ? Math.round((c / t) * 100) : 0;

  const skillBaseline = {
    vocab: pct(skillBuckets.vocab.correct, skillBuckets.vocab.total),
    grammar: pct(skillBuckets.grammar.correct, skillBuckets.grammar.total),
    reading: pct(skillBuckets.reading.correct, skillBuckets.reading.total),
    listening: pct(
      skillBuckets.listening.correct,
      skillBuckets.listening.total
    ),
  };

  const totalQuestions = PLACEMENT_TEST_QUESTIONS.length;
  const accuracyPct = pct(totalCorrect, totalQuestions);

  const levelSummaries: Record<JlptLevel, { summary: string; next: string }> = {
    N5: {
      summary:
        'JLPT N5 (A1) အခြေခံမှ စတင်သင့်ပါသည်။ Kana/Mora စည်းချက်၊ は/が・に/で ကွာခြားချက်နှင့် ဂျပန်လုပ်ငန်းခွင် Day-1 ဘေးကင်းရေးကို ခိုင်မာစွာ တည်ဆောက်ပါမည်။',
      next: 'N5 基礎道場 · Unit 1 (Free Preview) မှ ယနေ့ပင် စတင်လေ့လာပါ။',
    },
    N4: {
      summary:
        'N5 အခြေခံပိုင်နိုင်နေပြီဖြစ်၍ JLPT N4 (SSW Type 1 / JFT-Basic) အဆင့်သို့ တက်လှမ်းရန် အသင့်ဖြစ်နေပါပြီ။ 自動詞・他動詞၊ 4 Conditionals နှင့် SSW အင်တာဗျူးကို လေ့ကျင့်ပါမည်။',
      next: 'N4 実務センター · Unit 1 (Free Preview) မှ စတင်ပြီး SSW ဗီဇာအတွက် ပြင်ဆင်ပါ။',
    },
    N3: {
      summary:
        'N4 အဆင့် ကျော်ဖြတ်နိုင်ပြီဖြစ်၍ JLPT N3 (特定技能2号 / ခေါင်းဆောင်အဆင့်) မှ စတင်ရန် အသင့်တော်ဆုံးဖြစ်ပါသည်။ လုပ်ငန်းခွင် အတိုကောက်စကားပြော၊ SOP နှင့် ヒヤリハット ကို ကျွမ်းကျင်အောင် လေ့ကျင့်ပါမည်။',
      next: 'N3 職場ブリッジ館 · Unit 1 (Free Preview) မှ စတင်လေ့လာပါ။',
    },
    N2: {
      summary:
        'N3 အဆင့် ပိုင်နိုင်နေပြီဖြစ်၍ JLPT N2 (技人国 E-Visa / 正社員) မှ စတင်သင့်ပါသည်။ 雇用契約書၊ စီးပွားရေး 敬語၊ 職務経歴書 နှင့် တိုကျိုကုမ္ပဏီအင်တာဗျူးကို အပြီးအပိုင် လေ့ကျင့်ပါမည်။',
      next: 'N2 企業タワー · Unit 1 (Free Preview) မှ စတင်လေ့လာပါ။',
    },
    N1: {
      summary:
        'N2 စွမ်းရည်ပြည့်မီနေပြီဖြစ်၍ အမြင့်ဆုံး JLPT N1 (高度専門職 HSP +15 Points · PR ၁–၃ နှစ်) မှ စတင်နိုင်ပါပြီ။ NDA စာချုပ်၊ 行間を読む နှင့် Executive ညှိနှိုင်းဘာသာပြန်ကို လေ့ကျင့်ပါမည်။',
      next: 'N1 高度専門職・極 · Unit 1 (Free Preview) မှ စတင်လေ့လာပါ။',
    },
  };

  return {
    recommendedLevel,
    totalCorrect,
    totalQuestions,
    accuracyPct,
    levelScores,
    skillBaseline,
    summary_my: levelSummaries[recommendedLevel].summary,
    nextStep_my: levelSummaries[recommendedLevel].next,
  };
}

// =============================================================================
// 2. FSRS / SM-2 ADAPTIVE SPACED REPETITION SCHEDULER
// =============================================================================

const DAY_MS = 86_400_000;

export function createFsrsCard(
  token: GlossaryToken,
  nowMs: number = Date.now()
): FsrsCardState {
  const key = `${token.level}:${token.surface}`;
  return {
    key,
    level: token.level,
    surface: token.surface,
    reading: token.reading,
    pitch: token.pitch,
    my: token.my,
    en: token.en,
    intervalDays: 0,
    easeFactor: 2.5,
    reps: 0,
    lapses: 0,
    dueAt: nowMs,
  };
}

export function buildInitialFsrsDeck(
  level: JlptLevel,
  nowMs: number = Date.now()
): Record<string, FsrsCardState> {
  const deck: Record<string, FsrsCardState> = {};
  const curriculum = JLPT_CURRICULA[level];
  for (const unit of curriculum.units) {
    for (const token of unit.vocab) {
      const card = createFsrsCard(token, nowMs);
      if (!deck[card.key]) {
        deck[card.key] = card;
      }
    }
  }
  return deck;
}

export function computeFsrsNextReview(
  card: FsrsCardState,
  rating: FsrsRating,
  nowMs: number = Date.now()
): FsrsCardState {
  const prevEase = Number.isFinite(card.easeFactor) ? card.easeFactor : 2.5;
  const prevInterval = Math.max(0, card.intervalDays || 0);
  const prevReps = Math.max(0, card.reps || 0);
  const prevLapses = Math.max(0, card.lapses || 0);

  let easeFactor = prevEase;
  let intervalDays = prevInterval;
  let reps = prevReps;
  let lapses = prevLapses;

  switch (rating) {
    case 'again': {
      reps = 0;
      lapses = prevLapses + 1;
      easeFactor = Math.max(1.3, Number((prevEase - 0.2).toFixed(2)));
      // ~15 minutes re-learning step so forgotten items reappear promptly
      intervalDays = 0.01;
      break;
    }
    case 'hard': {
      easeFactor = Math.max(1.3, Number((prevEase - 0.15).toFixed(2)));
      if (prevReps === 0) {
        intervalDays = 1;
      } else {
        intervalDays = Math.max(1, Math.round(prevInterval * 1.2));
      }
      reps = prevReps + 1;
      break;
    }
    case 'good': {
      easeFactor = Math.max(1.3, Number(prevEase.toFixed(2)));
      if (prevReps === 0) {
        intervalDays = 1;
      } else if (prevReps === 1) {
        intervalDays = 4;
      } else {
        intervalDays = Math.max(2, Math.round(prevInterval * easeFactor));
      }
      reps = prevReps + 1;
      break;
    }
    case 'easy': {
      easeFactor = Math.min(3.0, Number((prevEase + 0.15).toFixed(2)));
      if (prevReps === 0) {
        intervalDays = 4;
      } else if (prevReps === 1) {
        intervalDays = 8;
      } else {
        intervalDays = Math.max(4, Math.round(prevInterval * easeFactor * 1.3));
      }
      reps = prevReps + 1;
      break;
    }
  }

  // Cap single interval at 180 days (one JLPT exam cycle)
  intervalDays = Math.min(180, intervalDays);

  return {
    ...card,
    intervalDays,
    easeFactor,
    reps,
    lapses,
    dueAt: nowMs + Math.round(intervalDays * DAY_MS),
  };
}

export function getDueFsrsCards(
  deck: Record<string, FsrsCardState> | undefined,
  nowMs: number = Date.now(),
  limit: number = 20
): FsrsCardState[] {
  if (!deck) return [];
  return Object.values(deck)
    .filter((c) => c.dueAt <= nowMs)
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, limit);
}

// =============================================================================
// 3. 4-SKILL RADAR & JLPT PASS PROBABILITY ENGINE (WITH 19/60 FAIL-GUARD!)
// =============================================================================

export interface FourSkillRadarStats {
  reading: number;
  listening: number;
  writing: number;
  speaking: number;
  avgWpm: number;
  completedUnits: number;
  totalUnits: number;
}

export function computeFourSkillRadar(
  level: JlptLevel,
  progress?: JlptLevelProgress | null
): FourSkillRadarStats {
  const curriculum = JLPT_CURRICULA[level];
  const totalUnits = curriculum.units.length;
  const unitsMap = progress?.units ?? {};

  let rSum = 0;
  let rCnt = 0;
  let lSum = 0;
  let lCnt = 0;
  let wSum = 0;
  let wCnt = 0;
  let sSum = 0;
  let sCnt = 0;
  let wpmSum = 0;
  let wpmCnt = 0;
  let completedUnits = 0;

  for (const unit of curriculum.units) {
    const up = unitsMap[unit.id];
    if (!up) continue;
    if (up.readingDone || typeof up.readingScore === 'number') {
      rSum += up.readingScore ?? 80;
      rCnt += 1;
    }
    if (typeof up.readingWpm === 'number' && up.readingWpm > 0) {
      wpmSum += up.readingWpm;
      wpmCnt += 1;
    }
    if (up.listeningDone || typeof up.listeningScore === 'number') {
      lSum += up.listeningScore ?? 80;
      lCnt += 1;
    }
    if (up.writingDone || typeof up.writingScore === 'number') {
      wSum += up.writingScore ?? 80;
      wCnt += 1;
    }
    if (up.speakingDone || typeof up.speakingScore === 'number') {
      sSum += up.speakingScore ?? 80;
      sCnt += 1;
    }
    if (
      up.readingDone &&
      up.listeningDone &&
      up.writingDone &&
      up.speakingDone
    ) {
      completedUnits += 1;
    }
  }

  const coverageBoost = (doneCount: number, avg: number) => {
    if (doneCount === 0) return 0;
    const coverageRatio = Math.min(1, doneCount / Math.max(1, totalUnits));
    return Math.round(avg * (0.55 + 0.45 * coverageRatio));
  };

  return {
    reading: coverageBoost(rCnt, rCnt > 0 ? rSum / rCnt : 0),
    listening: coverageBoost(lCnt, lCnt > 0 ? lSum / lCnt : 0),
    writing: coverageBoost(wCnt, wCnt > 0 ? wSum / wCnt : 0),
    speaking: coverageBoost(sCnt, sCnt > 0 ? sSum / sCnt : 0),
    avgWpm: wpmCnt > 0 ? Math.round(wpmSum / wpmCnt) : 0,
    completedUnits,
    totalUnits,
  };
}

const SECTION_FAIL_CUTOFF = 19; // Official JLPT sectional pass minimum (19/60)

export function computeJlptPassProbability(
  level: JlptLevel,
  progress?: JlptLevelProgress | null
): JlptPassProbability {
  const curriculum = JLPT_CURRICULA[level];
  const passScore = curriculum.pass_score;
  const radar = computeFourSkillRadar(level, progress);
  const unitsMap = progress?.units ?? {};

  // Compute boss quiz + FSRS retention proxy for Language Knowledge (文字・語彙・文法)
  let bossSum = 0;
  let bossCnt = 0;
  for (const unit of curriculum.units) {
    const up = unitsMap[unit.id];
    if (up && typeof up.bossScore === 'number') {
      bossSum += up.bossScore;
      bossCnt += 1;
    }
  }
  const bossAvg = bossCnt > 0 ? bossSum / bossCnt : 0;

  const deckValues = Object.values(progress?.fsrsDeck ?? {});
  const masteredCards = deckValues.filter((c) => c.reps >= 2).length;
  const fsrsBoost =
    deckValues.length > 0
      ? Math.min(12, Math.round((masteredCards / deckValues.length) * 12))
      : 0;

  // Estimate each 0..60 JLPT section from Unit scores + Timed Mock sections
  let language = Math.round(
    Math.min(
      60,
      (bossAvg * 0.42 + radar.writing * 0.18 + fsrsBoost * 2.5) * 0.6
    )
  );
  let reading = Math.round(Math.min(60, radar.reading * 0.6));
  let listening = Math.round(
    Math.min(60, (radar.listening * 0.75 + radar.speaking * 0.25) * 0.6)
  );

  // Blend official Timed Mock scores heavily (65% weight) once the student takes a Mock!
  if (progress?.mockSections) {
    const mLang = Math.max(0, Math.min(60, progress.mockSections.language));
    const mRead = Math.max(0, Math.min(60, progress.mockSections.reading));
    const mList = Math.max(0, Math.min(60, progress.mockSections.listening));
    language =
      language > 0 ? Math.round(mLang * 0.65 + language * 0.35) : mLang;
    reading = reading > 0 ? Math.round(mRead * 0.65 + reading * 0.35) : mRead;
    listening =
      listening > 0 ? Math.round(mList * 0.65 + listening * 0.35) : mList;
  }

  const estimatedTotal = Math.min(180, language + reading + listening);

  const sectionEntries: Array<['language' | 'reading' | 'listening', number]> =
    [
      ['language', language],
      ['reading', reading],
      ['listening', listening],
    ];
  sectionEntries.sort((a, b) => a[1] - b[1]);
  const [weakestSection, weakestScore] = sectionEntries[0];

  const sectionLabelsMy: Record<'language' | 'reading' | 'listening', string> =
    {
      language: 'ဘာသာစကားအသိပညာ (文字・語彙・文法)',
      reading: 'စာဖတ်စွမ်းရည် (読解)',
      listening: 'နားထောင်စွမ်းရည် (聴解)',
    };

  const hasActivity =
    estimatedTotal > 0 ||
    radar.completedUnits > 0 ||
    Boolean(progress?.mockSections);

  const sectionalFailRisk =
    !hasActivity ||
    language < SECTION_FAIL_CUTOFF ||
    reading < SECTION_FAIL_CUTOFF ||
    listening < SECTION_FAIL_CUTOFF;

  // Logistic curve around the official JLPT pass threshold
  let probabilityPct = 0;
  if (hasActivity) {
    const margin = estimatedTotal - passScore;
    const rawProb = 100 / (1 + Math.exp(-margin / 14));
    probabilityPct = Math.round(Math.max(5, Math.min(98, rawProb)));

    // Strict 19/60 Sectional Fail-Guard penalty: even 120/180 FAILS JLPT if one section is < 19/60!
    if (weakestScore < SECTION_FAIL_CUTOFF) {
      const cap = Math.max(8, Math.round((weakestScore / SECTION_FAIL_CUTOFF) * 38));
      probabilityPct = Math.min(probabilityPct, cap);
    } else if (weakestScore < 24) {
      probabilityPct = Math.min(probabilityPct, 72);
    }
  }

  let warning_my = '';
  if (!hasActivity) {
    warning_my =
      'Unit 1 (Free Preview) သို့မဟုတ် Timed Mock Exam စတင်ဖြေဆိုပြီးတာနဲ့ JLPT အောင်မြင်နိုင်ခြေ (%) နှင့် 19/60 အပိုင်းလိုက်သတိပေးချက်ကို တွက်ချက်ပြပေးပါမည်။';
  } else if (weakestScore < SECTION_FAIL_CUTOFF) {
    warning_my = `19/60 အပိုင်းလိုက်ကျရှုံးနိုင်ခြေ သတိပေးချက် — ${sectionLabelsMy[weakestSection]} သည် လက်ရှိ ${weakestScore}/60 သာရှိသေးပါသည်။ JLPT တွင် စုစုပေါင်းအမှတ်ပြည့်သော်လည်း အပိုင်းတစ်ခု 19/60 အောက်ကျလျှင် စာမေးပွဲကျရှုံးနိုင်၍ ဤအပိုင်းကို ဦးစားပေးလေ့ကျင့်ပါ။`;
  } else if (estimatedTotal < passScore) {
    warning_my = `လက်ရှိခန့်မှန်းရမှတ် ${estimatedTotal}/180 (အောင်မှတ် ${passScore}/180) ဖြစ်ပါသည်။ ${sectionLabelsMy[weakestSection]} ကို မြှင့်တင်ပြီး Unit များဆက်လက်လေ့လာပါ။`;
  } else if (weakestScore < 25) {
    warning_my = `အောင်မှတ်ကျော်လွန်နေပြီဖြစ်သော်လည်း ${sectionLabelsMy[weakestSection]} (${weakestScore}/60) သည် 19/60 စည်းနားနီးနေသဖြင့် 30+/60 အထိ စိတ်ချရအောင် ဆက်လေ့ကျင့်ပါ။`;
  } else {
    warning_my = `အလွန်ကောင်းမွန်ပါသည် — အပိုင်း ၃ ခုလုံး 19/60 ဘေးကင်းဇုန်အထက်တွင် ရှိပြီး JLPT ${level} ရည်မှန်းချက် (${curriculum.target_jlpt_score}/180) ဆီသို့ တည်ငြိမ်စွာ ချဉ်းကပ်နေပါသည်။`;
  }

  return {
    probabilityPct,
    estimatedTotal,
    sectionScores: {
      language,
      reading,
      listening,
    },
    sectionalFailRisk,
    weakestSection,
    warning_my,
  };
}

// =============================================================================
// 4. OFFICIAL JLPT EXAM COUNTDOWN (First Sunday of July / First Sunday of Dec)
// =============================================================================

export interface JlptExamCountdown {
  examDateIso: string;
  examDate: Date;
  daysRemaining: number;
  sessionCode: 'july' | 'december';
  examLabelMy: string;
  examLabelJa: string;
}

function getFirstSundayOfMonth(year: number, monthIndex0: number): Date {
  // monthIndex0: 6 = July, 11 = December
  const firstDay = new Date(year, monthIndex0, 1, 9, 0, 0, 0);
  const weekday = firstDay.getDay(); // 0 = Sunday
  const offsetDays = (7 - weekday) % 7;
  return new Date(year, monthIndex0, 1 + offsetDays, 9, 0, 0, 0);
}

export function getNextJlptExamCountdown(
  referenceDate: Date = new Date()
): JlptExamCountdown {
  const startOfToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const year = startOfToday.getFullYear();

  const julyExam = getFirstSundayOfMonth(year, 6);
  const decExam = getFirstSundayOfMonth(year, 11);
  const nextYearJulyExam = getFirstSundayOfMonth(year + 1, 6);

  let target: Date;
  let sessionCode: 'july' | 'december';

  if (startOfToday.getTime() <= julyExam.getTime()) {
    target = julyExam;
    sessionCode = 'july';
  } else if (startOfToday.getTime() <= decExam.getTime()) {
    target = decExam;
    sessionCode = 'december';
  } else {
    target = nextYearJulyExam;
    sessionCode = 'july';
  }

  const targetStart = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
    0,
    0,
    0,
    0
  );
  const daysRemaining = Math.max(
    0,
    Math.ceil((targetStart.getTime() - startOfToday.getTime()) / DAY_MS)
  );

  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  const examDateIso = `${y}-${m}-${d}`;

  const examLabelMy =
    sessionCode === 'july'
      ? `${y} ခုနှစ် ဇူလိုင် JLPT စာမေးပွဲ (${target.getDate()} ရက်)`
      : `${y} ခုနှစ် ဒီဇင်ဘာ JLPT စာမေးပွဲ (${target.getDate()} ရက်)`;

  const examLabelJa =
    sessionCode === 'july'
      ? `${y}年 第1回 JLPT（7月${target.getDate()}日）`
      : `${y}年 第2回 JLPT（12月${target.getDate()}日）`;

  return {
    examDateIso,
    examDate: target,
    daysRemaining,
    sessionCode,
    examLabelMy,
    examLabelJa,
  };
}
