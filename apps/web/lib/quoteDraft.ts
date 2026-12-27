import type { Milestone, ProjectType, Role, SourceType } from "@/lib/engine";
import { acceptQuote, createProject, newId, setQuote, type LockedQuote, type Project } from "@/lib/projects";

/** A quote being worked out. Shaped like a project so it is priced the same way, but saved nowhere. */
export function draftProject(input: {
  name: string;
  clientName: string;
  projectType: ProjectType;
  roles: Record<string, Role>;
  text: string;
  sourceType?: SourceType;
  restore?: number[];
}): Project {
  const now = new Date().toISOString();
  return {
    id: "draft",
    name: input.name,
    clientName: input.clientName,
    contact: "",
    projectType: input.projectType,
    stage: "quote",
    createdAt: now,
    roles: input.roles,
    pastes: [{ id: newId(), at: now, text: input.text, sourceType: input.sourceType, restore: input.restore }],
    overrides: {},
  };
}

/** The client agreed: it becomes an Active project with that quote and its payment plan. Returns the new id. */
export function projectFromQuote(draft: Project, locked: LockedQuote, plan: Milestone[]): string {
  const [paste] = draft.pastes;
  const project = createProject({
    name: draft.name || (draft.clientName ? `${draft.clientName}'s project` : "Untitled project"),
    clientName: draft.clientName,
    contact: draft.contact,
    projectType: draft.projectType,
    roles: draft.roles,
    paste: { text: paste.text, sourceType: paste.sourceType, restore: paste.restore },
  });
  if (draft.quote) setQuote(project.id, draft.quote);
  acceptQuote(project.id, locked, plan);
  return project.id;
}
