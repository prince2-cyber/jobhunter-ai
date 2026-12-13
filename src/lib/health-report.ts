import { portfolioExists } from "@/services/portfolio";
import { errorMessage } from "@/lib/logger";

/**
 * Checks behind /api/health, with a short cache.
 *
 * Public callers of the route should not be able to make the app query
 * Supabase and read the PDF on every request, so one run of the checks is
 * reused, and parallel callers share the run in progress. A passing verdict
 * is kept for a minute; a failing one is kept for a few seconds only.
 */

/** A passing verdict is reused for a minute. Keeps public calls cheap. */
const PASS_TTL_MS = 60_000;
/** A failing verdict expires fast, so a recovery or a new outage shows up soon. */
const FAIL_TTL_MS = 5_000;

function ttlFor(report: HealthReport): number {
  return report.ok ? PASS_TTL_MS : FAIL_TTL_MS;
}

const REQUIRED = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CRON_SECRET",
] as const;

const OPTIONAL = [
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "TOKEN_ENCRYPTION_KEY",
  "EMAIL_SENDING_ENABLED",
  "RESEND_API_KEY",
  "NOTIFICATION_FROM_EMAIL",
  "COMPANY_FEED_URLS",
] as const;

export interface HealthCheck {
  ok: boolean;
  detail: string;
}

export interface HealthReport {
  ok: boolean;
  checkedAt: string;
  environment: string;
  env: {
    required: Record<string, boolean>;
    optional: Record<string, boolean>;
    missingRequired: string[];
  };
  checks: {
    supabase: HealthCheck & { required: true };
    portfolioFile: HealthCheck & { required: true };
    portfolioUrl: HealthCheck & { required: false; url: string };
  };
}

let cached: { at: number; report: HealthReport } | null = null;
let inFlight: Promise<HealthReport> | null = null;

/** Forget the cached verdict. Used by the tests. */
export function clearHealthCache() {
  cached = null;
  inFlight = null;
}

function hasValue(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

async function checkSupabase(): Promise<HealthCheck> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return { ok: false, detail: "NEXT_PUBLIC_SUPABASE_URL is not set" };

  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/health`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return { ok: response.ok, detail: `HTTP ${response.status}` };
  } catch (error) {
    return { ok: false, detail: errorMessage(error) };
  }
}

async function checkPortfolioUrl(baseUrl: string): Promise<HealthCheck> {
  if (!baseUrl) return { ok: false, detail: "NEXT_PUBLIC_APP_URL is not set" };
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/portfolio/PORTFOLIO.pdf`, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return { ok: response.ok, detail: `HTTP ${response.status}` };
  } catch (error) {
    return { ok: false, detail: errorMessage(error) };
  }
}

async function buildReport(): Promise<HealthReport> {
  const required = Object.fromEntries(REQUIRED.map((name) => [name, hasValue(name)]));
  const optional = Object.fromEntries(OPTIONAL.map((name) => [name, hasValue(name)]));
  const missingRequired = REQUIRED.filter((name) => !required[name]);

  const [supabase, portfolioFile, portfolioUrl] = await Promise.all([
    checkSupabase(),
    portfolioExists().then((exists) => ({
      ok: exists,
      detail: exists ? "public/portfolio/PORTFOLIO.pdf" : "File not found or empty",
    })),
    checkPortfolioUrl(process.env.NEXT_PUBLIC_APP_URL ?? ""),
  ]);

  return {
    ok: missingRequired.length === 0 && supabase.ok && portfolioFile.ok,
    checkedAt: new Date().toISOString(),
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    env: { required, optional, missingRequired },
    checks: {
      supabase: { required: true, ...supabase },
      portfolioFile: { required: true, ...portfolioFile },
      // Informational: the serverless bundle may not serve /public the same way.
      portfolioUrl: {
        required: false,
        url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/portfolio/PORTFOLIO.pdf`,
        ...portfolioUrl,
      },
    },
  };
}

/** One run of the checks per cache window, and one at a time. */
export async function getHealthReport(): Promise<{
  report: HealthReport;
  fromCache: boolean;
  cacheAgeSeconds: number;
}> {
  if (cached && Date.now() - cached.at < ttlFor(cached.report)) {
    return {
      report: cached.report,
      fromCache: true,
      cacheAgeSeconds: Math.round((Date.now() - cached.at) / 1000),
    };
  }

  if (!inFlight) {
    inFlight = buildReport()
      .then((report) => {
        cached = { at: Date.now(), report };
        return report;
      })
      .finally(() => {
        inFlight = null;
      });
  }

  return { report: await inFlight, fromCache: false, cacheAgeSeconds: 0 };
}
