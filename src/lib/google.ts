import { google } from "googleapis";
import { readStore, saveAuth } from "./store";
import type { AgentSettings, DailyBrief, EmailMessage, MeetingItem } from "./types";

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

function getGoogleCredentials() {
  const store = readStore();
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || store.settings.googleClientId?.trim() || "";
  const clientSecret =
    process.env.GOOGLE_CLIENT_SECRET?.trim() || store.settings.googleClientSecret?.trim() || "";
  return { clientId, clientSecret };
}

export function isGoogleOAuthConfigured(): boolean {
  const { clientId, clientSecret } = getGoogleCredentials();
  return Boolean(clientId && clientSecret);
}

export function getOAuthClient() {
  const { clientId, clientSecret } = getGoogleCredentials();
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/callback`;

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getGoogleAuthUrl(): string {
  const oauth2Client = getOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });
}

export async function getAuthenticatedClient() {
  const store = readStore();
  if (!store.tokens?.access_token && !store.tokens?.refresh_token) {
    return null;
  }
  const oauth2Client = getOAuthClient();
  oauth2Client.setCredentials({
    ...store.tokens,
    scope: store.tokens.scope ?? undefined,
  });

  oauth2Client.on("tokens", (newTokens) => {
    if (store.user) {
      saveAuth(store.user, newTokens);
    }
  });

  return oauth2Client;
}

function decodeBase64Url(data?: string | null): string {
  if (!data) return "";
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf-8");
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractBodyFromPayload(payload: any): string {
  if (!payload) return "";

  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractBodyFromPayload(part);
      if (nested) return nested;
    }
  }

  if (payload.mimeType === "text/html" && payload.body?.data) {
    return stripHtml(decodeBase64Url(payload.body.data));
  }

  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  return "";
}

function parseSender(rawFrom: string): { name: string; email: string } {
  const match = rawFrom.match(/^(?:"?([^"]*)"?\s)?<?([^<>]+@[^<>]+)>?$/);
  if (match) {
    const name = (match[1] || match[2]).trim();
    const email = match[2].trim();
    return { name, email };
  }
  return { name: rawFrom.trim(), email: rawFrom.trim() };
}

export async function fetchGmailMessages(query: string, maxResults = 25): Promise<EmailMessage[]> {
  const auth = await getAuthenticatedClient();
  if (!auth) {
    throw new Error("Not connected to Gmail");
  }

  const gmail = google.gmail({ version: "v1", auth });
  const listRes = await gmail.users.messages.list({
    userId: "me",
    q: query,
    maxResults,
  });

  const messageRefs = listRes.data.messages || [];
  if (messageRefs.length === 0) return [];

  const messages = await Promise.all(
    messageRefs.map(async (ref) => {
      if (!ref.id) return null;
      const msgRes = await gmail.users.messages.get({
        userId: "me",
        id: ref.id,
        format: "full",
      });
      const msg = msgRes.data;
      const headers = msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";

      const rawFrom = getHeader("From") || "Unknown Sender";
      const parsed = parseSender(rawFrom);
      const subject = getHeader("Subject") || "(No Subject)";
      const date = getHeader("Date") || new Date(Number(msg.internalDate || Date.now())).toISOString();
      const body = extractBodyFromPayload(msg.payload).slice(0, 2500);

      return {
        id: msg.id || ref.id,
        threadId: msg.threadId || ref.id,
        from: parsed.name,
        fromEmail: parsed.email,
        subject,
        date,
        snippet: msg.snippet || "",
        body: body || msg.snippet || "",
        labels: msg.labelIds || [],
        gmailUrl: `https://mail.google.com/mail/u/0/#inbox/${msg.id || ref.id}`,
      } satisfies EmailMessage;
    })
  );

  return messages.filter((m): m is EmailMessage => m !== null);
}

export async function fetchRecentEmails(windowHours = 48, maxResults = 30): Promise<EmailMessage[]> {
  const days = Math.max(1, Math.ceil(windowHours / 24));
  const query = `newer_than:${days}d -in:spam -in:trash`;
  return fetchGmailMessages(query, maxResults);
}

