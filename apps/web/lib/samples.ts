import { addDays } from "@/lib/days";
import { iso } from "@/lib/earnings";
import { DEFAULT_QUOTE_SETTINGS, defaultPlan, DEMO_CLIENT, DEMO_FIRST_PASTE, DEMO_ME, DEMO_ROLES, type Milestone, type Role } from "@/lib/engine";
import { lockQuote } from "@/lib/money";
import { closeProjectLinks, DEFAULT_ASSET_FOLDERS, putSamples, readProjects, type AssetFolder, type AssetStatus, type Project, type StoredPaste } from "@/lib/projects";
import { analyseProject } from "@/lib/useAnalysis";

/**
 * Ready-made projects for the shared demo account, one per stage. The clients are made up. Dates are
 * counted from `now`, and `sampleDay` records the day they were made, which is also what marks them as demos.
 */

const ME = "Priya";
const HOSTING_DONE = { status: "settled", note: "" } as const;

/** Days before or after today, as the different parts of a project need them. */
function calendar(now: Date) {
  const today = iso(now);
  const day = (n: number) => addDays(today, n);
  return {
    day,
    /** An ISO time on that day. */
    at: (n: number, hour = 11) => new Date(`${day(n)}T${String(hour).padStart(2, "0")}:00:00`).toISOString(),
    /** "20 January 2027", as a client would write it. */
    said: (n: number) => new Date(`${day(n)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    /** "[20/01/2027, 10:15:00]", as WhatsApp exports it. */
    stamp: (n: number, time: string) => `[${day(n).split("-").reverse().join("/")}, ${time}:00]`,
  };
}
type Calendar = ReturnType<typeof calendar>;

const paste = (id: string, at: string, text: string, sourceType: StoredPaste["sourceType"] = "whatsapp"): StoredPaste => ({ id, at, text, sourceType });

const folders = (status: Record<string, AssetStatus>, files: Record<string, AssetFolder["files"]> = {}): AssetFolder[] =>
  DEFAULT_ASSET_FOLDERS().map((f) => ({ ...f, status: status[f.id] ?? f.status, files: files[f.id] ?? [] }));

/** The quote accepted `n` days from today, priced from what the client had said by then, with its payment plan. */
function accepted(p: Project, c: Calendar, n: number, delivery: number): Project {
  const on = new Date(c.at(n, 17));
  const locked = lockQuote(p, analyseProject(p).analysis, DEFAULT_QUOTE_SETTINGS, on);
  const ids = ["deposit", "delivery"];
  return {
    ...p,
    quote: { sentAt: c.at(n - 1), locked, acceptedTotal: locked.quote.total, acceptedAt: on.toISOString() },
    plan: defaultPlan(locked.quote.total, DEFAULT_QUOTE_SETTINGS.depositPct, c.day(delivery), c.day(n), () => ids.shift()!),
  };
}

const paid = (m: Milestone, day: string): Milestone => ({ ...m, status: "paid", paidAt: day });

function bakery(c: Calendar): Project {
  return {
    id: "sample-bakery",
    name: "Rohan's Bakery website",
    clientName: DEMO_CLIENT,
    contact: "rohan@rohansbakery.in",
    projectType: "informational",
    stage: "quote",
    createdAt: c.at(-1),
    roles: { ...DEMO_ROLES, [DEMO_ME]: "me" } as Record<string, Role>,
    pastes: [paste("p1", c.at(-1), DEMO_FIRST_PASTE)],
    overrides: {},
    demo: true, // offers "Fill in the client's reply", so a visitor can watch the brief change
    drafts: [{ id: "d1", topic: "Deadline", channel: "whatsapp", text: "Hi Rohan! By what date do you need it live?", at: c.at(-1, 12), sentAt: c.at(-1, 12) }],
  };
}

function portfolio(c: Calendar): Project {
  const start = -12;
  const base: Project = {
    id: "sample-portfolio",
    name: "Ananya Rao portfolio",
    clientName: "Ananya Rao",
    contact: "ananya@example.com",
    projectType: "informational",
    stage: "active",
    createdAt: c.at(start),
    roles: { "Ananya Rao": "client", [ME]: "me" },
    pastes: [
      paste("p1", c.at(start), [
        `${c.stamp(start, "10:05")} Ananya Rao: Hi Priya, I'm a leadership consultant and need a portfolio site. Clean and professional.`,
        `${c.stamp(start, "10:07")} Ananya Rao: Pages: Home, About, Services, Speaking and Contact. A contact form that emails me.`,
        `${c.stamp(start, "10:09")} Ananya Rao: I will write the text and I will send the photos.`,
        `${c.stamp(start, "10:12")} Ananya Rao: I need it soon, please.`,
      ].join("\n")),
      paste("p2", c.at(start + 2), [
        `${c.stamp(start + 2, "18:20")} ${ME}: Thanks Ananya! By what date should it be live, and what budget do you have in mind?`,
        `${c.stamp(start + 2, "18:41")} Ananya Rao: The deadline is ${c.said(18)}. Budget is 20,000 rupees.`,
        `${c.stamp(start + 2, "18:43")} Ananya Rao: 50% upfront and 50% on delivery works for me. Two rounds of changes is enough.`,
        `${c.stamp(start + 2, "18:45")} Ananya Rao: I already own the domain ananyarao.example.com. Host it on Vercel.`,
      ].join("\n")),
    ],
    overrides: {},
  };
  const p = accepted(base, c, start + 4, 18);
  return {
    ...p,
    plan: p.plan!.map((m) => (m.id === "deposit" ? paid(m, c.day(start + 5)) : m)),
    assets: folders({ logo: "received", photos: "partial", copy: "asked" }, { logo: [{ name: "ananya-logo.svg", size: 18_400 }], photos: [{ name: "headshot.jpg", size: 2_150_000 }] }),
    reminders: [{ id: "r1", date: c.day(2), text: "Ask Ananya for the Speaking page text", kind: "reminder" }],
    board: [
      { id: "b1", kind: "layout", ref: "hero-centre", reaction: "liked" },
      { id: "b2", kind: "palette", ref: "cool", reaction: "liked", comment: "Calm, I like this one" },
      { id: "b3", kind: "palette", ref: "bold", reaction: "no" },
    ],
    hosting: { domain: HOSTING_DONE, dns: { status: "asked", note: "Ananya is checking who set it up" } },
    todo: { ticks: { "page:home": true, "page:about": true }, own: [{ id: "t1", phase: "building", text: "Add a download link for the speaker profile", done: false }] },
  };
}

