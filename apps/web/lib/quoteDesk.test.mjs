import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { setAccount } from "@/lib/account";
import { deleteAllData } from "@/lib/deleteAll";
import { draftProject } from "@/lib/quoteDraft";
import { clearQuoteDesk, readQuoteDesk, setQuoteDesk } from "@/lib/quoteDesk";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };
/** What a reload does: memory is gone, only storage is left. Switching account drops the copy in memory. */
const reload = () => {
  setAccount("someone-else");
  readQuoteDesk();
  setAccount("me");
};
const EMPTY = { text: "", client: "", draft: null };

beforeEach(() => {
  saved.clear();
  setAccount("me");
  clearQuoteDesk();
});

test("the message and the priced quote survive a reload", () => {
  const draft = draftProject({ name: "", clientName: "Rohan", projectType: "informational", roles: {}, text: "We need 5 pages." });
  setQuoteDesk({ text: "We need 5 pages.", client: "Rohan", draft: { ...draft, quote: { pages: 4 } } });
  reload();
  assert.equal(readQuoteDesk().text, "We need 5 pages.");
  assert.equal(readQuoteDesk().draft.quote.pages, 4);
});
test("another account in this browser does not see it", () => {
  setQuoteDesk({ text: "Private" });
  setAccount("other");
  assert.deepEqual(readQuoteDesk(), EMPTY);
});
test("clearing it, or deleting everything, removes it for good", () => {
  for (const clear of [clearQuoteDesk, deleteAllData]) {
    setQuoteDesk({ text: "Old" });
    clear();
    reload();
    assert.deepEqual(readQuoteDesk(), EMPTY);
  }
});
test("a damaged copy opens as an empty page", () => {
  for (const bad of ["{oops", '{"draft":{}}']) {
    saved.set("briefready.quote.v1:me", bad);
    reload();
    assert.deepEqual(readQuoteDesk(), EMPTY);
  }
});
