import { clearAiCache } from "@/lib/ai/client";
import { resetAiPrefs } from "@/lib/ai/prefs";
import { deleteEverything } from "@/lib/projects";

/** Settings → Delete everything: the projects, the AI keys and the saved AI answers. Your rates and name stay. */
export function deleteAllData() {
  deleteEverything();
  resetAiPrefs();
  clearAiCache();
}
