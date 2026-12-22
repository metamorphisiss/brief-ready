# BriefReady — build prompt

> Paste this whole file into Claude Code as the first message in an empty project folder. Everything here is decided. Do not ask design questions; where something is marked **ASSUMPTION**, take it and list it in `docs/DECISIONS.md`. Build in the phases of section 3, in order, and stop at the end of each phase to run its acceptance checks.

---

## 0. What you are building

**BriefReady** is a website where a freelancer or a small team pastes what a client sent (an email thread, a WhatsApp chat, their own notes, a reply) and gets back a draft brief in which every point is one of:

- **Confirmed** — the client said it, and the app shows the client's exact words as proof.
- **Unclear** — the client said something vague or partial ("modern", "ASAP", "a few pages").
- **Missing** — nobody has said anything about it yet.

From that it produces an editable brief and checklist (only confirmed details are filled in; everything else reads "To be confirmed"), a readiness count, short prioritised questions to send back to the client, and a versioned history of what changed. It also works as a small portfolio manager: every client is a project folder, with a calendar of deadlines, a quote generator and a simple earnings page.

Tagline: **"Never let an assumption pass as a requirement."**

### Non-negotiables (these override anything below if they ever conflict)

1. **Code decides the label, never the AI.** The AI may suggest a reading. A deterministic validator must confirm that the quoted words really exist in the original text. If they do not, the point becomes **Unclear**. The AI can never produce **Confirmed** on its own.
2. **Every Confirmed point carries a quote** that is a literal substring of the original paste, and clicking the point highlights those words in the original.
3. **The original paste is stored untouched.** Cleaning and masking produce a separate copy.
4. **Names, phones, emails, IDs, addresses and numbers are masked before any text leaves the browser for an AI model** (7.3, 8.5). The engine runs in the browser for the user's own pastes; the AI route only ever receives masked text. (The same engine also runs in a token-scoped server route when a client answers on a share link, 7.11.)
5. **The app must work end to end with no AI at all** (rules-only mode). AI only improves the unresolved parts.
6. **No platform integrations.** No WhatsApp/Slack/Gmail/Calendar APIs. Sharing is by prefilled links and copy buttons only.
7. **Readiness is counted by code**, from node states. Never by AI.
8. Readable on a phone and a laptop. Fully keyboard-usable. Respects `prefers-reduced-motion`.

---

## 1. Stack (ASSUMPTION — take these unless something is impossible)

| Layer | Choice | Notes |
|---|---|---|
| App | Next.js (App Router) + TypeScript (strict) | One deployable. Route handlers do the server work. |
| Styling | Tailwind CSS + CSS variables for tokens | Tokens in section 5 are the single source of colour. |
| UI motion | Whatever each React Bits component needs (GSAP, Motion, OGL/three are all possible) + CSS 3D transforms for flip cards | Install per component, not globally. |
| Icons | Tabler Icons (outline) | Same set as the design mockups. |
| Fonts | Bricolage Grotesque (headlines, big numbers), Geist (UI), Geist Mono (small labels) | Via `next/font`. All sans-serif. No serif anywhere. |
| Auth, DB, files | **Supabase** (Auth, Postgres, Storage) with row-level security | Email + password and Google sign-in. **Use the new publishable (`sb_publishable_…`) and secret (`sb_secret_…`) API keys, not the legacy `anon`/`service_role` keys** (section 15). |
| Validation | Zod for every API boundary and every AI response | |
| Engine | A pure TypeScript package `packages/engine` with no framework imports | Runs **in the browser** for the user's own pastes (private, instant, rules-only works offline). The same package also runs in a token-scoped server route when a client answers on a share link, because the freelancer's browser may be closed (7.11). Tree data files and test cases are language-neutral if it is ever ported. |
| Tests | Vitest (engine, ~100 cases), Playwright (3 end-to-end flows) | |
| Hosting | Vercel for the app, Supabase for data | Free Supabase projects pause when idle — add a keep-alive note to the README and use a seeded demo account for judging. |

---

## 2. Repository layout

```
briefready/
├─ apps/web/
│  ├─ app/
│  │  ├─ (marketing)/page.tsx                 # Landing
│  │  ├─ (auth)/login/page.tsx
│  │  ├─ (auth)/signup/page.tsx
│  │  ├─ (app)/layout.tsx                     # Rail + top bar + paste bar host
│  │  ├─ (app)/home/page.tsx                  # Folders 70% + calendar 30%
│  │  ├─ (app)/new/page.tsx                   # New project flow
│  │  ├─ (app)/earnings/page.tsx
│  │  ├─ (app)/settings/page.tsx              # Rates, AI mode, profile
│  │  ├─ (app)/p/[projectId]/layout.tsx       # Project header + tabs + paste bar
│  │  ├─ (app)/p/[projectId]/page.tsx         # Overview
│  │  ├─ (app)/p/[projectId]/features/page.tsx
│  │  ├─ (app)/p/[projectId]/messages/page.tsx
│  │  ├─ (app)/p/[projectId]/assets/page.tsx
│  │  ├─ (app)/p/[projectId]/hosting/page.tsx
│  │  ├─ (app)/p/[projectId]/history/page.tsx
│  │  ├─ c/[token]/page.tsx                   # Public client page (share link), mobile-first
│  │  └─ api/
│  │     ├─ ai/route.ts                       # receives ONLY the masked payload; runs the free-model chain (8.3); returns raw JSON. No engine logic, no text logging
│  │     ├─ (reply handled in the browser: only the affected nodes go to /api/ai)
│  │     ├─ share/route.ts                    # create / revoke share link
│  │     ├─ client-answer/route.ts            # public, token-scoped; runs the same engine package server-side to re-evaluate affected nodes (7.11)
│  │     └─ health/route.ts
│  ├─ components/
│  │  ├─ reactbits/                           # copied-in React Bits components, restyled (section 10)
│  │  ├─ ui/                                  # Button, Chip, Card, Tabs, Dialog, Toast, Tooltip
│  │  ├─ brief/                               # OriginalPane, PointCard, ReadinessRing, BriefDoc
│  │  ├─ messages/                            # TopicChips, Draft, ChannelSwitch
│  │  ├─ home/                                # FolderGrid, Agenda, MoneyStrip
│  │  ├─ landing/                             # Hero, HeroArt (inline SVG), FlipCards, WavesIntro
│  │  └─ motion/                              # useReducedMotion, presets, timelines
│  ├─ lib/                                    # supabase clients, ai adapter, quote, dates, format
│  └─ styles/tokens.css                       # the palette (section 5) — the only place hex codes live
├─ packages/engine/
│  ├─ src/clean/                              # whatsapp.ts, email.ts, noise.ts, normalize.ts
│  ├─ src/mask/                               # patterns.ts, mask.ts, unmask.ts
│  ├─ src/rules/                              # vague.ts, dates.ts, amounts.ts, negation.ts, pages.ts
│  ├─ src/tree/                               # load.ts, evaluate.ts, readiness.ts
│  ├─ src/validate/                           # quote.ts (substring check), schema.ts
│  ├─ src/questions/                          # rank.ts, templates.ts
│  ├─ src/diff/                               # versions.ts (New/Changed/Conflict/Removed)
│  ├─ src/vagueness/                          # insights.ts
│  ├─ data/trees/                             # common.yml, ecommerce.yml, informational.yml
│  ├─ data/lexicon/                           # vague-en.json, vague-hinglish.json (stretch)
│  ├─ eval/                                   # runs fixtures through rules-only and each AI provider; prints the deck's 3 metrics -> docs/EVAL.md
│  └─ test/                                   # fixtures: real-looking pastes + expected labels
├─ supabase/
│  ├─ migrations/                             # SQL from section 9
│  └─ seed.sql                                # Bella's Bistro demo + 2 more projects
├─ docs/
│  ├─ README.md  DECISIONS.md  ROADMAP.md  PRIVACY.md  ARCHITECTURE.md  EVAL.md  PLAN_MAP.md
│  └─ DEMO_SCRIPT.md                          # a 3-minute run of the demo
└─ .env.example
```

---

## 3. Build phases (stop and verify after each)

| Phase | Round | Build | Done when |
|---|---|---|---|
| **P0** | — | Repo, tokens, fonts, UI primitives, Supabase project, auth (sign up / log in / log out), app shell with rail + top bar | You can sign up, land on an empty Home, and every primitive renders in the palette |
| **P1** | 2 | Engine: clean → mask → rules → trees → validator → readiness. No AI yet. Fixtures + tests | `vitest` passes; the Bella's Bistro paste yields the expected Confirmed/Unclear/Missing set |
| **P2** | 2 | Paste bar (universal) + project Overview: original beside review, click a point → words highlight, brief with "To be confirmed", readiness ring, copy/edit | Paste → review in under 2 s with AI off; copy buttons work |
| **P3** | 2 | Questions + Messages by topic + templates + WhatsApp/email/Slack output | Each topic produces ≤3 chat questions or ≤5 email questions |
| **P4** | 2 | AI layer (free-model chain with 4 fallbacks, own key, local), validator gate, caching, per-user and per-provider caps, eval per provider | AI on gives better coverage than AI off; a fabricated quote is rejected in a test; killing each provider in turn still returns a result |
| **P5** | 2→3 | The three named improvements: **change history**, **share-and-answer link**, **vagueness insights** | A client answer on the link updates the brief and shows in History |
| **P6** | 3 | Home (folders + calendar + money strip), New project flow, stage filters, reminders in the app | Create 3 projects, see deadlines on the calendar |
| **P7** | 3 | Quote generator, payment plan, quote→project conversion, earnings, quote risk label | A quote converts to a project in one click and shows in earnings once Paid |
| **P8** | 3 | Assets, inspiration board, hosting and domain tab, landing polish (waves intro, flip cards), docs, demo script | Landing animation plays on first load only; docs complete |
| **Stretch** | — | Local AI mode, Hinglish lexicon, screenshot reading, "export a builder prompt" | Only after P8 |

