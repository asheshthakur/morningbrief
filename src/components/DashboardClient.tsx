"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Clock,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import SettingsModal from "./SettingsModal";
import type {
  AgentSettings,
  ConnectedUser,
  DailyBrief,
  SearchResult,
  UrgencyLevel,
} from "@/lib/types";

interface BriefApiResponse {
  oauthConfigured: boolean;
  isConnected: boolean;
  user: ConnectedUser | null;
  lastScheduledRunDate: string | null;
  settings: AgentSettings & {
    hasEnvGeminiKey?: boolean;
    hasEnvOpenaiKey?: boolean;
  };
  brief: DailyBrief | null;
}

const URGENCY_META: Record<
  UrgencyLevel,
  { code: string; dot: string; text: string; label: string }
> = {
  critical: { code: "P0", dot: "bg-red-600", text: "text-red-600", label: "Critical" },
  high: { code: "P1", dot: "bg-amber-500", text: "text-amber-600", label: "High" },
  medium: { code: "P2", dot: "bg-blue-600", text: "text-blue-600", label: "Medium" },
  low: { code: "P3", dot: "bg-gray-400", text: "text-gray-500", label: "Low" },
};

function formatTime(isoOrDate: string, timezone?: string): string {
  if (!isoOrDate) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return "All day";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(d);
}

function formatRelativeDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function DashboardClient() {
  const [data, setData] = useState<BriefApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSentToast, setEmailSentToast] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [oauthGuideOpen, setOauthGuideOpen] = useState(false);
  const [googleClientIdInput, setGoogleClientIdInput] = useState("");
  const [googleClientSecretInput, setGoogleClientSecretInput] = useState("");
  const [savingOAuth, setSavingOAuth] = useState(false);
  const [urgencyFilter, setUrgencyFilter] = useState<"all" | UrgencyLevel>("all");

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<(SearchResult & { isDemo?: boolean }) | null>(
    null
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadBriefState = useCallback(async () => {
    try {
      const res = await fetch("/api/brief", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load daily brief");
      const json = (await res.json()) as BriefApiResponse;
      setData(json);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load state");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBriefState();
    const interval = setInterval(loadBriefState, 60_000);
    return () => clearInterval(interval);
  }, [loadBriefState]);

  const handleRunScan = async () => {
    setScanning(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/brief", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Scan failed");
      await loadBriefState();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const handleToggleTodo = async (todoId: string, completed: boolean) => {
    if (!data?.brief) return;
    setData({
      ...data,
      brief: {
        ...data.brief,
        todos: data.brief.todos.map((t) => (t.id === todoId ? { ...t, completed } : t)),
      },
    });
    await fetch("/api/brief", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ todoId, completed }),
    });
  };

  const handleSaveSettings = async (updated: AgentSettings) => {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    if (!res.ok) {
      const json = await res.json();
      throw new Error(json.error || "Failed to save settings");
    }
    await loadBriefState();
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Search failed");
      setSearchResult(json);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setSearchResult(null);
    await loadBriefState();
  };

  const handleSendBriefEmail = async () => {
    setSendingEmail(true);
    setErrorBanner(null);
    setEmailSentToast(null);
    try {
      const res = await fetch("/api/brief/email", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to send email");
      setEmailSentToast(`Sent to ${json.sentTo}`);
      setTimeout(() => setEmailSentToast(null), 4000);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to send email");
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSaveAndSignInGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleClientIdInput.trim() || !googleClientSecretInput.trim()) return;
    setSavingOAuth(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googleClientId: googleClientIdInput.trim(),
          googleClientSecret: googleClientSecretInput.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to save Google OAuth credentials");
      window.location.href = "/api/auth/google";
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to save credentials");
      setSavingOAuth(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
        <div className="flex items-center gap-2.5 text-gray-500 text-sm">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          Loading workspace...
        </div>
      </div>
    );
  }

  const { isConnected, oauthConfigured, user, settings, brief } = data;
  const todos = brief?.todos || [];
  const filteredTodos =
    urgencyFilter === "all" ? todos : todos.filter((t) => t.urgency === urgencyFilter);
  const pendingCount = todos.filter((t) => !t.completed).length;
  const meetings = brief?.meetings || [];

  const todayFormatted = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: settings.timezone || "UTC",
  }).format(new Date());

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-gray-900">
      {/* Crisp White Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <svg
              className="w-5 h-5 text-blue-600 shrink-0"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <rect x="2" y="2.5" width="16" height="15" rx="3" stroke="currentColor" strokeWidth="1.75" />
              <path d="M5.5 7.5H14.5M5.5 10.5H11.5M5.5 13.5H9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <span className="text-sm font-semibold tracking-tight text-gray-900 truncate">
              {settings.employeeName ? `${settings.employeeName}'s Brief` : "Daily Brief"}
            </span>
            <span className="hidden sm:inline text-xs font-mono-tabular text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
              {todayFormatted}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSettingsOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition font-mono-tabular"
              title="Change daily trigger time"
            >
              <Clock className="w-3.5 h-3.5 text-gray-400" />
              {settings.schedulerEnabled
                ? `${settings.dailyTriggerTime} · ${settings.timezone}`
                : "Paused"}
            </button>

            <button
              onClick={handleRunScan}
              disabled={scanning}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
              <span>{scanning ? "Scanning" : "Scan now"}</span>
            </button>

            {isConnected && (
              <button
                onClick={handleSendBriefEmail}
                disabled={sendingEmail}
                title="Send today's brief to your Gmail"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition"
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {emailSentToast ? emailSentToast : sendingEmail ? "Sending..." : "Email me"}
                </span>
              </button>
            )}

            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 transition"
              title="Preferences"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {isConnected && user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
                <span className="hidden lg:inline text-xs text-gray-600">{user.email}</span>
                <button
                  onClick={handleDisconnect}
                  title="Sign out"
                  className="p-1.5 rounded-md text-gray-500 hover:text-red-600 hover:bg-gray-100 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : oauthConfigured ? (
              <a
                href="/api/auth/google"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 transition"
              >
                <GoogleMark />
                <span>Sign in with Google</span>
              </a>
            ) : (
              <button
                onClick={() => setOauthGuideOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 transition"
              >
                <GoogleMark />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1260px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Demo Strip */}
        {!isConnected && (
          <div className="rounded-md bg-blue-50/70 border border-blue-200/80 px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-950">
            <span>
              Demo preview active. Sign in with Google to scan your live Gmail and Calendar.
            </span>
            {oauthConfigured ? (
              <a
                href="/api/auth/google"
                className="font-semibold text-blue-700 hover:text-blue-900 shrink-0"
              >
                Sign in with Google →
              </a>
            ) : (
              <button
                onClick={() => setOauthGuideOpen(true)}
                className="font-semibold text-blue-700 hover:text-blue-900 shrink-0 text-left"
              >
                Connect Gmail →
              </button>
            )}
          </div>
        )}

        {errorBanner && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 flex items-center justify-between text-xs text-red-800">
            <span>{errorBanner}</span>
            <button onClick={() => setErrorBanner(null)} className="p-0.5 hover:bg-red-100 rounded">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Command-style Live Email Search */}
        <section className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <form onSubmit={handleSearch} className="flex items-center px-4 py-2.5 gap-3">
            <Search className="w-4 h-4 text-gray-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your Gmail for an answer (e.g. 'What did Elena say about Q4 budget?')"
              className="flex-1 bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
            />
            {!searchQuery && !isConnected && (
              <div className="hidden md:flex items-center gap-1.5">
                {["Q4 budget", "API rate limit", "benefits"].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setSearchQuery(sample)}
                    className="px-2 py-0.5 rounded text-[11px] text-gray-600 bg-gray-100 hover:bg-gray-200 transition"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-40 transition shrink-0"
            >
              {searching ? "Searching..." : "Search"}
            </button>
          </form>

          {searchResult && (
            <div className="border-t border-gray-200 bg-gray-50 px-4 py-3.5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-mono-tabular text-gray-500">
                    {searchResult.scannedCount} email{searchResult.scannedCount === 1 ? "" : "s"}{" "}
                    scanned · {searchResult.providerUsed}
                  </div>
                  <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                    {searchResult.answer}
                  </p>
                </div>
                <button
                  onClick={() => setSearchResult(null)}
                  className="p-1 text-gray-400 hover:text-gray-700 rounded"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {searchResult.citations.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {searchResult.citations.map((c) => (
                    <a
                      key={c.id}
                      href={c.gmailUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-gray-200 hover:border-blue-400 text-xs text-gray-700 transition max-w-xs"
                    >
                      <span className="truncate font-medium">{c.subject}</span>
                      <ArrowUpRight className="w-3 h-3 text-gray-400 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Action Queue */}
          <section className="lg:col-span-7 bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-gray-900">Action Queue</h2>
                  <span className="text-xs font-mono-tabular text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                    {pendingCount} open
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Most urgent to least urgent · {brief?.providerUsed || "Ready"}
                </p>
              </div>

              {/* Segmented Filter Control */}
              <div className="inline-flex items-center p-0.5 rounded-md bg-gray-100 border border-gray-200/80 text-xs">
                {(["all", "critical", "high", "medium", "low"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setUrgencyFilter(lvl)}
                    className={`px-2.5 py-1 rounded capitalize transition ${
                      urgencyFilter === lvl
                        ? "bg-white text-gray-900 font-medium shadow-2xs border border-gray-200/60"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {brief?.summaryNote && (
              <div className="px-5 py-2 bg-gray-50/80 border-b border-gray-200 text-xs text-gray-600 flex items-center justify-between gap-4">
                <span className="truncate">{brief.summaryNote}</span>
                {brief.generatedAt && (
                  <span className="text-[11px] font-mono-tabular text-gray-400 shrink-0">
                    {formatRelativeDate(brief.generatedAt)}
                  </span>
                )}
              </div>
            )}

            <div className="divide-y divide-gray-200">
              {filteredTodos.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-gray-500">
                  No open tasks in this view.
                </div>
              ) : (
                filteredTodos.map((todo) => {
                  const meta = URGENCY_META[todo.urgency];
                  return (
                    <div
                      key={todo.id}
                      className={`px-5 py-3.5 transition ${
                        todo.completed ? "bg-gray-50/60 opacity-55" : "hover:bg-gray-50/70"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => handleToggleTodo(todo.id, !todo.completed)}
                          className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 transition ${
                            todo.completed
                              ? "bg-blue-600 border-blue-600 text-white"
                              : "border-gray-300 hover:border-blue-600"
                          }`}
                          aria-label={todo.completed ? "Mark incomplete" : "Mark complete"}
                        >
                          {todo.completed && <Check className="w-3 h-3" />}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold">
                                <span className={`inline-block w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                                <span className={meta.text}>{meta.code}</span>
                              </span>
                              <span className="text-gray-500">{meta.label}</span>
                              {todo.deadlineHint && (
                                <>
                                  <span className="text-gray-300">·</span>
                                  <span className="font-mono-tabular text-red-600 font-medium">
                                    Due {todo.deadlineHint}
                                  </span>
                                </>
                              )}
                            </div>
                            <span className="text-[11px] font-mono-tabular text-gray-400 shrink-0">
                              {formatRelativeDate(todo.receivedAt)}
                            </span>
                          </div>

                          <h3
                            className={`text-sm font-medium text-gray-900 leading-snug ${
                              todo.completed ? "line-through text-gray-500" : ""
                            }`}
                          >
                            {todo.title}
                          </h3>

                          <p className="text-xs text-gray-600 leading-relaxed">{todo.reason}</p>

                          <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                            <span className="text-gray-500 truncate">{todo.sender}</span>
                            <a
                              href={todo.gmailUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-blue-600 hover:text-blue-800 font-medium shrink-0"
                            >
                              Open
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Column: Today's Meetings */}
          <section className="lg:col-span-5 bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Today&apos;s Meetings</h2>
                <p className="text-xs text-gray-500 mt-0.5">{settings.timezone}</p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <span
                  className={`w-2 h-2 rounded-full ${
                    meetings.length > 0 ? "bg-blue-600" : "bg-gray-300"
                  }`}
                />
                <span className="text-gray-800 font-mono-tabular">
                  {meetings.length > 0
                    ? `${meetings.length} scheduled`
                    : "None today"}
                </span>
              </div>
            </div>

            {meetings.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-1">
                <div className="text-sm font-medium text-gray-800">No meetings scheduled today</div>
                <div className="text-xs text-gray-500">Your calendar is clear.</div>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {meetings.map((m) => (
                  <div key={m.id} className="px-5 py-3.5 flex items-start gap-4 hover:bg-gray-50/70 transition">
                    <div className="w-24 shrink-0 pt-0.5 font-mono-tabular text-xs text-gray-600">
                      {m.isAllDay
                        ? "All day"
                        : `${formatTime(m.startTime, settings.timezone)}–${formatTime(
                            m.endTime,
                            settings.timezone
                          )}`}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="text-sm font-medium text-gray-900 leading-snug">{m.title}</h3>
                      <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                        <span className="truncate">
                          {m.organizer} · {m.attendeesCount}
                        </span>
                        {m.meetingLink && (
                          <a
                            href={m.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium text-blue-600 hover:text-blue-800 shrink-0"
                          >
                            Join
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />

      {/* Google Sign-In One-Time OAuth Setup Modal */}
      {oauthGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/35 p-4">
          <div className="bg-white rounded-lg border border-gray-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">Sign in with Google</h2>
              <button
                onClick={() => setOauthGuideOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              Enter your Google Cloud OAuth Client ID and Secret once (or set them in{" "}
              <code className="px-1 py-0.5 rounded bg-gray-100">.env</code> for your whole team) to
              open Google Sign-In.
            </p>
            <form onSubmit={handleSaveAndSignInGoogle} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Google OAuth Client ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="1234567890-xxxx.apps.googleusercontent.com"
                  value={googleClientIdInput}
                  onChange={(e) => setGoogleClientIdInput(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Google OAuth Client Secret
                </label>
                <input
                  type="password"
                  required
                  placeholder="GOCSPX-..."
                  value={googleClientSecretInput}
                  onChange={(e) => setGoogleClientSecretInput(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="text-[11px] text-gray-500 bg-gray-50 p-2.5 rounded border border-gray-200 font-mono-tabular">
                Redirect URI: http://localhost:3000/api/auth/callback
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOauthGuideOpen(false)}
                  className="px-3.5 py-1.5 rounded-md text-xs font-medium text-gray-600 hover:bg-gray-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOAuth}
                  className="px-4 py-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition"
                >
                  {savingOAuth ? "Redirecting..." : "Save & Sign in with Google"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
