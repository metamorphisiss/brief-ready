import { findAmounts } from "../rules/amounts";
import { findCounts } from "../rules/counts";
import { findDates } from "../rules/dates";
import { isNegated } from "../rules/negation";
import { sentencesOf, type Sentence } from "../rules/sentences";
import { findVague } from "../rules/vague";
import type { DateOrder, Evidence, Message, NodeState, VagueHit } from "../types";
import { nodesFor, type ProjectType } from "./data";
import { COMPONENTS, type SpecificRule, type TreeNode } from "./types";

export interface NodeResult {
  id: string;
  label: string;
  component: number;
  topic: TreeNode["topic"];
  blocks: boolean;
  parent?: string;
  state: NodeState;
  /** The deciding quote, a literal slice of the original paste. */
  evidence?: Evidence;
  /** Every sentence that mentioned the node, oldest first (for numbered quotes ① ②). */
  evidences: Evidence[];
  value?: string;
  note?: string;
  conflict?: boolean;
  vagueHits: VagueHit[];
  ask: TreeNode["ask"];
  /** True if the quote came from the AI step (and survived the validator). */
  fromAi?: boolean;
}

export interface ComponentStatus {
  id: number;
  name: string;
  settled: boolean;
  blockers: string[];
}

export interface Readiness {
  settled: number;
  total: number;
  components: ComponentStatus[];
}

export interface Evaluation {
  projectType: ProjectType;
  nodes: NodeResult[];
  byId: Record<string, NodeResult>;
  readiness: Readiness;
}

export interface EvalOptions {
  projectType?: ProjectType | "auto";
  /** Used to resolve relative dates when a message has no timestamp. */
  now?: Date;
  dateOrder?: DateOrder;
  /** Override the node list (tests, custom trees). */
  nodes?: TreeNode[];
}

// ---------- matching ----------

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function keywordSource(k: string): string {
  const flexible = esc(k).replace(/\s+/g, "\\s+");
  const plural = /^[a-z]{3,}$/i.test(k) ? "(?:s|es)?" : "";
  return `${flexible}${plural}`;
}

