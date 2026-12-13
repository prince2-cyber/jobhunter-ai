import type { DiscoveryAdapter, DiscoveryContext } from "./types";
import { remotiveAdapter } from "./remotive";
import { remoteOkAdapter } from "./remoteok";
import { companyFeedAdapter, weWorkRemotelyAdapter } from "./rss";
import { himalayasAdapter } from "./himalayas";
import { jobicyAdapter } from "./jobicy";
import { arbeitnowAdapter } from "./arbeitnow";
import { behanceAdapter, dribbbleAdapter, indeedAdapter, linkedinAdapter, wellfoundAdapter } from "./restricted";
import { log } from "@/lib/logger";

/** Order matters: the most reliable feeds run first. */
export const adapters: DiscoveryAdapter[] = [
  remotiveAdapter,
  remoteOkAdapter,
  weWorkRemotelyAdapter,
  himalayasAdapter,
  jobicyAdapter,
  arbeitnowAdapter,
  companyFeedAdapter,
  linkedinAdapter,
  wellfoundAdapter,
  indeedAdapter,
  behanceAdapter,
  dribbbleAdapter,
];

export function getAdapter(id: string): DiscoveryAdapter | undefined {
  return adapters.find((adapter) => adapter.id === id);
}

export interface SourceReport {
  source: string;
  name: string;
  fetched: number;
  available: boolean;
  error?: string;
  unavailable?: string;
}

/**
 * Runs every adapter concurrently. One failing source never stops the others.
 */
export async function runDiscovery(context: DiscoveryContext): Promise<{
  jobs: Awaited<ReturnType<DiscoveryAdapter["fetchJobs"]>>["jobs"];
  reports: SourceReport[];
}> {
  const results = await Promise.all(
    adapters.map(async (adapter) => {
      if (!adapter.available) {
        return {
          report: {
            source: adapter.id,
            name: adapter.name,
            fetched: 0,
            available: false,
            unavailable: adapter.note,
          } satisfies SourceReport,
          jobs: [],
        };
      }
      try {
        const result = await adapter.fetchJobs(context);
        return {
          report: {
            source: adapter.id,
            name: adapter.name,
            fetched: result.jobs.length,
            available: true,
            error: result.error,
            unavailable: result.unavailable,
          } satisfies SourceReport,
          jobs: result.jobs,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown error";
        log("error", "discovery.adapter_failed", { source: adapter.id, error: message });
        return {
          report: { source: adapter.id, name: adapter.name, fetched: 0, available: true, error: message } satisfies SourceReport,
          jobs: [],
        };
      }
    }),
  );

  return {
    jobs: results.flatMap((result) => result.jobs),
    reports: results.map((result) => result.report),
  };
}

export type { DiscoveryAdapter, DiscoveryContext };
