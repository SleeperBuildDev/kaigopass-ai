// KaigoPass AI — Deterministic 112-Player Kyoto SSW Leaderboard Seed & Merger
// Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode.

export type LeaderboardSector = 'kaigo' | 'food' | 'mfg' | 'jft';

export interface LeaderboardEntry {
  id: string;
  name: string;
  xp: number;
  level: number;
  sector: LeaderboardSector;
  duelWins: number;
  outfitId: string;
  isPro: boolean;
  isSeeded?: boolean;
  isSelf?: boolean;
  rank?: number;
}

export interface RealLeaderboardInput {
  id?: string;
  public_id?: string;
  phone?: string;
  name: string;
  xp: number;
  level?: number;
  sector?: string;
  duelWins?: number;
  duel_wins?: number;
  outfitId?: string;
  equipped_outfit?: string;
  isPro?: boolean;
  is_pro?: boolean;
}

export interface LeaderboardMergeResult {
  entries: LeaderboardEntry[];
  myRank: number;
  top3: [LeaderboardEntry, LeaderboardEntry, LeaderboardEntry];
}

export function computeLeaderboardLevel(xpInput: number): number {
  const xp = Math.max(0, Math.floor(Number.isFinite(xpInput) ? xpInput : 0));
  return Math.max(1, Math.min(60, Math.floor(1 + Math.pow(xp / 260, 0.85))));
}

export function normalizeLeaderboardSector(raw?: string): LeaderboardSector {
  const s = String(raw || '').toLowerCase();
  if (s.includes('food_mfg') || s === 'mfg' || s.includes('factory')) return 'mfg';
  if (s.includes('food')) return 'food';
  if (s.includes('jft') || s.includes('hosp')) return 'jft';
  return 'kaigo';
}

export const LEADERBOARD_SECTOR_LABELS: Readonly<
  Record<LeaderboardSector, { en: string; my: string; colorHex: string }>
> = {
  kaigo: { en: 'Kaigo Care', my: 'ကဲဂို သူနာပြု', colorHex: '#4FA8D8' },
  food: { en: 'Food Service', my: 'စားသောက်ဆိုင်', colorHex: '#FF7058' },
  mfg: { en: 'Food Mfg', my: 'စက်ရုံထုတ်လုပ်', colorHex: '#EAB354' },
  jft: { en: 'JFT-Basic', my: 'JFT-Basic', colorHex: '#28C295' },
};

// 112 distinct, authentic Myanmar-Japan SSW trainee names (deterministic order)
const SEEDED_NAMES: readonly string[] = [
  'Ko Kyaw Min',
  'Ma Su Myat',
  'Htet Naing',
  'Thura Aung',
  'Phyo Wai',
  'Ei Mon',
  'Zin Mar',
  'Min Khant',
  'Yuki Trainee',
  'Aung Ko Ko',
  'May Thu Zar',
  'Nyi Nyi Lin',
  'Khin Myat Noe',
  'Wai Yan Phyo',
  'Hnin Wai Lwin',
  'Kaung Htet',
  'Su Latt',
  'Zayar Linn',
  'Pwint Phyu',
  'Naing Lin Tun',
  'Moe Set',
  'Chit Su Wai',
  'Pyae Phyo Aung',
  'Hsu Myat Noe',
  'Ye Yint Aung',
  'Thandar Hlaing',
  'Soe Moe Kyaw',
  'Nandar Win',
  'Myo Min Htet',
  'Aye Chan Moe',
  'Lin Htet Aung',
  'Kyi Phyu Shin',
  'Hein Htet Soe',
  'Yoon Wadi',
  'Kyaw Zin Htet',
  'May Myat Mon',
  'Hlaing Bwar',
  'Shwe Sin',
  'Tun Tun Win',
  'Ei Phyu Sin',
  'Khant Nyar',
  'Thinzar Aung',
  'Pyae Sone',
  'Wut Hmone',
  'Saw Yan Naing',
  'Myat Thu',
  'Htet Wai Yan',
  'Nway Oo',
  'Nay Chi Oo',
  'Aung Myo Thant',
  'Khin Sabai',
  'Thant Zin Oo',
  'Mya Thidar',
  'Zaw Myo Htet',
  'Su Pyae Sone',
  'Paing Takhon',
  'Hnin Nandar',
  'Kaung Myat',
  'Yamin Thu',
  'Win Htut',
  'May Zin',
  'Kyaw Swar',
  'Chaw Su',
  'Sithu Aung',
  'Pan Ei Phyu',
  'Min Thant',
  'Htet Htet Oo',
  'Arkar Min',
  'Thiri Shwe',
  'Banyar Oo',
  'Khin Yadanar',
  'Lwin Moe',
  'Eaint Chit',
  'Nyein Chan',
  'Phoo Pwint',
  'Chan Myae',
  'Zin Ko Ko',
  'Sandar Lin',
  'Htoo Aung',
  'May Thazin',
  'Yan Naing Soe',
  'Khin Marlar',
  'Thaw Zin',
  'Wai Wai Hnin',
  'Myint Myat',
  'Shoon Lae',
  'Ko Sai',
  'Nang Kham',
  'Maung Maung',
  'Hsu Yee Mon',
  'Aung Thu',
  'Kyi Thar',
  'Min Thu',
  'Soe Sandar',
  'Kyaw Gyi',
  'Yadanar Moe',
  'Htet Aung',
  'May Oo',
  'Zin Min',
  'Phyu Sin',
  'Ko Hein',
  'Su Nandar',
  'Naing Win',
  'Ei Thandar',
  'Tun Lin',
  'Khin Hsu',
  'Win Naing',
  'Myo Thida',
  'Kyaw Lwin',
  'Hnin Ei',
  'Aung Zin',
  'Ma Phyo',
];