const nodeRegexCache = new WeakMap<TreeNode, RegExp>();
function nodeRegex(node: TreeNode): RegExp {
  let re = nodeRegexCache.get(node);
  if (!re) {
    // Keywords must end on a word boundary; patterns carry their own boundaries.
    const kw = node.keywords.map(keywordSource).join("|");
    const alts = [kw ? `(?:${kw})(?![\\p{L}\\p{N}])` : "", ...(node.patterns ?? [])].filter(Boolean);
    re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts.join("|")})`, "giu");
    nodeRegexCache.set(node, re);
  }
  return re;
}

const askRegexCache = new WeakMap<TreeNode, RegExp>();
/** Matches the node itself or its question words. */
function askRegex(node: TreeNode): RegExp {
  let re = askRegexCache.get(node);
  if (!re) {
    const extra = (node.askKeywords ?? []).map(keywordSource).join("|");
    const base = nodeRegex(node).source;
    re = new RegExp(extra ? `(?:${base})|(?<![\\p{L}\\p{N}])(?:${extra})(?![\\p{L}\\p{N}])` : base, "giu");
    askRegexCache.set(node, re);
  }
  return re;
}

function optionHit(node: TreeNode, text: string): boolean {
  return (node.options ?? []).some((o) => new RegExp(`(?<![\\p{L}\\p{N}])${keywordSource(o)}(?![\\p{L}\\p{N}])`, "iu").test(text));
}

// ---------- specificity (question 4) ----------

const COLOR_WORDS =
  "red|blue|navy|green|yellow|orange|purple|pink|black|white|grey|gray|brown|beige|cream|gold|silver|teal|maroon|turquoise|lavender|peach|mint|olive|burgundy|coral|ivory|charcoal|pastel|earthy|neon|monochrome";
const LOOK_RE = new RegExp(
  `#[0-9a-f]{3,8}\\b|\\b(?:${COLOR_WORDS})\\b|https?://|www\\.|\\b[a-z0-9-]+\\.(?:com|in|co|io|org|net)/?\\S*|\\b(?:attached|attachment|attaching|moodboard|mood board|brand guidelines|brand kit|style guide|figma|canva|pdf)\\b|\\b(?:font|fonts|typeface|serif|sans|helvetica|arial|poppins|inter|roboto|playfair)\\b|\\b(?:examples?|references?)\\s+(?:below|attached|here|are|:)|\\bas (?:in|shown|per) (?:the )?(?:attached|link|reference)`,
  "i",
);
const OWNER_RE =
  /\b(?:i|we|my|our|you|u|client|team|designer|developer)\b[^.!?\n]{0,55}\b(?:write|writing|wrote|provide|send|supply|share|give|have|has|already|prepare|handle|take care|ready|design|create|make|shoot|approve|decide|decision|sign off|final|own|bought|got|will do|can do|do)\b|\b(?:will|to|shall) be (?:provided|sent|written|supplied|shared|ready)\b|\bcopywrit|\bcontent writer|\bstock (?:photos?|images?)|\buse stock\b|\b(?:don'?t|do not|dont) have\b|\bno logo\b|\byour (?:choice|call)\b/i;
const TERMS_RE = /\d{1,3}\s?%|\b(?:deposit|advance|upfront|up front|milestones?|instal?lments?|on delivery|on completion|half|50[-/ ]50|net \d+|in two parts|in 2 parts)\b/i;
const DOMAIN_RE =
  /\b[a-z0-9-]{3,}\.(?:com|in|co\.in|org|net|io|co|shop|store|app|dev)\b|\b(?:already (?:have|own|bought|registered)|(?:have|own|got) (?:a |the |my |our )?domain|(?:i'?ll|we'?ll|i will|we will) (?:buy|register|get)|(?:you|u) (?:can |should |could )?(?:buy|register|get)|please (?:buy|register)|need to (?:buy|register|get)|buy (?:one|it|the domain)|domain is)\b/i;

export interface SpecificResult {
  ok: boolean;
  value?: string;
}

export function isSpecific(rule: SpecificRule, node: TreeNode, text: string, ref: Date, order: DateOrder): SpecificResult {
  switch (rule) {
    case "mention":
      return { ok: true };
    case "date": {
      const d = findDates(text, ref, order).find((x) => x.kind === "exact");
      return d && d.kind === "exact" ? { ok: true, value: d.iso } : { ok: false };
    }
    case "amount": {
      const a = findAmounts(text)[0];
      return a ? { ok: true, value: a.min === a.max ? `${a.min} ${a.currency}` : `${a.min}-${a.max} ${a.currency}` } : { ok: false };
    }
    case "count": {
      const c = findCounts(text)[0];
      return c ? { ok: true, value: `${c.n} ${c.unit}${c.n === 1 ? "" : "s"}` } : { ok: false };
    }
    case "choice": {
      return { ok: optionHit(node, text) };
    }
    case "count_or_choice": {
      const c = findCounts(text)[0];
      if (c) return { ok: true, value: `${c.n} ${c.unit}${c.n === 1 ? "" : "s"}` };
      return { ok: optionHit(node, text) };
    }
    case "terms":
      return { ok: TERMS_RE.test(text) };
    case "look":
      return { ok: LOOK_RE.test(text) };
    case "owner":
      return { ok: OWNER_RE.test(text) };
    case "domain":
      return { ok: DOMAIN_RE.test(text) };
  }
}

// ---------- project type ----------

export function detectProjectType(text: string): ProjectType {
  if (/\b(?:online (?:store|shop)|web ?shop|e-?commerce|sell (?:online|products|things)|add to cart|shopping cart|checkout)\b/i.test(text)) return "ecommerce";
  const cues = ["shop", "store", "cart", "products", "product", "catalogue", "catalog", "inventory", "orders", "delivery"].filter((w) =>
    new RegExp(`\\b${w}\\b`, "i").test(text),
  );
  return cues.length >= 3 ? "ecommerce" : "informational";
}

// ---------- evaluation ----------

interface Candidate {
  sentence: Sentence;
  matchStart: number; // within the sentence
  matchEnd: number;
  negated: boolean;
  question: boolean;
  specific: SpecificResult;
  implicit?: boolean;
}

function toEvidence(s: Sentence): Evidence {
  return { quote: s.text, messageId: s.messageId, start: s.start, end: s.end };
}

function candidatesFor(node: TreeNode, sentences: Sentence[], now: Date, order: DateOrder): Candidate[] {
  const re = nodeRegex(node);
  const out: Candidate[] = [];
  for (const s of sentences) {
    re.lastIndex = 0;
    const matches: { start: number; end: number }[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(s.text))) {
      matches.push({ start: m.index, end: m.index + m[0].length });
      if (m[0].length === 0) re.lastIndex += 1;
    }
    if (matches.length === 0) continue;
    const negated = matches.every((x) => isNegated(s.text, x.start, x.end));
    const question = s.text.trim().endsWith("?");
    const ref = s.timestamp ? new Date(Date.UTC(+s.timestamp.slice(0, 4), +s.timestamp.slice(5, 7) - 1, +s.timestamp.slice(8, 10))) : now;
    out.push({
      sentence: s,
      matchStart: matches[0].start,
      matchEnd: matches[0].end,
      negated,
      question,
      specific: isSpecific(node.specific, node, s.text, ref, order),
    });
  }
  return out;
}

