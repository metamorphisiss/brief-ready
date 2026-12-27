import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "./safeNext.ts";

test("allows same-site relative paths with query and hash", () => {
  assert.equal(safeNext("/"), "/");
  assert.equal(safeNext("/home"), "/home");
  assert.equal(safeNext("/p/abc-123"), "/p/abc-123");
  assert.equal(safeNext("/quote?id=42&step=2#summary"), "/quote?id=42&step=2#summary");
});

test("falls back for missing or empty values", () => {
  assert.equal(safeNext(null), "/home");
  assert.equal(safeNext(undefined), "/home");
  assert.equal(safeNext(""), "/home");
  assert.equal(safeNext("", "/fallback"), "/fallback");
});

test("blocks external, protocol-relative, backslash, and control-char redirects", () => {
  const unsafe = [
    "/\\evil.com",
    "/\\\\evil.com",
    "/\\/evil.com",
    "/\\@evil.com",
    "//evil.com",
    "///evil.com",
    "https://evil.com",
    "http://localhost/home",
    "evil.com",
    "javascript:alert(1)",
    " /\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "/\t\\evil.com",
    "/\r\nLocation: https://evil.com",
    "/.//evil.com",
    "/foo/..//evil.com",
    "/foo\\bar",
    "/home\u0000",
    "/home\u007f",
  ];
  for (const input of unsafe) {
    assert.equal(safeNext(input), "/home", `expected ${JSON.stringify(input)} to fall back to /home`);
  }
});
