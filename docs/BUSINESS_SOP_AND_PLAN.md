# KaigoPass AI — Master Launch Plan, Architecture & Business Operations SOP

> **Business:** KaigoPass AI (`#6` of 100 Simulated Businesses | Verified Score `77.4` | M12 Target `\$14,500/mo` | M24 Ceiling `\$45,000/mo`)
> **Market Position:** Myanmar's flagship Burmese-explained Japan SSW (*Tokutei Ginou*) CBT Exam Simulator, AI *Keigo* Interview Dojo, and JIS *Rirekisho* Resume Studio — engineered 100% mobile-first for Android & iOS phones, offline-resilient for Yangon blackouts, 100% faceless, and monetized natively via **KBZPay** (local MMK) + **Diaspora Passes** (Japan/Thailand/Malaysia).

---

## 1. End-to-End Overnight Build Plan (Executed Autonomously)

### Phase A — Brand Identity & Zero-Emoji Visual System
- **Palette ("Kyoto Precision / Midnight Exam Desk"):** Deep indigo-obsidian canvas (`#070B14`), elevated desk cards (`#0E1525`), interactive surfaces (`#151F35`), Torii crimson primary CTA (`#E64860`), verification jade (`#22C59B`), imperial gold (`#EAB354`). Zero plain flat white/grey screens.
- **Typography:** Self-hosted Burmese WOFF2 (`MM Myanmar Khyay` display, `MM Myanmar Sanpya` headers, `MM Padauk` crisp exam body) with `letter-spacing: 0` on all Myanmar Unicode and generous `1.55–1.85` line heights, paired with `Noto Sans JP` + `Plus Jakarta Sans`.
- **Hard Zero-Emoji Guarantee:** Strictly zero Unicode emojis anywhere in the Student App, Admin App, data banks, or UI copy. Every icon is a crisp geometric SVG (`lucide-react` + bespoke crest).
- **Generated Assets:** Square brand mark (`192px`, `512px`, `180px` Apple Touch Icon, social avatar), atmospheric midnight study-desk hero artwork, and Kyoto/Tokyo social cover banner.

### Phase B — Full-Stack Serverless Cloud Backend (Cloudflare Workers + D1 SQLite)
- Hosted at **APAC/Singapore Edge** (`99.99%` uptime, unaffected by Yangon 4h-on/8h-off blackouts).
- **Database Schema (`kaigopass-db`):**
  - `students`: phone (unique login), full name, 4-digit PIN hash, target SSW sector, plan (`free|monthly|exam60|diaspora`), `plan_expires_at`, total exams, best score, streak days.
  - `payments`: order code (`KP-XXXX`), student phone, plan ID, amount MMK, KBZPay 6-digit transaction ID, sender account name, compressed payment-slip screenshot, status (`pending|approved|rejected`), admin note, timestamps.
  - `exam_attempts`: student phone, sector, mode (`diagnostic|mock|practice`), score %, passed flag, category breakdown JSON, timestamp.
  - `questions`: custom CMS-added/edited SSW questions merged seamlessly with the built-in 120+ official-style question bank.
  - `coupons`: single-use or B2B school bulk promo codes (`100%` or percentage unlock for Yangon Japanese language schools).
  - `settings`: live-editable KBZPay phone number, KBZPay account holder name, KBZPay QR image (uploadable from Admin App!), pricing tiers, Telegram/Viber/Facebook links, announcement banner, and optional Gemini API key for live AI voice-interview grading.

