// KaigoPass AI — Production Cloudflare Worker API Client + Offline Cache Layer

export const API_BASE = 'https://kaigopass-api.writermaya.workers.dev';

export type TrackCode =
  | 'ssw_pro'
  | 'jlpt_n5'
  | 'jlpt_n4'
  | 'jlpt_n3'
  | 'jlpt_n2'
  | 'jlpt_n1'
  | 'all_access';

export type JlptTrackCode = 'jlpt_n5' | 'jlpt_n4' | 'jlpt_n3' | 'jlpt_n2' | 'jlpt_n1';
export type JlptLevelCode = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface SubscriptionEntry {
  active: boolean;
  expires_at: string | null;
}

export type StudentSubscriptionsMap = Record<string, SubscriptionEntry>;

export const TRACK_CODES: readonly TrackCode[] = [
  'ssw_pro',
  'jlpt_n5',
  'jlpt_n4',
  'jlpt_n3',
  'jlpt_n2',
  'jlpt_n1',
  'all_access',
] as const;

export interface AppSettings {
  brand_name: string;
  kpay_phone: string;
  kpay_name: string;
  kpay_qr_image: string;
  price_monthly_mmk: string;
  price_exam60_mmk: string;
  price_diaspora_mmk: string;
  price_school_mmk: string;
  price_jlpt_n5_30_mmk?: string;
  price_jlpt_n5_90_mmk?: string;
  price_jlpt_n4_30_mmk?: string;
  price_jlpt_n4_90_mmk?: string;
  price_jlpt_n3_30_mmk?: string;
  price_jlpt_n3_120_mmk?: string;
  price_jlpt_n2_30_mmk?: string;
  price_jlpt_n2_120_mmk?: string;
  price_jlpt_n1_30_mmk?: string;
  price_jlpt_n1_150_mmk?: string;
  price_all_access_30_mmk?: string;
  price_all_access_90_mmk?: string;
  support_telegram: string;
  support_facebook: string;
  support_viber: string;
  announcement_my: string;
  announcement_en: string;
  has_gemini_key?: boolean;
  gemini_api_key?: string;
}

export interface StudentProfile {
  phone: string;
  public_id?: string;
  name: string;
  sector: string;
  plan: string;
  is_pro: boolean;
  plan_expires_at: string | null;
  subscriptions?: StudentSubscriptionsMap;
  total_exams: number;
  best_score: number;
  streak_days: number;
  gems?: number;
  coins?: number;
  xp?: number;
  duel_wins?: number;
  equipped_outfit?: string;
  owned_outfits?: string[];
  owned_emotes?: string[];
  created_at: string;
  last_active_at: string;
}

export interface LeaderboardApiRow {
  id: string;
  name: string;
  sector: string;
  xp: number;
  duel_wins: number;
  equipped_outfit: string;
  is_pro: boolean;
}

export interface PaymentRecord {
  order_code: string;
  student_phone?: string;
  student_name?: string;
  plan_id: string;
  amount_mmk: number;
  kpay_tx_id: string;
  sender_name: string;
  slip_image?: string;
  is_duplicate_tx?: number;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string;
  created_at: string;
  reviewed_at?: string | null;
}

export interface ExamAttemptRecord {
  id?: number;
  sector: string;
  mode: string;
  score_pct: number;
  correct_count: number;
  total_count: number;
  passed: number;
  breakdown_json?: string;
  created_at: string;
}

export interface CouponRecord {
  code: string;
  plan_id: string;
  duration_days: number;
  max_uses: number;
  used_count: number;
  label: string;
  active: number;
  created_at: string;
}

export interface KeigoGradeResult {
  score: number;
  level: string;
  politeness_my: string;
  matched_markers: string[];
  missing_markers: string[];
  tip_my: string;
  graded_by: string;
}

export interface JlptWritingGradePayload {
  level: JlptLevelCode;
  task_type: string;
  prompt_my: string;
  prompt_ja: string;
  model_answer_ja: string;
  required_patterns: string[];
  user_text_ja: string;
  phone?: string;
}

export interface JlptWritingGradeResult {
  score: number;
  passed: boolean;
  grammar_score: number;
  naturalness_score: number;
  politeness_score: number;
  feedback_my: string;
  feedback_en: string;
  corrected_ja: string;
  key_fix_my: string;
  graded_by: string;
}

