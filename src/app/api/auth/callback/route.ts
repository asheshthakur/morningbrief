import { google } from "googleapis";
import { NextRequest, NextResponse } from "next/server";
import { generateAndSaveBrief } from "@/lib/brief-runner";
import { getOAuthClient } from "@/lib/google";
import { saveAuth } from "@/lib/store";

export async function GET(req: NextRequest) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(new URL(`/?oauth_error=${encodeURIComponent(error || "access_denied")}`, baseUrl));
  }

  try {
    const oauth2Client = getOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const profileRes = await oauth2.userinfo.get();

    const user = {
      email: profileRes.data.email || "",
      name: profileRes.data.name || profileRes.data.email || "Employee",
      picture: profileRes.data.picture || undefined,
    };

    saveAuth(user, tokens);

    // Run first brief right after connecting
    try {
      await generateAndSaveBrief("manual");
    } catch (briefErr) {
      console.warn("Initial brief generation failed after OAuth:", briefErr);
    }

    return NextResponse.redirect(new URL("/?connected=1", baseUrl));
  } catch (err) {
    console.error("OAuth callback error:", err);
    return NextResponse.redirect(new URL("/?oauth_error=token_exchange_failed", baseUrl));
  }
}
