"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { log } from "@/lib/logger";

const settingsSchema = z.object({
  auto_send: z.boolean(),
  daily_limit: z.coerce.number().int().min(0).max(50),
  delay_seconds: z.coerce.number().int().min(0).max(3600),
  notify_email: z.string().email().optional().or(z.literal("")),
});

export async function updateAutomation(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse({
    auto_send: formData.get("auto_send") === "on",
    daily_limit: formData.get("daily_limit") ?? 5,
    delay_seconds: formData.get("delay_seconds") ?? 90,
    notify_email: formData.get("notify_email")?.toString() ?? "",
  });

  if (!parsed.success) {
    log("warn", "automation.invalid", { issues: parsed.error.issues.length });
    revalidatePath("/automation");
    return;
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("automation_settings").upsert(
    {
      user_id: user.id,
      auto_send: parsed.data.auto_send,
      daily_limit: parsed.data.daily_limit,
      delay_seconds: parsed.data.delay_seconds,
      notify_email: parsed.data.notify_email || null,
    },
    { onConflict: "user_id" },
  );

  if (error) log("error", "automation.update_failed", { error: error.message });
  revalidatePath("/automation");
  revalidatePath("/dashboard");
}

/** Global emergency pause. One switch stops every outgoing email. */
export async function togglePause(formData: FormData): Promise<void> {
  const user = await requireUser();
  const shouldPause = formData.get("pause") === "1";

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("automation_settings")
    .update({
      paused: shouldPause,
      pause_reason: shouldPause ? "Emergency pause enabled by the account owner." : null,
    })
    .eq("user_id", user.id);

  if (error) log("error", "automation.pause_failed", { error: error.message });
  revalidatePath("/automation");
  revalidatePath("/dashboard");
  revalidatePath("/email");
}
