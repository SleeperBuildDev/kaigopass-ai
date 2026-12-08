// KaigoPass AI RPG Progression, Daily Quests, and Road-to-Tokyo Milestone Engine
// Persisted offline in localStorage('kp_game_state_v1'). Strictly zero emojis.

export const GAME_STATE_STORAGE_KEY = 'kp_game_state_v1';
export const MAX_LEVEL = 20;

export type QuestId = 'q_answers' | 'q_keigo' | 'q_vocab';
export type QuestEvent = 'answer' | 'keigo' | 'vocab' | QuestId;

export interface DailyQuest {
  id: QuestId;
  event: 'answer' | 'keigo' | 'vocab';
  titleEn: string;
  titleMy: string;
  titleJp: string;
  target: number;
  progress: number;
  rewardXp: number;
  claimed: boolean;
}

export interface RankInfo {
  level: number;
  maxLevel: number;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPercent: number;
  isMaxLevel: boolean;
  titleJp: string;
  titleMy: string;
  titleEn: string;
  accentColor: string;
}

export interface JourneyMilestoneDef {
  id: 'yangon_desk' | 'skills_gate' | 'keigo_trial' | 'narita_gate' | 'tokyo_pro';
  step: number;
  requiredLevel: number;
  station: 'home' | 'exam' | 'keigo' | 'vocab' | 'pro';
  titleEn: string;
  titleMy: string;
  titleJp: string;
  subtitleEn: string;
  subtitleMy: string;
}

export interface JourneyMilestone extends JourneyMilestoneDef {
  unlocked: boolean;
  completed: boolean;
  current: boolean;
}

export interface GameStats {
  questionsAnswered: number;
  keigoCompleted: number;
  vocabMastered: number;
  questsClaimed: number;
}

export interface GameState {
  version: 1;
  xp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string;
  questDate: string;
  dailyQuests: DailyQuest[];
  combo: number;
  bestCombo: number;
  stats: GameStats;
}

export interface AwardXpResult {
  state: GameState;
  xpAwarded: number;
  previousLevel: number;
  newLevel: number;
  leveledUp: boolean;
  rank: RankInfo;
}

export interface ClaimQuestResult {
  state: GameState;
  claimed: boolean;
  xpAwarded: number;
  previousLevel: number;
  newLevel: number;
  leveledUp: boolean;
  rank: RankInfo;
}

interface RankTierDef {
  minLevel: number;
  titleJp: string;
  titleMy: string;
  titleEn: string;
  accentColor: string;
}

const RANK_TIERS: readonly RankTierDef[] = [
  {
    minLevel: 1,
    titleJp: '見習い',
    titleMy: 'စတင်လေ့လာသူ',
    titleEn: 'Apprentice',
    accentColor: '#93A3BC',
  },
  {
    minLevel: 3,
    titleJp: '介護候補',
    titleMy: 'Kaigo ကိုယ်စားလှယ်',
    titleEn: 'Kaigo Candidate',
    accentColor: '#22C59B',
  },
  {
    minLevel: 5,
    titleJp: '試験挑戦者',
    titleMy: 'Prometric စိန်ခေါ်သူ',
    titleEn: 'Exam Challenger',
    accentColor: '#E64860',
  },
  {
    minLevel: 8,
    titleJp: '敬語達人',
    titleMy: 'Keigo ကျွမ်းကျင်သူ',
    titleEn: 'Keigo Adept',
    accentColor: '#38BDF8',
  },
  {
    minLevel: 12,
    titleJp: '特定技能マスター',
    titleMy: 'Tokyo SSW Master',
    titleEn: 'Tokyo SSW Master',
    accentColor: '#EAB354',
  },
  {
    minLevel: 16,
    titleJp: '介護師範',
    titleMy: 'ဂျပန် SSW ဂုဏ်ထူးဆောင်',
    titleEn: 'Grand Care Shihan',
    accentColor: '#F59E0B',
  },
];

