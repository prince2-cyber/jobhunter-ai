import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db-types";
import type { ApplicationMethod, DiscoveredJob, Profile, RunStats } from "@/lib/types";
import { log, errorMessage } from "@/lib/logger";
import { runDiscovery } from "./discovery";
import { dedupeJobs, normalizeJob, type NormalizedJob } from "./normalize";
import { scoreJob } from "./scoring";
import { generateApplication } from "./ai/generate";
import { verifyDestination } from "./destination";
import { getGmailCredentials } from "./accounts";
import { loadPortfolioPdf } from "./portfolio";
import { sendGmailMessage } from "./gmail";
import { sendDailySummary } from "./notify";
import { detectPromptInjection } from "./ai/prompts";

type Admin = SupabaseClient<Database>;

export interface PipelineResult {
  runId: string;
  status: "succeeded" | "failed" | "partial" | "skipped";
  stats: RunStats;
  error: string | null;
}

const MAX_NEW_JOBS_PER_RUN = 120;
const MAX_EVALUATIONS_PER_RUN = 60;

export function harareDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function emptyStats(): RunStats {
  return {
    fetched: 0,
    inserted: 0,
    duplicates: 0,
    evaluated: 0,
    qualified: 0,
    rejected: 0,
    generated: 0,
    sent: 0,
    actionRequired: 0,
    failed: 0,
    sources: [],
  };
}

