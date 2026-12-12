import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRuns } from "@/lib/queries";
import { PageHeader, SectionCard, StatusBadge, formatDate } from "@/components/ui";
import { RunAutomationButton } from "@/components/run-automation-button";
import { adapters } from "@/services/discovery";
import { portfolioExists } from "@/services/portfolio";
import { isGmailConfigured, isOpenAIConfigured } from "@/lib/env";
import { togglePause, updateAutomation } from "./actions";

export const dynamic = "force-dynamic";

export default async function AutomationPage() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  const [{ data: settings }, runs, account, hasPortfolio] = await Promise.all([
    supabase.from("automation_settings").select("*").eq("user_id", user.id).maybeSingle(),
    getRuns(supabase, user.id, 10),
    supabase.from("connected_accounts_safe").select("status, account_email").eq("user_id", user.id).maybeSingle(),
    portfolioExists(),
  ]);

  const sendingEnabled =
    process.env.EMAIL_SENDING_ENABLED === "1" || process.env.EMAIL_SENDING_ENABLED === "true";
  const paused = settings?.paused ?? false;

  const readiness = [
    { label: "Supabase service role key", ok: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) },
    { label: "Gmail connected", ok: account.data?.status === "active" },
    { label: "Gmail OAuth configured", ok: isGmailConfigured() },
    { label: "Portfolio PDF present", ok: hasPortfolio },
    { label: "Real sending enabled", ok: sendingEnabled },
    { label: "OpenAI key configured", ok: isOpenAIConfigured(), optional: true },
    { label: "Cron secret configured", ok: Boolean(process.env.CRON_SECRET) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Engine"
        title="Automation"
        description="The pipeline runs daily at 06:30 Africa/Harare on Vercel Cron. You can also start a run by hand."
        actions={<RunAutomationButton />}
      />

      {paused ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_7%,transparent)] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[var(--danger)]">Emergency pause is on</p>
            <p className="text-xs muted">No email will leave the account while this switch is on.</p>
          </div>
          <form action={togglePause}>
            <input type="hidden" name="pause" value="0" />
            <button type="submit" className="btn btn-secondary">
              Resume automation
            </button>
          </form>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <form action={updateAutomation} className="surface space-y-4 p-5">
          <h2 className="text-sm font-semibold">Sending rules</h2>

          <label className="flex items-start gap-2.5 rounded-lg border border-[var(--border)] p-3">
            <input type="checkbox" name="auto_send" defaultChecked={settings?.auto_send ?? true} className="mt-0.5" />
            <span>
              <span className="block text-sm">Fully automatic sending</span>
              <span className="mt-0.5 block text-xs muted">
                Send without review when every eligibility check, the destination check and the document check pass.
              </span>
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="daily_limit">
                Daily sending limit
              </label>
              <input
                id="daily_limit"
                name="daily_limit"
                type="number"
                min={0}
                max={50}
                className="field"
                defaultValue={settings?.daily_limit ?? 5}
              />
            </div>
            <div>
              <label className="label" htmlFor="delay_seconds">
                Delay between sends (seconds)
              </label>
              <input
                id="delay_seconds"
                name="delay_seconds"
                type="number"
                min={0}
                max={3600}
                className="field"
                defaultValue={settings?.delay_seconds ?? 90}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="notify_email">
              Daily summary email (optional)
            </label>
            <input
              id="notify_email"
              name="notify_email"
              type="email"
              className="field"
              placeholder="you@example.com"
              defaultValue={settings?.notify_email ?? ""}
            />
            <p className="mt-1 text-xs faint">Sent through Resend when RESEND_API_KEY is set.</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <p className="text-xs faint">Never sends to guessed addresses.</p>
            <button type="submit" className="btn btn-primary">
              Save settings
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <SectionCard title="Readiness" description="Checks read from the running server">
            <ul className="space-y-2">
              {readiness.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 text-xs">
                  <span className={item.ok ? "" : "muted"}>
                    {item.label}
                    {item.optional ? <span className="faint"> (optional)</span> : null}
                  </span>
                  <span className={item.ok ? "text-[var(--success)]" : "text-[var(--warning)]"}>
                    {item.ok ? "Ready" : "Missing"}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard title="Emergency stop" description="Stops every outgoing message">
            {paused ? (
              <p className="text-xs muted">Automation is paused. Use the banner above to resume.</p>
            ) : (
              <form action={togglePause}>
                <input type="hidden" name="pause" value="1" />
                <button type="submit" className="btn btn-danger w-full">
                  Pause all automation
                </button>
              </form>
            )}
          </SectionCard>
        </div>
      </div>

      <SectionCard title="Discovery sources" description="Availability is real, not simulated" padded={false}>
        <ul>
          {adapters.map((adapter) => (
            <li key={adapter.id} className="table-row flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-sm">{adapter.name}</p>
                <p className="truncate text-xs faint">{adapter.note ?? "Public feed, no credentials needed."}</p>
              </div>
              <span className={`badge ${adapter.available ? "badge-success" : ""}`}>
                {adapter.available ? "Active" : "Needs partner access"}
              </span>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Recent runs" description="Last ten executions" padded={false}>
        {runs.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm muted">No runs yet.</p>
        ) : (
          <ul>
            {runs.map((run) => (
              <li key={run.id} className="table-row px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm">{formatDate(run.started_at)} · {run.trigger}</p>
                    <p className="text-xs muted">
                      fetched {run.stats?.fetched ?? 0} · new {run.stats?.inserted ?? 0} · qualified{" "}
                      {run.stats?.qualified ?? 0} · sent {run.stats?.sent ?? 0} · action required{" "}
                      {run.stats?.actionRequired ?? 0}
                    </p>
                    {run.error ? <p className="mt-1 text-xs text-[var(--danger)]">{run.error}</p> : null}
                  </div>
                  <StatusBadge status={run.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
