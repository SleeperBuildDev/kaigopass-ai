// Shared TypeScript schema for the Work-in-Japan JLPT N5-N1 PhD Curriculum
// Zero Unicode emojis, zero legacy names, 100% NFC Burmese Unicode.

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type JlptTrackCode =
  | 'jlpt_n5'
  | 'jlpt_n4'
  | 'jlpt_n3'
  | 'jlpt_n2'
  | 'jlpt_n1';

export type WorkIndustryTrack =
  | 'care'
  | 'hospitality'
  | 'factory'
  | 'construction'
  | 'it_office';

export type WorkIndustryFilter = WorkIndustryTrack | 'all';

export interface WorkIndustryOption {
  id: WorkIndustryFilter;
  label_my: string;
  label_ja: string;
  short_my: string;
}

export const WORK_INDUSTRY_OPTIONS: WorkIndustryOption[] = [
  {
    id: 'all',
    label_my: 'လုပ်ငန်းအားလုံး (Core)',
    label_ja: '全業種共通',
    short_my: 'အားလုံး',
  },
  {
    id: 'care',
    label_my: 'သက်ကြီးရွယ်အိုစောင့်ရှောက်ရေး (Kaigo)',
    label_ja: '介護・医療',
    short_my: '介護',
  },
  {
    id: 'hospitality',
    label_my: 'စားသောက်ဆိုင်နှင့် ဟိုတယ်',
    label_ja: '外食・宿泊',
    short_my: '外食・宿泊',
  },
  {
    id: 'factory',
    label_my: 'စက်ရုံ၊ အစားအစာထုတ်လုပ်ရေးနှင့် ပို့ဆောင်ရေး',
    label_ja: '製造・物流',
    short_my: '製造・物流',
  },
  {
    id: 'construction',
    label_my: 'ဆောက်လုပ်ရေးနှင့် စိုက်ပျိုးရေး',
    label_ja: '建設・農業',
    short_my: '建設・農業',
  },
  {
    id: 'it_office',
    label_my: 'IT၊ အင်ဂျင်နီယာနှင့် ရုံးလုပ်ငန်း',
    label_ja: 'IT・技人国・事務',
    short_my: 'IT・事務',
  },
];

export interface GlossaryToken {
  surface: string;
  reading: string;
  /** Pitch accent with downstep mark (＼), e.g. あ＼め or かいご＼ */
  pitch?: string;
  my: string;
  en: string;
  level: JlptLevel;
  industry?: WorkIndustryFilter;
}

export interface GrammarExample {
  ja: string;
  reading: string;
  my: string;
  work_context: string;
  industry?: WorkIndustryFilter;
}

export interface GrammarLessonCard {
  id: string;
  pattern: string;
  reading: string;
  meaning_my: string;
  meaning_en: string;
  burmese_bridge_my: string;
  l1_trap_warning_my: string;
  examples: GrammarExample[];
}

export interface FuriganaToken {
  surface: string;
  reading?: string;
  my?: string;
  pitch?: string;
}

export interface ReadingQuestion {
  id: string;
  q_ja: string;
  q_my: string;
  options: string[];
  answer_idx: number;
  explain_my: string;
}

export interface ReadingPassage {
  id: string;
  title_my: string;
  doc_type: string;
  target_wpm: number;
  industry?: WorkIndustryFilter;
  text_ja: string;
  text_furigana_html_safe: FuriganaToken[];
  translation_my: string;
  questions: ReadingQuestion[];
}

export interface ListeningSpeakerLine {
  name: string;
  role: string;
  voice: 'female' | 'male';
  line_ja: string;
  reading: string;
  my: string;
  contractions_note_my?: string;
}

export interface ShadowPhrase {
  ja: string;
  reading: string;
  pitch: string;
  my: string;
}

export interface ListeningExercise {
  id: string;
  jlpt_section:
    | 'task'
    | 'key_point'
    | 'outline'
    | 'quick_response'
    | 'integrated';
  title_my: string;
  speed_hint: number;
  is_fast_workplace?: boolean;
  industry?: WorkIndustryFilter;
  speakers: ListeningSpeakerLine[];
  question_ja: string;
  question_my: string;
  options: string[];
  answer_idx: number;
  explain_my: string;
  shadow_phrases: ShadowPhrase[];
}

