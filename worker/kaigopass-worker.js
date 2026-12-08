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
  support_telegram: "https://t.me/kaigopassmm",
  support_facebook: "https://www.facebook.com",
  support_viber: "09-790-000-000",
  announcement_my: "2026 ဂျပန် SSW (Kaigo / Food / JFT) စာမေးပွဲအတွက် ၁၅ မိနစ် အခမဲ့ Diagnostic စစ်ဆေးပြီး မိမိ၏ အောင်မြင်နိုင်ခြေကို ချက်ချင်းကြည့်ရှုနိုင်ပါပြီ။",
  announcement_en: "Take the free 15-minute Prometric SSW Diagnostic and get an instant Burmese score breakdown.",
  gemini_api_key: "",
  admin_pin_hash: "",
};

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

function formatStudentPublic(s) {
  const active = isPlanActive(s);
  return {
    phone: s.phone,
    name: s.name,
    sector: s.sector,
    plan: active ? s.plan : "free",
    is_pro: active,
    plan_expires_at: s.plan_expires_at,
    total_exams: s.total_exams,
    best_score: s.best_score,
    streak_days: s.streak_days,
    created_at: s.created_at,
    last_active_at: s.last_active_at,
  };
}

function planDays(planId) {
  if (planId === "monthly") return 30;
  if (planId === "exam60") return 60;
  if (planId === "diaspora") return 90;
  if (planId === "trial7") return 7;
  return 30;
}

