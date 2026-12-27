import assert from "node:assert/strict";
import { test } from "node:test";
import { getAiPrefs, setAiPrefs, switchOwnProvider, updateOwnField } from "@/lib/ai/prefs";
import { deleteAllData } from "@/lib/deleteAll";
import { getPrefs, setPrefs } from "@/lib/prefs";
import { createProject, readProjects } from "@/lib/projects";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

test("deletes the projects, every provider's AI key and the saved AI answers, but keeps your rates", () => {
  createProject({ name: "Bakery", clientName: "Rohan", contact: "", projectType: "informational", roles: {}, paste: { text: "We need 5 pages." } });
  setAiPrefs({ mode: "own", own: updateOwnField(getAiPrefs().own, { key: "groq-secret" }) });
  setAiPrefs({ own: updateOwnField(switchOwnProvider(getAiPrefs().own, "anthropic"), { key: "claude-secret" }) });
  saved.set("briefready.ai.cache.v1", '{"h":{"output":"client words"}}');
  setPrefs({ myName: "Priya" });
  assert.match([...saved.values()].join(), /groq-secret[\s\S]*claude-secret|claude-secret[\s\S]*groq-secret/);

  deleteAllData();

  assert.doesNotMatch([...saved.values()].join(), /secret|client words|Rohan/);
  assert.deepEqual(readProjects(), []);
  assert.equal(getAiPrefs().own.key, "");
  assert.notEqual(getAiPrefs().mode, "own"); // that mode cannot work without a key
  assert.equal(getPrefs().myName, "Priya");
});