export interface SenseiChatHistoryItem {
  role: 'sensei' | 'user' | 'npc' | 'assistant';
  text_ja: string;
  text_my?: string;
}

export interface SenseiChatTurnPayload {
  level: JlptLevelCode;
  industry: string;
  scenario_title: string;
  role_persona: string;
  history: SenseiChatHistoryItem[];
  user_text_ja: string;
  turn_index: number;
  expected_markers?: string[];
  model_reply_ja?: string;
  phone?: string;
}

export interface SenseiChatTurnResult {
  reply_ja: string;
  reply_reading: string;
  reply_my: string;
  coaching_my: string;
  score: number;
  passed_turn: boolean;
  next_hint_my: string;
  graded_by: string;
}

export const FALLBACK_SETTINGS: AppSettings = {
  brand_name: 'KaigoPass AI',
  kpay_phone: '09-790-000-000',
  kpay_name: 'KaigoPass Myanmar',
  kpay_qr_image: '',
  price_monthly_mmk: '45000',
  price_exam60_mmk: '95000',
  price_diaspora_mmk: '180000',
  price_school_mmk: '600000',
  price_jlpt_n5_30_mmk: '15000',
  price_jlpt_n5_90_mmk: '39000',
  price_jlpt_n4_30_mmk: '20000',
  price_jlpt_n4_90_mmk: '55000',
  price_jlpt_n3_30_mmk: '29000',
  price_jlpt_n3_120_mmk: '79000',
  price_jlpt_n2_30_mmk: '39000',
  price_jlpt_n2_120_mmk: '109000',
  price_jlpt_n1_30_mmk: '49000',
  price_jlpt_n1_150_mmk: '139000',
  price_all_access_30_mmk: '69000',
  price_all_access_90_mmk: '180000',
  support_telegram: 'https://t.me/kaigopassmm',
  support_facebook: 'https://www.facebook.com',
  support_viber: '09-790-000-000',
  announcement_my: '2026 ဂျပန် SSW (Kaigo / Food / JFT) စာမေးပွဲအတွက် ၁၅ မိနစ် အခမဲ့ Diagnostic စစ်ဆေးပြီး မိမိ၏ အောင်မြင်နိုင်ခြေကို ချက်ချင်းကြည့်ရှုနိုင်ပါပြီ။',
  announcement_en: 'Take the free 15-minute Prometric SSW Diagnostic and get an instant Burmese score breakdown.',
  has_gemini_key: false,
};

function isEntryActive(entry?: SubscriptionEntry | null): boolean {
  if (!entry || !entry.active) return false;
  if (!entry.expires_at) return true;
  const ts = Date.parse(entry.expires_at);
  return Number.isNaN(ts) ? true : ts > Date.now();
}

export function hasTrackAccess(
  student: StudentProfile | null | undefined,
  track: TrackCode,
): boolean {
  if (!student) return false;
  const subs = student.subscriptions;
  const allAccessActive =
    isEntryActive(subs?.all_access) ||
    Boolean(student.is_pro && String(student.plan || '').toLowerCase().startsWith('all_access'));
  if (allAccessActive) return true;
  if (track === 'all_access') return false;
  if (track === 'ssw_pro') {
    return Boolean(student.is_pro || isEntryActive(subs?.ssw_pro));
  }
  return isEntryActive(subs?.[track]);
}

export function resolvePlanIdToTrack(planId: string): TrackCode | 'gems' {
  const key = String(planId || '').trim().toLowerCase();
  if (key.startsWith('gems_')) return 'gems';
  if (key.startsWith('all_access')) return 'all_access';
  if (key.startsWith('jlpt_n5')) return 'jlpt_n5';
  if (key.startsWith('jlpt_n4')) return 'jlpt_n4';
  if (key.startsWith('jlpt_n3')) return 'jlpt_n3';
  if (key.startsWith('jlpt_n2')) return 'jlpt_n2';
  if (key.startsWith('jlpt_n1')) return 'jlpt_n1';
  return 'ssw_pro';
}

