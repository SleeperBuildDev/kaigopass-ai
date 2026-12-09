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
  announcement_my: "2026 ဂျပန် SSW (Kaigo / Food / JFT) စာမေးပွဲအတွက် ၁၅ မိနစ် အခမဲ့ Diagnostic စစ်ဆေးပြီး မိမိ၏ အောင်မြင်နိုင်ခြေကို ချက်ချင်းကြည့်ရှုနိုင်ပါပြီ။",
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
  return String(str || "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim();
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
        return json({
          ok: true,
          service: "kaigopass-api",
          region: "APAC",
          db_ok: Boolean(ping?.ok),
          grader_version: "rubric-engine-v2",
          has_ai_binding: Boolean(env.AI),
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

        const existing = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        const pinHash = await sha256("stu-pin:" + phone + ":" + pin);
        if (existing) {
          if (existing.pin_hash !== pinHash) {
            return json({ ok: false, error: "ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ဖွင့်ပြီးသားဖြစ်ပါသည်။ Login ဝင်ရောက်ပါ။" }, 409);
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
          return json({ ok: false, error: "ဖုန်းနံပါတ်နှင့် PIN မှန်ကန်စွာ ဖြည့်သွင်းပါ။" }, 400);
        }
        const stu = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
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

        return json({
          ok: true,
          order_code: orderCode,
          status: "pending",
          is_duplicate_tx: Boolean(isDup),
          message_my: "KBZPay ငွေလွှဲပြေစာ လက်ခံရရှိပါပြီ။ Admin မှ ၁၅ မိနစ်အတွင်း စစ်ဆေးပြီး Pro အကောင့် ဖွင့်ပေးပါမည်။",
        });
      }

      // 7. Redeem School / Launch Coupon Code
      if (path === "/api/coupons/redeem" && request.method === "POST") {
        const body = await request.json();
        const phone = normalizePhone(body.student_phone);
        const code = String(body.code || "").trim().toUpperCase();
        if (phone.length < 7 || !code) {
          return json({ ok: false, error: "ကူပွန်ကုဒ် မှန်ကန်စွာ ထည့်သွင်းပါ။" }, 400);
        }
        const stu = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        if (!stu) return json({ ok: false, error: "အကောင့်အရင် ဝင်ရောက်ပေးပါ။" }, 404);

        const cpn = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(code).first();
        if (!cpn || cpn.used_count >= cpn.max_uses) {
          return json({ ok: false, error: "ကူပွန်ကုဒ် မမှန်ကန်ပါ သို့မဟုတ် အသုံးပြုခွင့် ပြည့်သွားပါပြီ။" }, 400);
        }

        const newExp = addDaysIso(cpn.duration_days, stu.plan_expires_at);
        await db.prepare("UPDATE students SET plan = ?, plan_expires_at = ?, last_active_at = ? WHERE phone = ?")
          .bind(cpn.plan_id, newExp, nowIso(), phone).run();
        await db.prepare("UPDATE coupons SET used_count = used_count + 1 WHERE code = ?").bind(code).run();

        const updated = await db.prepare("SELECT * FROM students WHERE phone = ?").bind(phone).first();
        return json({ ok: true, student: formatStudentPublic(updated), duration_days: cpn.duration_days });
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
