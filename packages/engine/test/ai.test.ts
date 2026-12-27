import { describe, expect, it } from "vitest";
import {
  aiCheck, analyse, buildAiRequest, buildHttpRequest, cacheKeyInput, chainFromEnv, createRouterState, extractText, parseModelText, prepareAiCheck,
  routeAi, usageToday, PROVIDER_SCHEMA, type FetchLike, type FetchResponse, type Link, type ProviderOutput, type AiRequestText,
} from "../src";
import { nodesFor } from "../src/tree/data";

const NOW = new Date(Date.UTC(2025, 11, 13));
const ENV = {
  GROQ_API_KEY: "k-groq", OPENROUTER_API_KEY: "k-or", OPENROUTER_FREE_MODEL: "vendor/model:free",
  CLOUDFLARE_API_TOKEN: "k-cf", CLOUDFLARE_ACCOUNT_ID: "acct", GEMINI_API_KEY: "k-gem", GEMINI_MODEL: "flash-lite-test",
};
const chain = (extra: Record<string, string> = {}) => chainFromEnv({ ...ENV, ...extra });

// A client message the keyword rules do not understand, for a point that only needs to be named.
const mentionNode = (a: ReturnType<typeof analyse>) =>
  a.evaluation.nodes.find((n) => n.state === "missing" && nodesFor(a.evaluation.projectType).find((d) => d.id === n.id)?.specific === "mention" && n.blocks === false)!;

const TEXT = "Hi Priya, we run a small shop.\nPlease make the site feel friendly.\nCustomers should be able to leave reviews under each item.";
const a0 = analyse(TEXT, { now: NOW });
const target = mentionNode(a0);
const GOOD_QUOTE = "Customers should be able to leave reviews under each item.";

const out = (nodes: Partial<ProviderOutput["nodes"][number]>[]): ProviderOutput => ({
  nodes: nodes.map((n) => ({ nodeId: target.id, status: "specific", quote: GOOD_QUOTE, value: "", reason: "", ...n })),
});

// ---------- fake network ----------
type Handler = (url: string, body: string) => FetchResponse | Promise<FetchResponse>;
const res = (status: number, body: unknown, headers: Record<string, string> = {}): FetchResponse => ({
  status,
  headers: { get: (n) => headers[n.toLowerCase()] ?? null },
  text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
});
const chat = (o: unknown) => res(200, { choices: [{ message: { content: typeof o === "string" ? o : JSON.stringify(o) } }] });
const cf = (o: unknown) => res(200, { result: { response: typeof o === "string" ? o : JSON.stringify(o) } });
const gem = (o: unknown) => res(200, { candidates: [{ content: { parts: [{ text: typeof o === "string" ? o : JSON.stringify(o) }] } }] });

/** Routes a request to a handler by host (and model for the two Groq links). */
function net(handlers: { groq1?: Handler; groq2?: Handler; or?: Handler; cf?: Handler; gem?: Handler }, log: string[] = []): FetchLike {
  return async (url, init) => {
    const model = (JSON.parse(init.body).model as string | undefined) ?? "";
    let h: Handler | undefined;
    if (url.includes("groq.com")) h = model.endsWith("-20b") ? handlers.groq1 : handlers.groq2;
    else if (url.includes("openrouter")) h = handlers.or;
    else if (url.includes("cloudflare")) h = handlers.cf;
    else if (url.includes("googleapis")) h = handlers.gem;
    log.push(url.includes("groq.com") ? (model.endsWith("-20b") ? "groq1" : "groq2") : url.includes("openrouter") ? "or" : url.includes("cloudflare") ? "cf" : "gem");
    if (!h) throw new Error("unexpected call " + url);
    return h(url, init.body);
  };
}

const good = (o = out([{}])) => ({
  groq1: () => chat(o), groq2: () => chat(o), or: () => chat(o), cf: () => cf(o), gem: () => gem(o),
});
const routeWith = (fetch: FetchLike, links: Link[] = chain(), extra: { allowTraining?: boolean; timeoutMs?: number; state?: ReturnType<typeof createRouterState> } = {}) =>
  (request: AiRequestText) => routeAi({ links, fetch, request, state: extra.state ?? createRouterState(), allowTraining: extra.allowTraining, timeoutMs: extra.timeoutMs });
