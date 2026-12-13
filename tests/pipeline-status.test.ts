import { describe, expect, it } from "vitest";
import { deriveRunStatus } from "@/services/pipeline";

describe("deriveRunStatus", () => {
  it("returns succeeded when no sources failed and no job failures", () => {
    const stats = {
      failed: 0,
      sources: [
        { source: "remotive", fetched: 10 },
        { source: "linkedin", fetched: 0, unavailable: "no public API" },
        { source: "company_feed", fetched: 0, unavailable: "No company feeds configured" },
      ],
    };
    expect(deriveRunStatus(stats)).toBe("succeeded");
  });

  it("returns partial when a source has an actual error", () => {
    const stats = {
      failed: 0,
      sources: [{ source: "weworkremotely", fetched: 0, error: "HTTP 301 from weworkremotely.com" }],
    };
    expect(deriveRunStatus(stats)).toBe("partial");
  });

  it("returns partial when a job-level failure occurred", () => {
    const stats = {
      failed: 1,
      sources: [{ source: "remotive", fetched: 10 }],
    };
    expect(deriveRunStatus(stats)).toBe("partial");
  });
});