export interface WritingTask {
  id: string;
  task_type: 'sentence' | 'work_message' | 'report' | 'email' | 'proposal';
  title_my: string;
  scenario_my: string;
  industry?: WorkIndustryFilter;
  prompt_ja: string;
  required_patterns: string[];
  model_answer_ja: string;
  model_reading: string;
  model_my: string;
  rubric_tips_my: string[];
}

export interface SpeakingTurn {
  npc_ja: string;
  npc_reading: string;
  npc_my: string;
  goal_my: string;
  hint_ja: string;
  expected_markers: string[];
  model_reply_ja: string;
  model_reply_my: string;
}

export interface SpeakingRoleplay {
  id: string;
  is_interview?: boolean;
  title_my: string;
  location_label: string;
  npc_name: string;
  npc_role: string;
  industry: WorkIndustryFilter;
  turns: SpeakingTurn[];
}

export interface KanjiStrokeSpec {
  char: string;
  level: JlptLevel;
  /** Array of strokes; each stroke is an array of [x, y] normalized 0..1 control points */
  strokes: number[][][];
  onyomi: string;
  kunyomi: string;
  meaning_my: string;
  radical_my: string;
  mnemonic_my: string;
  work_word_ja: string;
  work_word_reading: string;
  work_word_my: string;
}

export interface BossQuizQuestion {
  id: string;
  skill: 'vocab' | 'grammar' | 'reading' | 'listening';
  q_ja: string;
  q_my: string;
  options: string[];
  answer_idx: number;
  explain_my: string;
  trap_tag: string;
}

export interface JlptUnit {
  id: string;
  unit_number: number;
  level: JlptLevel;
  is_free_preview: boolean;
  title_my: string;
  title_ja: string;
  visa_goal_my: string;
  est_minutes: number;
  industry?: WorkIndustryFilter;
  kanji_chars: string[];
  vocab: GlossaryToken[];
  grammar: GrammarLessonCard[];
  reading: ReadingPassage;
  listening: ListeningExercise;
  writing: WritingTask;
  speaking: SpeakingRoleplay;
  boss_quiz: BossQuizQuestion[];
}

export interface TimedMockQuestion {
  id: string;
  section: 'language' | 'reading' | 'listening';
  q_ja: string;
  q_my: string;
  audio_ja?: string;
  options: string[];
  answer_idx: number;
  explain_my: string;
}

export interface JlptLevelCurriculum {
  level: JlptLevel;
  track_code: JlptTrackCode;
  building_name_my: string;
  building_name_ja: string;
  cefr: string;
  visa_milestone_my: string;
  salary_band_my: string;
  target_jlpt_score: number;
  pass_score: number;
  target_wpm: number;
  total_vocab_target: number;
  total_kanji_target: number;
  accent_hex: string;
  units: JlptUnit[];
  timed_mock: TimedMockQuestion[];
}

export interface PlacementQuestion {
  id: string;
  target_level: JlptLevel;
  skill: 'vocab' | 'grammar' | 'reading' | 'listening';
  q_ja: string;
  q_my: string;
  audio_ja?: string;
  options: string[];
  answer_idx: number;
  explain_my: string;
}

export type FsrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface FsrsCardState {
  key: string;
  level: JlptLevel;
  surface: string;
  reading: string;
  pitch?: string;
  my: string;
  en: string;
  intervalDays: number;
  easeFactor: number;
  reps: number;
  lapses: number;
  dueAt: number;
}

export interface JlptUnitProgress {
  readingDone?: boolean;
  readingWpm?: number;
  readingScore?: number;
  writingDone?: boolean;
  writingScore?: number;
  kanjiPassed?: string[];
  listeningDone?: boolean;
  listeningScore?: number;
  speakingDone?: boolean;
  speakingScore?: number;
  bossPassed?: boolean;
  bossScore?: number;
  completedAt?: number;
}

export interface JlptMistakeItem {
  id: string;
  q_ja: string;
  q_my: string;
  explain_my: string;
  addedAt: number;
}

export interface JlptLevelProgress {
  level: JlptLevel;
  units: Record<string, JlptUnitProgress>;
  mockBestScore?: number;
  mockSections?: {
    language: number;
    reading: number;
    listening: number;
  };
  fsrsDeck?: Record<string, FsrsCardState>;
  mistakes?: JlptMistakeItem[];
  updatedAt: number;
}

export interface JlptPassProbability {
  probabilityPct: number;
  estimatedTotal: number;
  sectionScores: {
    language: number;
    reading: number;
    listening: number;
  };
  sectionalFailRisk: boolean;
  weakestSection: 'language' | 'reading' | 'listening';
  warning_my: string;
}
