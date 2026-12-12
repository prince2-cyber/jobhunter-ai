/** Text helpers shared by discovery, eligibility and generation. */

export function stripHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function collapseWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

/** Lowercase, strip punctuation and common suffixes for duplicate detection. */
export function normalizeKey(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/\b(inc|llc|ltd|limited|gmbh|co|corp|corporation|company|plc|pte|b\.v\.|s\.a\.|ab)\b\.?/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TITLE_NOISE = /\b(remote|hybrid|onsite|on-site|full[- ]time|part[- ]time|contract|contractor|freelance|urgent|hiring|immediate start|apply now|job|vacancy)\b/gi;

export function normalizeTitle(input: string): string {
  return normalizeKey(input.replace(TITLE_NOISE, " "));
}

export function normalizeCompany(input: string): string {
  return normalizeKey(input);
}

/** Deterministic short hash for duplicate applications across sources. */
export function dedupeHash(company: string, title: string, sourceJobId?: string): string {
  const base = `${normalizeCompany(company)}::${normalizeTitle(title)}`;
  const trimmed = base.replace(/[^a-z0-9:]/g, "");
  // Keep the source id out of the hash: the same vacancy on two sources must collapse.
  void sourceJobId;
  return trimmed.slice(0, 180);
}

export function truncate(input: string, max: number): string {
  if (input.length <= max) return input;
  return `${input.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

export function extractEmails(input: string): string[] {
  const matches = input.match(EMAIL_RE) ?? [];
  const unique = new Set<string>();
  for (const match of matches) {
    const clean = match.toLowerCase().replace(/^[.\-_]+/, "").replace(/[.\-_]+$/, "");
    if (clean.includes("example.com")) continue;
    if (clean.endsWith(".png") || clean.endsWith(".jpg")) continue;
    unique.add(clean);
  }
  return [...unique];
}

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "icloud.com",
  "aol.com",
  "protonmail.com",
  "mail.ru",
  "yandex.com",
  "gmx.com",
  "zoho.com",
  "web.de",
]);

export function emailDomain(email: string): string {
  const at = email.lastIndexOf("@");
  return at === -1 ? "" : email.slice(at + 1).toLowerCase();
}

export function isFreeEmailDomain(email: string): boolean {
  return FREE_EMAIL_DOMAINS.has(emailDomain(email));
}

/** Very small sample of known throwaway providers; plus obvious test domains. */
const DISPOSABLE_HINTS = ["mailinator", "tempmail", "10minutemail", "guerrillamail", "trashmail", "yopmail", "sharklasers"];

export function isDisposableEmail(email: string): boolean {
  const domain = emailDomain(email);
  if (!domain) return true;
  return DISPOSABLE_HINTS.some((hint) => domain.includes(hint));
}
