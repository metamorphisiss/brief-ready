import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeOwnPrefs, OWN_DEFAULT_MODELS, switchOwnProvider, updateOwnField } from "./ownConfig.ts";

const base = {
  provider: "groq",
  key: "gsk_secret",
  model: OWN_DEFAULT_MODELS.groq,
  baseUrl: "",
};

test("switching provider never carries over the old key or baseUrl", () => {
  const initial = normalizeOwnPrefs(base, base);
  const after = switchOwnProvider(initial, "openrouter");
  assert.equal(after.provider, "openrouter");
  assert.equal(after.key, "");
  assert.equal(after.baseUrl, "");
  assert.equal(after.model, OWN_DEFAULT_MODELS.openrouter);
});

test("switching back restores the previous provider's key, model, and baseUrl", () => {
  let own = normalizeOwnPrefs(base, base);
  own = switchOwnProvider(own, "custom");
  own = updateOwnField(own, { key: "custom_key", model: "my-model", baseUrl: "https://api.example.com/v1" });

  own = switchOwnProvider(own, "anthropic");
  assert.equal(own.key, "");
  assert.equal(own.baseUrl, "");
  assert.equal(own.model, OWN_DEFAULT_MODELS.anthropic);

  own = switchOwnProvider(own, "groq");
  assert.equal(own.key, "gsk_secret");
  assert.equal(own.model, OWN_DEFAULT_MODELS.groq);
  assert.equal(own.baseUrl, "");

  own = switchOwnProvider(own, "custom");
  assert.equal(own.key, "custom_key");
  assert.equal(own.model, "my-model");
  assert.equal(own.baseUrl, "https://api.example.com/v1");
});

test("legacy prefs without saved map attach existing key only to active provider", () => {
  const normalized = normalizeOwnPrefs({ provider: "gemini", key: "gm_key", model: "gemini-2.5-flash" }, base);
  assert.equal(normalized.provider, "gemini");
  assert.equal(normalized.key, "gm_key");
  const switched = switchOwnProvider(normalized, "groq");
  assert.equal(switched.key, "");
  assert.equal(switchOwnProvider(switched, "gemini").key, "gm_key");
});

test("switching to the same provider is a no-op", () => {
  const own = normalizeOwnPrefs(base, base);
  assert.equal(switchOwnProvider(own, "groq"), own);
});
