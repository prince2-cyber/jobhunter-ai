import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db-types";
import { decryptToken, encryptToken } from "@/lib/crypto";
import { fetchGmailAccountEmail, refreshGmailToken } from "./gmail";
import { log } from "@/lib/logger";

export interface GmailCredentials {
  accountId: string;
  email: string | null;
  accessToken: string;
}

/**
 * Returns a usable Gmail access token, refreshing it when it is close to
 * expiry and persisting the new encrypted token.
 */
export async function getGmailCredentials(
  admin: SupabaseClient<Database>,
  userId: string,
): Promise<GmailCredentials | null> {
  const { data: account, error } = await admin
    .from("connected_accounts")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", "gmail")
    .maybeSingle();

  if (error) throw new Error(`Could not load connected account: ${error.message}`);
  if (!account || account.status !== "active") return null;

  try {
    const refreshToken = account.refresh_token_encrypted
      ? decryptToken(account.refresh_token_encrypted)
      : null;
    const expiry = account.token_expiry ? new Date(account.token_expiry).getTime() : 0;
    const needsRefresh = !expiry || expiry - Date.now() < 120_000;

    let accessToken = decryptToken(account.access_token_encrypted);

    if (needsRefresh) {
      if (!refreshToken) throw new Error("Token expired and no refresh token is stored");
      const refreshed = await refreshGmailToken(refreshToken);
      accessToken = refreshed.access_token;
      await admin
        .from("connected_accounts")
        .update({
          access_token_encrypted: encryptToken(refreshed.access_token),
          refresh_token_encrypted: refreshed.refresh_token
            ? encryptToken(refreshed.refresh_token)
            : account.refresh_token_encrypted,
          token_expiry: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
          status: "active",
        })
        .eq("id", account.id);
      log("info", "gmail.token_refreshed", { userId });
    }

    return { accountId: account.id, email: account.account_email, accessToken };
  } catch (error) {
    log("error", "gmail.token_error", {
      userId,
      error: error instanceof Error ? error.message : "unknown",
    });
    await admin.from("connected_accounts").update({ status: "error" }).eq("id", account.id);
    return null;
  }
}

/** Used by the OAuth callback to label the account after connecting. */
export async function describeGmailAccount(accessToken: string): Promise<string | null> {
  return fetchGmailAccountEmail(accessToken);
}
