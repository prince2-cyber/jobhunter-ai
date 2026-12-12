import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getApplications, getMetrics, getRuns, getScoredJobs } from "@/lib/queries";
import { EmptyState, MetricCard, PageHeader, ScoreBadge, SectionCard, StatusBadge, formatRelative } from "@/components/ui";
import { RunAutomationButton } from "@/components/run-automation-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  const [metrics, qualified, applications, runs] = await Promise.all([
    getMetrics(supabase, user.id),
    getScoredJobs(supabase, user.id, { verdict: "qualified", limit: 5 }),
    getApplications(supabase, user.id, { limit: 5 }),
    getRuns(supabase, user.id, 3),
  ]);

  const lastRun = runs[0] ?? null;
  const hasData = metrics.discovered > 0 || metrics.sent > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Career operations"
        description="Discovery, eligibility and applications run on a daily schedule in Africa/Harare. Every number below comes from your database."
        actions={<RunAutomationButton />}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard label="Jobs discovered" value={metrics.discovered} hint="All sources, all time" />
        <MetricCard label="Qualified" value={metrics.qualified} hint="Passed every eligibility check" tone="success" />
        <MetricCard label="Applications sent" value={metrics.sent} hint="Confirmed by Gmail" />
        <MetricCard label="Pending" value={metrics.pending} hint="Queued or waiting on you" tone="warning" />
        <MetricCard label="Rejected" value={metrics.rejected} hint="Filtered with a stated reason" />
        <MetricCard label="Interviews" value={metrics.interviews} hint="Marked by you or a reply" tone="success" />
        <MetricCard label="Response rate" value={`${metrics.responseRate}%`} hint="Replies ÷ sent applications" />
        <MetricCard
          label="Last run"
          value={lastRun ? formatRelative(lastRun.started_at) : "Never"}
          hint={lastRun ? `${lastRun.status} · ${lastRun.stats?.inserted ?? 0} new jobs` : "Start a manual run"}
        />
      </div>

      {!hasData ? (
        <EmptyState
          title="No job data yet"
          body="Run the pipeline once to fetch live vacancies from Remotive, Remote OK, We Work Remotely and Himalayas. The daily cron then repeats it at 06:30 Harare time."
          action={{ href: "/automation", label: "Open automation settings" }}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <SectionCard
          title="Top qualified matches"
          description="Highest compatibility scores that passed every check"
          action={
            <Link href="/jobs" className="btn btn-ghost px-2 py-1 text-xs">
              View feed
            </Link>
          }
          padded={false}
        >
          {qualified.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm muted">No qualified vacancies yet.</p>
          ) : (
            <ul>
              {qualified.map(({ job, score }) => (
                <li key={job.id} className="table-row px-4 py-3 first:border-t-0">
                  <Link href={`/jobs/${job.id}`} className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{job.title}</p>
                      <p className="mt-0.5 truncate text-xs muted">
                        {job.company} · {job.location} · {formatRelative(job.published_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <ScoreBadge score={score?.score ?? 0} verdict={score?.verdict} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Recent applications"
          description="Sent and waiting applications"
          action={
            <Link href="/applications" className="btn btn-ghost px-2 py-1 text-xs">
              Tracker
            </Link>
          }
          padded={false}
        >
          {applications.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm muted">No applications yet.</p>
          ) : (
            <ul>
              {applications.map(({ application, job }) => (
                <li key={application.id} className="table-row px-4 py-3 first:border-t-0">
                  <Link href={`/applications/${application.id}`} className="block">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium">{job?.title ?? "Vacancy removed"}</p>
                      <StatusBadge status={application.status} />
                    </div>
                    <p className="mt-0.5 truncate text-xs muted">
                      {job?.company ?? "—"} · {formatRelative(application.sent_at ?? application.created_at)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Automation runs" description="Server-side execution history" padded={false}>
        {runs.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm muted">No runs recorded.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {runs.map((run) => (
              <div key={run.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm">{new Date(run.started_at).toLocaleString("en-GB", { timeZone: "Africa/Harare" })}</p>
                  <p className="text-xs muted">
                    {run.trigger} · fetched {run.stats?.fetched ?? 0} · new {run.stats?.inserted ?? 0} · sent{" "}
                    {run.stats?.sent ?? 0}
                  </p>
                </div>
                <StatusBadge status={run.status} />
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