Keep P0–P4 free of Supabase-dependent *logic*: the engine and review screen must work with a local in-memory store first, then persist. Accounts must never block the core flow.

---

## 4. Information architecture

```
Landing ─► Sign up / Log in ─► First-run setup (rates)
                                   │
                                   ▼
Home  ── folders (70%) + calendar/agenda (30%) + money strip
 │  "+" ─► New project  (paste first message OR start from a quote)
 │
 ├─ Project  Overview · Features · Messages · Assets · Hosting and domain · History
 │            (paste bar pinned at the bottom of every tab)
 ├─ Earnings
 ├─ Settings (rates, AI mode, profile, export, delete account)
 └─ Public client page  /c/[token]  (no login)
```

---

## 5. Design system

### 5.1 Palette — **Lavender · Lemon · Cantaloupe · Watermelon** on deep ink and warm paper

Replace the earlier pine-and-persimmon scheme everywhere. The four brights come from the reference the team chose; the periwinkle swatch was swapped for a lavender. The dark ink and the paper are **ASSUMPTIONS** (the reference has no neutrals): a violet-black so the brights glow, and a warm cream so nothing is stark white.

```css
/* apps/web/styles/tokens.css — the ONLY place hex codes appear */
:root{
  /* brights */
  --lavender:#B9A6FF;     /* Confirmed, brand highlight, "New" */
  --lemon:#FCFF82;        /* Unclear, highlighter, sparkles */
  --cantaloupe:#FF9C6D;   /* Changed, hero sun, warm fills */
  --watermelon:#FD5959;   /* Primary button, Conflict, urgent */

  /* neutrals */
  --ink:#17122B;          /* dark base, all text on light surfaces */
  --ink-2:#241C42;        /* raised dark surfaces */
  --ink-3:#342A5E;        /* borders and hover on dark */
  --paper:#F7F0E3;        /* app background (light areas) */
  --card:#FFFAF0;         /* cards on paper */
  --mute:#5A5470;         /* secondary text on paper */
  --line:rgba(23,18,43,.13);
  --on-dark:#F7F0E3;      /* text on ink */
  --on-dark-mute:#B8B2C0;

  /* text-safe accents on light surfaces (the brights are too pale for small text) */
  --lavender-text:#5B3FD6;
  --watermelon-text:#C23333;

  /* chips (light surfaces) */
  --chip-confirmed-bg:#DDD3FF; --chip-confirmed-fg:#2E2170;
  --chip-unclear-bg:var(--lemon); --chip-unclear-fg:var(--ink);
  --chip-conflict-bg:var(--watermelon); --chip-conflict-fg:var(--ink);
  --chip-changed-bg:var(--cantaloupe); --chip-changed-fg:var(--ink);
  --chip-new-bg:var(--lavender); --chip-new-fg:var(--ink);
}
```

**Semantic map** (one meaning per colour, always paired with a text label and an icon, never colour alone):

| Meaning | Colour | Shape |
|---|---|---|
| Confirmed | Lavender | filled chip + check icon |
| Unclear | Lemon | filled chip + "?" icon |
| Missing | none | **dashed** outline chip + dash icon |
| History: New | Lavender | filled chip |
| History: Changed | Cantaloupe | filled chip |
| History: Conflict | Watermelon | filled chip |
| History: Removed | grey, struck through | outline chip |
| Primary action / urgent / money at risk | Watermelon (ink text) | filled button |
| Quote risk label | Lemon (medium), Watermelon (high) | small chip |

**Measured contrast** (WCAG, computed): ink on watermelon 5.8, ink on cantaloupe 8.8, ink on lavender 8.6, ink on lemon 17.1, paper on ink 16.0, watermelon on ink 5.8, lavender on ink 8.6, muted text on paper 6.3, `--watermelon-text` on card 5.3, `--lavender-text` on card 6.5. **Rules that follow:** never put white text on watermelon (3.1); never use plain `--watermelon` as small text on cream (3.0, use `--watermelon-text`); never use lemon or lavender as text on cream.

**Surface recipe.** Dark ink areas (landing hero, project header, Ask about panel, sidebar) with a faint film grain (SVG turbulence, ~6–9% opacity) and one soft radial glow in cantaloupe or lavender. Light areas are paper with cream cards and 1px hairlines. No glassmorphism, no blur cards, no tape/collage, no serif.

### 5.2 Type
- **Bricolage Grotesque 700/800** — page titles, big numbers, wordmark. Tight tracking (−0.04em). Hero "BriefReady": ~176px desktop, scale down with `clamp`; loosen tracking to −0.045em so letters never touch.
- **Geist 400/500/600** — all interface text. Body 16–17px, quote text 19px, never below 14px except mono labels.
- **Geist Mono 500, 12px, uppercase, +0.06em** — section labels ("ORIGINAL MESSAGE · 3 JAN").
- Minimum touch target 44px. Line length ≤ 70ch.

### 5.3 Shape, space, elevation
Radii: chips 8, buttons 14, cards 18, panels 20, pills 99. Spacing scale 4/8/12/16/20/24/32/48/64. Elevation is minimal: cards use a hairline, not a shadow. Only the paste bar and the hero art get a soft shadow.

### 5.4 Responsive
Breakpoints 480 / 768 / 1100 / 1440. Below 768: the left rail becomes a bottom tab bar (Home, Earnings, "+", Settings); project tabs become a horizontal scroll strip; "original beside review" stacks (original collapses into an accordion above the cards); Home becomes folders, then agenda; the paste bar sticks above the tab bar. The public client page is designed phone-first.

---

## 6. Pages

### 6.1 Landing (`/`)
Order, top to bottom:
1. **Waves intro** (first visit per session only): full-viewport React Bits **waves** background in lavender lines on ink, for ~1.4 s. Then the waves settle to a calm, low-contrast background behind the hero and the content appears (timeline in 9.2).
2. **Nav:** wordmark ("Brief" in paper, "Ready" in watermelon), links (Features, How it works, Privacy), "Log in", "Get started" button.
3. **Hero, two columns.** Left: mono pill "Never let an assumption pass as a requirement" in outline; huge **tech-text** "BriefReady" ("Ready" in watermelon); subline "Paste what your client sent. See what was confirmed, what's unclear and what's missing, with their exact words as proof."; buttons **Start a project** (sling-button, watermelon) and **See how it works** (outline). Right: **HeroArt**, an inline SVG illustration (no product screenshot):
   - big **cantaloupe** sun circle with a dotted orbit ring;
   - a cream speech bubble (rotated −5°) holding the "client message" as bars, with highlighted bars: **lavender** (confirmed), **lemon** (vague), **cantaloupe-tint** ("modern"), and a hand-drawn ink ring around the lemon bar;
   - dotted connector lines from the bubble to three badges: **lavender circle with a check**, **lemon circle with "?"**, **dashed ink circle with a dash** (missing);
   - a dark `--ink-2` reply bubble at the bottom right: "Hi Rohan! Two quick ones: ① How many pages? ② Live by when?" with watermelon number dots;
   - sparkles in lemon, lavender and cream; small watermelon/lavender dots.
4. **Flip cards row** (four, replaces the plain text columns): see 6.1.1.
5. **How it works** strip: Paste → Review → Ask → Repeat, as four steps with a magic-bento layout.
6. **Privacy band:** three short claims (identifiers masked before AI, original never altered, works without AI).
7. **Final call to action** and footer.

#### 6.1.1 The four flip cards
Each card is 1 of 4 in a row (2×2 on tablet, 1 column on phone). **Front:** mono number (01–04), a Bricolage title, one-line description, a small flip hint icon. **Back:** a tiny live demo built in HTML/CSS (no images), on `--ink-2` with a lavender/lemon accent.

| Card | Front | Back (mini-demo) |
|---|---|---|
| 01 Paste anything | "An email thread, a WhatsApp chat, your own notes. Noise is filtered, personal details hidden." | Three messy chat lines on the left (greeting, emoji, a phone number) → arrow → cleaned line with `[PHONE_1]` token chip |
| 02 Every point has a quote | "Click a card and the client's exact words light up." | One quote sentence with the words "online order form" highlighted lavender + a "Confirmed" chip pointing at them |
| 03 Ask in one message | "Short questions, by topic, ready for WhatsApp, Slack or email." | A two-question WhatsApp draft with a Copy button that animates to "Copied" |
| 04 Versions remember | "See what the client said before, and when it changed." | "Deadline: ~~ASAP~~ → 15 Jan" with a cantaloupe "Changed" chip |

**Behaviour:** flip on hover (desktop) and on tap or Enter/Space (touch, keyboard). 3D rotateY 180°, 600 ms, `cubic-bezier(.2,.8,.2,1)`, `backface-visibility:hidden`, perspective on the row. Only one card is flipped at a time on touch. The card is a `<button aria-pressed>` with the back content in an `aria-live="polite"` region; both faces are readable by screen readers. Under reduced motion: crossfade 150 ms, no rotation. Stagger the row's entrance (section 9).

