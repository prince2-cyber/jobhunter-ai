import { NextResponse, type NextRequest } from "next/server";
import { getHealthReport } from "@/lib/health-report";

export const dynamic = "force-dynamic";

/**
 * Deployment health check.
 *
 * Public: returns only { ok } and the status code. The checks behind it are
 * cached for a minute, so repeated public calls do not hit Supabase or disk.
 * With "Authorization: Bearer <CRON_SECRET>": also lists which environment
 * variables are set (names only, never values), whether Supabase answers and
 * whether the portfolio PDF can be read.
 *
 * Returns 200 when every required variable is set and both checks pass,
 * 503 otherwise.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorized = Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`;

  const { report, fromCache, cacheAgeSeconds } = await getHealthReport();
  const status = report.ok ? 200 : 503;

  // Callers without the secret get the verdict only. A pass may be held
  // briefly by a CDN; a failure must not be, so a recovery shows at once.
  if (!authorized) {
    return NextResponse.json(
      { ok: report.ok },
      {
        status,
        headers: {
          "cache-control": report.ok ? "public, max-age=30, s-maxage=30" : "no-store",
        },
      },
    );
  }

  return NextResponse.json(
    { ...report, fromCache, cacheAgeSeconds },
    { status, headers: { "cache-control": "no-store" } },
  );
}
