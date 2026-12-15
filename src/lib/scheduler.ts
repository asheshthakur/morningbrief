import cron, { type ScheduledTask } from "node-cron";
import { generateAndSaveBrief } from "./brief-runner";
import { readStore } from "./store";

declare global {
  // eslint-disable-next-line no-var
  var __dailyBriefSchedulerTask: ScheduledTask | undefined;
  // eslint-disable-next-line no-var
  var __dailyBriefRunning: boolean | undefined;
}

function getCurrentTimeAndDateInTimezone(timezone: string): {
  hhmm: string;
  dateStr: string;
} {
  const now = new Date();
  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  return { hhmm: timeParts, dateStr };
}

export function ensureSchedulerStarted(): void {
  if (globalThis.__dailyBriefSchedulerTask) {
    return;
  }

  globalThis.__dailyBriefSchedulerTask = cron.schedule("* * * * *", async () => {
    if (globalThis.__dailyBriefRunning) return;

    try {
      const store = readStore();
      const { settings, lastScheduledRunDate } = store;

      if (!settings.schedulerEnabled || !settings.dailyTriggerTime) {
        return;
      }

      const tz = settings.timezone || "UTC";
      const { hhmm, dateStr } = getCurrentTimeAndDateInTimezone(tz);

      if (hhmm === settings.dailyTriggerTime && lastScheduledRunDate !== dateStr) {
        globalThis.__dailyBriefRunning = true;
        console.log(
          `[DailyBriefScheduler] Triggering daily brief at ${hhmm} (${tz}) for ${dateStr}`
        );
        await generateAndSaveBrief("scheduled", dateStr);
      }
    } catch (err) {
      console.error("[DailyBriefScheduler] Scheduled run failed:", err);
    } finally {
      globalThis.__dailyBriefRunning = false;
    }
  });

  console.log("[DailyBriefScheduler] Background daily trigger started.");
}
