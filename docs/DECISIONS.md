# Decisions and assumptions

## Phase 0

- **Framework:** Next.js 16 (App Router) with Tailwind 4, TypeScript strict. The scaffold's `cacheComponents` and `partialPrefetching` flags were removed to keep cookie-based auth pages simple.
- **Middleware → proxy:** Next 16 renamed `middleware.ts` to `proxy.ts` (confirmed in the bundled Next docs), so the session guard is `apps/web/proxy.ts`.
- **Supabase keys:** new publishable (`sb_publishable_…`) and secret (`sb_secret_…`) keys only. Env names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (from Supabase's Next.js quickstart), `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (from its API keys page). No `anon` or `service_role` anywhere.
- **Preview mode:** with no Supabase env vars the proxy lets requests through so the UI can be built and previewed; the top bar shows a "sign-in not set up" chip. Once the keys exist, `/home`, `/new`, `/earnings`, `/settings` and `/p/*` require a session.
- **Neutrals (ASSUMPTION):** ink `#17122B` and paper `#F7F0E3` were chosen by us; the chosen palette reference has only the four brights.
- **Icons:** a small inline SVG set (`components/ui/icons.tsx`) instead of an icon package, to keep installs light.
- **Engine placement:** `packages/engine` is a plain folder referenced by relative import in phase 1 (no workspace tooling yet) so the app installs fast on Windows.
- **Label:** "Ruled out" (not the deck's "Not applicable"), see section 17 of the build prompt.

## Phase 1 (engine)

- **Tree data is TypeScript, not YAML.** The plan said `data/trees/*.yml`. Plain TS objects need no parser, bundle straight into the browser and are type-checked. Same shape as the plan's node.
- **Tree size:** 25 nodes (informational) and 27 (e-commerce): 15 common plus 10 or 12 specific. Fewer than the ~40 each in the plan, but enough to run the demo and all 8 readiness components. More nodes are cheap to add.
- **Blocking nodes per component** (a component is settled when all its blocking nodes are Confirmed or Ruled out): Pages=pages.list; Features=features.core (+ shop essentials for e-commerce); Look=look.style; Content=content.text + content.images; Deadline=deadline.date; Budget and payment=budget.amount + payment.terms; Hosting and domain=hosting.domain + hosting.hosting; Revisions and sign-off=revisions.rounds + signoff.approver. These are my judgement and easy to change.
- **Broad nodes (`aggregate`):** "what the site must do", "which pages" and "look and feel" are not ruled out by one "no blog". A negated sentence just does not count for them.
- **Latest word wins**, except that a later specific answer beats an earlier vague one. Both quotes are kept so the UI can show "① ②" and phase 5 can build History from them.
- **Reply context (added):** a client's reply to the freelancer's question counts as an answer to that point (found while testing the bakery demo, where "Let's aim for 15 Jan." has no deadline keyword). Only specific answers or a bare "no" count; a bare "yes" stays Unclear.
- **Unmapped speakers are treated as the client** (and `rolesUnmapped` is set) so the demo works before the user answers "which one is you?". Messages marked "me" never confirm anything.
- **Dates:** all date maths is done in UTC. "next Friday" means the Friday of the following calendar week; "by Friday" is the next Friday counting today. Ambiguous DD/MM vs MM/DD defaults to DD/MM and is flagged.
- **Masking scope:** amounts, exact dates and the number in a counted phrase are tokenised for the AI; vague words such as "ASAP" stay visible so the model can reason about them. Speaker names in the AI payload are replaced by their role.
- **AI conflict flag:** the plan's "Conflict" for a value that disagrees with the rules is stored as `conflict: true` on an Unclear node (Conflict as a History tag arrives in phase 5).
- **Demo text is crafted** so the engine reads 3 of 8 then 4 of 8. The numbers come from the engine, not from a hard-coded value, but the demo wording was written to show that arc.

## Phase 2 · paste and review

- **Local store first.** Projects live in `localStorage` (`lib/projects.ts`) so the whole paste → review loop works with no account and no network.
  Supabase persistence comes later and must never block this flow.
- **Engine imported through a path alias** (`@briefready/engine` → `packages/engine/src`). `next.config.ts` points Turbopack's root at the monorepo; the web target is now ES2022 (the engine uses lookbehind).
- **Colour.** Cards are palette tints (lavender, lemon, cantaloupe, watermelon at ~40%) with a solid brand-colour label pill, and the project header is the ink panel with the sun and hill in miniature.
  The first pass was cream on cream and read as plain white; that was a design bug, not a style choice.
- **React Bits.** Verified against the real repository. Only components that exist are used (`BorderGlow`, `CountUp` so far); the plan's other names do not exist, so each phase picks the nearest real component. See `THIRD_PARTY.md`.
- **Engine bugs found by testing on real pastes** (each now has a regression test):
  - An email address ("rohan@rohansbakery.in") was read as the client's domain name.
  - A reference site ("like greenleaf-studio.com") was read as the client's own domain.
  - "natural and calm" gave no Look signal; added as style hints.
  A reference site still counts as a concrete *look* reference, on purpose.

## Phase 3 · questions and messages by topic

- **Drafts are pure string templates in the engine** (`packages/engine/src/messages.ts`): no AI, no network, 3 tones. Limits: 3 questions per WhatsApp/Slack message, 5 per email, overflow goes to "Next up". A test sweeps every topic, channel and page to prove the limits.
- **Which questions are asked:** blocking gaps always, optional points only once the client has mentioned them vaguely, never a child whose parent was ruled out. Order: blocking first, parents before children, then tree order.
- **Vague answers become quick-choice questions** ("Modern like: A) minimal and white, B) bold and colourful, C) show me examples?") using the vague-word fixes from phase 1.
- **Links:** `wa.me/<digits>?text=` (a 10-digit number is assumed to be Indian, +91, because the product is built for freelancers in India; change `defaultCountryCode` if that stops being true) and `mailto:` truncated at about 1,800 characters with a visible note. Slack is copy only. Copy always works and saves the draft to the Messages thread.
- **`fold-send` is not a React Bits component** (see `THIRD_PARTY.md`), so Copy gives a toast and the button briefly reads "Copied". No paper-plane animation yet.
- **Replies are tagged to a topic** with a "Reply to" select on the paste bar; they are still ordinary pastes and go through the same engine. The Messages tab shows one thread per topic: drafts, "Mark as sent" with a date, and replies.
- The right column on Overview is no longer sticky: the Ask about panel made it taller than a laptop screen, which would hide the Copy button mid-scroll.

## Phase 4: AI layer

- **Code decides, the AI only points.** The model returns, per open point, a status and a quote. `applyAiResults` finds the quote word for word in the untouched original, checks it is from the client, checks a ruled-out quote carries a negation, and compares values with the rules' own parse. Anything else leaves the point Unclear. The AI can never settle a point the rules already settled.
- **Where it runs.** The browser builds and masks the payload, shows it, and applies the answer. The hosted route only forwards masked text, re-checks for identifiers, enforces the per-user cap, runs the chain and caches. It never sees the original paste and cannot run an arbitrary prompt.
- **Chain** (verified 22 Dec 2026, limits change): Groq gpt-oss-20b, Groq gpt-oss-120b, OpenRouter one :free model, Cloudflare gpt-oss-120b, Gemini flash-lite only if the operator and the user both opt in. Cerebras, Mistral and GitHub Models are left out; Anthropic is own-key only.
- **Router:** 12 s timeout, circuit opens on 429/5xx/timeout (Retry-After, else 60 s then 5 min, 1 h for a bad key), one repair retry on bad JSON, daily per-provider caps from config. A failed analysis refunds the user's credit.
- **No keys yet:** with no provider configured the route answers no_links at once and the app says the rules result stands. The bakery demo has a saved fixture so a demo never depends on a live call.
- **Unverified:** OpenRouter, Cloudflare and Gemini request shapes and model ids have not been run against live accounts. Provider coverage is unmeasured (see EVAL.md).
- **Own key and local** run from the browser only; the key lives in localStorage with a warning.
- **Fixed on the way:** the leak checker treated the generic speaker label Pasted text as a leaked name and blocked every plain paste.

## Layout and palette (decided with the user)

- **Structure comes from `BriefReady_Features_and_Layout.docx` (the three layout images):** top pill nav with a black "+ New project", Home as money strip + stage filters + folder cards + calendar and agenda, project page with tab pills, a header card with a stage bar, small cards, accordions, an Ask about card and a Coming up card. The original conversation is folded away until opened.
- **Colours stay the locked palette** (lavender, lemon, cantaloupe, watermelon on warm paper, ink #17122B), not the white and blue look in the doc images. The user confirmed this explicitly.
- Project cards on Home use the real React Bits `Folder` component.
- **Fourth status label is "Not applicable"** (final deck slide 8 and the layout doc), not "Ruled out". The internal state id stays `ruled_out`.
- **Deck vs app, to be honest about in the pitch:** the deck says "Nothing is stored on a server" and "No accounts or passwords". The app keeps projects in the browser and the share-and-answer link needs a small server store; sign-in is optional and off in preview mode. Say this plainly on the privacy page and when presenting.

## Palette, final (supersedes the lavender palette above)

The user chose the deep teal, cream and orange scheme of the landing page for the **whole app**. All colours live in `styles/tokens.css`. The token names from the first palette were kept so components did not change: `lavender` is now mint (Confirmed, New), `lemon` is yellow (Unclear), `cantaloupe` is salmon (Changed), `watermelon` is orange (primary actions, Conflict). Text on light surfaces uses deep teal. `docs/BUILD_PROMPT.md` section 5.1 still describes the older palette and is out of date on colours.

## The app is dark too (supersedes the light app screens)

The whole app uses the landing page's scheme: deep teal ground, cream text, bright blocks only on tiles, chips, folders and buttons. Cards are a plain raised teal; pale yellow, salmon or orange washes are not used because they turn muddy on teal. Colours and the rule that text on a bright block is deep teal live in `styles/tokens.css`.

## Handover pack

- **Its own link and table**, not the question link: a project can have both, and a handover page lasts 12 months instead of 14 days.
- **A snapshot, updated by hand.** The project shows when the client's page is behind; nothing reaches the client until you press Update.
- **Links to files, not uploads.** Only `https` links without a login in them. Files stay visible when money is still due.
- **The builder picks fields** (`lib/handover/pack.ts`) and the server drops anything else. The early budget is left out because it would sit beside the final price. A renewal reminder shows a fixed name, never its free note.
- **No table, no link.** With Supabase keys but without migration 0007 it refuses, instead of keeping a year-long page in memory.

## Quote negotiator, part 1: "thoda kam karo na"

- **AI reads and writes, code prices.** The AI gets the client's message with every name and number hidden, and the names of the quoted items. It never gets a price or the room to negotiate. It writes replies with gaps such as `[NEW_PRICE]`; the app fills them in and refuses a reply with a number of its own.
- **A guided assistant, not an agent.** Nothing is sent or changed without a click. With the AI off or busy, the options and a ready-made reply still work.
- **Room to negotiate** is blank until set, as % or ₹, in Settings or per quote. It is counted from the full price, so a client who asks twice does not get past it.
- **A new price keeps the old one** (`quote.offers`). Work that was cut (`locked.cut`) is left off the to-do list and the handover page, although the client's messages still mention it.
- **Order:** Groq large model first, because it also writes. The brief check keeps small first. Both share one daily allowance, now 30 per person.
- **Measured on 27 Dec 2026, made-up messages only:** after one round of fixes the two Groq models read 21 of 22 correctly. Half of those were messages used for the fixes, so expect less on real chats.

## Quote negotiator, part 2: work outside the deal

- **The AI compares, you decide.** It holds the client's message against the accepted quote and marks each request new, included or not sure. A quote the client never wrote is dropped, and "included" must point at something in the deal. Page and round counts are compared by code, because the AI never sees a number.
- **"Not sure" has no default answer.** You choose: charge, more time, free this once, or already included.
- **Prices come from the rates in the accepted quote.** Work those rates cannot price, such as a logo, is typed by you.
- **Nothing changes until the client says yes.** Then the extra gets a payment row with an amount of its own (`Milestone.fixed`), so payments already made never move, and the delivery date moves if it needs days.
- **Free extras are added up.** Only you see the total, unless you tick the box to mention it.
- **Without AI**, the rules flag new features and higher page counts, and you can add requests by hand. They miss unusual wording.
- **Measured on 27 Dec 2026, 18 made-up messages:** Groq small 18 of 18, large 15 of 18, so comparing tries small first. The rules were adjusted on some of these same messages, so expect less on real chats.

## Demo login

- `DEMO_EMAIL` and `DEMO_PASSWORD` put a one-click demo login on the login page, shown in full. Everything else still needs a login.
- Everyone shares that account, so: projects already in a visitor's browser are never moved into it, logging out ends only that visitor's session, the app refuses to change its password, and its daily AI allowance is ten times larger.

## Quote lines

- **"What the site must do" is shown by feature name**, such as "Online ordering". Names come from a fixed list, never the client's sentence, so no personal detail gets into a quote or an AI request.
- **A feature is charged once.** When everything the client asked for has a priced line of its own (forms, payments, login, delivery, a map, reviews), the general line is left out. Quotes already sent or accepted keep their price.