export function deriveRunStatus(stats: Pick<RunStats, "failed" | "sources">): "succeeded" | "partial" {
  const failedSources = stats.sources.filter((source) => source.error).length;
  return stats.failed > 0 || failedSources > 0 ? "partial" : "succeeded";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Maps a stored job row to the camelCase shape used by the services. */
export interface JobView {
  company: string;
  title: string;
  location: string;
  employmentType: string | null;
  sourceUrl: string;
  descriptionText: string;
  publishedAt: string | null;
  isRemote: boolean;
  applicationMethod: ApplicationMethod;
  applicationEmail: string | null;
  applicationUrl: string | null;
}

export function toJobView(job: DiscoveredJob): JobView {
  return {
    company: job.company,
    title: job.title,
    location: job.location,
    employmentType: job.employment_type,
    sourceUrl: job.source_url,
    descriptionText: job.description_text,
    publishedAt: job.published_at,
    isRemote: job.is_remote,
    applicationMethod: job.application_method,
    applicationEmail: job.application_email,
    applicationUrl: job.application_url,
  };
}

function generationPayload(job: JobView) {
  return {
    company: job.company,
    title: job.title,
    location: job.location,
    employmentType: job.employmentType,
    sourceUrl: job.sourceUrl,
    descriptionText: job.descriptionText,
  };
}

/**
 * Full daily pipeline for one user:
 * discover -> normalize -> dedupe -> score -> generate -> verify -> send -> log.
 * Idempotent per day through the automation_runs unique key.
 */
export async function runDailyPipeline(
  admin: Admin,
  options: { userId: string; trigger: "cron" | "manual"; now?: Date },
): Promise<PipelineResult> {
  const now = options.now ?? new Date();
  const runKey = `${options.userId}:${harareDateKey(now)}`;
  const stats = emptyStats();

  // --- 1. Lock -------------------------------------------------------------
  const { data: existingRun } = await admin
    .from("automation_runs")
    .select("*")
    .eq("run_key", runKey)
    .maybeSingle();

  if (existingRun && existingRun.status === "running") {
    const ageMs = now.getTime() - new Date(existingRun.started_at).getTime();
    if (ageMs < 3 * 60 * 60 * 1000) {
      log("warn", "pipeline.locked", { runKey, ageMinutes: Math.round(ageMs / 60000) });
      return {
        runId: existingRun.id,
        status: "skipped",
        stats: (existingRun.stats as RunStats) ?? stats,
        error: "Another run for today is still active.",
      };
    }
    log("warn", "pipeline.stale_lock_taken_over", { runKey });
  } else if (existingRun && existingRun.status === "succeeded" && options.trigger === "cron") {
    log("info", "pipeline.already_ran", { runKey });
    return {
      runId: existingRun.id,
      status: "skipped",
      stats: (existingRun.stats as RunStats) ?? stats,
      error: "Today's run already succeeded.",
    };
  }

  const runRow: Database["public"]["Tables"]["automation_runs"]["Insert"] = {
    user_id: options.userId,
    run_key: runKey,
    trigger: options.trigger,
    status: "running",
    started_at: now.toISOString(),
    stats: stats as unknown as Database["public"]["Tables"]["automation_runs"]["Row"]["stats"],
  };

  const { data: run, error: runError } = existingRun
    ? await admin
        .from("automation_runs")
        .update({ status: "running", started_at: now.toISOString(), trigger: options.trigger })
        .eq("id", existingRun.id)
        .select("*")
        .single()
    : await admin.from("automation_runs").insert(runRow).select("*").single();

  if (runError || !run) {
    throw new Error(`Could not start the run: ${runError?.message ?? "unknown error"}`);
  }

  const runId = run.id;

  try {
    // --- 2. Load configuration -------------------------------------------
    const [{ data: profile }, { data: preferences }, { data: settings }] = await Promise.all([
      admin.from("profiles").select("*").eq("id", options.userId).single(),
      admin.from("job_preferences").select("*").eq("user_id", options.userId).maybeSingle(),
      admin.from("automation_settings").select("*").eq("user_id", options.userId).maybeSingle(),
    ]);

    if (!profile) throw new Error("Profile not found for this user.");
    if (!preferences) throw new Error("Job preferences not found for this user.");

    if (settings?.paused) {
      const reason = settings.pause_reason ?? "Automation is paused.";
      await finishRun(admin, runId, "partial", stats, reason);
      return { runId, status: "partial", stats, error: reason };
    }

    // --- 3. Discovery -----------------------------------------------------
    const since = new Date(now.getTime() - preferences.max_job_age_days * 86_400_000).toISOString();
    const { jobs: rawJobs, reports } = await runDiscovery({
      roleKeywords: preferences.role_keywords,
      since,
    });
    stats.fetched = rawJobs.length;
    stats.sources = reports.map((report) => ({
      source: report.source,
      fetched: report.fetched,
      error: report.error,
      unavailable: report.unavailable,
    }));

    const normalized: NormalizedJob[] = [];
    for (const raw of rawJobs) {
      const job = normalizeJob(raw, now);
      if (job) normalized.push(job);
    }
    const { unique, duplicates } = dedupeJobs(normalized);
    stats.duplicates = duplicates;

    // --- 4. Persist new vacancies ---------------------------------------
    const insertedJobs: DiscoveredJob[] = [];
    for (const job of unique.slice(0, MAX_NEW_JOBS_PER_RUN)) {
      const { data, error } = await admin
        .from("discovered_jobs")
        .insert({
          user_id: options.userId,
          source: job.source,
          source_job_id: job.sourceJobId,
          source_url: job.sourceUrl,
          company: job.company,
          company_normalized: job.companyNormalized,
          title: job.title,
          title_normalized: job.titleNormalized,
          location: job.location,
          is_remote: job.isRemote,
          employment_type: job.employmentType,
          salary_text: job.salaryText,
          published_at: job.publishedAt,
          application_method: job.applicationMethod,
          application_url: job.applicationUrl,
          application_email: job.applicationEmail,
          description_text: job.descriptionText,
          raw: job.raw,
          dedupe_hash: job.dedupeHash,
        })
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505") {
          stats.duplicates += 1;
        } else {
          log("error", "pipeline.insert_failed", { title: job.title, error: error.message });
          stats.failed += 1;
        }
        continue;
      }
      if (data) insertedJobs.push(data);
    }
    stats.inserted = insertedJobs.length;

    // --- 5. Eligibility and scoring --------------------------------------
    const evaluableProfile = {
      primary_career: profile.primary_career,
      additional_careers: profile.additional_careers,
      skills: profile.skills,
      experience_level: profile.experience_level,
      location: profile.location,
    };

    for (const job of insertedJobs.slice(0, MAX_EVALUATIONS_PER_RUN)) {
      const result = scoreJob({
        job: toJobView(job),
        profile: evaluableProfile,
        preferences: {
          role_keywords: preferences.role_keywords,
          excluded_keywords: preferences.excluded_keywords,
          remote_only: preferences.remote_only,
          allow_onsite_zimbabwe: preferences.allow_onsite_zimbabwe,
          allowed_locations: preferences.allowed_locations,
          max_experience_years: preferences.max_experience_years,
          max_job_age_days: preferences.max_job_age_days,
          min_score: preferences.min_score,
          excluded_companies: preferences.excluded_companies,
        },
        now,
      });

      const { error } = await admin.from("job_scores").upsert(
        {
          user_id: options.userId,
          job_id: job.id,
          score: result.score,
          verdict: result.verdict,
          reasons: result.reasons,
          rejection_reasons: result.rejectionReasons,
          breakdown: result.breakdown as unknown as Database["public"]["Tables"]["job_scores"]["Row"]["breakdown"],
          prompt_version: "rules-v1",
          evaluated_at: now.toISOString(),
        },
        { onConflict: "job_id" },
      );

      if (error) {
        log("error", "pipeline.score_failed", { jobId: job.id, error: error.message });
        stats.failed += 1;
        continue;
      }
      stats.evaluated += 1;
      if (result.verdict === "rejected") stats.rejected += 1;
      if (result.verdict === "qualified") stats.qualified += 1;
    }

    // --- 6. Applications --------------------------------------------------
    const { data: qualified } = await admin
      .from("job_scores")
      .select("job_id, score, discovered_jobs!inner(*)")
      .eq("user_id", options.userId)
      .eq("verdict", "qualified")
      .order("score", { ascending: false })
      .limit(50);

    const candidateJobs = (qualified ?? [])
      .map((row) => row.discovered_jobs as unknown as DiscoveredJob)
      .filter((job): job is DiscoveredJob => Boolean(job));

    const { data: existingApplications } = await admin
      .from("applications")
      .select("job_id, status")
      .eq("user_id", options.userId);
    const appliedJobIds = new Set((existingApplications ?? []).map((row) => row.job_id));

    const todayStart = new Date(`${harareDateKey(now)}T00:00:00+02:00`).toISOString();
    const { count: sentToday } = await admin
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", options.userId)
      .eq("status", "sent")
      .gte("sent_at", todayStart);

    const dailyLimit = Math.max(0, settings?.daily_limit ?? 5);
    let remaining = Math.max(0, dailyLimit - (sentToday ?? 0));

    const gmail = await getGmailCredentials(admin, options.userId).catch(() => null);
    const portfolio = await loadPortfolioPdf();
    const sendingEnabled = process.env.EMAIL_SENDING_ENABLED === "1" || process.env.EMAIL_SENDING_ENABLED === "true";

    for (const job of candidateJobs) {
      if (appliedJobIds.has(job.id)) continue;
      if (remaining <= 0 && options.trigger === "cron") break;

      const application = await prepareApplication({
        admin,
        userId: options.userId,
        profile,
        job,
        autoSend: Boolean(settings?.auto_send),
      });
      if (!application) continue;
      stats.generated += 1;

      const canAutoSend =
        Boolean(settings?.auto_send) &&
        application.status === "queued" &&
        remaining > 0 &&
        Boolean(gmail) &&
        Boolean(portfolio) &&
        sendingEnabled;

      if (!canAutoSend) {
        stats.actionRequired += application.status === "action_required" ? 1 : 0;
        continue;
      }

      try {
        const attachment = portfolio
          ? [{ filename: portfolio.filename, mimeType: "application/pdf", contentBase64: portfolio.contentBase64 }]
          : undefined;

        const result = await sendGmailMessage({
          accessToken: gmail!.accessToken,
          from: gmail!.email ?? profile.email,
          to: application.recipientEmail!,
          subject: application.subject!,
          body: application.body!,
          attachments: attachment,
        });

        await admin
          .from("applications")
          .update({
            status: "sent",
            sent_at: new Date().toISOString(),
            gmail_message_id: result.messageId,
            gmail_thread_id: result.threadId,
          })
          .eq("id", application.id);

        await admin.from("email_logs").insert({
          user_id: options.userId,
          application_id: application.id,
          to_email: application.recipientEmail!,
          subject: application.subject!,
          status: "sent",
          provider: "gmail",
          provider_message_id: result.messageId,
        });

        stats.sent += 1;
        remaining -= 1;
        log("info", "pipeline.application_sent", { jobId: job.id, to: application.recipientEmail });

        if (settings?.delay_seconds && settings.delay_seconds > 0) {
          await sleep(settings.delay_seconds * 1000);
        }
      } catch (error) {
        const message = errorMessage(error);
        await admin
          .from("applications")
          .update({ status: "failed", error: message })
          .eq("id", application.id);
        await admin.from("email_logs").insert({
          user_id: options.userId,
          application_id: application.id,
          to_email: application.recipientEmail ?? "unknown",
          subject: application.subject ?? "Application",
          status: "failed",
          provider: "gmail",
          error: message,
        });
        stats.failed += 1;
        log("error", "pipeline.send_failed", { jobId: job.id, error: message });
      }
    }

    // --- 7. Finish --------------------------------------------------------
    const status = deriveRunStatus(stats);
    await finishRun(admin, runId, status, stats, null);

    if (settings?.notify_email) {
      await sendDailySummary({
        to: settings.notify_email,
        stats,
        runDate: harareDateKey(now),
        status,
        dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dashboard`,
      });
    }

    log("info", "pipeline.finished", { runId, status, ...stats, sources: undefined });
    return { runId, status, stats, error: null };
  } catch (error) {
    const message = errorMessage(error);
    log("error", "pipeline.failed", { runId, error: message });
    await finishRun(admin, runId, "failed", stats, message);
    return { runId, status: "failed", stats, error: message };
  }
}

async function finishRun(
  admin: Admin,
  runId: string,
  status: "succeeded" | "failed" | "partial",
  stats: RunStats,
  error: string | null,
): Promise<void> {
  await admin
    .from("automation_runs")
    .update({
      status,
      finished_at: new Date().toISOString(),
      stats: stats as unknown as Database["public"]["Tables"]["automation_runs"]["Row"]["stats"],
      error,
    })
    .eq("id", runId);
}

interface PreparedApplication {
  id: string;
  status: "queued" | "action_required";
  recipientEmail: string | null;
  subject: string | null;
  body: string | null;
}

/**
 * Generates the documents and verifies the destination for one job.
 * Returns null when the application already exists.
 */
async function prepareApplication(params: {
  admin: Admin;
  userId: string;
  profile: Profile;
  job: DiscoveredJob;
  autoSend: boolean;
}): Promise<PreparedApplication | null> {
  const { admin, userId, profile, job, autoSend } = params;

  const { data: existing } = await admin
    .from("applications")
    .select("id")
    .eq("job_id", job.id)
    .maybeSingle();
  if (existing) return null;

  const view = toJobView(job);
  const destination = await verifyDestination({
    sourceUrl: view.sourceUrl,
    applicationMethod: view.applicationMethod,
    applicationEmail: view.applicationEmail,
    applicationUrl: view.applicationUrl,
    company: view.company,
  });

  const generated = await generateApplication({ profile, job: generationPayload(view) });
  const injectionFlags = detectPromptInjection(view.descriptionText);
  if (injectionFlags.length > 0) {
    log("warn", "pipeline.injection_detected", { jobId: job.id, flags: injectionFlags });
  }

  const status = destination.ok ? "queued" : "action_required";
  const { data: application, error } = await admin
    .from("applications")
    .insert({
      user_id: userId,
      job_id: job.id,
      status,
      mode: autoSend ? "auto" : "manual",
      recipient_email: destination.email,
      subject: generated.subject,
      body: generated.body,
      action_required_reason: destination.ok ? null : destination.reason,
    })
    .select("*")
    .single();

  if (error || !application) {
    if (error?.code !== "23505") {
      log("error", "pipeline.application_insert_failed", { jobId: job.id, error: error?.message });
    }
    return null;
  }

  await admin.from("application_documents").insert([
    {
      user_id: userId,
      application_id: application.id,
      kind: "cover_letter",
      title: `Cover letter — ${job.title} at ${job.company}`,
      content: generated.coverLetter,
    },
    {
      user_id: userId,
      application_id: application.id,
      kind: "cv_summary",
      title: `CV summary — ${job.title} at ${job.company}`,
      content: generated.cvSummary,
    },
  ]);

  if (destination.ok && destination.email) {
    await admin.from("recruiter_contacts").upsert(
      {
        user_id: userId,
        company: view.company,
        email: destination.email,
        source_url: view.sourceUrl,
        verified: true,
        verification_method: destination.method,
      },
      { onConflict: "user_id,email", ignoreDuplicates: false },
    );
  }

  return {
    id: application.id,
    status,
    recipientEmail: destination.email,
    subject: generated.subject,
    body: generated.body,
  };
}
