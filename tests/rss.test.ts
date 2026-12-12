import { describe, expect, it } from "vitest";
import { parseRss } from "@/services/discovery/rss";

const sample = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <title>Jobs</title>
    <item>
      <title>Acme: Product Designer</title>
      <link>https://acme.com/jobs/1</link>
      <description><![CDATA[Design with <b>Figma</b>.]]></description>
      <pubDate>Mon, 15 Jun 2026 09:00:00 GMT</pubDate>
      <guid>https://acme.com/jobs/1</guid>
    </item>
    <item>
      <title>Broken item</title>
    </item>
  </channel>
</rss>`;

describe("parseRss", () => {
  it("parses items and strips HTML", () => {
    const items = parseRss(sample);
    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe("Acme: Product Designer");
    expect(items[0]?.link).toBe("https://acme.com/jobs/1");
    expect(items[0]?.description).toContain("Figma");
    expect(items[0]?.pubDate).toBe("2026-06-15T09:00:00.000Z");
  });

  it("returns an empty array for invalid XML", () => {
    expect(parseRss("not xml")).toEqual([]);
  });
});
