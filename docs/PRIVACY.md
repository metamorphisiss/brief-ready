# Privacy: what leaves your device

BriefReady reads your client's request **on your device** by default. The AI step is optional and only runs when you press "Check with AI" and confirm the sheet that shows exactly what will be sent.

## What is sent (and what is not)

Before anything is sent, names, phone numbers, emails, UPI ids, links, amounts, dates and counts are replaced with tokens such as `[PERSON_1]` and `[AMOUNT_1]`. The mapping stays in your browser and the tokens are put back there. If any identifier survives masking, the call is blocked. The server checks again and refuses a payload that still contains one.

Sent: the masked messages (who spoke: client, me or unknown) and a list of the points still open.
Never sent to an AI provider: your name, the client's name, contact details, exact amounts and dates, your original paste.

## Who can receive masked text

| Mode | Receiver | Notes |
|---|---|---|
| Free chain (default) | Groq, then OpenRouter (a `:free` model only, and only hosts that do not keep or train on prompts), then Cloudflare Workers AI | Via our server. Our server logs only counts, latency, provider and error codes, never text. |
| Free chain, opt-in | Google Gemini | **Off by default.** Google says free-tier content may be used to improve its products. Needs both the server setting and your checkbox. |
| My own key | The provider you choose | Called from your browser. The key is kept in this browser's local storage and never sent to our server. |
| Local model | A model on your computer (for example Ollama) | Nothing leaves your device. |
| Off | Nobody | Rules only. |

Terms change. Check each provider's current data policy before using it with client work you must keep confidential.

## What we keep

When you are signed in, projects (including pastes, client names and contacts, quotes, payment plans, reminders and AI answers) are saved **to your account** in our database (Supabase), with a copy in your browser. Database rules let each account read only its own rows; whoever runs the database can also see them. Deleting a project removes its content and leaves an empty marker so your other devices drop their copy. Settings has an export button and a "delete everything" button. Your AI key and your settings stay in the browser and are not saved to the account.

Without sign-in set up, projects stay in the browser only.

The server also keeps:
- an in-memory cache of masked-payload hashes to saved AI answers (cleared on restart, 24 h at most) and daily counters per user and provider;
- **share links**: when you create a client link, the questions you chose to share and the client's answers are held in the server's memory, behind a long random token, for 14 days or until you turn the link off. Nothing else about the project is on the link.

## Other things that leave the browser

- **Reading a screenshot** happens in your browser. The picture is not uploaded. The first time, the browser downloads the text reader (a few MB) from a public CDN; after that it is cached.
- **Fonts** are served by the app itself.

## Wording to use when presenting

The Round 1 deck says "nothing is stored on a server" and "no accounts or passwords". Neither is true any more: you sign in, and projects are saved to your account. Say that. What stays true is that the AI only ever sees a masked copy. Do not repeat the older line.