const JLPT_PROGRESS_CACHE_KEY = 'kp_jlpt_progress_v1';

function getStoredStudentAuth(): { phone: string; token: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { phone: '', token: '' };
  }
  try {
    const rawStu = window.localStorage.getItem('kp_student');
    const token = window.localStorage.getItem('kp_student_token') || '';
    const parsed = rawStu ? (JSON.parse(rawStu) as { phone?: string }) : null;
    return { phone: String(parsed?.phone || ''), token };
  } catch {
    return { phone: '', token: '' };
  }
}

function readLocalJlptProgress(): Record<string, Record<string, unknown>> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(JLPT_PROGRESS_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalJlptProgress(all: Record<string, Record<string, unknown>>) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(JLPT_PROGRESS_CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

async function apiFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok && data?.ok === undefined) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchBootstrap() {
  try {
    const data = await apiFetch<{ ok: boolean; settings: AppSettings; custom_questions: unknown[] }>('/api/bootstrap');
    if (data.ok) {
      localStorage.setItem('kp_cached_bootstrap', JSON.stringify(data));
      return data;
    }
  } catch {
    const cached = localStorage.getItem('kp_cached_bootstrap');
    if (cached) return JSON.parse(cached);
  }
  return { ok: false, settings: FALLBACK_SETTINGS, custom_questions: [] };
}

export function registerStudent(payload: { phone: string; name: string; pin: string; sector: string }) {
  return apiFetch<{ ok: boolean; token?: string; student?: StudentProfile; error?: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginStudent(payload: { phone: string; pin: string }) {
  return apiFetch<{
    ok: boolean;
    token?: string;
    student?: StudentProfile;
    attempts?: ExamAttemptRecord[];
    payments?: PaymentRecord[];
    error?: string;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function refreshStudentMe(phone: string, token: string) {
  return apiFetch<{
    ok: boolean;
    student?: StudentProfile;
    attempts?: ExamAttemptRecord[];
    payments?: PaymentRecord[];
    error?: string;
  }>(`/api/student/me?phone=${encodeURIComponent(phone)}`, {
    headers: { 'X-Student-Token': token },
  });
}

export function saveExamAttempt(payload: {
  student_phone: string;
  sector: string;
  mode: string;
  score_pct: number;
  correct_count: number;
  total_count: number;
  breakdown: Record<string, { correct: number; total: number }>;
}) {
  return apiFetch<{ ok: boolean }>('/api/exams/attempt', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).catch(() => ({ ok: false }));
}

export function submitKpayPayment(payload: {
  student_phone: string;
  student_name: string;
  plan_id: string;
  amount_mmk: number;
  kpay_tx_id: string;
  sender_name: string;
  slip_image: string;
}) {
  return apiFetch<{ ok: boolean; order_code?: string; message_my?: string; error?: string }>('/api/payments/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function redeemCoupon(payload: { student_phone: string; code: string }) {
  return apiFetch<{ ok: boolean; student?: StudentProfile; duration_days?: number; error?: string }>('/api/coupons/redeem', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function gradeKeigoResponse(payload: {
  scenario_id: string;
  prompt_ja: string;
  model_answer_ja: string;
  required_markers: string[];
  user_response_ja: string;
}) {
  return apiFetch<{ ok: boolean; result: KeigoGradeResult }>('/api/ai/grade-keigo', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ===== WORK-IN-JAPAN JLPT N5-N1 AI 4-SKILL & PROGRESS SYNC API =====

export function gradeJlptWriting(payload: JlptWritingGradePayload) {
  const auth = getStoredStudentAuth();
  const headers: Record<string, string> = {};
  if (auth.token) headers['X-Student-Token'] = auth.token;
  return apiFetch<{
    ok: boolean;
    result?: JlptWritingGradeResult;
    rate_limited?: boolean;
    usage?: { used: number; limit: number };
    error?: string;
  }>('/api/ai/grade-writing', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...payload,
      phone: payload.phone || auth.phone || undefined,
    }),
  });
}

export function sendSenseiChatTurn(payload: SenseiChatTurnPayload) {
  const auth = getStoredStudentAuth();
  const headers: Record<string, string> = {};
  if (auth.token) headers['X-Student-Token'] = auth.token;
  return apiFetch<{
    ok: boolean;
    result?: SenseiChatTurnResult;
    rate_limited?: boolean;
    usage?: { used: number; limit: number };
    error?: string;
  }>('/api/ai/sensei-chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...payload,
      phone: payload.phone || auth.phone || undefined,
    }),
  });
}

export async function fetchJlptProgress(
  level?: JlptLevelCode,
  explicitPhone?: string,
  explicitToken?: string,
): Promise<{
  ok: boolean;
  progress: Record<string, Record<string, unknown>>;
  updated_at_by_level?: Record<string, string>;
  source: 'cloud' | 'local';
  error?: string;
}> {
  const localAll = readLocalJlptProgress();
  const auth = getStoredStudentAuth();
  const phone = explicitPhone || auth.phone;
  const token = explicitToken || auth.token;

  if (!phone || !token) {
    const filtered = level ? (localAll[level] ? { [level]: localAll[level] } : {}) : localAll;
    return { ok: true, progress: filtered, source: 'local' };
  }

  try {
    const qs = new URLSearchParams({ phone });
    if (level) qs.set('level', level);
    const res = await apiFetch<{
      ok: boolean;
      progress?: Record<string, Record<string, unknown>>;
      updated_at_by_level?: Record<string, string>;
      error?: string;
    }>(`/api/jlpt/progress?${qs.toString()}`, {
      headers: { 'X-Student-Token': token },
    });
    if (res.ok && res.progress) {
      const merged = { ...localAll, ...res.progress };
      writeLocalJlptProgress(merged);
      return {
        ok: true,
        progress: level ? (merged[level] ? { [level]: merged[level] } : {}) : merged,
        updated_at_by_level: res.updated_at_by_level,
        source: 'cloud',
      };
    }
  } catch {
    // Offline fallback cleanly returns local cache
  }
  const filtered = level ? (localAll[level] ? { [level]: localAll[level] } : {}) : localAll;
  return { ok: true, progress: filtered, source: 'local' };
}

export async function saveJlptProgress(
  level: JlptLevelCode,
  data: Record<string, unknown>,
  explicitPhone?: string,
  explicitToken?: string,
): Promise<{
  ok: boolean;
  level: JlptLevelCode;
  updated_at?: string;
  synced: 'cloud' | 'local';
  error?: string;
}> {
  const localAll = readLocalJlptProgress();
  localAll[level] = data;
  writeLocalJlptProgress(localAll);

  const auth = getStoredStudentAuth();
  const phone = explicitPhone || auth.phone;
  const token = explicitToken || auth.token;

  if (!phone || !token) {
    return { ok: true, level, updated_at: new Date().toISOString(), synced: 'local' };
  }

  try {
    const res = await apiFetch<{ ok: boolean; level?: JlptLevelCode; updated_at?: string; error?: string }>(
      '/api/jlpt/progress',
      {
        method: 'POST',
        headers: { 'X-Student-Token': token },
        body: JSON.stringify({ phone, level, data }),
      },
    );
    if (res.ok) {
      return { ok: true, level, updated_at: res.updated_at, synced: 'cloud' };
    }
    return { ok: false, level, synced: 'local', error: res.error };
  } catch {
    return { ok: true, level, updated_at: new Date().toISOString(), synced: 'local' };
  }
}

// ===== OPEN-WORLD LEADERBOARD & COSMETICS / RPG SYNC API =====

export function fetchLeaderboard() {
  return apiFetch<{ ok: boolean; entries: LeaderboardApiRow[] }>('/api/leaderboard').catch(() => ({
    ok: false,
    entries: [] as LeaderboardApiRow[],
  }));
}

export function syncStudentRpg(
  token: string,
  payload: {
    phone: string;
    xp?: number;
    coins?: number;
    duel_wins?: number;
    equipped_outfit?: string;
    owned_outfits?: string[];
    owned_emotes?: string[];
  },
) {
  return apiFetch<{ ok: boolean; student?: StudentProfile; error?: string }>('/api/student/sync-rpg', {
    method: 'POST',
    headers: { 'X-Student-Token': token },
    body: JSON.stringify(payload),
  }).catch(() => ({ ok: false, error: 'offline' }));
}

export function buyStudentCosmetic(
  token: string,
  payload: {
    phone: string;
    kind: 'outfit' | 'emote';
    item_id: string;
    auto_equip?: boolean;
  },
) {
  return apiFetch<{
    ok: boolean;
    already_owned?: boolean;
    student?: StudentProfile;
    gems?: number;
    coins?: number;
    owned_outfits?: string[];
    owned_emotes?: string[];
    error?: string;
  }>('/api/student/buy-cosmetic', {
    method: 'POST',
    headers: { 'X-Student-Token': token },
    body: JSON.stringify(payload),
  });
}

// ===== ADMIN API =====

export function adminLogin(pin: string) {
  return apiFetch<{ ok: boolean; token?: string; error?: string }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function fetchAdminDashboard(token: string) {
  return apiFetch<{
    ok: boolean;
    kpis: {
      today_mmk: number;
      month_mmk: number;
      total_mmk: number;
      pending_count: number;
      approved_count: number;
      total_students: number;
      pro_students: number;
      total_exams: number;
      avg_pass_rate: number;
    };
    payments: PaymentRecord[];
    students: StudentProfile[];
    coupons: CouponRecord[];
    custom_questions: unknown[];
    settings: AppSettings;
    error?: string;
  }>('/api/admin/dashboard', {
    headers: { 'X-Admin-Token': token },
  });
}

export function adminReviewPayment(token: string, payload: { order_code: string; action: 'approve' | 'reject'; admin_note: string }) {
  return apiFetch<{ ok: boolean; track_code?: string; gems_awarded?: number; error?: string }>('/api/admin/payments/review', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify(payload),
  });
}

export function adminGrantGems(token: string, payload: { phone: string; delta_gems: number; reason?: string }) {
  return apiFetch<{ ok: boolean; phone?: string; gems?: number; student?: StudentProfile; error?: string }>(
    '/api/admin/grant-gems',
    {
      method: 'POST',
      headers: { 'X-Admin-Token': token },
      body: JSON.stringify(payload),
    },
  );
}

export function adminUpdateStudentPlan(token: string, payload: { phone: string; plan: string; days: number; revoke_all?: boolean }) {
  return apiFetch<{ ok: boolean; student?: StudentProfile; error?: string }>('/api/admin/students/plan', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify(payload),
  });
}

export function grantStudentSubscription(
  token: string,
  payload: {
    phone: string;
    track_code: TrackCode;
    days: number;
    action?: 'grant' | 'revoke';
  },
) {
  return apiFetch<{
    ok: boolean;
    phone?: string;
    track_code?: TrackCode;
    status?: string;
    expires_at?: string | null;
    student?: StudentProfile;
    error?: string;
  }>('/api/admin/students/subscription', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify(payload),
  });
}

export function adminCreateCoupons(token: string, payload: {
  prefix: string;
  count: number;
  plan_id: string;
  duration_days: number;
  max_uses: number;
  label: string;
  custom_code?: string;
}) {
  return apiFetch<{ ok: boolean; codes?: string[]; error?: string }>('/api/admin/coupons/create', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify(payload),
  });
}

export function adminToggleCoupon(token: string, code: string, active: boolean) {
  return apiFetch<{ ok: boolean }>('/api/admin/coupons/toggle', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify({ code, active }),
  });
}

export function adminSaveQuestion(token: string, q: unknown) {
  return apiFetch<{ ok: boolean; id?: string; error?: string }>('/api/admin/questions/save', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify(q),
  });
}

export function adminDeleteQuestion(token: string, id: string) {
  return apiFetch<{ ok: boolean }>('/api/admin/questions/delete', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify({ id }),
  });
}

export function adminSaveSettings(token: string, payload: Partial<AppSettings> & { new_admin_pin?: string }) {
  return apiFetch<{ ok: boolean; new_token?: string; error?: string }>('/api/admin/settings/save', {
    method: 'POST',
    headers: { 'X-Admin-Token': token },
    body: JSON.stringify(payload),
  });
}

export function compressImageToDataUrl(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function formatMmk(n: number | string): string {
  const num = Number(n || 0);
  return num.toLocaleString('en-US') + ' MMK';
}
