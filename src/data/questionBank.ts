import { KAIGO_QUESTIONS, type SSWQuestion } from './questionsKaigo';
import { SECTOR_QUESTIONS } from './questionsSectors';

export const TOTAL_BATCHES = 10;
export const EXPECTED_TOTAL_QUESTIONS = 1305;

export interface BatchMeta {
  batch: number;
  title_my: string;
  title_en: string;
  level_my: string;
  level_en: string;
  isFree: boolean;
}

export const BATCH_META: readonly BatchMeta[] = [
  { batch: 1, title_my: 'အသုတ် ၁', title_en: 'Batch 1', level_my: 'အခြေခံ စတင်လေ့ကျင့်မှု', level_en: 'Core Foundation', isFree: true },
  { batch: 2, title_my: 'အသုတ် ၂', title_en: 'Batch 2', level_my: 'လုပ်ငန်းခွင် အခြေခံစည်းကမ်း', level_en: 'Workplace Essentials', isFree: false },
  { batch: 3, title_my: 'အသုတ် ၃', title_en: 'Batch 3', level_my: 'အဖြစ်များသော စာမေးပွဲမေးခွန်းများ', level_en: 'High-Frequency Exam Drill', isFree: false },
  { batch: 4, title_my: 'အသုတ် ၄', title_en: 'Batch 4', level_my: 'လက်တွေ့ အခြေအနေတုံ့ပြန်မှု', level_en: 'Applied Case Scenarios', isFree: false },
  { batch: 5, title_my: 'အသုတ် ၅', title_en: 'Batch 5', level_my: 'ဘေးကင်းရေးနှင့် ကျန်းမာရေးစံ', level_en: 'Safety & Hygiene Standards', isFree: false },
  { batch: 6, title_my: 'အသုတ် ၆', title_en: 'Batch 6', level_my: 'ဂျပန်ဝေါဟာရနှင့် ဆက်သွယ်ရေး', level_en: 'Japanese Terms & Handover', isFree: false },
  { batch: 7, title_my: 'အသုတ် ၇', title_en: 'Batch 7', level_my: 'အဆင့်မြင့် ပြဿနာဖြေရှင်းမှု', level_en: 'Advanced Problem Solving', isFree: false },
  { batch: 8, title_my: 'အသုတ် ၈', title_en: 'Batch 8', level_my: 'အမှတ်ပြည့် လေ့ကျင့်ခန်း (က)', level_en: 'Mastery Mock Set A', isFree: false },
  { batch: 9, title_my: 'အသုတ် ၉', title_en: 'Batch 9', level_my: 'အမှတ်ပြည့် လေ့ကျင့်ခန်း (ခ)', level_en: 'Mastery Mock Set B', isFree: false },
  { batch: 10, title_my: 'အသုတ် ၁၀', title_en: 'Batch 10', level_my: 'Prometric နောက်ဆုံးအကြိုစမ်းသပ်မှု', level_en: 'Final Prometric Readiness', isFree: false },
];

export const CORE_QUESTIONS: SSWQuestion[] = [...KAIGO_QUESTIONS, ...SECTOR_QUESTIONS].map((q) => ({
  ...q,
  batch: q.batch ?? 1,
}));

export type TrackFilter = 'all' | SSWQuestion['sector'];

export interface BatchRecord {
  bestPct: number;
  attempts: number;
  completedAt: string;
}

const BATCH_PROGRESS_KEY = 'kaigopass_batch_progress_v1';

export function loadBatchProgress(): Record<string, BatchRecord> {
  try {
    const raw = localStorage.getItem(BATCH_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BatchRecord>) : {};
  } catch {
    return {};
  }
}

export function batchProgressKey(sector: TrackFilter, batch: number): string {
  return `${sector}::b${batch}`;
}

export function saveBatchResult(sector: TrackFilter, batch: number, pct: number): Record<string, BatchRecord> {
  const prev = loadBatchProgress();
  const key = batchProgressKey(sector, batch);
  const existing = prev[key];
  const next: Record<string, BatchRecord> = {
    ...prev,
    [key]: {
      bestPct: Math.max(existing?.bestPct ?? 0, Math.round(pct)),
      attempts: (existing?.attempts ?? 0) + 1,
      completedAt: new Date().toISOString().slice(0, 10),
    },
  };
  try {
    localStorage.setItem(BATCH_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function countCompletedBatches(progress: Record<string, BatchRecord>, sector: TrackFilter): number {
  let count = 0;
  for (let b = 1; b <= TOTAL_BATCHES; b += 1) {
    if (progress[batchProgressKey(sector, b)]) count += 1;
  }
  return count;
}

export function getBatchQuestions(
  allQuestions: SSWQuestion[],
  sector: TrackFilter,
  batch: number,
): SSWQuestion[] {
  const inSector = sector === 'all' ? allQuestions : allQuestions.filter((q) => q.sector === sector);
  const exact = inSector.filter((q) => (q.batch ?? 1) === batch);
  if (exact.length > 0) return exact;
  // Graceful fallback if full bank JSON is still loading
  return inSector;
}

let cachedFullBank: SSWQuestion[] | null = null;
let inflightLoad: Promise<SSWQuestion[]> | null = null;

export async function loadFullQuestionBank(): Promise<SSWQuestion[]> {
  if (cachedFullBank) return cachedFullBank;
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    try {
      const res = await fetch('./data/question-bank-full.json', { cache: 'force-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const expanded = (await res.json()) as SSWQuestion[];
      const seen = new Set(CORE_QUESTIONS.map((q) => q.id));
      const merged: SSWQuestion[] = [...CORE_QUESTIONS];
      for (const item of expanded) {
        if (item && item.id && !seen.has(item.id) && Array.isArray(item.options) && item.options.length === 4) {
          seen.add(item.id);
          merged.push({ ...item, batch: item.batch ?? 2 });
        }
      }
      cachedFullBank = merged;
      return merged;
    } catch {
      return CORE_QUESTIONS;
    } finally {
      inflightLoad = null;
    }
  })();

  return inflightLoad;
}