function deterministicKeigoGrade(userText, requiredMarkers = [], modelAnswerJa = "") {
  const clean = String(userText || "").trim();
  if (!clean) {
    return {
      score: 0,
      level: "Incomplete",
      politeness_my: "ဂျပန်စာ သို့မဟုတ် အသံဖြင့် ဖြေဆိုချက် ထည့်သွင်းပေးပါ။",
      matched_markers: [],
      missing_markers: requiredMarkers,
      tip_my: "အောက်ပါ စံပြ Keigo အဖြေကို နားထောင်ပြီး အသံထွက်လေ့ကျင့်ကြည့်ပါ။",
      graded_by: "rubric-engine",
    };
  }
  const politeEndings = ["ます", "です", "ました", "でしょうか", "ください", "いたします", "ございます", "おります", "申し上げます", "失礼"];
  const casualFlags = ["だ。", "だよ", "だね", "じゃん", "やる", "食う", "お前", "うん"];

  const matched = requiredMarkers.filter(m => clean.includes(m));
  const missing = requiredMarkers.filter(m => !clean.includes(m));
  const politeHits = politeEndings.filter(p => clean.includes(p)).length;
  const casualHits = casualFlags.filter(c => clean.includes(c)).length;

  let score = 40;
  if (requiredMarkers.length > 0) {
    score += Math.round((matched.length / requiredMarkers.length) * 40);
  }
  score += Math.min(20, politeHits * 7);
  score -= casualHits * 15;
  if (clean.length < 8) score = Math.min(score, 45);
  score = Math.max(15, Math.min(98, score));

  let level = "Needs Keigo Polish";
  let politeness_my = "အခြေခံနားလည်မှုရှိသော်လည်း ဂျပန်လုပ်ငန်းခွင်သုံး Keigo (ယဉ်ကျေးသောအသုံးအနှုန်း) ပိုမိုပြည့်စုံရန် လိုအပ်ပါသည်။";
  if (score >= 82) {
    level = "Interview Ready (SSW Pass)";
    politeness_my = "အလွန်ကောင်းမွန်ပါသည်။ ဂျပန်လုပ်ငန်းခွင်နှင့် SSW အင်တာဗျူးတွင် ယုံကြည်စိတ်ချစွာ အသုံးပြုနိုင်သော ယဉ်ကျေးသည့် Keigo အဆင့်ဖြစ်ပါသည်။";
  } else if (score >= 65) {
    level = "Polite (Teineigo)";
    politeness_my = "ယဉ်ကျေးမှုရှိပြီး နားလည်ရလွယ်ကူပါသည်။ သို့သော် အဓိက Keigo စကားလုံးအချို့ ထပ်ဖြည့်နိုင်ပါက အမှတ်ပြည့်ရရှိပါမည်။";
  }

  let tip_my = missing.length > 0
    ? `ထပ်ဖြည့်သင့်သော အဓိက စကားလုံးများ - ${missing.join(" / ")}။ စံပြအဖြေ (${modelAnswerJa}) ကို နှေးကွေးသောအသံဖြင့် ၃ ကြိမ်လိုက်ဆိုလေ့ကျင့်ပါ။`
    : "အဓိက Keigo စကားလုံးအားလုံး ပါဝင်ပါသည်။ အသံထွက်တည်ငြိမ်မှုနှင့် အမြန်နှုန်းကို ထပ်မံလေ့ကျင့်ပါ။";

  if (casualHits > 0) {
    tip_my = "သာမန်သူငယ်ချင်းပြောစကား (Casual) အသုံးအနှုန်းပါဝင်နေပါသည်။ ဂျပန်အင်တာဗျူးတွင် です/ます သို့မဟုတ် いたします/ございます ပုံစံဖြင့်သာ ပြန်လည်ဖြေဆိုပါ။";
  }

  return {
    score,
    level,
    politeness_my,
    matched_markers: matched,
    missing_markers: missing,
    tip_my,
    graded_by: "rubric-engine",
  };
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
      // 1. Health Check
      if (path === "/api/health" && request.method === "GET") {
        const ping = await db.prepare("SELECT 1 AS ok").first();
        return json({ ok: true, service: "kaigopass-api", region: "APAC", db_ok: Boolean(ping?.ok), ts: nowIso() });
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
          return json({ ok: false, error: "ဖုန်းနံပါတ်၊ အမည် နှင့် PIN ဂဏန်း ၄ လုံးအထက် ဖြည့်သွင်းပေးပါ။" }, 400);
        }

        const existing = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        const pinHash = await sha256("stu-pin:" + phone + ":" + pin);
        if (existing) {
          if (existing.pin_hash !== pinHash) {
            return json({ ok: false, error: "ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ဖွင့်ပြီးသားဖြစ်ပါသည်။ Login ဝင်ရောက်ပါ။" }, 409);
          }
          const token = await makeStudentToken(phone, pinHash);
          return json({ ok: true, token, student: formatStudentPublic(existing) });
        }

        const ts = nowIso();
        await db.prepare(
          "INSERT INTO students (phone, name, pin_hash, sector, plan, plan_expires_at, total_exams, best_score, streak_days, created_at, last_active_at) VALUES (?, ?, ?, ?, 'free', NULL, 0, 0, 1, ?, ?)"
        ).bind(phone, name, pinHash, sector, ts, ts).run();

        const created = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        const token = await makeStudentToken(phone, pinHash);
        return json({ ok: true, token, student: formatStudentPublic(created) });
      }

      if (path === "/api/auth/login" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.phone);
        const pin = String(body.pin || "").trim();
        if (phone.length < 7 || pin.length < 4) {
          return json({ ok: false, error: "ဖုန်းနံပါတ်နှင့် PIN မှန်ကန်စွာ ဖြည့်သွင်းပါ။" }, 400);
        }
        const stu = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        if (!stu) {
          return json({ ok: false, error: "အကောင့်မတွေ့ရှိပါ။ အကောင့်အသစ် ဖွင့်လှစ်ပါ။" }, 404);
        }
        const pinHash = await sha256("stu-pin:" + phone + ":" + pin);
        if (stu.pin_hash !== pinHash) {
          return json({ ok: false, error: "PIN ဂဏန်း မှားယွင်းနေပါသည်။" }, 401);
        }
        await db.prepare("UPDATE students SET last_active_at = ? WHERE phone = ?").bind(nowIso(), phone).run();
        const token = await makeStudentToken(phone, pinHash);
        const attempts = await db.prepare("SELECT * FROM exam_attempts WHERE student_phone = ? ORDER BY created_at DESC LIMIT 20").bind(phone).all();
        const payments = await db.prepare("SELECT order_code, plan_id, amount_mmk, kpay_tx_id, sender_name, status, admin_note, created_at, reviewed_at FROM payments WHERE student_phone = ? ORDER BY created_at DESC LIMIT 10").bind(phone).all();
        return json({
          ok: true,
          token,
          student: formatStudentPublic(stu),
          attempts: attempts.results || [],
          payments: payments.results || [],
        });
      }

      // 4. Student Profile Refresh
      if (path === "/api/student/me" && request.method === "GET") {
        const phone = normalizePhone(url.searchParams.get("phone"));
        const tok = request.headers.get("X-Student-Token") || "";
        const stu = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        if (!stu) return json({ ok: false, error: "Student not found" }, 404);
        const expected = await makeStudentToken(phone, stu.pin_hash);
        if (tok !== expected) return json({ ok: false, error: "Unauthorized" }, 401);

        const attempts = await db.prepare("SELECT * FROM exam_attempts WHERE student_phone = ? ORDER BY created_at DESC LIMIT 20").bind(phone).all();
        const payments = await db.prepare("SELECT order_code, plan_id, amount_mmk, kpay_tx_id, sender_name, status, admin_note, created_at, reviewed_at FROM payments WHERE student_phone = ? ORDER BY created_at DESC LIMIT 10").bind(phone).all();
        return json({
          ok: true,
          student: formatStudentPublic(stu),
          attempts: attempts.results || [],
          payments: payments.results || [],
        });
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

      // 6. Submit KBZPay Slip Order
      if (path === "/api/payments/submit" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.student_phone);
        const name = String(body.student_name || "").trim() || "Student";
        const planId = String(body.plan_id || "monthly");
        const amountMmk = Number(body.amount_mmk || 45000);
        const kpayTxId = String(body.kpay_tx_id || "").replace(/[^0-9A-Za-z]/g, "").trim();
        const senderName = String(body.sender_name || "").trim();
        const slipImage = String(body.slip_image || "").slice(0, 650000); // compressed jpeg/webp dataURL

        if (phone.length < 7 || kpayTxId.length < 6 || !senderName) {
          return json({ ok: false, error: "KBZPay Transaction ID (အနည်းဆုံး ၆ လုံး) နှင့် ငွေလွှဲသူအမည် ဖြည့်သွင်းပေးပါ။" }, 400);
        }

        // Duplicate TxID fraud check
        const dup = await db.prepare("SELECT order_code FROM payments WHERE kpay_tx_id = ? LIMIT 1").bind(kpayTxId).first();
        const isDup = dup ? 1 : 0;
        const orderCode = randomCode("KP", 6);
        const ts = nowIso();

        await db.prepare(
          "INSERT INTO payments (order_code, student_phone, student_name, plan_id, amount_mmk, kpay_tx_id, sender_name, slip_image, is_duplicate_tx, status, admin_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?)"
        ).bind(orderCode, phone, name, planId, amountMmk, kpayTxId, senderName, slipImage, isDup, ts).run();

        return json({
          ok: true,
          order_code: orderCode,
          status: "pending",
          is_duplicate_tx: Boolean(isDup),
          message_my: "KBZPay ငွေလွှဲပြေစာ လက်ခံရရှိပါပြီ။ Admin မှ ၁၅ မိနစ်အတွင်း စစ်ဆေးပြီး Pro အကောင့် ဖွင့်ပေးပါမည်။",
        });
      }

      // 7. Redeem School / Launch Coupon Code
      if (path === "/api/coupons/redeem" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.student_phone);
        const code = String(body.code || "").trim().toUpperCase();
        if (phone.length < 7 || !code) {
          return json({ ok: false, error: "ကူပွန်ကုဒ် မှန်ကန်စွာ ထည့်သွင်းပါ။" }, 400);
        }
        const stu = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        if (!stu) return json({ ok: false, error: "အကောင့်အရင် ဝင်ရောက်ပေးပါ။" }, 404);

        const cpn = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(code).first();
        if (!cpn || cpn.used_count >= cpn.max_uses) {
          return json({ ok: false, error: "ကူပွန်ကုဒ် မမှန်ကန်ပါ သို့မဟုတ် အသုံးပြုခွင့် ပြည့်သွားပါပြီ။" }, 400);
        }

        const newExp = addDaysIso(cpn.duration_days, stu.plan_expires_at);
        await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
          .bind(cpn.plan_id, newExp, nowIso(), phone).run();
        await db.prepare("UPDATE coupons SET used_count = used_count + 1 WHERE code = ?").bind(code).run();

        const updated = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        return json({ ok: true, student: formatStudentPublic(updated), duration_days: cpn.duration_days });
      }

      // 8. AI Keigo Grader (Gemini Live if configured, Deterministic Rubric otherwise)
      if (path === "/api/ai/grade-keigo" && request.method === "POST") {
        const body = await request.json();
        const userText = String(body.user_response_ja || "").trim();
        const promptJa = String(body.prompt_ja || "");
        const modelJa = String(body.model_answer_ja || "");
        const requiredMarkers = Array.isArray(body.required_markers) ? body.required_markers : [];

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
                      text: `You are a strict Japanese SSW Nursing Care & Hospitality Keigo interview coach for Myanmar students. ZERO emojis. Return ONLY valid JSON with keys: score (0-100 int), level (short English string), politeness_my (Burmese Unicode evaluation), tip_my (specific Burmese Unicode correction & Keigo improvement tip), matched_markers (string[]), missing_markers (string[]).
Interviewer prompt (Japanese): ${promptJa}
Expected model Keigo answer: ${modelJa}
Key markers: ${requiredMarkers.join(", ")}
Student answer: ${userText}`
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
              return json({ ok: true, result: { ...parsed, graded_by: "gemini-live" } });
            }
          } catch (_) {
            // Fallback cleanly to deterministic engine
          }
        }
        return json({ ok: true, result: deterministicKeigoGrade(userText, requiredMarkers, modelJa) });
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
          const studentsRes = await db.prepare("SELECT * FROM students ORDER BY last_active_at DESC LIMIT 300").all();
          const couponsRes = await db.prepare("SELECT * FROM coupons ORDER BY created_at DESC LIMIT 100").all();
          const questionsRes = await db.prepare("SELECT * FROM custom_questions ORDER BY created_at DESC LIMIT 200").all();
          const attemptsRes = await db.prepare("SELECT sector, score_pct, passed, created_at FROM exam_attempts ORDER BY created_at DESC LIMIT 500").all();
          const settings = await getSettingsMap(db);
          const safeSettings = { ...settings };
          delete safeSettings.admin_pin_hash;

          const payments = paymentsRes.results || [];
          const students = (studentsRes.results || []).map(formatStudentPublic);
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

        // Approve / Reject Payment Slip
        if (path === "/api/admin/payments/review" && request.method === "POST") {
          const body = await request.json();
          const orderCode = String(body.order_code || "");
          const action = body.action === "approve" ? "approved" : "rejected";
          const adminNote = String(body.admin_note || "");
          const pay = await db.prepare("SELECT * FROM payments WHERE order_code = ?").bind(orderCode).first();
          if (!pay) return json({ ok: false, error: "Order not found" }, 404);

          const ts = nowIso();
          await db.prepare("UPDATE payments SET status = ?, admin_note = ?, reviewed_at = ? WHERE order_code = ?")
            .bind(action, adminNote, ts, orderCode).run();

          if (action === "approved") {
            const days = planDays(pay.plan_id);
            const stu = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(pay.student_phone).first();
            if (stu) {
              const newExp = addDaysIso(days, stu.plan_expires_at);
              await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
                .bind(pay.plan_id, newExp, ts, pay.student_phone).run();
            } else {
              const pinHash = await sha256("stu-pin:" + pay.student_phone + ":1234");
              const newExp = addDaysIso(days);
              await db.prepare(
                "INSERT INTO students (phone, name, pin_hash, sector, plan, plan_expires_at, total_exams, best_score, streak_days, created_at, last_active_at) VALUES (?, ?, ?, 'kaigo_skills', ?, ?, 0, 0, 1, ?, ?)"
              ).bind(pay.student_phone, pay.student_name, pinHash, pay.plan_id, newExp, ts, ts).run();
            }
          }
          return json({ ok: true, order_code: orderCode, status: action });
        }

        // Manual Student Plan Grant / Revoke
        if (path === "/api/admin/students/plan" && request.method === "POST") {
          const body = await request.json();
          const phone = normalizePhone(body.phone);
          const plan = String(body.plan || "free");
          const days = Number(body.days || 30);
          const exp = plan === "free" ? null : addDaysIso(days);
          await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
            .bind(plan, exp, nowIso(), phone).run();
          return json({ ok: true, phone, plan, plan_expires_at: exp });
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
