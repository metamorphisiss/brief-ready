import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { demoAccount } from "@/lib/demoAccount";
import { getSupabaseEnv } from "@/lib/supabase/env";

export const metadata = { title: "Log in · BriefReady" };

export default async function LoginPage(props: PageProps<"/login">) {
  const sp = await props.searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const notice =
    error === "config"
      ? "Sign-in is not set up yet. Add the Supabase keys to apps/web/.env.local."
      : error === "auth"
        ? "That sign-in did not complete. Please try again."
        : undefined;

  return (
    <AuthShell>
      <AuthForm mode="login" next={next} notice={notice} demo={getSupabaseEnv() ? demoAccount() : null} />
    </AuthShell>
  );
}
