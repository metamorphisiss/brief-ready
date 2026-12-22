# @briefready/engine

The brain of BriefReady. Pure TypeScript, no framework imports, no network. It runs in the browser for the user's own pastes and in a server route when a client answers a share link.

**Code decides the labels. The AI never does.** Every point is Confirmed, Unclear, Missing or Ruled out, and every quote is a literal slice of the untouched original paste.

```ts
import { analyse } from "@briefready/engine";

const a = analyse(pastedText, { roles: { Rohan: "client", Priya: "me" } });
a.evaluation.readiness;            // { settled: 3, total: 8, components: [...] }
a.evaluation.byId["deadline.date"]; // { state, evidence: { quote, start, end }, value, vagueHits, ask, ... }
```

## Pipeline

`clean → mask → rules → tree evaluate → (AI for unresolved points) → validate → readiness`

| Step | File | What it does |
|---|---|---|
| clean | `src/clean` | WhatsApp (bracket/dash, 12h/24h, DD/MM or MM/DD), email (headers, quoted history, signatures), plain text. Drops greetings, media lines, system lines. Every message keeps `source {start,end}` into the original. |
| mask | `src/mask` | Tokens for phones, emails, URLs, cards (Luhn), PAN/GSTIN/Aadhaar-shaped IDs, UPI/IBAN, addresses, names, amounts, exact dates and counts. Same value, same token; `restore()` puts them back. `findLeftoverIdentifiers()` is the leak check. |
| rules | `src/rules` | Vague words (25 entries, 5 categories, each with a one-click fix question), dates (relative to the message time), amounts (k, lakh, crore, ranges, qualifiers), counts, negation, responsibilities, sentence splitting with offsets. |
| tree | `src/tree` | Decision-tree nodes as data (`data/*.ts`). Five questions per node, first "no" decides. Readiness = settled components out of 8, counted by code. |
| validate | `src/validate` | The gate for AI output (see below). Zod schema, quote check, role check, value check. |
| payload | `src/payload.ts` | Builds the privacy-safe AI request body and reports any leak. |
| extract | `src/extract.ts` | Dates, amounts, responsibilities, constraints and confirmed deliverables for the brief. |
| demo | `src/demo.ts` | Demo project 0 (bakery): 3 of 8 after the first paste, 4 of 8 after the reply. |

## The five questions (per point, in order)

1. Was it mentioned? No → **Missing**
2. Was it ruled out? Yes → **Ruled out** (counts as settled)
3. Is there a quote that is a literal substring of the original? No → **Unclear**
4. Is the answer specific (a date, amount, count, chosen option, owner...)? No → **Unclear**
5. Is the parent settled? No → **Unclear**

All yes → **Confirmed**. When a point is mentioned several times, the latest word decides, but a later *specific* answer beats an earlier vague one. A question from the client ("Can you add a blog?") is mentioned, not decided.

## The AI gate (`applyAiResults`)

The model only points at evidence; code decides the state.

- The quote must be a literal substring of the original after whitespace normalisation (tokens are restored first). Otherwise the point is **Unclear** with the note `quote not found`.
- The quote must sit in a message from the client, not the freelancer. Otherwise **Unclear**, `not from the client`.
- "Ruled out" needs a negation in the quote. A claimed date or amount must match what the rules read from the quote, else it is flagged `conflict`.
- Anything the rules already settled is never overridden.
- If the result fails the Zod schema it is discarded whole and the rules output stands.

## Reply context

If the freelancer asks about a point and the client's next message answers it, the answer counts even without repeating the keyword ("When do you need it?" → "Let's aim for 15 Jan."). Only specific answers or a bare "no" are taken this way; a bare "yes" stays Unclear.

## Commands

```powershell
npm test          # 173 tests
npm run typecheck
```

## Known limits (honest list)

- The tree has 15 common nodes plus 12 (e-commerce) or 10 (informational): 27 and 25 in total, not the ~40 each the plan hoped for. Adding a node is adding an object to `src/tree/data/*.ts`.
- Rules are English only (Hinglish and other languages fall through to the AI step or stay Unclear).
- "Which one is you?" role mapping is the app's job; unmapped speakers are treated as the client and `rolesUnmapped` is set.
- Date order for ambiguous chats (03/04/2026) defaults to DD/MM and sets `dateOrderGuessed`.
- The regexes use lookbehind and Unicode property escapes (Safari 16.4+, all current Chrome/Firefox).
- Email threads: a reply is cut at "On … wrote:", and Outlook-style `From:` blocks are kept as separate messages.
- Screenshots of chats are not read (Stretch).
