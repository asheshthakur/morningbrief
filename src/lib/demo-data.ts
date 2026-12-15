import type { DailyBrief, EmailMessage, MeetingItem, TodoItem } from "./types";

export function getDemoEmails(): EmailMessage[] {
  const now = Date.now();
  const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3600 * 1000).toISOString();

  return [
    {
      id: "demo-1",
      threadId: "demo-t1",
      from: "Elena Rostova (VP Finance)",
      fromEmail: "elena.rostova@acme.io",
      subject: "URGENT: Q4 Budget Sign-off needed before 2:00 PM today",
      date: iso(1.5),
      snippet: "Hi, finance needs your final approval on the Q4 vendor budget sheet before 2 PM today so we can release the PO...",
      body: "Hi, finance needs your final approval on the Q4 vendor budget sheet before 2:00 PM today so we can release the purchase order to Northstar Cloud. Please reply with 'Approved' or flag any line items.",
      labels: ["INBOX", "IMPORTANT", "UNREAD"],
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
    },
    {
      id: "demo-2",
      threadId: "demo-t2",
      from: "Marcus Chen (Client - Apex)",
      fromEmail: "m.chen@apexglobal.com",
      subject: "Re: Production API rate limit issue blocking our launch",
      date: iso(3),
      snippet: "Our staging & prod webhooks are hitting 429s since 6 AM. Can your team bump our quota or check the gateway?",
      body: "Our staging & prod webhooks are hitting 429s since 6 AM. Can your team bump our quota or check the API gateway before our 4 PM customer demo? Let me know ETA.",
      labels: ["INBOX", "UNREAD"],
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
    },
    {
      id: "demo-3",
      threadId: "demo-t3",
      from: "Sarah Jenkins (HR)",
      fromEmail: "sarah.j@acme.io",
      subject: "Action Required: Confirm your 2027 benefits enrollment by Friday",
      date: iso(7),
      snippet: "Friendly reminder to review and submit your health & 401k selections in Rippling before Friday EOD.",
      body: "Friendly reminder to review and submit your health & 401k selections in Rippling before Friday 5:00 PM. Takes about 5 minutes.",
      labels: ["INBOX"],
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
    },
    {
      id: "demo-4",
      threadId: "demo-t4",
      from: "DevOps Alerts",
      fromEmail: "alerts@acme.io",
      subject: "SSL Certificate renewal scheduled for staging.acme.io",
      date: iso(12),
      snippet: "No immediate downtime expected. Verify DNS TXT record if using custom CNAME.",
      body: "Automated notice: SSL certificate for staging.acme.io renews in 6 days. Verify DNS TXT record if you recently changed CNAME routing.",
      labels: ["INBOX"],
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
    },
    {
      id: "demo-5",
      threadId: "demo-t5",
      from: "Product Weekly Digest",
      fromEmail: "digest@producthunt.com",
      subject: "Top 10 AI tools launched this week",
      date: iso(18),
      snippet: "Check out this week's trending developer tools and workflow automations...",
      body: "Weekly newsletter featuring trending AI tools, launches, and community picks.",
      labels: ["INBOX", "CATEGORY_PROMOTIONS"],
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
    },
  ];
}

export function getDemoMeetings(): MeetingItem[] {
  const today = new Date();
  const atTime = (hour: number, minute: number) => {
    const d = new Date(today);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: "meet-1",
      title: "Daily Engineering & Ops Standup",
      startTime: atTime(10, 0),
      endTime: atTime(10, 30),
      isAllDay: false,
      organizer: "Jordan Lee",
      attendeesCount: 7,
      meetingLink: "https://meet.google.com/abc-defg-hij",
      source: "calendar",
      status: "confirmed",
    },
    {
      id: "meet-2",
      title: "Q4 Budget & Vendor Review with Finance",
      startTime: atTime(13, 30),
      endTime: atTime(14, 15),
      isAllDay: false,
      organizer: "Elena Rostova",
      attendeesCount: 4,
      meetingLink: "https://meet.google.com/klm-nopq-rst",
      source: "calendar",
      status: "confirmed",
    },
    {
      id: "meet-3",
      title: "Apex Global — Pre-Demo Sync",
      startTime: atTime(15, 30),
      endTime: atTime(16, 0),
      isAllDay: false,
      organizer: "Marcus Chen",
      attendeesCount: 3,
      location: "Google Meet",
      meetingLink: "https://meet.google.com/uvw-xyza-bcd",
      source: "calendar",
      status: "tentative",
    },
  ];
}

export function getDemoBrief(): DailyBrief {
  const todos: TodoItem[] = [
    {
      id: "demo-1",
      emailId: "demo-1",
      title: "Approve Q4 vendor budget sheet for Northstar Cloud",
      reason: "VP Finance needs final sign-off before 2:00 PM today to release the PO.",
      sender: "Elena Rostova (VP Finance)",
      senderEmail: "elena.rostova@acme.io",
      subject: "URGENT: Q4 Budget Sign-off needed before 2:00 PM today",
      receivedAt: new Date(Date.now() - 1.5 * 3600 * 1000).toISOString(),
      urgency: "critical",
      urgencyScore: 96,
      deadlineHint: "Today 2:00 PM",
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
      completed: false,
    },
    {
      id: "demo-2",
      emailId: "demo-2",
      title: "Resolve Apex Global 429 API rate limit issue",
      reason: "Client webhooks are failing ahead of their 4:00 PM customer demo.",
      sender: "Marcus Chen (Client - Apex)",
      senderEmail: "m.chen@apexglobal.com",
      subject: "Re: Production API rate limit issue blocking our launch",
      receivedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      urgency: "high",
      urgencyScore: 88,
      deadlineHint: "Before 4:00 PM",
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
      completed: false,
    },
    {
      id: "demo-3",
      emailId: "demo-3",
      title: "Submit 2027 benefits enrollment in Rippling",
      reason: "HR action required before Friday EOD.",
      sender: "Sarah Jenkins (HR)",
      senderEmail: "sarah.j@acme.io",
      subject: "Action Required: Confirm your 2027 benefits enrollment by Friday",
      receivedAt: new Date(Date.now() - 7 * 3600 * 1000).toISOString(),
      urgency: "medium",
      urgencyScore: 62,
      deadlineHint: "Friday 5:00 PM",
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
      completed: false,
    },
    {
      id: "demo-4",
      emailId: "demo-4",
      title: "Verify DNS TXT record for staging.acme.io SSL renewal",
      reason: "Automated DevOps notice; renewal happens in 6 days.",
      sender: "DevOps Alerts",
      senderEmail: "alerts@acme.io",
      subject: "SSL Certificate renewal scheduled for staging.acme.io",
      receivedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
      urgency: "low",
      urgencyScore: 34,
      deadlineHint: "Within 6 days",
      gmailUrl: "https://mail.google.com/mail/u/0/#inbox",
      completed: false,
    },
  ];

  const meetings = getDemoMeetings();

  return {
    generatedAt: new Date().toISOString(),
    triggeredBy: "demo",
    scannedEmailsCount: 5,
    todos,
    meetings,
    hasMeetingsToday: meetings.length > 0,
    summaryNote:
      "Demo Mode: Connect your Gmail account in the top-right to scan your real inbox and Google Calendar.",
    providerUsed: "Demo Preview",
  };
}
