import { clean, needsRoleMapping, type Role, type SourceType } from "@/lib/engine";

/**
 * The people "Which one is you?" asks about; empty when it need not ask. It goes by what the project already
 * knew, never by what is being picked, so the question stays open and a misclick can be put right.
 */
export function speakersToAsk(text: string, sourceType: SourceType, known: Record<string, Role>): string[] {
  const read = clean(text, { sourceType, roles: known });
  return needsRoleMapping(read) ? read.speakers : [];
}

/** The roles to remember: the picker shows everyone else as "The client", so that is what is saved. */
export function rolesFromPick(speakers: string[], picked: Record<string, Role>): Record<string, Role> {
  if (Object.keys(picked).length === 0) return {};
  return Object.fromEntries(speakers.map((s) => [s, picked[s] ?? "client"]));
}
