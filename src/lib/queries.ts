import type { TypedSupabaseClient } from "@/lib/supabase/server";
import type { Application, ApplicationStatus, DashboardMetrics, DiscoveredJob, JobScore, ScoreVerdict } from "@/lib/types";

/**
 * Read helpers for the dashboard. Every query runs through the user-scoped
 * client, so row level security does the filtering.
 */

export interface ShellState {
  paused: boolean;
  gmailConnected: boolean;
  autoSend: boolean;
}

export async function getShellState(supabase: TypedSupabaseClient, userId: string): Promise<ShellState> {
  const [settingsResult, accountResult] = await Promise.all([
    supabase.from("automation_settings").select("paused, auto_send").eq("user_id", userId).maybeSingle(),
    supabase.from("connected_accounts_safe").select("id, status").eq("user_id", userId).maybeSingle(),
  ]);

  return {
    paused: settingsResult.data?.paused ?? false,
    autoSend: settingsResult.data?.auto_send ?? true,
    gmailConnected: accountResult.data?.status === "active",
  };
}

async function count(
  supabase: TypedSupabaseClient,
  table: "discovered_jobs" | "job_scores" | "applications",
  userId: string,
  build?: (query: ReturnType<TypedSupabaseClient["from"]>["select"]) => unknown,
): Promise<number> {
  void build;
  const query = supabase.from(table).select("id", { count: "exact", head: true }).eq("user_id", userId);
  const { count: value } = await query;
  return value ?? 0;
}

export async function getMetrics(supabase: TypedSupabaseClient, userId: string): Promise<DashboardMetrics> {
  const [discovered, qualified, sent, pending, rejected, interviews, responses] = await Promise.all([
    count(supabase, "discovered_jobs", userId),
    supabase.from("job_scores").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("verdict", "qualified"),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "sent"),
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", ["queued", "action_required"]),
    supabase.from("job_scores").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("verdict", "rejected"),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "interview"),
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", ["interview", "rejected_by_employer"]),
  ]);

  const sentCount = sent.count ?? 0;
  const responseCount = responses.count ?? 0;

  return {
    discovered,
    qualified: qualified.count ?? 0,
    sent: sentCount,
    pending: pending.count ?? 0,
    rejected: rejected.count ?? 0,
    interviews: interviews.count ?? 0,
    responseRate: sentCount > 0 ? Math.round((responseCount / sentCount) * 100) : 0,
  };
}

export interface ScoredJob {
  job: DiscoveredJob;
  score: JobScore | null;
}

export async function getScoredJobs(
  supabase: TypedSupabaseClient,
  userId: string,
  options: { verdict?: string; limit?: number; jobId?: string; includeUnscored?: boolean } = {},
): Promise<ScoredJob[]> {
  const limit = options.limit ?? 25;

  if (options.verdict) {
    const query = supabase
      .from("job_scores")
      .select("*")
      .eq("user_id", userId)
      .eq("verdict", options.verdict as ScoreVerdict)
      .order("score", { ascending: false })
      .limit(limit);
    const { data: scores, error } = await query;
    if (error || !scores || scores.length === 0) return [];
    const ids = scores.map((score) => score.job_id);
    const { data: jobs } = await supabase.from("discovered_jobs").select("*").in("id", ids);
    const jobsById = new Map((jobs ?? []).map((job) => [job.id, job]));
    return scores
      .map((score) => {
        const job = jobsById.get(score.job_id);
        return job ? { job: job as DiscoveredJob, score: score as JobScore } : null;
      })
      .filter((entry): entry is { job: DiscoveredJob; score: JobScore } => entry !== null) as ScoredJob[];
  }

  if (options.jobId) {
    const { data: job } = await supabase.from("discovered_jobs").select("*").eq("id", options.jobId).maybeSingle();
    if (!job) return [];
    const { data: score } = await supabase.from("job_scores").select("*").eq("job_id", job.id).maybeSingle();
    return [{ job: job as DiscoveredJob, score: score ?? null }];
  }

  const { data: jobs } = await supabase
    .from("discovered_jobs")
    .select("*")
    .eq("user_id", userId)
    .order("first_seen_at", { ascending: false })
    .limit(limit);
  if (!jobs) return [];

  const { data: scores } = await supabase
    .from("job_scores")
    .select("*")
    .eq("user_id", userId)
    .in("job_id", jobs.map((job) => job.id));
  const scoreByJob = new Map((scores ?? []).map((score) => [score.job_id, score]));

  const merged = jobs.map((job) => ({ job: job as DiscoveredJob, score: scoreByJob.get(job.id) ?? null }));
  return options.includeUnscored === false ? merged.filter((entry) => entry.score) : merged;
}

export interface ApplicationWithJob {
  application: Application;
  job: DiscoveredJob | null;
}

export async function getApplications(
  supabase: TypedSupabaseClient,
  userId: string,
  options: { limit?: number; statuses?: string[] } = {},
): Promise<ApplicationWithJob[]> {
  let query = supabase
    .from("applications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 50);
  if (options.statuses && options.statuses.length > 0) query = query.in("status", options.statuses as ApplicationStatus[]);

  const { data: applications, error } = await query;
  if (error || !applications) return [];
  if (applications.length === 0) return [];

  const { data: jobs } = await supabase
    .from("discovered_jobs")
    .select("*")
    .in("id", applications.map((application) => application.job_id));
  const jobsById = new Map((jobs ?? []).map((job) => [job.id, job]));

  return applications.map((application) => ({
    application,
    job: jobsById.get(application.job_id) ?? null,
  }));
}

export async function getApplicationDetail(
  supabase: TypedSupabaseClient,
  userId: string,
  applicationId: string,
): Promise<{ application: Application; job: DiscoveredJob | null; score: JobScore | null } | null> {
  const { data: application } = await supabase
    .from("applications")
    .select("*")
    .eq("id", applicationId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!application) return null;

  const [{ data: job }, { data: score }] = await Promise.all([
    supabase.from("discovered_jobs").select("*").eq("id", application.job_id).maybeSingle(),
    supabase.from("job_scores").select("*").eq("job_id", application.job_id).maybeSingle(),
  ]);

  return { application, job: job ?? null, score: score ?? null };
}

export async function getDocuments(supabase: TypedSupabaseClient, userId: string, limit = 40) {
  const { data } = await supabase
    .from("application_documents")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getRuns(supabase: TypedSupabaseClient, userId: string, limit = 20) {
  const { data } = await supabase
    .from("automation_runs")
    .select("*")
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getEmailLogs(supabase: TypedSupabaseClient, userId: string, limit = 30) {
  const { data } = await supabase
    .from("email_logs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}