function bistro(c: Calendar): Project {
  const start = -40;
  const base: Project = {
    id: "sample-bistro",
    name: "Bella's Bistro website",
    clientName: "Bella Fernandes",
    contact: "bella@example.com",
    projectType: "informational",
    stage: "delivered",
    createdAt: c.at(start),
    roles: { "Bella Fernandes": "client", [ME]: "me" },
    pastes: [
      paste("p1", c.at(start), [
        `${c.stamp(start, "11:30")} Bella Fernandes: Hi! I need a website for my bistro. Pages: Home, Menu, About and Contact.`,
        `${c.stamp(start, "11:32")} Bella Fernandes: Customers should be able to order food online and pay by UPI.`,
        `${c.stamp(start, "11:35")} Bella Fernandes: Warm earthy colours, like brown and cream.`,
        `${c.stamp(start, "11:36")} Bella Fernandes: I will send the photos and the logo. You can write the text.`,
      ].join("\n")),
      paste("p2", c.at(start + 1), [
        `${c.stamp(start + 1, "09:10")} Bella Fernandes: The deadline is ${c.said(-9)}. Budget is 18,000 rupees.`,
        `${c.stamp(start + 1, "09:12")} Bella Fernandes: 50% upfront and 50% on delivery is fine.`,
        `${c.stamp(start + 1, "09:15")} Bella Fernandes: We don't have a domain, please buy one. Host it on Vercel.`,
      ].join("\n")),
    ],
    overrides: {},
  };
  const ask = "Can you also add a photo gallery of our events?";
  const p = accepted(base, c, start + 3, -9);
  const extra = { label: "Photo gallery", amount: 4_000 };
  return {
    ...p,
    pastes: [...p.pastes, paste("p3", c.at(-20), `${c.stamp(-20, "16:05")} Bella Fernandes: ${ask}`)],
    extras: [{ id: "x1", ...extra, quote: ask, days: 2, status: "agreed", at: c.at(-20, 18), oldDate: c.day(-9), newDate: c.day(-7) }],
    extrasSeenAt: c.at(-20, 18),
    plan: [
      ...p.plan!.map((m) => (m.id === "deposit" ? paid(m, c.day(start + 4)) : { ...m, due: c.day(-7) })),
      { id: "extra:x1", label: extra.label, pct: 0, amount: extra.amount, fixed: true, status: "planned", due: c.day(-7) },
    ],
    assets: folders({ logo: "received", photos: "received", copy: "saved", colours: "received" }),
    hosting: { domain: HOSTING_DONE, dns: HOSTING_DONE, hosting: HOSTING_DONE, email: { status: "asked", note: "" }, ownership: { status: "missing", note: "" } },
  };
}