export const JOURNEY_MILESTONES: readonly JourneyMilestoneDef[] = [
  {
    id: 'yangon_desk',
    step: 1,
    requiredLevel: 1,
    station: 'home',
    titleEn: 'Yangon Desk',
    titleMy: 'ရန်ကုန် စာကြည့်စားပွဲ',
    titleJp: 'ヤンゴン出発',
    subtitleEn: 'Begin daily SSW study discipline',
    subtitleMy: 'နေ့စဉ် SSW လေ့လာမှု စတင်ခြင်း',
  },
  {
    id: 'skills_gate',
    step: 2,
    requiredLevel: 3,
    station: 'exam',
    titleEn: 'Skills Gate',
    titleMy: 'ကျွမ်းကျင်မှု ဂိတ်',
    titleJp: '技能試験門',
    subtitleEn: 'Clear Prometric CBT fundamentals',
    subtitleMy: 'Prometric CBT အခြေခံမေးခွန်းများ အောင်မြင်ခြင်း',
  },
  {
    id: 'keigo_trial',
    step: 3,
    requiredLevel: 5,
    station: 'keigo',
    titleEn: 'Keigo Trial',
    titleMy: 'Keigo စကားပြော စမ်းသပ်မှု',
    titleJp: '敬語の試練',
    subtitleEn: 'Speak polite Japanese on care rounds',
    subtitleMy: 'လုပ်ငန်းခွင်သုံး ယဉ်ကျေးသော ဂျပန်စကား ကျွမ်းကျင်ခြင်း',
  },
  {
    id: 'narita_gate',
    step: 4,
    requiredLevel: 8,
    station: 'vocab',
    titleEn: 'Narita Gate',
    titleMy: 'နာရီတာ လေဆိပ်ဂိတ်',
    titleJp: '成田ゲート',
    subtitleEn: 'Master core Kanji & JIS career profile',
    subtitleMy: 'အဓိက Kanji နှင့် JIS ကိုယ်ရေးရာဇဝင် ပြည့်စုံခြင်း',
  },
  {
    id: 'tokyo_pro',
    step: 5,
    requiredLevel: 12,
    station: 'pro',
    titleEn: 'Tokyo SSW Pro',
    titleMy: 'တိုကျို SSW ပရို',
    titleJp: '東京特定技能プロ',
    subtitleEn: 'Ready for Japan SSW care career',
    subtitleMy: 'ဂျပန် SSW လုပ်ငန်းခွင်သို့ အသင့်ဖြစ်ခြင်း',
  },
];

export function xpForLevel(lv: number): number {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(lv)));
  if (clamped <= 1) return 0;
  return Math.floor(100 * Math.pow(clamped - 1, 1.35));
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function createFreshDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'q_answers',
      event: 'answer',
      titleEn: 'Answer 5 CBT questions',
      titleMy: 'CBT မေးခွန်း ၅ ပုဒ် ဖြေဆိုရန်',
      titleJp: 'CBT問題に5問回答',
      target: 5,
      progress: 0,
      rewardXp: 60,
      claimed: false,
    },
    {
      id: 'q_keigo',
      event: 'keigo',
      titleEn: 'Complete 1 Keigo drill',
      titleMy: 'Keigo လေ့ကျင့်ခန်း ၁ ခု ပြီးမြောက်ရန်',
      titleJp: '敬語ドリルを1回完了',
      target: 1,
      progress: 0,
      rewardXp: 75,
      claimed: false,
    },
    {
      id: 'q_vocab',
      event: 'vocab',
      titleEn: 'Master 5 Kanji relics',
      titleMy: 'Kanji ဝေါဟာရ ၅ လုံး ကျက်မှတ်ရန်',
      titleJp: '漢字レリックを5語習得',
      target: 5,
      progress: 0,
      rewardXp: 50,
      claimed: false,
    },
  ];
}

export function getRankInfo(xpInput: number): RankInfo {
  const xp = Math.max(0, Math.floor(Number.isFinite(xpInput) ? xpInput : 0));

  let level = 1;
  for (let lv = 2; lv <= MAX_LEVEL; lv++) {
    if (xp >= xpForLevel(lv)) {
      level = lv;
    } else {
      break;
    }
  }

  const isMaxLevel = level >= MAX_LEVEL;
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = isMaxLevel ? currentLevelXp : xpForLevel(level + 1);
  const xpIntoLevel = xp - currentLevelXp;
  const xpNeededForNext = isMaxLevel ? 0 : Math.max(1, nextLevelXp - currentLevelXp);
  const progressPercent = isMaxLevel
    ? 100
    : Math.max(0, Math.min(100, Math.round((xpIntoLevel / xpNeededForNext) * 100)));

  let tier = RANK_TIERS[0];
  for (const candidate of RANK_TIERS) {
    if (level >= candidate.minLevel) {
      tier = candidate;
    }
  }

  return {
    level,
    maxLevel: MAX_LEVEL,
    xp,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPercent,
    isMaxLevel,
    titleJp: tier.titleJp,
    titleMy: tier.titleMy,
    titleEn: tier.titleEn,
    accentColor: tier.accentColor,
  };
}

