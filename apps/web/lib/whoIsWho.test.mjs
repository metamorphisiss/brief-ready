import assert from "node:assert/strict";
import { test } from "node:test";
import { rolesFromPick, speakersToAsk } from "./whoIsWho.ts";

const chat = "[10/12/25, 9:14 am] Rohan: I need a site with a menu\n[10/12/25, 9:16 am] Priya: What budget do you have?";

test("asks about everyone in a chat when nobody is known", () => {
  assert.deepEqual(speakersToAsk(chat, "whatsapp", {}), ["Rohan", "Priya"]);
});
test("does not ask again once the project knows who is who", () => {
  assert.deepEqual(speakersToAsk(chat, "whatsapp", { Priya: "me" }), []);
});
test("does not ask about a plain message", () => {
  assert.deepEqual(speakersToAsk("I need a site", "plain", {}), []);
});
test("saves what the picker shows: anyone not picked is the client", () => {
  assert.deepEqual(rolesFromPick(["Rohan", "Priya"], { Priya: "me" }), { Rohan: "client", Priya: "me" });
});
test("a corrected misclick keeps only the last choice", () => {
  assert.deepEqual(rolesFromPick(["Rohan", "Priya"], { Rohan: "client", Priya: "me" }), { Rohan: "client", Priya: "me" });
});
test("saves nothing when nobody was picked, so the next paste asks again", () => {
  assert.deepEqual(rolesFromPick(["Rohan", "Priya"], {}), {});
});
