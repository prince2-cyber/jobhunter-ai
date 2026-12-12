import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "@/lib/crypto";

describe("crypto", () => {
  const key = Buffer.from("a".repeat(32)).toString("base64");

  it("round-trips a token", () => {
    const token = "ya29.secret-token-value";
    expect(decryptToken(encryptToken(token, key), key)).toBe(token);
  });

  it("produces different ciphertext each time", () => {
    expect(encryptToken("same", key)).not.toBe(encryptToken("same", key));
  });

  it("rejects tampered ciphertext", () => {
    const payload = encryptToken("value", key);
    const tampered = payload.slice(0, -4) + "AAAA";
    expect(() => decryptToken(tampered, key)).toThrow();
  });

  it("rejects a malformed payload", () => {
    expect(() => decryptToken("not-a-token", key)).toThrow();
  });
});
