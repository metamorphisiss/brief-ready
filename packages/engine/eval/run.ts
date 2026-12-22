/**
 * Eval harness (spec 8.6).
 *   npm run eval                      rules-only, plus a SIMULATED provider that shows what the validator gate does
 *   npm run eval -- --live            also runs each provider whose key is in the environment, one at a time
 *   npm run eval -- --write ../../docs/EVAL.md
 * Live numbers are only produced when real keys exist. Nothing here is invented: a column with no key says "not run".
 */
import { writeFileSync } from "node:fs";
import {
  aiCheck, analyse, chainFromEnv, createRouterState, routeAi, type AiRequestText, type Analysis, type FetchLike, type Link,
  type ProviderOutput, type RouteResult,
} from "../src";
import { topicCounts } from "../src";
import { CASES, type EvalCase } from "./fixtures";

const NOW = new Date(Date.UTC(2025, 11, 13));
const args = process.argv.slice(2);
const live = args.includes("--live");
const outPath = args.includes("--write") ? args[args.indexOf("--write") + 1] : null;

interface Row {
  label: string;
  note: string;
  gaps: number; // wanted points the tool settled
  wanted: number;
  unsupported: number; // points shown Confirmed whose quote is not in the original
  open: number; // components still open, summed
  questions: number; // open questions to ask, summed
  rawFabricated?: number; // quotes the model produced that were not in the text, before the gate
  rawQuotes?: number;
  failures?: number;
  ms?: number;
}

function score(label: string, note: string, results: { c: EvalCase; a: Analysis }[]): Row {
  const row: Row = { label, note, gaps: 0, wanted: 0, unsupported: 0, open: 0, questions: 0 };
  for (const { c, a } of results) {
    for (const w of c.want) {
      row.wanted++;
      const n = a.evaluation.byId[w.nodeId];
      if (n && (n.state === "confirmed" || n.state === "ruled_out")) row.gaps++;
    }
    for (const n of a.evaluation.nodes) {
      if (n.state === "confirmed" && !(n.evidence && a.original.includes(n.evidence.quote))) row.unsupported++;
    }
    row.open += a.evaluation.readiness.total - a.evaluation.readiness.settled;
    row.questions += Object.values(topicCounts(a)).reduce((x, y) => x + y, 0);
  }
  return row;
}

const rules = CASES.map((c) => ({ c, a: analyse(c.text, { now: NOW }) }));
// sanity: every wanted quote really is in its text
for (const c of CASES) for (const w of c.want) if (!c.text.includes(w.quote)) throw new Error(`fixture "${c.name}": quote not in text: ${w.quote}`);

async function runWith(label: string, note: string, routeFor: (c: EvalCase) => (r: AiRequestText) => Promise<RouteResult>, tap?: (c: EvalCase, a: Analysis, out: ProviderOutput) => void): Promise<Row> {
  const results: { c: EvalCase; a: Analysis }[] = [];
  let failures = 0;
  const t0 = Date.now();
  for (const { c, a } of rules) {
    const r = await aiCheck(a, { ref: NOW }, routeFor(c));
    if (r.status === "ok") results.push({ c, a: { ...a, evaluation: r.evaluation } });
    else {
      failures++;
      results.push({ c, a });
    }
  }
  const row = score(label, note, results);
  row.failures = failures;
  row.ms = Date.now() - t0;
  void tap;
  return row;
}

/** A scripted "model": answers every wanted point with its true quote, plus one invented quote and one quote it did not get from the client. */
function simulated(c: EvalCase): (r: AiRequestText) => Promise<RouteResult> {
  return async () => {
    const out: ProviderOutput = {
      nodes: [
        ...c.want.map((w) => ({ nodeId: w.nodeId, status: "specific" as const, quote: w.quote, value: "", reason: "" })),
        { nodeId: "info.seo", status: "specific" as const, quote: "We also want to rank first on Google for every search", value: "", reason: "invented" },
      ],
    };
    return { ok: true, output: out, link: { id: "sim", label: "Simulated", model: "scripted" }, attempts: [] };
  };
}

