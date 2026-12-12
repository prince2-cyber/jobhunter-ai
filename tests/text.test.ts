import { describe, expect, it } from "vitest";
import { dedupeHash, extractEmails, normalizeCompany, normalizeKey, normalizeTitle, stripHtml } from "@/services/text";

describe("stripHtml", () => {
  it("removes tags and decodes entities", () => {
    expect(stripHtml("<p>Hello&nbsp;<strong>world</strong>&amp; more</p>")).toBe("Hello world & more");
  });

  it("turns list items into bullets", () => {
    expect(stripHtml("<ul><li>one</li><li>two</li></ul>")).toContain("- one");
  });
});

describe("extractEmails", () => {
  it("collects unique addresses and skips examples", () => {
    const result = extractEmails("Apply to jobs@acme.com or hr@acme.com. See example@example.com");
    expect(result).toEqual(["jobs@acme.com", "hr@acme.com"]);
  });

  it("ignores image-like matches", () => {
    expect(extractEmails("logo@acme.com.png")).toEqual([]);
  });
});

describe("normalization helpers", () => {
  it("normalizes company names", () => {
    expect(normalizeCompany("Acme, Inc.")).toBe("acme");
    expect(normalizeCompany("Acme Limited")).toBe("acme");
  });

  it("normalizes titles", () => {
    expect(normalizeTitle("Senior Product Designer (Remote)")).toBe("senior product designer");
  });

  it("produces a stable dedupe hash", () => {
    expect(dedupeHash("Acme Inc.", "Product Designer")).toBe(dedupeHash("ACME LIMITED", "product designer remote"));
  });

  it("normalizes keys", () => {
    expect(normalizeKey("Café & Co.")).toBe("cafe and");
  });
});