export function getJourneyMilestones(state: GameState): JourneyMilestone[] {
  const currentLevel = getRankInfo(state.xp).level;
  let highestUnlockedIdx = 0;

  JOURNEY_MILESTONES.forEach((m, idx) => {
    if (currentLevel >= m.requiredLevel) {
      highestUnlockedIdx = idx;
    }
  });

  return JOURNEY_MILESTONES.map((def, idx) => {
    const unlocked = currentLevel >= def.requiredLevel;
    const completed = idx < highestUnlockedIdx || (idx === JOURNEY_MILESTONES.length - 1 && unlocked);
    const current = idx === highestUnlockedIdx;
    return {
      ...def,
      unlocked,
      completed,
      current,
    };
  });
}

function createDefaultState(today: string): GameState {
  return {
    version: 1,
    xp: 0,
    level: 1,
    streakDays: 0,
    lastActiveDate: '',
    questDate: today,
    dailyQuests: createFreshDailyQuests(),
    combo: 0,
    bestCombo: 0,
    stats: {
      questionsAnswered: 0,
      keigoCompleted: 0,
      vocabMastered: 0,
      questsClaimed: 0,
    },
  };
}

function mergeDailyQuests(savedQuests: unknown, questDate: string, today: string): DailyQuest[] {
  const fresh = createFreshDailyQuests();
  if (questDate !== today || !Array.isArray(savedQuests)) {
    return fresh;
  }

  const savedById = new Map<string, Partial<DailyQuest>>();
  for (const item of savedQuests) {
    if (item && typeof item === 'object' && typeof (item as DailyQuest).id === 'string') {
      savedById.set((item as DailyQuest).id, item as Partial<DailyQuest>);
    }
  }

  return fresh.map((template) => {
    const existing = savedById.get(template.id);
    if (!existing) return template;
    const progress = Math.max(
      0,
      Math.min(template.target, Math.floor(Number(existing.progress) || 0)),
    );
    return {
      ...template,
      progress,
      claimed: Boolean(existing.claimed),
    };
  });
}

function normalizeQuestEvent(event?: QuestEvent): 'answer' | 'keigo' | 'vocab' | null {
  if (!event) return null;
  if (event === 'answer' || event === 'q_answers') return 'answer';
  if (event === 'keigo' || event === 'q_keigo') return 'keigo';
  if (event === 'vocab' || event === 'q_vocab') return 'vocab';
  return null;
}

