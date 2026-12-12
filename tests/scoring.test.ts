import { describe, expect, it } from "vitest";
import { scoreJob } from "@/services/scoring";
import { baseJob, NOW, preferences, profile } from "./fixtures";

const evaluableProfile = {
  primary_career: profile.primary_career,
  additional_careers: profile.additional_careers,
  skills: profile.skills,
  experience_level: profile.experience_level,
  location: profile.location,
};

describe("scoreJob", () => {
  it("rewards a matching remote design role", () => {
    const result = scoreJob({ job: baseJob, profile: evaluableProfile, preferences, now: NOW });
    expect(result.verdict).toBe("qualified");
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.breakdown.reduce((sum, item) => sum + item.points, 0)).toBe(result.score);
    expect(result.breakdown.map((item) => item.max)).toEqual([25, 25, 15, 5, 15, 10, 5]);
  });

  it("keeps the total inside 0 and 100", () => {
    const result = scoreJob({
      job: { ...baseJob, descriptionText: "No description available." },
      profile: evaluableProfile,
      preferences,
      now: NOW,
    });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("rejects a vacancy below the review threshold", () => {
    const result = scoreJob({
      job: {
        ...baseJob,
        title: "Graphic Designer",
        descriptionText: "Warehouse packing. No design tools are used. On-site only in another country.",
        isRemote: false,
        location: "Ohio, United States",
      },
      profile: evaluableProfile,
      preferences,
      now: NOW,
    });
    expect(result.verdict).toBe("rejected");
    expect(result.rejectionReasons.length).toBeGreaterThan(0);
  });

  it("explains every score line", () => {
    const result = scoreJob({ job: baseJob, profile: evaluableProfile, preferences, now: NOW });
    for (const item of result.breakdown) {
      expect(item.detail.length).toBeGreaterThan(3);
      expect(item.points).toBeLessThanOrEqual(item.max);
    }
  });

  it("gives full recency points to a two-day-old post and none to a stale one", () => {
    const fresh = scoreJob({ job: baseJob, profile: evaluableProfile, preferences, now: NOW });
    const stale = scoreJob({
      job: { ...baseJob, publishedAt: new Date(NOW.getTime() - 30 * 86_400_000).toISOString() },
      profile: evaluableProfile,
      preferences,
      now: NOW,
    });
    const freshRecency = fresh.breakdown.find((item) => item.label === "Publication recency");
    const staleRecency = stale.breakdown.find((item) => item.label === "Publication recency");
    expect(freshRecency?.points).toBe(5);
    expect(staleRecency?.points).toBe(0);
  });
});
