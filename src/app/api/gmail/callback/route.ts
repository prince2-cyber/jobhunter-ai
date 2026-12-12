import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { encryptToken } from "@/lib/crypto";
import { describeGmailAccount } from "@/services/accounts";
import { exchangeGmailCode, hasSendScope } from "@/services/gmail";
import { errorMessage, log } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** OAuth 2.0 redirect target. Stores encrypted tokens server-side only. */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin));

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError) return NextResponse.redirect(new URL(`/email?error=${encodeURIComponent(oauthError)}`, origin));
  if (!code || !state) return NextResponse.redirect(new URL("/email?error=missing_code", origin));

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("gmail_oauth_state")?.value;
  cookieStore.delete("gmail_oauth_state");

  if (!expectedState || expectedState !== state) {
    log("warn", "gmail.state_mismatch", { userId: user.id });
    return NextResponse.redirect(new URL("/email?error=state_mismatch", origin));
  }

  try {
    const tokens = await exchangeGmailCode(code);
    if (!hasSendScope(tokens.scope)) {
      return NextResponse.redirect(new URL("/email?error=missing_scope", origin));
    }

    const admin = createSupabaseAdminClient();
    const accountEmail = await describeGmailAccount(tokens.access_token);

    const { error } = await admin.from("connected_accounts").upsert(
      {
        user_id: user.id,
        provider: "gmail",
        account_email: accountEmail ?? user.email ?? null,
        access_token_encrypted: encryptToken(tokens.access_token),
        refresh_token_encrypted: tokens.refresh_token ? encryptToken(tokens.refresh_token) : null,
        token_expiry: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
        scopes: tokens.scope.split(" "),
        status: "active",
        connected_at: new Date().toISOString(),
      },
      { onConflict: "user_id,provider" },
    );

    if (error) throw new Error(error.message);

    log("info", "gmail.connected", { userId: user.id, accountEmail });
    return NextResponse.redirect(new URL("/email?connected=1", origin));
  } catch (error) {
    const message = errorMessage(error);
    log("error", "gmail.callback_failed", { userId: user.id, error: message });
    return NextResponse.redirect(new URL(`/email?error=${encodeURIComponent("connect_failed")}`, origin));
  }
}
