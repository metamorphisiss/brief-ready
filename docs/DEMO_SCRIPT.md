# Demo script (about 3 minutes)

The story from the deck: **a client's request is five words, and the builder guesses the rest.** BriefReady shows what was confirmed, what is unclear and what is missing, with the client's exact words as proof. Rules decide, AI assists, you approve.

## Before you start (2 minutes, once)

1. `npm --prefix briefready/apps/web run dev`, open `http://localhost:3000`.
2. Open Settings, press **Delete everything**, so the demo starts clean.
3. Settings → AI check → leave it on **Off** if you have no keys. The whole demo works without AI. If you do have keys in `.env.local`, say so only if you actually press "Check with AI".
4. Open two browser tabs on the app: one is you (the freelancer), one stays free for the client's link.

## The walkthrough

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Landing page. Let the hero draw itself, then scroll to the four steps. | "A client sends five words. Everything else, the builder guesses. This is what that costs." |
| 0:20 | **Start a project** → **Try the bakery demo** → **Review and analyse**. | "Paste what the client sent. Names and numbers are hidden before anything is read. I see exactly what will be read." |
| 0:40 | Overview. Click **Deadline**, then open **Pages and features**. | "Every point has a label and the client's own words. 'ASAP' is Unclear, not a date. Nothing turns green without a quote found in the original." Click *Show in the original conversation*: the words light up. |
| 1:05 | Point at the readiness count and the header's **5 of 8 settled**. | "Counted by code, not by AI. Ready to quote when all eight are settled." |
| 1:15 | **Ask about** → Hosting → **Copy**. | "Gaps become short questions. At most three in a chat message, five in an email." |
| 1:30 | Press **Fill in the client's reply** in the paste bar, then **Review**. Open **History**. | "I paste the reply. Only that row changes. 'ASAP' became '15 Jan', and both quotes are kept." |
| 1:50 | **Create client link** under Ask about. Open it in the second tab, answer two questions, send. Back in tab one, wait for the toast. | "Or the client answers on a link. Their words arrive as their own message, and the brief updates." |
| 2:15 | Open the **Quote and payment plan** card. Set pages to 4. **Accept quote**. | "The quote prices only what the client confirmed. Everything unclear is listed as 'not included until confirmed'. The risk label tells me how firm it is." |
| 2:35 | **Earnings** and Home. | "Accepted quotes become payment plans. Overdue money shows here and on Home." |
| 2:50 | Landing's privacy cards, or Settings → Your data. | "If the AI is down, rules and code still work. If code and AI disagree, code wins." |

## Questions you will be asked

- **"Where does my data go?"** Projects stay in your browser. The AI step is optional and gets masked text only. A share link keeps its questions and answers on a server for 14 days. See `docs/PRIVACY.md`. Do not say "nothing is stored on a server".
- **"Can the AI make things up?"** It can suggest. Every quote must be found word for word in the original, or the point stays Unclear. In the simulated test, an invented quote never reached Confirmed. See `docs/EVAL.md`.
- **"How accurate is it on real chats?"** Not measured yet. The 30 test pastes are hand-written. Real, consented pastes are the next step.
- **"What does it cost to run?"** The hosted chain uses free tiers only. Limits change, so there are daily caps and automatic fallbacks.

## If something goes wrong

- Share link tab does not update: the link store lives in server memory. If the dev server restarted, create a new link.
- Clipboard blocked in your browser: the Assets "Copy asset request" shows its message in a box to copy by hand. Other copy buttons say "Could not copy", so paste from the page text instead.
- No internet: everything except the AI check and the first screenshot read works offline.

## Honest limits to state up front

Finite word lists, two project types at launch (informational and e-commerce), the AI can still misread, and the quote numbers start as placeholders you set in Settings.
