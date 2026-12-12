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

const profileSchema = z.object({
  full_name: z.string().min(2).max(120),
  location: z.string().min(2).max(160),
  primary_career: z.string().min(2).max(120),
  additional_careers: csv,
  skills: csv,
  experience_level: z.string().min(2).max(80),
  education: z.string().max(300),
  portfolio_url: z.string().url().optional().or(z.literal("")),
  phone: z.string().max(40).optional(),
  summary: z.string().max(1200).optional(),
});

export async function updateProfile(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({
    full_name: formData.get("full_name"),
    location: formData.get("location"),
    primary_career: formData.get("primary_career"),
    additional_careers: formData.get("additional_careers")?.toString(),
    skills: formData.get("skills")?.toString(),
    experience_level: formData.get("experience_level"),
    education: formData.get("education"),
    portfolio_url: formData.get("portfolio_url")?.toString() ?? "",
    phone: formData.get("phone")?.toString() ?? "",
    summary: formData.get("summary")?.toString() ?? "",
  });

  if (!parsed.success) {
    log("warn", "profile.invalid", { issues: parsed.error.issues.map((issue) => issue.path.join(".")) });
    revalidatePath("/profile");
    return;
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      email: user.email ?? "",
      full_name: parsed.data.full_name,
      location: parsed.data.location,
      primary_career: parsed.data.primary_career,
      additional_careers: parsed.data.additional_careers,
      skills: parsed.data.skills,
      experience_level: parsed.data.experience_level,
      education: parsed.data.education,
      portfolio_url: parsed.data.portfolio_url || null,
      phone: parsed.data.phone || null,
      summary: parsed.data.summary || null,
    }, { onConflict: "id" });

  if (error) log("error", "profile.update_failed", { error: error.message });
  revalidatePath("/profile");
  revalidatePath("/dashboard");
}