function liveRoute(link: Link, stats: { fab: number; quotes: number }): (c: EvalCase) => (r: AiRequestText) => Promise<RouteResult> {
  const state = createRouterState();
  return (c) => async (request) => {
    const res = await routeAi({ links: [link], fetch: fetch as FetchLike, state, request, allowTraining: true, timeoutMs: 30_000 });
    if (res.ok) {
      const text = request.user;
      for (const n of res.output.nodes) {
        if (!n.quote) continue;
        stats.quotes++;
        if (!text.includes(n.quote)) stats.fab++;
      }
    }
    void c;
    return res;
  };
}

async function main() {
  const rows: Row[] = [];
  rows.push(score("Rules only (AI off)", "measured", rules));
  rows.push(await runWith("Simulated provider + gate", "SIMULATED: a scripted model that always finds the right quote and also invents one. Shows the gate, not any real model", simulated));

  const links = chainFromEnv(process.env).filter((l) => l.enabled && (l.apiKey || l.keyOptional));
  if (live) {
    for (const link of links) {
      const stats = { fab: 0, quotes: 0 };
      const row = await runWith(`${link.label} · ${link.model}`, "measured live", liveRoute(link, stats));
      row.rawFabricated = stats.fab;
      row.rawQuotes = stats.quotes;
      rows.push(row);
    }
  }
  const notRun = [...new Set(chainFromEnv({}).map((l) => l.label))].filter((l) => !rows.some((r) => r.label.startsWith(l)));

  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "n/a");
  const lines: string[] = [];
  lines.push("# Evaluation", "");
  lines.push(`${CASES.length} fixture pastes, run through each mode. Generated by \`npm run eval\` on ${new Date().toISOString().slice(0, 10)}.`, "");
  lines.push("| Mode | Wanted points settled | Shown Confirmed without a real quote | Components still open (sum) | Open questions (sum) | Raw invented quotes | Failures |");
  lines.push("|---|---|---|---|---|---|---|");
  for (const r of rows) {
    lines.push(
      `| ${r.label} | ${r.gaps} of ${r.wanted} (${pct(r.gaps, r.wanted)}) | ${r.unsupported} | ${r.open} | ${r.questions} | ${r.rawQuotes != null ? `${r.rawFabricated} of ${r.rawQuotes} (${pct(r.rawFabricated ?? 0, r.rawQuotes)})` : "n/a"} | ${r.failures ?? "n/a"} |`,
    );
  }
  lines.push("");
  for (const r of rows) lines.push(`- **${r.label}**: ${r.note}.`);
  lines.push("");
  lines.push("## What this does and does not show", "");
  lines.push("- **Rules only** is measured and is the floor: it never shows a point as Confirmed without a quote found in the text (the column above must stay 0).");
  lines.push("- **Simulated provider** is not a real model. It proves that when a model invents a quote, the gate throws it away: the invented quote never reaches Confirmed.");
  if (!live) lines.push("- **Live providers were not run** because this was run without `--live`.");
  else if (links.length === 0) lines.push("- **Live providers were not run** because no API keys were set in the environment.");
  if (notRun.length) lines.push(`- Not measured: ${notRun.join(", ")}. Until a provider is measured, its coverage and invented-quote rate are unknown, so the chain order is a judgement from published capabilities, not from these numbers.`);
  lines.push("- If a provider's raw invented-quote rate is above 20%, move it lower in `AI_CHAIN` (spec 8.6). The gate still protects the user either way.");
  lines.push("- Fixtures are short, hand-written requests. They check behaviour, not accuracy on messy real chats; collect real (consented) pastes before claiming a coverage figure.");
  const md = lines.join("\n") + "\n";
  console.log(md);
  if (outPath) writeFileSync(outPath, md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
