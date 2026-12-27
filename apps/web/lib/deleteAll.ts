import { clearAiCache } from "@/lib/ai/client";
import { resetAiPrefs } from "@/lib/ai/prefs";
import { clearQuoteDesk } from "@/lib/quoteDesk";
import { closeProjectLinks, deleteEverything, readProjects } from "@/lib/projects";

/** Settings → Delete everything: the projects, the AI keys and the saved AI answers. Your rates and name stay. */
export function deleteAllData() {
  deleteEverything();
  resetAiPrefs();
  clearAiCache();
  clearQuoteDesk();
}

/**
 * Turns off and empties every client link and handover page on the server before wiping projects and keys.
 * Refuses to delete if any link could not be confirmed off, unless `force` is true.
 */
export async function deleteAllDataWithLinks(options?: { force?: boolean }): Promise<{ deleted: boolean; failed: number; closed: number }> {
  const res = await closeProjectLinks(readProjects());
  if (res.failed > 0 && !options?.force) return { deleted: false, ...res };
  deleteAllData();
  return { deleted: true, ...res };
}