### 6.2 Sign up / Log in
Supabase Auth: email + password and Google. Centered card on paper with an ink side panel showing the hero art on desktop. After first sign-up go to **First-run setup**: name, currency, base hourly or per-page rate, default revision rounds, default deposit %, and the AI mode (Hosted by default). Skippable; defaults apply.

### 6.3 Home (`/home`)
- **Left 70%: folders.** Grid of project folders using **folder-float** (floating folder cards). Each folder shows: client + project name, stage chip (Quote / Active / Delivered / Paid), a **comet-dial** for readiness (n of 8), next deadline, and a money chip. Click opens the project Overview. Filter chips by stage; sort by next deadline. Empty state: a single folder-shaped dashed outline with "Paste your first client message" and the prompt-bar.
- **Right 30%: calendar + agenda.** Month grid (deadlines dotted by colour: watermelon = due, lavender = reply expected, lemon = follow-up, cantaloupe = payment) and below it an "Up next" list (next 7 days) with **bell-toggle** per item.
- **Money strip** (top of the page, slim): Earned this month · Outstanding · **Money at risk** (sum of Active projects whose readiness < 5 of 8 or with an unconfirmed deposit), each with a number that counts up once on load.
- **"+" button** (rail on desktop, centre tab on mobile): opens New project.
- The universal **paste bar** is available here too: pasting with no project selected asks "Which project?" or "Create a new one?".

### 6.4 New project (`/new`)
Three entry points on one screen: paste the client's first message; start from a quote; start blank. After pasting: choose project type (E-commerce / Informational website; auto-suggested by the engine with a one-click change), client name and contact (stored; the contact is also masked from AI), then **Analyse**. Lands on Overview with the loader (lattice-loader) while analysing.

### 6.5 Project page (`/p/[id]`)
Shared header: back to Home, project name, client, **stage stamps** (Quote → Active → Delivered → Paid, click to advance, hold-button on "Mark Paid" to prevent accidents), **readiness** "n of 8" with a ring. Tabs: **Overview · Features · Messages · Assets · Hosting and domain · History**. The paste bar is pinned to the bottom of every tab.

**Overview** (the core screen, two columns, ≈ 62/38):
- Left: three summary cards (**Deadline**, **Payment**, **Hosting and domain**), each with a status chip and the last-changed note ("v2 · was 'ASAP'"); the **Look** card (expandable: palette swatches, vibe words, logo received?, fonts, references); the **Pages and features** list (each row expandable to its sub-points with status; "Expand all").
- Right: **Original message** card (literal text, highlights for the selected point, caption "Showing the words behind: Deadline"; version name is clickable and opens the earlier-wording dropdown, 7.9); **Ask about** panel (dark; topic chips Payment / Features / Look / Assets / Hosting / Deadline / **Meet**; channel switch WhatsApp · Email · Slack; draft; **Copy** and **Open** buttons); **Coming up** (reply due, submit date, payment).
- Bottom: the paste bar.

**Features:** full list of pages and features with expandable detail, a **Features doc** view (clean copyable document of everything agreed; "Copy as text" and "Copy as checklist"), and edit controls (**swipe-row**: swipe or use the row menu to Edit / Archive).
**Messages:** split by topic with a thread per topic (7.7). **Assets:** folders (Logo, Photos, Content, Documents, Inspiration), upload via "+" (7.12), received/missing status, an inspiration board (7.13). **Hosting and domain:** its own checklist (7.14). **History:** change log with New/Changed/Conflict/Removed (7.9) and the vagueness insights (7.10).

### 6.6 Earnings (`/earnings`)
Total earned (counting up), monthly bars via **activity-ribbon**, outstanding, money at risk, per-project table (quoted vs paid). A simple, honest page: no forecasting.

### 6.7 Settings (`/settings`)
Rates, deposit % and revision rounds (feeds the quote), currency, AI mode and key (7.18), message tone (Friendly / Neutral / Formal), export all data (JSON + Markdown briefs), delete account and all data (hold-button).

### 6.8 Public client page (`/c/[token]`)
No login. Mobile-first. A header with the freelancer's name and project. Sections: (1) "A few quick questions" — each question as a card with quick-choice buttons plus a free-text field; (2) "Send files" — upload logo/photos to the project's Assets (size/type limits); (3) "What do you like?" — inspiration reactions (👍 / 👎 / note) on the board; (4) "Does this look right?" — a read-only summary of confirmed points with **Confirm** and **Something's wrong** buttons. No account, no tracking. Token is long, random, revocable, optionally expiring. Rate-limited.

---

## 7. Features in detail

Each feature lists behaviour, rules, edge cases and acceptance checks. Round tags: **[R2]** core, **[R2→3]** named improvement, **[R3]** later, **[Stretch]**.

### 7.1 Universal paste bar **[R2]**
- A pinned bar at the bottom of every project tab and Home, built on **prompt-bar** with the "max" effect always on (animated glow around the bar, restyled to lavender + cantaloupe).
- Accepts: plain pasted text (email thread, WhatsApp export or multi-message paste, own notes, call notes typed or pasted, a reply). Auto-detects the source type and shows it as an editable chip ("WhatsApp chat · 14 messages").
- The **"+" button** uploads **asset files only** (images, PDFs, docs, fonts, logos) into the project's Assets. It does not read screenshots of conversations (screenshot reading is **Stretch**).
- Enter sends; Shift+Enter is a newline; sending a paste over 20,000 characters asks to trim; drag-and-drop a `.txt` or `.eml` file onto the bar to paste its text.
- On send: show a **preview sheet** with what will be kept and what was dropped (greetings, signatures, emojis, quoted old text, media lines), with a toggle "Show everything I dropped" so the user can restore a line. This is the privacy and trust moment — make it clear and fast.
- After Analyse: new/changed points animate into the review; History logs a new version.
- **Acceptance:** pasting the demo WhatsApp chat produces the preview sheet, then the review, with no AI key set.

### 7.2 Cleaning **[R2]** (`packages/engine/src/clean`)
Deterministic, no AI.
- **WhatsApp:** pattern `^\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?\]?\s*[-–]?\s*([^:]+?):\s*(.*)$` and the multi-line continuation rule (a line that does not match starts a continuation of the previous message). Detect both bracket and dash export styles, 12h and 24h, DD/MM and MM/DD (infer from values >12; otherwise ASSUMPTION: DD/MM and show the guess).
- **Email threads:** split on `On … wrote:`, `From:/Sent:/To:/Subject:` blocks, and `>` quoted lines; keep the newest message of each sender, drop quoted history, signatures (`--`, "Best regards" through the end), "Sent from my …", disclaimers.
- **Noise lines dropped:** pure greetings, thanks, "ok", "👍", stickers, "<Media omitted>", "Messages are end-to-end encrypted", "This message was deleted", missed-call lines. A message is dropped only if it carries no digits, no noun-like content and ≤ 4 words after stripping; everything else is kept.
- Output: an ordered list of `{id, speaker, role (client|me|unknown), timestamp, text, source:{start,end}}` where `source` points back into the **original** string, so highlights always map to untouched text.
- Speaker roles: the user maps names once per project ("Which one is you?"); remembered afterwards.
- **Acceptance:** 12 fixtures (6 WhatsApp styles, 4 email styles, 2 mixed) produce the expected message lists.

### 7.3 Masking **[R2]** (`packages/engine/src/mask`)
Runs in the browser on the cleaned copy before any AI call.
- Replace with stable tokens (`[PHONE_1]`, `[EMAIL_1]`, `[URL_1]`, `[CARD_1]`, `[ACCOUNT_1]`, `[ID_1]`, `[PERSON_1]`, `[ADDRESS_1]`), stored in a per-analysis map so tokens can be restored in the output. Same value → same token.
- Patterns: international and Indian phone numbers (`(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){9,12}`), emails, URLs with credentials, 13–19 digit card numbers (Luhn-checked), IBAN, Indian PAN/Aadhaar/GSTIN shapes, UPI IDs (`name@bank`), street-address lines (number + street keyword or PIN code), and **person names** (the speakers from the cleaner, plus capitalised names after "Hi/Hello/Dear/Regards/-" and the client name field).
- **Read locally, tokenised for AI:** amounts, dates, page counts and deadlines are parsed by the rules in the browser; in the AI payload they become `[AMOUNT_1]`, `[DATE_1]`, `[COUNT_1]` with only their type attached, because the deck promises "names and numbers are hidden first". Restore them in the browser.
- **Never log** pasted text or tokens server-side. The server route holds text in memory only.
- **Acceptance:** a fixture with 8 identifier types yields zero identifiers in the final AI request body (test asserts this).

### 7.4 Reading the request: rules → trees → AI → validator **[R2]**
Pipeline per paste: `clean → mask → rules → tree evaluate → (optional AI for unresolved nodes) → validate → merge → readiness`.

