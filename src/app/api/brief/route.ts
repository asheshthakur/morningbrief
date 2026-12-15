import { NextRequest, NextResponse } from "next/server";
import { generateAndSaveBrief } from "@/lib/brief-runner";
import { getDemoBrief } from "@/lib/demo-data";
import { isGoogleOAuthConfigured } from "@/lib/google";
import { ensureSchedulerStarted } from "@/lib/scheduler";
import { readStore, toggleTodoCompleted } from "@/lib/store";

function maskKey(val: string): string {
  if (!val) return "";
  if (val.length <= 6) return "••••";
  return `••••${val.slice(-4)}`;
}

export async function GET() {
  ensureSchedulerStarted();
  const store = readStore();
  const isConnected = Boolean(store.user && store.tokens);
  const brief = store.latestBrief || (!isConnected ? getDemoBrief() : null);

  return NextResponse.json({
    oauthConfigured: isGoogleOAuthConfigured(),
    isConnected,
    user: store.user,
    lastScheduledRunDate: store.lastScheduledRunDate,
    settings: {
      ...store.settings,
      geminiApiKey: maskKey(store.settings.geminiApiKey),
      openaiApiKey: maskKey(store.settings.openaiApiKey),
      googleClientId: maskKey(store.settings.googleClientId || ""),
      googleClientSecret: maskKey(store.settings.googleClientSecret || ""),
      hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      hasEnvOpenaiKey: Boolean(process.env.OPENAI_API_KEY),
    },
    brief,
  });
}

export async function POST() {
  ensureSchedulerStarted();
  try {
    const brief = await generateAndSaveBrief("manual");
    return NextResponse.json({ ok: true, brief });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate daily brief";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as { todoId?: string; completed?: boolean };
    if (!body.todoId || typeof body.completed !== "boolean") {
      return NextResponse.json({ error: "todoId and completed are required" }, { status: 400 });
    }
    const brief = toggleTodoCompleted(body.todoId, body.completed);
    return NextResponse.json({ ok: true, brief });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update todo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
