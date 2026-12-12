import type { ApplicationMethod, RawJob } from "@/lib/types";
import {
  collapseWhitespace,
  dedupeHash,
  extractEmails,
  normalizeCompany,
  normalizeTitle,
  stripHtml,
  truncate,
} from "./text";

export interface NormalizedJob {
  source: RawJob["source"];
  sourceJobId: string;
  sourceUrl: string;
  company: string;
  companyNormalized: string;
  title: string;
  titleNormalized: string;
  location: string;
  isRemote: boolean;
  employmentType: string | null;
  salaryText: string | null;
  publishedAt: string | null;
  applicationMethod: ApplicationMethod;
  applicationUrl: string | null;
  applicationEmail: string | null;
  descriptionText: string;
  raw: Record<string, unknown>;
  dedupeHash: string;
}

const URL_RE = /https?:\/\/[^\s<>"')]+/gi;

/** Decision order: explicit email > official application URL > form > unknown. */
function resolveApplication(
  job: RawJob,
): Pick<NormalizedJob, "applicationMethod" | "applicationUrl" | "applicationEmail"> {
  const fromDescription = extractEmails(job.descriptionText).filter(
    (email) => !email.startsWith("noreply") && !email.startsWith("no-reply"),
  );
  const declaredEmail = job.applicationEmail?.toLowerCase().trim() ?? null;
  const email = declaredEmail && declaredEmail.includes("@") ? declaredEmail : (fromDescription[0] ?? null);

  const url =
    job.applicationUrl?.trim() ||
    (job.sourceUrl?.match(URL_RE)?.[0] ?? null) ||
    job.sourceUrl ||
    null;

  const method: ApplicationMethod = job.applicationMethod ?? (email ? "email" : url ? "url" : "unknown");

  // Only trust an email when the adapter or the description actually provides one.
  return {
    applicationMethod: method === "email" && !email ? "url" : method,
    applicationUrl: url,
    applicationEmail: email,
  };
}

export function normalizeJob(job: RawJob, now: Date = new Date()): NormalizedJob | null {
  const title = collapseWhitespace(job.title ?? "");
  const company = collapseWhitespace(job.company ?? "");
  const sourceUrl = (job.sourceUrl ?? "").trim();
  if (!title || !company || !sourceUrl) return null;
  if (!/^https?:\/\//i.test(sourceUrl)) return null;

  const descriptionText = truncate(stripHtml(job.descriptionText ?? ""), 12000);
  const published = job.publishedAt ? new Date(job.publishedAt) : null;
  const publishedAt =
    published && !Number.isNaN(published.getTime()) && published.getTime() <= now.getTime() + 86_400_000
      ? published.toISOString()
      : null;

  const application = resolveApplication({ ...job, descriptionText });

  return {
    source: job.source,
    sourceJobId: collapseWhitespace(job.sourceJobId) || sourceUrl,
    sourceUrl,
    company,
    companyNormalized: normalizeCompany(company),
    title,
    titleNormalized: normalizeTitle(title),
    location: collapseWhitespace(job.location ?? "") || (job.isRemote ? "Remote" : "Not specified"),
    isRemote: job.isRemote,
    employmentType: job.employmentType?.trim() || null,
    salaryText: job.salaryText?.trim() || null,
    publishedAt,
    applicationMethod: application.applicationMethod,
    applicationUrl: application.applicationUrl,
    applicationEmail: application.applicationEmail,
    descriptionText,
    raw: job.raw ?? {},
    dedupeHash: dedupeHash(company, title),
  };
}

/** Removes duplicates inside one batch, keeping the earliest publication. */
export function dedupeJobs<T extends { dedupeHash: string; publishedAt: string | null }>(jobs: T[]): {
  unique: T[];
  duplicates: number;
} {
  const seen = new Map<string, T>();
  let duplicates = 0;
  for (const job of jobs) {
    const existing = seen.get(job.dedupeHash);
    if (!existing) {
      seen.set(job.dedupeHash, job);
      continue;
    }
    duplicates += 1;
    if (job.publishedAt && (!existing.publishedAt || job.publishedAt < existing.publishedAt)) {
      seen.set(job.dedupeHash, job);
    }
  }
  return { unique: [...seen.values()], duplicates };
}
