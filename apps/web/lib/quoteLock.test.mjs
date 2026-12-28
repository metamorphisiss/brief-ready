import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { DEFAULT_QUOTE_SETTINGS } from "@/lib/engine";
import { earningsFor } from "@/lib/earnings";
import { lockQuote, quoteFor } from "@/lib/money";
import { acceptQuote, createProject, deleteEverything, readProjects, reviseQuote, sendQuote } from "@/lib/projects";
import { draftProject, projectFromQuote } from "@/lib/quoteDraft";
import { analyseProject } from "@/lib/useAnalysis";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

const TEXT = "We need 5 pages with a contact form. The deadline is 20 January 2027.";
const SENT = new Date("2026-12-27T10:00:00");
const LATER = new Date("2027-01-15T10:00:00"); // inside the rush window
const RAISED = { ...DEFAULT_QUOTE_SETTINGS, hourlyRate: DEFAULT_QUOTE_SETTINGS.hourlyRate * 2 };

let id;
const project = () => readProjects().find((p) => p.id === id);
const analysis = () => analyseProject(project()).analysis;
const total = (settings, day) => quoteFor(project(), analysis(), settings, day).total;
const send = () => sendQuote(id, lockQuote(project(), analysis(), DEFAULT_QUOTE_SETTINGS, SENT));

beforeEach(() => {
  deleteEverything();
  id = createProject({ name: "Bakery", clientName: "Rohan", contact: "", projectType: "informational", roles: {}, paste: { text: TEXT } }).id;
});

test("before it is sent, a quote follows the rates and the deadline", () => {
  assert.equal(total(DEFAULT_QUOTE_SETTINGS, SENT), 13900);
  assert.equal(total(DEFAULT_QUOTE_SETTINGS, LATER), 17375);
});
test("a sent quote keeps its price when the deadline gets close or the rates change", () => {
  send();
  assert.equal(total(DEFAULT_QUOTE_SETTINGS, LATER), 13900);
  assert.equal(total(RAISED, LATER), 13900);
});
test("Home counts the price that was sent", () => {
  send();
  assert.equal(earningsFor(readProjects(), RAISED, LATER).waitingOnReplies, 13900);
});
test("accepting later records the price that was sent", () => {
  send();
  acceptQuote(id, lockQuote(project(), analysis(), RAISED, LATER), []);
  assert.equal(project().quote.acceptedTotal, 13900);
});
test("an accepted quote keeps its lines, so they still add up to the accepted total", () => {
  acceptQuote(id, lockQuote(project(), analysis(), DEFAULT_QUOTE_SETTINGS, SENT), []);
  assert.equal(total(RAISED, LATER), project().quote.acceptedTotal);
});
test("Revise quote unlocks the price and takes back 'sent'", () => {
  send();
  reviseQuote(id);
  assert.equal(project().quote.sentAt, undefined);
  assert.equal(total(DEFAULT_QUOTE_SETTINGS, LATER), 17375);
});
test("an accepted quote cannot be unlocked", () => {
  acceptQuote(id, lockQuote(project(), analysis(), DEFAULT_QUOTE_SETTINGS, SENT), []);
  reviseQuote(id);
  assert.equal(total(RAISED, LATER), 13900);
});
test("a quote the client agreed to before it was a project keeps its lines too", () => {
  const draft = draftProject({ name: "", clientName: "Rohan", projectType: "informational", roles: {}, text: TEXT });
  id = projectFromQuote(draft, lockQuote(draft, analyseProject(draft).analysis, DEFAULT_QUOTE_SETTINGS, SENT), []);
  assert.deepEqual([project().quote.acceptedTotal, total(RAISED, LATER)], [13900, 13900]);
});
