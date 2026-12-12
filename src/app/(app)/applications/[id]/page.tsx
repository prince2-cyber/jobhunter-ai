import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getApplicationDetail } from "@/lib/queries";
import { PageHeader, ScoreBadge, SectionCard, StatusBadge, formatDate } from "@/components/ui";
import { updateApplicationStatus } from "../actions";

export const dynamic = "force-dynamic";

const NEXT_STATUSES = [
  { value: "sent", label: "Mark sent" },
  { value: "interview", label: "Interview invitation" },
  { value: "rejected_by_employer", label: "Not selected" },
  { value: "skipped", label: "Skip" },
];

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const detail = await getApplicationDetail(supabase, user.id, id);
  if (!detail) notFound();

  const { application, job, score } = detail;

  const { data: documents } = await supabase
    .from("application_documents")
    .select("*")
    .eq("application_id", application.id)
    .order("created_at", { ascending: true });

  return (
    <div className="space-y-6">
      <Link href="/applications" className="text-xs muted hover:text-[var(--text)]">
        ← Back to tracker
      </Link>

      <PageHeader
        eyebrow={job?.company ?? "Application"}
        title={job?.title ?? "Vacancy removed"}
        description={
          application.recipient_email
            ? `To ${application.recipient_email} · ${application.mode} mode · created ${formatDate(application.created_at)}`
            : `No verified email · created ${formatDate(application.created_at)}`
        }
        actions={
          <form action={updateApplicationStatus} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="applicationId" value={application.id} />
            <select name="status" className="field w-auto py-1.5 text-xs" defaultValue="sent">
              {NEXT_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-secondary">
              Update status
            </button>
          </form>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface p-3.5">
          <p className="text-[0.6875rem] uppercase tracking-wider faint">Status</p>
          <div className="mt-1.5">
            <StatusBadge status={application.status} />
          </div>
        </div>
        <div className="surface p-3.5">
          <p className="text-[0.6875rem] uppercase tracking-wider faint">Sent</p>
          <p className="mt-1.5 text-sm">{formatDate(application.sent_at)}</p>
        </div>
        <div className="surface p-3.5">
          <p className="text-[0.6875rem] uppercase tracking-wider faint">Compatibility</p>
          <p className="mt-1.5">
            {score ? <ScoreBadge score={score.score} verdict={score.verdict} /> : <span className="text-sm muted">—</span>}
          </p>
        </div>
        <div className="surface p-3.5">
          <p className="text-[0.6875rem] uppercase tracking-wider faint">Gmail message</p>
          <p className="mt-1.5 truncate text-xs" title={application.gmail_message_id ?? ""}>
            {application.gmail_message_id ?? "—"}
          </p>
        </div>
      </div>

      {application.action_required_reason ? (
        <div className="rounded-lg border border-[color-mix(in_srgb,var(--warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] p-3.5">
          <p className="text-xs font-medium text-[var(--warning)]">Action required</p>
          <p className="mt-1 text-sm leading-6">{application.action_required_reason}</p>
          {job?.application_url ? (
            <a href={job.application_url} target="_blank" rel="noreferrer noopener" className="btn btn-secondary mt-3 text-xs">
              Open application page
            </a>
          ) : null}
        </div>
      ) : null}

      {application.error ? (
        <div className="rounded-lg border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3.5">
          <p className="text-xs font-medium text-[var(--danger)]">Error</p>
          <p className="mt-1 break-words text-sm">{application.error}</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <SectionCard title="Application email" description={application.subject ?? "No subject"}>
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">{application.body ?? "No body stored."}</pre>
        </SectionCard>

        <div className="space-y-6">
          {documents && documents.length > 0 ? (
            documents.map((document) => (
              <SectionCard key={document.id} title={document.title} description={document.kind.replace(/_/g, " ")}>
                <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6 muted">{document.content}</pre>
              </SectionCard>
            ))
          ) : (
            <SectionCard title="Documents">
              <p className="text-sm muted">No documents generated for this application.</p>
            </SectionCard>
          )}

          {job ? (
            <SectionCard title="Source">
              <a href={job.source_url} target="_blank" rel="noreferrer noopener" className="btn btn-secondary w-full">
                Open original listing
              </a>
              <Link href={`/jobs/${job.id}`} className="btn btn-ghost mt-2 w-full">
                View compatibility analysis
              </Link>
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