export function loadGameState(): GameState {
  const today = getLocalDateKey();
  const yesterday = getPreviousDateKey();

  try {
    const raw = localStorage.getItem(GAME_STATE_STORAGE_KEY);
    if (!raw) {
      return createDefaultState(today);
    }

    const parsed = JSON.parse(raw) as Partial<GameState>;
    const xp = Math.max(0, Math.floor(Number(parsed.xp) || 0));
    const rank = getRankInfo(xp);
    const savedQuestDate = typeof parsed.questDate === 'string' ? parsed.questDate : '';
    const lastActiveDate = typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '';

    // Preserve streak only if user was active today or yesterday
    const rawStreak = Math.max(0, Math.floor(Number(parsed.streakDays) || 0));
    const streakDays =
      lastActiveDate === today || lastActiveDate === yesterday ? rawStreak : 0;

    const savedStats = (parsed.stats || {}) as Partial<GameStats>;

    const nextState: GameState = {
      version: 1,
      xp,
      level: rank.level,
      streakDays,
      lastActiveDate,
      questDate: today,
      dailyQuests: mergeDailyQuests(parsed.dailyQuests, savedQuestDate, today),
      combo: Math.max(0, Math.floor(Number(parsed.combo) || 0)),
      bestCombo: Math.max(0, Math.floor(Number(parsed.bestCombo) || 0)),
      stats: {
        questionsAnswered: Math.max(0, Math.floor(Number(savedStats.questionsAnswered) || 0)),
        keigoCompleted: Math.max(0, Math.floor(Number(savedStats.keigoCompleted) || 0)),
        vocabMastered: Math.max(0, Math.floor(Number(savedStats.vocabMastered) || 0)),
        questsClaimed: Math.max(0, Math.floor(Number(savedStats.questsClaimed) || 0)),
      },
    };

    if (savedQuestDate !== today) {
      saveGameState(nextState);
    }

    return nextState;
  } catch {
    return createDefaultState(today);
  }
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(GAME_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function awardXp(
  state: GameState,
  amount: number,
  questEvent?: QuestEvent,
): AwardXpResult {
  const today = getLocalDateKey();
  const yesterday = getPreviousDateKey();
  const xpAwarded = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));

  const previousRank = getRankInfo(state.xp);
  const nextXp = state.xp + xpAwarded;
  const nextRank = getRankInfo(nextXp);

  // Refresh daily quests automatically if calendar date rolled over while tab was open
  const baseQuests =
    state.questDate === today
      ? state.dailyQuests.map((q) => ({ ...q }))
      : createFreshDailyQuests();

  const normalizedEvent = normalizeQuestEvent(questEvent);
  const nextQuests = baseQuests.map((quest) => {
    if (normalizedEvent && quest.event === normalizedEvent && !quest.claimed) {
      return {
        ...quest,
        progress: Math.min(quest.target, quest.progress + 1),
      };
    }
    return quest;
  });

  // Update daily streak when activity occurs
  let streakDays = state.streakDays;
  if (xpAwarded > 0 || normalizedEvent) {
    if (state.lastActiveDate === today) {
      streakDays = Math.max(1, streakDays);
    } else if (state.lastActiveDate === yesterday) {
      streakDays = Math.max(1, streakDays) + 1;
    } else {
      streakDays = 1;
    }
  }

  const nextStats: GameStats = {
    ...state.stats,
    questionsAnswered:
      state.stats.questionsAnswered + (normalizedEvent === 'answer' ? 1 : 0),
    keigoCompleted:
      state.stats.keigoCompleted + (normalizedEvent === 'keigo' ? 1 : 0),
    vocabMastered:
      state.stats.vocabMastered + (normalizedEvent === 'vocab' ? 1 : 0),
  };

  const nextCombo = normalizedEvent === 'answer' && xpAwarded > 0 ? state.combo + 1 : state.combo;
  const nextBestCombo = Math.max(state.bestCombo, nextCombo);

  const nextState: GameState = {
    ...state,
    version: 1,
    xp: nextXp,
    level: nextRank.level,
    streakDays,
    lastActiveDate: xpAwarded > 0 || normalizedEvent ? today : state.lastActiveDate,
    questDate: today,
    dailyQuests: nextQuests,
    combo: nextCombo,
    bestCombo: nextBestCombo,
    stats: nextStats,
  };

  saveGameState(nextState);

  return {
    state: nextState,
    xpAwarded,
    previousLevel: previousRank.level,
    newLevel: nextRank.level,
    leveledUp: nextRank.level > previousRank.level,
    rank: nextRank,
  };
}

export function claimQuest(state: GameState, questId: string): ClaimQuestResult {
  const today = getLocalDateKey();
  const previousRank = getRankInfo(state.xp);

  const activeQuests =
    state.questDate === today
      ? state.dailyQuests.map((q) => ({ ...q }))
      : createFreshDailyQuests();

  const targetQuest = activeQuests.find((q) => q.id === questId);
  if (!targetQuest || targetQuest.claimed || targetQuest.progress < targetQuest.target) {
    const unchanged: GameState =
      state.questDate === today
        ? state
        : {
            ...state,
            questDate: today,
            dailyQuests: activeQuests,
          };
    return {
      state: unchanged,
      claimed: false,
      xpAwarded: 0,
      previousLevel: previousRank.level,
      newLevel: previousRank.level,
      leveledUp: false,
      rank: previousRank,
    };
  }

  const xpAwarded = targetQuest.rewardXp;
  const nextXp = state.xp + xpAwarded;
  const nextRank = getRankInfo(nextXp);
  const yesterday = getPreviousDateKey();

  let streakDays = state.streakDays;
  if (state.lastActiveDate === today) {
    streakDays = Math.max(1, streakDays);
  } else if (state.lastActiveDate === yesterday) {
    streakDays = Math.max(1, streakDays) + 1;
  } else {
    streakDays = 1;
  }

  const updatedQuests = activeQuests.map((q) =>
    q.id === questId ? { ...q, claimed: true } : q,
  );

  const nextState: GameState = {
    ...state,
    version: 1,
    xp: nextXp,
    level: nextRank.level,
    streakDays,
    lastActiveDate: today,
    questDate: today,
    dailyQuests: updatedQuests,
    stats: {
      ...state.stats,
      questsClaimed: state.stats.questsClaimed + 1,
    },
  };

  saveGameState(nextState);

  return {
    state: nextState,
    claimed: true,
    xpAwarded,
    previousLevel: previousRank.level,
    newLevel: nextRank.level,
    leveledUp: nextRank.level > previousRank.level,
    rank: nextRank,
  };
}
