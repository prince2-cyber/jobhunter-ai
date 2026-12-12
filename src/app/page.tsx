import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";

export default async function HomePage() {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const user = await getCurrentUser();
  redirect(user ? "/dashboard" : "/login");
}
