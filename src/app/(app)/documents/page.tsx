import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDocuments } from "@/lib/queries";
import { EmptyState, PageHeader, formatDate } from "@/components/ui";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  cover_letter: "Cover letter",
  cv_summary: "CV summary",
  portfolio_reference: "Portfolio reference",
};

export default async function DocumentsPage() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const documents = await getDocuments(supabase, user.id, 60);

  return (
    <div>
      <PageHeader
        eyebrow="Writing"
        title="Generated documents"
        description="Cover letters and CV summaries written for each application from your verified profile facts."
      />

      {documents.length === 0 ? (
        <EmptyState
          title="No documents yet"
          body="Documents appear here after the engine prepares an application for a qualified vacancy."
          action={{ href: "/automation", label: "Run the pipeline" }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {documents.map((document) => (
            <article key={document.id} className="surface flex flex-col p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[0.6875rem] font-medium uppercase tracking-wider faint">
                    {KIND_LABEL[document.kind] ?? document.kind}
                  </p>
                  <h2 className="mt-1 text-sm font-medium leading-snug">{document.title}</h2>
                </div>
                <span className="shrink-0 text-[0.6875rem] faint">{formatDate(document.created_at)}</span>
              </div>
              <p className="mt-3 line-clamp-5 whitespace-pre-wrap text-xs leading-5 muted">{document.content}</p>
              <Link href={`/applications/${document.application_id}`} className="btn btn-ghost mt-3 self-start px-0 text-xs">
                Open application →
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