function shop(c: Calendar): Project {
  const start = -60;
  const base: Project = {
    id: "sample-shop",
    name: "Kavya Handlooms shop",
    clientName: "Kavya Iyer",
    contact: "kavya@example.com",
    projectType: "ecommerce",
    stage: "paid",
    createdAt: c.at(start),
    roles: { "Kavya Iyer": "client", [ME]: "me" },
    pastes: [
      paste("p1", c.at(start), [
        `${c.stamp(start, "14:00")} Kavya Iyer: Hi Priya, I sell handloom sarees and want customers to be able to order them online. Pages: Home, Shop, About and Contact.`,
        `${c.stamp(start, "14:02")} Kavya Iyer: We have 40 products at launch. Customers need a cart and guest checkout.`,
        `${c.stamp(start, "14:04")} Kavya Iyer: Customers pay by UPI and cards. Shipping is a flat rate of 80 rupees.`,
        `${c.stamp(start, "14:06")} Kavya Iyer: Colours are maroon and cream.`,
        `${c.stamp(start, "14:08")} Kavya Iyer: I will write the text and I will send the photos and the logo.`,
      ].join("\n")),
      paste("p2", c.at(start + 1), [
        `${c.stamp(start + 1, "10:30")} Kavya Iyer: The deadline is ${c.said(-15)}. Budget is 28,000 rupees.`,
        `${c.stamp(start + 1, "10:32")} Kavya Iyer: 50% upfront and 50% on delivery. Two rounds of changes.`,
        `${c.stamp(start + 1, "10:34")} Kavya Iyer: I will give the final approval.`,
        `${c.stamp(start + 1, "10:36")} Kavya Iyer: I already own the domain kavyahandlooms.example.com. We already have hosting with Hostinger.`,
      ].join("\n")),
    ],
    overrides: {},
  };
  const p = accepted(base, c, start + 3, -15);
  return {
    ...p,
    plan: p.plan!.map((m) => paid(m, c.day(m.id === "deposit" ? start + 4 : -13))),
    assets: folders({ logo: "saved", photos: "saved", copy: "saved", colours: "saved" }),
    hosting: { domain: HOSTING_DONE, dns: HOSTING_DONE, hosting: HOSTING_DONE, email: HOSTING_DONE, ownership: HOSTING_DONE },
    reminders: [{ id: "r1", date: c.day(300), text: "Domain renewal", kind: "renewal" }],
    handover: {
      fromName: ME,
      note: "It was lovely working with you, Kavya. Everything you need to run the shop is on this page.",
      files: [{ id: "f1", name: "Logo and brand files", url: "https://example.com/kavya-brand-files" }],
      logins: [{ id: "l1", what: "Shop admin", how: "Shared in person", on: c.day(-14) }],
    },
  };
}

export function sampleProjects(now: Date): Project[] {
  const c = calendar(now);
  return [bakery(c), portfolio(c), bistro(c), shop(c)].map((p) => ({ ...p, sampleDay: c.day(0) }));
}

/**
 * Puts back samples that were deleted, and renews the ones made on an earlier day. The rest, and every
 * project a visitor made, stay as they are. Links a visitor opened on an old sample are turned off first,
 * because the key that manages them goes with it.
 */
export async function refreshSamples(now = new Date(), left = () => false): Promise<void> {
  const today = iso(now);
  const have = new Map(readProjects().map((p) => [p.id, p]));
  const due = sampleProjects(now).filter((s) => (have.get(s.id)?.sampleDay ?? "") < today);
  if (!due.length) return;
  await closeProjectLinks(due.flatMap((s) => have.get(s.id) ?? []));
  if (!left()) putSamples(due); // by now the tab may belong to another account
}
