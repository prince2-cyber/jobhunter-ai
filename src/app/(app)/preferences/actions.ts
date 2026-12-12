"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { log } from "@/lib/logger";

const csv = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? "")
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter(Boolean),
  );

const numberField = (min: number, max: number, fallback: number) =>
  z
    .string()
    .optional()
    .transform((value) => {
      const parsed = Number.parseInt(value ?? "", 10);
      return Number.isNaN(parsed) ? fallback : Math.min(max, Math.max(min, parsed));
    });

const preferencesSchema = z.object({
  role_keywords: csv,
  excluded_keywords: csv,
  excluded_companies: csv,
  allowed_locations: csv,
  remote_only: z.boolean(),
  allow_onsite_zimbabwe: z.boolean(),
  max_experience_years: numberField(0, 30, 2),
  max_job_age_days: numberField(1, 90, 14),
  min_score: numberField(0, 100, 70),
});

export async function updatePreferences(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = preferencesSchema.safeParse({
    role_keywords: formData.get("role_keywords")?.toString(),
    excluded_keywords: formData.get("excluded_keywords")?.toString(),
    excluded_companies: formData.get("excluded_companies")?.toString(),
    allowed_locations: formData.get("allowed_locations")?.toString(),
    remote_only: formData.get("remote_only") === "on",
    allow_onsite_zimbabwe: formData.get("allow_onsite_zimbabwe") === "on",
    max_experience_years: formData.get("max_experience_years")?.toString(),
    max_job_age_days: formData.get("max_job_age_days")?.toString(),
    min_score: formData.get("min_score")?.toString(),
  });

  if (!parsed.success) {
    log("warn", "preferences.invalid", { issues: parsed.error.issues.length });
    revalidatePath("/preferences");
    return;
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("job_preferences")
    .upsert(
      {
        user_id: user.id,
        role_keywords: parsed.data.role_keywords,
        excluded_keywords: parsed.data.excluded_keywords,
        excluded_companies: parsed.data.excluded_companies,
        allowed_locations: parsed.data.allowed_locations,
        remote_only: parsed.data.remote_only,
        allow_onsite_zimbabwe: parsed.data.allow_onsite_zimbabwe,
        max_experience_years: parsed.data.max_experience_years,
        max_job_age_days: parsed.data.max_job_age_days,
        min_score: parsed.data.min_score,
      },
      { onConflict: "user_id" },
    );

  if (error) log("error", "preferences.update_failed", { error: error.message });
  revalidatePath("/preferences");
}