function getStartAndEndOfTodayInTimezone(timezone: string): { timeMin: string; timeMax: string } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const dateStr = formatter.format(now); // YYYY-MM-DD

  // Compute UTC offset for the target timezone at today's date
  const utcDate = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
  const tzDate = new Date(now.toLocaleString("en-US", { timeZone: timezone }));
  const offsetMs = tzDate.getTime() - utcDate.getTime();

  const [y, m, d] = dateStr.split("-").map(Number);
  const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - offsetMs;
  const endUtcMs = Date.UTC(y, m - 1, d, 23, 59, 59) - offsetMs;

  return {
    timeMin: new Date(startUtcMs).toISOString(),
    timeMax: new Date(endUtcMs).toISOString(),
  };
}

export async function fetchTodaysMeetings(timezone: string): Promise<MeetingItem[]> {
  const auth = await getAuthenticatedClient();
  if (!auth) {
    throw new Error("Not connected to Google");
  }

  const meetings: MeetingItem[] = [];

  try {
    const calendar = google.calendar({ version: "v3", auth });
    const { timeMin, timeMax } = getStartAndEndOfTodayInTimezone(timezone);

    const eventsRes = await calendar.events.list({
      calendarId: "primary",
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 25,
    });

    const events = eventsRes.data.items || [];
    for (const ev of events) {
      if (ev.status === "cancelled") continue;
      const isAllDay = Boolean(ev.start?.date && !ev.start?.dateTime);
      const startTime = ev.start?.dateTime || ev.start?.date || "";
      const endTime = ev.end?.dateTime || ev.end?.date || "";

      const meetingLink =
        ev.hangoutLink ||
        ev.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === "video")?.uri ||
        undefined;

      const selfAttendee = ev.attendees?.find((a) => a.self);
      const responseStatus = selfAttendee?.responseStatus;
      const status: MeetingItem["status"] =
        responseStatus === "tentative"
          ? "tentative"
          : responseStatus === "needsAction"
          ? "needsAction"
          : "confirmed";

      meetings.push({
        id: ev.id || Math.random().toString(36).slice(2),
        title: ev.summary || "Untitled Meeting",
        startTime,
        endTime,
        isAllDay,
        organizer: ev.organizer?.displayName || ev.organizer?.email || "You",
        attendeesCount: ev.attendees?.length || 1,
        location: ev.location || undefined,
        meetingLink,
        source: "calendar",
        status,
      });
    }
  } catch (err) {
    console.warn("Google Calendar fetch failed, falling back to Gmail invite scan:", err);
  }

  // Fallback: if Calendar returned 0 or failed, also check Gmail for today's calendar invite emails
  if (meetings.length === 0) {
    try {
      const inviteEmails = await fetchGmailMessages(
        `(subject:"Invitation:" OR subject:"Accepted:" OR filename:invite.ics) newer_than:2d`,
        10
      );
      for (const email of inviteEmails) {
        if (email.subject.toLowerCase().startsWith("invitation:")) {
          meetings.push({
            id: `gmail-${email.id}`,
            title: email.subject.replace(/^Invitation:\s*/i, ""),
            startTime: email.date,
            endTime: email.date,
            isAllDay: false,
            organizer: email.from,
            attendeesCount: 2,
            meetingLink: email.gmailUrl,
            source: "gmail_invite",
            status: "needsAction",
          });
        }
      }
    } catch {
      // Ignore fallback errors
    }
  }

  return meetings;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMeetingTimeForEmail(isoOrDate: string, timezone: string): string {
  if (!isoOrDate) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return "All day";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone || "UTC",
  }).format(d);
}

