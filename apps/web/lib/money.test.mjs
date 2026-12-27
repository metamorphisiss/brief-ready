import assert from "node:assert/strict";
import { test } from "node:test";
import { inrShort } from "@/lib/money";

test("short amounts use k, L and Cr, and never round up", () => {
  const cases = [[0, "₹0"], [900, "₹900"], [1000, "₹1k"], [45500, "₹45.5k"], [38250, "₹38.2k"], [99999, "₹99.9k"], [120000, "₹1.2L"], [15000000, "₹1.5Cr"], [4100, "₹4.1k"]];
  for (const [n, want] of cases) assert.equal(inrShort(n), want);
});