### Phase C — Student PWA (Android & iOS Installable Web App)
- **Dual-Platform PWA:** `manifest.json`, iOS `apple-mobile-web-app-capable`, `apple-touch-icon`, offline Service Worker (`sw.js`) caching the full 120+ question exam bank and 150-card vocabulary vault so students keep studying during blackouts or weak mobile data, plus an interactive Burmese/English **Android Chrome + iOS Safari "Add to Home Screen" Guide**.
- **Core Student Modules (Familiar Mobile Bottom-Nav UX):**
  1. **Landing & Instant Sample Preview:** Live interactive real Prometric Kaigo question right on the landing page so skeptical Myanmar users *feel* the accuracy before signing up (zero scam paranoia).
  2. **Prometric-Style SSW CBT Exam Simulator (120+ Verified Questions across 5 Tracks):**
     - **Kaigo Skills (介護技能評価試験)** — Dignity, Care Process, Anatomy/Mobility, Dementia, Hygiene/Infection Control
     - **Kaigo Japanese Language (介護日本語評価試験)** — Care vocabulary, shift-handover sentences, nurse-call comprehension
     - **Food Service (外食業)** — HACCP hygiene, customer *Keigo*, kitchen safety & allergen management
     - **Food & Beverage Manufacturing (飲食料品製造)** — Sanitation, CCP hazard control, line safety
     - **JFT-Basic A2 & Hospitality (宿泊 / JFT)** — Essential workplace Japanese & polite reception
     - Includes: Real Prometric countdown timer, Furigana toggle, Burmese translation toggle, question flag navigator grid, instant deep Burmese explanation (why right + why traps are wrong + key Kanji), **Free 15-Minute Diagnostic**, and **Downloadable Readiness Certificate Card**.
  3. **AI Keigo Japanese Interview Dojo:** 12 real SSW hiring interview scenarios with native Japanese (`ja-JP`) audio playback (normal + `0.75x` slow learner speed), Furigana + Burmese guide, microphone voice practice (Web Speech API) or typed response, instant Keigo politeness rubric score (*Teineigo / Sonkeigo / Kenjougo* detection + optional live Gemini API deep critique).
  4. **Vocab & Kanji Flashcard Vault:** 150 essential SSW workplace flashcards organized by sector with audio pronunciation, Burmese meaning, example sentence, and Mastery tracking (`Known / Review Again`).
  5. **JIS-Format Japanese *Rirekisho* (履歴書) Builder:** Burmese-guided input form generating an authentic Japanese standard *Rirekisho* resume layout ready to print/save as PDF on any phone.
  6. **KBZPay Checkout & Slip Verification:** Clear plan cards (`45,000 MMK/mo`, `95,000 MMK / 60-Day Pass`, `180,000 MMK / SSW-2 Japan Diaspora 90-Day`), displays Founder's live KBZPay QR & number (1-tap Copy Number), student enters 6-digit KBZPay TxID + uploads slip screenshot -> immediately appears in Admin App + tracks live status (`Pending Review` -> `Approved / Active`).

### Phase D — Standalone Admin PWA (`/admin.html`)
- Installable as a **separate Home Screen app icon (`KaigoPass Admin`)** on your Android/iOS phone.
- PIN-protected login (default secure PIN provided in morning handoff, changeable inside Admin Settings).
- **5 Executive Tabs:**
  1. **Overview KPIs:** Live MMK revenue (today / 30d / total), pending KBZPay approvals badge, active Pro students, diagnostic-to-Pro conversion %, sector demand breakdown.
  2. **KBZPay Approval Desk:** Full queue of student slips with zoomable slip image, 6-digit TxID duplicate-fraud detector, 1-click **Approve & Unlock Pro** or **Reject with Burmese note**.
  3. **Students & School Coupons CRM:** Search by phone/name, inspect exam history, manually activate/extend Pro days, generate bulk B2B school voucher codes (`SCHOOL-2026-XX`) for Yangon Japanese language schools.
  4. **Question Bank CMS:** Add/edit/delete questions across any SSW sector live without code deploys.
  5. **KBZPay, Pricing & Marketing Controls:** Upload your real KBZPay QR code image, set KBZPay account name & phone, adjust prices, publish in-app announcements, and copy ready-made Facebook/TikTok/Telegram marketing posts.

### Phase E — Faceless Marketing Engine, Videos & Socials
- **Rendered Ready-to-Post Vertical Videos (1080×1920 MP4):** Render 4 crisp, faceless Burmese+Japanese Prometric Quiz TikTok/Reels videos with native Japanese audio + animated countdowns + Burmese answer reveals.
- **30-Day Content Calendar & Copy Library:** Complete Burmese+Japanese scripts for TikTok (zero-VPN Myanmar reach), Facebook (trust/social proof), and Telegram/Viber (retention + daily quizzes).
- **Live Social Setup:** Inspect active browser sessions, create/configure Facebook Page & Telegram Channel where logged in (uploading bespoke logo & cover + live app URL + publishing expert launch posts), and report exact status/login handoff for TikTok cleanly if gated by CAPTCHA/OTP.

