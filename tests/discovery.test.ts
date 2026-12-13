import { describe, expect, it, vi } from "vitest";
import { runDiscovery } from "@/services/discovery";
import { weWorkRemotelyAdapter } from "@/services/discovery/rss";

const RSS_SAMPLE = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <title>Jobs</title>
    <item>
      <title>Acme: Product Designer</title>
      <link>https://acme.com/jobs/1</link>
      <description>Remote product design role.</description>
      <pubDate>Mon, 15 Jun 2026 09:00:00 GMT</pubDate>
      <guid>https://acme.com/jobs/1</guid>
    </item>
  </channel>
</rss>`;

describe("runDiscovery", () => {
  it("reports inactive adapters as unavailable, not failed", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 404 }));
    const { reports } = await runDiscovery({ roleKeywords: ["designer"], since: "2026-06-01T00:00:00.000Z", fetchImpl });
    const inactive = reports.filter((report) => !report.available);
    expect(inactive.length).toBeGreaterThan(0);
    for (const report of inactive) {
      expect(report.error).toBeUndefined();
      expect(report.unavailable).toBeTruthy();
    }
  });

  it("does not treat an unconfigured company feed as a failure", async () => {
    delete process.env.COMPANY_FEED_URLS;
    const fetchImpl = vi.fn(async () => new Response("", { status: 404 }));
    const { reports } = await runDiscovery({ roleKeywords: ["designer"], since: "2026-06-01T00:00:00.000Z", fetchImpl });
    const company = reports.find((report) => report.source === "company_feed");
    expect(company).toBeDefined();
    expect(company?.error).toBeUndefined();
    expect(company?.unavailable).toBeTruthy();
  });
});

describe("weWorkRemotelyAdapter", () => {
  it("uses the customer-support feed URL and reports no error", async () => {
    const seenUrls: string[] = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      seenUrls.push(String(input));
      return new Response(RSS_SAMPLE, { status: 200, headers: { "Content-Type": "application/rss+xml" } });
    });
    const result = await weWorkRemotelyAdapter.fetchJobs({
      roleKeywords: ["designer"],
      since: "2026-06-01T00:00:00.000Z",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.error).toBeUndefined();
    expect(result.jobs.length).toBeGreaterThan(0);
    expect(seenUrls.some((url) => url.includes("remote-customer-support-jobs.rss"))).toBe(true);
    expect(seenUrls.some((url) => url.includes("remote-support-jobs.rss"))).toBe(false);
  });
});