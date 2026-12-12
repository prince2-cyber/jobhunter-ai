import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { runDailyPipeline } from "@/services/pipeline";
import { errorMessage, log } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const bodySchema = z.object({ mode: z.enum(["discovery", "full"]).default("full") });

/** Manual run from the dashboard (authenticated user only). */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let payload: unknown = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const result = await runDailyPipeline(admin, { userId: user.id, trigger: "manual" });
    return NextResponse.json(result);
  } catch (error) {
    const message = errorMessage(error);
    log("error", "automation.manual_run_failed", { userId: user.id, error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
