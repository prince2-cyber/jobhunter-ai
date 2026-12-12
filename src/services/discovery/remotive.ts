import type { RawJob } from "@/lib/types";
import { stripHtml } from "../text";
import { fetchJson, type DiscoveryAdapter, type DiscoveryContext, type DiscoveryResult } from "./types";

interface RemotiveJob {
  id?: number | string;
  url?: string;
  title?: string;
  company_name?: string;
  category?: string;
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

interface RemotiveResponse {
  jobs?: RemotiveJob[];
}

/**
 * Remotive public API. Personal job-search use only, with attribution back to
 * the listing URL. Docs: https://remotive.com/api/remote-jobs
 */
export const remotiveAdapter: DiscoveryAdapter = {
  id: "remotive",
  name: "Remotive",
  docsUrl: "https://remotive.com/api/remote-jobs",
  available: true,
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    const url = "https://remotive.com/api/remote-jobs?category=design&limit=50";
    try {
      const data = await fetchJson<RemotiveResponse>(url, context.fetchImpl, context.signal);
      const jobs: RawJob[] = [];
      for (const item of data.jobs ?? []) {
        if (!item.title || !item.company_name || !item.url) continue;
        jobs.push({
          source: "remotive",
          sourceJobId: String(item.id ?? item.url),
          sourceUrl: item.url,
          company: item.company_name,
          title: item.title,
          location: item.candidate_required_location ?? "Remote",
          isRemote: true,
          employmentType: item.job_type ?? null,
          salaryText: item.salary ?? null,
          publishedAt: item.publication_date ?? null,
          applicationMethod: "url",
          applicationUrl: item.url,
          descriptionText: stripHtml(item.description ?? ""),
          raw: { category: item.category, provider: "remotive" },
        });
      }
      return { jobs };
    } catch (error) {
      return { jobs: [], error: error instanceof Error ? error.message : "Remotive request failed" };
    }
  },
};
