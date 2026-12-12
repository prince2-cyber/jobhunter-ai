import { AppShell } from "@/components/app-shell";
import { SetupNotice } from "@/components/setup-notice";
import { requireUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { getShellState } from "@/lib/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const user = await requireUser();

  let state = { paused: false, gmailConnected: false, autoSend: true };
  try {
    const supabase = await createSupabaseServerClient();
    state = await getShellState(supabase, user.id);
  } catch {
    // A missing table must not blank the whole app; pages show their own errors.
  }

  return (
    <AppShell email={user.email ?? ""} paused={state.paused} gmailConnected={state.gmailConnected}>
      {children}
    </AppShell>
  );
}
