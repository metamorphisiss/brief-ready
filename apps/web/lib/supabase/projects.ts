import type { Project } from "@/lib/projects";
import type { Remote } from "@/lib/sync";
import { createClient } from "./client";

const limit = () => AbortSignal.timeout(10_000);

/** The account's copy of the projects (table from supabase/migrations/0005_projects.sql). */
export function projectsRemote(userId: string): Remote | null {
  const supabase = createClient();
  if (!supabase) return null;
  return {
    async list() {
      const { data, error } = await supabase.from("projects").select("id, data").eq("user_id", userId).abortSignal(limit());
      if (error) throw error;
      return data as { id: string; data: Project | null }[];
    },
    async save(id, project) {
      const row = { user_id: userId, id, data: project, updated_at: new Date().toISOString() };
      const { error } = await supabase.from("projects").upsert(row, { onConflict: "user_id,id" }).abortSignal(limit());
      if (error) throw error;
    },
  };
}
