import type { DiscoveryAdapter, DiscoveryResult } from "./types";

/**
 * Sources without a public, permitted jobs API.
 *
 * These adapters are intentionally inactive. Scraping them would bypass their
 * terms of service, so the platform reports the real state instead of faking
 * results. Turn one on only after you hold official API or partner access:
 * add the credentials to the environment and replace `fetchJobs`.
 */

function unavailableAdapter(
  id: string,
  name: string,
  docsUrl: string,
  reason: string,
): DiscoveryAdapter {
  return {
    id,
    name,
    docsUrl,
    available: false,
    note: reason,
    async fetchJobs(): Promise<DiscoveryResult> {
      return { jobs: [], unavailable: reason };
    },
  };
}

export const linkedinAdapter = unavailableAdapter(
  "linkedin",
  "LinkedIn",
  "https://developer.linkedin.com/",
  "LinkedIn has no public job-search API. Enable after approval for the LinkedIn Jobs partner programme.",
);

export const wellfoundAdapter = unavailableAdapter(
  "wellfound",
  "Wellfound",
  "https://wellfound.com/",
  "Wellfound has no public jobs API. Jobs can be added manually or through a company RSS feed.",
);

export const indeedAdapter = unavailableAdapter(
  "indeed",
  "Indeed",
  "https://opensource.indeedeng.io/api-documentation/",
  "Indeed requires a publisher account and API key. Add INDEED_PUBLISHER_ID after approval.",
);

export const behanceAdapter = unavailableAdapter(
  "behance",
  "Behance",
  "https://www.behance.net/",
  "Behance has no public jobs feed for applications. Use it as a portfolio channel, not a job source.",
);

export const dribbbleAdapter = unavailableAdapter(
  "dribbble",
  "Dribbble",
  "https://dribbble.com/jobs",
  "Dribbble jobs require an API partner agreement. Not enabled by default.",
);
