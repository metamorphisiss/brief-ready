# Demo script (about 3 minutes)

The story from the deck: **a client's request is five words, and the builder guesses the rest.** BriefReady shows what was confirmed, what is unclear and what is missing, with the client's exact words as proof. Rules decide, AI assists, you approve.

## Before you start (2 minutes, once)

1. Open the live site, or run `npm run dev` in the project folder and open `http://localhost:3000`.
2. Log in before you present. Use your own account, or **Log in with the demo account** on the login page if it is set up.
3. **On the demo account, do not press Delete everything.** Everyone shares it, so it removes the projects for all of them. To start clean, use an account of your own.
4. Settings → AI check → choose **Off** if the server has no AI keys. The whole demo works without AI. Mention AI only if you actually press "Check with AI".
5. Keep a second browser tab free for the client's link.

The demo account already has a sample "Rohan's Bakery website", tagged **Demo**. The steps below make a new one, which has no tag.

## The walkthrough

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Landing page. Let the hero draw itself, then scroll to the four steps. | "A client sends five words. Everything else, the builder guesses. This is what that costs." |
| 0:20 | **Start a project** → **Try the bakery demo**. The project opens straight away. | "This is what the client sent on WhatsApp, already read. No AI so far: these are rules." |
| 0:35 | Overview. Point at the **Deadline** and **Payment** cards. | "'We need it ASAP' is Unclear, not a date. 'Budget is flexible' is not a number. We show the client's words instead of guessing." |
| 0:50 | Under **Pages and features**, open **What the site must do** → **Show in the original conversation**. | "Nothing turns green without a quote found in the original." The words light up. |
| 1:05 | Point at **3 of 8 settled** at the top. | "Counted by code, not by AI." |
| 1:10 | **Messages** tab → **Hosting** → **Copy message**. | "Gaps become short questions, ready to send." |
| 1:25 | **Fill in the client's reply** in the paste bar → **Review** → **Analyse**. | "The reply comes in. I see exactly what will be read before anything happens." |
| 1:40 | **Delivery** tab → **History**. | "Two points changed. 'ASAP' became 15 January, 'flexible' became 40 to 50 thousand, and both quotes are kept." |
| 1:55 | **Overview** tab → **Client link** → **Create client link**. Open it in the second tab, answer the 50% upfront question, send. Go back and wait about 6 seconds for the message. | "Or the client answers on a link, with no account. Their words arrive as their own message, and the brief updates." |
| 2:15 | **Quote and payment plan** → **Accept quote**. In "Settle this first?", read the list, then **Accept anyway**. | "The quote prices only what the client confirmed. Before I accept, it warns me what could hold up my money." |
| 2:35 | **Earnings**, then **Home**. | "Accepted quotes become payment plans. Late money shows here and on Home." The demo chat asks for 15 January 2026, so the delivery payment is already late. |
| 2:50 | Landing page's privacy section, or Settings → Your data. | "If the AI is down, rules and code still work. If code and AI disagree, code wins." |

## Questions you will be asked

- **"Where does my data go?"** Projects are saved to your account in our database (Supabase), with a copy in your browser. Other accounts cannot read them. The AI step is optional and gets masked text only. A client link works for 14 days by default. See `docs/PRIVACY.md`. Do not say "nothing is stored on a server" or "projects stay in your browser".
- **"Can the AI make things up?"** It can suggest. Every quote must be found word for word in the original, or the point stays Unclear. In the simulated test, an invented quote never reached Confirmed. See `docs/EVAL.md`.
- **"How accurate is it on real chats?"** Not measured yet. The 30 test pastes are hand-written. Real, consented pastes are the next step.
- **"What does it cost to run?"** The hosted chain uses free tiers only. Limits change, so there are daily caps and automatic fallbacks.

## If something goes wrong

- The client's answer does not show up: keep the project open, as it checks every 6 seconds. Without Supabase keys, links live in the server's memory, so create a new one if the server restarted.
- Supabase is asleep: free projects pause when idle. Open the Supabase dashboard to wake it before you present.
- Clipboard blocked in your browser: the Assets "Copy asset request" shows its message in a box to copy by hand. Other copy buttons say "Could not copy", so paste from the page text instead.
- No internet: logging in needs it. As a backup, run the app on your laptop without Supabase keys (preview mode). Everything then works offline except the AI check and the first screenshot read.

## Honest limits to state up front

Finite word lists, two project types at launch (informational and e-commerce), the AI can still misread, and the quote numbers start as placeholders you set in Settings.
