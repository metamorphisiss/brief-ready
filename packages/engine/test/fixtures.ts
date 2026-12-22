// Clean-up fixtures: 6 WhatsApp styles, 4 email styles, 2 mixed. Each has the expected kept messages.
export interface Fixture {
  name: string;
  input: string;
  expect: { speaker: string; text: string }[];
  dropped?: number;
  dateOrder?: "DMY" | "MDY";
}

export const FIXTURES: Fixture[] = [
  {
    name: "WhatsApp iOS: brackets, seconds, DD/MM",
    input: `[12/01/2026, 10:15:30] Rohan Mehta: Hi! I need a website for my bakery
[12/01/2026, 10:16:02] Rohan Mehta: Budget is around 40-50k
[12/01/2026, 10:17:45] Priya: Sure, sounds good`,
    expect: [
      { speaker: "Rohan Mehta", text: "Hi! I need a website for my bakery" },
      { speaker: "Rohan Mehta", text: "Budget is around 40-50k" },
    ],
    dropped: 1,
    dateOrder: "DMY",
  },
  {
    name: "WhatsApp Android: dash, 24h",
    input: `12/01/2026, 10:15 - Rohan Mehta: We need five pages
12/01/2026, 10:16 - Priya: Which pages?
12/01/2026, 10:18 - Rohan Mehta: Home, About, Menu, Contact, Gallery`,
    expect: [
      { speaker: "Rohan Mehta", text: "We need five pages" },
      { speaker: "Priya", text: "Which pages?" },
      { speaker: "Rohan Mehta", text: "Home, About, Menu, Contact, Gallery" },
    ],
    dropped: 0,
  },
  {
    name: "WhatsApp US style: 12h and MM/DD inferred from 1/13",
    input: `1/12/26, 10:15 AM - Sam: Need a landing page
1/13/26, 2:40 PM - Sam: Launch by Feb 1`,
    expect: [
      { speaker: "Sam", text: "Need a landing page" },
      { speaker: "Sam", text: "Launch by Feb 1" },
    ],
    dateOrder: "MDY",
  },
  {
    name: "WhatsApp with dots and multi-line message",
    input: `[12.01.2026, 10:15:30] Rohan: These are my requirements:
- online booking
- gallery
- contact form
[12.01.2026, 10:20:00] Rohan: Thanks`,
    expect: [{ speaker: "Rohan", text: "These are my requirements:\n- online booking\n- gallery\n- contact form" }],
    dropped: 1,
  },
  {
    name: "WhatsApp 12h pm, system line and media dropped",
    input: `12/01/2026, 10:00 pm - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.
12/01/2026, 10:01 pm - Asha: <Media omitted>
12/01/2026, 10:02 pm - Asha: Logo attached. Need the site by 20 Jan
12/01/2026, 10:03 pm - Asha: 👍`,
    expect: [{ speaker: "Asha", text: "Logo attached. Need the site by 20 Jan" }],
    dropped: 3,
  },
  {
    name: "WhatsApp: messages with digits and questions are kept even when short",
    input: `12/01/2026, 09:00 - Dev: ok
12/01/2026, 09:01 - Dev: 5 pages?
12/01/2026, 09:02 - Dev: no blog`,
    expect: [
      { speaker: "Dev", text: "5 pages?" },
      { speaker: "Dev", text: "no blog" },
    ],
    dropped: 1,
  },
  {
    name: "Email: Gmail reply with quoted history",
    input: `Hi, thanks for the quote. We want a shop with about 40 products.
Payment by UPI and cards.

On Mon, 5 Jan 2026 at 10:00, Priya <priya@studio.com> wrote:
> Could you tell me what you need?
> Regards, Priya`,
    expect: [{ speaker: "Sender", text: "Hi, thanks for the quote. We want a shop with about 40 products.\nPayment by UPI and cards." }],
  },
  {
    name: "Email: Outlook blocks keep both messages",
    input: `From: Rohan Mehta <rohan@bakery.in>
Sent: Monday, January 5, 2026 10:00 AM
To: Priya
Subject: Website

We need a menu page and an about page.

From: Priya <priya@studio.com>
Sent: Monday, January 5, 2026 9:00 AM
To: Rohan Mehta
Subject: Re: Website

What pages do you need?`,
    expect: [
      { speaker: "Rohan Mehta", text: "We need a menu page and an about page." },
      { speaker: "Priya", text: "What pages do you need?" },
    ],
  },
  {
    name: "Email: signature, disclaimer and Sent from my iPhone cut",
    input: `Hello Priya,

Our deadline is 15 Jan. Budget is 50k.

Best regards,
Rohan Mehta
+91 98765 43210
This email is confidential.

Sent from my iPhone`,
    expect: [{ speaker: "Sender", text: "Hello Priya,\n\nOur deadline is 15 Jan. Budget is 50k." }],
  },
  {
    name: "Email: 'On … wrote:' wrapped over two lines",
    input: `Yes please add a blog.

On Tue, Jan 6, 2026 at 11:30 AM Rohan Mehta <rohan@bakery.in>
wrote:
> Do you want a blog?`,
    expect: [{ speaker: "Sender", text: "Yes please add a blog." }],
  },
  {
    name: "Mixed: plain paste with no headers is one client message",
    input: `  Hi, I want a portfolio site with 6 projects, dark theme, contact form.
Need it before March.  `,
    expect: [{ speaker: "Pasted text", text: "Hi, I want a portfolio site with 6 projects, dark theme, contact form.\nNeed it before March." }],
  },
  {
    name: "Mixed: 'From:' inside a sentence is not an email header",
    input: `From: now on I want weekly updates.
Please keep the design simple.`,
    expect: [{ speaker: "Pasted text", text: "From: now on I want weekly updates.\nPlease keep the design simple." }],
  },
];
