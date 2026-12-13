import { NextResponse, type NextRequest } from "next/server";
import { portfolioExists } from "@/services/portfolio";
import { errorMessage } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Deployment health check.
 *
 * Public: returns only { ok } and the status code.
 * With "Authorization: Bearer <CRON_SECRET>": also lists which environment
 * variables are set (names only, never values), whether Supabase answers and
 * whether the portfolio PDF can be read.
 *
 * Returns 200 when every required variable is set and both checks pass,
 * 503 otherwise.
 */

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

function hasValue(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

async function checkSupabase(): Promise<{ ok: boolean; detail: string }> {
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

async function checkPortfolioUrl(baseUrl: string): Promise<{ ok: boolean; detail: string }> {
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

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorized = Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`;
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

  const ok =
    missingRequired.length === 0 && supabase.ok && portfolioFile.ok;
  const status = ok ? 200 : 503;
  const headers = { "cache-control": "no-store" };

  // Callers without the secret get the verdict only.
  if (!authorized) {
    return NextResponse.json({ ok }, { status, headers });
  }

  return NextResponse.json(
    {
      ok,
      checkedAt: new Date().toISOString(),
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
      env: { required, optional, missingRequired },
      checks: {
        supabase: { required: true, ...supabase },
        portfolioFile: { required: true, ...portfolioFile },
        // Informational: the serverless bundle may not serve /public the same way.
        portfolioUrl: { required: false, url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/portfolio/PORTFOLIO.pdf`, ...portfolioUrl },
      },
    },
    { status, headers },
  );
}
