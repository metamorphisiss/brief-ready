import { redirect } from "next/navigation";
import { HomeView } from "@/components/home/HomeView";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Home · BriefReady" };

export default async function HomePage() {
  const supabase = await createClient();
  const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  // a new account is asked for its rates and AI choice first
  if (data.user?.user_metadata?.needs_setup) redirect("/welcome");
  return <HomeView />;
}
