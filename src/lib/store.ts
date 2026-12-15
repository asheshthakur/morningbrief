import fs from "fs";
import path from "path";
import type { AgentSettings, AppStore, DailyBrief, GoogleTokens, ConnectedUser } from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

export const DEFAULT_SETTINGS: AgentSettings = {
  employeeName: "",
  dailyTriggerTime: "08:30",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  schedulerEnabled: true,
  emailDigestEnabled: true,
  scanWindowHours: 48,
  maxEmailsToScan: 30,
  vipSenders: [],
  urgencyKeywords: ["urgent", "asap", "deadline", "eod", "approval", "invoice", "blocked", "action required"],
  customInstructions:
    "Prioritize direct requests from colleagues, clients, and managers. Highlight anything with a deadline today or tomorrow. Ignore promotional newsletters and automated receipts unless action is required.",
  aiProvider: "auto",
  geminiApiKey: "",
  openaiApiKey: "",
  googleClientId: "",
  googleClientSecret: "",
};

const DEFAULT_STORE: AppStore = {
  user: null,
  tokens: null,
  settings: DEFAULT_SETTINGS,
  latestBrief: null,
  completedTodoIds: [],
  lastScheduledRunDate: null,
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readStore(): AppStore {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    writeStore(DEFAULT_STORE);
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AppStore>;
    return {
      user: parsed.user ?? null,
      tokens: parsed.tokens ?? null,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      latestBrief: parsed.latestBrief ?? null,
      completedTodoIds: Array.isArray(parsed.completedTodoIds) ? parsed.completedTodoIds : [],
      lastScheduledRunDate: parsed.lastScheduledRunDate ?? null,
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

export function writeStore(store: AppStore): void {
  ensureDataDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
}

export function updateSettings(partial: Partial<AgentSettings>): AgentSettings {
  const store = readStore();
  store.settings = {
    ...store.settings,
    ...partial,
  };
  writeStore(store);
  return store.settings;
}

export function saveAuth(user: ConnectedUser, tokens: GoogleTokens): void {
  const store = readStore();
  store.user = user;
  store.tokens = {
    ...store.tokens,
    ...tokens,
    refresh_token: tokens.refresh_token ?? store.tokens?.refresh_token ?? null,
  };
  if (!store.settings.employeeName && user.name) {
    store.settings.employeeName = user.name;
  }
  writeStore(store);
}

export function clearAuth(): void {
  const store = readStore();
  store.user = null;
  store.tokens = null;
  store.latestBrief = null;
  store.completedTodoIds = [];
  store.lastScheduledRunDate = null;
  writeStore(store);
}

export function saveBrief(brief: DailyBrief, scheduledDate?: string): void {
  const store = readStore();
  // Preserve completed state for matching todo IDs
  const completedSet = new Set(store.completedTodoIds);
  brief.todos = brief.todos.map((t) => ({
    ...t,
    completed: completedSet.has(t.id) || t.completed,
  }));
  store.latestBrief = brief;
  if (scheduledDate) {
    store.lastScheduledRunDate = scheduledDate;
  }
  writeStore(store);
}

export function toggleTodoCompleted(todoId: string, completed: boolean): DailyBrief | null {
  const store = readStore();
  const set = new Set(store.completedTodoIds);
  if (completed) {
    set.add(todoId);
  } else {
    set.delete(todoId);
  }
  store.completedTodoIds = Array.from(set);
  if (store.latestBrief) {
    store.latestBrief.todos = store.latestBrief.todos.map((t) =>
      t.id === todoId ? { ...t, completed } : t
    );
  }
  writeStore(store);
  return store.latestBrief;
}
