import { log } from "@/lib/logger";
import type { RunStats } from "@/lib/types";

export interface SummaryInput {
  to: string;
  stats: RunStats;
  runDate: string;
  status: string;
  dashboardUrl: string;
}

export function buildSummaryText(input: SummaryInput): string {
  const { stats } = input;
  return [
    `JOBHUNTER AI daily summary — ${input.runDate}`,
    `Run status: ${input.status}`,
    "",
    `Jobs discovered: ${stats.fetched}`,
    `New after de-duplication: ${stats.inserted}`,
    `Evaluated: ${stats.evaluated}`,
    `Qualified: ${stats.qualified}`,
    `Rejected: ${stats.rejected}`,
    `Applications sent: ${stats.sent}`,
    `Action required: ${stats.actionRequired}`,
    `Failed: ${stats.failed}`,
    "",
    "Sources:",
    ...stats.sources.map(
      (source) =>
        `- ${source.source}: ${source.fetched}${source.error ? ` (error: ${source.error})` : source.unavailable ? ` (unavailable: ${source.unavailable})` : ""}`,
    ),
    "",
    `Open the dashboard: ${input.dashboardUrl}`,
  ].join("\n");
}

/** Optional email notification through Resend. Failure never breaks the run. */
export async function sendDailySummary(input: SummaryInput): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFICATION_FROM_EMAIL;
  if (!apiKey || !from) return false;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `JOBHUNTER AI <${from}>`,
        to: [input.to],
        subject: `Daily summary ${input.runDate}: ${input.stats.sent} sent, ${input.stats.qualified} qualified`,
        text: buildSummaryText(input),
      }),
    });
    if (!response.ok) {
      log("warn", "notify.failed", { status: response.status });
      return false;
    }
    return true;
  } catch (error) {
    log("warn", "notify.error", { error: error instanceof Error ? error.message : "unknown" });
    return false;
  }
}
