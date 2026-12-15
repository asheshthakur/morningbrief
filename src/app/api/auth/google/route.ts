import { NextResponse } from "next/server";
import { getGoogleAuthUrl, isGoogleOAuthConfigured } from "@/lib/google";

export async function GET() {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/?oauth_error=missing_credentials", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
    );
  }
  const url = getGoogleAuthUrl();
  return NextResponse.redirect(url);
}
