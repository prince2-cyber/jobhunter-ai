import { publicEnv } from "@/lib/env";

/**
 * Gmail REST integration. Only the gmail.send scope is requested, plus a
 * userinfo scope to display the connected address. No email is ever read.
 */

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/userinfo.email",
];

export const GMAIL_REDIRECT_PATH = "/api/gmail/callback";

export function gmailRedirectUri(): string {
  return `${publicEnv.appUrl.replace(/\/$/, "")}${GMAIL_REDIRECT_PATH}`;
}

export function buildGmailAuthUrl(state: string): string {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not set");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: gmailRedirectUri(),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: GMAIL_SCOPES.join(" "),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface GoogleTokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
  token_type: string;
}

export async function exchangeGmailCode(code: string): Promise<GoogleTokens> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth credentials are not configured");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: gmailRedirectUri(),
      grant_type: "authorization_code",
    }),
  });
  if (!response.ok) {
    throw new Error(`Google token exchange failed: ${(await response.text()).slice(0, 300)}`);
  }
  return (await response.json()) as GoogleTokens;
}

export async function refreshGmailToken(refreshToken: string): Promise<GoogleTokens> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth credentials are not configured");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) {
    throw new Error(`Google token refresh failed: ${(await response.text()).slice(0, 300)}`);
  }
  return (await response.json()) as GoogleTokens;
}

export async function fetchGmailAccountEmail(accessToken: string): Promise<string | null> {
  try {
    const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { email?: string };
    return data.email ?? null;
  } catch {
    return null;
  }
}

export interface EmailAttachment {
  filename: string;
  mimeType: string;
  contentBase64: string;
}

function base64Lines(input: string): string {
  return (input.match(/.{1,76}/g) ?? []).join("\r\n");
}

function encodeHeader(value: string): string {
  // Keep headers ASCII-safe without breaking normal addresses.
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function buildMimeMessage(params: {
  from: string;
  to: string;
  subject: string;
  body: string;
  attachments?: EmailAttachment[];
}): string {
  const boundary = `jobhunter-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const headers = [
    `From: ${encodeHeader(params.from)}`,
    `To: ${encodeHeader(params.to)}`,
    `Subject: ${encodeHeader(params.subject)}`,
    "MIME-Version: 1.0",
  ];

  const textPart = [
    "Content-Type: text/plain; charset=\"UTF-8\"",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(Buffer.from(params.body, "utf8").toString("base64")),
  ].join("\r\n");

  const attachments = params.attachments ?? [];
  if (attachments.length === 0) {
    return [...headers, textPart].join("\r\n");
  }

  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  const parts = [`--${boundary}`, textPart];
  for (const attachment of attachments) {
    parts.push(
      `--${boundary}`,
      `Content-Type: ${attachment.mimeType}; name="${attachment.filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${attachment.filename}"`,
      "",
      base64Lines(attachment.contentBase64),
    );
  }
  parts.push(`--${boundary}--`, "");
  return [...headers, "", ...parts].join("\r\n");
}

export interface SendResult {
  messageId: string;
  threadId: string | null;
}

export async function sendGmailMessage(params: {
  accessToken: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  attachments?: EmailAttachment[];
  fetchImpl?: typeof fetch;
}): Promise<SendResult> {
  const mime = buildMimeMessage({
    from: params.from,
    to: params.to,
    subject: params.subject,
    body: params.body,
    attachments: params.attachments,
  });
  const encoded = Buffer.from(mime, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const response = await (params.fetchImpl ?? fetch)(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: encoded, threadId: undefined }),
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gmail send failed (HTTP ${response.status}): ${detail.slice(0, 300)}`);
  }

  const data = (await response.json()) as { id?: string; threadId?: string };
  if (!data.id) throw new Error("Gmail send returned no message id");
  return { messageId: data.id, threadId: data.threadId ?? null };
}

/** True when the send scope was actually granted. */
export function hasSendScope(scope: string): boolean {
  return scope.includes("gmail.send") || scope.includes("mail.google.com");
}
