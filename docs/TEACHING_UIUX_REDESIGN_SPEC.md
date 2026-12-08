# KaigoPass AI — Teaching UI/UX & 3D Art-Direction Redesign Spec

> Grounded in Duolingo Dark Mode, Brilliant.org, LingoDeer, WaniKani, Drops, and Breath of the Wild HUD minimalism. Target: calm, tactile, human-crafted 390px mobile + desktop study app with deep warm dark studio tones (NO plain flat white backgrounds), NFC Burmese typography (`letter-spacing: 0`), and STRICTLY ZERO Unicode emojis.

---

## 1. Anti-AI-Slop Rules (Mandatory Removals)

| Current "AI-Made" Tell (REMOVE) | Human-Crafted Replacement (SHIP) |
| :--- | :--- |
| Stacked `1px border-slate-700/800` glass cages inside cages | Separate sections by warm fill step (`--canvas` -> `--surface`) + `20–24px` whitespace; use borders only on interactive choice tiles/inputs |
| ALL-CAPS eyebrows (`MHLW & OTAFF 2026`, `DAILY SHRINE QUESTS`, `ROAD TO TOKYO JOURNEY`) | Delete completely. Start every view directly with clear Burmese/English headline (`font-my-display`) |
| Middle-dot/pipe metadata chains (`STAGE 1 · LV 1`, `MHLW \| 120+ CBT`) | Max 1 clean metric per slot (e.g., `15 မိနစ်` or `6/15`) |
| Floating black oval pills over 3D primitives + `3D Orbit` bar | Zero HTML overlays on 3D canvas; let the lit lantern path communicate progress visually |
| 3-bar stacked mobile header + persistent nav during quizzes | 1 slim `52px` Home top bar; **0 global chrome** during active lessons/quizzes |
| Uniform 5-card fast-travel & 3-card stat Tailwind grids | 1 dominant winding vertical Learning Path + 1 clear Next Lesson CTA |

---

## 2. Color Tokens & Typography (`src/index.css`)

Shift from cold blue-slate (`#070B14`) to warm Kyoto sumi-ink charcoal and cedar lacquer tones:

```css
:root {
  --canvas: #12141A;          /* Warm sumi-ink app background */
  --surface: #1B1E27;         /* Primary card / sheet surface */
  --surface-raised: #242834;  /* Tactile neutral tile / active hover */
  --surface-sunken: #0D0F14;  /* Inputs, progress tracks, recessed wells */
  --lip-neutral: #0A0C10;     /* 3D bottom lip for dark neutral controls */
  --border-tile: #2E3342;     /* 2px structural edge on quiz/flashcard tiles */
  --ink-1: #F5F2EC;           /* Warm washi off-white primary text */
  --ink-2: #ABA8A1;           /* Secondary Burmese/English copy */
  --ink-3: #6E6C67;           /* Locked / inactive states */
  --jade: #23B98E;            --jade-lip: #137A5C;      /* Primary CTA & Correct */
  --vermilion: #E05263;       --vermilion-lip: #9B2838; /* Wrong, Pro CTA, Mic record */
  --amber: #E6AE4C;           --amber-lip: #9E6E1E;     /* Streak, XP, Furigana, Gold node */
  --sheet-ok: #132A23;        --sheet-err: #2D151B;     /* Slide-up feedback drawers */
}
```

- **Typography Hygiene**: Display `MM Khyay`, Headings `MM Sanpya`, Body `MM Padauk` (`15px`, `line-height: 1.82`), Japanese `Noto Sans JP` (`18–21px` stems, `36–42px` flashcard kanji). Enforce `letter-spacing: 0 !important; text-transform: none;` on all `.font-my-*` classes. Normalize all Myanmar strings to NFC (`\u1037\u103A`).
- **Icons**: `lucide-react` (`strokeWidth={2.2}`) + crisp Japanese kanji/kana marks only. **Zero Unicode emojis** (`U+1F300–1FAFF`, `U+2600–27BF`, `U+FE0F`).

---

## 3. Tactile 3D Push Buttons & Choice Tiles

Use `box-shadow` (not `border-bottom`) for the bottom lip so `:active` depresses smoothly with zero layout reflow:

