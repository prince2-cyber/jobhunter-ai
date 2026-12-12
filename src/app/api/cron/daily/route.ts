import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { runDailyPipeline } from "@/services/pipeline";
import { log, errorMessage } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Vercel Cron entry point. Schedule: 04:30 UTC = 06:30 Africa/Harare.
 * Protected by CRON_SECRET (Vercel sends "Authorization: Bearer <CRON_SECRET>").
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");

  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  if (authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: profiles, error } = await admin.from("profiles").select("id, email");
  if (error) {
    log("error", "cron.profile_load_failed", { error: error.message });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results: Array<{ userId: string; status: string; error: string | null; sent: number }> = [];

  for (const profile of profiles ?? []) {
    try {
      const result = await runDailyPipeline(admin, { userId: profile.id, trigger: "cron" });
      results.push({ userId: profile.id, status: result.status, error: result.error, sent: result.stats.sent });
    } catch (pipelineError) {
      const message = errorMessage(pipelineError);
      log("error", "cron.user_failed", { userId: profile.id, error: message });
      results.push({ userId: profile.id, status: "failed", error: message, sent: 0 });
    }
  }

  const failed = results.filter((result) => result.status === "failed").length;
  return NextResponse.json(
    { ranAt: new Date().toISOString(), users: results.length, failed, results },
    { status: failed > 0 && failed === results.length ? 500 : 200 },
  );
}
