import crypto from "node:crypto";

/**
 * AES-256-GCM helpers for OAuth token storage at rest.
 * Format: v1:<iv-b64>:<tag-b64>:<ciphertext-b64>
 */

const PREFIX = "v1";

function getKey(raw?: string): Buffer {
  const value = raw ?? process.env.TOKEN_ENCRYPTION_KEY;
  if (!value) throw new Error("TOKEN_ENCRYPTION_KEY is not set");
  const key = Buffer.from(value, "base64");
  if (key.length !== 32) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key (openssl rand -base64 32)");
  }
  return key;
}

export function encryptToken(plaintext: string, rawKey?: string): string {
  const key = getKey(rawKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decryptToken(payload: string, rawKey?: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new Error("Malformed encrypted token");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = getKey(rawKey);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64!, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64!, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(dataB64!, "base64")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}