```css
.btn-tactile {
  min-height: 52px; border-radius: 16px; font-weight: 700; border: none;
  transition: transform 60ms ease, box-shadow 60ms ease, filter 120ms ease;
}
.btn-tactile:active:not(:disabled) { transform: translateY(4px); box-shadow: 0 0 0 transparent !important; }
.btn-jade { background: var(--jade); color: #091813; box-shadow: 0 4px 0 var(--jade-lip); }
.btn-vermilion { background: var(--vermilion); color: #FFF8F8; box-shadow: 0 4px 0 var(--vermilion-lip); }
.btn-neutral { background: var(--surface-raised); color: var(--ink-1); box-shadow: 0 4px 0 var(--lip-neutral); }

.choice-tile {
  min-height: 56px; border-radius: 16px; background: var(--surface);
  border: 2px solid var(--border-tile); box-shadow: 0 3px 0 var(--lip-neutral);
  transition: transform 60ms ease, border-color 120ms ease, background 120ms ease;
}
.choice-tile:active { transform: translateY(3px); box-shadow: 0 0 0 var(--lip-neutral); }
.choice-tile[data-state="selected"] { border-color: var(--amber); background: rgba(230,174,76,0.11); }
.choice-tile[data-state="correct"]  { border-color: var(--jade); background: rgba(35,185,142,0.14); }
.choice-tile[data-state="wrong"]    { border-color: var(--vermilion); background: rgba(224,82,99,0.14); }
```

---

## 4. Home Learning Path (`App.tsx`) — 390px Mobile & Desktop

- **Single 52px Top Bar (`bg-[#12141A]/90 backdrop-blur-md`, no 2nd XP ribbon)**:
  - Left: Torii emblem + Flame streak (`1d`, `--amber`) + Star XP (`120 XP`).
  - Right: `MY/EN` toggle chip + Account avatar (houses SFX mute, PWA Install, Logout, Level rank inside popover — eliminates 4 boxed header buttons).
- **Serene 3D Kyoto Twilight Hero (`h-[220px]` mobile / `h-[280px]` desktop)**:
  - Mounted cleanly in flow (NOT fighting page scroll; `pointer-events-none` on mobile touch). Bottom `80px` fades seamlessly via `linear-gradient(to bottom, transparent, #12141A)` into the warm studio canvas. Zero floating text pills over the canvas.
- **1 Dominant Next-Lesson Banner (overlaps canvas gradient by `-20px`, `mx-4` / `max-w-[560px]`)**:
  - Shows active Unit title in crisp Burmese + single concise subtext (`15 မေးခွန်း` / `5 min`) + full-width `.btn-jade` CTA (`စတင်လေ့ကျင့်မည်` / `Start Lesson`).
- **Winding Vertical Learning Path (`max-w-[420px] mx-auto px-4 py-6`)**:
  - 6 sequential SSW Units arranged in a calm Duolingo S-curve (`translateX` offsets `[0, 48, 60, 16, -44, -52]` px on 390px) connected by a subtle dashed `#2E3342` SVG curve:
    1. Free 15-Min Diagnostic -> 2. Kaigo Skills (`介護技能`) -> 3. Kaigo Japanese (`介護日本語`) -> 4. Keigo Interview Drill -> 5. Food Service & Mfg -> 6. JFT-Basic & Full Mock.
  - **Node States**: Active (`72px` circular `.btn-jade`, `6px` lip, gentle outer pulse ring + clean label below); Completed (`64px` `--amber` dome + check icon); Locked/Pro (`64px` `--surface-raised` dome + lock icon; tapping previews unit or routes to Pro).
  - Tapping a node opens a compact anchored card right beneath it with unit title, `Practice / Timed Exam` pill, and 1 tactile Start button.
- **Desktop (`>=1024px`)**: Centered 2-column layout (`max-w-[1040px]`): Left `620px` (3D Twilight Banner + Winding Path); Right sticky `320px` rail with 1 clean Daily Goal Ring card (unified daily progress + Claim XP when ready) and direct links to Keigo, Flashcards, JIS Resume, and Pro.
- **4-Tab Mobile Bottom Dock (`56px + safe-bottom`, solid `#161820`, hidden during active quiz)**: `Learn` (Path + CBT) | `Keigo` | `Cards` (Vocab + JIS) | `Pro`.