const SECTORS: readonly LeaderboardSector[] = ['kaigo', 'food', 'mfg', 'jft'];

const TOP_OUTFITS: readonly string[] = [
  'sakura_shogun',
  'celestial_kitsune',
  'cyber_neon_ramen',
  'mochi_vip_suit',
  'golden_sensei',
];

const MID_OUTFITS: readonly string[] = [
  'ramen_happi',
  'kaigo_scrubs',
  'sakura_yukata',
  'konbini_clerk',
  'golden_sensei',
];

const STARTER_OUTFITS: readonly string[] = [
  'myanmar_longyi',
  'kyoto_student',
  'starter_trainee',
];

// Deterministic PRNG (Mulberry32) so rankings & stats never flicker across renders
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSeededLeaderboard(): readonly LeaderboardEntry[] {
  const rng = mulberry32(20260711);
  const count = SEEDED_NAMES.length; // 112
  const maxXp = 18450;
  const minXp = 380;
  const list: LeaderboardEntry[] = [];

  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1); // 0 at #1, 1 at #112
    // Steep top-end power curve blended with gentle tail slope so every rank is strictly monotonic
    const blend = 0.86 * Math.pow(1 - t, 2.35) + 0.14 * (1 - t);
    const rawCurve = minXp + (maxXp - minXp) * blend;
    const jitter = i === 0 || i === count - 1 ? 0 : Math.round((rng() - 0.5) * 30);
    let xp = Math.round((rawCurve + jitter) / 10) * 10;

    if (i === 0) {
      xp = maxXp;
    } else if (i === count - 1) {
      xp = minXp;
    } else {
      const floorForRank = minXp + (count - 1 - i) * 10;
      const ceilForRank = list[i - 1].xp - 10;
      xp = Math.max(floorForRank, Math.min(ceilForRank, xp));
    }

    const level = i === 0 ? 38 : i === count - 1 ? 2 : computeLeaderboardLevel(xp);

    // Weighted SSW sector distribution (Kaigo 44%, Food 24%, JFT 20%, Mfg 12%)
    const rSec = rng();
    const sector: LeaderboardSector =
      i === 0
        ? 'kaigo'
        : rSec < 0.44
          ? 'kaigo'
          : rSec < 0.68
            ? 'food'
            : rSec < 0.88
              ? 'jft'
              : SECTORS[2];

    const baseWins = Math.round(Math.pow(1 - t, 1.9) * 82 + rng() * 6);
    const duelWins = i === 0 ? 88 : Math.max(0, baseWins);

    const isPro = i < 14 ? true : i < 42 ? rng() < 0.52 : rng() < 0.14;

    let outfitId: string;
    if (i === 0) {
      outfitId = 'sakura_shogun';
    } else if (i < 5) {
      outfitId = TOP_OUTFITS[i];
    } else if (i < 16) {
      outfitId = TOP_OUTFITS[Math.floor(rng() * TOP_OUTFITS.length)];
    } else if (i < 58) {
      outfitId = MID_OUTFITS[Math.floor(rng() * MID_OUTFITS.length)];
    } else {
      outfitId = STARTER_OUTFITS[Math.floor(rng() * STARTER_OUTFITS.length)];
    }

    list.push({
      id: `seed_${String(i + 1).padStart(3, '0')}`,
      name: SEEDED_NAMES[i],
      xp,
      level,
      sector,
      duelWins,
      outfitId,
      isPro,
      isSeeded: true,
      rank: i + 1,
    });
  }

  return list;
}

