import { describe, expect, it } from "vitest";
import { buildMimeMessage } from "@/services/gmail";

describe("buildMimeMessage", () => {
  it("builds a plain text message", () => {
    const mime = buildMimeMessage({ from: "a@x.com", to: "b@y.com", subject: "Hi", body: "Hello" });
    expect(mime).toContain("From: a@x.com");
    expect(mime).toContain("To: b@y.com");
    expect(mime).toContain("Subject: Hi");
    expect(mime).toContain(Buffer.from("Hello").toString("base64"));
  });

  it("attaches a base64 PDF", () => {
    const mime = buildMimeMessage({
      from: "a@x.com",
      to: "b@y.com",
      subject: "Hi",
      body: "Hello",
      attachments: [{ filename: "PORTFOLIO.pdf", mimeType: "application/pdf", contentBase64: "AAAA" }],
    });
    expect(mime).toContain('Content-Type: application/pdf; name="PORTFOLIO.pdf"');
    expect(mime).toContain('Content-Disposition: attachment; filename="PORTFOLIO.pdf"');
    expect(mime).toContain("AAAA");
  });

  it("strips newlines from headers", () => {
    const mime = buildMimeMessage({ from: "a@x.com", to: "b@y.com", subject: "Line1\nLine2", body: "Body" });
    expect(mime).not.toContain("Line1\nLine2");
  });
});
