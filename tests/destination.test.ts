import { describe, expect, it, vi } from "vitest";
import { registrableDomain, verifyDestination } from "@/services/destination";

describe("registrableDomain", () => {
  it("handles two-level suffixes", () => {
    expect(registrableDomain("jobs.acme.co.uk")).toBe("acme.co.uk");
    expect(registrableDomain("acme.com")).toBe("acme.com");
    expect(registrableDomain("www.acme.com")).toBe("acme.com");
  });
});

describe("verifyDestination", () => {
  it("verifies when the email domain matches the source host", async () => {
    const result = await verifyDestination({
      sourceUrl: "https://acme.com/jobs/1",
      applicationMethod: "email",
      applicationEmail: "jobs@acme.com",
      applicationUrl: null,
      company: "Acme",
    });
    expect(result.ok).toBe(true);
    expect(result.method).toBe("domain_match");
  });

  it("verifies when the email appears on the official page", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "Apply by emailing careers@otherdomain.com today.",
    });
    const result = await verifyDestination(
      {
        sourceUrl: "https://acme.com/jobs/1",
        applicationMethod: "email",
        applicationEmail: "careers@otherdomain.com",
        applicationUrl: null,
        company: "Acme",
      },
      fetchMock as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    expect(result.method).toBe("page_verification");
  });

  it("rejects when nothing can be verified", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => "No email here." });
    const result = await verifyDestination(
      {
        sourceUrl: "https://acme.com/jobs/1",
        applicationMethod: "email",
        applicationEmail: "careers@otherdomain.com",
        applicationUrl: null,
        company: "Acme",
      },
      fetchMock as unknown as typeof fetch,
    );
    expect(result.ok).toBe(false);
    expect(result.email).toBeNull();
  });

  it("requires a form when there is no email", async () => {
    const result = await verifyDestination({
      sourceUrl: "https://acme.com/jobs/1",
      applicationMethod: "url",
      applicationEmail: null,
      applicationUrl: "https://acme.com/apply",
      company: "Acme",
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/website form/);
  });

  it("rejects disposable domains", async () => {
    const result = await verifyDestination({
      sourceUrl: "https://acme.com/jobs/1",
      applicationMethod: "email",
      applicationEmail: "jobs@mailinator.com",
      applicationUrl: null,
      company: "Acme",
    });
    expect(result.ok).toBe(false);
  });
});
