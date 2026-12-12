import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getApplications } from "@/lib/queries";
import { EmptyState, PageHeader, SectionCard, StatusBadge, formatRelative } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const applications = await getApplications(supabase, user.id, {
    limit: 100,
    statuses: params.status ? [params.status] : undefined,
  });

  const counts = applications.reduce<Record<string, number>>((acc, entry) => {
    acc[entry.application.status] = (acc[entry.application.status] ?? 0) + 1;
    return acc;
  }, {});

  const tabs = ["sent", "action_required", "queued", "interview", "rejected_by_employer", "failed"];

  return (
    <div>
      <PageHeader
        eyebrow="Tracker"
        title="Applications"
        description="Every application the engine prepared, with the exact status. Sent means Gmail accepted the message."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/applications" className={`badge ${!params.status ? "border-[var(--accent)] text-[var(--accent)]" : ""}`}>
          All ({applications.length})
        </Link>
        {tabs.map((tab) => (
          <Link
            key={tab}
            href={`/applications?status=${tab}`}
            className={`badge ${params.status === tab ? "border-[var(--accent)] text-[var(--accent)]" : ""}`}
          >
            {tab.replace(/_/g, " ")} {params.status === tab || !params.status ? "" : ""}
          </Link>
        ))}
      </div>

      {applications.length === 0 ? (
        <EmptyState
          title="No applications here"
          body="Qualified vacancies become applications automatically when Gmail is connected and sending is enabled. Otherwise they wait for you on the automation page."
          action={{ href: "/automation", label: "Check automation" }}
        />
      ) : (
        <SectionCard title="Application log" description="Newest first" padded={false}>
          <ul>
            {applications.map(({ application, job }) => (
              <li key={application.id} className="table-row">
                <Link href={`/applications/${application.id}`} className="block px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{job?.title ?? "Vacancy removed"}</p>
                      <p className="truncate text-xs muted">
                        {job?.company ?? "—"} · {application.recipient_email ?? "no verified email"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge status={application.status} />
                      <p className="mt-1 text-[0.6875rem] faint">
                        {formatRelative(application.sent_at ?? application.created_at)}
                        {counts[application.status] ? "" : ""}
                      </p>
                    </div>
                  </div>
                  <p className="mt-1.5 truncate text-xs muted">{application.subject ?? "No subject generated"}</p>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}
