import type { RawJob } from "@/lib/types";
import { stripHtml } from "../text";
import { fetchText, type DiscoveryAdapter, type DiscoveryContext, type DiscoveryResult } from "./types";

interface RssItem {
  title: string;
  link: string;
  description: string;
  pubDate: string | null;
  guid: string | null;
  region: string | null;
}

function pickTag(xml: string, tag: string): string {
  const cdata = new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>`, "i").exec(xml);
  if (cdata?.[1]) return cdata[1].trim();
  const plain = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(xml);
  return plain?.[1]?.trim() ?? "";
}

/** Minimal RSS 2.0 parser. Enough for job feeds, with no extra dependency. */
export function parseRss(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    const title = stripHtml(pickTag(block, "title"));
    const link = pickTag(block, "link") || pickTag(block, "guid");
    if (!title || !link) continue;
    const pubDateRaw = pickTag(block, "pubDate");
    const parsed = pubDateRaw ? new Date(pubDateRaw) : null;
    items.push({
      title,
      link,
      description: stripHtml(pickTag(block, "description")),
      pubDate: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
      guid: pickTag(block, "guid") || null,
      region: pickTag(block, "region") || null,
    });
  }
  return items;
}

const WWR_FEEDS = [
  { url: "https://weworkremotely.com/categories/remote-design-jobs.rss", label: "design" },
  { url: "https://weworkremotely.com/categories/remote-product-jobs.rss", label: "product" },
  { url: "https://weworkremotely.com/categories/remote-customer-support-jobs.rss", label: "customer support" },
];

function splitCompanyTitle(title: string): { company: string; role: string } {
  // We Work Remotely titles look like "Company: Job Title".
  const separator = title.indexOf(":");
  if (separator > 0 && separator < title.length - 2) {
    return { company: title.slice(0, separator).trim(), role: title.slice(separator + 1).trim() };
  }
  return { company: "", role: title.trim() };
}

/** Official We Work Remotely RSS feeds. */
export const weWorkRemotelyAdapter: DiscoveryAdapter = {
  id: "weworkremotely",
  name: "We Work Remotely",
  docsUrl: "https://weworkremotely.com/remote-job-rss-feed",
  available: true,
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    const jobs: RawJob[] = [];
    const errors: string[] = [];
    for (const feed of WWR_FEEDS) {
      try {
        const xml = await fetchText(feed.url, context.fetchImpl, context.signal);
        for (const item of parseRss(xml)) {
          const { company, role } = splitCompanyTitle(item.title);
          jobs.push({
            source: "weworkremotely",
            sourceJobId: item.guid ?? item.link,
            sourceUrl: item.link,
            company: company || "We Work Remotely listing",
            title: role,
            location: item.region ? `Remote (${item.region})` : "Remote",
            isRemote: true,
            publishedAt: item.pubDate,
            applicationMethod: "url",
            applicationUrl: item.link,
            descriptionText: item.description,
            raw: { feed: feed.label, provider: "weworkremotely" },
          });
        }
      } catch (error) {
        errors.push(`${feed.label}: ${error instanceof Error ? error.message : "failed"}`);
      }
    }
    return errors.length > 0 && jobs.length === 0
      ? { jobs, error: errors.join("; ") }
      : { jobs, error: errors.length > 0 ? errors.join("; ") : undefined };
  },
};

/**
 * Generic RSS adapter for company career pages and other compliant feeds.
 * Configure with COMPANY_FEED_URLS (comma-separated RSS/Atom URLs).
 */
export const companyFeedAdapter: DiscoveryAdapter = {
  id: "company_feed",
  name: "Company career feeds",
  docsUrl: "https://www.rssboard.org/rss-specification",
  available: true,
  note: "Set COMPANY_FEED_URLS to your target companies' official job RSS feeds.",
  async fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult> {
    const urls = (process.env.COMPANY_FEED_URLS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value) => /^https?:\/\//i.test(value));
    if (urls.length === 0) {
      return { jobs: [], unavailable: "No company feeds configured (COMPANY_FEED_URLS is empty)." };
    }
    const jobs: RawJob[] = [];
    const errors: string[] = [];
    for (const url of urls.slice(0, 10)) {
      try {
        const xml = await fetchText(url, context.fetchImpl, context.signal);
        const host = new URL(url).hostname.replace(/^www\./, "");
        for (const item of parseRss(xml)) {
          const { company, role } = splitCompanyTitle(item.title);
          jobs.push({
            source: "company_feed",
            sourceJobId: item.guid ?? item.link,
            sourceUrl: item.link,
            company: company || host.split(".")[0] || host,
            title: role,
            location: /remote|anywhere/i.test(item.description) || /remote/i.test(item.title) ? "Remote" : "See listing",
            isRemote: /remote|anywhere/i.test(`${item.title} ${item.description}`),
            publishedAt: item.pubDate,
            applicationMethod: "url",
            applicationUrl: item.link,
            descriptionText: item.description,
            raw: { feedUrl: url, provider: "company_feed" },
          });
        }
      } catch (error) {
        errors.push(`${url}: ${error instanceof Error ? error.message : "failed"}`);
      }
    }
    return { jobs, error: errors.length > 0 ? errors.join("; ") : undefined };
  },
};
