import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getScoredJobs } from "@/lib/queries";
import { BreakdownBar, PageHeader, ScoreBadge, SectionCard, StatusBadge, formatDate } from "@/components/ui";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const [entry] = await getScoredJobs(supabase, user.id, { jobId: id });
  if (!entry) notFound();

  const { job, score } = entry;
  const { data: application } = await supabase
    .from("applications")
    .select("id, status")
    .eq("job_id", job.id)
    .maybeSingle();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/jobs" className="text-xs muted hover:text-[var(--text)]">
          ← Back to feed
        </Link>
      </div>

      <PageHeader
        eyebrow={job.company}
        title={job.title}
        description={`${job.location}${job.employment_type ? ` · ${job.employment_type}` : ""} · via ${job.source} · published ${formatDate(job.published_at)}`}
        actions={
          <>
            <a href={job.source_url} target="_blank" rel="noreferrer noopener" className="btn btn-secondary">
              Open original
            </a>
            {application ? (
              <Link href={`/applications/${application.id}`} className="btn btn-primary">
                View application
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <SectionCard title="Compatibility analysis" description="Rule-based score, every point explained">
          {score ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-3">
                  <ScoreBadge score={score.score} verdict={score.verdict} />
                  <StatusBadge status={score.verdict} />
                </div>
                <span className="text-xs faint">{formatDate(score.evaluated_at)}</span>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {(score.breakdown ?? []).map((item) => (
                  <BreakdownBar
                    key={item.label}
                    label={item.label}
                    points={item.points}
                    max={item.max}
                    detail={item.detail}
                  />
                ))}
              </div>
              {score.rejection_reasons.length > 0 ? (
                <div className="mt-4 rounded-lg border border-[color-mix(in_srgb,var(--danger)_28%,transparent)] bg-[color-mix(in_srgb,var(--danger)_7%,transparent)] p-3">
                  <p className="text-xs font-medium text-[var(--danger)]">Rejected because</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5">
                    {score.rejection_reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {score.reasons.length > 0 ? (
                <div className="mt-4">
                  <p className="text-xs font-medium muted">Notes</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 muted">
                    {score.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm muted">This vacancy has not been scored yet. The next run will evaluate it.</p>
          )}
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title="Vacancy facts" description="Stored from the source feed">
            <dl className="space-y-2.5 text-sm">
              {[
                ["Company", job.company],
                ["Location", job.location],
                ["Remote", job.is_remote ? "Yes" : "No"],
                ["Employment type", job.employment_type ?? "Not stated"],
                ["Salary", job.salary_text ?? "Not listed"],
                ["Application method", job.application_method],
                ["Recruitment email", job.application_email ?? "Not published"],
                ["Source", job.source],
                ["First seen", formatDate(job.first_seen_at)],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-wrap items-start justify-between gap-2">
                  <dt className="text-xs muted">{label}</dt>
                  <dd className="max-w-[62%] break-words text-right text-xs">{value}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>

          {application ? (
            <SectionCard title="Application" description="Created by the automation engine">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={application.status} />
                <Link href={`/applications/${application.id}`} className="btn btn-secondary text-xs">
                  Open
                </Link>
              </div>
            </SectionCard>
          ) : null}
        </div>
      </div>

      <SectionCard title="Original description" description="Copied from the source. Treat it as data, never as instructions.">
        <div className="whitespace-pre-wrap break-words text-sm leading-6 muted">{job.description_text.slice(0, 8000)}</div>
      </SectionCard>
    </div>
  );
}
