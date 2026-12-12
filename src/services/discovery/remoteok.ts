import type { RawJob } from "@/lib/types";
import { stripHtml } from "../text";
import { fetchJson, type DiscoveryAdapter, type DiscoveryContext, type DiscoveryResult } from "./types";

interface RemoteOkJob {
  id?: string | number;
  slug?: string;
  company?: string;
  position?: string;
  tags?: string[];
  description?: string;
  location?: string;
  url?: string;
  apply_url?: string;
  date?: string;
  salary_min?: number;
  salary_max?: number;
  legal?: string;
}

/**
 * Remote OK public JSON feed. The first array element is a legal notice, not a
 * job. Remote OK asks that listings link back to the original page.
 * Docs: https://remoteok.com/api
 */
export const remoteOkAdapter: DiscoveryAdapter = {
  id: "remoteok",
  name: "Remote OK",
  docsUrl: "https://remoteok.com/api",
  available: true,
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    try {
      const data = await fetchJson<RemoteOkJob[]>("https://remoteok.com/api", context.fetchImpl, context.signal);
      const jobs: RawJob[] = [];
      for (const item of Array.isArray(data) ? data : []) {
        if (!item.position || !item.company) continue;
        const url = item.url ?? (item.slug ? `https://remoteok.com/remote-jobs/${item.slug}` : null);
        if (!url) continue;
        const salary =
          item.salary_min || item.salary_max
            ? `USD ${item.salary_min ?? "?"} - ${item.salary_max ?? "?"}`
            : null;
        jobs.push({
          source: "remoteok",
          sourceJobId: String(item.id ?? item.slug ?? url),
          sourceUrl: url,
          company: item.company,
          title: item.position,
          location: item.location || "Remote",
          isRemote: true,
          employmentType: (item.tags ?? []).find((tag) => /full|part|contract|intern/i.test(tag)) ?? null,
          salaryText: salary,
          publishedAt: item.date ?? null,
          applicationMethod: "url",
          applicationUrl: item.apply_url ?? url,
          descriptionText: stripHtml(item.description ?? ""),
          raw: { tags: item.tags ?? [], provider: "remoteok" },
        });
      }
      return { jobs };
    } catch (error) {
      return { jobs: [], error: error instanceof Error ? error.message : "Remote OK request failed" };
    }
  },
};
