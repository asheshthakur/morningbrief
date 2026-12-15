import { NextResponse } from "next/server";
import { generateAndSaveBrief } from "@/lib/brief-runner";
import { sendDailyBriefEmail } from "@/lib/google";
import { readStore, saveBrief } from "@/lib/store";

export async function POST() {
  try {
    const store = readStore();
    if (!store.user?.email || !store.tokens) {
      return NextResponse.json(
        { error: "Connect your Gmail account first to send your daily brief email." },
        { status: 400 }
      );
    }

    const brief = store.latestBrief || (await generateAndSaveBrief("manual"));
    await sendDailyBriefEmail(store.user.email, brief, store.settings);
    brief.emailSentAt = new Date().toISOString();
    saveBrief(brief);

    return NextResponse.json({ ok: true, sentTo: store.user.email, emailSentAt: brief.emailSentAt });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send brief email";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