const run = (route: ReturnType<typeof routeWith>, a = a0) => aiCheck(a, { ref: NOW }, route);

describe("the target point exists for these tests", () => {
  it("is a missing, optional point that only needs to be named", () => expect(target).toBeTruthy());
});

describe("happy path and the validator gate", () => {
  it("a verified quote upgrades the point and marks it as found by AI", async () => {
    const r = await run(routeWith(net(good())));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.provider.id).toBe("groq_primary");
    expect(r.evaluation.byId[target.id].state).toBe("confirmed");
    expect(r.evaluation.byId[target.id].fromAi).toBe(true);
    expect(r.evaluation.byId[target.id].evidence!.quote).toBe(GOOD_QUOTE);
    expect(r.changed).toContain(target.id);
  });
  it("a fabricated quote is rejected: the point ends Unclear, never Confirmed", async () => {
    const r = await run(routeWith(net(good(out([{ quote: "Customers can write reviews and rate every product" }])))));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.evaluation.byId[target.id].state).toBe("unclear");
    expect(r.evaluation.byId[target.id].note).toBe("quote not found");
    expect(r.notes.some((n) => n.kind === "quote_not_found")).toBe(true);
  });
  it("a quote from the freelancer's own words is rejected", async () => {
    const mine = analyse("[13/12/2025, 10:15:30] Priya: We will add reviews under each item.\n[13/12/2025, 10:16:02] Rohan: Make it friendly.", { now: NOW, roles: { Priya: "me", Rohan: "client" } });
    const t = mentionNode(mine);
    const r = await aiCheck(mine, { ref: NOW }, routeWith(net(good({ nodes: [{ nodeId: t.id, status: "specific", quote: "We will add reviews under each item.", value: "", reason: "" }] }))));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.evaluation.byId[t.id].state).not.toBe("confirmed");
    expect(r.notes.some((n) => n.kind === "not_from_client")).toBe(true);
  });
  it("'ruled_out' without a negation in the quote is not accepted", async () => {
    const r = await run(routeWith(net(good(out([{ status: "ruled_out" }])))));
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.evaluation.byId[target.id].state).not.toBe("ruled_out");
  });
  it("the AI cannot change a point the rules already settled", async () => {
    const settled = analyse("Please no blog. Customers should be able to leave reviews.", { now: NOW });
    const blog = settled.evaluation.nodes.find((n) => n.state === "ruled_out")!;
    const r = await aiCheck(settled, { ref: NOW }, routeWith(net(good({ nodes: [{ nodeId: blog.id, status: "specific", quote: "Please no blog.", value: "", reason: "" }] }))));
    if (r.status !== "ok") return;
    expect(r.evaluation.byId[blog.id].state).toBe("ruled_out");
  });
  it("unknown point ids and not_mentioned entries are ignored", async () => {
    const r = await run(routeWith(net(good({ nodes: [{ nodeId: "made.up", status: "specific", quote: GOOD_QUOTE, value: "", reason: "" }, { nodeId: target.id, status: "not_mentioned", quote: "", value: "", reason: "" }] }))));
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.evaluation.byId[target.id].state).toBe("missing");
  });
});