const QUESTION_START = /^(?:when|what|which|how|do you|can you|could you|should|would you|is there|are there|will you|who|where|any )\b/i;
const BARE_NO = /^(?:no|nope|nah|not needed|no need|not required|don'?t need (?:it|that|one)|we don'?t need (?:it|that|one)|not now|not for now|skip (?:it|that))[.! ]*$/i;
const BARE_YES = /^(?:yes|yeah|yep|yup|sure|definitely|of course|ok(?:ay)?|yes please|please)[.! ]*$/i;
const looksLikeQuestion = (t: string) => t.trim().endsWith("?") || QUESTION_START.test(t.trim());

/**
 * Reply context: when the freelancer asks about a point and the client's next message answers it,
 * the answer counts even if it never repeats the keyword ("Let's aim for 15 Jan.", "No.").
 * Only specific answers (a date, amount, count, option...) or a bare "no" are taken this way.
 */
function replyCandidates(
  node: TreeNode,
  messages: Message[],
  clientSentences: Sentence[],
  now: Date,
  order: DateOrder,
): Candidate[] {
  const re = askRegex(node);
  const out: Candidate[] = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role !== "me") continue;
    const asks = sentencesOf([m]).some((s) => {
      if (!looksLikeQuestion(s.text)) return false;
      re.lastIndex = 0;
      return re.test(s.text);
    });
    if (!asks) continue;
    const next = messages.slice(i + 1).find((x) => x.role !== "me");
    if (!next) continue;
    for (const s of clientSentences.filter((x) => x.messageId === next.id)) {
      const ref = s.timestamp ? new Date(s.timestamp.slice(0, 10) + "T00:00:00Z") : now;
      if (BARE_NO.test(s.text.trim())) {
        out.push({ sentence: s, matchStart: 0, matchEnd: s.text.length, negated: true, question: false, specific: { ok: false } });
        continue;
      }
      if (BARE_YES.test(s.text.trim())) {
        // said yes, but a bare yes is not a specific answer: it stays Unclear and gets asked again
        out.push({ sentence: s, matchStart: 0, matchEnd: s.text.length, negated: false, question: false, specific: { ok: false } });
        continue;
      }
      if (node.specific === "mention" || node.specific === "owner" || node.specific === "look") continue;
      const spec = isSpecific(node.specific, node, s.text, ref, order);
      if (spec.ok) out.push({ sentence: s, matchStart: 0, matchEnd: s.text.length, negated: false, question: false, specific: spec });
    }
  }
  return out;
}

const SETTLED: NodeState[] = ["confirmed", "ruled_out"];

export function computeReadiness(nodes: NodeResult[]): Readiness {
  const components: ComponentStatus[] = COMPONENTS.map((name, i) => {
    const id = i + 1;
    const blocking = nodes.filter((n) => n.component === id && n.blocks);
    const blockers = blocking.filter((n) => !SETTLED.includes(n.state)).map((n) => n.id);
    return { id, name, settled: blocking.length > 0 && blockers.length === 0, blockers };
  });
  return { settled: components.filter((c) => c.settled).length, total: COMPONENTS.length, components };
}

/** Is a client voice. Unmapped speakers count as the client (the app asks the user to map them). */
const isClientVoice = (m: Message) => m.role !== "me";

