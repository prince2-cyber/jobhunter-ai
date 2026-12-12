import type { RawJob } from "@/lib/types";
import { stripHtml } from "../text";
import { fetchJson, type DiscoveryAdapter, type DiscoveryContext, type DiscoveryResult } from "./types";

interface HimalayasJob {
  title?: string;
  companyName?: string;
  companyname?: string;
  company?: string;
  description?: string;
  excerpt?: string;
  applicationLink?: string;
  application_link?: string;
  guid?: string;
  pubDate?: string;
  publicationDate?: string;
  publishedDate?: string;
  locationRestrictions?: string[];
  countries?: string[];
  employmentType?: string;
  seniority?: string[];
  minSalary?: number;
  maxSalary?: number;
  currency?: string;
  salary?: string;
  url?: string;
}

interface HimalayasResponse {
  jobs?: HimalayasJob[];
  data?: HimalayasJob[];
}

/**
 * Himalayas public jobs API. The response shape changes from time to time, so
 * every field is read defensively and malformed records are skipped.
 * Docs: https://himalayas.app/jobs/api
 */
export const himalayasAdapter: DiscoveryAdapter = {
  id: "himalayas",
  name: "Himalayas",
  docsUrl: "https://himalayas.app/jobs/api",
  available: true,
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    try {
      const data = await fetchJson<HimalayasResponse>(
        "https://himalayas.app/jobs/api?limit=50",
        context.fetchImpl,
        context.signal,
      );
      const records = Array.isArray(data.jobs) ? data.jobs : Array.isArray(data.data) ? data.data : [];
      const jobs: RawJob[] = [];
      for (const item of records) {
        const title = item.title?.trim();
        const company = (item.companyName ?? item.companyname ?? item.company)?.trim();
        const url = item.applicationLink ?? item.application_link ?? item.url ?? item.guid;
        if (!title || !company || !url) continue;
        const restrictions = item.locationRestrictions ?? item.countries ?? [];
        const salary =
          item.salary ??
          (item.minSalary || item.maxSalary
            ? `${item.currency ?? "USD"} ${item.minSalary ?? "?"} - ${item.maxSalary ?? "?"}`
            : null);
        jobs.push({
          source: "himalayas",
          sourceJobId: item.guid ?? url,
          sourceUrl: url,
          company,
          title,
          location: restrictions.length > 0 ? `Remote (${restrictions.join(", ")})` : "Remote",
          isRemote: true,
          employmentType: item.employmentType ?? null,
          salaryText: salary,
          publishedAt: item.pubDate ?? item.publicationDate ?? item.publishedDate ?? null,
          applicationMethod: "url",
          applicationUrl: url,
          descriptionText: stripHtml(item.description ?? item.excerpt ?? ""),
          raw: { seniority: item.seniority ?? [], provider: "himalayas" },
        });
      }
      return { jobs };
    } catch (error) {
      return { jobs: [], error: error instanceof Error ? error.message : "Himalayas request failed" };
    }
  },
};
