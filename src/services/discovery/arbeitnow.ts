import type { RawJob } from "@/lib/types";
import { stripHtml } from "../text";
import { fetchJson, type DiscoveryAdapter, type DiscoveryContext, type DiscoveryResult } from "./types";

interface ArbeitnowJob {
  slug?: string;
  company_name?: string;
  title?: string;
  description?: string;
  remote?: boolean;
  url?: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
  created_at?: number;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJob[];
}

/**
 * Arbeitnow public job-board API. We keep only remote roles; the scoring and
 * eligibility layers handle the rest.
 * Docs: https://www.arbeitnow.com/api/job-board-api
 */
export const arbeitnowAdapter: DiscoveryAdapter = {
  id: "arbeitnow",
  name: "Arbeitnow",
  docsUrl: "https://www.arbeitnow.com/api/job-board-api",
  available: true,
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    try {
      const data = await fetchJson<ArbeitnowResponse>(
        "https://www.arbeitnow.com/api/job-board-api",
        context.fetchImpl,
        context.signal,
      );
      const jobs: RawJob[] = [];
      for (const item of data.data ?? []) {
        if (!item.title || !item.company_name || !item.url) continue;
        if (!item.remote) continue;
        const publishedAt =
          typeof item.created_at === "number"
            ? new Date(item.created_at * 1000).toISOString()
            : null;
        jobs.push({
          source: "arbeitnow",
          sourceJobId: item.slug ?? item.url,
          sourceUrl: item.url,
          company: item.company_name,
          title: item.title,
          location: item.location?.trim() || "Remote",
          isRemote: true,
          employmentType: item.job_types?.[0] ?? null,
          salaryText: null,
          publishedAt,
          applicationMethod: "url",
          applicationUrl: item.url,
          descriptionText: stripHtml(item.description ?? ""),
          raw: { tags: item.tags ?? [], provider: "arbeitnow" },
        });
      }
      return { jobs };
    } catch (error) {
      return { jobs: [], error: error instanceof Error ? error.message : "Arbeitnow request failed" };
    }
  },
};