export function evaluate(messages: Message[], opts: EvalOptions = {}): Evaluation {
  const now = opts.now ?? new Date();
  const order = opts.dateOrder ?? "DMY";
  const clientMessages = messages.filter(isClientVoice);
  const joined = clientMessages.map((m) => m.text).join("\n");
  const projectType: ProjectType = opts.projectType && opts.projectType !== "auto" ? opts.projectType : detectProjectType(joined);
  const treeNodes = opts.nodes ?? nodesFor(projectType);
  const sentences = sentencesOf(clientMessages);

  const cands = new Map<string, Candidate[]>();
  for (const n of treeNodes) {
    const keyword = candidatesFor(n, sentences, now, order);
    const have = new Set(keyword.map((c) => c.sentence.start));
    const viaReply = replyCandidates(n, messages, sentences, now, order).filter((c) => !have.has(c.sentence.start));
    cands.set(n.id, [...keyword, ...viaReply].sort((a, b) => a.sentence.order - b.sentence.order));
  }

  // A child that was mentioned implies its parent was mentioned (the child's sentence is the parent's evidence).
  for (const n of treeNodes) {
    if (!n.parent) continue;
    const mine = cands.get(n.id) ?? [];
    const parent = treeNodes.find((p) => p.id === n.parent);
    if (!parent || mine.length === 0) continue;
    const parentCands = cands.get(parent.id) ?? [];
    if (parentCands.length > 0) continue;
    const last = mine[mine.length - 1];
    const ref = last.sentence.timestamp ? new Date(last.sentence.timestamp.slice(0, 10) + "T00:00:00Z") : now;
    cands.set(parent.id, [
      { ...last, implicit: true, specific: isSpecific(parent.specific, parent, last.sentence.text, ref, order) },
    ]);
  }

  const byId: Record<string, NodeResult> = {};
  const results: NodeResult[] = [];

  const resolve = (n: TreeNode): NodeResult => {
    if (byId[n.id]) return byId[n.id];
    let list = cands.get(n.id) ?? [];
    if (n.aggregate) list = list.filter((c) => !c.negated);
    const base: NodeResult = {
      id: n.id, label: n.label, component: n.component, topic: n.topic, blocks: n.blocks, parent: n.parent,
      state: "missing", evidences: list.map((c) => toEvidence(c.sentence)), vagueHits: [], ask: n.ask,
    };
    byId[n.id] = base;

    // 1. Was it mentioned?
    if (list.length === 0) {
      const parent = n.parent ? treeNodes.find((p) => p.id === n.parent) : undefined;
      if (parent) {
        const pr = resolve(parent);
        if (pr.state === "ruled_out") {
          base.state = "ruled_out";
          base.evidence = pr.evidence;
          base.note = `Ruled out because "${pr.label}" is ruled out.`;
        }
      }
      return base;
    }

    const latest = list[list.length - 1];
    // 2. Was it ruled out? The latest sentence about it decides.
    if (latest.negated) {
      base.state = "ruled_out";
      base.evidence = toEvidence(latest.sentence);
      base.note = "Client ruled this out.";
      return base;
    }

    // 3 + 4. A quote exists (always, for rules). Is the answer specific? Prefer the latest specific, non-question sentence.
    const specific = [...list].reverse().find((c) => !c.negated && !c.question && c.specific.ok);
    const chosen = specific ?? latest;
    base.evidence = toEvidence(chosen.sentence);
    base.vagueHits = findVague(chosen.sentence.text).map((h) => ({
      ...h, start: chosen.sentence.start + h.start, end: chosen.sentence.start + h.end,
    }));
    if (!specific) {
      base.state = "unclear";
      base.note = latest.question ? "Asked as a question, not decided yet." : "Mentioned, but no specific answer yet.";
      return base;
    }
    base.value = specific.specific.value;

    // 5. Is the parent settled?
    const parent = n.parent ? treeNodes.find((p) => p.id === n.parent) : undefined;
    if (parent) {
      const pr = resolve(parent);
      if (!SETTLED.includes(pr.state)) {
        base.state = "unclear";
        base.note = `Waiting on "${pr.label}".`;
        return base;
      }
    }
    base.state = "confirmed";
    return base;
  };

  for (const n of treeNodes) results.push(resolve(n));
  return { projectType, nodes: results, byId, readiness: computeReadiness(results) };
}

/** Blocking nodes first, then the rest, for the AI step and the question list. */
export function unresolvedNodeIds(ev: Evaluation): string[] {
  const open = ev.nodes.filter((n) => n.state === "missing" || n.state === "unclear");
  return [...open.filter((n) => n.blocks), ...open.filter((n) => !n.blocks)].map((n) => n.id);
}