describe("failure behaviour (every case falls back and never throws)", () => {
  it("no keys at all → unavailable, rules result untouched", async () => {
    const r = await run(routeWith(net({}), chainFromEnv({})));
    expect(r.status).toBe("unavailable");
    expect(r.evaluation).toBe(a0.evaluation);
    if (r.status === "unavailable") expect(r.reason).toBe("no_links");
  });
  it("429 → next link; the circuit then stays open so the next request skips the link without calling it", async () => {
    const log: string[] = [];
    const state = createRouterState();
    const h = { ...good(), groq1: () => res(429, "slow down") };
    const route = routeWith(net(h, log), chain(), { state });
    const r1 = await run(route);
    expect(r1.status === "ok" && r1.provider.id).toBe("groq_secondary");
    log.length = 0;
    const r2 = await run(route);
    expect(log).not.toContain("groq1");
    expect(r2.status === "ok" && r2.attempts[0].outcome).toBe("skipped_circuit");
  });
  it("honours Retry-After when the provider sends it", async () => {
    let t = 1_000_000;
    const state = createRouterState();
    const fetch = net({ ...good(), groq1: () => res(429, "", { "retry-after": "120" }) });
    const links = chain();
    const call = () => routeAi({ links, fetch, state, request: { system: "s", user: "u" }, now: () => t });
    await call();
    expect(state.circuits.get("groq_primary")!.until).toBe(t + 120_000);
    t += 119_000;
    expect((await call()).ok && (await call()).attempts[0]?.outcome).toBe("skipped_circuit");
  });
  it("401 → next link and a long circuit (bad key)", async () => {
    const state = createRouterState();
    const r = await run(routeWith(net({ ...good(), groq1: () => res(401, "nope") }), chain(), { state }));
    expect(r.status === "ok" && r.provider.id).toBe("groq_secondary");
    expect(state.circuits.get("groq_primary")!.until - Date.now()).toBeGreaterThan(30 * 60_000);
  });
  it("5xx → next link", async () => {
    const r = await run(routeWith(net({ ...good(), groq1: () => res(503, "down"), groq2: () => res(500, "down") })));
    expect(r.status === "ok" && r.provider.id).toBe("openrouter");
  });
  it("timeout → next link", async () => {
    const hang: Handler = () => new Promise<FetchResponse>(() => {});
    const r = await run(routeWith(net({ ...good(), groq1: hang }), chain(), { timeoutMs: 30 }));
    expect(r.status === "ok" && r.provider.id).toBe("groq_secondary");
    expect(r.status === "ok" && r.attempts[0].outcome).toBe("timeout");
  });
  it("network error → next link", async () => {
    const r = await run(routeWith(net({ ...good(), groq1: () => { throw new Error("ECONNRESET"); } })));
    expect(r.status === "ok" && r.attempts[0].outcome).toBe("network");
  });
  it("invalid JSON → one repair retry on the same link, which can succeed", async () => {
    const log: string[] = [];
    let n = 0;
    const r = await run(routeWith(net({ ...good(), groq1: () => (++n === 1 ? chat("Sure! Here you go: not json") : chat(out([{}]))) }, log)));
    expect(r.status === "ok" && r.provider.id).toBe("groq_primary");
    expect(log.filter((l) => l === "groq1").length).toBe(2);
  });
  it("invalid JSON twice → bad_output and the next link answers", async () => {
    const r = await run(routeWith(net({ ...good(), groq1: () => chat("nope") })));
    expect(r.status === "ok" && r.provider.id).toBe("groq_secondary");
    expect(r.status === "ok" && r.attempts[0].outcome).toBe("bad_output");
  });
  it("schema mismatch (wrong status value) is treated like bad output", async () => {
    const r = await run(routeWith(net({ ...good(), groq1: () => chat({ nodes: [{ nodeId: "x", status: "maybe", quote: "", value: "", reason: "" }] }) })));
    expect(r.status === "ok" && r.provider.id).toBe("groq_secondary");
  });
  it("JSON wrapped in a code fence is accepted", async () => {
    const r = await run(routeWith(net({ ...good(), groq1: () => chat("```json\n" + JSON.stringify(out([{}])) + "\n```") })));
    expect(r.status === "ok" && r.provider.id).toBe("groq_primary");
  });
  it("a provider that never has a key is skipped, not called", async () => {
    const log: string[] = [];
    const r = await run(routeWith(net(good(), log), chain({ GROQ_API_KEY: "" })));
    expect(log).not.toContain("groq1");
    expect(r.status === "ok" && r.provider.id).toBe("openrouter");
  });
  it("Gemini is skipped unless the user allows providers that may train on content", async () => {
    const only = chain().filter((l) => l.id === "gemini");
    const off = await run(routeWith(net(good()), only));
    expect(off.status).toBe("unavailable");
    expect(off.status === "unavailable" && off.attempts[0].outcome).toBe("skipped_training");
    const on = await run(routeWith(net(good()), only, { allowTraining: true }));
    expect(on.status === "ok" && on.provider.id).toBe("gemini");
  });
  it("a link whose daily cap is reached is skipped", async () => {
    const state = createRouterState();
    const links = chain({ AI_CAP_GROQ_PRIMARY: "2" });
    const route = routeWith(net(good()), links, { state });
    await run(route); await run(route);
    expect(usageToday(state, "groq_primary")).toBe(2);
    const r3 = await run(route);
    expect(r3.status === "ok" && r3.provider.id).toBe("groq_secondary");
    expect(r3.status === "ok" && r3.attempts[0].outcome).toBe("skipped_cap");
  });
  it("OpenRouter is off unless its model id ends in :free", async () => {
    const l = chainFromEnv({ ...ENV, OPENROUTER_FREE_MODEL: "vendor/paid-model" }).find((x) => x.id === "openrouter")!;
    expect(l.enabled).toBe(false);
  });
});

