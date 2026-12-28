import { findAmounts } from "../rules/amounts";
import { findCounts } from "../rules/counts";
import { findDates } from "../rules/dates";
import { isNegated, isUndecided } from "../rules/negation";
import { clausesOf, sentencesOf, type Sentence } from "../rules/sentences";
import { findVague } from "../rules/vague";
import type { DateOrder, Evidence, Message, NodeState, VagueHit } from "../types";
import { nodesFor, type ProjectType } from "./data";
import { COMPONENTS, type SpecificRule, type TreeNode } from "./types";
import { LOOK_ANSWER } from "./words/look";
import { TERMS_ANSWER } from "./words/money";
import { SHOP_HINTS, SHOP_PHRASES } from "./words/project-type";
import { DOMAIN_ANSWER } from "./words/setup";
import { OWNER_ANSWER } from "./words/signoff";
import { all } from "./words/types";

export interface NodeResult {
  id: string;
  label: string;
  component: number;
  topic: TreeNode["topic"];
  blocks: boolean;
  aggregate?: boolean;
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
  /** Every mention could mean something else: never settled, and worth an AI read. */
  unsure?: boolean;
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
  const plural = /(?:^|[\s-])[a-z]{3,}$/i.test(k) ? "(?:s|es)?" : "";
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
      return { ok: TERMS_ANSWER.test(text) };
    case "look":
      return { ok: LOOK_ANSWER.test(text) };
    case "owner":
      return { ok: OWNER_ANSWER.test(text) };
    case "domain":
      return { ok: DOMAIN_ANSWER.test(text) };
  }
}

// ---------- project type ----------

export function detectProjectType(text: string): ProjectType {
  if (SHOP_PHRASES.test(text)) return "ecommerce";
  const cues = SHOP_HINTS.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(text));
  return cues.length >= 3 ? "ecommerce" : "informational";
}

// ---------- evaluation ----------

interface Candidate {
  sentence: Sentence;
  matchStart: number; // within the sentence
  matchEnd: number;
  negated: boolean;
  /** Asked, or not decided yet: never an answer. */
  question: boolean;
  undecided?: boolean;
  specific: SpecificResult;
  /** Set when a child's sentence stands in as its parent's evidence: the child that was mentioned. */
  by?: TreeNode;
  /** Only doubtful words matched, in a sentence that does not clearly mean the website. */
  unsure?: boolean;
}

/** Each thing the client said about a point: every mention for a list such as "what the site must do". */
export function saidList(n: NodeResult): string[] {
  const one = n.evidence?.quote ?? "";
  if (!n.aggregate || n.component > 2) return one ? [one] : [];
  const all = [...new Set(n.evidences.map((e) => e.quote).filter((q) => !q.endsWith("?")))];
  return all.length ? all : one ? [one] : [];
}

export const saidWords = (n: NodeResult): string => saidList(n).join("; ");

/** Sentences that raise a conditional point without answering it. */
function impliedCandidates(node: TreeNode, sentences: Sentence[]): Candidate[] {
  const implied = node.impliedBy;
  if (!implied) return [];
  // same matching and negation rules as keywords, but never an answer
  const found = candidatesFor({ ...node, keywords: implied.words, patterns: implied.patterns, loose: implied.loose }, sentences, new Date(0), "DMY");
  return found.filter((c) => !c.negated && !c.unsure).map((c) => ({ ...c, specific: { ok: false } }));
}

function toEvidence(s: Sentence): Evidence {
  return { quote: s.text, messageId: s.messageId, start: s.start, end: s.end };
}

const refDate = (s: Sentence, now: Date) => (s.timestamp ? new Date(s.timestamp.slice(0, 10) + "T00:00:00Z") : now);

/** A neighbouring clause that puts a condition on this one. */
const CONDITION_BEFORE = /^(?:and |but |so )?(?:if|unless|only if|when|once)\b/i;
const CONDITION_AFTER = /^(?:and |but |so )?(?:if|unless|only if|except|but|though|although|maybe|not sure|not yet|later)\b/i;

/**
 * People often type a whole request as one comma-separated sentence. Quote only the clauses that
 * mention this point, unless cutting the rest would change what they say.
 */
function focus(node: TreeNode, c: Candidate, now: Date, order: DateOrder): Sentence {
  const s = c.sentence;
  // "Pages: Home, Menu, Contact" is one list under one heading
  if (c.negated || c.question || /:\s/.test(s.text)) return s;
  const clauses = clausesOf(s.text);
  const by = c.by ?? node;
  // an implied point is mentioned through the words that imply it
  const re = nodeRegex(by.impliedBy ? { ...by, ...all({ words: by.keywords, patterns: by.patterns }, by.impliedBy) } : by);
  const text = (i: number) => (clauses[i] ? s.text.slice(clauses[i].start, clauses[i].end) : "");
  const hits = clauses.map((_, i) => i).filter((i) => {
    re.lastIndex = 0;
    // "home" alone is too common to detect pages by, but beside other page names it is one
    return re.test(text(i)) || (node.id === "pages.list" && /\bhome$/i.test(text(i)));
  });
  if (hits.length === 0) return s;
  const first = hits[0];
  const last = hits[hits.length - 1];
  if (CONDITION_BEFORE.test(text(first - 1)) || CONDITION_AFTER.test(text(last + 1))) return s;
  const from = clauses[first].start;
  const part = s.text.slice(from, clauses[last].end);
  const spec = isSpecific(node.specific, node, part, refDate(s, now), order);
  // the answer (a date, an amount, a choice) sits outside these clauses: keep the sentence
  if (spec.ok !== c.specific.ok || spec.value !== c.specific.value) return s;
  return { ...s, text: part, start: s.start + from, end: s.start + from + part.length };
}

