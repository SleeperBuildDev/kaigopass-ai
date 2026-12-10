import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Crown,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  LEADERBOARD_SECTOR_LABELS,
  type LeaderboardEntry,
  type LeaderboardSector,
} from '../openworld/leaderboardSeed';
import { getOutfitById } from '../openworld/cosmeticsCatalog';
import { playClick } from '../lib/gameAudio';

export interface SkyLeaderboardModalProps {
  lang: 'my' | 'en';
  entries: readonly LeaderboardEntry[];
  top3: readonly [LeaderboardEntry, LeaderboardEntry, LeaderboardEntry];
  myRank: number;
  loading?: boolean;
  onRefresh?: () => void;
  onClose: () => void;
}

type SectorFilter = 'all' | LeaderboardSector;

export const SkyLeaderboardModal: React.FC<SkyLeaderboardModalProps> = ({
  lang,
  entries,
  top3,
  myRank,
  loading = false,
  onRefresh,
  onClose,
}) => {
  const isMy = lang === 'my';
  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<SectorFilter>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const selfEntry = useMemo(
    () => entries.find((e) => e.isSelf) ?? entries[Math.max(0, myRank - 1)] ?? null,
    [entries, myRank],
  );

  const nextAboveEntry = useMemo(() => {
    if (!selfEntry || myRank <= 1) return null;
    return entries[myRank - 2] ?? null;
  }, [entries, myRank, selfEntry]);

  const xpToOvertake = useMemo(() => {
    if (!selfEntry || !nextAboveEntry) return 0;
    return Math.max(1, nextAboveEntry.xp - selfEntry.xp + 1);
  }, [selfEntry, nextAboveEntry]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (sectorFilter !== 'all' && entry.sector !== sectorFilter) return false;
      if (!q) return true;
      const rankStr = `#${entry.rank ?? ''}`;
      return (
        entry.name.toLowerCase().includes(q) ||
        rankStr.includes(q) ||
        String(entry.rank ?? '').includes(q)
      );
    });
  }, [entries, query, sectorFilter]);

  const podiumSlots = [
    { entry: top3[1], place: 2 as const, heightCls: 'min-h-[112px]', borderHex: '#CBD5E1', badgeBg: '#CBD5E1', badgeText: '#111827' },
    { entry: top3[0], place: 1 as const, heightCls: 'min-h-[132px]', borderHex: '#F0B44C', badgeBg: '#F0B44C', badgeText: '#1A1305' },
    { entry: top3[2], place: 3 as const, heightCls: 'min-h-[104px]', borderHex: '#D97742', badgeBg: '#D97742', badgeText: '#1C0E05' },
  ];

  return (
    <div
      data-testid="sky-leaderboard-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/76 sm:backdrop-blur-sm p-2 sm:p-4 safe-bottom no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="feedback-drawer-enter w-full max-w-xl max-h-[90vh] rounded-[26px] bg-[#161923]/98 border-2 border-[#F0B44C]/40 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#F0B44C]/18 border border-[#F0B44C]/45 text-[#F0B44C] flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <h3 className={`text-base font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
                {isMy ? 'ကျိုတို ထိပ်တန်းစာရင်း မျှော်စင်' : 'Kyoto Sky-High Leaderboard'}
              </h3>
              <p className="text-[11px] font-latin text-[#A1A6B4]">
                {entries.length} {isMy ? 'ဦး ယှဉ်ပြိုင်နေသည် — SSW EXP နှင့် 1v1 အဆင့်' : 'SSW Trainees Ranked by Live EXP & Duels'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onRefresh();
                }}
                disabled={loading}
                aria-label="Refresh leaderboard"
                className="w-8 h-8 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#F0B44C] flex items-center justify-center cursor-pointer transition"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={2.3} />
              </button>
            )}
            <button
              type="button"
              data-testid="leaderboard-close-btn"
              onClick={() => {
                playClick();
                onClose();
              }}
              aria-label="Close leaderboard"
              className="w-8 h-8 rounded-full bg-[#242836] text-[#A1A6B4] hover:text-[#F5F2EC] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Hero Top-3 Crown Podium */}
        <div className="px-4 pt-3 pb-2.5 bg-gradient-to-b from-[#1D2132] to-[#161923] border-b border-white/8 shrink-0">
          <div className="grid grid-cols-3 gap-2 items-end">
            {podiumSlots.map(({ entry, place, heightCls, borderHex, badgeBg, badgeText }) => {
              const outfit = getOutfitById(entry.outfitId);
              return (
                <div
                  key={`${place}-${entry.id}`}
                  data-testid={`leaderboard-podium-${place}`}
                  className={`rounded-2xl bg-[#11141D]/92 border-2 p-2.5 flex flex-col items-center justify-between text-center ${heightCls}`}
                  style={{ borderColor: `${borderHex}AA` }}
                >
                  <div className="flex items-center gap-1">
                    {place === 1 && <Crown className="w-3.5 h-3.5 text-[#F0B44C]" strokeWidth={2.5} />}
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-extrabold font-latin"
                      style={{ backgroundColor: badgeBg, color: badgeText }}
                    >
                      #{place}
                    </span>
                  </div>

                  {/* Outfit Palette Avatar Emblem */}
                  <div
                    className="w-9 h-9 rounded-xl my-1 border-2 flex items-center justify-center shadow-md"
                    style={{
                      backgroundColor: outfit.palette.topHex,
                      borderColor: borderHex,
                    }}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: outfit.palette.topAccentHex }}
                    />
                  </div>

                  <div className="w-full min-w-0">
                    <div className="text-[11px] font-bold text-[#F5F2EC] truncate">{entry.name}</div>
                    <div className="text-[10px] font-extrabold font-latin text-[#F0B44C]">
                      {entry.xp.toLocaleString()} XP
                    </div>
                    <div className="text-[9px] font-latin text-[#A1A6B4]">
                      LV {entry.level} | {entry.duelWins}W
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pinned Sticky Your Live Rank Card */}
        {selfEntry && (
          <div
            data-testid="leaderboard-my-rank"
            className="mx-4 mt-3 rounded-2xl bg-[#132A23] border border-[#28C295]/55 px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0 shadow-md"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="px-2.5 py-1 rounded-xl bg-[#28C295] text-[#071C15] text-xs font-extrabold font-latin shrink-0">
                #{myRank}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-bold text-[#F5F2EC] truncate ${isMy ? 'font-my-heading' : ''}`}>
                    {selfEntry.name} ({isMy ? 'သင်' : 'You'})
                  </span>
                  <span className="text-[10px] font-bold font-latin text-[#6EE7C8]">
                    LV {selfEntry.level}
                  </span>
                </div>
                <p className={`text-[11px] text-[#B8EBD9] truncate ${isMy ? 'font-my-body' : ''}`}>
                  {nextAboveEntry
                    ? isMy
                      ? `#${myRank - 1} ${nextAboveEntry.name} ကို ကျော်တက်ရန် +${xpToOvertake.toLocaleString()} XP လိုသည်`
                      : `+${xpToOvertake.toLocaleString()} XP needed to pass #${myRank - 1} ${nextAboveEntry.name}`
                    : isMy
                      ? 'ကျိုတို ထိပ်တန်း #1 နေရာတွင် ရှိနေပါသည်!'
                      : 'You hold the #1 Kyoto Crown!'}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-extrabold font-latin text-[#F0B44C]">
                {selfEntry.xp.toLocaleString()} XP
              </div>
              <div className="text-[10px] font-latin text-[#6EE7C8] inline-flex items-center gap-0.5">
                <Swords className="w-3 h-3" strokeWidth={2.3} />
                {selfEntry.duelWins}W
              </div>
            </div>
          </div>
        )}

        {/* Search + Sector Filter */}
        <div className="px-4 pt-3 pb-2 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6E7485] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={2.2} />
            <input
              type="text"
              data-testid="leaderboard-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isMy ? 'ကစားသူအမည် သို့မဟုတ် #အဆင့် ရှာရန်...' : 'Search 112+ trainees by name or #rank...'}
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#0D0F14] border border-white/10 text-xs text-[#F5F2EC] placeholder-[#6E7485] focus:outline-none focus:border-[#F0B44C]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: isMy ? `အားလုံး (${entries.length})` : `All (${entries.length})` },
                { id: 'kaigo', label: isMy ? LEADERBOARD_SECTOR_LABELS.kaigo.my : LEADERBOARD_SECTOR_LABELS.kaigo.en },
                { id: 'food', label: isMy ? LEADERBOARD_SECTOR_LABELS.food.my : LEADERBOARD_SECTOR_LABELS.food.en },
                { id: 'mfg', label: isMy ? LEADERBOARD_SECTOR_LABELS.mfg.my : LEADERBOARD_SECTOR_LABELS.mfg.en },
                { id: 'jft', label: LEADERBOARD_SECTOR_LABELS.jft.en },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  playClick();
                  setSectorFilter(s.id);
                }}
                className={`h-7 px-2.5 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer transition ${
                  sectorFilter === s.id
                    ? 'bg-[#F0B44C] text-[#1A1305]'
                    : 'bg-[#222634] text-[#A1A6B4] hover:text-[#F5F2EC]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Full 112+ Ranked List */}
        <div data-testid="leaderboard-list" className="flex-1 overflow-y-auto px-4 pb-4 space-y-1.5">
          {filteredEntries.map((entry) => {
            const rank = entry.rank ?? 0;
            const outfit = getOutfitById(entry.outfitId);
            const sec = LEADERBOARD_SECTOR_LABELS[entry.sector];
            return (
              <div
                key={entry.id}
                data-self={entry.isSelf ? 'true' : 'false'}
                className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 border transition ${
                  entry.isSelf
                    ? 'bg-[#132A23]/95 border-[#28C295]/70'
                    : rank <= 3
                      ? 'bg-[#202330] border-[#F0B44C]/30'
                      : 'bg-[#11141C] border-white/6'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 text-center text-xs font-extrabold font-latin shrink-0 ${
                      rank === 1
                        ? 'text-[#F0B44C]'
                        : rank === 2
                          ? 'text-[#CBD5E1]'
                          : rank === 3
                            ? 'text-[#D97742]'
                            : 'text-[#8F96A8]'
                    }`}
                  >
                    #{rank}
                  </span>
                  <span
                    className="w-3.5 h-3.5 rounded-md shrink-0 border border-white/25"
                    style={{ backgroundColor: outfit.palette.topHex }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#F5F2EC] truncate">{entry.name}</span>
                      {entry.isSelf && (
                        <span className="px-1.5 py-0.2 rounded bg-[#28C295] text-[#071C15] text-[9px] font-extrabold font-latin shrink-0">
                          YOU
                        </span>
                      )}
                      {entry.isPro && (
                        <span className="px-1 py-0.2 rounded bg-[#F0B44C]/20 text-[#F0B44C] text-[9px] font-extrabold font-latin shrink-0">
                          PRO
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-[#8F96A8] font-latin">
                      <span style={{ color: sec.colorHex }}>{isMy ? sec.my : sec.en}</span>
                      <span>|</span>
                      <span>LV {entry.level}</span>
                      <span>|</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Award className="w-2.5 h-2.5" strokeWidth={2.3} />
                        {entry.duelWins}W
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs font-extrabold font-latin text-[#F0B44C] inline-flex items-center gap-1">
                    {rank <= 10 && <Sparkles className="w-3 h-3 text-[#F0B44C]" strokeWidth={2.3} />}
                    {entry.xp.toLocaleString()} XP
                  </div>
                </div>
              </div>
            );
          })}

          {filteredEntries.length === 0 && (
            <div className="py-8 text-center text-xs text-[#8F96A8]">
              {isMy ? 'ရှာဖွေထားသော ကစားသူ မတွေ့ပါ' : 'No matching trainees found'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SkyLeaderboardModal;