describe("killing each provider in turn still returns a result", () => {
  const ids = ["groq1", "groq2", "or", "cf", "gem"] as const;
  for (const dead of ids) {
    it(`${dead} down → another link answers`, async () => {
      const h = { ...good(), [dead]: () => res(503, "down") };
      const r = await run(routeWith(net(h), chain(), { allowTraining: true }));
      expect(r.status).toBe("ok");
    });
  }
  it("every provider down → the rules result, with an honest status, never an exception", async () => {
    const dead: Handler = () => res(503, "down");
    const r = await run(routeWith(net({ groq1: dead, groq2: dead, or: dead, cf: dead, gem: dead }), chain(), { allowTraining: true }));
    expect(r.status).toBe("unavailable");
    expect(r.evaluation).toBe(a0.evaluation);
    expect(r.status === "unavailable" && r.reason).toBe("all_failed");
  });
  it("a route function that throws is caught", async () => {
    const r = await aiCheck(a0, { ref: NOW }, async () => { throw new Error("boom"); });
    expect(r.status).toBe("unavailable");
  });
});

describe("privacy gate", () => {
  const priv = analyse(
    "Hi, I'm Rohan Mehta. Call me on 98765 43210 or rohan@rohansbakery.in. Budget is 45,000 rupees, live by 15 Jan 2026. Pay to UPI rohan@okhdfc. Customers should be able to leave reviews.",
    { now: NOW },
  );
  it("the request holds no name, phone, email, UPI id, amount or date", () => {
    const p = prepareAiCheck(priv, { clientName: "Rohan Mehta", ref: NOW });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const all = p.prepared.request.user + p.prepared.request.system;
    for (const secret of ["Rohan", "98765", "rohan@", "rohansbakery", "okhdfc", "45,000", "15 Jan"]) expect(all).not.toContain(secret);
    expect(all).toMatch(/\[AMOUNT_1\]/);
    expect(all).toMatch(/\[DATE_1\]/);
  });
  it("the same paste always gives the same cache input", () => {
    const x = prepareAiCheck(priv, { clientName: "Rohan Mehta", ref: NOW });
    const y = prepareAiCheck(priv, { clientName: "Rohan Mehta", ref: NOW });
    expect(x.ok && y.ok && x.prepared.cacheInput === y.prepared.cacheInput).toBe(true);
  });
  it("the same payload under different project types gives different cache inputs", () => {
    const payload = JSON.stringify({ messages: [{ id: "m1", role: "client", text: "Need a site." }], points: [] });
    expect(cacheKeyInput(payload, "informational")).not.toBe(cacheKeyInput(payload, "ecommerce"));
  });
  it("nothing to check when the rules already settled everything", () => {
    const empty = analyse("Hi", { now: NOW });
    const p = prepareAiCheck({ ...empty, clean: { ...empty.clean, messages: [] } }, {});
    expect(p.ok).toBe(false);
  });
  it("a quote that contains a mask token is restored to the real words before it is checked", async () => {
    const t = "We will pay 45,000 rupees for the shop site. Customers should be able to leave reviews.";
    const a = analyse(t, { now: NOW });
    const p = prepareAiCheck(a, { ref: NOW });
    if (!p.ok) throw new Error("not prepared");
    const masked = p.prepared.payload.messages[0].text;
    expect(masked).toContain("[AMOUNT_1]");
    const quote = masked.split(". ")[0] + ".";
    const node = mentionNode(a);
    const r = await aiCheck(a, { ref: NOW }, routeWith(net(good({ nodes: [{ nodeId: node.id, status: "specific", quote, value: "", reason: "" }] }))));
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.evaluation.byId[node.id].evidence!.quote).toBe("We will pay 45,000 rupees for the shop site.");
  });
});

