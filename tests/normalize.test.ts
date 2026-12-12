import { describe, expect, it } from "vitest";
import { dedupeJobs, normalizeJob } from "@/services/normalize";
import { baseJob, NOW } from "./fixtures";

describe("normalizeJob", () => {
  it("normalizes a valid job and extracts the email", () => {
    const job = normalizeJob(
      {
        source: "remotive",
        sourceJobId: "123",
        sourceUrl: "https://example.com/jobs/123",
        company: "  Acme  ",
        title: "Junior Product Designer",
        location: "Remote",
        isRemote: true,
        employmentType: "Full-time",
        salaryText: "$50k",
        publishedAt: "2026-06-13T00:00:00.000Z",
        applicationMethod: "email",
        applicationUrl: "https://example.com/apply",
        applicationEmail: "Jobs@Example.com",
        descriptionText: "<p>Use <b>Figma</b>.</p>",
      },
      NOW,
    );

    expect(job).not.toBeNull();
    expect(job?.company).toBe("Acme");
    expect(job?.applicationEmail).toBe("jobs@example.com");
    expect(job?.descriptionText).toBe("Use Figma .");
  });

  it("rejects jobs without a title, company or valid URL", () => {
    expect(normalizeJob({ ...baseJob, title: "" } as never, NOW)).toBeNull();
    expect(normalizeJob({ ...baseJob, sourceUrl: "not-a-url" } as never, NOW)).toBeNull();
  });

  it("drops a future publication date", () => {
    const job = normalizeJob(
      {
        source: "remotive",
        sourceJobId: "1",
        sourceUrl: "https://example.com/jobs/1",
        company: "Acme",
        title: "Designer",
        location: "Remote",
        isRemote: true,
        descriptionText: "Body",
        publishedAt: "2099-01-01T00:00:00.000Z",
      },
      NOW,
    );
    expect(job?.publishedAt).toBeNull();
  });

  it("deduplicates a batch by company and title", () => {
    const jobA = normalizeJob(
      {
        source: "remotive",
        sourceJobId: "1",
        sourceUrl: "https://a.com/1",
        company: "Acme",
        title: "Product Designer",
        location: "Remote",
        isRemote: true,
        descriptionText: "Body",
      },
      NOW,
    );
    const jobB = normalizeJob(
      {
        source: "remoteok",
        sourceJobId: "2",
        sourceUrl: "https://b.com/2",
        company: "Acme Inc.",
        title: "Product Designer (Remote)",
        location: "Remote",
        isRemote: true,
        descriptionText: "Body",
      },
      NOW,
    );
    const { unique, duplicates } = dedupeJobs([jobA!, jobB!]);
    expect(unique).toHaveLength(1);
    expect(duplicates).toBe(1);
  });
});
