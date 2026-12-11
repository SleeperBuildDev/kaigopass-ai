// KaigoPass AI — Production Cloudflare Worker API (APAC Edge + D1 SQLite)
// Strictly Zero-Emoji, CORS-enabled, Student + KBZPay + Admin CMS Backend

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Token, X-Student-Token",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function nowIso() {
  return new Date().toISOString();
}

function addDaysIso(days, fromIso = null) {
  const base = fromIso && new Date(fromIso) > new Date() ? new Date(fromIso) : new Date();
  base.setUTCDate(base.getUTCDate() + Number(days));
  return base.toISOString();
}

function normalizePhone(raw) {
  return String(raw || "").replace(/[^0-9+]/g, "").trim();
}

function randomCode(prefix = "KP", len = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = prefix + "-";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

const DEFAULT_SETTINGS = {
  brand_name: "KaigoPass AI",
  kpay_phone: "09-790-000-000",
  kpay_name: "KaigoPass Myanmar (Admin -> Update in Settings)",
  kpay_qr_image: "",
  price_monthly_mmk: "45000",
  price_exam60_mmk: "95000",
  price_diaspora_mmk: "180000",
  price_school_mmk: "600000",
  price_jlpt_n5_30_mmk: "15000",
  price_jlpt_n5_90_mmk: "39000",
  price_jlpt_n4_30_mmk: "20000",
  price_jlpt_n4_90_mmk: "55000",
  price_jlpt_n3_30_mmk: "29000",
  price_jlpt_n3_120_mmk: "79000",
  price_jlpt_n2_30_mmk: "39000",
  price_jlpt_n2_120_mmk: "109000",
  price_jlpt_n1_30_mmk: "49000",
  price_jlpt_n1_150_mmk: "139000",
  price_all_access_30_mmk: "69000",
  price_all_access_90_mmk: "180000",
  support_telegram: "https://t.me/kaigopassmm",
  support_facebook: "https://www.facebook.com",
  support_viber: "09-790-000-000",
  announcement_my: "2026 ဂျပန် SSW (Kaigo / Food / JFT) စာမေးပွဲအတွက် ၁၅ မိနစ် အခမဲ့ Diagnostic စစ်ဆေးပြီး မိမိ၏ အောင်မြင်နိုင်ခြေကို ချက်ချင်းကြည့်ရှုနိုင်ပါပြီ။",
  announcement_en: "Take the free 15-minute Prometric SSW Diagnostic and get an instant Burmese score breakdown.",
  gemini_api_key: "",
  admin_pin_hash: "",
};

const TRACK_CODES = [
  "ssw_pro",
  "jlpt_n5",
  "jlpt_n4",
  "jlpt_n3",
  "jlpt_n2",
  "jlpt_n1",
  "all_access",
];

const VALID_TRACK_SET = new Set(TRACK_CODES);
const VALID_JLPT_LEVELS = new Set(["N5", "N4", "N3", "N2", "N1"]);

const PLAN_TRACK_CATALOG = {
  // Legacy SSW Pro plans (100% preserved)
  monthly: { track_code: "ssw_pro", days: 30, grantsLegacyPro: true, bonusGems: 300 },
  exam60: { track_code: "ssw_pro", days: 60, grantsLegacyPro: true, bonusGems: 300 },
  diaspora: { track_code: "ssw_pro", days: 90, grantsLegacyPro: true, bonusGems: 300 },
  trial7: { track_code: "ssw_pro", days: 7, grantsLegacyPro: true, bonusGems: 0 },
  ssw_pro: { track_code: "ssw_pro", days: 30, grantsLegacyPro: true, bonusGems: 300 },
  ssw_pro_30: { track_code: "ssw_pro", days: 30, grantsLegacyPro: true, bonusGems: 300 },
  ssw_pro_60: { track_code: "ssw_pro", days: 60, grantsLegacyPro: true, bonusGems: 300 },
  ssw_pro_90: { track_code: "ssw_pro", days: 90, grantsLegacyPro: true, bonusGems: 300 },
  // Modular JLPT N5-N1 tracks
  jlpt_n5: { track_code: "jlpt_n5", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n5_30: { track_code: "jlpt_n5", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n5_90: { track_code: "jlpt_n5", days: 90, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n4: { track_code: "jlpt_n4", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n4_30: { track_code: "jlpt_n4", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n4_90: { track_code: "jlpt_n4", days: 90, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n3: { track_code: "jlpt_n3", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n3_30: { track_code: "jlpt_n3", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n3_120: { track_code: "jlpt_n3", days: 120, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n2: { track_code: "jlpt_n2", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n2_30: { track_code: "jlpt_n2", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n2_120: { track_code: "jlpt_n2", days: 120, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n1: { track_code: "jlpt_n1", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n1_30: { track_code: "jlpt_n1", days: 30, grantsLegacyPro: false, bonusGems: 0 },
  jlpt_n1_150: { track_code: "jlpt_n1", days: 150, grantsLegacyPro: false, bonusGems: 0 },
  // VIP All-Access (SSW + N5-N1 + Bonus Gems)
  all_access: { track_code: "all_access", days: 30, grantsLegacyPro: true, bonusGems: 300 },
  all_access_30: { track_code: "all_access", days: 30, grantsLegacyPro: true, bonusGems: 300 },
  all_access_90: { track_code: "all_access", days: 90, grantsLegacyPro: true, bonusGems: 300 },
};

function resolvePlanTrack(planId, fallbackDays = 30) {
  const key = String(planId || "monthly").trim().toLowerCase();
  if (PLAN_TRACK_CATALOG[key]) {
    return PLAN_TRACK_CATALOG[key];
  }
  const dynJlpt = key.match(/^(jlpt_n[1-5])_(\d{1,3})$/);
  if (dynJlpt) {
    return {
      track_code: dynJlpt[1],
      days: Math.max(1, Math.min(365, Number(dynJlpt[2]) || fallbackDays)),
      grantsLegacyPro: false,
      bonusGems: 0,
    };
  }
  const dynAll = key.match(/^(all_access|ssw_pro)_(\d{1,3})$/);
  if (dynAll) {
    return {
      track_code: dynAll[1],
      days: Math.max(1, Math.min(365, Number(dynAll[2]) || fallbackDays)),
      grantsLegacyPro: true,
      bonusGems: 300,
    };
  }
  return { track_code: "ssw_pro", days: fallbackDays, grantsLegacyPro: true, bonusGems: 300 };
}

function trackLabelMy(trackCode) {
  const map = {
    ssw_pro: "SSW Pro",
    jlpt_n5: "JLPT N5",
    jlpt_n4: "JLPT N4",
    jlpt_n3: "JLPT N3",
    jlpt_n2: "JLPT N2",
    jlpt_n1: "JLPT N1",
    all_access: "VIP All-Access (N5-N1 + SSW)",
  };
  return map[trackCode] || "Pro";
}

async function getSettingsMap(db) {
  const rows = await db.prepare("SELECT key, value FROM settings").all();
  const map = { ...DEFAULT_SETTINGS };
  for (const r of rows.results || []) {
    map[r.key] = r.value;
  }
  if (!map.admin_pin_hash) {
    const defaultHash = await sha256("kaigopass-admin:202688");
    await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('admin_pin_hash', ?)").bind(defaultHash).run();
    map.admin_pin_hash = defaultHash;
  }
  return map;
}

async function makeAdminToken(pinHash) {
  return "KP_ADM_" + (await sha256("adm-session-v1:" + pinHash));
}

async function makeStudentToken(phone, pinHash) {
  return "KP_STU_" + (await sha256("stu-session-v1:" + phone + ":" + pinHash));
}

async function verifyAdmin(request, db) {
  const tok = request.headers.get("X-Admin-Token") || "";
  if (!tok) return false;
  const settings = await getSettingsMap(db);
  const expected = await makeAdminToken(settings.admin_pin_hash);
  return tok === expected;
}

function isPlanActive(student) {
  if (!student || student.plan === "free") return false;
  if (!student.plan_expires_at) return false;
  return new Date(student.plan_expires_at) > new Date();
}

const DEFAULT_OWNED_OUTFITS = ["starter_trainee", "myanmar_longyi", "kyoto_student"];
const DEFAULT_OWNED_EMOTES = ["wave", "bow", "cheer", "study_sit", "thumbs_up"];
const PRO_BONUS_GEMS = 300;

const GEM_PACK_AMOUNTS = {
  gems_500: 500,
  gems_1200: 1200,
  gems_2800: 2800,
};

const COSMETIC_OUTFIT_RULES = {
  starter_trainee: { tier: "free", coins: 0, gems: 0 },
  myanmar_longyi: { tier: "free", coins: 0, gems: 0 },
  kyoto_student: { tier: "free", coins: 0, gems: 0 },
  konbini_clerk: { tier: "coins", coins: 450, gems: 0 },
  sakura_yukata: { tier: "coins", coins: 800, gems: 0 },
  kaigo_scrubs: { tier: "coins", coins: 950, gems: 0 },
  ramen_happi: { tier: "coins", coins: 1200, gems: 0 },
  sakura_shogun: { tier: "gems", coins: 0, gems: 450 },
  cyber_neon_ramen: { tier: "gems", coins: 0, gems: 500 },
  celestial_kitsune: { tier: "gems", coins: 0, gems: 600 },
  golden_sensei: { tier: "pro_exclusive", coins: 0, gems: 550, proIncluded: true },
  mochi_vip_suit: { tier: "gems", coins: 0, gems: 750 },
};

const COSMETIC_EMOTE_RULES = {
  wave: { tier: "free", coins: 0, gems: 0 },
  bow: { tier: "free", coins: 0, gems: 0 },
  cheer: { tier: "free", coins: 0, gems: 0 },
  study_sit: { tier: "free", coins: 0, gems: 0 },
  thumbs_up: { tier: "free", coins: 0, gems: 0 },
  ganbatte_pump: { tier: "coins", coins: 350, gems: 0 },
  tea_sip: { tier: "coins", coins: 500, gems: 0 },
  kanji_spin: { tier: "coins", coins: 700, gems: 0 },
  huss_grind_flame: { tier: "gems", coins: 0, gems: 350 },
  sakura_tornado: { tier: "gems", coins: 0, gems: 450 },
  golden_torii: { tier: "pro_exclusive", coins: 0, gems: 450, proIncluded: true },
  neon_boombox_dance: { tier: "gems", coins: 0, gems: 500 },
  giant_mochi_summon: { tier: "gems", coins: 0, gems: 600 },
  lightning_kanji_slash: { tier: "gems", coins: 0, gems: 650 },
};

let rpgSchemaMigrated = false;

async function ensureRpgSchema(db) {
  if (rpgSchemaMigrated || !db) return;
  const alterStatements = [
    "ALTER TABLE students ADD COLUMN gems INTEGER DEFAULT 0",
    "ALTER TABLE students ADD COLUMN coins INTEGER DEFAULT 500",
    "ALTER TABLE students ADD COLUMN xp INTEGER DEFAULT 0",
    "ALTER TABLE students ADD COLUMN duel_wins INTEGER DEFAULT 0",
    "ALTER TABLE students ADD COLUMN equipped_outfit TEXT DEFAULT 'starter_trainee'",
    `ALTER TABLE students ADD COLUMN owned_outfits TEXT DEFAULT '["starter_trainee","myanmar_longyi","kyoto_student"]'`,
    `ALTER TABLE students ADD COLUMN owned_emotes TEXT DEFAULT '["wave","bow","cheer","study_sit","thumbs_up"]'`,
  ];
  for (const sql of alterStatements) {
    try {
      await db.prepare(sql).run();
    } catch (_) {
      // Column already exists — safe idempotent migration
    }
  }
  try {
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS gem_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_phone TEXT NOT NULL,
        delta_gems INTEGER NOT NULL,
        reason TEXT NOT NULL,
        ref_code TEXT DEFAULT '',
        created_at TEXT NOT NULL
      )`
    ).run();
  } catch (_) {
    // Table already exists
  }
  const jlptTables = [
    `CREATE TABLE IF NOT EXISTS student_subscriptions (
      student_id INTEGER,
      track_code TEXT,
      status TEXT,
      expires_at TEXT,
      updated_at TEXT,
      PRIMARY KEY (student_id, track_code)
    )`,
    `CREATE TABLE IF NOT EXISTS jlpt_progress (
      student_id INTEGER,
      level TEXT,
      progress_json TEXT,
      updated_at TEXT,
      PRIMARY KEY (student_id, level)
    )`,
    `CREATE TABLE IF NOT EXISTS ai_usage_daily (
      student_id INTEGER,
      day_key TEXT,
      writing_count INTEGER DEFAULT 0,
      speaking_count INTEGER DEFAULT 0,
      PRIMARY KEY (student_id, day_key)
    )`,
  ];
  for (const ddl of jlptTables) {
    try {
      await db.prepare(ddl).run();
    } catch (_) {
      // Idempotent D1 migration
    }
  }
  rpgSchemaMigrated = true;
}

async function findStudentByPhone(db, phone) {
  try {
    return await db.prepare("SELECT rowid AS _rowid, * FROM students WHERE phone = ?").bind(phone).first();
  } catch (_) {
    return await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
  }
}

function getStudentNumericId(stu) {
  if (!stu) return 0;
  const idNum = Number(stu.id);
  if (Number.isInteger(idNum) && idNum > 0) return idNum;
  const rowNum = Number(stu._rowid);
  if (Number.isInteger(rowNum) && rowNum > 0) return rowNum;
  const p = normalizePhone(stu.phone);
  let h = 2166136261;
  for (let i = 0; i < p.length; i++) {
    h = Math.imul(h ^ p.charCodeAt(i), 16777619) >>> 0;
  }
  return (h % 2000000000) + 1;
}

function getGuestUsageId(request) {
  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For") ||
    "guest";
  let h = 2166136261;
  for (let i = 0; i < ip.length; i++) {
    h = Math.imul(h ^ ip.charCodeAt(i), 16777619) >>> 0;
  }
  return -((h % 2000000000) + 1);
}

function getMyanmarDayKey() {
  return new Date(Date.now() + 6.5 * 3600 * 1000).toISOString().slice(0, 10);
}

async function getStudentSubRows(db, studentId) {
  if (!db || !studentId) return [];
  try {
    const res = await db
      .prepare("SELECT track_code, status, expires_at, updated_at FROM student_subscriptions WHERE student_id = ?")
      .bind(studentId)
      .all();
    return res.results || [];
  } catch (_) {
    return [];
  }
}

function buildSubscriptionsMap(student, subRows = []) {
  const now = new Date();
  const subs = {};
  for (const tc of TRACK_CODES) {
    subs[tc] = { active: false, expires_at: null };
  }
  for (const r of subRows || []) {
    const tc = String(r.track_code || "");
    if (!VALID_TRACK_SET.has(tc)) continue;
    const isAct =
      r.status === "active" &&
      Boolean(r.expires_at) &&
      new Date(r.expires_at) > now;
    subs[tc] = {
      active: isAct,
      expires_at: r.expires_at || null,
    };
  }
  // Backwards compatibility: sync active legacy student.plan into ssw_pro / all_access
  if (isPlanActive(student)) {
    const legacyTrack = resolvePlanTrack(student.plan).track_code;
    const targetTrack = VALID_TRACK_SET.has(legacyTrack) ? legacyTrack : "ssw_pro";
    const cur = subs[targetTrack];
    const legacyExp = student.plan_expires_at;
    if (!cur.active || (cur.expires_at && new Date(legacyExp) > new Date(cur.expires_at))) {
      subs[targetTrack] = { active: true, expires_at: legacyExp };
    }
  }
  return subs;
}

async function upsertStudentSubscription(db, studentId, trackCode, days, revoke = false) {
  const ts = nowIso();
  if (revoke || Number(days) <= 0) {
    await db
      .prepare(
        "INSERT OR REPLACE INTO student_subscriptions (student_id, track_code, status, expires_at, updated_at) VALUES (?, ?, 'revoked', NULL, ?)"
      )
      .bind(studentId, trackCode, ts)
      .run();
    return { status: "revoked", expires_at: null };
  }
  const existing = await db
    .prepare("SELECT status, expires_at FROM student_subscriptions WHERE student_id = ? AND track_code = ?")
    .bind(studentId, trackCode)
    .first();
  const baseExp = existing && existing.status === "active" ? existing.expires_at : null;
  const newExp = addDaysIso(days, baseExp);
  await db
    .prepare(
      "INSERT OR REPLACE INTO student_subscriptions (student_id, track_code, status, expires_at, updated_at) VALUES (?, ?, 'active', ?, ?)"
    )
    .bind(studentId, trackCode, newExp, ts)
    .run();
  return { status: "active", expires_at: newExp };
}

async function checkAndIncrementAiUsage(db, studentId, kind, dailyLimit) {
  const dayKey = getMyanmarDayKey();
  const col = kind === "speaking" ? "speaking_count" : "writing_count";
  try {
    const row = await db
      .prepare("SELECT writing_count, speaking_count FROM ai_usage_daily WHERE student_id = ? AND day_key = ?")
      .bind(studentId, dayKey)
      .first();
    const current = Number(row?.[col] ?? 0);
    if (current >= dailyLimit) {
      return { allowed: false, used: current, limit: dailyLimit, dayKey };
    }
    if (!row) {
      const wInit = kind === "writing" ? 1 : 0;
      const sInit = kind === "speaking" ? 1 : 0;
      await db
        .prepare(
          "INSERT OR REPLACE INTO ai_usage_daily (student_id, day_key, writing_count, speaking_count) VALUES (?, ?, ?, ?)"
        )
        .bind(studentId, dayKey, wInit, sInit)
        .run();
    } else {
      await db
        .prepare(`UPDATE ai_usage_daily SET ${col} = COALESCE(${col}, 0) + 1 WHERE student_id = ? AND day_key = ?`)
        .bind(studentId, dayKey)
        .run();
    }
    return { allowed: true, used: current + 1, limit: dailyLimit, dayKey };
  } catch (_) {
    return { allowed: true, used: 0, limit: dailyLimit, dayKey };
  }
}

function makePublicId(phone) {
  const str = "kp-lb-v1:" + normalizePhone(phone);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return "kp_" + h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0").slice(0, 4);
}

function safeJsonArray(raw, fallback) {
  try {
    const parsed = JSON.parse(String(raw || ""));
    if (Array.isArray(parsed)) {
      const merged = new Set([...fallback, ...parsed.filter((x) => typeof x === "string")]);
      return Array.from(merged);
    }
  } catch (_) {}
  return [...fallback];
}

function formatStudentPublic(s, subRows = []) {
  const subscriptions = buildSubscriptionsMap(s, subRows);
  const legacyActive = isPlanActive(s);
  const active = Boolean(
    legacyActive ||
    subscriptions.ssw_pro?.active ||
    subscriptions.all_access?.active
  );
  const effectivePlan = legacyActive
    ? s.plan
    : subscriptions.all_access?.active
      ? "all_access"
      : subscriptions.ssw_pro?.active
        ? "ssw_pro"
        : "free";
  const effectiveExpires = legacyActive
    ? s.plan_expires_at
    : subscriptions.all_access?.active
      ? subscriptions.all_access.expires_at
      : subscriptions.ssw_pro?.active
        ? subscriptions.ssw_pro.expires_at
        : s.plan_expires_at;
  const ownedOutfits = safeJsonArray(s.owned_outfits, DEFAULT_OWNED_OUTFITS);
  const ownedEmotes = safeJsonArray(s.owned_emotes, DEFAULT_OWNED_EMOTES);
  if (active && !ownedOutfits.includes("golden_sensei")) ownedOutfits.push("golden_sensei");
  if (active && !ownedEmotes.includes("golden_torii")) ownedEmotes.push("golden_torii");
  return {
    phone: s.phone,
    public_id: makePublicId(s.phone),
    name: s.name,
    sector: s.sector,
    plan: effectivePlan,
    is_pro: active,
    plan_expires_at: effectiveExpires,
    subscriptions,
    total_exams: Number(s.total_exams ?? 0),
    best_score: Number(s.best_score ?? 0),
    streak_days: Number(s.streak_days ?? 1),
    gems: Math.max(0, Number(s.gems ?? 0)),
    coins: Math.max(0, Number(s.coins ?? 500)),
    xp: Math.max(0, Number(s.xp ?? 0)),
    duel_wins: Math.max(0, Number(s.duel_wins ?? 0)),
    equipped_outfit: String(s.equipped_outfit || "starter_trainee"),
    owned_outfits: ownedOutfits,
    owned_emotes: ownedEmotes,
    created_at: s.created_at,
    last_active_at: s.last_active_at,
  };
}

async function formatStudentWithSubs(db, s) {
  const sid = getStudentNumericId(s);
  const subRows = await getStudentSubRows(db, sid);
  return formatStudentPublic(s, subRows);
}

function planDays(planId) {
  return resolvePlanTrack(planId, 30).days;
}

// ===== STRICT KEIGO GRADER ENGINE v2 (Zero-Emoji, NFC Burmese + English) =====

const KEIGO_KANJI_TO_HIRA = [
  ["大変ご迷惑をおかけし", "たいへんごめいわくをおかけし"],
  ["心よりお待ち申し上げております", "こころよりおまちもうしあげております"],
  ["どうぞよろしくお願いいたします", "どうぞよろしくおねがいいたします"],
  ["お伺いしてもよろしいでしょうか", "おうかがいしてもよろしいでしょうか"],
  ["確認させていただけますでしょうか", "かくにんさせていただけますでしょうか"],
  ["少々お待ちいただけますでしょうか", "しょうしょうおまちいただけますでしょうか"],
  ["ご協力いただけますでしょうか", "ごきょうりょくいただけますでしょうか"],
  ["ご確認いただけますでしょうか", "ごかくにんいただけますでしょうか"],
  ["教えていただけますでしょうか", "おしえていただけますでしょうか"],
  ["無理にお入りいただかなくても", "むりにおはいりいただかなくても"],
  ["おっしゃってくださいませ", "おっしゃってくださいませ"],
  ["ご一緒にお探しいたします", "ごいっしょにおさがしいたします"],
  ["誠にありがとうございました", "まことにありがとうございました"],
  ["誠にありがとうございます", "まことにありがとうございます"],
  ["お待ちいただけますでしょうか", "おまちいただけますでしょうか"],
  ["ご確認いただけますよう", "ごかくにんいただけますよう"],
  ["ご観察いただけますよう", "ごかんさついただけますよう"],
  ["ご不安なお気持ちなのですね", "ごふあんなおきもちなのですね"],
  ["大変申し訳ございません", "たいへんもうしわけございません"],
  ["誠に申し訳ございません", "まことにもうしわけございません"],
  ["改善に取り組んでおります", "かいぜんにとりくんでおります"],
  ["お飲みいただけましたか", "おのみいただけましたか"],
  ["確認してみましょうか", "かくにんしてみましょうか"],
  ["異常はございませんが", "いじょうはございませんが"],
  ["意識ははっきりしており", "いしきははっきりしており"],
  ["ご縁をいただけた場合", "ごえんをいただけたばあい"],
  ["お待ちしておりました", "おまちしておりました"],
  ["申し送りをいたします", "もうしおくりをいたします"],
  ["申し送りいたします", "もうしおくりいたします"],
  ["お怪我はございません", "おけがはございません"],
  ["お預かりいたします", "おあずかりいたします"],
  ["ご用意しております", "ごよういしております"],
  ["お寛ぎくださいませ", "おくつろぎくださいませ"],
  ["少々お待ちくださいませ", "しょうしょうおまちくださいませ"],
  ["喜んで対応いたします", "よろこんでたいおういたします"],
  ["お薬でございます", "おくすりでございます"],
  ["お飲みくださいませ", "おのみくださいませ"],
  ["ご報告がございます", "ごほうこくがございます"],
  ["申し訳ございません", "もうしわけございません"],
  ["ご案内いたします", "ごあんないいたします"],
  ["お連れいたします", "おつれいたします"],
  ["お持ちいたします", "おもちいたします"],
  ["おかけいたします", "おかけいたします"],
  ["確認いたします", "かくにんいたします"],
  ["確認いたしました", "かくにんいたしました"],
  ["確認して参ります", "かくにんしてまいります"],
  ["確認したうえで", "かくにんしたうえで"],
  ["承知いたしました", "しょうちいたしました"],
  ["志望いたしました", "しぼういたしました"],
  ["失礼いたします", "しつれいいたします"],
  ["手配いたします", "てはいいたします"],
  ["測らせていただき", "はからせていただき"],
  ["ご心配なのですね", "ごしんぱいなのですね"],
  ["ご一緒に確認", "ごいっしょにかくにん"],
  ["ご提示くださいませ", "ごていじくださいませ"],
  ["尊厳と自立支援", "そんげんとじりつしえん"],
  ["緊急のご報告", "きんきゅうのごほうこく"],
  ["恐れ入りますが", "おそれいりますが"],
  ["無理をなさらず", "むりをなさらず"],
  ["お越しいただき", "おこしいただき"],
  ["考えております", "かんがえております"],
  ["目指しております", "めざしております"],
  ["続けております", "つづけております"],
  ["召し上がりました", "めしあがりました"],
  ["召し上がって", "めしあがって"],
  ["よろしいでしょうか", "よろしいでしょうか"],
  ["私の長所は", "わたしのちょうしょは"],
  ["一方、短所は", "いっぽうたんしょは"],
  ["決して隠さず", "けっしてかくさず"],
  ["責任を持って", "せきにんをもって"],
  ["介護福祉士", "かいごふくしし"],
  ["清拭に変更", "せいしきにへんこう"],
  ["参りました", "まいりました"],
  ["参ります", "まいります"],
  ["と申します", "ともうします"],
  ["申します", "もうします"],
  ["申し上げます", "もうしあげます"],
  ["粘り強く", "ねばりづよく"],
  ["優先順位", "ゆうせんじゅんい"],
  ["健康管理", "けんこうかんり"],
  ["安全第一", "あんぜんだいいち"],
  ["再発防止", "さいはつぼうし"],
  ["自己紹介", "じこしょうかい"],
  ["お昼ご飯", "おひるごはん"],
  ["お食事", "おしょくじ"],
  ["ご飯", "ごはん"],
  ["お昼", "おひる"],
  ["車椅子", "くるまいす"],
  ["お迎え", "おむかえ"],
  ["ご安心", "ごあんしん"],
  ["お湯", "おゆ"],
  ["温度", "おんど"],
  ["足元", "あしもと"],
  ["具合", "ぐあい"],
  ["転倒", "てんとう"],
  ["滑らせ", "すべらせ"],
  ["怪我", "けが"],
  ["お父様", "おとうさま"],
  ["ご家族", "ごかぞく"],
  ["お茶", "おちゃ"],
  ["部屋", "へや"],
  ["隣室", "りんしつ"],
  ["静か", "しずか"],
  ["財布", "さいふ"],
  ["充電器", "じゅうでんき"],
  ["荷物", "にもつ"],
  ["朝食", "ちょうしょく"],
  ["予約", "よやく"],
  ["領収書", "りょうしゅうしょ"],
  ["会社名", "かいしゃめい"],
  ["調理場", "ちょうりば"],
  ["料理", "りょうり"],
  ["定食", "ていしょく"],
  ["小麦", "こむぎ"],
  ["海老", "えび"],
  ["微熱", "びねつ"],
  ["軟便", "なんべん"],
  ["報告済み", "ほうこくずみ"],
  ["報告", "ほうこく"],
  ["検温", "けんおん"],
  ["体温", "たいおん"],
  ["血圧", "けつあつ"],
  ["水分", "すいぶん"],
  ["脱水", "だっすい"],
  ["夜勤", "やきん"],
  ["日勤", "にっきん"],
  ["看護師", "かんごし"],
  ["消毒", "しょうどく"],
  ["感染", "かんせん"],
  ["お菓子", "おかし"],
  ["嚥下", "えんげ"],
  ["動かさず", "うごかさず"],
  ["直ちに", "ただちに"],
  ["至急", "しきゅう"],
  ["報連相", "ほうれんそう"],
  ["相談", "そうだん"],
  ["傾聴", "けいちょう"],
  ["貴施設", "きしせつ"],
  ["御社", "おんしゃ"],
  ["貴社", "きしゃ"],
  ["成長", "せいちょう"],
  ["幸いです", "さいわいです"],
  ["ご一緒に", "ごいっしょに"],
  ["利用者", "りようしゃ"],
  ["施設", "しせつ"],
  ["介護", "かいご"],
  ["日本", "にほん"],
  ["仕事", "しごと"],
  ["笑顔", "えがお"],
  ["先輩", "せんぱい"],
  ["上司", "じょうし"],
  ["謝罪", "しゃざい"],
  ["入社", "にゅうしゃ"],
  ["予習", "よしゅう"],
  ["準備", "じゅんび"],
  ["確認", "かくにん"],
  ["失礼", "しつれい"],
  ["無理", "むり"],
  ["安心", "あんしん"],
  ["心配", "しんぱい"],
  ["不安", "ふあん"],
  ["迷惑", "めいわく"],
  ["佐藤", "さとう"],
  ["高橋", "たかはし"],
  ["山田", "やまだ"],
  ["鈴木", "すずき"],
  ["田中", "たなか"],
  ["木村", "きむら"],
  ["中村", "なかむら"],
  ["伊藤", "いとう"],
  ["渡辺", "わたなべ"],
  ["林", "はやし"],
  ["森", "もり"],
  ["吉田", "よしだ"],
  ["加藤", "かとう"],
  ["山本", "やまもと"],
  ["井上", "いのうえ"],
  ["藤田", "ふじた"],
  ["様", "さま"],
];

const KEIGO_MARKER_SYNONYMS = {
  "失礼いたします": ["しつれいします", "しつれいいたします"],
  "参りました": ["まいりました", "うかがいました"],
  "お連れいたします": ["おつれいたします", "おつれします", "ごあんないいたします", "ごあんないします"],
  "確認いたしました": ["かくにんいたしました", "かくにんしました", "かくにんいたします"],
  "確認いたします": ["かくにんいたします", "かくにんします"],
  "確認して参ります": ["かくにんしてまいります", "かくにんしてきます", "かくにんいたします"],
  "確認したうえで": ["かくにんしたうえで", "かくにんしてから", "かくにんいたしまして"],
  "おかけいたします": ["おかけいたします", "おかけします"],
  "おっしゃってくださいませ": ["おっしゃってください", "おしえてください", "おしらせください"],
  "恐れ入りますが": ["おそれいりますが", "もうしわけございませんが"],
  "ご報告がございます": ["ごほうこくがございます", "ごほうこくがあります", "ほうこくいたします", "ごほうこくいたします"],
  "お怪我はございません": ["おけがはございません", "けがはありません", "けがはございません"],
  "ご確認いただけますでしょうか": ["ごかくにんいただけますでしょうか", "かくにんしていただけますか", "ごかくにんおねがいできますか", "ごかくにんおねがいいたします"],
  "ご確認いただけますよう": ["ごかくにんいただけますよう", "ごかくにんおねがいいたします", "ごかくにんいただけますでしょうか"],
  "ご心配なのですね": ["ごしんぱいなのですね", "ごしんぱいですね", "ごふあんなのですね"],
  "もしよろしければ": ["もしよろしければ", "よろしければ", "よろしかったら"],
  "召し上がって": ["めしあがって", "めしあがり", "おのみになって"],
  "召し上がりました": ["めしあがりました", "たべられました"],
  "お越しいただき": ["おこしいただき", "ごらいてんいただき", "おこしくださり"],
  "ご案内いたします": ["ごあんないいたします", "ごあんないします"],
  "申し送りいたします": ["もうしおくりいたします", "もうしおくりします", "もうしおくりをいたします"],
  "申し送りをいたします": ["もうしおくりをいたします", "もうしおくりいたします", "もうしおくりします"],
  "かしこまりました": ["かしこまりました", "しょうちいたしました", "しょうちしました"],
  "承知いたしました": ["しょうちいたしました", "かしこまりました", "しょうちしました"],
  "大変申し訳ございません": ["たいへんもうしわけございません", "まことにもうしわけございません", "もうしわけございません", "もうしわけありません"],
  "誠に申し訳ございません": ["まことにもうしわけございません", "たいへんもうしわけございません", "もうしわけございません", "もうしわけありません"],
  "申し訳ございません": ["もうしわけございません", "もうしわけありません"],
  "お持ちいたします": ["おもちいたします", "おもちします"],
  "少々お待ちいただけますでしょうか": ["しょうしょうおまちいただけますでしょうか", "しょうしょうおまちくださいませ", "しょうしょうおまちください", "おまちいただけますでしょうか"],
  "少々お待ちくださいませ": ["しょうしょうおまちくださいませ", "しょうしょうおまちください", "おまちいただけますでしょうか"],
  "お待ちいただけますでしょうか": ["おまちいただけますでしょうか", "しょうしょうおまちください", "おまちくださいませ"],
  "お待ちしておりました": ["おまちしておりました", "おまちしていました"],
  "ご用意しております": ["ごよういしております", "ごよういしています", "じゅんびしております"],
  "お寛ぎくださいませ": ["おくつろぎくださいませ", "おくつろぎください", "おやすみくださいませ"],
  "誠にありがとうございます": ["まことにありがとうございます", "ありがとうございます"],
  "誠にありがとうございました": ["まことにありがとうございました", "ありがとうございました"],
  "貴施設": ["きしせつ", "おんしゃ", "きしゃ"],
  "御社": ["おんしゃ", "きしゃ", "きしせつ"],
  "志望いたしました": ["しぼういたしました", "しぼうしました", "おうぼいたしました"],
  "考えております": ["かんがえております", "かんがえています", "おもっております"],
  "目指しております": ["めざしております", "めざしています"],
  "お預かりいたします": ["おあずかりいたします", "おあずかりします"],
  "お伺いしてもよろしいでしょうか": ["おうかがいしてもよろしいでしょうか", "おうかがいしてもいいですか", "しつもんしてもよろしいでしょうか"],
  "教えていただけますでしょうか": ["おしえていただけますでしょうか", "おしえていただけますか"],
  "どうぞよろしくお願いいたします": ["どうぞよろしくおねがいいたします", "よろしくおねがいいたします", "よろしくおねがいします"],
  "手配いたします": ["てはいいたします", "てはいします"],
};

const ENGLISH_BLOCKLIST = new Set([
  "hello", "hey", "test", "testing", "asdf", "qwerty", "good", "morning",
  "afternoon", "evening", "night", "sorry", "please", "thank", "thanks", "yes",
  "ok", "okay", "what", "why", "how", "are", "you", "the", "and", "for",
  "with", "this", "that", "have", "from", "help", "wrong", "correct", "speak",
  "sound", "error", "check", "japan", "japanese", "name", "can", "not", "dont",
  "lol", "abc", "xyz", "foo", "bar", "baz", "fine", "welcome", "water", "food",
]);

const SINGLE_WORD_ENGLISH_BLOCKLIST = new Set(["no", "hi", "go", "me", "so", "to", "do", "he", "we", "be"]);

const ROMAJI_TABLE = {
  sha: "しゃ", shi: "し", shu: "しゅ", sho: "しょ",
  cha: "ちゃ", chi: "ち", chu: "ちゅ", cho: "ちょ", tsu: "つ",
  kya: "きゃ", kyu: "きゅ", kyo: "きょ", gya: "ぎゃ", gyu: "ぎゅ", gyo: "ぎょ",
  nya: "にゃ", nyu: "にゅ", nyo: "にょ", hya: "ひゃ", hyu: "ひゅ", hyo: "ひょ",
  bya: "びゃ", byu: "びゅ", byo: "びょ", pya: "ぴゃ", pyu: "ぴゅ", pyo: "ぴょ",
  mya: "みゃ", myu: "みゅ", myo: "みょ", rya: "りゃ", ryu: "りゅ", ryo: "りょ",
  ja: "じゃ", ji: "じ", ju: "じゅ", jo: "じょ",
  ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ",
  ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
  sa: "さ", si: "し", su: "す", se: "せ", so: "そ",
  za: "ざ", zi: "じ", zu: "ず", ze: "ぜ", zo: "ぞ",
  ta: "た", ti: "ち", tu: "つ", te: "て", to: "と",
  da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど",
  na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の",
  ha: "は", hi: "ひ", fu: "ふ", hu: "ふ", he: "へ", ho: "ほ",
  ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ",
  pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
  ma: "ま", mi: "み", mu: "む", me: "め", mo: "も",
  ya: "や", yu: "ゆ", yo: "よ",
  ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ",
  wa: "わ", wo: "を",
  a: "あ", i: "い", u: "う", e: "え", o: "お",
};

function tryStrictRomajiToHiragana(raw) {
  const lower = String(raw || "").toLowerCase().trim();
  const words = lower.split(/[\s.,!?;:'"()\-_/]+/).filter(Boolean);
  if (words.length === 0) return null;
  if (words.length === 1 && SINGLE_WORD_ENGLISH_BLOCKLIST.has(words[0])) return null;
  for (const w of words) {
    if (ENGLISH_BLOCKLIST.has(w)) return null;
  }
  const lettersOnly = lower.replace(/[^a-z]/g, "");
  if (lettersOnly.length < 2) return null;
  if (/[lvqxc]/.test(lettersOnly.replace(/ch/g, ""))) return null;

  const outWords = [];
  for (const word of words) {
    if (/^[0-9]+$/.test(word)) continue;
    let i = 0;
    let hira = "";
    while (i < word.length) {
      const ch = word[i];
      if (!/[a-z]/.test(ch)) return null;
      // Double consonant sokuon (kk, ss, tt, pp, cc, gg, zz, dd, bb) or tch
      if (
        (i + 1 < word.length && ch === word[i + 1] && "kstpgzdbc".includes(ch)) ||
        (ch === "t" && word[i + 1] === "c" && word[i + 2] === "h")
      ) {
        hira += "っ";
        i += 1;
        continue;
      }
      // Traditional Hepburn m before b/p/m (e.g. shimpai, gambarimasu)
      if (ch === "m" && i + 1 < word.length && "bpm".includes(word[i + 1])) {
        hira += "ん";
        i += 1;
        continue;
      }
      const tri = word.slice(i, i + 3);
      if (tri.length === 3 && ROMAJI_TABLE[tri]) {
        hira += ROMAJI_TABLE[tri];
        i += 3;
        continue;
      }
      const bi = word.slice(i, i + 2);
      if (bi.length === 2 && ROMAJI_TABLE[bi]) {
        hira += ROMAJI_TABLE[bi];
        i += 2;
        continue;
      }
      if (ch === "n") {
        const next = word[i + 1] || "";
        if (!next || !"aiueoy".includes(next)) {
          hira += "ん";
          i += 1;
          continue;
        }
      }
      if (ROMAJI_TABLE[ch]) {
        hira += ROMAJI_TABLE[ch];
        i += 1;
        continue;
      }
      return null;
    }
    outWords.push(hira);
  }
  const joined = outWords.join("");
  return joined.length >= 2 ? joined : null;
}

function kataToHira(str) {
  return String(str || "").replace(/[\u30A1-\u30F6]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0x60)
  );
}

function stripPunct(str) {
  return String(str || "").replace(/[\s。、，．,.!！?？「」『』（）()・ー\-〜~]/g, "");
}

function toCanonicalHiragana(str) {
  let s = kataToHira(String(str || ""));
  for (const [kanji, hira] of KEIGO_KANJI_TO_HIRA) {
    if (s.includes(kanji)) {
      s = s.split(kanji).join(hira);
    }
  }
  return stripPunct(s);
}

function extractScenarioStems(modelAnswerJa, promptJa) {
  const genericSkip = new Set([
    "いたします", "ございます", "おります", "ください", "くださいませ", "ありがとう",
    "すみません", "よろしく", "おねがい", "お願い", "はい", "です", "ます", "ました",
    "でしょうか", "ですね", "ので", "から", "ため", "こと", "もの", "よう",
    "ただいま", "まず", "また", "もし", "すぐ", "少し", "今日", "本日", "私", "私ども",
  ]);
  const stems = new Set();
  const sources = [String(modelAnswerJa || ""), String(promptJa || "")];
  for (const src of sources) {
    // Kanji runs (2+ chars), polite-prefixed nouns (お昼ご飯, お迎え, お湯, お茶, お薬), and Katakana runs (2+ chars)
    const matches = src.match(/[おご][\u4E00-\u9FFF][\u3040-\u309F]?[\u4E00-\u9FFF]*|[\u4E00-\u9FFF]{2,}|[\u30A0-\u30FF]{2,}/g) || [];
    for (const m of matches) {
      if (genericSkip.has(m)) continue;
      stems.add(m);
      const canon = toCanonicalHiragana(m);
      if (canon.length >= 2 && !genericSkip.has(canon)) {
        stems.add(canon);
      }
    }
  }
  return Array.from(stems);
}

function stripGenericPoliteForSim(str) {
  return stripPunct(str).replace(
    /(いたします|いたしました|いたしましょう|ございます|ございました|おります|ください|くださいませ|でしょうか|でしょう|ましょう|ました|ません|ます|でした|ですね|です|よろしくおねがいします|ありがとうございます|すみません)/g,
    ""
  );
}

function bigramSimilarity(a, b) {
  const s1 = stripGenericPoliteForSim(a);
  const s2 = stripGenericPoliteForSim(b);
  if (s1.length < 4 || s2.length < 4) return 0;
  const set1 = new Set();
  for (let i = 0; i < s1.length - 1; i++) set1.add(s1.slice(i, i + 2));
  let hits = 0;
  const set2 = new Set();
  for (let i = 0; i < s2.length - 1; i++) set2.add(s2.slice(i, i + 2));
  for (const bg of set1) {
    if (set2.has(bg)) hits++;
  }
  return hits / Math.max(1, Math.min(set1.size, set2.size));
}

function deterministicKeigoGrade(
  userText,
  requiredMarkers = [],
  modelAnswerJa = "",
  promptJa = "",
  modelAnswerReading = ""
) {
  const raw = String(userText || "").trim();
  const markers = Array.isArray(requiredMarkers) ? requiredMarkers.filter(Boolean) : [];
  const samplePreview = modelAnswerJa ? modelAnswerJa.slice(0, 72) + (modelAnswerJa.length > 72 ? "..." : "") : "";

  if (!raw || stripPunct(raw).length === 0) {
    return {
      score: 0,
      passed: false,
      category: "empty",
      level: "No Answer",
      politeness_my: "ဂျပန်စာ သို့မဟုတ် အသံဖြင့် ဖြေဆိုချက် ထည့်သွင်းပေးပါ။",
      politeness_en: "Please speak or type your Japanese Keigo reply first.",
      matched_markers: [],
      missing_markers: markers,
      tip_my: "အောက်ပါ စံပြ Keigo အဖြေကို နားထောင်ပြီး ယဉ်ကျေးစွာ ပြန်လည်ဖြေဆိုကြည့်ပါ။",
      tip_en: "Listen to the model Keigo answer below and practice speaking or typing a polite reply.",
      graded_by: "rubric-engine-v2",
    };
  }

  // Detect Japanese characters vs foreign letters
  const jpMatches = raw.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || [];
  const myMatches = raw.match(/[\u1000-\u109F]/g) || [];
  const allowedLatin = /\b(?:N[1-5]|SSW|JFT|Basic|ml|TV|HR|CEO|AM|PM|2F|1F|3F)\b/gi;
  const latinLeftover = raw.replace(allowedLatin, "").match(/[A-Za-z]/g) || [];

  let workingText = raw;
  let convertedFromRomaji = false;

  if (jpMatches.length === 0) {
    if (myMatches.length > 0) {
      return {
        score: 5,
        passed: false,
        category: "non_japanese",
        level: "Not Japanese (Invalid)",
        politeness_my: "မြန်မာစာဖြင့် ဖြေဆိုထားပါသည်။ ဤလေ့ကျင့်ခန်းတွင် ဂျပန်ဘာသာ ယဉ်ကျေးစကား (Keigo) ဖြင့်သာ ဖြေဆိုရပါမည်။",
        politeness_en: "Burmese text was entered. This speaking dojo requires a polite Japanese (Keigo) response.",
        matched_markers: [],
        missing_markers: markers,
        tip_my: `လိုအပ်သော ဂျပန် Keigo စကားစုများ - ${markers.join(" / ") || "失礼いたします / 承知いたしました"}။ စံပြအဖြေကို နားထောင်ပြီး ဂျပန်လို ဖြေဆိုပါ။`,
        tip_en: `Expected Japanese Keigo phrases: ${markers.join(" / ") || "失礼いたします / 承知いたしました"}. Listen to the model answer and reply in Japanese.`,
        graded_by: "rubric-engine-v2",
      };
    }

    const romajiConverted = tryStrictRomajiToHiragana(raw);
    if (!romajiConverted) {
      return {
        score: 0,
        passed: false,
        category: "non_japanese",
        level: "Not Japanese (Invalid)",
        politeness_my: "ဂျပန်ဘာသာစကား မဟုတ်သော စာသား (အင်္ဂလိပ်စာ သို့မဟုတ် အဓိပ္ပာယ်မရှိသောစာလုံး) ဖြစ်နေပါသည်။ ဂျပန် Keigo ဖြင့် မှန်ကန်စွာ ဖြေဆိုပါ။",
        politeness_en: "Invalid response: English, numbers, or gibberish cannot pass a Japanese Keigo interview.",
        matched_markers: [],
        missing_markers: markers,
        tip_my: `ဂျပန်လို ယဉ်ကျေးစွာ ဖြေဆိုရန် လိုအပ်သော စကားစုများ - ${markers.join(" / ") || "失礼いたします"}။${samplePreview ? ` ဥပမာ - ${samplePreview}` : ""}`,
        tip_en: `Speak or write polite Japanese including: ${markers.join(" / ") || "失礼いたします"}.`,
        graded_by: "rubric-engine-v2",
      };
    }
    workingText = romajiConverted;
    convertedFromRomaji = true;
  } else {
    const foreignCount = latinLeftover.length + myMatches.length;
    const jpRatio = jpMatches.length / Math.max(1, jpMatches.length + foreignCount);
    if (jpRatio < 0.65) {
      return {
        score: 14,
        passed: false,
        category: "non_japanese",
        level: "Mixed Non-Japanese (Fail)",
        politeness_my: "ဂျပန်စာမဟုတ်သော စကားလုံးများ အများအပြားရောနှောနေပါသည်။ ဂျပန်ဘာသာ Keigo ဝါကျအပြည့်အစုံဖြင့်သာ ဖြေဆိုပါ။",
        politeness_en: "Too many non-Japanese/English characters mixed in. Reply completely in polite Japanese Keigo.",
        matched_markers: [],
        missing_markers: markers,
        tip_my: `လိုအပ်သော Keigo စကားစုများ - ${markers.join(" / ")}။`,
        tip_en: `Use full polite Japanese with key markers: ${markers.join(" / ")}.`,
        graded_by: "rubric-engine-v2",
      };
    }
  }

  const jpOnly = (workingText.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || []).join("");
  const jpLen = jpOnly.length;
  const uniqueJpChars = new Set(jpOnly.split("")).size;

  // Anti-spam / repeated character check
  if ((jpLen >= 5 && uniqueJpChars <= 2) || /(.{1,3})\1{3,}/.test(jpOnly)) {
    return {
      score: 10,
      passed: false,
      category: "spam",
      level: "Invalid / Repeated Text",
      politeness_my: "ထပ်တလဲလဲရိုက်ထားသော အဓိပ္ပာယ်မရှိသည့် ဂျပန်စာလုံးများ ဖြစ်နေပါသည်။ အခြေအနေနှင့်ကိုက်ညီသော Keigo ဝါကျဖြင့် ဖြေဆိုပါ။",
      politeness_en: "Repeated/nonsense Japanese characters detected. Please provide a genuine polite Keigo sentence.",
      matched_markers: [],
      missing_markers: markers,
      tip_my: `လိုအပ်သော Keigo စကားစုများ - ${markers.join(" / ")}။`,
      tip_en: `Include real workplace Keigo phrases such as: ${markers.join(" / ")}.`,
      graded_by: "rubric-engine-v2",
    };
  }

  const canonicalUser = toCanonicalHiragana(workingText);
  const canonicalModel = modelAnswerReading
    ? stripPunct(kataToHira(modelAnswerReading))
    : toCanonicalHiragana(modelAnswerJa);

  // Check rude / casual Tameguchi expressions (avoid hiragana substrings inside polite words like やくそく)
  const rudeTerms = [
    "お前", "てめえ", "うるさい", "だまれ", "黙れ",
    "バカ", "アホ", "知らん", "ムリ", "無理だ",
    "嫌だ", "食う",
    "帰れませんよ", "帰れないよ", "ダメです", "無理です",
  ];
  const casualExactOrBoundary = [
    /(?:^|[、。\s!！?？])(うん|ううん|いいよ|わかった|分かった|ごめん|じゃね|バイバイ|やばい|ヤバい|マジ|ちがう|違う|知らない|しらん|やめて|行こう|いこう|待って|まって|食べて|たべて|飲んで|のんで|座って|すわって|だめ|ダメ|やだ|いやだ|ばか|あほ|くう|くそ|おまえ|あんた)(?=$|[、。\s!！?？ねよぞさだ])/g,
    /(だよ|だね|だぜ|だぞ|じゃん|っす|なのよ|ってば|しろ|行け|ないよ|あるよ|いるよ|するよ|だよな|かな)(?=$|[、。\s!！?？])/g,
  ];

  const foundRude = [];
  for (const term of rudeTerms) {
    if (workingText.includes(term)) foundRude.push(term);
  }
  const foundCasual = [];
  for (const re of casualExactOrBoundary) {
    const ms = workingText.match(re) || [];
    for (const m of ms) {
      const cleaned = stripPunct(m);
      if (cleaned && !foundCasual.includes(cleaned)) foundCasual.push(cleaned);
    }
  }

  // High Keigo & Standard Polite Detection
  const highKeigoPatterns = [
    "いたします", "いたしましょう", "いたしました", "ございます", "ございました",
    "おります", "おりました", "参りました", "まいりました", "参ります", "まいります",
    "申し上げます", "もうしあげます", "申します", "もうします",
    "恐れ入ります", "おそれいります", "申し訳", "もうしわけ",
    "承知", "しょうち", "かしこまりました", "くださいませ", "いらっしゃい",
    "召し上が", "めしあが", "お伺い", "おうかがい", "お預かり", "おあずかり",
    "ご案内", "ごあんない", "お連れ", "おつれ", "お持ち", "おもち",
    "お待ち", "おまち", "お越し", "おこし", "いただけますでしょうか",
    "よろしいでしょうか", "いかがでしょうか", "させて", "幸いです", "さいわいです",
    "貴施設", "きしせつ", "御社", "おんしゃ", "失礼いたします", "しつれいいたします",
    "おっしゃって", "ご安心", "ごあんしん", "お掛け", "おかけ",
    "お探し", "おさがし", "お飲み", "おのみ", "お寛ぎ", "おくつろぎ",
  ];
  const standardPolitePatterns = [
    "ます", "ました", "ません", "ましょう", "です", "でした", "でしょうか", "ください",
  ];

  const highKeigoHits = highKeigoPatterns.filter(
    (p) => workingText.includes(p) || canonicalUser.includes(toCanonicalHiragana(p))
  );
  const standardPoliteHits = standardPolitePatterns.filter(
    (p) => workingText.includes(p) || canonicalUser.includes(p)
  );
  const hasAnyPoliteness = highKeigoHits.length > 0 || standardPoliteHits.length > 0;

  // Immediate fail for pure rude / casual speech without serious Keigo
  if ((foundRude.length > 0 || foundCasual.length > 0) && highKeigoHits.length === 0) {
    const flagged = [...foundRude, ...foundCasual].slice(0, 3);
    const rudeScore = Math.max(8, Math.min(26, 20 - foundRude.length * 6 - foundCasual.length * 4));
    return {
      score: rudeScore,
      passed: false,
      category: "rude_casual",
      level: "Too Casual / Rude (Fail)",
      politeness_my: `သူငယ်ချင်းပြောစကား/ရိုင်းစိုင်းသောအသုံးအနှုန်း (${flagged.join(" / ")}) ပါဝင်နေပါသည်။ ဂျပန်လုပ်ငန်းခွင်နှင့် အင်တာဗျူးတွင် လုံးဝအသုံးမပြုရပါ။`,
      politeness_en: `Casual or impolite speech (${flagged.join(" / ")}) detected. Tameguchi is unacceptable in Japanese SSW workplaces and interviews.`,
      matched_markers: [],
      missing_markers: markers,
      tip_my: `です/ます နှင့် Keigo (${markers.slice(0, 3).join(" / ") || "失礼いたします / 承知いたしました"}) ဖြင့် ယဉ်ကျေးစွာ ပြန်လည်ဖြေဆိုပါ။`,
      tip_en: `Replace casual phrases with polite Keigo such as: ${markers.slice(0, 3).join(" / ") || "失礼いたします / 承知いたしました"}.`,
      graded_by: "rubric-engine-v2",
    };
  }

  // Marker matching (Exact + Canonical Hiragana + Natural Keigo Synonyms)
  const matchedMarkers = [];
  const missingMarkers = [];
  let markerCreditSum = 0;

  for (const m of markers) {
    const canonMarker = toCanonicalHiragana(m);
    if (workingText.includes(m) || (canonMarker.length >= 2 && canonicalUser.includes(canonMarker))) {
      matchedMarkers.push(m);
      markerCreditSum += 1.0;
      continue;
    }
    const syns = KEIGO_MARKER_SYNONYMS[m] || [];
    const synHit = syns.some((syn) => canonicalUser.includes(stripPunct(syn)));
    if (synHit) {
      matchedMarkers.push(m);
      markerCreditSum += 0.85;
      continue;
    }
    missingMarkers.push(m);
  }

  // Scenario Relevance Check (stems + canonical bigram overlap)
  const stems = extractScenarioStems(modelAnswerJa, promptJa);
  let stemHits = 0;
  for (const st of stems) {
    if (workingText.includes(st) || canonicalUser.includes(st)) {
      stemHits++;
    }
  }
  const uniqueStemTarget = Math.max(3, Math.min(8, Math.ceil(stems.length / 2)));
  const stemRatio = Math.min(1, stemHits / uniqueStemTarget);
  const bgSim = bigramSimilarity(canonicalUser, canonicalModel);

  // Recognized minimal polite acknowledgements (e.g. "はい", "わかりました", "すみません")
  const minimalPoliteAcks = [
    "はい", "わかりました", "分かりました", "すみません", "ありがとうございます",
    "ありがとうございました", "しつれいします", "失礼します", "しょうちしました",
    "承知しました", "かしこまりました", "だいじょうぶです", "大丈夫です", "よろしくおねがいします",
  ];
  const isMinimalPoliteAck = minimalPoliteAcks.some(
    (ack) => canonicalUser === toCanonicalHiragana(ack) || (jpLen <= 10 && canonicalUser.includes(toCanonicalHiragana(ack)))
  );

  // Check completely too-short non-polite Japanese (e.g. "あ", "ねこ", "いぬ")
  if (jpLen <= 4 && !isMinimalPoliteAck && matchedMarkers.length === 0) {
    return {
      score: 12,
      passed: false,
      category: "too_short",
      level: "Too Short / Incomplete",
      politeness_my: "ဖြေဆိုချက် အလွန်တိုတောင်းပြီး ယဉ်ကျေးသော Keigo ဝါကျ မဖြစ်သေးပါ။",
      politeness_en: "Response is far too short and lacks polite Japanese Keigo.",
      matched_markers: [],
      missing_markers: markers,
      tip_my: `အခြေအနေနှင့်ကိုက်ညီသော Keigo စကားစုများ (${markers.join(" / ")}) ထည့်သွင်း၍ ဝါကျအပြည့်အစုံ ဖြေဆိုပါ။`,
      tip_en: `Write or speak a full polite sentence using: ${markers.join(" / ")}.`,
      graded_by: "rubric-engine-v2",
    };
  }

  // Minimal polite acknowledgement only (e.g. "はい", "はい、わかりました") -> 40-50 (Needs Improvement, NOT Pass!)
  if (isMinimalPoliteAck && jpLen <= 10 && matchedMarkers.length === 0 && stemHits === 0) {
    const partialScore = jpLen <= 3 ? 40 : 48;
    return {
      score: partialScore,
      passed: false,
      category: "partial_polite",
      level: "Too Brief (Needs Keigo)",
      politeness_my: "အခြေခံတုံ့ပြန်မှု ယဉ်ကျေးသော်လည်း အလွန်တိုတောင်းနေပြီး အခြေအနေအတွက် လိုအပ်သော Keigo စကားစုများ မပါဝင်သေးပါ။",
      politeness_en: "Basic polite acknowledgement, but far too brief — missing key workplace Keigo and response details for this scenario.",
      matched_markers: [],
      missing_markers: markers,
      tip_my: `ဤအခြေအနေတွင် ပါဝင်သင့်သော Keigo စကားစုများ - ${markers.join(" / ")}။ စံပြအဖြေကို နားထောင်ပြီး ဝါကျအပြည့်အစုံ ပြန်ပြောကြည့်ပါ။`,
      tip_en: `Add the key Keigo phrases for this situation: ${markers.join(" / ")}. Listen to the model answer and expand into a full polite reply.`,
      graded_by: "rubric-engine-v2",
    };
  }

  // No politeness at all (plain casual/statement Japanese)
  if (!hasAnyPoliteness && matchedMarkers.length === 0) {
    return {
      score: 22,
      passed: false,
      category: "rude_casual",
      level: "No Politeness (Fail)",
      politeness_my: "ယဉ်ကျေးသောအဆုံးသတ် (です/ます သို့မဟုတ် いたします/ございます) လုံးဝမပါဝင်ပါ။ ဂျပန်လုပ်ငန်းခွင်တွင် ရိုးရိုးစကားဖြင့် မဖြေဆိုရပါ။",
      politeness_en: "No polite endings (です/ます or Keigo forms like いたします/ございます) were found. Plain casual speech will fail SSW interviews.",
      matched_markers: [],
      missing_markers: markers,
      tip_my: `အနည်းဆုံး です/ます နှင့် အဓိက Keigo စကားစုများ (${markers.join(" / ")}) ကို ထည့်သွင်းဖြေဆိုပါ။`,
      tip_en: `Rewrite using polite Keigo endings and scenario markers: ${markers.join(" / ")}.`,
      graded_by: "rubric-engine-v2",
    };
  }

  // Off-topic / unrelated Japanese check
  if (matchedMarkers.length === 0 && stemHits === 0 && bgSim < 0.14) {
    return {
      score: 24,
      passed: false,
      category: "off_topic",
      level: "Off-Topic Response (Fail)",
      politeness_my: "ဂျပန်စကားဖြစ်သော်လည်း ယခုမေးခွန်း/အခြေအနေနှင့် မသက်ဆိုင်သော အဖြေဖြစ်နေပါသည်။ မေးခွန်းကို ပြန်ဖတ်ပြီး သက်ဆိုင်ရာ Keigo ဖြင့် ဖြေဆိုပါ။",
      politeness_en: "Your Japanese response does not address this specific interview/workplace scenario.",
      matched_markers: [],
      missing_markers: markers,
      tip_my: `ယခုအခြေအနေအတွက် လိုအပ်သော စကားစုများ - ${markers.join(" / ")}။`,
      tip_en: `Address the interviewer's prompt directly using phrases like: ${markers.join(" / ")}.`,
      graded_by: "rubric-engine-v2",
    };
  }

  // Compute balanced 100-pt score for genuine on-topic polite attempts
  const politeBase = hasAnyPoliteness ? 22 : 0;
  const markerRatio = markers.length > 0 ? Math.min(1, markerCreditSum / markers.length) : 0;
  const markerPoints = Math.round(markerRatio * 42);
  const relevancePoints = Math.min(16, Math.round(stemRatio * 12 + Math.min(1, bgSim * 2.2) * 8));
  const highKeigoPts = Math.min(10, highKeigoHits.length * 3);
  const stdPolitePts = Math.min(4, standardPoliteHits.length * 2);
  const keigoPoints = Math.min(14, highKeigoPts + stdPolitePts);
  const lengthPoints = jpLen >= 35 ? 6 : jpLen >= 22 ? 4 : jpLen >= 12 ? 3 : jpLen >= 8 ? 1 : 0;

  let score = politeBase + markerPoints + relevancePoints + keigoPoints + lengthPoints;

  // Apply strict structural guardrails so single chips or casual slips NEVER pass (>= 68)
  if (jpLen < 12) {
    score = Math.min(score, 50);
  } else if (jpLen < 18 && matchedMarkers.length < 2) {
    score = Math.min(score, 58);
  }
  if (matchedMarkers.length === 0 && stemHits < 3) {
    score = Math.min(score, 56);
  }
  if (foundRude.length > 0) {
    score = Math.min(score - 25, 25);
  } else if (foundCasual.length > 0) {
    score = Math.min(score - 16, 58);
  }

  score = Math.max(10, Math.min(100, Math.round(score)));
  const passed = score >= 68;

  let category = "needs_keigo";
  let level = "Needs Keigo Polish";
  let politeness_my = "ယဉ်ကျေးမှုအခြေခံရှိသော်လည်း ဂျပန်လုပ်ငန်းခွင် SSW အောင်မှတ် (68+) ရရှိရန် အဓိက Keigo စကားစုနှင့် အကြောင်းအရာ ပိုမိုပြည့်စုံရန် လိုအပ်ပါသည်။";
  let politeness_en = "Partial polite attempt, but not yet SSW pass level (68+). Expand your response with the missing workplace Keigo markers.";

  if (score >= 85) {
    category = "interview_ready";
    level = "Interview Ready (SSW Pass)";
    politeness_my = "အလွန်ကောင်းမွန်ပါသည်။ ဂျပန်လုပ်ငန်းခွင်နှင့် SSW အင်တာဗျူးတွင် ယုံကြည်စိတ်ချစွာ အသုံးပြုနိုင်သော ယဉ်ကျေးသည့် Keigo အဆင့်ဖြစ်ပါသည်။";
    politeness_en = "Excellent! Professional, interview-ready Japanese Keigo with strong scenario relevance and politeness.";
  } else if (score >= 68) {
    category = "polite_pass";
    level = "Polite Keigo (Pass)";
    politeness_my = "ကောင်းမွန်ပါသည်။ ယဉ်ကျေးသော Keigo ဖြင့် အခြေအနေနှင့်ကိုက်ညီအောင် ဖြေဆိုနိုင်ပါသည်။ ကျန်ရှိသော စကားစုအချို့ထပ်ဖြည့်ပါက အမှတ်ပြည့်ရရှိပါမည်။";
    politeness_en = "Good job! Polite and context-appropriate Keigo (Passed). Adding the remaining key markers will make it top-tier.";
  } else if (foundCasual.length > 0 || foundRude.length > 0) {
    category = "rude_casual";
    level = "Casual Mix (Needs Fix)";
    politeness_my = `ယဉ်ကျေးစကားအချို့ပါသော်လည်း သာမန်စကား (${[...foundRude, ...foundCasual].slice(0, 2).join(" / ")}) ရောနှောနေပါသည်။ အစအဆုံး Keigo ဖြင့်သာ ပြောဆိုပါ။`;
    politeness_en = `Mixed casual phrasing (${[...foundRude, ...foundCasual].slice(0, 2).join(" / ")}) detected inside your reply. Keep the entire response in polite Keigo.`;
  } else if (jpLen < 12) {
    category = "too_short";
    level = "Incomplete Fragment";
    politeness_my = "Keigo စကားစုအနည်းငယ်သာပါဝင်ပြီး ဝါကျမပြည့်စုံသေးပါ။ မေးခွန်းကို အပြည့်အစုံ ယဉ်ကျေးစွာ ပြန်ဖြေပေးပါ။";
    politeness_en = "This is only a short fragment. Build a complete polite sentence addressing the interviewer's prompt.";
  }

  let tip_my = missingMarkers.length > 0
    ? `ထပ်ဖြည့်သင့်သော အဓိက Keigo စကားစုများ - ${missingMarkers.join(" / ")}။ စံပြအဖြေကို နားထောင်ပြီး ဝါကျအပြည့်အစုံ လေ့ကျင့်ပါ။`
    : "အဓိက Keigo စကားစုအားလုံး ပါဝင်ပါသည်။ အသံထွက်တည်ငြိမ်မှုနှင့် ယုံကြည်မှုရှိသောလေသံဖြင့် ဆက်လက်လေ့ကျင့်ပါ။";
  let tip_en = missingMarkers.length > 0
    ? `Key Keigo phrases to add: ${missingMarkers.join(" / ")}. Listen to the model reply and practice speaking the full sentence.`
    : "All key Keigo markers matched! Keep practicing smooth delivery and natural intonation.";

  if (convertedFromRomaji && passed) {
    tip_my += " (Romaji ဖြင့် ဖြေဆိုမှုကို လက်ခံစစ်ဆေးပေးထားပါသည် — ဂျပန်အသံဖမ်း သို့မဟုတ် ဂျပန်စာဖြင့်လည်း လေ့ကျင့်ကြည့်ပါ။)";
    tip_en += " (Graded from Romaji — try speaking with the mic or typing in Japanese script too!)";
  }

  return {
    score,
    passed,
    category,
    level,
    politeness_my,
    politeness_en,
    matched_markers: matchedMarkers,
    missing_markers: missingMarkers,
    tip_my,
    tip_en,
    graded_by: "rubric-engine-v2",
  };
}

function stripEmojis(str) {
  return String(str || "")
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}]/gu, "")
    .trim();
}

// ===== WORK-IN-JAPAN JLPT N5-N1 WRITING GRADER & AI SENSEI CHAT ENGINES (Zero-Emoji) =====

function normalizeJlptLevel(raw) {
  const up = String(raw || "N5").trim().toUpperCase();
  return VALID_JLPT_LEVELS.has(up) ? up : "N5";
}

function precheckJapaneseInput(rawInput, level = "N5") {
  const raw = String(rawInput || "").trim();
  if (!raw || stripPunct(raw).length === 0) {
    return {
      blocked: true,
      reason: "empty",
      score: 0,
      workingText: "",
      jpLen: 0,
      convertedFromRomaji: false,
      feedback_my: "ဂျပန်စာဖြင့် အရင်ဖြေဆိုပေးပါ။",
      feedback_en: "Please enter your Japanese answer first.",
    };
  }
  const jpMatches = raw.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || [];
  const myMatches = raw.match(/[\u1000-\u109F]/g) || [];
  const allowedLatin = /\b(?:N[1-5]|SSW|JFT|LINE|SOP|IT|PR|NDA|HSP|HR|CEO|AM|PM|5S|HACCP|1F|2F|3F|PC|URL|OK|NG)\b/gi;
  const latinLeftover = raw.replace(allowedLatin, "").match(/[A-Za-z]/g) || [];

  let workingText = raw;
  let convertedFromRomaji = false;

  if (jpMatches.length === 0) {
    if (myMatches.length > 0) {
      return {
        blocked: true,
        reason: "non_japanese",
        score: 5,
        workingText: "",
        jpLen: 0,
        convertedFromRomaji: false,
        feedback_my: "မြန်မာစာဖြင့် ရိုက်ထည့်ထားပါသည်။ ဂျပန်စာ (Hiragana / Katakana / Kanji) ဖြင့် ဖြေဆိုပေးပါ။",
        feedback_en: "Burmese text detected. Please answer in Japanese script (Hiragana, Katakana, or Kanji).",
      };
    }
    const romaji = level === "N5" ? tryStrictRomajiToHiragana(raw) : null;
    if (!romaji) {
      return {
        blocked: true,
        reason: "non_japanese",
        score: 0,
        workingText: "",
        jpLen: 0,
        convertedFromRomaji: false,
        feedback_my: "ဂျပန်စာ မဟုတ်သော စာသား (အင်္ဂလိပ်စာ သို့မဟုတ် အဓိပ္ပာယ်မရှိသော စာလုံး) ဖြစ်နေပါသည်။ ဂျပန်ဘာသာဖြင့် ဖြေဆိုပါ။",
        feedback_en: "Non-Japanese text or gibberish detected. Please reply in proper Japanese.",
      };
    }
    workingText = romaji;
    convertedFromRomaji = true;
  } else {
    const foreignCount = latinLeftover.length + myMatches.length;
    const jpRatio = jpMatches.length / Math.max(1, jpMatches.length + foreignCount);
    if (jpRatio < 0.6) {
      return {
        blocked: true,
        reason: "non_japanese",
        score: 12,
        workingText: "",
        jpLen: jpMatches.length,
        convertedFromRomaji: false,
        feedback_my: "ဂျပန်စာမဟုတ်သော စကားလုံးများ များစွာရောနှောနေပါသည်။ ဂျပန်ဝါကျအပြည့်အစုံဖြင့် ဖြေဆိုပါ။",
        feedback_en: "Too many non-Japanese characters mixed in. Please write or speak in complete Japanese.",
      };
    }
  }

  const jpOnly = (workingText.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || []).join("");
  const jpLen = jpOnly.length;
  const uniqueJp = new Set(jpOnly.split("")).size;
  if ((jpLen >= 5 && uniqueJp <= 2) || /(.{1,3})\1{3,}/.test(jpOnly)) {
    return {
      blocked: true,
      reason: "spam",
      score: 10,
      workingText,
      jpLen,
      convertedFromRomaji,
      feedback_my: "ထပ်တလဲလဲရိုက်ထားသော အဓိပ္ပာယ်မရှိသည့် စာသားဖြစ်နေပါသည်။ အခြေအနေနှင့်ကိုက်ညီသော ဂျပန်ဝါကျ ရေးသားပါ။",
      feedback_en: "Repeated/spam characters detected. Please write a genuine Japanese sentence.",
    };
  }

  return {
    blocked: false,
    reason: "ok",
    score: 0,
    workingText,
    jpLen,
    convertedFromRomaji,
    feedback_my: "",
    feedback_en: "",
  };
}

function detectRudeOrCasual(text) {
  const rudeTerms = [
    "お前", "てめえ", "うるさい", "だまれ", "黙れ",
    "バカ", "アホ", "知らん", "ムリ", "無理だ", "嫌だ", "食う",
  ];
  const casualRegexes = [
    /(?:^|[、。\s!！?？])(うん|ううん|いいよ|わかった|分かった|ごめん|じゃね|バイバイ|やばい|ヤバい|マジ|ちがう|違う|知らない|しらん|やめて|だめ|ダメ|やだ|いやだ|ばか|あほ|おまえ|あんた)(?=$|[、。\s!！?？ねよぞさだ])/g,
    /(だよ|だね|だぜ|だぞ|じゃん|っす|なのよ|ってば|しろ|行け|ないよ|あるよ|いるよ|するよ)(?=$|[、。\s!！?？])/g,
  ];
  const found = [];
  for (const r of rudeTerms) {
    if (text.includes(r) && !found.includes(r)) found.push(r);
  }
  for (const re of casualRegexes) {
    const ms = text.match(re) || [];
    for (const m of ms) {
      const c = stripPunct(m);
      if (c && !found.includes(c)) found.push(c);
    }
  }
  return found;
}

function deterministicWritingGrade({
  level = "N5",
  task_type = "work_message",
  prompt_my = "",
  prompt_ja = "",
  model_answer_ja = "",
  required_patterns = [],
  user_text_ja = "",
}) {
  const lvl = normalizeJlptLevel(level);
  const patterns = Array.isArray(required_patterns)
    ? required_patterns.map((p) => String(p || "").trim()).filter(Boolean)
    : [];
  const modelJa = stripEmojis(model_answer_ja || "");
  const pre = precheckJapaneseInput(user_text_ja, lvl);

  if (pre.blocked) {
    return {
      blocked: true,
      score: pre.score,
      passed: false,
      grammar_score: pre.score,
      naturalness_score: pre.score,
      politeness_score: pre.score,
      feedback_my: pre.feedback_my,
      feedback_en: pre.feedback_en,
      corrected_ja: modelJa || "申し訳ございませんが、確認いたします。",
      key_fix_my:
        patterns.length > 0
          ? `လိုအပ်သော သဒ္ဒါပုံစံများ (${patterns.join(" / ")}) ကို ထည့်သွင်း၍ ဂျပန်လို ရေးသားပါ။`
          : "ဂျပန်လုပ်ငန်းခွင်သုံး ယဉ်ကျေးသော ဝါကျအပြည့်အစုံ (です・ます) ဖြင့် ရေးသားပါ။",
      graded_by: "rubric-writing-v1",
    };
  }

  const text = pre.workingText;
  const jpLen = pre.jpLen;
  const canonUser = toCanonicalHiragana(text);
  const canonModel = toCanonicalHiragana(modelJa);

  const minLenByLevel = { N5: 10, N4: 16, N3: 24, N2: 34, N1: 42 };
  const targetMinLen = minLenByLevel[lvl] || 14;

  // Match required patterns (flexible: exact, stripped tilde, canonical hiragana)
  const matched = [];
  const missing = [];
  for (const pat of patterns) {
    const cleanPat = pat.replace(/^[〜~・\s]+|[〜~・\s]+$/g, "");
    const parts = cleanPat.split(/[・/／\s]+/).filter((x) => x.length >= 1);
    const canonPat = toCanonicalHiragana(cleanPat);
    const hit =
      (cleanPat && text.includes(cleanPat)) ||
      (canonPat.length >= 2 && canonUser.includes(canonPat)) ||
      (parts.length > 0 &&
        parts.some(
          (pt) =>
            pt.length >= 2 &&
            (text.includes(pt) || canonUser.includes(toCanonicalHiragana(pt)))
        ));
    if (hit) matched.push(pat);
    else missing.push(pat);
  }

  const foundCasual = detectRudeOrCasual(text);
  const keigoMarkers = [
    "いたします", "いたしました", "ございます", "おります", "申し訳", "恐れ入りますが",
    "お手数ですが", "承知", "よろしくお願い", "ご確認", "ご報告", "いただけます",
    "でしょうか", "存じます", "幸いです", "失礼いたします", "お疲れ様です", "お世話になって",
  ];
  const politeEndings = ["ます", "ました", "ません", "ましょう", "です", "でした", "ください", "でしょうか"];
  const keigoCount = keigoMarkers.filter((k) => text.includes(k) || canonUser.includes(toCanonicalHiragana(k))).length;
  const politeCount = politeEndings.filter((k) => text.includes(k)).length;
  const hasParticles = /[はがをにでへとからまで]/.test(text);
  const hasPunct = /[。、]/.test(text);

  const stems = extractScenarioStems(modelJa, prompt_ja);
  let stemHits = 0;
  for (const st of stems) {
    if (text.includes(st) || canonUser.includes(st)) stemHits++;
  }
  const stemRatio = stems.length > 0 ? Math.min(1, stemHits / Math.max(2, Math.ceil(stems.length * 0.45))) : 0.5;
  const bgSim = modelJa ? bigramSimilarity(canonUser, canonModel) : 0.35;

  const patternRatio = patterns.length > 0 ? matched.length / patterns.length : 0.65;
  const lengthRatio = Math.min(1, jpLen / targetMinLen);

  // Sub-scores (0-100)
  let grammarScore = Math.round(
    28 +
      patternRatio * 42 +
      (hasParticles ? 14 : 0) +
      lengthRatio * 12 +
      (hasPunct ? 4 : 0)
  );
  let naturalnessScore = Math.round(
    24 +
      stemRatio * 34 +
      Math.min(1, bgSim * 2.1) * 26 +
      lengthRatio * 16
  );
  let politenessScore = 30;
  if (lvl === "N5" || lvl === "N4") {
    politenessScore = Math.min(100, 32 + politeCount * 18 + keigoCount * 14);
  } else {
    politenessScore = Math.min(100, 24 + politeCount * 12 + keigoCount * 20);
  }

  if (foundCasual.length > 0) {
    politenessScore = Math.max(15, politenessScore - foundCasual.length * 28);
    grammarScore = Math.max(25, grammarScore - 10);
  }
  if (jpLen < Math.max(6, Math.floor(targetMinLen * 0.45))) {
    grammarScore = Math.min(grammarScore, 52);
    naturalnessScore = Math.min(naturalnessScore, 48);
  }
  if (patterns.length > 0 && matched.length === 0 && stemHits === 0 && bgSim < 0.14) {
    grammarScore = Math.min(grammarScore, 34);
    naturalnessScore = Math.min(naturalnessScore, 30);
  }

  grammarScore = Math.max(10, Math.min(100, grammarScore));
  naturalnessScore = Math.max(10, Math.min(100, naturalnessScore));
  politenessScore = Math.max(10, Math.min(100, politenessScore));

  let score = Math.round(grammarScore * 0.4 + naturalnessScore * 0.3 + politenessScore * 0.3);
  if (foundCasual.length > 0 && keigoCount === 0) {
    score = Math.min(score, 54);
  }
  if (jpLen < 6) {
    score = Math.min(score, 42);
  }
  const passed = score >= 68;

  let feedback_my = "";
  let feedback_en = "";
  let key_fix_my = "";

  if (foundCasual.length > 0) {
    feedback_my = `လုပ်ငန်းခွင်သုံးစာတွင် သာမန်/ရိုင်းသောစကား (${foundCasual.slice(0, 3).join(" / ")}) ပါဝင်နေပါသည်။ ${lvl} အဆင့် ဂျပန်လုပ်ငန်းခွင်တွင် ယဉ်ကျေးသော です・ます သို့မဟုတ် Keigo ဖြင့်သာ ရေးသားရပါမည်။`;
    feedback_en = `Casual phrasing (${foundCasual.slice(0, 3).join(", ")}) detected. Japan workplace ${lvl} ${task_type} writing requires polite register.`;
    key_fix_my = `သာမန်အသုံးအနှုန်းများကို ဖယ်ရှားပြီး ${missing.length > 0 ? missing.slice(0, 3).join(" / ") : "です・ます / いたします"} ဖြင့် ပြန်လည်ရေးသားပါ။`;
  } else if (score >= 85) {
    feedback_my = `အလွန်ကောင်းမွန်ပါသည်။ ${lvl} အဆင့် ဂျပန်လုပ်ငန်းခွင်တွင် တိုက်ရိုက်အသုံးပြုနိုင်သော သဒ္ဒါ၊ ယဉ်ကျေးမှုနှင့် သဘာဝကျမှု ပြည့်စုံပါသည်။`;
    feedback_en = `Excellent ${lvl} workplace Japanese! Grammar, natural flow, and politeness are ready for real jobs in Japan.`;
    key_fix_my =
      missing.length > 0
        ? `ပိုမိုပြည့်စုံစေရန် ${missing.slice(0, 2).join(" / ")} ပုံစံကိုပါ ထည့်သွင်းလေ့ကျင့်ကြည့်ပါ။`
        : "စံပြအဖြေနှင့် နှိုင်းယှဉ်ပြီး ခန်းဂျီးစာလုံးပေါင်းနှင့် စာပိုဒ်ဖွဲ့စည်းပုံကို ထပ်မံလေ့လာပါ။";
  } else if (passed) {
    feedback_my = `ကောင်းမွန်ပါသည်။ ${lvl} အောင်မှတ် ရရှိပြီး ဆိုလိုရင်းရှင်းလင်းပါသည်။ လုပ်ငန်းခွင်အဆင့် ပိုမိုသပ်ရပ်စေရန် အောက်ပါအချက်ကို ပြင်ဆင်ကြည့်ပါ။`;
    feedback_en = `Good pass at ${lvl} level! Meaning is clear; polish the missing patterns for supervisor-grade accuracy.`;
    key_fix_my =
      missing.length > 0
        ? `ထပ်ဖြည့်သင့်သော သဒ္ဒါပုံစံများ - ${missing.slice(0, 3).join(" / ")}။`
        : "ဝါကျအဆုံးသတ် ယဉ်ကျေးမှုနှင့် လုပ်ငန်းခွင်ဝေါဟာရများကို စံပြအဖြေအတိုင်း ထပ်မံတိုးမြှင့်ပါ။";
  } else {
    feedback_my = `${lvl} အဆင့် အောင်မှတ် (68+) မပြည့်သေးပါ။ စာကြောင်းတိုလွန်းခြင်း သို့မဟုတ် အဓိကသဒ္ဒါပုံစံများ မပါဝင်သေးခြင်း ဖြစ်နိုင်ပါသည်။`;
    feedback_en = `Below ${lvl} pass threshold (68+). Expand into a complete workplace Japanese response using the required patterns.`;
    key_fix_my =
      missing.length > 0
        ? `မဖြစ်မနေ ထည့်သွင်းရမည့် ပုံစံများ - ${missing.slice(0, 3).join(" / ")}။${prompt_my ? "" : ""}`
        : `အနည်းဆုံး ဂျပန်စာလုံး ${targetMinLen} လုံးခန့်ဖြင့် ယဉ်ကျေးသော ဝါကျအပြည့်အစုံ ရေးသားပါ။`;
  }

  return {
    blocked: false,
    score,
    passed,
    grammar_score: grammarScore,
    naturalness_score: naturalnessScore,
    politeness_score: politenessScore,
    feedback_my: stripEmojis(feedback_my),
    feedback_en: stripEmojis(feedback_en),
    corrected_ja: modelJa || text,
    key_fix_my: stripEmojis(key_fix_my),
    graded_by: "rubric-writing-v1",
  };
}

function deterministicSenseiTurn({
  level = "N5",
  industry = "all",
  scenario_title = "",
  role_persona = "",
  history = [],
  user_text_ja = "",
  turn_index = 0,
  expected_markers = [],
  model_reply_ja = "",
}) {
  const lvl = normalizeJlptLevel(level);
  const turn = Math.max(0, Math.round(Number(turn_index || 0)));
  const markers = Array.isArray(expected_markers)
    ? expected_markers.map((m) => String(m || "").trim()).filter(Boolean)
    : [];
  const pre = precheckJapaneseInput(user_text_ja, lvl);

  const industryHintMy = {
    care: "介護 (သက်ကြီးရွယ်အိုစောင့်ရှောက်ရေး)",
    hospitality: "外食・宿泊 (စားသောက်ဆိုင်/ဟိုတယ်)",
    factory: "製造・物流 (စက်ရုံ/ကုန်စည်ပို့ဆောင်ရေး)",
    construction: "建設・農業 (ဆောက်လုပ်ရေး/စိုက်ပျိုးရေး)",
    it_office: "IT・技人国 (ရုံး/အင်ဂျင်နီယာ)",
    all: "ဂျပန်လုပ်ငန်းခွင်",
  }[String(industry || "all")] || "ဂျပန်လုပ်ငန်းခွင်";

  if (pre.blocked) {
    const gentleByLevel = {
      N5: {
        ja: "すみません、もう一度ゆっくり日本語で言ってください。",
        rd: "すみません、もういちどゆっくりにほんごでいってください。",
        my: "တောင်းပန်ပါတယ်၊ ဂျပန်လို ဖြည်းဖြည်းချင်း နောက်တစ်ခေါက် ပြောပြပေးပါ။",
      },
      N4: {
        ja: "すみません、日本語でもう一度はっきり教えていただけますか。",
        rd: "すみません、にほんごでもういちどはっきりおしえていただけますか。",
        my: "တောင်းပန်ပါတယ်၊ ဂျပန်လို ရှင်းရှင်းလင်းလင်း နောက်တစ်ခေါက် ပြောပြပေးနိုင်မလား။",
      },
      N3: {
        ja: "恐れ入りますが、日本語で状況をもう一度ご説明いただけますか。",
        rd: "おそれいりますが、にほんごでじょうきょうをもういちどごせつめいいただけますか。",
        my: "အားနာပါတယ်၊ အခြေအနေကို ဂျပန်လို နောက်တစ်ခေါက် ရှင်းပြပေးနိုင်မလား။",
      },
      N2: {
        ja: "恐れ入りますが、敬語を使って日本語で改めてご回答いただけますでしょうか。",
        rd: "おそれいりますが、けいごをつかってにほんごであらためてごかいとういただけますでしょうか。",
        my: "အားနာပါတယ်၊ ယဉ်ကျေးသော Keigo ဖြင့် ဂျပန်လို ပြန်လည်ဖြေကြားပေးနိုင်မလား။",
      },
      N1: {
        ja: "恐れ入りますが、ビジネス日本語にて要点を明確にお伝えいただけますでしょうか。",
        rd: "おそれいりますが、びじねすにほんごにてようてんをめいかくにおつたえいただけますでしょうか。",
        my: "အားနာပါတယ်၊ လုပ်ငန်းသုံး ဂျပန်ဘာသာဖြင့် အဓိကအချက်ကို ရှင်းလင်းစွာ ပြန်ပြောပေးပါ။",
      },
    }[lvl];
    return {
      blocked: true,
      reply_ja: gentleByLevel.ja,
      reply_reading: gentleByLevel.rd,
      reply_my: gentleByLevel.my,
      coaching_my: pre.feedback_my,
      score: pre.score,
      passed_turn: false,
      next_hint_my:
        markers.length > 0
          ? `ဤအဆင့်အတွက် အသုံးဝင်သော စကားစုများ - ${markers.slice(0, 3).join(" / ")}။`
          : `${lvl} အဆင့် ${industryHintMy} တွင် ယဉ်ကျေးသော です・ます ဝါကျဖြင့် ပြန်ဖြေကြည့်ပါ။`,
      graded_by: "sensei-engine-v1",
    };
  }

  const text = pre.workingText;
  const jpLen = pre.jpLen;
  const canonUser = toCanonicalHiragana(text);
  const foundCasual = detectRudeOrCasual(text);

  const politeHits = ["ます", "ました", "ません", "ましょう", "です", "でした", "ください", "でしょうか"].filter((p) =>
    text.includes(p)
  ).length;
  const keigoHits = [
    "いたします", "ございます", "おります", "申し訳", "承知", "かしこまりました",
    "恐れ入りますが", "よろしくお願い", "お疲れ様", "失礼いたします", "いただけます",
  ].filter((p) => text.includes(p) || canonUser.includes(toCanonicalHiragana(p))).length;

  let markerHits = 0;
  const missingMarkers = [];
  for (const m of markers) {
    const cm = toCanonicalHiragana(m);
    if (text.includes(m) || (cm.length >= 2 && canonUser.includes(cm))) {
      markerHits++;
    } else {
      missingMarkers.push(m);
    }
  }

  const markerScore = markers.length > 0 ? Math.round((markerHits / markers.length) * 32) : 22;
  const politeScore = lvl === "N5" || lvl === "N4"
    ? Math.min(30, politeHits * 14 + keigoHits * 12)
    : Math.min(34, politeHits * 10 + keigoHits * 16);
  const lengthScore = jpLen >= 26 ? 24 : jpLen >= 16 ? 20 : jpLen >= 10 ? 15 : jpLen >= 6 ? 9 : 4;
  const modelSim = model_reply_ja ? Math.round(Math.min(14, bigramSimilarity(canonUser, toCanonicalHiragana(model_reply_ja)) * 28)) : 10;

  let score = 14 + markerScore + politeScore + lengthScore + modelSim;
  if (foundCasual.length > 0 && keigoHits === 0) {
    score = Math.min(46, score - 28);
  }
  if (politeHits === 0 && keigoHits === 0) {
    score = Math.min(48, score - 20);
  }
  if (jpLen < 5) {
    score = Math.min(44, score);
  }
  score = Math.max(12, Math.min(100, Math.round(score)));
  const passedTurn = score >= 65;

  const followUps = {
    N5: [
      {
        ja: "はい、よく分かりました。次にお仕事で気をつけることを教えてください。",
        rd: "はい、よくわかりました。つぎにおしごとできをつけることをおしえてください。",
        my: "ဟုတ်ကဲ့၊ ကောင်းကောင်းနားလည်ပါပြီ။ နောက်တစ်ခုအနေနဲ့ အလုပ်မှာ သတိထားရမယ့်အချက်ကို ပြောပြပေးပါ။",
        hint: "「安全に気をつけます」「時間を守ります」 စသည့် ရိုးရှင်းသော ます-form ဖြင့် ဖြေကြည့်ပါ။",
      },
      {
        ja: "いいですね。では、明日もよろしくお願いします。何か質問はありますか。",
        rd: "いいですね。では、あしたもよろしくおねがいします。なにかしつもんはありますか。",
        my: "ကောင်းပါတယ်။ ဒါဆို မနက်ဖြန်လည်း ကြိုးစားပေးပါဦး။ မေးစရာတစ်ခုခု ရှိပါသလား။",
        hint: "「はい、ありがとうございます。よろしくお願いします。」 ဟု ယဉ်ကျေးစွာ အဆုံးသတ်နှုတ်ဆက်ပါ။",
      },
    ],
    N4: [
      {
        ja: "承知しました。もし作業中に分からないことがあったら、どうしますか。",
        rd: "しょうちしました。もしさぎょうちゅうにわからないことがあったら、どうしますか。",
        my: "နားလည်ပါပြီ။ အလုပ်လုပ်နေစဉ် နားမလည်တာရှိလာရင် ဘယ်လိုလုပ်မလဲ။",
        hint: "「すぐ先輩に報告・相談します」「確認してから行います」 (報連相) ကို ထည့်ပြောပါ။",
      },
      {
        ja: "しっかり答えられましたね。シフトや体調管理について一言お願いします。",
        rd: "しっかりこたえられましたね。しふとやたいちょうかんりについてひとことおねがいします。",
        my: "သေချာဖြေဆိုနိုင်ပါတယ်။ အလုပ်ချိန်ဇယားနဲ့ ကျန်းမာရေးဂရုစိုက်မှုအကြောင်း တစ်ခွန်းလောက် ပြောပြပေးပါ။",
        hint: "「体調管理に気をつけて、毎日元気に頑張ります」 ဟု ယုံကြည်မှုရှိရှိ ဖြေဆိုပါ။",
      },
    ],
    N3: [
      {
        ja: "なるほど、よく整理できていますね。再発防止のためにどんな工夫ができますか。",
        rd: "なるほど、よくせいりできていますね。さいはつぼうしのためにどんなくふうができますか。",
        my: "ဟုတ်ကဲ့၊ စနစ်တကျရှင်းပြနိုင်ပါတယ်။ နောက်ထပ်မဖြစ်အောင် ဘယ်လိုနည်းလမ်းတွေ လုပ်ဆောင်နိုင်မလဲ။",
        hint: "「〜ようにします」「チェックリストを確認することで〜」 ဖြင့် ဖြေရှင်းချက်တင်ပြပါ။",
      },
      {
        ja: "チームリーダーとして頼もしいですね。最後に今後の目標を教えてください。",
        rd: "ちーむりーだーとしてたのもしいですね。さいごにこんごのもくひょうをおしえてください。",
        my: "အဖွဲ့ခေါင်းဆောင်အနေနဲ့ အားကိုးရပါတယ်။ နောက်ဆုံးအနေနဲ့ ရှေ့ဆက်ရည်မှန်းချက်ကို ပြောပြပေးပါ။",
        hint: "「特定技能2号や資格取得を目指して貢献したいです」 ဟု ဖြေဆိုပါ။",
      },
    ],
    N2: [
      {
        ja: "ご説明ありがとうございます。コストやスケジュールの面で懸念点はございますか。",
        rd: "ごせつめいありがとうございます。こすとやすけじゅーるのめんできねんてんはございますか。",
        my: "ရှင်းပြပေးမှုအတွက် ကျေးဇူးတင်ပါတယ်။ ကုန်ကျစရိတ်နဲ့ အချိန်ဇယားပိုင်းမှာ စိုးရိမ်စရာအချက် ရှိပါသလား။",
        hint: "「恐れ入りますが、一点だけご相談がございます」「〜を踏まえて調整いたします」 ဟု ဖြေပါ။",
      },
      {
        ja: "大変的確なご提案でした。それでは最終確認として今後の進め方をお聞かせください。",
        rd: "たいへんてきかくなごていあんでした。それではさいしゅうかくにんとしてこんごのすすめかたをおきかせください。",
        my: "အလွန်တိကျကောင်းမွန်တဲ့ အကြံပြုချက်ပါ။ နောက်ဆုံးအတည်ပြုချက်အနေနဲ့ ရှေ့ဆက်လုပ်ငန်းစဉ်ကို ပြောပြပေးပါ။",
        hint: "「承知いたしました。本日中に資料を共有いたします」 ဟု Business Keigo ဖြင့် အဆုံးသတ်ပါ။",
      },
    ],
    N1: [
      {
        ja: "興味深い視点ですね。先方の要望と弊社のリスクをどう折り合いをつけるお考えですか。",
        rd: "きょうみぶかいしてんですね。せんぽうのようぼうとへいしゃのりすくをどうおりあいをつけるおかんがえですか。",
        my: "စိတ်ဝင်စားစရာ အမြင်ပါပဲ။ တစ်ဖက်ကုမ္ပဏီရဲ့ တောင်းဆိုချက်နဲ့ ကျွန်တော်တို့ဘက်က အန္တရာယ်ကို ဘယ်လိုညှိနှိုင်းမလဲ။",
        hint: "「双方にとってメリットがある形を模索しつつ、段階的な合意をご提案いたします」 ဖြင့် ဖြေပါ။",
      },
      {
        ja: "説得力のあるご見解です。本日の協議内容を踏まえ、最終的な合意事項をまとめていただけますか。",
        rd: "せっとくりょくのあるごけんかいです。ほんじつのきょうぎないようをふまえ、さいしゅうてきなごういじこうをまとめていただけますか。",
        my: "ယုံကြည်စိတ်ချရတဲ့ သုံးသပ်ချက်ပါ။ ဒီနေ့ဆွေးနွေးချက်တွေအပေါ် အခြေခံပြီး နောက်ဆုံးသဘောတူညီချက်ကို အကျဉ်းချုပ်ပေးပါ။",
        hint: "「本日の議論を踏まえ、〜をもって合意とさせていただきたく存じます」 ဟု Executive Keigo ဖြင့် ပိတ်ပါ။",
      },
    ],
  };

  const bank = followUps[lvl] || followUps.N5;
  const pick = bank[turn % bank.length];

  let coaching_my = "";
  if (foundCasual.length > 0) {
    coaching_my = `သာမန်စကား (${foundCasual.slice(0, 2).join(" / ")}) ပါဝင်နေပါသည်။ ${lvl} ${industryHintMy} အင်တာဗျူးတွင် ယဉ်ကျေးသော です・ます သို့မဟုတ် Keigo ဖြင့်သာ ပြောဆိုပါ။`;
  } else if (passedTurn) {
    coaching_my =
      missingMarkers.length > 0
        ? `အလှည့်အောင်မြင်ပါသည် (${score}/100)။ ${lvl} အဆင့် ပိုမိုသဘာဝကျစေရန် ${missingMarkers.slice(0, 2).join(" / ")} ကိုပါ ထည့်ပြောကြည့်ပါ။`
        : `အလွန်ကောင်းမွန်ပါသည် (${score}/100)။ ${scenario_title ? `「${scenario_title}」` : industryHintMy} အတွက် ယဉ်ကျေးပြီး ရှင်းလင်းသော ဂျပန်စကားပြောဖြစ်ပါသည်။`;
  } else {
    coaching_my = `အဖြေတိုလွန်းနေခြင်း သို့မဟုတ် ယဉ်ကျေးမှုအဆုံးသတ် မပြည့်စုံသေးပါ (${score}/100)။ ${missingMarkers.length > 0 ? `${missingMarkers.slice(0, 2).join(" / ")} ကို ထည့်၍ ` : ""}ဝါကျအပြည့်အစုံ ပြန်ပြောကြည့်ပါ။`;
  }

  return {
    blocked: false,
    reply_ja: stripEmojis(pick.ja),
    reply_reading: stripEmojis(pick.rd),
    reply_my: stripEmojis(pick.my),
    coaching_my: stripEmojis(coaching_my),
    score,
    passed_turn: passedTurn,
    next_hint_my: stripEmojis(
      !passedTurn && missingMarkers.length > 0
        ? `အကြံပြုစကားစု - ${missingMarkers.slice(0, 3).join(" / ")} ဖြင့် ထပ်မံပြောကြည့်ပါ။`
        : pick.hint
    ),
    graded_by: "sensei-engine-v1",
  };
}

// ===== FREE-PLAN SQLITE DURABLE OBJECT: KYOTO MULTIPLAYER ROOM (HIBERNATION API) =====
const MAX_ROOM_PLAYERS = 24;

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

function normalizeYaw(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.atan2(Math.sin(n), Math.cos(n)) * 100) / 100;
}

export class KyotoRoomDO {
  constructor(state, env) {
    this.state = state;
    this.ctx = state;
    this.env = env;
  }

  async fetch(request) {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const rawRoom = decodeURIComponent(url.pathname.slice("/ws/room/".length).split("/")[0] || "KYOTO-01");
    const roomId = rawRoom.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24) || "KYOTO-01";

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const existingSockets = this.ctx.getWebSockets();
    if (existingSockets.length >= MAX_ROOM_PLAYERS) {
      server.accept();
      try {
        server.send(JSON.stringify({ t: "room_full", maxPlayers: MAX_ROOM_PLAYERS, roomId }));
        server.close(4029, "room_full");
      } catch (_) {}
      return new Response(null, { status: 101, webSocket: client });
    }

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      roomId,
      joined: false,
      id: "",
      name: "Kyoto Trainee",
      level: 1,
      isPro: false,
      outfitId: "starter_trainee",
      x: 0,
      y: 0,
      z: 24,
      yaw: 0,
      spd: 0,
      bike: false,
      town: "town1",
      lastChatAt: 0,
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  broadcast(senderWs, payload, targetId = "") {
    const encoded = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      if (sock === senderWs) continue;
      let peer;
      try {
        peer = sock.deserializeAttachment();
      } catch (_) {
        continue;
      }
      if (!peer || !peer.joined || !peer.id) continue;
      if (targetId && peer.id !== targetId) continue;
      try {
        sock.send(encoded);
      } catch (_) {
        // Stale socket cleaned up on close/error
      }
    }
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string" || message.length > 2048) return;
    let msg;
    try {
      msg = JSON.parse(message);
    } catch (_) {
      return;
    }
    if (!msg || typeof msg !== "object") return;

    const meta = ws.deserializeAttachment() || {
      roomId: "KYOTO-01",
      joined: false,
      id: "",
      name: "Kyoto Trainee",
      level: 1,
      isPro: false,
      outfitId: "starter_trainee",
      x: 0,
      y: 0,
      z: 24,
      yaw: 0,
      spd: 0,
      bike: false,
      town: "town1",
      lastChatAt: 0,
    };

    const type = String(msg.t || "");

    if (type === "hello") {
      const cleanId = String(msg.id || "").replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, 48) || randomCode("P", 6);
      const cleanName = stripEmojis(String(msg.name || "Kyoto Trainee")).slice(0, 32) || "Kyoto Trainee";
      const cleanOutfit = String(msg.outfitId || "starter_trainee").slice(0, 40);
      const cleanTown = String(msg.town || "town1").slice(0, 16);

      // Evict duplicate socket with same player ID (e.g. page reload)
      for (const sock of this.ctx.getWebSockets()) {
        if (sock === ws) continue;
        try {
          const other = sock.deserializeAttachment();
          if (other && other.id === cleanId) {
            sock.serializeAttachment({ ...other, joined: false, id: "" });
            sock.close(1000, "replaced_session");
          }
        } catch (_) {}
      }

      const nextMeta = {
        roomId: meta.roomId || "KYOTO-01",
        joined: true,
        id: cleanId,
        name: cleanName,
        level: Math.max(1, Math.min(60, Math.round(Number(msg.level || 1)))),
        isPro: Boolean(msg.isPro),
        outfitId: COSMETIC_OUTFIT_RULES[cleanOutfit] ? cleanOutfit : "starter_trainee",
        x: clampNum(msg.x, -420, 420, 0),
        y: clampNum(msg.y, -10, 80, 0),
        z: clampNum(msg.z, -120, 480, 24),
        yaw: normalizeYaw(msg.yaw, 0),
        spd: 0,
        bike: Boolean(msg.bike),
        town: cleanTown,
        lastChatAt: Number(meta.lastChatAt || 0),
      };
      ws.serializeAttachment(nextMeta);

      const peers = [];
      for (const sock of this.ctx.getWebSockets()) {
        if (sock === ws) continue;
        try {
          const p = sock.deserializeAttachment();
          if (p && p.joined && p.id && p.id !== cleanId) {
            peers.push({
              id: p.id,
              name: p.name,
              level: p.level,
              isPro: p.isPro,
              outfitId: p.outfitId,
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              spd: p.spd,
              bike: p.bike,
              town: p.town,
            });
          }
        } catch (_) {}
      }

      try {
        ws.send(JSON.stringify({ t: "welcome", roomId: nextMeta.roomId, selfId: cleanId, peers }));
      } catch (_) {}

      this.broadcast(ws, {
        t: "join",
        player: {
          id: nextMeta.id,
          name: nextMeta.name,
          level: nextMeta.level,
          isPro: nextMeta.isPro,
          outfitId: nextMeta.outfitId,
          x: nextMeta.x,
          y: nextMeta.y,
          z: nextMeta.z,
          yaw: nextMeta.yaw,
          spd: nextMeta.spd,
          bike: nextMeta.bike,
          town: nextMeta.town,
        },
      });
      return;
    }

    if (!meta.joined || !meta.id) return;

    if (type === "move") {
      meta.x = clampNum(msg.x, -420, 420, meta.x);
      meta.y = clampNum(msg.y, -10, 80, meta.y);
      meta.z = clampNum(msg.z, -120, 480, meta.z);
      meta.yaw = normalizeYaw(msg.yaw, meta.yaw);
      meta.spd = clampNum(msg.spd, 0, 40, 0);
      meta.bike = Boolean(msg.bike);
      if (msg.town) meta.town = String(msg.town).slice(0, 16);
      ws.serializeAttachment(meta);

      this.broadcast(ws, {
        t: "move",
        id: meta.id,
        x: meta.x,
        y: meta.y,
        z: meta.z,
        yaw: meta.yaw,
        spd: meta.spd,
        bike: meta.bike,
        town: meta.town,
      });
      return;
    }

    if (type === "chat") {
      const now = Date.now();
      const lastChatAt = Number(meta.lastChatAt || 0);
      if (now - lastChatAt < 500) return;
      const cleanText = stripEmojis(String(msg.text || ""))
        .replace(/[\r\n\t]+/g, " ")
        .normalize("NFC")
        .trim()
        .slice(0, 120);
      if (!cleanText) return;
      meta.lastChatAt = now;
      ws.serializeAttachment(meta);
      this.broadcast(ws, {
        t: "chat",
        id: meta.id,
        name: meta.name,
        text: cleanText,
        ts: now,
      });
      return;
    }

    if (type === "emote") {
      const emoteId = String(msg.emoteId || "").slice(0, 40);
      if (!emoteId || !COSMETIC_EMOTE_RULES[emoteId]) return;
      this.broadcast(ws, { t: "emote", id: meta.id, emoteId });
      return;
    }

    if (type === "outfit") {
      const outfitId = String(msg.outfitId || "").slice(0, 40);
      if (!outfitId || !COSMETIC_OUTFIT_RULES[outfitId]) return;
      meta.outfitId = outfitId;
      ws.serializeAttachment(meta);
      this.broadcast(ws, { t: "outfit", id: meta.id, outfitId });
      return;
    }

    if (type === "duel_invite") {
      const targetId = String(msg.targetId || "").slice(0, 48);
      const duelId = String(msg.duelId || "").slice(0, 48);
      const seed = Math.round(Number(msg.seed || 1));
      if (!duelId) return;
      this.broadcast(
        ws,
        {
          t: "duel_invite",
          fromId: meta.id,
          fromName: meta.name,
          fromLevel: meta.level,
          fromOutfitId: meta.outfitId,
          targetId,
          duelId,
          seed,
        },
        targetId
      );
      return;
    }

    if (type === "duel_accept") {
      const duelId = String(msg.duelId || "").slice(0, 48);
      if (!duelId) return;
      this.broadcast(ws, { t: "duel_accept", fromId: meta.id, fromName: meta.name, duelId });
      return;
    }

    if (type === "duel_score") {
      const duelId = String(msg.duelId || "").slice(0, 48);
      if (!duelId) return;
      this.broadcast(ws, {
        t: "duel_score",
        fromId: meta.id,
        duelId,
        score: Math.max(0, Math.min(10000, Math.round(Number(msg.score || 0)))),
        done: Boolean(msg.done),
      });
      return;
    }

    if (type === "trophy") {
      const winnerId = String(msg.winnerId || meta.id).slice(0, 48);
      this.broadcast(ws, { t: "trophy", fromId: meta.id, winnerId });
    }
  }

  handleLeave(ws) {
    let meta = null;
    try {
      meta = ws.deserializeAttachment();
    } catch (_) {}
    if (meta && meta.joined && meta.id) {
      try {
        ws.serializeAttachment({ ...meta, joined: false });
      } catch (_) {}
      this.broadcast(ws, { t: "leave", id: meta.id });
    }
  }

  async webSocketClose(ws, code, reason) {
    this.handleLeave(ws);
    try {
      ws.close(code || 1000, reason || "closed");
    } catch (_) {}
  }

  async webSocketError(ws) {
    this.handleLeave(ws);
    try {
      ws.close(1011, "error");
    } catch (_) {}
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const db = env.DB;

    try {
      // 0. Free-Plan WebSocket Multiplayer Room Routing (/ws/room/:roomId)
      if (path.startsWith("/ws/room/")) {
        if (!env.KYOTO_ROOM) {
          return json({ ok: false, error: "Multiplayer room binding not configured" }, 503);
        }
        const rawRoom = decodeURIComponent(path.slice("/ws/room/".length).split("/")[0] || "KYOTO-01");
        const roomId = rawRoom.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24) || "KYOTO-01";
        const id = env.KYOTO_ROOM.idFromName(roomId);
        const stub = env.KYOTO_ROOM.get(id);
        return stub.fetch(request);
      }

      // Ensure RPG/Gems/Cosmetics D1 schema columns exist (runs once per cold isolate)
      await ensureRpgSchema(db);

      // 1. Health Check
      if (path === "/api/health" && request.method === "GET") {
        const ping = await db.prepare("SELECT 1 AS ok").first();
        return json({
          ok: true,
          service: "kaigopass-api",
          region: "APAC",
          db_ok: Boolean(ping?.ok),
          grader_version: "rubric-engine-v2",
          multiplayer_version: "kyoto-do-v1",
          has_ai_binding: Boolean(env.AI),
          has_kyoto_room: Boolean(env.KYOTO_ROOM),
          ts: nowIso(),
        });
      }

      // 2. Public Bootstrap (settings without secrets + custom questions)
      if (path === "/api/bootstrap" && request.method === "GET") {
        const settings = await getSettingsMap(db);
        const publicSettings = { ...settings };
        delete publicSettings.admin_pin_hash;
        publicSettings.has_gemini_key = Boolean(settings.gemini_api_key && settings.gemini_api_key.length > 10);
        delete publicSettings.gemini_api_key;

        const qRows = await db.prepare("SELECT * FROM custom_questions ORDER BY created_at DESC").all();
        const customQuestions = (qRows.results || []).map(q => ({
          id: q.id,
          sector: q.sector,
          category: q.category,
          question_ja: q.question_ja,
          reading_ja: q.reading_ja,
          question_my: q.question_my,
          options: JSON.parse(q.options_json || "[]"),
          correctIndex: q.correct_index,
          explanation_my: q.explanation_my,
          key_terms: JSON.parse(q.key_terms_json || "[]"),
          isFree: Boolean(q.is_free),
        }));
        return json({ ok: true, settings: publicSettings, custom_questions: customQuestions });
      }

      // 3. Student Register / Login
      if (path === "/api/auth/register" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.phone);
        const name = String(body.name || "").trim();
        const pin = String(body.pin || "").trim();
        const sector = String(body.sector || "kaigo_skills").trim();

        if (phone.length < 7 || !name || pin.length < 4) {
          return json({ ok: false, error: "ဖုန်းနံပါတ်၊ အမည် နှင့် PIN ဂဏန်း ၄ လုံးအထက် ဖြည့်သွင်းပေးပါ။" }, 400);
        }

        const existing = await findStudentByPhone(db, phone);
        const pinHash = await sha256("stu-pin:" + phone + ":" + pin);
        if (existing) {
          if (existing.pin_hash !== pinHash) {
            return json({ ok: false, error: "ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ဖွင့်ပြီးသားဖြစ်ပါသည်။ Login ဝင်ရောက်ပါ။" }, 409);
          }
          const token = await makeStudentToken(phone, pinHash);
          const studentPub = await formatStudentWithSubs(db, existing);
          return json({ ok: true, token, student: studentPub });
        }

        const ts = nowIso();
        await db.prepare(
          "INSERT INTO students (phone, name, pin_hash, sector, plan, plan_expires_at, total_exams, best_score, streak_days, created_at, last_active_at) VALUES (?, ?, ?, ?, 'free', NULL, 0, 0, 1, ?, ?)"
        ).bind(phone, name, pinHash, sector, ts, ts).run();

        const created = await findStudentByPhone(db, phone);
        const token = await makeStudentToken(phone, pinHash);
        const studentPub = await formatStudentWithSubs(db, created);
        return json({ ok: true, token, student: studentPub });
      }

      if (path === "/api/auth/login" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.phone);
        const pin = String(body.pin || "").trim();
        if (phone.length < 7 || pin.length < 4) {
          return json({ ok: false, error: "ဖုန်းနံပါတ်နှင့် PIN မှန်ကန်စွာ ဖြည့်သွင်းပါ။" }, 400);
        }
        const stu = await findStudentByPhone(db, phone);
        if (!stu) {
          return json({ ok: false, error: "အကောင့်မတွေ့ရှိပါ။ အကောင့်အသစ် ဖွင့်လှစ်ပါ။" }, 404);
        }
        const pinHash = await sha256("stu-pin:" + phone + ":" + pin);
        if (stu.pin_hash !== pinHash) {
          return json({ ok: false, error: "PIN ဂဏန်း မှားယွင်းနေပါသည်။" }, 401);
        }
        await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?").bind(nowIso(), phone).run();
        const token = await makeStudentToken(phone, pinHash);
        const attempts = await db.prepare("SELECT * FROM exam_attempts WHERE student_phone = ? ORDER BY created_at DESC LIMIT 20").bind(phone).all();
        const payments = await db.prepare("SELECT order_code, plan_id, amount_mmk, kpay_tx_id, sender_name, status, admin_note, created_at, reviewed_at FROM payments WHERE student_phone = ? ORDER BY created_at DESC LIMIT 10").bind(phone).all();
        const studentPub = await formatStudentWithSubs(db, stu);
        return json({
          ok: true,
          token,
          student: studentPub,
          attempts: attempts.results || [],
          payments: payments.results || [],
        });
      }

      // 4. Student Profile Refresh
      if (path === "/api/student/me" && request.method === "GET") {
        const phone = normalizePhone(url.searchParams.get("phone"));
        const tok = request.headers.get("X-Student-Token") || "";
        const stu = await findStudentByPhone(db, phone);
        if (!stu) return json({ ok: false, error: "Student not found" }, 404);
        const expected = await makeStudentToken(phone, stu.pin_hash);
        if (tok !== expected) return json({ ok: false, error: "Unauthorized" }, 401);

        const attempts = await db.prepare("SELECT * FROM exam_attempts WHERE student_phone = ? ORDER BY created_at DESC LIMIT 20").bind(phone).all();
        const payments = await db.prepare("SELECT order_code, plan_id, amount_mmk, kpay_tx_id, sender_name, status, admin_note, created_at, reviewed_at FROM payments WHERE student_phone = ? ORDER BY created_at DESC LIMIT 10").bind(phone).all();
        const studentPub = await formatStudentWithSubs(db, stu);
        return json({
          ok: true,
          student: studentPub,
          attempts: attempts.results || [],
          payments: payments.results || [],
        });
      }

      // 4b. Public Top-100 Leaderboard (Real Students from D1, zero phone PII exposed)
      if (path === "/api/leaderboard" && request.method === "GET") {
        let rows;
        try {
          rows = await db.prepare(
            "SELECT rowid AS _rowid, phone, name, sector, plan, plan_expires_at, COALESCE(xp, 0) AS xp, COALESCE(duel_wins, 0) AS duel_wins, COALESCE(equipped_outfit, 'starter_trainee') AS equipped_outfit FROM students ORDER BY COALESCE(xp, 0) DESC, COALESCE(duel_wins, 0) DESC LIMIT 100"
          ).all();
        } catch (_) {
          rows = await db.prepare(
            "SELECT phone, name, sector, plan, plan_expires_at, COALESCE(xp, 0) AS xp, COALESCE(duel_wins, 0) AS duel_wins, COALESCE(equipped_outfit, 'starter_trainee') AS equipped_outfit FROM students ORDER BY COALESCE(xp, 0) DESC, COALESCE(duel_wins, 0) DESC LIMIT 100"
          ).all();
        }
        const proSubIds = new Set();
        try {
          const nowStr = nowIso();
          const subRes = await db.prepare(
            "SELECT student_id FROM student_subscriptions WHERE status = 'active' AND track_code IN ('ssw_pro', 'all_access') AND expires_at > ?"
          ).bind(nowStr).all();
          for (const sr of subRes.results || []) proSubIds.add(Number(sr.student_id));
        } catch (_) {}
        const entries = (rows.results || []).map((r) => ({
          id: makePublicId(r.phone),
          name: stripEmojis(r.name || "Kyoto Trainee") || "Kyoto Trainee",
          sector: String(r.sector || "kaigo_skills"),
          xp: Math.max(0, Number(r.xp || 0)),
          duel_wins: Math.max(0, Number(r.duel_wins || 0)),
          equipped_outfit: String(r.equipped_outfit || "starter_trainee"),
          is_pro: isPlanActive(r) || proSubIds.has(getStudentNumericId(r)),
        }));
        return json({ ok: true, entries });
      }

      // 4c. Student RPG Sync (XP, Coins, Duel Wins, Outfit & Free/Coin Inventory)
      if (path === "/api/student/sync-rpg" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.phone);
        const tok = request.headers.get("X-Student-Token") || "";
        const stu = await findStudentByPhone(db, phone);
        if (!stu) return json({ ok: false, error: "Student not found" }, 404);
        const expected = await makeStudentToken(phone, stu.pin_hash);
        if (tok !== expected) return json({ ok: false, error: "Unauthorized" }, 401);

        const subRows = await getStudentSubRows(db, getStudentNumericId(stu));
        const subsMap = buildSubscriptionsMap(stu, subRows);
        const activePro = Boolean(isPlanActive(stu) || subsMap.ssw_pro?.active || subsMap.all_access?.active);
        const nextXp = Math.max(
          Number(stu.xp || 0),
          Math.min(500000, Math.round(Number(body.xp ?? stu.xp ?? 0)))
        );
        const nextDuelWins = Math.max(
          Number(stu.duel_wins || 0),
          Math.min(10000, Math.round(Number(body.duel_wins ?? stu.duel_wins ?? 0)))
        );
        const nextCoins = body.coins !== undefined && Number.isFinite(Number(body.coins))
          ? Math.max(0, Math.min(1000000, Math.round(Number(body.coins))))
          : Number(stu.coins ?? 500);

        const serverOutfits = new Set(safeJsonArray(stu.owned_outfits, DEFAULT_OWNED_OUTFITS));
        if (Array.isArray(body.owned_outfits)) {
          for (const oid of body.owned_outfits) {
            const rule = COSMETIC_OUTFIT_RULES[oid];
            if (rule && (rule.tier === "free" || rule.tier === "coins" || (rule.proIncluded && activePro))) {
              serverOutfits.add(oid);
            }
          }
        }

        const serverEmotes = new Set(safeJsonArray(stu.owned_emotes, DEFAULT_OWNED_EMOTES));
        if (Array.isArray(body.owned_emotes)) {
          for (const eid of body.owned_emotes) {
            const rule = COSMETIC_EMOTE_RULES[eid];
            if (rule && (rule.tier === "free" || rule.tier === "coins" || (rule.proIncluded && activePro))) {
              serverEmotes.add(eid);
            }
          }
        }

        const reqOutfit = String(body.equipped_outfit || stu.equipped_outfit || "starter_trainee");
        const reqOutfitRule = COSMETIC_OUTFIT_RULES[reqOutfit];
        const canEquip = Boolean(
          reqOutfitRule &&
          (serverOutfits.has(reqOutfit) || reqOutfitRule.tier === "free" || (reqOutfitRule.proIncluded && activePro))
        );
        const nextEquipped = canEquip ? reqOutfit : String(stu.equipped_outfit || "starter_trainee");

        await db.prepare(
          "UPDATE students SET xp = ?, coins = ?, duel_wins = ?, equipped_outfit = ?, owned_outfits = ?, owned_emotes = ?, last_active_at = ? WHERE phone = ?"
        ).bind(
          nextXp,
          nextCoins,
          nextDuelWins,
          nextEquipped,
          JSON.stringify(Array.from(serverOutfits)),
          JSON.stringify(Array.from(serverEmotes)),
          nowIso(),
          phone
        ).run();

        const updated = await findStudentByPhone(db, phone);
        return json({ ok: true, student: formatStudentPublic(updated, subRows) });
      }

      // 4d. Server-Authoritative Cosmetic Purchase (Atomic Coins / KP Gems Deduction)
      if (path === "/api/student/buy-cosmetic" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.phone);
        const kind = body.kind === "emote" ? "emote" : "outfit";
        const itemId = String(body.item_id || "").trim();
        const tok = request.headers.get("X-Student-Token") || "";

        const stu = await findStudentByPhone(db, phone);
        if (!stu) return json({ ok: false, error: "Student not found" }, 404);
        const expected = await makeStudentToken(phone, stu.pin_hash);
        if (tok !== expected) return json({ ok: false, error: "Unauthorized" }, 401);

        const rulesMap = kind === "emote" ? COSMETIC_EMOTE_RULES : COSMETIC_OUTFIT_RULES;
        const rule = rulesMap[itemId];
        if (!rule) return json({ ok: false, error: "Cosmetic item not found" }, 404);

        const subRows = await getStudentSubRows(db, getStudentNumericId(stu));
        const subsMap = buildSubscriptionsMap(stu, subRows);
        const activePro = Boolean(isPlanActive(stu) || subsMap.ssw_pro?.active || subsMap.all_access?.active);
        const ownedList = kind === "emote"
          ? safeJsonArray(stu.owned_emotes, DEFAULT_OWNED_EMOTES)
          : safeJsonArray(stu.owned_outfits, DEFAULT_OWNED_OUTFITS);

        const alreadyOwned =
          ownedList.includes(itemId) ||
          rule.tier === "free" ||
          Boolean(rule.proIncluded && activePro);

        if (alreadyOwned) {
          if (kind === "outfit" && body.auto_equip !== false) {
            await db.prepare("UPDATE students SET equipped_outfit = ?, last_active_at = ? WHERE phone = ?")
              .bind(itemId, nowIso(), phone).run();
          }
          const latest = await findStudentByPhone(db, phone);
          const pub = formatStudentPublic(latest, subRows);
          return json({
            ok: true,
            already_owned: true,
            student: pub,
            gems: pub.gems,
            coins: pub.coins,
            owned_outfits: pub.owned_outfits,
            owned_emotes: pub.owned_emotes,
          });
        }

        const nextOwned = [...ownedList, itemId];
        const colName = kind === "emote" ? "owned_emotes" : "owned_outfits";
        const ts = nowIso();

        if (rule.gems > 0) {
          const sql = kind === "outfit" && body.auto_equip !== false
            ? `UPDATE students SET gems = COALESCE(gems, 0) - ?, ${colName} = ?, equipped_outfit = ?, last_active_at = ? WHERE phone = ? AND COALESCE(gems, 0) >= ?`
            : `UPDATE students SET gems = COALESCE(gems, 0) - ?, ${colName} = ?, last_active_at = ? WHERE phone = ? AND COALESCE(gems, 0) >= ?`;
          const binds = kind === "outfit" && body.auto_equip !== false
            ? [rule.gems, JSON.stringify(nextOwned), itemId, ts, phone, rule.gems]
            : [rule.gems, JSON.stringify(nextOwned), ts, phone, rule.gems];
          const res = await db.prepare(sql).bind(...binds).run();
          if (!res?.meta?.changes) {
            return json({ ok: false, error: "KP Gems မလုံလောက်သေးပါ။ KBZPay ဖြင့် Gems ဖြည့်သွင်းနိုင်ပါသည်။" }, 402);
          }
          await db.prepare(
            "INSERT INTO gem_ledger (student_phone, delta_gems, reason, ref_code, created_at) VALUES (?, ?, ?, ?, ?)"
          ).bind(phone, -rule.gems, `buy_${kind}`, itemId, ts).run();
        } else if (rule.coins > 0) {
          const sql = kind === "outfit" && body.auto_equip !== false
            ? `UPDATE students SET coins = COALESCE(coins, 0) - ?, ${colName} = ?, equipped_outfit = ?, last_active_at = ? WHERE phone = ? AND COALESCE(coins, 0) >= ?`
            : `UPDATE students SET coins = COALESCE(coins, 0) - ?, ${colName} = ?, last_active_at = ? WHERE phone = ? AND COALESCE(coins, 0) >= ?`;
          const binds = kind === "outfit" && body.auto_equip !== false
            ? [rule.coins, JSON.stringify(nextOwned), itemId, ts, phone, rule.coins]
            : [rule.coins, JSON.stringify(nextOwned), ts, phone, rule.coins];
          const res = await db.prepare(sql).bind(...binds).run();
          if (!res?.meta?.changes) {
            return json({ ok: false, error: "ဒင်္ဂါး (¥) မလုံလောက်သေးပါ။ 1v1 Quiz Battle သို့မဟုတ် Quest များကစား၍ စုဆောင်းပါ။" }, 402);
          }
        }

        const updated = await findStudentByPhone(db, phone);
        const pub = formatStudentPublic(updated, subRows);
        return json({
          ok: true,
          student: pub,
          gems: pub.gems,
          coins: pub.coins,
          owned_outfits: pub.owned_outfits,
          owned_emotes: pub.owned_emotes,
        });
      }

      // 4e. JLPT 4-Skill Progress + FSRS Deck Sync (GET / POST)
      if (path === "/api/jlpt/progress" && request.method === "GET") {
        const phone = normalizePhone(url.searchParams.get("phone"));
        const tok = request.headers.get("X-Student-Token") || "";
        const reqLevel = url.searchParams.get("level");
        const stu = await findStudentByPhone(db, phone);
        if (!stu) return json({ ok: false, error: "Student not found" }, 404);
        const expected = await makeStudentToken(phone, stu.pin_hash);
        if (tok !== expected) return json({ ok: false, error: "Unauthorized" }, 401);

        const sid = getStudentNumericId(stu);
        let res;
        if (reqLevel && VALID_JLPT_LEVELS.has(reqLevel.toUpperCase())) {
          res = await db
            .prepare("SELECT level, progress_json, updated_at FROM jlpt_progress WHERE student_id = ? AND level = ?")
            .bind(sid, reqLevel.toUpperCase())
            .all();
        } else {
          res = await db
            .prepare("SELECT level, progress_json, updated_at FROM jlpt_progress WHERE student_id = ?")
            .bind(sid)
            .all();
        }
        const progress = {};
        const updatedAtByLevel = {};
        for (const row of res.results || []) {
          try {
            progress[row.level] = JSON.parse(row.progress_json || "{}");
          } catch (_) {
            progress[row.level] = {};
          }
          updatedAtByLevel[row.level] = row.updated_at;
        }
        return json({ ok: true, progress, updated_at_by_level: updatedAtByLevel });
      }

      if (path === "/api/jlpt/progress" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.phone || body.student_phone);
        const tok = request.headers.get("X-Student-Token") || "";
        const level = normalizeJlptLevel(body.level);
        if (!VALID_JLPT_LEVELS.has(String(body.level || "").trim().toUpperCase())) {
          return json({ ok: false, error: "Valid JLPT level (N5-N1) is required" }, 400);
        }
        const stu = await findStudentByPhone(db, phone);
        if (!stu) return json({ ok: false, error: "Student not found" }, 404);
        const expected = await makeStudentToken(phone, stu.pin_hash);
        if (tok !== expected) return json({ ok: false, error: "Unauthorized" }, 401);

        const rawData = body.data ?? body.progress ?? body.progress_json ?? {};
        const serialized = typeof rawData === "string" ? rawData : JSON.stringify(rawData);
        if (serialized.length > 250000) {
          return json({ ok: false, error: "JLPT progress payload too large" }, 413);
        }

        const sid = getStudentNumericId(stu);
        const ts = nowIso();
        await db
          .prepare(
            "INSERT OR REPLACE INTO jlpt_progress (student_id, level, progress_json, updated_at) VALUES (?, ?, ?, ?)"
          )
          .bind(sid, level, serialized, ts)
          .run();
        await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?").bind(ts, phone).run();
        return json({ ok: true, level, updated_at: ts });
      }

      // 5. Save Exam Attempt
      if (path === "/api/exams/attempt" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.student_phone);
        const sector = String(body.sector || "kaigo_skills");
        const mode = String(body.mode || "diagnostic");
        const scorePct = Math.max(0, Math.min(100, Math.round(Number(body.score_pct || 0))));
        const correctCount = Number(body.correct_count || 0);
        const totalCount = Number(body.total_count || 0);
        const passed = scorePct >= 60 ? 1 : 0;
        const breakdown = JSON.stringify(body.breakdown || {});
        const ts = nowIso();

        if (phone.length >= 7) {
          await db.prepare(
            "INSERT INTO exam_attempts (student_phone, sector, mode, score_pct, correct_count, total_count, passed, breakdown_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
          ).bind(phone, sector, mode, scorePct, correctCount, totalCount, passed, breakdown, ts).run();

          await db.prepare(
            "UPDATE students SET total_exams = total_exams + 1, best_score = MAX(best_score, ?), last_active_at = ? WHERE phone = ?"
          ).bind(scorePct, ts, phone).run();
        }
        return json({ ok: true, score_pct: scorePct, passed: Boolean(passed) });
      }

      // 6. Submit KBZPay Slip Order (Supports SSW Pro, JLPT N5-N1 Tracks, VIP All-Access & KP Gem Packs)
      if (path === "/api/payments/submit" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.student_phone);
        const name = String(body.student_name || "").trim() || "Student";
        const planId = String(body.plan_id || "monthly").trim().toLowerCase();
        const amountMmk = Number(body.amount_mmk || 45000);
        const kpayTxId = String(body.kpay_tx_id || "").replace(/[^0-9A-Za-z]/g, "").trim();
        const senderName = String(body.sender_name || "").trim();
        const slipImage = String(body.slip_image || "").slice(0, 650000); // compressed jpeg/webp dataURL

        if (phone.length < 7 || kpayTxId.length < 6 || !senderName) {
          return json({ ok: false, error: "KBZPay Transaction ID (အနည်းဆုံး ၆ လုံး) နှင့် ငွေလွှဲသူအမည် ဖြည့်သွင်းပေးပါ။" }, 400);
        }

        // Duplicate TxID fraud check
        const dup = await db.prepare("SELECT order_code FROM payments WHERE kpay_tx_id = ? LIMIT 1").bind(kpayTxId).first();
        const isDup = dup ? 1 : 0;
        const orderCode = randomCode("KP", 6);
        const ts = nowIso();

        await db.prepare(
          "INSERT INTO payments (order_code, student_phone, student_name, plan_id, amount_mmk, kpay_tx_id, sender_name, slip_image, is_duplicate_tx, status, admin_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?)"
        ).bind(orderCode, phone, name, planId, amountMmk, kpayTxId, senderName, slipImage, isDup, ts).run();

        const isGemPack = Boolean(GEM_PACK_AMOUNTS[planId]);
        const resolved = isGemPack ? null : resolvePlanTrack(planId);
        const messageMy = isGemPack
          ? "KBZPay ငွေလွှဲပြေစာ လက်ခံရရှိပါပြီ။ Admin မှ ၁၅ မိနစ်အတွင်း စစ်ဆေးပြီး KP Gems များ ထည့်သွင်းပေးပါမည်။"
          : `KBZPay ငွေလွှဲပြေစာ လက်ခံရရှိပါပြီ။ Admin မှ ၁၅ မိနစ်အတွင်း စစ်ဆေးပြီး ${trackLabelMy(resolved.track_code)} ဖွင့်ပေးပါမည်။`;
        return json({
          ok: true,
          order_code: orderCode,
          track_code: resolved ? resolved.track_code : "gems",
          status: "pending",
          is_duplicate_tx: Boolean(isDup),
          message_my: messageMy,
        });
      }

      // 7. Redeem School / Launch Coupon Code (Supports Legacy SSW Pro + JLPT N5-N1 + VIP All-Access)
      if (path === "/api/coupons/redeem" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.student_phone);
        const code = String(body.code || "").trim().toUpperCase();
        if (phone.length < 7 || !code) {
          return json({ ok: false, error: "ကူပွန်ကုဒ် မှန်ကန်စွာ ထည့်သွင်းပါ။" }, 400);
        }
        const stu = await findStudentByPhone(db, phone);
        if (!stu) return json({ ok: false, error: "အကောင့်အရင် ဝင်ရောက်ပေးပါ။" }, 404);

        const cpn = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(code).first();
        if (!cpn || cpn.used_count >= cpn.max_uses) {
          return json({ ok: false, error: "ကူပွန်ကုဒ် မမှန်ကန်ပါ သို့မဟုတ် အသုံးပြုခွင့် ပြည့်သွားပါပြီ။" }, 400);
        }

        const resolved = resolvePlanTrack(cpn.plan_id, Number(cpn.duration_days || 30));
        const sid = getStudentNumericId(stu);
        await upsertStudentSubscription(db, sid, resolved.track_code, cpn.duration_days, false);

        if (resolved.grantsLegacyPro) {
          const newExp = addDaysIso(cpn.duration_days, stu.plan_expires_at);
          await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
            .bind(cpn.plan_id, newExp, nowIso(), phone).run();
        } else {
          await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?")
            .bind(nowIso(), phone).run();
        }
        await db.prepare("UPDATE coupons SET used_count = used_count + 1 WHERE code = ?").bind(code).run();

        const updated = await findStudentByPhone(db, phone);
        const studentPub = await formatStudentWithSubs(db, updated);
        return json({
          ok: true,
          student: studentPub,
          track_code: resolved.track_code,
          duration_days: cpn.duration_days,
        });
      }

      // 8. AI Keigo Grader (Strict Deterministic Pre-Check + Gemini Live if configured + Rubric Engine v2)
      if (path === "/api/ai/grade-keigo" && request.method === "POST") {
        const body = await request.json();
        const userText = String(body.user_response_ja || "").trim();
        const promptJa = String(body.prompt_ja || "");
        const modelJa = String(body.model_answer_ja || "");
        const modelReading = String(body.model_answer_reading || "");
        const requiredMarkers = Array.isArray(body.required_markers) ? body.required_markers : [];

        // Always run deterministic strict check first (blocks empty, gibberish, English, spam, pure rude)
        const rubricResult = deterministicKeigoGrade(
          userText,
          requiredMarkers,
          modelJa,
          promptJa,
          modelReading
        );
        if (
          rubricResult.category === "empty" ||
          rubricResult.category === "non_japanese" ||
          rubricResult.category === "spam" ||
          (rubricResult.category === "rude_casual" && rubricResult.score <= 28)
        ) {
          return json({ ok: true, result: rubricResult });
        }

        const settings = await getSettingsMap(db);
        const apiKey = settings.gemini_api_key;
        if (apiKey && apiKey.length > 15 && userText.length >= 2) {
          try {
            const gemRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{
                    parts: [{
                      text: `You are a STRICT Japanese SSW Nursing Care & Hospitality Keigo interview examiner for Myanmar students. ZERO emojis anywhere.
SCORING RUBRIC (MUST OBEY STRICTLY):
- 0 to 35: Gibberish, English, non-Japanese, empty/too-short nonsense, completely off-topic Japanese, or rude/plain casual speech (Tameguchi like うん, だめ, わかった, だよ). MUST FAIL.
- 40 to 64: Partial polite attempt (e.g., "はい", single phrase fragment, or basic Teineigo missing key intent/Keigo markers). Needs improvement, NOT pass.
- 68 to 100: Genuine context-appropriate Japanese Keigo answering the prompt (accept natural Hiragana/Kanji equivalents and valid paraphrases). Pass >= 68.

Return ONLY valid JSON with keys:
score (int 0-100), level (short English label), politeness_my (NFC Burmese Unicode honest critique), politeness_en (concise English critique), tip_my (specific NFC Burmese Unicode improvement tip naming expected Keigo phrases), tip_en (concise English tip), matched_markers (string[]), missing_markers (string[]).

Interviewer prompt (Japanese): ${promptJa}
Expected model Keigo answer: ${modelJa}
Key markers: ${requiredMarkers.join(", ")}
Student answer: ${userText}`
                    }]
                  }],
                  generationConfig: { responseMimeType: "application/json", temperature: 0.15 }
                })
              }
            );
            if (gemRes.ok) {
              const gj = await gemRes.json();
              const rawTxt = gj?.candidates?.[0]?.content?.parts?.[0]?.text || "";
              const parsed = JSON.parse(rawTxt);
              let safeScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? rubricResult.score))));
              // Guardrail: never allow Gemini to pass an answer our strict engine flagged as off-topic or too short fragment
              if (rubricResult.category === "off_topic" || rubricResult.category === "too_short") {
                safeScore = Math.min(safeScore, 55);
              }
              return json({
                ok: true,
                result: {
                  score: safeScore,
                  passed: safeScore >= 68,
                  level: stripEmojis(parsed.level || rubricResult.level),
                  politeness_my: stripEmojis(parsed.politeness_my || rubricResult.politeness_my),
                  politeness_en: stripEmojis(parsed.politeness_en || rubricResult.politeness_en),
                  tip_my: stripEmojis(parsed.tip_my || rubricResult.tip_my),
                  tip_en: stripEmojis(parsed.tip_en || rubricResult.tip_en),
                  matched_markers: Array.isArray(parsed.matched_markers) ? parsed.matched_markers : rubricResult.matched_markers,
                  missing_markers: Array.isArray(parsed.missing_markers) ? parsed.missing_markers : rubricResult.missing_markers,
                  graded_by: "gemini-live",
                },
              });
            }
          } catch (_) {
            // Fallback cleanly to deterministic v2 engine
          }
        }
        return json({ ok: true, result: rubricResult });
      }

      // 8b. Japanese Voice Transcription Fallback (Workers AI Whisper or Gemini Audio if configured)
      if (path === "/api/ai/transcribe-ja" && request.method === "POST") {
        const ct = request.headers.get("Content-Type") || "audio/webm";
        let audioBytes = null;
        let mimeType = ct.split(";")[0].trim() || "audio/webm";

        if (ct.includes("application/json")) {
          const body = await request.json();
          const b64 = String(body.audio_base64 || "");
          mimeType = String(body.mime_type || "audio/webm").split(";")[0].trim();
          if (b64) {
            const bin = atob(b64);
            audioBytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) audioBytes[i] = bin.charCodeAt(i);
          }
        } else {
          const buf = await request.arrayBuffer();
          if (buf.byteLength > 0 && buf.byteLength <= 4_500_000) {
            audioBytes = new Uint8Array(buf);
          }
        }

        if (!audioBytes || audioBytes.length < 400) {
          return json({ ok: false, error: "Audio clip is empty or too short." }, 400);
        }

        // Prefer Cloudflare Workers AI Whisper when env.AI is bound
        if (env.AI && typeof env.AI.run === "function") {
          try {
            const whisperOut = await env.AI.run("@cf/openai/whisper", {
              audio: Array.from(audioBytes),
              language: "ja",
            });
            const transcript = String(whisperOut?.text || "").trim();
            if (transcript) {
              return json({ ok: true, text: transcript, engine: "cf-whisper" });
            }
          } catch (_) {
            // Fall through to Gemini audio if configured
          }
        }

        // Secondary fallback: Gemini 2.5 Flash audio transcription if admin configured gemini_api_key
        const settings = await getSettingsMap(db);
        const apiKey = settings.gemini_api_key;
        if (apiKey && apiKey.length > 15) {
          try {
            let binary = "";
            const chunkSize = 0x8000;
            for (let i = 0; i < audioBytes.length; i += chunkSize) {
              binary += String.fromCharCode(...audioBytes.subarray(i, i + chunkSize));
            }
            const audioB64 = btoa(binary);
            const gemRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{
                    parts: [
                      { text: "Transcribe this Japanese speech verbatim in natural Japanese (Kanji/Kana). Return ONLY the exact spoken transcript with no explanations or emojis. If silent or unintelligible, return empty string." },
                      { inlineData: { mimeType, data: audioB64 } }
                    ]
                  }],
                  generationConfig: { temperature: 0.0 }
                })
              }
            );
            if (gemRes.ok) {
              const gj = await gemRes.json();
              const text = stripEmojis(gj?.candidates?.[0]?.content?.parts?.[0]?.text || "");
              if (text) return json({ ok: true, text, engine: "gemini-audio" });
            }
          } catch (_) {
            // Ignore and report unavailable
          }
        }

        return json({
          ok: false,
          code: "transcription_unavailable",
          error: "Server-side Japanese transcription is not bound on this worker.",
        }, 501);
      }

      // 8c. AI Work-in-Japan JLPT N5-N1 Writing Grader (Strict Pre-Check + Daily Limit 25 + Gemini 2.5 Flash + Rubric Fallback)
      if (path === "/api/ai/grade-writing" && request.method === "POST") {
        const body = await request.json();
        const level = normalizeJlptLevel(body.level);
        const taskType = String(body.task_type || "work_message").slice(0, 40);
        const promptMy = String(body.prompt_my || "").slice(0, 800);
        const promptJa = String(body.prompt_ja || "").slice(0, 800);
        const modelAnswerJa = String(body.model_answer_ja || "").slice(0, 1200);
        const requiredPatterns = Array.isArray(body.required_patterns) ? body.required_patterns.slice(0, 12) : [];
        const userTextJa = String(body.user_text_ja || "").trim().slice(0, 2500);

        const rubric = deterministicWritingGrade({
          level,
          task_type: taskType,
          prompt_my: promptMy,
          prompt_ja: promptJa,
          model_answer_ja: modelAnswerJa,
          required_patterns: requiredPatterns,
          user_text_ja: userTextJa,
        });

        // Always short-circuit blocked inputs (empty, non-Japanese, spam) without consuming daily AI quota
        if (rubric.blocked) {
          const { blocked: _b, ...cleanRubric } = rubric;
          return json({ ok: true, result: cleanRubric });
        }

        // Resolve student ID (authenticated student or IP guest bucket) for fair-use daily limit (<= 25/day)
        let usageId = getGuestUsageId(request);
        const phone = normalizePhone(body.phone || body.student_phone);
        const tok = request.headers.get("X-Student-Token") || "";
        if (phone.length >= 7 && tok) {
          const stu = await findStudentByPhone(db, phone);
          if (stu && tok === (await makeStudentToken(phone, stu.pin_hash))) {
            usageId = getStudentNumericId(stu);
          }
        }
        const usage = await checkAndIncrementAiUsage(db, usageId, "writing", 25);
        if (!usage.allowed) {
          return json({
            ok: false,
            rate_limited: true,
            usage: { used: usage.used, limit: usage.limit },
            error: "ယနေ့အတွက် AI စာရေးစစ်ဆေးမှု (၂၅ ကြိမ်) ပြည့်သွားပါပြီ။ မနက်ဖြန် ပြန်လည်လေ့ကျင့်နိုင်ပါသည်။",
          }, 429);
        }

        const settings = await getSettingsMap(db);
        const apiKey = settings.gemini_api_key;
        if (apiKey && apiKey.length > 15) {
          try {
            const gemRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{
                    parts: [{
                      text: `You are a PhD Japanese Applied Linguistics & Work-in-Japan JLPT ${level} writing examiner for Myanmar learners.
STRICT RULES:
- ZERO emojis anywhere in your output.
- All Burmese text MUST be clean NFC Myanmar Unicode, honest, practical, and tailored to real Japanese workplaces.
- Grade strictly for JLPT ${level} (${taskType}): penalize casual Tameguchi in work messages/reports/emails, missing particles, unnatural L1 literal translations, or off-topic replies. Pass threshold is score >= 68.

Return ONLY valid JSON with exact keys:
score (int 0-100), passed (boolean), grammar_score (int 0-100), naturalness_score (int 0-100), politeness_score (int 0-100), feedback_my (string, NFC Burmese Unicode), feedback_en (string, concise English), corrected_ja (string, natural supervisor-ready Japanese rewrite), key_fix_my (string, 1-2 sentence NFC Burmese top fix).

JLPT Level: ${level}
Task Type: ${taskType}
Prompt (Burmese): ${promptMy}
Prompt (Japanese): ${promptJa}
Required Patterns: ${requiredPatterns.join(", ")}
Model Answer (Japanese): ${modelAnswerJa}
Student Answer (Japanese): ${userTextJa}`
                    }]
                  }],
                  generationConfig: { responseMimeType: "application/json", temperature: 0.2 }
                })
              }
            );
            if (gemRes.ok) {
              const gj = await gemRes.json();
              const rawTxt = gj?.candidates?.[0]?.content?.parts?.[0]?.text || "";
              const parsed = JSON.parse(rawTxt);
              const safeGrammar = Math.max(0, Math.min(100, Math.round(Number(parsed.grammar_score ?? rubric.grammar_score))));
              const safeNatural = Math.max(0, Math.min(100, Math.round(Number(parsed.naturalness_score ?? rubric.naturalness_score))));
              const safePolite = Math.max(0, Math.min(100, Math.round(Number(parsed.politeness_score ?? rubric.politeness_score))));
              let safeScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? rubric.score))));
              if (rubric.score <= 45) safeScore = Math.min(safeScore, 58);
              return json({
                ok: true,
                usage: { used: usage.used, limit: usage.limit },
                result: {
                  score: safeScore,
                  passed: safeScore >= 68,
                  grammar_score: safeGrammar,
                  naturalness_score: safeNatural,
                  politeness_score: safePolite,
                  feedback_my: stripEmojis(parsed.feedback_my || rubric.feedback_my),
                  feedback_en: stripEmojis(parsed.feedback_en || rubric.feedback_en),
                  corrected_ja: stripEmojis(parsed.corrected_ja || rubric.corrected_ja),
                  key_fix_my: stripEmojis(parsed.key_fix_my || rubric.key_fix_my),
                  graded_by: "gemini-2.5-flash",
                },
              });
            }
          } catch (_) {
            // Fall through cleanly to deterministic writing rubric
          }
        }

        const { blocked: _b2, ...cleanRubric } = rubric;
        return json({
          ok: true,
          usage: { used: usage.used, limit: usage.limit },
          result: cleanRubric,
        });
      }

      // 8d. AI Sensei Level-Constrained Work-in-Japan Interview & Roleplay Chat (Daily Limit 30 + Gemini 2.5 Flash + Fallback)
      if (path === "/api/ai/sensei-chat" && request.method === "POST") {
        const body = await request.json();
        const level = normalizeJlptLevel(body.level);
        const industry = String(body.industry || "all").slice(0, 40);
        const scenarioTitle = String(body.scenario_title || "").slice(0, 200);
        const rolePersona = String(body.role_persona || "Japanese Workplace Supervisor").slice(0, 200);
        const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
        const userTextJa = String(body.user_text_ja || "").trim().slice(0, 1200);
        const turnIndex = Math.max(0, Math.min(30, Math.round(Number(body.turn_index || 0))));
        const expectedMarkers = Array.isArray(body.expected_markers) ? body.expected_markers.slice(0, 10) : [];
        const modelReplyJa = String(body.model_reply_ja || "").slice(0, 600);

        const fallbackTurn = deterministicSenseiTurn({
          level,
          industry,
          scenario_title: scenarioTitle,
          role_persona: rolePersona,
          history,
          user_text_ja: userTextJa,
          turn_index: turnIndex,
          expected_markers: expectedMarkers,
          model_reply_ja: modelReplyJa,
        });

        // Do not burn daily quota on empty / non-Japanese / spam inputs
        if (fallbackTurn.blocked) {
          const { blocked: _b, ...cleanTurn } = fallbackTurn;
          return json({ ok: true, result: cleanTurn });
        }

        let usageId = getGuestUsageId(request);
        const phone = normalizePhone(body.phone || body.student_phone);
        const tok = request.headers.get("X-Student-Token") || "";
        if (phone.length >= 7 && tok) {
          const stu = await findStudentByPhone(db, phone);
          if (stu && tok === (await makeStudentToken(phone, stu.pin_hash))) {
            usageId = getStudentNumericId(stu);
          }
        }
        const usage = await checkAndIncrementAiUsage(db, usageId, "speaking", 30);
        if (!usage.allowed) {
          return json({
            ok: false,
            rate_limited: true,
            usage: { used: usage.used, limit: usage.limit },
            error: "ယနေ့အတွက် AI Sensei စကားပြောလေ့ကျင့်မှု (၃၀ ကြိမ်) ပြည့်သွားပါပြီ။ မနက်ဖြန် ပြန်လည်လေ့ကျင့်နိုင်ပါသည်။",
          }, 429);
        }

        const settings = await getSettingsMap(db);
        const apiKey = settings.gemini_api_key;
        if (apiKey && apiKey.length > 15) {
          try {
            const historyText = history
              .map((h) => `${String(h.role || "user")}: ${String(h.text_ja || h.text || "").slice(0, 240)}`)
              .join("\n");
            const gemRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{
                    parts: [{
                      text: `You are playing "${rolePersona}" in a Work-in-Japan JLPT ${level} voice/text interview or workplace roleplay for a Myanmar learner.
STRICT RULES:
- ZERO emojis anywhere in your output.
- Constrain your Japanese reply strictly to JLPT ${level} vocabulary and grammar (N5=simple です/ます, N4=SSW workplace polite, N3=team supervisor 報連相, N2=corporate Keigo, N1=executive negotiation).
- Stay in character, react naturally to what the learner actually said, and advance the scenario cleanly.
- Provide honest, encouraging coaching in clean NFC Myanmar Unicode (coaching_my) and a concrete next-turn tip in Burmese (next_hint_my).
- Pass threshold for this turn is score >= 65. Fail casual/rude Tameguchi or off-topic replies.

Return ONLY valid JSON with exact keys:
reply_ja (string, natural Japanese in character), reply_reading (string, full Hiragana reading of reply_ja), reply_my (string, NFC Burmese translation of reply_ja), coaching_my (string, NFC Burmese evaluation of the learner's Japanese), score (int 0-100), passed_turn (boolean), next_hint_my (string, NFC Burmese hint for what to say next).

Level: ${level}
Industry: ${industry}
Scenario: ${scenarioTitle}
Turn Index: ${turnIndex}
Expected Markers (if any): ${expectedMarkers.join(", ")}
Recent History:
${historyText || "(first turn)"}
Learner said (Japanese): ${userTextJa}`
                    }]
                  }],
                  generationConfig: { responseMimeType: "application/json", temperature: 0.35 }
                })
              }
            );
            if (gemRes.ok) {
              const gj = await gemRes.json();
              const rawTxt = gj?.candidates?.[0]?.content?.parts?.[0]?.text || "";
              const parsed = JSON.parse(rawTxt);
              let safeScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? fallbackTurn.score))));
              if (fallbackTurn.score <= 46) safeScore = Math.min(safeScore, 58);
              return json({
                ok: true,
                usage: { used: usage.used, limit: usage.limit },
                result: {
                  reply_ja: stripEmojis(parsed.reply_ja || fallbackTurn.reply_ja),
                  reply_reading: stripEmojis(parsed.reply_reading || fallbackTurn.reply_reading),
                  reply_my: stripEmojis(parsed.reply_my || fallbackTurn.reply_my),
                  coaching_my: stripEmojis(parsed.coaching_my || fallbackTurn.coaching_my),
                  score: safeScore,
                  passed_turn: safeScore >= 65,
                  next_hint_my: stripEmojis(parsed.next_hint_my || fallbackTurn.next_hint_my),
                  graded_by: "gemini-2.5-flash",
                },
              });
            }
          } catch (_) {
            // Fall through cleanly to deterministic Sensei engine
          }
        }

        const { blocked: _b2, ...cleanTurn } = fallbackTurn;
        return json({
          ok: true,
          usage: { used: usage.used, limit: usage.limit },
          result: cleanTurn,
        });
      }

      // ================= ADMIN ROUTES =================

      if (path === "/api/admin/login" && request.method === "POST") {
        const body = await request.json();
        const pin = String(body.pin || "").trim();
        const settings = await getSettingsMap(db);
        const tryHash = await sha256("kaigopass-admin:" + pin);
        if (tryHash !== settings.admin_pin_hash) {
          return json({ ok: false, error: "Invalid Admin PIN" }, 401);
        }
        const token = await makeAdminToken(settings.admin_pin_hash);
        return json({ ok: true, token });
      }

      if (path.startsWith("/api/admin/")) {
        const isAdm = await verifyAdmin(request, db);
        if (!isAdm) return json({ ok: false, error: "Unauthorized Admin" }, 401);

        // Admin Dashboard Full Load
        if (path === "/api/admin/dashboard" && request.method === "GET") {
          const paymentsRes = await db.prepare("SELECT * FROM payments ORDER BY created_at DESC LIMIT 200").all();
          let studentsRes;
          try {
            studentsRes = await db.prepare("SELECT rowid AS _rowid, * FROM students ORDER BY last_active_at DESC LIMIT 300").all();
          } catch (_) {
            studentsRes = await db.prepare("SELECT * FROM students ORDER BY last_active_at DESC LIMIT 300").all();
          }
          const subsByStudentId = new Map();
          try {
            const allSubsRes = await db.prepare("SELECT student_id, track_code, status, expires_at, updated_at FROM student_subscriptions").all();
            for (const row of allSubsRes.results || []) {
              const sid = Number(row.student_id);
              if (!subsByStudentId.has(sid)) subsByStudentId.set(sid, []);
              subsByStudentId.get(sid).push(row);
            }
          } catch (_) {}
          const couponsRes = await db.prepare("SELECT * FROM coupons ORDER BY created_at DESC LIMIT 100").all();
          const questionsRes = await db.prepare("SELECT * FROM custom_questions ORDER BY created_at DESC LIMIT 200").all();
          const attemptsRes = await db.prepare("SELECT sector, score_pct, passed, created_at FROM exam_attempts ORDER BY created_at DESC LIMIT 500").all();
          const settings = await getSettingsMap(db);
          const safeSettings = { ...settings };
          delete safeSettings.admin_pin_hash;

          const payments = paymentsRes.results || [];
          const students = (studentsRes.results || []).map((s) =>
            formatStudentPublic(s, subsByStudentId.get(getStudentNumericId(s)) || [])
          );
          const attempts = attemptsRes.results || [];

          const todayPrefix = nowIso().slice(0, 10);
          const monthPrefix = nowIso().slice(0, 7);
          let todayMmk = 0, monthMmk = 0, totalMmk = 0, pendingCount = 0, approvedCount = 0;

          for (const p of payments) {
            if (p.status === "pending") pendingCount++;
            if (p.status === "approved") {
              approvedCount++;
              totalMmk += Number(p.amount_mmk || 0);
              if (String(p.reviewed_at || p.created_at).startsWith(monthPrefix)) monthMmk += Number(p.amount_mmk || 0);
              if (String(p.reviewed_at || p.created_at).startsWith(todayPrefix)) todayMmk += Number(p.amount_mmk || 0);
            }
          }

          const proStudents = students.filter(s => s.is_pro).length;
          const passRate = attempts.length > 0
            ? Math.round((attempts.filter(a => a.passed === 1).length / attempts.length) * 100)
            : 0;

          return json({
            ok: true,
            kpis: {
              today_mmk: todayMmk,
              month_mmk: monthMmk,
              total_mmk: totalMmk,
              pending_count: pendingCount,
              approved_count: approvedCount,
              total_students: students.length,
              pro_students: proStudents,
              total_exams: attempts.length,
              avg_pass_rate: passRate,
            },
            payments,
            students,
            coupons: couponsRes.results || [],
            custom_questions: (questionsRes.results || []).map(q => ({
              id: q.id,
              sector: q.sector,
              category: q.category,
              question_ja: q.question_ja,
              reading_ja: q.reading_ja,
              question_my: q.question_my,
              options: JSON.parse(q.options_json || "[]"),
              correctIndex: q.correct_index,
              explanation_my: q.explanation_my,
              key_terms: JSON.parse(q.key_terms_json || "[]"),
              isFree: Boolean(q.is_free),
            })),
            settings: safeSettings,
          });
        }

        // Approve / Reject Payment Slip (Supports SSW Pro +300 Bonus Gems, JLPT N5-N1 Tracks, VIP All-Access & KP Gem Packs!)
        if (path === "/api/admin/payments/review" && request.method === "POST") {
          const body = await request.json();
          const orderCode = String(body.order_code || "");
          const action = body.action === "approve" ? "approved" : "rejected";
          const adminNote = String(body.admin_note || "");
          const pay = await db.prepare("SELECT * FROM payments WHERE order_code = ?").bind(orderCode).first();
          if (!pay) return json({ ok: false, error: "Order not found" }, 404);

          const wasAlreadyApproved = pay.status === "approved";
          const ts = nowIso();
          await db.prepare("UPDATE payments SET status = ?, admin_note = ?, reviewed_at = ? WHERE order_code = ?")
            .bind(action, adminNote, ts, orderCode).run();

          let gemsAwarded = 0;
          let activatedTrack = "";
          if (action === "approved" && !wasAlreadyApproved) {
            const gemPackAmount = GEM_PACK_AMOUNTS[pay.plan_id] || 0;
            let stu = await findStudentByPhone(db, pay.student_phone);

            if (gemPackAmount > 0) {
              gemsAwarded = gemPackAmount;
              activatedTrack = "gems";
              if (stu) {
                await db.prepare("UPDATE students SET gems = COALESCE(gems, 0) + ?, last_active_at = ? WHERE phone = ?")
                  .bind(gemPackAmount, ts, pay.student_phone).run();
              } else {
                const pinHash = await sha256("stu-pin:" + pay.student_phone + ":1234");
                await db.prepare(
                  "INSERT INTO students (phone, name, pin_hash, sector, plan, plan_expires_at, total_exams, best_score, streak_days, gems, created_at, last_active_at) VALUES (?, ?, ?, 'kaigo_skills', 'free', NULL, 0, 0, 1, ?, ?, ?)"
                ).bind(pay.student_phone, pay.student_name, pinHash, gemPackAmount, ts, ts).run();
              }
              await db.prepare(
                "INSERT INTO gem_ledger (student_phone, delta_gems, reason, ref_code, created_at) VALUES (?, ?, ?, ?, ?)"
              ).bind(pay.student_phone, gemPackAmount, `kpay_${pay.plan_id}`, orderCode, ts).run();
            } else {
              const resolved = resolvePlanTrack(pay.plan_id);
              activatedTrack = resolved.track_code;
              const bonusGems = resolved.bonusGems || 0;
              gemsAwarded = bonusGems;

              if (!stu) {
                const pinHash = await sha256("stu-pin:" + pay.student_phone + ":1234");
                const initPlan = resolved.grantsLegacyPro ? pay.plan_id : "free";
                const initExp = resolved.grantsLegacyPro ? addDaysIso(resolved.days) : null;
                await db.prepare(
                  "INSERT INTO students (phone, name, pin_hash, sector, plan, plan_expires_at, total_exams, best_score, streak_days, gems, created_at, last_active_at) VALUES (?, ?, ?, 'kaigo_skills', ?, ?, 0, 0, 1, ?, ?, ?)"
                ).bind(pay.student_phone, pay.student_name, pinHash, initPlan, initExp, bonusGems, ts, ts).run();
                stu = await findStudentByPhone(db, pay.student_phone);
              } else if (resolved.grantsLegacyPro) {
                const newExp = addDaysIso(resolved.days, stu.plan_expires_at);
                await db.prepare(
                  "UPDATE students SET plan = ?, plan_expires_at = ?, gems = COALESCE(gems, 0) + ?, last_active_at = ? WHERE phone = ?"
                ).bind(pay.plan_id, newExp, bonusGems, ts, pay.student_phone).run();
              } else {
                await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?")
                  .bind(ts, pay.student_phone).run();
              }

              const sid = getStudentNumericId(stu);
              await upsertStudentSubscription(db, sid, resolved.track_code, resolved.days, false);

              if (bonusGems > 0) {
                await db.prepare(
                  "INSERT INTO gem_ledger (student_phone, delta_gems, reason, ref_code, created_at) VALUES (?, ?, ?, ?, ?)"
                ).bind(pay.student_phone, bonusGems, `pro_bonus_${pay.plan_id}`, orderCode, ts).run();
              }
            }
          }
          return json({
            ok: true,
            order_code: orderCode,
            status: action,
            track_code: activatedTrack,
            gems_awarded: gemsAwarded,
          });
        }

        // Admin 1-Tap Grant / Adjust Student KP Gems
        if (path === "/api/admin/grant-gems" && request.method === "POST") {
          const body = await request.json();
          const phone = normalizePhone(body.phone);
          const delta = Math.max(-100000, Math.min(100000, Math.round(Number(body.delta_gems || 0))));
          const reason = stripEmojis(String(body.reason || "admin_grant")).slice(0, 64) || "admin_grant";
          if (phone.length < 7 || delta === 0) {
            return json({ ok: false, error: "Valid student phone and non-zero delta_gems required" }, 400);
          }
          const stu = await findStudentByPhone(db, phone);
          if (!stu) return json({ ok: false, error: "Student not found" }, 404);

          const ts = nowIso();
          await db.prepare(
            "UPDATE students SET gems = MAX(0, COALESCE(gems, 0) + ?), last_active_at = ? WHERE phone = ?"
          ).bind(delta, ts, phone).run();
          await db.prepare(
            "INSERT INTO gem_ledger (student_phone, delta_gems, reason, ref_code, created_at) VALUES (?, ?, ?, 'admin', ?)"
          ).bind(phone, delta, reason, ts).run();

          const updated = await findStudentByPhone(db, phone);
          const pub = await formatStudentWithSubs(db, updated);
          return json({ ok: true, phone, gems: pub.gems, student: pub });
        }

        // Manual Student Plan Grant / Revoke (Backwards-compatible + Modular Track Support)
        if (path === "/api/admin/students/plan" && request.method === "POST") {
          const body = await request.json();
          const phone = normalizePhone(body.phone);
          const plan = String(body.plan || "free").trim().toLowerCase();
          const days = Number(body.days || 30);
          const stu = await findStudentByPhone(db, phone);
          if (!stu) return json({ ok: false, error: "Student not found" }, 404);

          const sid = getStudentNumericId(stu);
          const ts = nowIso();
          let exp = null;

          if (plan === "free" || days <= 0) {
            await db.prepare("UPDATE students SET plan = 'free', plan_expires_at = NULL, last_active_at = ? WHERE phone = ?")
              .bind(ts, phone).run();
            await upsertStudentSubscription(db, sid, "ssw_pro", 0, true);
            if (body.revoke_all) {
              for (const tc of TRACK_CODES) {
                await upsertStudentSubscription(db, sid, tc, 0, true);
              }
            }
          } else {
            const resolved = resolvePlanTrack(plan, days);
            const effectiveDays = days > 0 ? days : resolved.days;
            const subRes = await upsertStudentSubscription(db, sid, resolved.track_code, effectiveDays, false);
            exp = subRes.expires_at;
            if (resolved.grantsLegacyPro) {
              await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
                .bind(plan, exp, ts, phone).run();
            } else {
              await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?")
                .bind(ts, phone).run();
            }
          }
          const updated = await findStudentByPhone(db, phone);
          const pub = await formatStudentWithSubs(db, updated);
          return json({ ok: true, phone, plan, plan_expires_at: exp, student: pub });
        }

        // Per-Level / Per-Track Subscription Grant or Revoke
        if (path === "/api/admin/students/subscription" && request.method === "POST") {
          const body = await request.json();
          const phone = normalizePhone(body.phone);
          const trackCode = String(body.track_code || "").trim().toLowerCase();
          const action = String(body.action || "").trim().toLowerCase();
          const days = Number(body.days ?? 30);

          if (!VALID_TRACK_SET.has(trackCode)) {
            return json({ ok: false, error: "Invalid track_code. Allowed: " + TRACK_CODES.join(", ") }, 400);
          }
          const stu = await findStudentByPhone(db, phone);
          if (!stu) return json({ ok: false, error: "Student not found" }, 404);

          const sid = getStudentNumericId(stu);
          const ts = nowIso();
          const isRevoke = action === "revoke" || days <= 0;
          const res = await upsertStudentSubscription(db, sid, trackCode, isRevoke ? 0 : days, isRevoke);

          // Keep legacy students.plan in sync when granting/revoking ssw_pro or all_access
          if (trackCode === "ssw_pro" || trackCode === "all_access") {
            if (!isRevoke) {
              await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
                .bind(trackCode === "all_access" ? "all_access" : "monthly", res.expires_at, ts, phone).run();
            } else {
              const otherTrack = trackCode === "all_access" ? "ssw_pro" : "all_access";
              const otherRow = await db
                .prepare("SELECT status, expires_at FROM student_subscriptions WHERE student_id = ? AND track_code = ?")
                .bind(sid, otherTrack)
                .first();
              const otherActive = otherRow && otherRow.status === "active" && otherRow.expires_at && new Date(otherRow.expires_at) > new Date();
              if (otherActive) {
                await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
                  .bind(otherTrack === "all_access" ? "all_access" : "monthly", otherRow.expires_at, ts, phone).run();
              } else {
                await db.prepare("UPDATE students SET plan = 'free', plan_expires_at = NULL, last_active_at = ? WHERE phone = ?")
                  .bind(ts, phone).run();
              }
            }
          } else {
            await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?").bind(ts, phone).run();
          }

          const updated = await findStudentByPhone(db, phone);
          const pub = await formatStudentWithSubs(db, updated);
          return json({
            ok: true,
            phone,
            track_code: trackCode,
            status: res.status,
            expires_at: res.expires_at,
            student: pub,
          });
        }

        // Create Coupons (single or B2B school bulk)
        if (path === "/api/admin/coupons/create" && request.method === "POST") {
          const body = await request.json();
          const prefix = String(body.prefix || "SCHOOL").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) || "KP";
          const count = Math.max(1, Math.min(50, Number(body.count || 1)));
          const planId = String(body.plan_id || "monthly");
          const durationDays = Math.max(1, Math.min(365, Number(body.duration_days || 30)));
          const maxUses = Math.max(1, Math.min(500, Number(body.max_uses || 1)));
          const label = String(body.label || "Promo Batch");
          const customCode = String(body.custom_code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
          const created = [];
          const ts = nowIso();

          for (let i = 0; i < count; i++) {
            const code = (count === 1 && customCode) ? customCode : randomCode(prefix, 5);
            await db.prepare(
              "INSERT OR REPLACE INTO coupons (code, plan_id, duration_days, max_uses, used_count, label, active, created_at) VALUES (?, ?, ?, ?, 0, ?, 1, ?)"
            ).bind(code, planId, durationDays, maxUses, label, ts).run();
            created.push(code);
          }
          return json({ ok: true, codes: created });
        }

        // Toggle / Delete Coupon
        if (path === "/api/admin/coupons/toggle" && request.method === "POST") {
          const body = await request.json();
          await db.prepare("UPDATE coupons SET active = ? WHERE code = ?").bind(body.active ? 1 : 0, body.code).run();
          return json({ ok: true });
        }

        // Save Custom Question
        if (path === "/api/admin/questions/save" && request.method === "POST") {
          const q = await request.json();
          const id = String(q.id || randomCode("CMS", 4));
          await db.prepare(
            "INSERT OR REPLACE INTO custom_questions (id, sector, category, question_ja, reading_ja, question_my, options_json, correct_index, explanation_my, key_terms_json, is_free, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          ).bind(
            id,
            String(q.sector || "kaigo_skills"),
            String(q.category || "Custom"),
            String(q.question_ja || ""),
            String(q.reading_ja || ""),
            String(q.question_my || ""),
            JSON.stringify(q.options || []),
            Number(q.correctIndex || 0),
            String(q.explanation_my || ""),
            JSON.stringify(q.key_terms || []),
            q.isFree ? 1 : 0,
            nowIso()
          ).run();
          return json({ ok: true, id });
        }

        // Delete Custom Question
        if (path === "/api/admin/questions/delete" && request.method === "POST") {
          const body = await request.json();
          await db.prepare("DELETE FROM custom_questions WHERE id = ?").bind(String(body.id || "")).run();
          return json({ ok: true });
        }

        // Update Settings (KBZPay, Prices, Announcement, Gemini Key, Admin PIN)
        if (path === "/api/admin/settings/save" && request.method === "POST") {
          const body = await request.json();
          const allowed = [
            "brand_name", "kpay_phone", "kpay_name", "kpay_qr_image",
            "price_monthly_mmk", "price_exam60_mmk", "price_diaspora_mmk", "price_school_mmk",
            "price_jlpt_n5_30_mmk", "price_jlpt_n5_90_mmk",
            "price_jlpt_n4_30_mmk", "price_jlpt_n4_90_mmk",
            "price_jlpt_n3_30_mmk", "price_jlpt_n3_120_mmk",
            "price_jlpt_n2_30_mmk", "price_jlpt_n2_120_mmk",
            "price_jlpt_n1_30_mmk", "price_jlpt_n1_150_mmk",
            "price_all_access_30_mmk", "price_all_access_90_mmk",
            "support_telegram", "support_facebook", "support_viber",
            "announcement_my", "announcement_en", "gemini_api_key"
          ];
          for (const k of allowed) {
            if (body[k] !== undefined) {
              await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)")
                .bind(k, String(body[k])).run();
            }
          }
          if (body.new_admin_pin && String(body.new_admin_pin).trim().length >= 4) {
            const newHash = await sha256("kaigopass-admin:" + String(body.new_admin_pin).trim());
            await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('admin_pin_hash', ?)")
              .bind(newHash).run();
            const newTok = await makeAdminToken(newHash);
            return json({ ok: true, new_token: newTok });
          }
          return json({ ok: true });
        }
      }

      return json({ ok: false, error: "Not found" }, 404);
    } catch (err) {
      return json({ ok: false, error: String(err?.message || err) }, 500);
    }
  },
};
