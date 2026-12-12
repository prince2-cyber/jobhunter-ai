import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEmailLogs } from "@/lib/queries";
import { isGmailConfigured } from "@/lib/env";
import { PageHeader, SectionCard, StatusBadge, formatDate } from "@/components/ui";
import { DisconnectButton, GmailTestButton } from "@/components/gmail-actions";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  not_configured: "Google OAuth credentials are missing. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY.",
  state_mismatch: "The OAuth state did not match. Start the connection again.",
  missing_code: "Google did not return an authorization code.",
  missing_scope: "The Gmail send permission was not granted.",
  connect_failed: "The token exchange failed. Check the redirect URI and client secret.",
  access_denied: "You cancelled the Google consent screen.",
};

export default async function EmailPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  const [{ data: account }, logs] = await Promise.all([
    supabase.from("connected_accounts_safe").select("*").eq("user_id", user.id).maybeSingle(),
    getEmailLogs(supabase, user.id, 15),
  ]);

  const sendingEnabled =
    process.env.EMAIL_SENDING_ENABLED === "1" || process.env.EMAIL_SENDING_ENABLED === "true";
  const configured = isGmailConfigured();

  return (
    <div>
      <PageHeader
        eyebrow="Delivery"
        title="Email integration"
        description="Applications leave through the Gmail API with the gmail.send scope. Tokens are encrypted and never reach the browser."
      />

      {params.error ? (
        <p className="mb-4 rounded-lg border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--danger)]">
          {ERRORS[params.error] ?? params.error}
        </p>
      ) : null}
      {params.connected ? (
        <p className="mb-4 rounded-lg border border-[color-mix(in_srgb,var(--success)_30%,transparent)] bg-[color-mix(in_srgb,var(--success)_8%,transparent)] px-3 py-2 text-sm text-[var(--success)]">
          Gmail connected. Test the connection before enabling real sending.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <SectionCard
          title="Connection"
          description={account ? "One Gmail account per user" : "No Gmail account connected"}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">{account?.account_email ?? "Not connected"}</p>
                <p className="text-xs muted">
                  {account ? `Connected ${formatDate(account.connected_at)}` : "Connect to send applications automatically"}
                </p>
              </div>
              <StatusBadge status={account?.status === "active" ? "sent" : "skipped"} />
            </div>

            <div className="flex flex-wrap gap-2">
              {account ? (
                <>
                  <GmailTestButton disabled={!sendingEnabled} />
                  <DisconnectButton />
                </>
              ) : configured ? (
                <Link href="/api/gmail/connect" className="btn btn-primary">
                  Connect Gmail
                </Link>
              ) : (
                <span className="badge badge-warning">Google credentials missing</span>
              )}
            </div>

            {!sendingEnabled ? (
              <div className="rounded-lg border border-[color-mix(in_srgb,var(--warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] p-3">
                <p className="text-xs font-medium text-[var(--warning)]">Real sending is off</p>
                <p className="mt-1 text-xs leading-5">
                  Set <code className="font-mono">EMAIL_SENDING_ENABLED=1</code> to allow real applications. Until
                  then the engine prepares everything and stops before sending.
                </p>
              </div>
            ) : null}
          </div>
        </SectionCard>

        <SectionCard title="Safety controls" description="Always on">
          <ul className="space-y-2 text-xs leading-5 muted">
            <li>Scope is limited to gmail.send. No message is read.</li>
            <li>Refresh tokens are encrypted with AES-256-GCM.</li>
            <li>Every send writes an audit row in email_logs.</li>
            <li>A daily limit and delay between messages apply.</li>
            <li>The emergency pause stops all sends immediately.</li>
          </ul>
          <Link href="/automation" className="btn btn-secondary mt-4 w-full">
            Open automation settings
          </Link>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Email log" description="Every send attempt" padded={false}>
          {logs.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm muted">No email activity yet.</p>
          ) : (
            <ul>
              {logs.map((entry) => (
                <li key={entry.id} className="table-row px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm">{entry.subject}</p>
                      <p className="truncate text-xs muted">
                        {entry.to_email} · {entry.provider} · {formatDate(entry.created_at)}
                      </p>
                      {entry.error ? <p className="mt-1 break-words text-xs text-[var(--danger)]">{entry.error}</p> : null}
                    </div>
                    <StatusBadge status={entry.status === "sent" ? "sent" : entry.status === "failed" ? "failed" : "queued"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