describe("provider adapters", () => {
  const req: AiRequestText = { system: "SYS", user: "USER" };
  const links = chain();
  it("Groq: OpenAI-style chat with a strict JSON schema, bearer auth, temperature 0", () => {
    const h = buildHttpRequest(links[0], req);
    const b = JSON.parse(h.body);
    expect(h.url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(h.headers.Authorization).toBe("Bearer k-groq");
    expect(b.temperature).toBe(0);
    expect(b.response_format.json_schema.strict).toBe(true);
    expect(b.response_format.json_schema.schema).toEqual(PROVIDER_SCHEMA);
    expect(b.messages[0]).toEqual({ role: "system", content: "SYS" });
  });
  it("OpenRouter: no response_format (not confirmed for free models); the prompt asks for JSON", () => {
    const b = JSON.parse(buildHttpRequest(links.find((l) => l.id === "openrouter")!, req).body);
    expect(b.response_format).toBeUndefined();
    expect(b.model).toBe("vendor/model:free");
  });
  it("Cloudflare: account in the URL, bearer token", () => {
    const h = buildHttpRequest(links.find((l) => l.id === "cloudflare")!, req);
    expect(h.url).toBe("https://api.cloudflare.com/client/v4/accounts/acct/ai/run/@cf/openai/gpt-oss-120b");
    expect(h.headers.Authorization).toBe("Bearer k-cf");
  });
  it("Gemini: the key is in a header, never in the URL", () => {
    const h = buildHttpRequest(links.find((l) => l.id === "gemini")!, req);
    expect(h.url).not.toContain("k-gem");
    expect(h.headers["x-goog-api-key"]).toBe("k-gem");
  });
  it("Anthropic (own key only): version and browser-access headers, no temperature", () => {
    const h = buildHttpRequest({ id: "a", label: "Anthropic", kind: "anthropic", model: "claude-haiku-5-5", apiKey: "k", enabled: true, paid: true }, req);
    const b = JSON.parse(h.body);
    expect(h.headers["anthropic-version"]).toBe("2023-06-01");
    expect(h.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
    expect(b.system).toBe("SYS");
    expect("temperature" in b).toBe(false);
  });
  it("repair turns are appended after the original user message", () => {
    const b = JSON.parse(buildHttpRequest(links[0], req, [{ role: "assistant", content: "bad" }, { role: "user", content: "again" }]).body);
    expect(b.messages.map((m: { role: string }) => m.role)).toEqual(["system", "user", "assistant", "user"]);
  });
  it("extractText reads every provider's response shape", () => {
    const text = '{"nodes":[]}';
    expect(extractText(links[0], { choices: [{ message: { content: text } }] })).toBe(text);
    expect(extractText(links.find((l) => l.id === "cloudflare")!, { result: { response: text } })).toBe(text);
    expect(extractText(links.find((l) => l.id === "cloudflare")!, { result: { choices: [{ message: { content: text } }] } })).toBe(text);
    expect(extractText(links.find((l) => l.id === "gemini")!, { candidates: [{ content: { parts: [{ text }] } }] })).toBe(text);
    expect(extractText({ ...links[0], kind: "anthropic" }, { content: [{ type: "text", text }] })).toBe(text);
    expect(extractText(links[0], { nope: 1 })).toBeNull();
  });
  it("the request text is the unresolved points and masked messages only", () => {
    const p = prepareAiCheck(a0, { ref: NOW });
    if (!p.ok) throw new Error("x");
    expect(buildAiRequest(p.prepared.payload, "informational").user).toContain("<messages>");
  });
  it("parseModelText finds JSON inside prose", () => {
    expect(parseModelText('Here: {"nodes":[]} thanks').ok).toBe(true);
    expect(parseModelText("no json").ok).toBe(false);
  });
});

describe("regression: plain pastes are not blocked by their own speaker label", () => {
  it("'Pasted text', 'Notes' and 'Sender' never count as leaked names", () => {
    for (const sourceType of ["plain", "notes"] as const) {
      const a = analyse("Customers should be able to leave reviews.", { now: NOW, sourceType });
      expect(prepareAiCheck(a, { ref: NOW }).ok).toBe(true);
    }
  });
});
