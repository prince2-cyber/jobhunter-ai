import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getGmailCredentials } from "@/services/accounts";
import { sendGmailMessage } from "@/services/gmail";
import { errorMessage } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Sends a single test email to the connected account itself.
 * Only runs when EMAIL_SENDING_ENABLED=1.
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (process.env.EMAIL_SENDING_ENABLED !== "1" && process.env.EMAIL_SENDING_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Sending is disabled. Set EMAIL_SENDING_ENABLED=1 to enable real sends." },
      { status: 409 },
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const credentials = await getGmailCredentials(admin, user.id);
    if (!credentials) {
      return NextResponse.json({ error: "Gmail is not connected." }, { status: 409 });
    }
    if (!credentials.email) {
      return NextResponse.json({ error: "Connected account has no email address." }, { status: 409 });
    }

    const result = await sendGmailMessage({
      accessToken: credentials.accessToken,
      from: credentials.email,
      to: credentials.email,
      subject: "JOBHUNTER AI — connection test",
      body: "This is a test message from JOBHUNTER AI. Gmail sending works for your account.",
    });

    await admin.from("email_logs").insert({
      user_id: user.id,
      application_id: null,
      to_email: credentials.email,
      subject: "JOBHUNTER AI — connection test",
      status: "sent",
      provider: "gmail",
      provider_message_id: result.messageId,
    });

    return NextResponse.json({ ok: true, messageId: result.messageId });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
