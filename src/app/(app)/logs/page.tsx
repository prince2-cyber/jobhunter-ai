import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getApplications, getEmailLogs, getRuns } from "@/lib/queries";
import { PageHeader, SectionCard, StatusBadge, formatDate } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LogsPage() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const [runs, emails, applications] = await Promise.all([
    getRuns(supabase, user.id, 15),
    getEmailLogs(supabase, user.id, 20),
    getApplications(supabase, user.id, { limit: 20 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit"
        title="Activity logs"
        description="A durable record of runs, sends and application changes. Every outgoing message is traceable."
      />

      <SectionCard title="Pipeline runs" description="Newest first" padded={false}>
        {runs.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm muted">No runs recorded.</p>
        ) : (
          <ul>
            {runs.map((run) => (
              <li key={run.id} className="table-row px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm">
                      {new Date(run.started_at).toLocaleString("en-GB", { timeZone: "Africa/Harare" })} ·{" "}
                      <span className="faint">{run.trigger}</span>
                    </p>
                    <p className="mt-0.5 text-xs muted">
                      fetched {run.stats?.fetched ?? 0} · duplicates {run.stats?.duplicates ?? 0} · new{" "}
                      {run.stats?.inserted ?? 0} · evaluated {run.stats?.evaluated ?? 0} · qualified{" "}
                      {run.stats?.qualified ?? 0} · rejected {run.stats?.rejected ?? 0} · sent {run.stats?.sent ?? 0}
                    </p>
                    {run.stats?.sources && run.stats.sources.length > 0 ? (
                      <p className="mt-1 truncate text-[0.6875rem] faint">
                        {run.stats.sources
                          .map((source) => `${source.source}: ${source.fetched}${source.error ? " (error)" : source.unavailable ? " (unavailable)" : ""}`)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {run.error ? <p className="mt-1 break-words text-xs text-[var(--danger)]">{run.error}</p> : null}
                  </div>
                  <StatusBadge status={run.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Email audit" description="Every send attempt" padded={false}>
          {emails.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm muted">No email records.</p>
          ) : (
            <ul>
              {emails.map((email) => (
                <li key={email.id} className="table-row px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs">{email.subject}</p>
                      <p className="truncate text-[0.6875rem] faint">
                        {email.to_email} · {formatDate(email.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={email.status === "sent" ? "sent" : email.status === "failed" ? "failed" : "queued"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Application events" description="Latest changes" padded={false}>
          {applications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm muted">No application events.</p>
          ) : (
            <ul>
              {applications.map(({ application, job }) => (
                <li key={application.id} className="table-row px-4 py-2.5">
                  <Link href={`/applications/${application.id}`} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs">{job?.title ?? "Vacancy removed"}</p>
                      <p className="truncate text-[0.6875rem] faint">
                        {job?.company ?? "—"} · {formatDate(application.sent_at ?? application.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={application.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