export const UNSURE_NOTE = "Not sure this is about the website. Let the AI read it, or check it yourself.";

function doubtful(node: TreeNode, found: string, sentence: string): boolean {
  return (node.loose ?? []).some((l) => new RegExp(`^(?:${l.words})$`, "i").test(found.replace(/\s+/g, " ")) && !l.when(sentence));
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
    const unsure = matches.every((x) => doubtful(node, s.text.slice(x.start, x.end), s.text));
    const undecided = !negated && matches.every((x) => isUndecided(s.text, x.start));
    const question = undecided || s.text.trim().endsWith("?");
    const ref = refDate(s, now);
    out.push({
      sentence: s,
      matchStart: matches[0].start,
      matchEnd: matches[0].end,
      negated,
      question,
      undecided,
      unsure,
      specific: isSpecific(node.specific, node, s.text, ref, order),
    });
  }
  return out;
}

/** The quote asks for this: not turned down, not a question, not undecided, and not a word that may mean something else. */
export function mentionsPlainly(node: TreeNode, quote: string): boolean {
  const s: Sentence = { text: quote, role: "client", messageId: "", start: 0, end: quote.length, order: 0 };
  return candidatesFor(node, [s], new Date(0), "DMY").some((c) => !c.negated && !c.question && !c.unsure);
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
    const said = [...keyword, ...viaReply];
    // a method the client did name always beats the sentence that only implied the question
    cands.set(n.id, (said.length > 0 ? said : impliedCandidates(n, sentences)).sort((a, b) => a.sentence.order - b.sentence.order));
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
    cands.set(parent.id, [
      { ...last, by: n, specific: isSpecific(parent.specific, parent, last.sentence.text, refDate(last.sentence, now), order) },
    ]);
  }

  const byId: Record<string, NodeResult> = {};
  const results: NodeResult[] = [];

  const resolve = (n: TreeNode): NodeResult => {
    if (byId[n.id]) return byId[n.id];
    let list = cands.get(n.id) ?? [];
    // one plain mention outweighs any number of doubtful ones
    const sure = list.filter((c) => !c.unsure);
    const unsure = sure.length === 0 && list.length > 0;
    if (!unsure) list = sure;
    if (n.aggregate) {
      list = list.filter((c) => !c.negated);
      // a list of what the client wants leaves out what they are still unsure of, unless that is all there is
      if (list.some((c) => !c.undecided)) list = list.filter((c) => !c.undecided);
    }
    const base: NodeResult = {
      id: n.id, label: n.label, component: n.component, topic: n.topic, blocks: n.blocks, parent: n.parent, aggregate: n.aggregate,
      state: "missing", evidences: list.map((c) => toEvidence(focus(n, c, now, order))), vagueHits: [], ask: n.ask,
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

    // a doubtful mention is shown with its quote but never settled
    if (unsure) {
      base.unsure = true;
      base.state = "unclear";
      base.evidence = toEvidence(focus(n, latest, now, order));
      base.note = UNSURE_NOTE;
      return base;
    }

    // 3 + 4. A quote exists (always, for rules). Is the answer specific? Prefer the latest specific, non-question sentence.
    const specific = [...list].reverse().find((c) => !c.negated && !c.question && c.specific.ok);
    const chosen = specific ?? latest;
    const quoted = focus(n, chosen, now, order);
    base.evidence = toEvidence(quoted);
    base.vagueHits = findVague(quoted.text).map((h) => ({
      ...h, start: quoted.start + h.start, end: quoted.start + h.end,
    }));
    if (!specific) {
      base.state = "unclear";
      base.note = latest.undecided ? "The client has not decided yet." : latest.question ? "Asked as a question, not decided yet." : "Mentioned, but no specific answer yet.";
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

  for (const n of treeNodes) {
    if (n.conditional && !cands.get(n.id)?.length) continue;
    results.push(resolve(n));
  }
  return { projectType, nodes: results, byId, readiness: computeReadiness(results) };
}

/** Blocking nodes first, then the rest, for the AI step and the question list. */
export function unresolvedNodeIds(ev: Evaluation): string[] {
  const open = ev.nodes.filter((n) => n.state === "missing" || n.state === "unclear");
  return [...open.filter((n) => n.blocks), ...open.filter((n) => !n.blocks)].map((n) => n.id);
}