---

## 5. Distraction-Free Lesson & Quiz Screen (`ExamSimulator.tsx`)

When `active === true`, render **full-viewport (`fixed inset-0 z-50 bg-[#12141A] flex flex-col`)** — hide global header, 3D scene clutter, and bottom dock completely.

- **Single 48px Top Bar (`px-4 flex items-center gap-3`)**:
  - `[X]` Exit icon button | Thick `12px` rounded Progress Bar (`--surface-sunken` track, `--jade` fill with subtle top inner sheen `rgba(255,255,255,0.22)`) | Right slot: Combo Flame (`x3`, shown only when `combo >= 2`) or Countdown Timer (Timed Exam mode only) + subtle Grid/Flag icon.
- **Focused Question Body (`flex-1 overflow-y-auto px-5 pt-2 pb-28 max-w-[600px] mx-auto w-full`)**:
  - Inline Utility Strip (borderless soft chips, `mb-3`): `40px` round tactile Audio button (`0.9x`) + tiny `0.7x` chip + `あ` (Furigana) & `မြန်` (Burmese) toggle chips.
  - Prompt: Crisp `19px` Japanese bold stem, optional `13px` `--amber` reading, optional `15px` `--ink-2` Burmese translation.
  - **4 Tactile `.choice-tile` Options (`space-y-3 mt-5`)**: Left `28px` rounded keycap (`1`–`4`), Japanese text + compact Burmese line. All 4 fit cleanly within a `390x844` viewport.
- **Two-Step Thumb-Zone Check & Slide-Up Feedback Drawer**:
  - **Practice Mode**: Selecting a choice highlights it (`data-state="selected"`). Pinned bottom bar (`px-5 pt-3 safe-bottom bg-[#12141A]`) holds 1 full-width `.btn-tactile`: muted disabled until selected -> `.btn-jade` (`စစ်ဆေးမည်` / `Check`).
  - Pressing `Check` plays pentatonic SFX (`playCorrect` / `playWrong`) and slides up a full-width **Feedback Sheet (`fixed inset-x-0 bottom-0 z-60 rounded-t-[24px] px-5 pt-5 safe-bottom`)** (`220ms cubic-bezier(0.22,1,0.36,1)`):
    - **Correct**: `bg-[--sheet-ok] border-t-2 border-[--jade]`, Check icon + bold Burmese praise + `+25 XP`, concise 2-line Sensei takeaway, full-width `.btn-jade` `ဆက်သွားမည်` (`Continue`).
    - **Wrong**: `bg-[--sheet-err] border-t-2 border-[--vermilion]`, X icon + correct choice text + concise Burmese explanation (`ဘာကြောင့်လဲ`), full-width `.btn-vermilion` `နားလည်ပါပြီ` (`Continue`).
  - **Timed CBT Mode**: Single-tap saves answer; bottom bar shows compact `Prev` + `.btn-jade` `Next / Submit` -> clean pass/fail Scorecard (`>=60%`) with mistake review list.

---

## 6. Keigo Dojo, Vocab Flashcards & KBZPay Checkout

- **Keigo Dojo (`KeigoDojo.tsx`)**:
  - Top bar: Compact Drill Selector pill (`Drill 1 / 12` opens bottom/dropdown list) replacing the wide bordered card strip.
  - **Dialogue Stage**: Interviewer speech bubble (`--surface`, subtle warm tail, role badge in `--jade`) with 1 prominent Audio button + `0.7x` + calm Burmese context line.
  - **Thumb-First Response Area**: Centered `64px` circular `.btn-vermilion` Mic button (pulsing ring while recording) + 3 tappable Keigo starter chips (e.g., `承知いたしました`, `恐れ入りますが`) that insert into a clean `--surface-sunken` textarea + full-width `.btn-jade` `Grade My Keigo`.
  - **Slide-Up Grade Sheet**: Large score readout (`84/100`), Jade matched-marker chips, concise Burmese tip, and collapsible "Model Answer & Common Mistake" section.
