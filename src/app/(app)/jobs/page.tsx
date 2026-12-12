import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getScoredJobs } from "@/lib/queries";
import { EmptyState, PageHeader, ScoreBadge, StatusBadge, formatRelative } from "@/components/ui";

export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "qualified", label: "Qualified" },
  { key: "review", label: "Needs review" },
  { key: "rejected", label: "Rejected" },
] as const;

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; source?: string }>;
}) {
  const params = await searchParams;
  const filter = params.filter ?? "all";
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  const jobs = await getScoredJobs(supabase, user.id, { limit: 120 });
  const filtered = jobs.filter((entry) => {
    if (filter !== "all" && entry.score?.verdict !== filter) return false;
    if (params.source && entry.job.source !== params.source) return false;
    return true;
  });
  const sources = [...new Set(jobs.map((entry) => entry.job.source))];

  return (
    <div>
      <PageHeader
        eyebrow="Discovery"
        title="Job feed"
        description="Every vacancy the pipeline found, with its compatibility score and the reason for the verdict."
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => (
          <Link
            key={item.key}
            href={`/jobs?filter=${item.key}${params.source ? `&source=${params.source}` : ""}`}
            className={`badge ${filter === item.key ? "border-[var(--accent)] text-[var(--accent)]" : ""}`}
          >
            {item.label}
          </Link>
        ))}
        {sources.length > 1 ? (
          <>
            <span className="mx-1 h-4 w-px bg-[var(--border)]" />
            <Link href={`/jobs?filter=${filter}`} className={`badge ${!params.source ? "border-[var(--accent)] text-[var(--accent)]" : ""}`}>
              Every source
            </Link>
            {sources.map((source) => (
              <Link
                key={source}
                href={`/jobs?filter=${filter}&source=${source}`}
                className={`badge ${params.source === source ? "border-[var(--accent)] text-[var(--accent)]" : ""}`}
              >
                {source}
              </Link>
            ))}
          </>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No vacancies in this view"
          body="Run the pipeline from the overview page, or change the filter. New sources appear after a successful run."
          action={{ href: "/automation", label: "Automation settings" }}
        />
      ) : (
        <div className="surface overflow-hidden">
          <div className="hidden grid-cols-[1fr_150px_120px_110px_96px] gap-4 border-b border-[var(--border)] px-4 py-2.5 text-[0.6875rem] font-medium uppercase tracking-wider faint md:grid">
            <span>Role</span>
            <span>Source</span>
            <span>Location</span>
            <span>Published</span>
            <span className="text-right">Score</span>
          </div>
          <ul>
            {filtered.map(({ job, score }) => (
              <li key={job.id} className="table-row">
                <Link
                  href={`/jobs/${job.id}`}
                  className="grid grid-cols-1 gap-1.5 px-4 py-3 md:grid-cols-[1fr_150px_120px_110px_96px] md:items-center md:gap-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{job.title}</p>
                    <p className="truncate text-xs muted">{job.company}</p>
                  </div>
                  <span className="text-xs muted">{job.source}</span>
                  <span className="truncate text-xs muted">{job.location}</span>
                  <span className="text-xs muted">{formatRelative(job.published_at)}</span>
                  <div className="flex items-center gap-2 md:justify-end">
                    {score ? <ScoreBadge score={score.score} verdict={score.verdict} /> : <span className="badge">New</span>}
                    {score ? <StatusBadge status={score.verdict} /> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
