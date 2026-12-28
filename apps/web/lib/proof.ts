import { formatValue, saidList, type NodeResult } from "@/lib/engine";

/** The client's words behind a point, and how many other things they said about it. */
export function proofOf(n: NodeResult): { quote: string; more: number } | null {
  if (!n.evidence) return null;
  const said = saidList(n);
  return { quote: said[0] ?? n.evidence.quote, more: Math.max(0, said.length - 1) };
}

export interface Summary {
  headline: string;
  /** The headline is the client's own words. */
  isQuote: boolean;
  /** The client's words, when the headline is not already them. */
  proof?: string;
  /** Left out when the card counts several points: one status would not cover them. */
  status?: NodeResult["state"];
}

/** One line that answers "where does this stand?", with the client's words. The first point leads. */
export function summaryOf(nodes: NodeResult[], counted = false): Summary {
  const settled = (n: NodeResult) => n.state === "confirmed" || n.state === "ruled_out";
  if (counted) {
    const quote = nodes.map(proofOf).find((p) => p)?.quote;
    return { headline: `${nodes.filter(settled).length} of ${nodes.length}`, isQuote: false, ...(quote ? { proof: quote } : {}) };
  }
  const main = nodes[0];
  const quote = proofOf(main)?.quote;
  const proof = quote ? { proof: quote } : {};
  const status = main.state;
  if (status === "ruled_out") return { headline: "Not needed", isQuote: false, ...proof, status };
  if (status === "confirmed" && main.value) return { headline: formatValue(main.value), isQuote: false, ...proof, status };
  if (quote) return { headline: quote, isQuote: true, status };
  return { headline: "Not mentioned", isQuote: false, status };
}
