import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { buildGmailAuthUrl } from "@/services/gmail";
import { isGmailConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Starts the Gmail OAuth 2.0 flow. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  }
  if (!isGmailConfigured()) {
    return NextResponse.redirect(new URL("/email?error=not_configured", request.nextUrl.origin));
  }

  const state = randomBytes(24).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set("gmail_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  try {
    const url = buildGmailAuthUrl(state);
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.redirect(new URL("/email?error=oauth_start", request.nextUrl.origin));
  }
}
