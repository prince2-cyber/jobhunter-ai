import type { RawJob } from "@/lib/types";
import { stripHtml } from "../text";
import { fetchJson, type DiscoveryAdapter, type DiscoveryContext, type DiscoveryResult } from "./types";

interface JobicyJob {
  id?: number | string;
  url?: string;
  jobTitle?: string;
  companyName?: string;
  jobGeo?: string;
  jobLevel?: string;
  jobType?: string[];
  jobIndustry?: string[];
  jobDescription?: string;
  jobExcerpt?: string;
  pubDate?: string;
}

interface JobicyResponse {
  jobs?: JobicyJob[];
}

/**
 * Jobicy public jobs API. We request the design industry, which is the closest
 * match to the owner's product/visual design focus.
 * Docs: https://jobi.cy/apidocs
 */
export const jobicyAdapter: DiscoveryAdapter = {
  id: "jobicy",
  name: "Jobicy",
  docsUrl: "https://jobi.cy/apidocs",
  available: true,
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    const url = "https://jobicy.com/api/jobs?count=50&industry=design";
    try {
      const data = await fetchJson<JobicyResponse>(url, context.fetchImpl, context.signal);
      const jobs: RawJob[] = [];
      for (const item of data.jobs ?? []) {
        if (!item.jobTitle || !item.companyName || !item.url) continue;
        jobs.push({
          source: "jobicy",
          sourceJobId: String(item.id ?? item.url),
          sourceUrl: item.url,
          company: item.companyName,
          title: item.jobTitle,
          location: item.jobGeo?.trim() || "Remote",
          isRemote: true,
          employmentType: item.jobType?.[0] ?? null,
          salaryText: null,
          publishedAt: item.pubDate ?? null,
          applicationMethod: "url",
          applicationUrl: item.url,
          descriptionText: stripHtml(item.jobDescription ?? item.jobExcerpt ?? ""),
          raw: { level: item.jobLevel, industry: item.jobIndustry, provider: "jobicy" },
        });
      }
      return { jobs };
    } catch (error) {
      return { jobs: [], error: error instanceof Error ? error.message : "Jobicy request failed" };
    }
  },
};