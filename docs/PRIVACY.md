# Privacy: what leaves your device

BriefReady reads your client's request **on your device** by default. The AI step is optional and only runs when you press "Check with AI" and confirm the sheet that shows exactly what will be sent. "Client wants it cheaper" uses AI only when you press one of its AI buttons; "See what the AI gets" shows the client's message as it will be sent.

## What is sent (and what is not)

Before anything is sent, names, phone numbers, emails, UPI ids, links, amounts, dates and counts are replaced with tokens such as `[PERSON_1]` and `[AMOUNT_1]`. The mapping stays in your browser and the tokens are put back there. If any identifier survives masking, the call is blocked. The server checks again and refuses a payload that still contains one.

Names inside a message are found with a list of common first names, wording such as "my name is", and capital letters. This can miss an uncommon name typed in small letters, or a name written in a script without capitals such as Hindi. It can also hide a place or brand. Read the sheet before you confirm: it shows the exact text that will be sent.

Sent: the masked messages (who spoke: client, me or unknown) and a list of the points still open.
For a price reply: the client's message with every number hidden, the names of the items in your quote, the option you picked, the current draft and any change you ask for.
For extra work after the deal: the client's message, the list of what was agreed with the client's words for it, and what you decided about each request. Names and every number are hidden in all of it.
Never sent to an AI provider: your prices, your room to negotiate, your name, the client's name, contact details, exact amounts and dates, your original paste.

## Who can receive masked text

| Mode | Receiver | Notes |
|---|---|---|
| Free AI (default) | Groq, then OpenRouter (a `:free` model only, and only hosts that do not keep or train on prompts), then Cloudflare Workers AI | Via our server. Our server logs only counts, latency, provider and error codes, never text. |
| Free AI, opt-in | Google Gemini | **Off by default.** Google says free-tier content may be used to improve its products. Needs both the server setting and your checkbox. |
| My own key | The provider you choose | Called from your browser. The key is kept in this browser's local storage and never sent to our server. |
| Local model | A model on your computer (for example Ollama) | Nothing leaves your device. |
| Off | Nobody | Rules only. |

Terms change. Check each provider's current data policy before using it with client work you must keep confidential.

## What we keep

When you are signed in, projects (including pastes, client names and contacts, quotes, payment plans, reminders and AI answers) are saved **to your account** in our database (Supabase), with a copy in your browser. Database rules let each account read only its own rows; whoever runs the database can also see them. Deleting a project removes its content and leaves an empty marker so your other devices drop their copy. Settings has an export button and a "delete everything" button, which also removes your AI keys and saved AI answers from that browser. Your AI key and your settings stay in the browser and are not saved to the account.

A quote you are still working on under New quote stays in the browser until it becomes a project or you clear it. Without sign-in set up, projects stay in the browser only. The public demo account is shared: anyone using it sees what is in it.

The server also keeps:
- an in-memory cache of masked-payload hashes to saved AI answers (cleared on restart, 24 h at most) and daily counters per user and provider;
- **share links**: when you create a client link, the optional sender name, the questions you chose to share and the client's answers are stored behind a long random token in our database (Supabase, server-only access) when sign-in/database keys are set, or in the server's memory otherwise. Links last 14 days by default (configurable from 1 to 60 days). Nothing else about the project is on the link. When you turn a link off, or open its project after it expired, any answers still waiting are saved to your project first; then the sender name, questions and answers are cleared from the link. An expired link whose answers you have not collected keeps them for 30 days. Links are deleted 30 days after they expire, in periodic cleanup sweeps (at most hourly on share traffic, or automatically via `purge_expired_share_links()` if scheduled with `pg_cron` in Supabase).
- **handover pages**: when you create a handover pack, exactly what its preview shows (project and client name, your name, agreed points and price, file links, hosting notes, renewal dates, where logins were handed over, payments, and your UPI ID only if you tick it) is stored behind a long random token, in our database (server-only access) or in the server's memory in preview mode. Anyone with the link can open the page. It never holds your pastes, contacts, rates, open points or passwords; the app warns you when a note looks like a password. A page opens for 12 months, can be renewed, and is deleted 30 days after it expires (in cleanup sweeps, or by `purge_expired_handover_packs()` if scheduled). Turning it off, or deleting the project, removes its content at once and leaves an empty marker until then.

## Other things that leave the browser

- **Reading a screenshot** happens in your browser. The picture is not uploaded. The first time, the browser downloads the text reader (a few MB) from a public CDN; after that it is cached.
- **Fonts** are served by the app itself.

## Wording to use when presenting

The Round 1 deck says "nothing is stored on a server" and "no accounts or passwords". Neither is true any more: you sign in, and projects are saved to your account. Say that. What stays true is that the AI only ever sees a masked copy. Do not repeat the older line.
