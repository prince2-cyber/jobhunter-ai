"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { log } from "@/lib/logger";

const statusSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(["queued", "sent", "failed", "action_required", "skipped", "interview", "rejected_by_employer"]),
});

export async function updateApplicationStatus(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = statusSchema.safeParse({
    applicationId: formData.get("applicationId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("applications")
    .update({
      status: parsed.data.status,
      ...(parsed.data.status === "sent" ? { sent_at: new Date().toISOString() } : {}),
    })
    .eq("id", parsed.data.applicationId)
    .eq("user_id", user.id);

  if (error) {
    log("error", "applications.status_update_failed", { error: error.message });
    return;
  }

  revalidatePath("/applications");
  revalidatePath(`/applications/${parsed.data.applicationId}`);
  revalidatePath("/dashboard");
}
