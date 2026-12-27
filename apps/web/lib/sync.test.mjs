import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createProject, deleteEverything, deleteProject, isStorageFull, readProjects, setStage } from "@/lib/projects";
import { connectSync, disconnectSync, syncNow, syncStatus } from "@/lib/sync";

const saved = new Map();
let quotaFull = false;
globalThis.localStorage = {
  getItem: (k) => saved.get(k) ?? null,
  setItem: (k, v) => {
    if (quotaFull) throw new Error("QuotaExceededError");
    saved.set(k, v);
  },
  removeItem: (k) => void saved.delete(k),
};

afterEach(() => {
  quotaFull = false;
  disconnectSync();
  deleteEverything();
  saved.clear();
});

test("edits still sync and are not overwritten by stale server data when localStorage is full", async () => {
  const project = createProject({
    name: "Bakery",
    clientName: "Rohan",
    contact: "",
    projectType: "informational",
    roles: {},
    paste: { text: "Need a site." },
  });
  const serverCopy = structuredClone(project);
  const savedToRemote = [];
  const remote = {
    list: async () => [{ id: serverCopy.id, data: structuredClone(serverCopy) }],
    save: async (id, data) => {
      savedToRemote.push({ id, stage: data?.stage ?? null });
    },
  };

  connectSync(remote);
  await syncNow();
  assert.equal(syncStatus(), "saved");
  savedToRemote.length = 0;

  // Simulate full browser storage before the user edits the project.
  quotaFull = true;
  setStage(project.id, "active");
  await syncNow();

  assert.equal(readProjects().find((p) => p.id === project.id)?.stage, "active");
  assert.deepEqual(savedToRemote, [{ id: project.id, stage: "active" }]);
  assert.equal(syncStatus(), "saved");
});

test("deletions still sync and are not resurrected by the server when localStorage is full", async () => {
  const project = createProject({
    name: "Cafe",
    clientName: "Asha",
    contact: "",
    projectType: "informational",
    roles: {},
    paste: { text: "Need a site." },
  });
  const serverCopy = structuredClone(project);
  const savedToRemote = [];
  const remote = {
    list: async () => [{ id: serverCopy.id, data: structuredClone(serverCopy) }],
    save: async (id, data) => {
      savedToRemote.push({ id, data });
    },
  };

  connectSync(remote);
  await syncNow();
  savedToRemote.length = 0;

  quotaFull = true;
  deleteProject(project.id);
  await syncNow();

  assert.deepEqual(readProjects(), []);
  assert.deepEqual(savedToRemote, [{ id: project.id, data: null }]);
  assert.equal(syncStatus(), "saved");
});

test("full storage is reported until a save works again", () => {
  const { id } = createProject({ name: "Salon", clientName: "Meera", contact: "", projectType: "informational", roles: {}, paste: { text: "Need a site." } });
  assert.equal(isStorageFull(), false);
  quotaFull = true;
  setStage(id, "active");
  assert.equal(isStorageFull(), true);
  quotaFull = false;
  setStage(id, "delivered");
  assert.equal(isStorageFull(), false);
});
