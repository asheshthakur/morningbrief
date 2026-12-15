export type UrgencyLevel = "critical" | "high" | "medium" | "low";

export interface TodoItem {
  id: string;
  emailId: string;
  title: string;
  reason: string;
  sender: string;
  senderEmail: string;
  subject: string;
  receivedAt: string;
  urgency: UrgencyLevel;
  urgencyScore: number;
  deadlineHint?: string;
  gmailUrl: string;
  completed: boolean;
}

export interface MeetingItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  organizer: string;
  attendeesCount: number;
  location?: string;
  meetingLink?: string;
  source: "calendar" | "gmail_invite";
  status: "confirmed" | "tentative" | "needsAction";
}

export interface DailyBrief {
  generatedAt: string;
  triggeredBy: "scheduled" | "manual" | "demo";
  scannedEmailsCount: number;
  todos: TodoItem[];
  meetings: MeetingItem[];
  hasMeetingsToday: boolean;
  summaryNote: string;
  providerUsed: string;
  emailSentAt?: string;
}

export interface AgentSettings {
  employeeName: string;
  dailyTriggerTime: string; // HH:mm in 24h format, e.g. "08:30"
  timezone: string; // IANA timezone, e.g. "America/New_York"
  schedulerEnabled: boolean;
  emailDigestEnabled: boolean;
  scanWindowHours: number;
  maxEmailsToScan: number;
  vipSenders: string[];
  urgencyKeywords: string[];
  customInstructions: string;
  aiProvider: "auto" | "gemini" | "openai" | "local";
  geminiApiKey: string;
  openaiApiKey: string;
  googleClientId?: string;
  googleClientSecret?: string;
}

export interface GoogleTokens {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  token_type?: string | null;
  expiry_date?: number | null;
}

export interface ConnectedUser {
  email: string;
  name: string;
  picture?: string;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  from: string;
  fromEmail: string;
  subject: string;
  date: string;
  snippet: string;
  body: string;
  labels: string[];
  gmailUrl: string;
}

export interface EmailCitation {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  gmailUrl: string;
  relevanceNote?: string;
}

export interface SearchResult {
  query: string;
  answer: string;
  citations: EmailCitation[];
  searchedAt: string;
  scannedCount: number;
  providerUsed: string;
}

export interface AppStore {
  user: ConnectedUser | null;
  tokens: GoogleTokens | null;
  settings: AgentSettings;
  latestBrief: DailyBrief | null;
  completedTodoIds: string[];
  lastScheduledRunDate: string | null; // YYYY-MM-DD in user's timezone
}
