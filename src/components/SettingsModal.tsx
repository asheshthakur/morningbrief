"use client";

import React, { useState } from "react";
import { X, Check } from "lucide-react";
import type { AgentSettings } from "@/lib/types";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AgentSettings & {
    hasEnvGeminiKey?: boolean;
    hasEnvOpenaiKey?: boolean;
  };
  onSave: (updated: AgentSettings) => Promise<void>;
}

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onSave,
}: SettingsModalProps) {
  const [form, setForm] = useState<AgentSettings>({ ...settings });
  const [vipInput, setVipInput] = useState(settings.vipSenders.join(", "));
  const [kwInput, setKwInput] = useState(settings.urgencyKeywords.join(", "));
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  if (!isOpen) return null;

  const detectedTz =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const timezoneOptions = Array.from(
    new Set([detectedTz, settings.timezone, ...COMMON_TIMEZONES].filter(Boolean))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: AgentSettings = {
        ...form,
        vipSenders: vipInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        urgencyKeywords: kwInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      await onSave(payload);
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        onClose();
      }, 500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/35 p-4">
      <div className="bg-white rounded-lg border border-gray-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Agent Settings</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Daily trigger schedule, priority rules, and model configuration
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Daily Schedule */}
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Daily Schedule
            </div>
            <div className="rounded-md border border-gray-200 bg-gray-50/60 p-4 space-y-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <span className="text-sm font-medium text-gray-900">
                    Run automatically once a day
                  </span>
                  <p className="text-xs text-gray-500">
                    Scans Gmail and Google Calendar at your chosen time
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.schedulerEnabled}
                  onChange={(e) => setForm({ ...form, schedulerEnabled: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-gray-200/80">
                <div>
                  <span className="text-sm font-medium text-gray-900">
                    Email this brief to my Gmail at trigger time
                  </span>
                  <p className="text-xs text-gray-500">
                    Sends your prioritized to-dos & meetings to your own inbox so you can check from your phone
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.emailDigestEnabled}
                  onChange={(e) => setForm({ ...form, emailDigestEnabled: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Trigger Time (24h)
                  </label>
                  <input
                    type="time"
                    value={form.dailyTriggerTime}
                    onChange={(e) => setForm({ ...form, dailyTriggerTime: e.target.value })}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-mono-tabular text-gray-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Timezone
                  </label>
                  <select
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-blue-600 focus:outline-none"
                  >
                    {timezoneOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Personalization & Priority Rules */}
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Inbox & Priority Rules
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Alex Morgan"
                  value={form.employeeName}
                  onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Scan Window
                </label>
                <select
                  value={form.scanWindowHours}
                  onChange={(e) => setForm({ ...form, scanWindowHours: Number(e.target.value) })}
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value={24}>Last 24 hours</option>
                  <option value={48}>Last 48 hours</option>
                  <option value={72}>Last 3 days</option>
                  <option value={168}>Last 7 days</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                VIP Senders (comma-separated)
              </label>
              <input
                type="text"
                placeholder="boss@company.com, @keyclient.com"
                value={vipInput}
                onChange={(e) => setVipInput(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Urgency Keywords (comma-separated)
              </label>
              <input
                type="text"
                placeholder="urgent, asap, deadline, invoice, approval"
                value={kwInput}
                onChange={(e) => setKwInput(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Instructions
              </label>
              <textarea
                rows={3}
                value={form.customInstructions}
                onChange={(e) => setForm({ ...form, customInstructions: e.target.value })}
                placeholder="What should the agent prioritize or skip?"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </section>

          {/* AI Provider */}
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Ranking Engine
            </div>
            <div className="space-y-3">
              <select
                value={form.aiProvider}
                onChange={(e) =>
                  setForm({
                    ...form,
                    aiProvider: e.target.value as AgentSettings["aiProvider"],
                  })
                }
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="auto">Auto (Gemini → OpenAI → Local Rules)</option>
                <option value="gemini">Gemini 2.5 Flash</option>
                <option value="openai">OpenAI GPT-4o mini</option>
                <option value="local">Local Rules (No API key)</option>
              </select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Gemini API Key{" "}
                    {settings.hasEnvGeminiKey && (
                      <span className="text-emerald-700 font-normal">(in .env)</span>
                    )}
                  </label>
                  <input
                    type="password"
                    placeholder="AIza..."
                    value={form.geminiApiKey}
                    onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
                    className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    OpenAI API Key{" "}
                    {settings.hasEnvOpenaiKey && (
                      <span className="text-emerald-700 font-normal">(in .env)</span>
                    )}
                  </label>
                  <input
                    type="password"
                    placeholder="sk-..."
                    value={form.openaiApiKey}
                    onChange={(e) => setForm({ ...form, openaiApiKey: e.target.value })}
                    className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md text-xs font-medium text-gray-600 hover:bg-gray-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved
                </>
              ) : saving ? (
                "Saving..."
              ) : (
                "Save"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
