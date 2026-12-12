import { emailDomain, isDisposableEmail, isFreeEmailDomain } from "./text";

/**
 * Destination verification.
 *
 * An email address is only usable when it came from the source listing itself
 * and can be traced back to that listing. Guessed addresses (firstname@,
 * hr@ built from a domain) are never produced by this module.
 */

export interface DestinationJob {
  sourceUrl: string;
  applicationMethod: string;
  applicationEmail: string | null;
  applicationUrl: string | null;
  company: string;
}

export interface DestinationResult {
  ok: boolean;
  email: string | null;
  reason: string;
  method: "domain_match" | "page_verification" | "none";
}

export function registrableDomain(host: string): string {
  const clean = host.toLowerCase().replace(/^www\./, "").split(":")[0] ?? "";
  const parts = clean.split(".").filter(Boolean);
  if (parts.length <= 2) return clean;
  const twoLevelSuffixes = new Set(["co.zw", "co.uk", "com.au", "co.za", "com.br", "co.in"]);
  const lastTwo = parts.slice(-2).join(".");
  if (twoLevelSuffixes.has(lastTwo)) return parts.slice(-3).join(".");
  return lastTwo;
}

function sameDomain(a: string, b: string): boolean {
  return Boolean(a) && Boolean(b) && registrableDomain(a) === registrableDomain(b);
}

async function emailPresentOnPage(email: string, url: string, fetchImpl: typeof fetch): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    const response = await fetchImpl(url, {
      headers: { "User-Agent": "JOBHUNTER-AI/1.0 (application destination verification)" },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    if (!response.ok) return false;
    const text = (await response.text()).toLowerCase();
    return text.includes(email.toLowerCase());
  } catch {
    return false;
  }
}

export async function verifyDestination(
  job: DestinationJob,
  fetchImpl: typeof fetch = fetch,
): Promise<DestinationResult> {
  if (!job.applicationEmail) {
    return {
      ok: false,
      email: null,
      reason:
        job.applicationUrl
          ? "The employer asks for an application through their website form. Open the listing, complete the form, then mark this application as sent."
          : "No application email or link was published with this vacancy.",
      method: "none",
    };
  }
  if (isDisposableEmail(job.applicationEmail)) {
    return { ok: false, email: null, reason: "Application email uses a disposable domain.", method: "none" };
  }

  let sourceHost = "";
  try {
    sourceHost = new URL(job.sourceUrl).hostname;
  } catch {
    sourceHost = "";
  }
  const emailHost = emailDomain(job.applicationEmail);

  if (!isFreeEmailDomain(job.applicationEmail) && sameDomain(emailHost, sourceHost)) {
    return {
      ok: true,
      email: job.applicationEmail,
      reason: `Email domain ${emailHost} matches the listing source ${sourceHost}.`,
      method: "domain_match",
    };
  }

  const present = sourceHost ? await emailPresentOnPage(job.applicationEmail, job.sourceUrl, fetchImpl) : false;
  if (present) {
    return {
      ok: true,
      email: job.applicationEmail,
      reason: "Email address appears on the official listing page.",
      method: "page_verification",
    };
  }

  return {
    ok: false,
    email: null,
    reason: `Could not verify ${job.applicationEmail} against ${job.sourceUrl}. Apply manually to be safe.`,
    method: "none",
  };
}

export { sameDomain };