---

## 2. Expert Business Operations Bible (SOP)

### 2.1 Brand Positioning & Legal Compliance Guardrails (NON-NEGOTIABLE)
1. **Strict Identity:** KaigoPass AI is strictly an **Exam-Preparation, Japanese Language & Career-Readiness Software Platform** — **NEVER** promise guaranteed Japan visas, job placement, or charge brokerage/placement fees (avoids Myanmar OEA licensing violations AND Japan's Employment Security Act penalties).
2. **Defeating Myanmar "Scam Page" Paranoia (Faceless Trust Protocol):**
   - Never ask for `45,000 MMK` before delivering undeniable value. Every post funnels to the **Free 15-Minute Prometric Diagnostic** (zero payment, zero credit card, instant score + Burmese explanation).
   - Maintain a public **Telegram Pass-Proof & Student Review Channel** posting anonymized real exam scorecards and official Prometric pass slips.
   - Keep KBZPay checkout transparent: display a dedicated KBZPay account name/QR, exact 6-digit TxID receipt, and `< 15 minute` approval SLA during waking hours (`9:00 AM – 11:00 PM MMT`).
3. **Payment & Treasury Hygiene:**
   - **Never mix business KBZPay inflows with random crypto P2P buyers** (prevents triangle-scam account freezes).
   - Keep Level-2 KBZPay inflows well under the `10M MMK/day` ceiling; once monthly revenue crosses `10M MMK/mo`, register a **Dinger / MyanMyanPay MMQR** merchant account (individual NRC onboarding, `0.5%–1%` fee) for automatic instant Pro unlocking without manual slip approval.
   - **Inflation Hedge:** Because MMK depreciates `21%–24%/yr`, sweep surplus MMK profits weekly into hard assets/gold/business infra (LiFePO4 backup, agency ad accounts) rather than letting Kyats sit idle.

### 2.2 Pricing Ladder & Unit Economics (Dec 2026 Myanmar Street FX ~4,500 MMK/USD)
| Plan | Price | Target Buyer | Margin | Upgrade Trigger |
| :--- | :--- | :--- | :---: | :--- |
| **Free Diagnostic** | `0 MMK` | Cold TikTok/FB/Telegram traffic | Lead Magnet | 15-min diagnostic + 10 sample questions + 2 Keigo drills + 30 flashcards |
| **Monthly Pro** | `45,000 MMK` (~\$10) | Yangon/Mandalay SSW students (under-cuts 185k–250k MMK classes by 75%) | ~93% | Full 120+ CBT bank (all 5 tracks), unlimited timed mocks, all 12 Keigo drills, 150 flashcards, JIS Rirekisho PDF |
| **60-Day Exam Pass** | `95,000 MMK` (~\$21) | Exam takers within 1–2 months of Prometric date *(Main Anchor!)* | ~94% | Full Pro + Exam-Week Mistake Clinic + Verified Readiness Certificate + Priority Support |
| **Japan Diaspora / SSW-2 Pass** | `180,000 MMK` / `¥6,000` (90 days) | Myanmar workers already in Japan/Thailand/Malaysia preparing for SSW-2 or sector switch | ~95% | Full Pro + 90-day access + Advanced Keigo + Bilingual JIS Rirekisho |
| **B2B School Bulk Pack** | `600,000 MMK/mo` (30 student coupons) | Yangon/Mandalay Japanese language schools & OEAs | ~96% | 30 redeemable student Pro codes generated in Admin App in 10 seconds |

### 2.3 Daily Solo Founder Routine (20% Human Time — Under 90 Minutes/Day!)
- **Morning Check (`15 min`, 9:30 AM MMT):** Open **KaigoPass Admin PWA** on phone -> verify pending KBZPay slips against your KBZPay app notification history (match exact amount + last 6 digits of TxID) -> tap **Approve** (auto-unlocks Pro immediately!).
- **Midday Growth (`30 min`, 1:00 PM MMT):** Post 1 pre-rendered faceless TikTok quiz video + cross-post text/carousel version to Facebook Page & Telegram Channel; reply to top 10 comments with the Free Diagnostic link (never drop raw links inside spammy comments — pin the link in bio/first comment).
- **Evening Conversion & B2B (`30 min`, 7:30 PM MMT):** Second KBZPay slip approval batch -> message 3 Yangon Japanese language schools or Senseis on Viber/Facebook offering 5 FREE student Pro vouchers so they test it and buy the `600,000 MMK/mo` School Pack.
- **Weekly Sunday Audit (`30 min`):** Export revenue KPIs from Admin App, check which exam questions students fail most, add 15 fresh questions via Admin CMS (AI-drafted in 5 min), and sweep surplus MMK out of inflation.

### 2.4 Customer Support & Anti-Fraud SOP (Burmese Scripts Ready)
- **Fake Slip Detection SOP:**
  1. Never approve based on a screenshot alone (edited KBZPay slips are common in Myanmar!).
  2. Always cross-check the **6-digit Transaction ID + exact MMK amount + sender name** directly inside your own KBZPay app history.
  3. The Admin App automatically flags duplicate TxIDs in crimson so no student can reuse a friend's slip twice.
- **Standard Support Replies (Zero Live-Chat Burnout):**
  - *Approval Confirmation:* `မင်္ဂလာပါ။ KBZPay ငွေလွှဲစစ်ဆေးပြီးပါပြီ။ KaigoPass AI Pro အကောင့်ကို ဖွင့်ပေးပြီးဖြစ်ပါတယ်။ App ကို Refresh လုပ်ပြီး CBT စာမေးပွဲနဲ့ Keigo လေ့ကျင့်ခန်းအားလုံးကို စတင်အသုံးပြုနိုင်ပါပြီ။`
  - *Invalid/Unclear Slip:* `မင်္ဂလာပါ။ ပေးပို့ထားသော KBZPay ပြေစာ Transaction ID ကို စစ်ဆေးရာတွင် မကိုက်ညီပါသဖြင့် ငွေလွှဲပြေစာအပြည့်အစုံ (နောက်ဆုံးဂဏန်း ၆ လုံးပါဝင်သောပုံ) ကို ပြန်လည်ပေးပို့ပေးပါခင်ဗျာ။`
  - *iPhone Install Help:* `iPhone အသုံးပြုသူများ Safari ဖြင့် ဝင်ပြီး အောက်ခြေရှိ Share ခလုတ်ကိုနှိပ်ကာ "Add to Home Screen" ကိုရွေးချယ်လိုက်ပါက ဖုန်း App တစ်ခုလို အမြန်ဖွင့်သုံးနိုင်ပါပြီ။`

### 2.5 30-Day Growth Playbook (0 to First 200 Paying Students = ~9M–12M MMK/mo)
- **Week 1 (Launch & Zero-CAC TikTok Seeding):** Post 2 faceless Prometric Quiz videos/day on TikTok (unblocked in Myanmar, 21M adults!) using high-tension hooks: *"Kaigo စာမေးပွဲဖြေမယ့်သူ ၁၀ ယောက်မှာ ၈ ယောက် မှားတတ်တဲ့ မေးခွန်း"* -> CTA: free 15-min diagnostic in bio.
- **Week 2 (Facebook + Telegram Community Flywheel):** Publish daily 1-question visual quiz cards on Facebook Page & Telegram Channel; incentivize students to screenshot their Readiness Scorecard and tag the page for 7 free Pro days.
- **Week 3 (Sensei & Tokyo-Caregiver UGC Leverage — Stay 100% Faceless!):** Partner with 3–5 Myanmar caregivers already working in Japan or popular Burmese JLPT TikTok creators on a **25% recurring affiliate coupon code** (tracked directly via Admin App coupon codes!). They show *their* face reviewing your app; you stay 100% faceless behind the brand.
- **Week 4 (B2B Yangon School Expansion):** Pitch 20 Yangon/Mandalay Japanese language centers with a free 30-day Teacher Trial + `600,000 MMK/mo` 30-seat School Pack. Closing just 5 schools locks in `3,000,000 MMK/mo` predictable B2B recurring revenue on top of B2C sales.
