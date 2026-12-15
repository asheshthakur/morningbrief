import { NextRequest, NextResponse } from "next/server";
import { ensureSchedulerStarted } from "@/lib/scheduler";
import { readStore, updateSettings } from "@/lib/store";
import type { AgentSettings } from "@/lib/types";

export async function PUT(req: NextRequest) {
  ensureSchedulerStarted();
  try {
    const body = (await req.json()) as Partial<AgentSettings>;
    const current = readStore().settings;

    const patch: Partial<AgentSettings> = {
      employeeName: body.employeeName ?? current.employeeName,
      dailyTriggerTime: body.dailyTriggerTime ?? current.dailyTriggerTime,
      timezone: body.timezone ?? current.timezone,
      schedulerEnabled:
        typeof body.schedulerEnabled === "boolean"
          ? body.schedulerEnabled
          : current.schedulerEnabled,
      emailDigestEnabled:
        typeof body.emailDigestEnabled === "boolean"
          ? body.emailDigestEnabled
          : current.emailDigestEnabled,
      scanWindowHours:
        typeof body.scanWindowHours === "number"
          ? body.scanWindowHours
          : current.scanWindowHours,
      maxEmailsToScan:
        typeof body.maxEmailsToScan === "number"
          ? body.maxEmailsToScan
          : current.maxEmailsToScan,
      vipSenders: Array.isArray(body.vipSenders) ? body.vipSenders : current.vipSenders,
      urgencyKeywords: Array.isArray(body.urgencyKeywords)
        ? body.urgencyKeywords
        : current.urgencyKeywords,
      customInstructions: body.customInstructions ?? current.customInstructions,
      aiProvider: body.aiProvider ?? current.aiProvider,
    };

    if (typeof body.geminiApiKey === "string" && !body.geminiApiKey.startsWith("••••")) {
      patch.geminiApiKey = body.geminiApiKey.trim();
    }
    if (typeof body.openaiApiKey === "string" && !body.openaiApiKey.startsWith("••••")) {
      patch.openaiApiKey = body.openaiApiKey.trim();
    }
    if (typeof body.googleClientId === "string" && !body.googleClientId.startsWith("••••")) {
      patch.googleClientId = body.googleClientId.trim();
    }
    if (typeof body.googleClientSecret === "string" && !body.googleClientSecret.startsWith("••••")) {
      patch.googleClientSecret = body.googleClientSecret.trim();
    }

    const updated = updateSettings(patch);
    return NextResponse.json({
      ok: true,
      settings: {
        ...updated,
        geminiApiKey: updated.geminiApiKey ? `••••${updated.geminiApiKey.slice(-4)}` : "",
        openaiApiKey: updated.openaiApiKey ? `••••${updated.openaiApiKey.slice(-4)}` : "",
        googleClientId: updated.googleClientId ? `••••${updated.googleClientId.slice(-4)}` : "",
        googleClientSecret: updated.googleClientSecret
          ? `••••${updated.googleClientSecret.slice(-4)}`
          : "",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
