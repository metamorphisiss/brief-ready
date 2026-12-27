import type { Analysis } from "@/lib/engine";
import type { HostingStatus, Project } from "@/lib/projects";

export interface HostingRow {
  id: string;
  title: string;
  hint: string;
  /** The decision-tree point that already answers it, if the client said something. */
  node?: string;
  ask: string;
}

export const HOSTING_ROWS: HostingRow[] = [
  { id: "domain", title: "Domain", hint: "Who buys it, which registrar, is the name chosen and is it available?", node: "hosting.domain", ask: "Do you already own a domain name, or should we buy one? If you own it, which registrar is it with?" },
  { id: "dns", title: "DNS access", hint: "Who can change the domain's settings?", ask: "Who has access to the domain's DNS settings? If it is someone else, can you ask them to add me?" },
  { id: "hosting", title: "Hosting and deployment", hint: "Their existing host, one you set up, or a platform. How the site gets published, and SSL.", node: "hosting.hosting", ask: "Do you already have hosting, or should I set it up for you? Where should the site be published?" },
  { id: "email", title: "Email on the domain", hint: "Addresses like hello@theirbusiness.com: how many, and who sets them up?", ask: "Do you want email addresses on your own domain, like hello@yourbusiness.com? How many?" },
  { id: "ownership", title: "Handover and renewal", hint: "Who owns the accounts afterwards, and when do the domain and hosting renew?", ask: "After launch, who should own the domain and hosting accounts, and when do they renew?" },
];

/** What a renewal date is for. The client sees these words, so a renewal is never described by a free note. */
export const RENEWALS = ["Domain renewal", "Hosting renewal", "Email renewal"] as const;

/** The status that counts: what you set, or what the client already confirmed in their words. */
export function hostingStatus(p: Project, a: Analysis, row: HostingRow): HostingStatus {
  const own = p.hosting?.[row.id]?.status;
  if (own) return own;
  return row.node && a.evaluation.byId[row.node]?.state === "confirmed" ? "settled" : "missing";
}

export function hostingSettled(p: Project, a: Analysis) {
  return HOSTING_ROWS.filter((r) => hostingStatus(p, a, r) === "settled").length;
}
