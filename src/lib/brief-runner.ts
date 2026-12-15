import { analyzeEmailsForTodos } from "./ai";
import { getDemoBrief } from "./demo-data";
import { fetchRecentEmails, fetchTodaysMeetings, sendDailyBriefEmail } from "./google";
import { readStore, saveBrief } from "./store";
import type { DailyBrief } from "./types";

export async function generateAndSaveBrief(
  triggeredBy: "manual" | "scheduled",
  scheduledDate?: string
): Promise<DailyBrief> {
  const store = readStore();

  if (!store.user || !store.tokens) {
    const demo = getDemoBrief();
    demo.triggeredBy = triggeredBy === "scheduled" ? "scheduled" : "demo";
    saveBrief(demo, scheduledDate);
    return demo;
  }

  const [emails, meetings] = await Promise.all([
    fetchRecentEmails(store.settings.scanWindowHours, store.settings.maxEmailsToScan),
    fetchTodaysMeetings(store.settings.timezone),
  ]);

  const analysis = await analyzeEmailsForTodos(emails, store.settings);

  const brief: DailyBrief = {
    generatedAt: new Date().toISOString(),
    triggeredBy,
    scannedEmailsCount: emails.length,
    todos: analysis.todos,
    meetings,
    hasMeetingsToday: meetings.length > 0,
    summaryNote: analysis.summaryNote,
    providerUsed: analysis.providerUsed,
  };

  if (triggeredBy === "scheduled" && store.settings.emailDigestEnabled && store.user.email) {
    try {
      await sendDailyBriefEmail(store.user.email, brief, store.settings);
      brief.emailSentAt = new Date().toISOString();
    } catch (emailErr) {
      console.warn("[DailyBrief] Failed to send daily digest email:", emailErr);
    }
  }

  saveBrief(brief, scheduledDate);
  return brief;
}