**Rules (deterministic):**
- Vague-word lexicon (`vague-en.json`): modern, clean, nice, simple, professional, user-friendly, responsive, fast, soon, asap, urgent, flexible, a few, some, several, etc., "like Apple", "something like", "minimal", "premium", "good", "better", "easy". Each entry has a category (style / time / quantity / quality / reference) used by the vagueness insights.
- Dates: ISO, "15 Jan", "15th January", "next Friday", "end of month", "in two weeks", relative to the message timestamp. Output exact date or `{kind:"vague", text}`.
- Amounts: ₹/Rs/INR/$/€ with k/lakh/crore, ranges ("40–50k"), "around", "budget is". Output numeric range + qualifier.
- Counts: "5 pages", "a few pages", "single page", "up to 10 products".
- **Negation and exclusion:** "no blog", "don't need login", "without payments", "we won't have a store" → node state **Ruled out** (counts as settled; shown with the quote).
- Role detection: who owns what ("I'll send the logo", "you handle the hosting") → responsibilities list (7.5).

**Decision trees (data, not code)** in `data/trees/*.yml`. Each node:
```yaml
- id: ecom.checkout.payment_method
  label: Payment methods at checkout
  parent: ecom.checkout
  topic: Payment            # which Messages thread it belongs to
  detect:                   # rule hooks
    keywords: [upi, card, cod, cash on delivery, razorpay, stripe, paypal]
    patterns: ["pay(ment)? (online|on delivery)"]
  specific_if: any_keyword_matched_with_value   # what counts as a specific answer
  vague_terms: [secure, easy payment]
  options: [UPI, Cards, Cash on delivery, Wallets]   # drives quick-choice questions
  blocks_quote: true
  ask:
    short: "How should customers pay: UPI, cards or cash on delivery?"
    email: "Which payment methods should the order form support (UPI, cards, cash on delivery)?"
```
**State per node** is decided by asking five questions in order; the first "no" decides:
1. Was it mentioned? No → **Missing**.
2. Was it ruled out? Yes → **Ruled out** (settled).
3. Is there a quote that is a literal substring of the original? No → **Unclear**.
4. Is the answer specific (not a vague term, has a value or a chosen option)? No → **Unclear**.
5. Is the parent settled? No → **Unclear** (a child can never be Confirmed while its parent is open).
All yes → **Confirmed**.

Ship two trees plus the common one: `common.yml` (the 8 components below), `ecommerce.yml` (catalogue, product fields, cart, checkout, payments, shipping, taxes, accounts, orders, admin, inventory, returns), `informational.yml` (pages, navigation, content ownership, forms, blog, SEO basics, languages, analytics, accessibility). ~40 nodes each is enough.

**The 8 common components (readiness denominators):** (1) Pages, (2) Features, (3) Look, (4) Content, (5) Deadline, (6) Budget and payment, (7) Hosting and domain, (8) Revisions and sign-off. A component counts as settled when all of its **blocking** nodes are Confirmed or Ruled out. Readiness = settled components out of 8, computed by code. Show which nodes still block each unsettled component on hover.

**AI step (only for unresolved nodes, one call per paste):** section 8.

**Validator (the gate):** for every AI result `{nodeId, state, quote, value}`: (a) quote must be a non-empty literal substring of the original text after whitespace normalisation, else state → **Unclear** and note "quote not found"; (b) if the quote lies in a message whose role is not `client` (or user-marked "agreed"), state stays **Unclear** with note "not from the client"; (c) the value must be consistent with the rules' parse if rules found one, else flag **Conflict** (7.9); (d) schema must pass Zod, else discard the whole AI result and keep rules output.

**Acceptance:** 100 vitest cases; a test where the AI returns an invented quote must end Unclear.

### 7.5 Extraction of deliverables, features, constraints, dates, responsibilities **[R2]**
Structured output stored per project: `deliverables[]`, `features[]`, `constraints[]` (budget, timeline, tech limits, "must use X"), `dates[]`, `responsibilities[]` (`{who, what, quote}`, e.g. client provides content). Each item has `state`, `quote`, `sourceMessageId`. Shown on Overview and Features. Anything not Confirmed prints as "To be confirmed" in the brief.

### 7.6 Original beside review **[R2]**
- Desktop: two panes; mobile: accordion. Left = **original**, exact characters, read-only, with the speaker and timestamp per message. Right = point cards.
- Clicking a point card scrolls the original to the quote and highlights the words (lavender for Confirmed, lemon for Unclear, ink-dashed underline for Ruled out). Clicking highlighted words selects the card. Multiple quotes per point are numbered ① ②.
- Hover a vague word to see why it is vague and the quick-choice suggestion (warm-tooltip).
- Unclear points show the exact vague phrase and a one-line "what would settle this".
- Missing points show "Not mentioned yet" and the question that would settle it.
- **Acceptance:** clicking each of the 20 demo points highlights exactly the expected character range.

### 7.7 Messages by topic **[R2]**
- Topics: **Payment, Features, Look, Assets, Hosting, Deadline** plus **Meet** (a request-a-call option inside the same Ask about panel; not a separate block).
- Each topic has a thread: the questions drafted, the date sent (user marks "Sent"), and the replies pasted back (each reply is just another paste routed to the topic).
- **Limits:** at most **3** questions per chat message (WhatsApp/Slack) and at most **5** in an email. Overflow carries to the next message with "Next up".
- **Templates (no AI):** string templates per topic, tone-aware (Friendly / Neutral / Formal), structure: opener with the client's first name → "Here is what I understood so far" (one line) → numbered questions → closing line with a gentle deadline if one exists. Questions are ordered by what blocks the quote first, then by dependency order. Prefer quick-choice phrasing ("1 / 2–5 / 6+ / not sure?").
- **Meet:** drafts a short request with two time slots taken from the user's free-form input (no calendar integration): "Would a 15-minute call on <A> or <B> work?"
- **Channels:** WhatsApp → `https://wa.me/<phone>?text=<encoded>` (phone from the contact field; if missing, copy only). Email → `mailto:<email>?subject=<>&body=<>` (truncate to ~1,800 characters with a visible note; always offer Copy). Slack → copy only. "Copy" gives a toast and the button briefly turns into "Copied".
- Use **fold-send** for the send/copy action (the draft folds like a paper plane and settles into the thread).
- **Acceptance:** for the demo, Payment yields ≤3 WhatsApp questions, the Email variant ≤5, and the encoded WhatsApp link opens correctly.

### 7.8 Brief and checklist **[R2]**
- Auto-generated document with sections: Summary, Deliverables, Pages, Features, Look, Content, Timeline, Budget and payment, Hosting and domain, Responsibilities, Revisions and sign-off, Open questions.
- Only **Confirmed** (and **Ruled out**) details are filled in; everything else shows **"To be confirmed"** in a lemon-tint marker so gaps are obvious.
- **Editable in place** (contenteditable blocks with undo); edits are stored as user overrides and never overwritten by later analyses (a later contradicting client message raises a **Conflict** instead).
- Checklist view: each Confirmed item as a tick-able deliverable, each Missing/Unclear as an open item.
- Copy buttons: "Copy brief (text)", "Copy brief (Markdown)", "Copy checklist". Print stylesheet for a clean PDF via the browser.

### 7.9 Versions and change history **[R2→3]** — *named improvement 1*
- Every paste or client reply creates a **version** (v1, v2, …) with a timestamp and a source label.
- **History tab:** a timeline. Each change is tagged **New** (lavender), **Changed** (cantaloupe), **Conflict** (watermelon) or **Removed** (grey, struck through), with before → after and the quote for each side. Filter by tag, by topic.
- **Conflict** rule: a new Confirmed value that differs from an earlier Confirmed value for the same node (e.g. deadline 15 Jan then 30 Jan) is a Conflict until the user picks which one stands; the card keeps both quotes.
- **Clickable version name** in the Original card opens a dropdown (use **swipe-row** rows) listing earlier wording for that point: "v1 · 3 Jan · 'ASAP' → v2 · 9 Jan · '15 Jan'". Selecting an entry highlights that earlier wording in the original.
- **Round 2 minimum:** tags + before/after + per-version summary. **Round 3:** filters, conflict resolution UI, "what changed since I last looked" badge on the folder.
- **Acceptance:** pasting a reply that changes the deadline yields exactly one Changed entry with both quotes.

### 7.10 Vagueness insights **[R2→3]** — *named improvement 3*
- Counts which vague words caused the most questions, per project and across all projects: a ranked bar list ("modern ×4, ASAP ×3, a few ×2") with category chips (style / time / quantity / quality / reference) and the nodes affected.
- Each vague word has a **quick fix**: a one-click question template that replaces it with a choice ("Modern like: A) minimal and white, B) bold and colourful, C) show me examples?").
- Lives on the History tab and, aggregated, on Settings → Insights. Computed by code from stored `vague_hits`.
- **Round 2 minimum:** ranked list for one project. **Round 3:** cross-project aggregation and the quick-fix templates.

