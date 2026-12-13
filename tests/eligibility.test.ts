import { describe, expect, it } from "vitest";
import { evaluateEligibility, isSeniorTitle, parseRequiredExperienceYears } from "@/services/eligibility";
import { baseJob, NOW, preferences, profile } from "./fixtures";

const evaluableProfile = {
  primary_career: profile.primary_career,
  additional_careers: profile.additional_careers,
  skills: profile.skills,
  experience_level: profile.experience_level,
  location: profile.location,
};

describe("parseRequiredExperienceYears", () => {
  it("reads the highest explicit requirement", () => {
    expect(parseRequiredExperienceYears("You need 3+ years of experience.")).toBe(3);
    expect(parseRequiredExperienceYears("Minimum of 5 years in design. 2+ years of Figma.")).toBe(5);
    expect(parseRequiredExperienceYears("2-4 years of professional experience")).toBe(2);
  });

  it("returns null when no requirement is stated", () => {
    expect(parseRequiredExperienceYears("Entry level role, no experience required to learn.")).toBeNull();
  });
});

describe("isSeniorTitle", () => {
  it("detects seniority words", () => {
    expect(isSeniorTitle("Senior Product Designer")).toBe(true);
    expect(isSeniorTitle("Head of Design")).toBe(true);
    expect(isSeniorTitle("Junior Visual Designer")).toBe(false);
  });
});

describe("evaluateEligibility", () => {
  it("accepts a fresh remote worldwide junior role", () => {
    const result = evaluateEligibility(baseJob, evaluableProfile, preferences, NOW);
    expect(result.eligible).toBe(true);
    expect(result.rejectionReasons).toEqual([]);
    expect(result.roleMatched).toBe("Product Designer");
  });

  it("rejects roles that need three or more years", () => {
    const result = evaluateEligibility(
      { ...baseJob, descriptionText: `${baseJob.descriptionText} Minimum of 3 years of professional experience required.` },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/3\+ years/);
  });

  it("rejects senior titles", () => {
    const result = evaluateEligibility(
      { ...baseJob, title: "Senior Product Designer" },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/Seniority/);
  });

  it("rejects roles whose description describes senior ownership", () => {
    const result = evaluateEligibility(
      { ...baseJob, descriptionText: `${baseJob.descriptionText}\nAs a senior Product Designer, you will lead the team.` },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/Seniority/);
  });

  it("detects additional seniority words", () => {
    expect(isSeniorTitle("Lead Product Designer")).toBe(true);
    expect(isSeniorTitle("Principal UX Designer")).toBe(true);
    expect(isSeniorTitle("Mid-level Graphic Designer")).toBe(true);
  });

  it("rejects US-only work authorization", () => {
    const result = evaluateEligibility(
      { ...baseJob, descriptionText: "Candidates must be authorized to work in the United States." },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/US work authorization/);
  });

  it("rejects paid application schemes", () => {
    const result = evaluateEligibility(
      { ...baseJob, descriptionText: "A small registration fee is required to start the training." },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/fee/i);
  });

  it("rejects stale vacancies", () => {
    const stale = new Date(NOW.getTime() - 40 * 86_400_000).toISOString();
    const result = evaluateEligibility({ ...baseJob, publishedAt: stale }, evaluableProfile, preferences, NOW);
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/40 days ago/);
  });

  it("rejects roles outside the configured careers", () => {
    const result = evaluateEligibility(
      { ...baseJob, title: "Warehouse Operative", descriptionText: "Load boxes and drive a forklift." },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/outside the configured career preferences/);
  });

  it("rejects remote roles limited to another region", () => {
    const result = evaluateEligibility(
      { ...baseJob, location: "Remote (United Kingdom)", descriptionText: "Design work with Figma for our team." },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
  });

  it("accepts on-site roles in Zimbabwe", () => {
    const result = evaluateEligibility(
      { ...baseJob, isRemote: false, location: "Victoria Falls, Zimbabwe" },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(true);
  });

  it("rejects on-site roles outside Zimbabwe", () => {
    const result = evaluateEligibility(
      { ...baseJob, isRemote: false, location: "Berlin, Germany" },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(false);
    expect(result.rejectionReasons.join(" ")).toMatch(/outside Zimbabwe/);
  });

  it("reselects junior IT support roles", () => {
    const result = evaluateEligibility(
      {
        ...baseJob,
        title: "IT Support Assistant",
        descriptionText: "Provide first-line IT support. Entry level. Remote, open to candidates in Africa.",
        applicationEmail: "hr@acmestudio.com",
      },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(true);
    expect(result.roleMatched).toBe("IT Support");
  });

  it("flags a free-provider application address as a note", () => {
    const result = evaluateEligibility(
      { ...baseJob, applicationEmail: "acme.jobs@gmail.com" },
      evaluableProfile,
      preferences,
      NOW,
    );
    expect(result.eligible).toBe(true);
    expect(result.notes.join(" ")).toMatch(/free provider/);
  });
});