export async function sendDailyBriefEmail(
  toEmail: string,
  brief: DailyBrief,
  settings: AgentSettings
): Promise<void> {
  const auth = await getAuthenticatedClient();
  if (!auth) {
    throw new Error("Not connected to Gmail");
  }

  const gmail = google.gmail({ version: "v1", auth });
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: settings.timezone || "UTC",
  }).format(new Date());

  const openTodos = brief.todos.filter((t) => !t.completed);
  const subject = `Daily Brief (${dateLabel}): ${openTodos.length} to-do${
    openTodos.length === 1 ? "" : "s"
  } · ${brief.meetings.length} meeting${brief.meetings.length === 1 ? "" : "s"}`;

  const urgencyBadge = (u: string) => {
    if (u === "critical") return `<span style="color:#dc2626;font-weight:700;">[P0 CRITICAL]</span>`;
    if (u === "high") return `<span style="color:#d97706;font-weight:700;">[P1 HIGH]</span>`;
    if (u === "medium") return `<span style="color:#2563eb;font-weight:700;">[P2 MEDIUM]</span>`;
    return `<span style="color:#6b7280;font-weight:700;">[P3 LOW]</span>`;
  };

  const todosHtml =
    openTodos.length === 0
      ? `<p style="color:#6b7280;font-size:14px;">No urgent action items found in your inbox.</p>`
      : openTodos
          .map(
            (t) => `
          <div style="padding:12px 0;border-bottom:1px solid #e5e7eb;">
            <div style="font-size:12px;margin-bottom:4px;">
              ${urgencyBadge(t.urgency)}
              ${
                t.deadlineHint
                  ? `<span style="color:#dc2626;font-weight:600;margin-left:8px;">Due ${escapeHtml(
                      t.deadlineHint
                    )}</span>`
                  : ""
              }
            </div>
            <div style="font-size:15px;font-weight:600;color:#111827;margin-bottom:4px;">
              ${escapeHtml(t.title)}
            </div>
            <div style="font-size:13px;color:#4b5563;margin-bottom:6px;">
              ${escapeHtml(t.reason)}
            </div>
            <div style="font-size:12px;color:#6b7280;">
              From: ${escapeHtml(t.sender)} &nbsp;·&nbsp;
              <a href="${escapeHtml(t.gmailUrl)}" style="color:#2563eb;text-decoration:none;">Open in Gmail →</a>
            </div>
          </div>`
          )
          .join("");

  const meetingsHtml =
    brief.meetings.length === 0
      ? `<p style="color:#4b5563;font-size:14px;"><strong>No meetings scheduled today</strong> — clear calendar.</p>`
      : brief.meetings
          .map(
            (m) => `
          <div style="padding:10px 0;border-bottom:1px solid #e5e7eb;">
            <div style="font-size:13px;font-family:monospace;color:#2563eb;font-weight:600;">
              ${
                m.isAllDay
                  ? "All day"
                  : `${formatMeetingTimeForEmail(m.startTime, settings.timezone)} – ${formatMeetingTimeForEmail(
                      m.endTime,
                      settings.timezone
                    )}`
              }
            </div>
            <div style="font-size:14px;font-weight:600;color:#111827;">${escapeHtml(m.title)}</div>
            <div style="font-size:12px;color:#6b7280;">
              ${escapeHtml(m.organizer)} · ${m.attendeesCount} attendee${m.attendeesCount === 1 ? "" : "s"}
              ${
                m.meetingLink
                  ? ` &nbsp;·&nbsp; <a href="${escapeHtml(
                      m.meetingLink
                    )}" style="color:#2563eb;text-decoration:none;">Join →</a>`
                  : ""
              }
            </div>
          </div>`
          )
          .join("");

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:16px;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
    <div style="padding:18px 20px;border-bottom:1px solid #e5e7eb;background:#ffffff;">
      <div style="font-size:16px;font-weight:700;color:#111827;">Daily Brief · ${escapeHtml(dateLabel)}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:2px;">${escapeHtml(brief.summaryNote)}</div>
    </div>
    <div style="padding:18px 20px;">
      <h2 style="font-size:13px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280;margin:0 0 8px 0;">
        Top Things To Do (${openTodos.length})
      </h2>
      ${todosHtml}
      <h2 style="font-size:13px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280;margin:22px 0 8px 0;">
        Today's Meetings (${brief.meetings.length})
      </h2>
      ${meetingsHtml}
    </div>
  </div>
</body>
</html>`;

  const rawLines = [
    `To: ${toEmail}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject).toString("base64")}?=`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "",
    html,
  ];
  const raw = Buffer.from(rawLines.join("\r\n"))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });
}