### 7.11 Share-and-answer link **[R2→3]** — *named improvement 2*
- From Messages or Overview: **Create client link** → `/c/<token>` (≥ 128 bits of randomness), copy button, revoke button, optional expiry (default 14 days).
- The page shows only the *open questions* the freelancer chose to share (checkboxes), never internal notes, rates or other projects.
- When the client answers: the answer is stored as a pasted message from role `client` with source "client link", the engine (the same package, run in the token-scoped server route because the freelancer's browser may be closed) re-evaluates only the affected nodes (7.17), a new version is created, and the freelancer sees a toast + folder badge ("2 new answers").
- Client can upload assets and react to inspiration (7.13).
- **Abuse protection:** rate limit per token and IP, 5,000-character answer cap, file type/size allow-list, honeypot field. Revoked/expired links show a friendly message.
- **Acceptance:** answering two questions on the public page in a second browser updates the brief and History with no refresh needed on the freelancer's side beyond a realtime toast (Supabase Realtime).

### 7.12 Assets **[R3]**
- Folders: Logo, Photos, Content, Documents, Fonts, Inspiration. Upload from the "+" in the paste bar, drag-and-drop, or the client link. Supabase Storage, private bucket, signed URLs, per-file limit 10 MB (configurable), allow-list of types.
- Each asset: name, uploader (me/client), date, linked topic. "Received" vs "Missing" status feeds the Look and Content nodes automatically (a logo uploaded sets the logo node to Confirmed with the upload as proof).
- Grid with image thumbnails, list view for documents, rename, delete (hold-button).

### 7.13 Inspiration board **[R3]**
- A board of wireframe/layout choices and palette cards the freelancer pre-selects from a built-in library (6–8 layout sketches and 8 palettes as inline SVG/CSS) or uploads. Client reacts on the public page (like / dislike / comment). Results feed the Look card ("Client liked: warm earthy palette #3, layout B").
- Reaction counts show on the board. No external image scraping.

### 7.14 Hosting and domain tab **[R3]**
Separate tab because it is crucial. Checklist with status chips: Domain (who buys it, registrar, name chosen, name available?), DNS access (who has it), Hosting choice (client's existing / I set up / platform suggestion), Deployment method (git → host, manual upload, platform builder), SSL, Email on the domain, Handover (credentials via the client's own channel, never stored here), Ongoing ownership and renewal dates. Each row has a question template for Messages. Renewal dates create reminders (7.16). **Never store passwords or registrar credentials** — show a note saying so.

### 7.15 Quote generator **[R3]** — no AI
- Inputs: base rate (from Settings), number of pages, per-feature add-ons (each Confirmed feature has a time estimate from the tree data, editable), revision rounds (default from Settings), rush multiplier if the deadline is under N days, tax %.
- **Formula (ASSUMPTION, editable in Settings):** `subtotal = pages × pageRate + Σ(featureHours × hourlyRate) ; rush = subtotal × rushFactor if daysToDeadline < threshold ; extras = (revisionRounds − included) × revisionFee ; total = (subtotal + rush + extras) × (1 + tax)`. Show the working line by line so the client-facing number is explainable.
- Output: a clean quote view and a "Copy as message / Copy as text" button. Unconfirmed items appear in a separate "Not included until confirmed" list (this is the product's point: don't price assumptions).
- **Quote risk label (small):** chip beside the total — **Low** (readiness ≥ 7 of 8), **Medium** (5–6), **High** (≤ 4) with the blocking nodes on hover. Lemon for Medium, watermelon for High.
- **Quote → project:** a quote is a project in the **Quote** stage; "Accept" moves it to Active and creates the payment plan.

### 7.16 Payment plan, reminders, calendar **[R3]**
- **Payment plan:** default deposit % and milestones from Settings (e.g. 50% upfront, 50% on delivery); editable rows with amount, due date, status (Planned / Invoiced / Paid / Overdue). "Mark paid" is a hold-button. Overdue rows turn watermelon and feed **money at risk**.
- **Reminders (in the app only):** reply-by, follow-up (auto-suggest 2 days after a message is marked Sent), delivery, payment due, domain renewal. Each has a **bell-toggle**. They appear on the calendar and in "Up next". **No Google Calendar export, no browser notifications** (explicitly dropped for now).
- **Calendar:** month view + agenda list, colour coded as in 6.3; click a day to add a reminder; click an item to open its project.

### 7.17 AI cost control and re-evaluation **[R2]** (see section 8)
On a reply, re-run only the nodes the new message could affect (keyword and topic match), send only the new message plus the affected nodes' compact state, not the whole project.

### 7.18 Earnings and money at risk **[R3]**
Simple page: total earned, a **monthly activity ribbon** for the last 12 months, outstanding, money at risk, per-project table. Money-at-risk strip on Home (6.3). All computed from payment-plan rows; no manual entry beyond marking paid.

### 7.19 Settings: AI mode **[R2, Local = Stretch]**
Four ways to run the AI step behind one switch, plus the always-available fallback:
1. **Hosted free chain** (default): the server holds the free-provider keys and runs the chain in 8.3. Per-user daily cap (default 10 AI analyses a day). Shows remaining count and which provider answered.
2. **Your own key:** the user enters a base URL, key and model for any OpenAI-compatible endpoint (or Anthropic's API if they have a paid key). The key is stored **only in the browser** and sent per request over HTTPS to our route, which forwards it and never logs or stores it. Warn that the key lives on this device. This is the only place a paid model may be used.
3. **Local** (Stretch): Ollama at `http://localhost:11434` called from the browser (user sets `OLLAMA_ORIGINS`), or an in-browser model. Free and offline; text never leaves the device. This differs from the deck's "no AI runs inside the browser" line — update that slide if this ships.
4. **Rules only:** no AI. Also the automatic fallback when every link fails.
Setting: **"Allow providers that may use my data to improve their products"** (default off; enables Gemini in the chain).

### 7.20 Accounts and data **[R2/R3]**
Supabase Auth; every table has RLS by `user_id`; the public client page uses a token-scoped server route (service role on the server only), never exposing Supabase directly. Account export and delete (hard-deletes rows and storage objects). **Update the Round 1 deck wording** ("no accounts, nothing stored on a server") — put the new wording in `docs/PRIVACY.md`.

### 7.21 Stretch features (do not start before P8)
- **Local AI** (7.19-3); **Hinglish lexicon** (`vague-hinglish.json`, e.g. "jaldi", "thoda", "badhiya", "simple sa") with its own fixtures; **screenshot reading** (OCR a chat screenshot into the paste bar, with the same preview sheet); **builder-prompt export** (turn a settled brief into a prompt for a website builder).

---

## 8. The LLM layer — free models only

### 8.1 The rule
**Hosted mode must cost nothing.** No paid provider is ever in the default chain. Paid keys (including Anthropic's Claude) are allowed only in **Own key** mode (7.19). Do not hard-code any limit below: free tiers change often and third-party blogs disagree, so read limits from config and from `429` / `Retry-After` responses.

### 8.2 What was checked (official pages, read 22 Dec 2026)

| Provider | Free access | Limits as printed | Structured output | Data note | Role |
|---|---|---|---|---|---|
| **Groq** | Free plan exists (confirm on your console) | Docs table for `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`: **10 requests/min, 100/day, 8K tokens/min, 200K tokens/day per model, per organisation**. The page labels that table "Developer plan base"; the free-plan tab did not extract, so **confirm on your own Limits page** | Strict JSON schema on gpt-oss-20b, gpt-oss-120b, qwen3.8-27b | No training statement found | **L1, L2** |
| **OpenRouter** (`:free` models) | Yes | **20 requests/min; 50/day** (under 10 credits ever purchased); 1,000/day once ≥10 credits are bought. Buying credits is not allowed here, so plan for **50/day** | Not stated for free models | Prompts not logged by default | **L3** |
| **Cloudflare Workers AI** | Yes | **10,000 Neurons/day** free, resets 00:00 UTC; text generation 300 requests/min unless a model needs the paid plan (e.g. glm-5.3-flash, kimi-k2.6 are paid) | JSON mode not confirmed | Not verified | **L4** |
| **Google Gemini API** | Free tier exists | Per-model numbers for text models are **not printed in the docs**; the AI Studio rate-limit dashboard shows them per project | JSON schema supported | **Google's Terms for unpaid services say free-tier content is used to improve its products** | **L5, opt-in only** |
| NVIDIA build.nvidia.com | "Free inference" listed | No limits found | Unknown | Unknown | Not in chain; evaluate later |

**Excluded (checked):** Cerebras (free trial is $5 of credits that need a verified payment method and expire in 30 days), Mistral (free plan: API calls fail with HTTP 402), GitHub Models (retired 30 July 2026), Anthropic (paid).

### 8.3 The chain (primary + four fallbacks, then code)

| Link | Provider · model (env-configured) | Notes |
|---|---|---|
| L1 | Groq · `openai/gpt-oss-20b` | Fast, strict schema. Primary. |
| L2 | Groq · `openai/gpt-oss-120b` | Separate per-model bucket; stronger. Used when L1 is rate-limited. |
| L3 | OpenRouter · one `:free` model (pick at build time from their free list) | Different company, so it survives a Groq outage. 50/day cap. |
| L4 | Cloudflare Workers AI · `@cf/openai/gpt-oss-120b` (or `@cf/meta/llama-3.1-8b-instruct`) | Daily Neuron allowance. JSON via prompt + Zod. |
| L5 | Gemini free tier · a flash-lite model | **Skipped unless the user ticks "Allow providers that may use my data to improve their products"** (default off). |
| End | **Rules-only** (always available) and optional **Local** (Ollama, 7.19) | Never fails. |

**Router behaviour** (`lib/ai/router.ts`): for each link in order — skip if it has no key, is disabled by settings, its circuit is open, or today's counter in `ai_usage` has reached its cap; call with a 12 s timeout; on `429`, `5xx` or timeout open that link's circuit (use `Retry-After` if present, else 60 s then 5 min) and go to the next link; on success parse and validate with Zod; invalid JSON gets **one** repair retry on the same link, then moves on. Never retry a failing link twice in one request. Implement the fallback loop in your own code (OpenRouter's own fallback syntax was not verified). Annotate the result with `provider` and `model` and show it ("Checked by Groq · gpt-oss-20b"). If every link fails, show the rules result with "AI unavailable right now".

**Honest capacity:** if the printed limits hold, the shared pool is roughly 100/day per Groq model (×2) plus 50/day on OpenRouter plus the Cloudflare allowance — on the order of **250–300 analyses a day for all users together**. That is enough for a hackathon only with these controls: cache by hash, one call per paste, a **per-user cap of 10 AI analyses a day**, cached demo fixtures so judging never depends on a live call, and Own-key mode for heavy users.

### 8.4 Call design (provider-neutral)
- One `AiProvider` interface: `analyze(payload) → {nodes[]}`. Each adapter handles its own endpoint and auth (confirm base URLs and request shapes in each provider's docs at build time; Groq and OpenRouter use OpenAI-style chat completions, Cloudflare uses its `ai/run` REST endpoint, Gemini its own).
- Same system prompt and schema for every provider (below). Use strict JSON-schema output where it was confirmed (Groq's three models, Gemini). Where it was not confirmed (OpenRouter free, Cloudflare), ask for "JSON only", parse, then Zod-validate. Streaming off. Temperature 0 where the provider accepts it.
- **What the model does:** for the **unresolved nodes only**, read the masked, cleaned messages and return per node `status` (`not_mentioned | vague | specific | ruled_out`), the **verbatim quote**, a normalised `value`, and a one-line `reason`. It may also suggest which node a loosely phrased request belongs to and the project type. **It does not** write the brief, write the questions, count readiness, decide the final label, or see any identifier.

```
You read a client's messages about a website project and report what they actually said.
Rules:
1. Only use the text in <messages>. Never infer, assume or fill in details.
2. For every node, either quote the client's exact words (copy them character for character) or say not_mentioned.
3. If the client's words are vague (for example "modern", "soon", "a few"), mark vague and quote them.
4. If the client says they do not want something, mark ruled_out and quote it.
5. Tokens like [PERSON_1], [AMOUNT_1] or [DATE_1] are placeholders; keep them unchanged.
6. Output only JSON that matches the schema.
```
```json
{ "type":"object","additionalProperties":false,"required":["nodes"],
  "properties":{"nodes":{"type":"array","items":{"type":"object","additionalProperties":false,
    "required":["nodeId","status","quote","value","reason"],
    "properties":{
      "nodeId":{"type":"string"},
      "status":{"type":"string","enum":["not_mentioned","vague","specific","ruled_out"]},
      "quote":{"type":"string"},
      "value":{"type":"string"},
      "reason":{"type":"string"}}}}}}
```
The user message holds only: the unresolved node list (id, label, options, vague_terms), the project type, and the masked messages with ids. `ruled_out` is shown to the user as **Ruled out** (tooltip: "Client said they don't want this").

### 8.5 Privacy gate
`mask()` → assert no identifier pattern remains (test helper `assertNoIdentifiers`) → build the request. **Names, phones, emails, IDs, addresses and also amounts, dates and counts are tokenised in the AI payload** (`[AMOUNT_1]`, `[DATE_1]`, `[COUNT_1]`, each with its parsed type) because the deck promises "names and numbers are hidden first"; the rules already read the real values locally. If the assertion fails, abort the call and show the rules result. Tokens are restored only in the browser. The preview sheet shows the exact payload and which provider will receive it. `docs/PRIVACY.md` lists every provider that can receive masked text and states that Gemini's free tier may use content to improve Google's products (hence off by default).

### 8.6 Quality control per provider
Small free models fabricate quotes more often, so the **validator is the safety net, not the model**. `packages/engine/eval` runs at least 30 fixtures through rules-only and through each provider and prints the three metrics the deck promises to measure: **gaps caught on sample requests**, **unsupported claims shown as Confirmed (target 0)**, **questions needed to reach ready**. Save the table to `docs/EVAL.md` and show it in the README. If a provider's raw fabricated-quote rate is above 20%, move it lower in the chain.

### 8.7 Cost and reliability controls (all free-tier friendly)
1. One call per paste; all unresolved nodes in one request.
2. Cache by `sha256(maskedPayload + treeVersion + chainVersion)`; identical paste → no call.
3. On a reply send only the new message and the affected nodes.
4. Per-user cap (default 10/day, `AI_DAILY_CAP_PER_USER`) and per-provider daily counters in `ai_usage`.
5. Never block the UI: show the rules result at once, upgrade it when a validated AI result arrives (changed cards get a brief lavender pulse and a label). Never reorder cards under the user's eyes.
6. Log only counts, latency, provider and error codes — never text.
7. Seeded demo fixtures are pre-cached so the demo works with every provider down.

### 8.8 Failure behaviour (all must be tested)
No key, 401, 429, timeout, invalid JSON, schema mismatch, fabricated quote, quote from a non-client speaker, provider outage, every provider down → each falls back as in 8.3 to the next link and finally to the rules result with an honest status line. The app is never empty because AI failed.

---

## 9. Data model (Supabase / Postgres)

```sql
create table profiles(
  id uuid primary key references auth.users on delete cascade,
  name text, currency text default 'INR',
  base_rate numeric, page_rate numeric, deposit_pct int default 50,
  revision_rounds int default 2, tone text default 'friendly',
  ai_mode text default 'hosted', ai_daily_count int default 0, ai_count_day date,
  created_at timestamptz default now());

create table projects(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null, client_name text, client_contact text,   -- contact masked from AI
  type text check (type in ('ecommerce','informational')),
  stage text not null default 'quote' check (stage in ('quote','active','delivered','paid')),
  share_token text unique, share_expires timestamptz, share_revoked boolean default false,
  readiness int default 0, created_at timestamptz default now(), updated_at timestamptz default now());

create table pastes(            -- the untouched original + source
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  user_id uuid not null,
  source text check (source in ('whatsapp','email','notes','call','reply','client_link')),
  original text not null,       -- NEVER modified
  version int not null, created_at timestamptz default now());

create table messages(          -- cleaned messages with offsets into pastes.original
  id uuid primary key default gen_random_uuid(),
  paste_id uuid not null references pastes on delete cascade,
  project_id uuid not null, speaker text, role text check (role in ('client','me','unknown')),
  sent_at timestamptz, text text not null, src_start int not null, src_end int not null);

create table node_states(       -- current state per tree node per project
  project_id uuid references projects on delete cascade, node_id text,
  state text check (state in ('confirmed','unclear','missing','ruled_out')),
  value text, quote text, message_id uuid, paste_version int,
  origin text check (origin in ('rules','ai','user','client_link')),
  note text, primary key(project_id, node_id));

create table node_history(      -- feeds History + clickable version dropdown
  id uuid primary key default gen_random_uuid(), project_id uuid, node_id text,
  version int, tag text check (tag in ('new','changed','conflict','removed')),
  before_value text, before_quote text, after_value text, after_quote text,
  created_at timestamptz default now());

create table vague_hits(id uuid primary key default gen_random_uuid(), project_id uuid, term text,
  category text, node_id text, version int);

create table threads(id uuid primary key default gen_random_uuid(), project_id uuid, topic text,
  channel text, draft text, sent_at timestamptz, created_at timestamptz default now());

create table assets(id uuid primary key default gen_random_uuid(), project_id uuid, folder text,
  path text, name text, uploader text check (uploader in ('me','client')), topic text, created_at timestamptz default now());

create table reactions(id uuid primary key default gen_random_uuid(), project_id uuid, item_id text,
  value text check (value in ('like','dislike')), note text, created_at timestamptz default now());

create table quotes(id uuid primary key default gen_random_uuid(), project_id uuid, inputs jsonb,
  subtotal numeric, total numeric, risk text, created_at timestamptz default now());

create table payments(id uuid primary key default gen_random_uuid(), project_id uuid, label text,
  amount numeric, due date, status text check (status in ('planned','invoiced','paid','overdue')), paid_on date);

create table ai_usage(day date, provider text, model text, count int default 0, primary key(day, provider, model));

create table reminders(id uuid primary key default gen_random_uuid(), user_id uuid, project_id uuid,
  kind text check (kind in ('reply_by','follow_up','delivery','payment','renewal','custom')),
  due timestamptz not null, title text, done boolean default false, bell boolean default true);
```
RLS on every table: `user_id = auth.uid()` (or via `projects.user_id`). `share_token` access only through server routes using the service role with explicit token checks. Index `projects(user_id, stage)`, `node_states(project_id)`, `reminders(user_id, due)`. Keep original pastes append-only (no UPDATE policy).

---

## 10. React Bits and Uiverse components

**How to use:** copy each component from reactbits.dev into `components/reactbits/` (TypeScript + Tailwind variant when offered), install only the dependencies it names, then **restyle to the palette in 5.1 through props and CSS variables — never leave a component's default colours**. Wrap every animated component in `useReducedMotion()`; under reduced motion render the static end state. **I mapped these names from the team's notes and have not opened each page: open every one, confirm the exact name and props, and if a name does not exist, choose the closest component and note it in `docs/DECISIONS.md`.**

| Where | Component (team's pick) | Use | Palette notes |
|---|---|---|---|
| Landing background | **waves** | Intro reveal, then calm backdrop | Lavender lines on ink; low speed after intro |
| Landing, optional layers | aero-shards, ghost-fibers, iridescence (backgrounds) | One of them as a faint layer behind sections 5–7 (pick one, not three) | Tint to lavender/cantaloupe at ≤ 25% opacity |
| Hero title | **tech-text** | "BriefReady" reveal | Paper text, "Ready" in watermelon |
| Hero primary button, key CTAs | **sling-button** (must use) | Start a project, Create client link | Watermelon fill, ink label |
| Landing sections | **magic-bento** | How it works + privacy grid | Ink-2 tiles, lavender spotlight |
| Landing decoration | **liquid-drag**, **circular-text** | Decorative drag object; a ring of text ("PASTE · REVIEW · ASK · REPEAT ·") around a badge | Lemon/lavender |
| Home folders | **folder-float** | Floating project folders; click → Overview | Cream folders, stage-colour tab |
| Project readiness | **comet-dial** | Progress n/8 (dial with a travelling comet) | Lavender track, watermelon comet |
| Paste bar | **prompt-bar** ("max" effect always) | Universal paste box | Border glow lavender + cantaloupe |
| Messages send | **fold-send** | Send/copy fold animation | Cantaloupe fold |
| Loading | **lattice-loader** | Analysing state | Lavender nodes |
| Hover help | **warm-tooltip** | Vague-word explanations, risk label detail | Cream tooltip, ink text |
| Destructive/important actions | **hold-button** | Mark Paid, Delete project/asset, Delete account | Watermelon ring fill |
| Lists | **swipe-row** | Edit/Archive features; earlier-wording dropdown | Row action colours: lavender edit, grey archive |
| Selects | **glide-select** | Project type, channel, stage, tone | Paper menu, lavender highlight |
| Statuses | **status-mark** | Animated check / ? / dash on chips | Matches the semantic map |
| Reminders | **bell-toggle** | Per-reminder toggle, "add to calendar" (in-app) | Lemon when on |
| Earnings | **activity-ribbon** | Monthly earnings | Lavender ribbon, cantaloupe peak |
| Money at risk / readiness gauge | **slosh-gauge** | Liquid-level gauge for readiness or at-risk share | Lavender liquid |
| Not matched with confidence | **thought-line**, **refine-frame**, **mention-deck** | Suggested use: thought-line = the "AI checking…" connector between Original and cards; refine-frame = framing the highlighted quote; mention-deck = stacked earlier-wording cards in the version dropdown | Verify names and fit; skip if unsuitable |
| Uiverse | alexruix/white-cat-50 (3D wedge loader) as an alternative loader; kamehame-ha/dull-dog-37 (icon button with moving light dot) for the "+" button | Optional | Recolour to the palette |

**Licences (checked):** React Bits' official README lists **MIT + Commons Clause** (free for personal and commercial use; the Commons Clause limits selling the code itself, so shipping it inside your own app is fine — read `LICENSE.md` in their repo before launch). Uiverse's site and its public "galaxy" repository describe its elements as **MIT**, attribution appreciated; confirm the terms page before launch. Put both in a `docs/THIRD_PARTY.md` credit list. React Bits Pro is a separate paid product — do not use it.

---

## 11. Animation and motion

### 11.1 Principles
Motion explains, never decorates: it shows **where something came from** (a quote highlights), **what changed** (a chip updates), or **that something happened** (Copied). Durations: micro 120–200 ms, standard 240–320 ms, entrances 400–700 ms, the landing intro ≤ 2.4 s total. Easings: out `cubic-bezier(.2,.8,.2,1)`, in-out `cubic-bezier(.65,0,.35,1)`, springs only for folders and the sling button. Animate `transform` and `opacity` only (no layout-thrashing). Target 60 fps on a mid phone; pause WebGL/canvas backgrounds when the tab is hidden or off-screen. **Everything honours `prefers-reduced-motion`**: replace movement with a 150 ms fade, remove loops, stop background animation. Offer a "Reduce motion" toggle in Settings that sets the same flag.

### 11.2 Landing intro timeline (first visit per session; skip button "Skip intro" appears after 600 ms)
| t (ms) | Event |
|---|---|
| 0–1400 | Waves fill the viewport (lavender lines, ink background), slow flow |
| 1000–1600 | Waves ease to calm low-contrast backdrop; nav fades in |
| 1400–2000 | Eyebrow pill fades up; **tech-text** "BriefReady" scrambles in |
| 1800–2300 | Subline and buttons rise 12 px + fade, 80 ms stagger |
| 1900–2600 | **HeroArt draws in:** sun scales from 0.8 with a soft overshoot → bubble slides in and rotates to −5° → bars wipe in left to right (60 ms stagger) → highlights sweep in → the ink ring **draws** (stroke-dashoffset, 500 ms) → connector dots travel toward the badges → badges pop (scale 0 → 1.08 → 1) → reply bubble slides up → sparkles twinkle once |
| 2600+ | Idle: sun breathes ±2% over 6 s, sparkles twinkle on a slow random loop, the ring does nothing (stay calm) |
Subsequent visits in the same session: skip to the end state with a 300 ms fade.

### 11.3 Scroll
Sections reveal once as they enter (fade + 16 px rise, 400 ms). The flip-card row staggers 90 ms. Magic-bento tiles follow the pointer with a spotlight on desktop only.

### 11.4 Flip cards
Hover/focus/tap flip as in 6.1.1. Back faces run a one-time micro-animation on first flip (cleaning lines collapse; highlight sweeps; Copy → Copied; strikethrough draws then new value types in).

### 11.5 App-level interactions
| Element | Motion |
|---|---|
| Route change | 180 ms crossfade; project tab change slides the content 12 px in the tab's direction |
| Paste bar | idle glow breathes slowly (max effect); on paste, bar expands to a preview sheet (spring 280 ms); on send, text collapses into the review as the lattice-loader runs |
| Analysis results arriving | point cards enter with a 40 ms stagger; chips draw their icon (status-mark); readiness ring/dial animates from old to new value (600 ms) with a count-up |
| AI upgrade of a card | lavender pulse (400 ms) + "AI checked" label; never reorder cards while the user is reading — animate in place |
| Click a point | original scrolls smoothly (≤ 400 ms) and the highlight sweeps across the quote (300 ms); the other highlights dim |
| Version dropdown | rows slide down with 30 ms stagger; swipe-row shows action colour behind the row |
| Folder (Home) | **folder-float** idle bob ±4 px, desynchronised per folder; hover lifts and opens the flap slightly; click → the folder scales up into the project header (shared-element transition, 320 ms) |
| Home money strip | numbers count up once (800 ms) |
| Calendar | day dots pop 120 ms; hovering an agenda item highlights its day |
| Copy | button → "Copied" with a check draw (1.2 s) then returns |
| fold-send | draft folds into a plane and settles into the thread (700 ms) |
| hold-button | ring fills over 800 ms while held; release early cancels with a shake |
| bell-toggle | bell rings once on enable |
| Stage change | stamp thumps (scale 1.15 → 1, 200 ms) and confetti-free; folder tab colour crossfades |
| Toasts | slide up 12 px, 4 s, pause on hover |
| Empty states | a single gentle loop (folder bob) only |
| Loading skeletons | static shimmer ≤ 1.2 s then content |
| Errors | field shake once (240 ms) + message; no looping red |

### 11.6 Performance and safety budget
Largest Contentful Paint under 2.5 s on a mid phone on 4G for the landing page (HeroArt is inline SVG, not an image; defer WebGL waves until after first paint; poster gradient while it loads). No animation runs while the tab is hidden. Provide a static fallback for browsers without WebGL.

---

## 12. Accessibility, privacy and responsible design

- WCAG 2.2 AA: contrast per 5.1, visible focus ring (2 px lavender on dark, ink on light), full keyboard paths for flip cards, swipe rows (menu alternative), hold-buttons (keyboard: hold Space), dialogs trap focus. Status never relies on colour alone.
- Text is plain and short; error messages say what happened and what to do.
- **Privacy:** sections 7.3 and 8.5; a "What is sent to AI?" disclosure on the preview sheet shows the masked text exactly as it will be sent. A visible "AI off" switch. Delete-everything works.
- **Responsible use:** the product never claims certainty it does not have; Unclear and Missing are first-class results, not failures. Quotes are shown so a human can check. The app does not contact clients itself.
- **Honest limits (state in the UI and docs):** English first; WhatsApp exports vary by phone; date formats can be ambiguous (the app shows its guess); rules cannot understand every phrasing, which is why AI is optional and the validator is strict.

---

## 13. Seed data and demo

`supabase/seed.sql` + fixtures:
0. **The deck's own example** (so judges see what the slides showed): "Hi! I run a small bakery in Pune. Need a modern website with an online order form." then a reply giving a budget of ₹30–50k. Expected: order form Confirmed, "modern" and "ASAP" Unclear, pages Missing; readiness **3 of 8 after the review and 4 after the reply** (the numbers on the deck's Solution slide).
1. **Bella's Bistro website** (e-commerce-lite): a WhatsApp chat where the client asks for "a website with an online order form, modern, ASAP", later replies "by 15 Jan", mentions "around 40k" and a logo to follow. Expected: Deadline Confirmed (v2, was "ASAP"), Payment Unclear ("around 40k", deposit unsaid), Hosting 1 of 5, Look 3 of 6, readiness 5 of 8.
2. **A consultant's portfolio site** (informational), email thread, heavy vague words ("clean", "professional").
3. **A small shop** at Quote stage to show the risk label and quote→project.
`docs/DEMO_SCRIPT.md`: a 3-minute path — landing (flip a card) → sign in → paste the WhatsApp chat → preview sheet → click Deadline to see the highlighted words → copy the Payment message → paste the client's reply → History shows Changed → open the share link on a phone and answer → quote → Paid → Earnings.

---

## 14. Documentation deliverables (Round 3 scoring)
`README.md` (what/why, run locally, env vars, demo account), `ARCHITECTURE.md` (pipeline diagram in Mermaid, data flow, trust boundaries), `DECISIONS.md` (every ASSUMPTION and any deviations), `ROADMAP.md` (what is built, what is next: Hinglish, screenshot reading, local AI, scope-creep reply, builder-prompt export), `PRIVACY.md` (what is stored, what leaves the device, retention), `THIRD_PARTY.md` (React Bits, Uiverse, fonts, icons, licences).

---

## 15. Environment variables (`.env.example`)

**Supabase uses the new API keys, not the legacy ones.** Create a publishable key (`sb_publishable_…`) and a secret key (`sb_secret_…`) in the Supabase dashboard under Project Settings → API Keys. Do **not** use `anon` or `service_role` (Supabase says it is deprecating them in early 2027), and do not name any variable `SUPABASE_ANON_KEY` or `SUPABASE_SERVICE_ROLE_KEY`. The names below are taken from Supabase's own docs: the two `NEXT_PUBLIC_` names are from the official Next.js quickstart and SSR guide; `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are from the API keys page. Both new key types are not JWTs. The secret key must never reach the browser (Supabase rejects it there with 401), so it never gets a `NEXT_PUBLIC_` prefix.

```
# --- Supabase (new keys) ---
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # safe in the browser
SUPABASE_URL=https://<project-ref>.supabase.co            # server only
SUPABASE_SECRET_KEY=sb_secret_...                         # server only, never in the browser

# --- Free AI chain (8.3); every model ID is configurable because free lists change ---
AI_CHAIN=groq_primary,groq_secondary,openrouter,cloudflare,gemini
AI_ALLOW_TRAINING_PROVIDERS=false         # true enables Gemini
AI_DAILY_CAP_PER_USER=10
GROQ_API_KEY=
GROQ_MODEL_PRIMARY=openai/gpt-oss-20b
GROQ_MODEL_SECONDARY=openai/gpt-oss-120b
OPENROUTER_API_KEY=
OPENROUTER_FREE_MODEL=                    # must end in :free, pick from OpenRouter's free list
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_MODEL=@cf/openai/gpt-oss-120b
GEMINI_API_KEY=
GEMINI_MODEL=                             # a flash-lite model your AI Studio dashboard shows as free

# --- App ---
SHARE_LINK_TTL_DAYS=14
MAX_UPLOAD_MB=10
```
Use `SUPABASE_SECRET_KEY` only in route handlers and server code. If an Edge Function is ever added, Supabase injects `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS` as JSON dictionaries (read the `default` entry); do not read the legacy variables.

---

## 16. Final checklist before you say "done"
- [ ] Every Confirmed point shows a quote that is a literal substring of the original; a test proves a fabricated quote is rejected.
- [ ] With no AI key the whole core flow works.
- [ ] Hosted mode uses only free providers; no paid key is in the default chain; each link can be killed in turn and the app still returns a result.
- [ ] `.env.example` uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`; no `anon`, no `service_role`; the secret key never appears in client code.
- [ ] The engine runs in the browser for the user's own pastes; the AI route sees only masked text; the server runs the engine only for share-link answers.
- [ ] `docs/EVAL.md` shows unsupported-Confirmed = 0 for rules-only and every provider.
- [ ] No identifier appears in any AI request body (test).
- [ ] Original pastes are never modified.
- [ ] Readiness is computed by code and matches the tree.
- [ ] ≤3 questions per chat message, ≤5 per email.
- [ ] All three named improvements work: change history, share-and-answer link, vagueness insights.
- [ ] Palette tokens only in `tokens.css`; contrast rules in 5.1 respected; no white text on watermelon; no serif.
- [ ] Every animation has a reduced-motion alternative; flip cards work by keyboard and touch.
- [ ] Phone layout checked at 375 px for Landing, Home, Overview, Messages and the public client page.
- [ ] Docs in section 14 exist and the DECISIONS file lists every assumption.

---

## 17. Alignment with the Round 1 deck and the problem statement

### 17.1 What is mixed: the better option wins, not the deck by default

The deck (11 slides) and this build agree on the core. Where they differ, each row says which option is kept and why. **The deck is edited to follow the winner, not the other way round.**

| Topic | Deck says | Build says | Kept | Why |
|---|---|---|---|---|
| Core loop, five-question tree order, "code wins", readiness n of 8, three improvements, nothing sent automatically | as written | same | **Same** | No change |
| Where the engine runs | In the browser; only masked text leaves | Same package can run in the browser **and** on the server | **Mixed** | Browser for the user's own pastes (private, instant, no server cost, rules-only works offline) — the deck is right. But when a **client answers on a share link** the freelancer's browser may be closed, so that one path runs the same package in a token-scoped server route (7.11). Deck needs one added line. |
| Storage | "Nothing is stored on a server"; "no accounts or passwords" | Supabase accounts store projects, originals and history | **Build** | History, share links, the calendar, quotes and earnings all need saved state and sign-in. Deck privacy wording changes (17.2). |
| Label when the client says no | "Not applicable" | **"Ruled out"** (tooltip: "Client said they don't want this") | **Build** | "Not applicable" can read as "irrelevant to this project type"; "Ruled out" says the client decided. One word changes on the deck. |
| Quick-choice question options | "1 / 2–5 / 6–10" | **"1 / 2–5 / 6+ / not sure"** | **Build** | The deck's options skip 11+ pages and have no way out; choices must cover every answer. |
| Numbers in the AI request | "Names and numbers are hidden first" | Names, phones, emails, IDs **and** amounts, dates, counts tokenised (type attached) | **Same (deck)** | More private, and the rules already read the real values locally, so nothing is lost. |
| Measuring success (gaps caught, unsupported Confirmed = 0, questions to ready) | Promised on the last slide | `packages/engine/eval` + `docs/EVAL.md` run per provider | **Build adds** | Turns a promise into numbers a judge can see. |
| "No AI runs inside the browser" | Stated | Optional Local mode (Stretch) | **Build (optional)** | Free, private, offline. Only update the slide if Local ships. |
| AI step | One optional masked call | Same call, through a free-model chain with four fallbacks, then rules-only | **Build** | Reliability evidence for the judging criteria. |
| Demo example | Bakery in Pune; "3 of 8 → 4 of 8" | Seeded as demo project 0 (section 13) | **Deck** | It is what the judges saw. |

### 17.2 Edits the deck needs to follow the winners (not made yet)
1. **Technical Architecture slide:** "Nothing is stored on a server." → "Projects are saved in your private account. Pasted text is never logged, and only masked text reaches an AI model." Add under the browser box: "Client answers on a share link are read on the server with the same code."
2. **Responsible by Design:** PRIVACY — "Names, phones, emails and numbers are masked before anything reaches the AI. Pasted text is never logged." SECURITY — "Sign in with email or Google. Each user sees only their own projects. The AI step is optional and must pass the code check."
3. **Decision tree slide:** change "Not applicable" to "Ruled out" (keep the "no login needed" example).
4. **Solution slide:** quick-choice chips "1 · 2–5 · 6–10" → "1 · 2–5 · 6+".
5. **Optional AI step:** add "Free models with automatic fallback; rules and code still work if all are down."
6. Still open from before: team names and roles are placeholders, the thank-you slide is empty, there is no development plan slide, and the evidence slide uses published statistics, not your own survey.

### 17.3 Problem statement versus this build

| PS requirement | Where |
|---|---|
| Paste one client request | 7.1 |
| Show the original wording beside the review | 6.5, 7.6 |
| Extract deliverables, features, constraints, dates, responsibilities | 7.5 |
| Label points Confirmed / Unclear / Missing with cited phrases | 7.4, 7.6 |
| Flag vague terms | 7.4 rules, 7.6 tooltips, 7.10 |
| Generate an editable brief and checklist using only confirmed details; unresolved fields "To be confirmed" | 7.8 |
| Suggest short, prioritised client questions | 7.7 (ordered by what blocks the quote first, then dependency) |
| Copy and edit | 7.8, 7.7 |
| "No integrations are required" | Respected: no platform APIs. Supabase and AI providers are the app's own infrastructure, not integrations with the client's tools. |

**Judging fit.** Round 2 (core 30, depth and reliability 25, progress against plan 20, three improvements 15, usability 10): P0–P5 cover all five, and `docs/PLAN_MAP.md` should map every deck slide to the feature that implements it (progress against plan). Round 3 (completeness 25, three improvements 20, reliability 20, usability and real-world fit 20, documentation and roadmap 15): P6–P8 add completeness; the eval table, fallback tests and seeded demo give reliability evidence; the docs list in section 14 covers documentation.

### 17.4 Scope guard
The portfolio features (home calendar, quote generator, payments, earnings, assets, inspiration, hosting tab) go **beyond** the PS. They are allowed only after P0–P5 pass, and they must never delay or destabilise the core paste → review → ask → update loop. If time is short, cut from P8 backwards.