- **Vocab Flashcards & JIS Resume (`VocabAndResume.tsx`)**:
  - Segmented fill pill at top (`Flashcards | JIS Resume`).
  - **Single-Card SRS Deck (default, with optional compact List toggle)**: Sector filter chips + slim mastery bar (`12 / 120`) + **1 large centered tactile card (`min-h-[300px] max-w-[380px] rounded-[24px] bg-[--surface] shadow-[0_6px_0_#0A0C10]`)** with subtle top sector color stripe.
    - Front: `40px` bold Kanji + tactile `Audio` button + tap anywhere to flip.
    - Back: `--amber` reading, `20px` bold Burmese meaning, English gloss, 1 workplace example + Audio.
  - Bottom thumb pair: `.btn-neutral` `ပြန်ကျက်မည်` (`Again`) | `.btn-jade` `မှတ်မိပြီ +10 XP` (`Got It`).
- **KBZPay Checkout (`KpayUpgrade.tsx`)**:
  - Clean Burmese headline + value contrast sentence (zero uppercase eyebrow).
  - **Focused Plan Picker**: 3 clean selectable rows (`60-Day Exam Pass 95,000 MMK` pre-selected with `2px solid --amber`, showing 3 concise perks; unselected plans stay compact until tapped).
  - **Trust-First KBZPay Card**: Deep KBZ blue (`#0057B8`) header strip -> QR (if uploaded) + large phone number + tactile `.btn-neutral` `Copy` button + locked exact amount chip (`95,000 MMK`).
  - **Clean 2-Field Slip Form**: Rounded upload dropzone with instant thumbnail preview, 2 `--surface-sunken` inputs (`Transaction ID`, `Sender Name`), full-width `.btn-vermilion` Submit (`ပြေစာတင်မည်`), plus a quiet text toggle below for `Redeem Coupon` (avoiding a competing card).

---

## 7. Three.js Art-Direction Upgrade (`KaigoWorld3D.tsx`)

Transform the 3D canvas from toy polygon shrines into a **crafted Kyoto Twilight Sanctuary Horizon** (*Monument Valley* / *Breath of the Wild* calm):

1. **Twilight Sky Dome (`ShaderMaterial`, `THREE.BackSide`)**: Vertical 3-stop gradient `#0E1220` (zenith indigo) -> `#251C36` (twilight plum) -> `#6E3B4A` / `#C46D53` (warm low dusk horizon) + soft warm moon disc with subtle radial halo + sparse stars above `y > 0.28` only.
2. **Sculpted Mount Fuji (`LatheGeometry`, NOT a 6-sided cone)**: Concave volcanic silhouette curve (`r` flaring smoothly at base) with subtle ridge vertex displacement and custom height-blend `ShaderMaterial` — dusk-peach snow cap (`#E8C9BE`) blending softly into atmospheric violet slopes (`#24223B`) and `FogExp2(0x191826, 0.032)`.
3. **Calm Reflective Water & Layered Mist Hills**: Low-roughness (`0.14`) dark lake plane (`#111522`) catching warm lantern & moon reflections + 2 distant dark silhouette mountain ridges for painterly depth. Remove floating corner rocks, spinning octahedrons, and hovering torus rings.
4. **Curved Stepping-Stone Lantern Path + Authentic Torii**:
   - Winding path of beveled irregular stone slabs leading toward **1 graceful Vermilion-Cedar Torii** (`#C74848` warm lacquer, curved upturned *kasagi* beam via `QuadraticBezierCurve3` + `ExtrudeGeometry`, dark basalt bases).
   - **6 Carved Stone Toro Lanterns** paired 1-to-1 with the 6 Learning Path Units (`completedUnits` prop): completed units glow warm amber (`#FFB85C`, additive halo sprite + wet-stone `PointLight`, `decay: 2`), active unit pulses gently, upcoming units remain softly unlit stone. Advancing a lesson lights the next lantern and triggers 60 slow drifting sakura petals (`InstancedMesh`) + subtle gold ember rise on level-up.
5. **Mobile Performance & Ergonomics**: Keep Three.js r187 APIs (`THREE.Timer`, `ACESFilmicToneMapping`, `exposure: 1.05`, DPR `<= 1.5`, full unmount disposal + CSS twilight gradient fallback). Remove `OrbitControls` drag capture on Home so 390px vertical thumb scrolling is 100% native and effortless; use subtle pointer/scroll parallax + smooth `MathUtils.damp` camera dolly along the lantern path.