export const SEEDED_LEADERBOARD_PLAYERS: readonly LeaderboardEntry[] = buildSeededLeaderboard();

function normalizeIdentityKey(idOrPhone: string): string {
  const digits = String(idOrPhone || '').replace(/[^0-9]/g, '');
  if (digits.length >= 7) return `phone:${digits}`;
  return `id:${String(idOrPhone || '').trim().toLowerCase()}`;
}

function toLeaderboardEntry(input: RealLeaderboardInput, isSelf = false): LeaderboardEntry {
  const xp = Math.max(0, Math.round(Number(input.xp || 0)));
  const id = String(input.public_id || input.id || input.phone || (isSelf ? 'self_local' : 'anon'));
  return {
    id,
    name: String(input.name || 'Kyoto Trainee').trim() || 'Kyoto Trainee',
    xp,
    level: input.level && input.level > 0 ? Math.round(input.level) : computeLeaderboardLevel(xp),
    sector: normalizeLeaderboardSector(input.sector),
    duelWins: Math.max(0, Math.round(Number(input.duelWins ?? input.duel_wins ?? 0))),
    outfitId: String(input.outfitId || input.equipped_outfit || 'starter_trainee'),
    isPro: Boolean(input.isPro ?? input.is_pro ?? false),
    isSeeded: false,
    isSelf,
  };
}

export function mergeLeaderboard(
  seeded: readonly LeaderboardEntry[],
  realD1Entries: readonly RealLeaderboardInput[] = [],
  currentPlayer?: RealLeaderboardInput | null,
): LeaderboardMergeResult {
  const byKey = new Map<string, LeaderboardEntry>();

  for (const s of seeded) {
    const key = normalizeIdentityKey(s.id);
    byKey.set(key, { ...s, isSeeded: true, isSelf: false });
  }

  for (const r of realD1Entries) {
    if (!r || (!r.id && !r.public_id && !r.phone)) continue;
    const entry = toLeaderboardEntry(r, false);
    const key = normalizeIdentityKey(r.public_id || r.phone || r.id || entry.id);
    const prev = byKey.get(key);
    if (!prev || entry.xp >= prev.xp) {
      byKey.set(key, entry);
    }
  }

  if (currentPlayer) {
    const selfEntry = toLeaderboardEntry(currentPlayer, true);
    const candidateKeys = [
      currentPlayer.public_id ? normalizeIdentityKey(currentPlayer.public_id) : '',
      currentPlayer.phone ? normalizeIdentityKey(currentPlayer.phone) : '',
      currentPlayer.id ? normalizeIdentityKey(currentPlayer.id) : '',
    ].filter(Boolean);

    let matchedKey = candidateKeys.find((k) => byKey.has(k)) || '';
    // Fallback: deduplicate against real D1 row if caller passed phone while D1 returned public_id
    if (!matchedKey) {
      const selfNameLower = selfEntry.name.toLowerCase();
      for (const [k, existing] of byKey.entries()) {
        if (!existing.isSeeded && existing.name.toLowerCase() === selfNameLower && existing.sector === selfEntry.sector) {
          matchedKey = k;
          break;
        }
      }
    }

    const finalKey = matchedKey || candidateKeys[0] || normalizeIdentityKey(selfEntry.id);
    const existing = byKey.get(finalKey);
    if (existing) {
      const mergedXp = Math.max(existing.xp, selfEntry.xp);
      byKey.set(finalKey, {
        ...existing,
        ...selfEntry,
        xp: mergedXp,
        level: Math.max(existing.level, selfEntry.level, computeLeaderboardLevel(mergedXp)),
        duelWins: Math.max(existing.duelWins, selfEntry.duelWins),
        isPro: existing.isPro || selfEntry.isPro,
        isSelf: true,
        isSeeded: false,
      });
    } else {
      byKey.set(finalKey, selfEntry);
    }
  }

  const sorted = Array.from(byKey.values()).sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp;
    if (b.duelWins !== a.duelWins) return b.duelWins - a.duelWins;
    if (a.isSelf && !b.isSelf) return -1;
    if (b.isSelf && !a.isSelf) return 1;
    return a.id.localeCompare(b.id);
  });

  let myRank = sorted.length;
  const entries = sorted.map((entry, idx) => {
    const rank = idx + 1;
    if (entry.isSelf) myRank = rank;
    return { ...entry, rank };
  });

  const fallbackTop = SEEDED_LEADERBOARD_PLAYERS;
  const top3: [LeaderboardEntry, LeaderboardEntry, LeaderboardEntry] = [
    entries[0] ?? fallbackTop[0],
    entries[1] ?? fallbackTop[1],
    entries[2] ?? fallbackTop[2],
  ];

  return { entries, myRank, top3 };
}
