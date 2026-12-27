import { AccountScope } from "@/components/AccountScope";
import { Rail } from "@/components/shell/Rail";
import { SyncNotice } from "@/components/SyncNotice";
import { TopBar } from "@/components/shell/TopBar";
import { ToastProvider } from "@/components/ui/Toast";
import { isDemoAccount } from "@/lib/demoAccount";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  const me = user
    ? {
        email: user.email ?? "",
        name: typeof user.user_metadata?.name === "string" ? user.user_metadata.name : undefined,
      }
    : null;

  const shared = isDemoAccount(user?.email);

  return (
    <AccountScope id={user?.id ?? null} shared={shared}>
      <ToastProvider>
        <Rail />
        <div className="min-h-dvh overflow-x-clip pb-[5.25rem] md:pb-0">
          <TopBar user={me} />
          <main className="page-x w-full py-6">
            <SyncNotice />
            {shared ? <p role="status" className="mb-4 rounded-btn bg-lemon px-4 py-3 text-[0.9375rem]"><b>This is the shared demo account.</b> Anyone can see and change what is here, so do not add real client details.</p> : null}
            {children}
          </main>
        </div>
      </ToastProvider>
    </AccountScope>
  );
}
