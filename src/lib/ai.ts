import type {
  AgentSettings,
  EmailCitation,
  EmailMessage,
  TodoItem,
  UrgencyLevel,
} from "./types";

function resolveProvider(settings: AgentSettings): {
  provider: "gemini" | "openai" | "local";
  apiKey: string;
} {
  const geminiKey = settings.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";
  const openaiKey = settings.openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim() || "";

  if (settings.aiProvider === "gemini" && geminiKey) {
    return { provider: "gemini", apiKey: geminiKey };
  }
  if (settings.aiProvider === "openai" && openaiKey) {
    return { provider: "openai", apiKey: openaiKey };
  }
  if (settings.aiProvider === "auto") {
    if (geminiKey) return { provider: "gemini", apiKey: geminiKey };
    if (openaiKey) return { provider: "openai", apiKey: openaiKey };
  }
  return { provider: "local", apiKey: "" };
}

async function callGemini(apiKey: string, prompt: string, jsonMode = false): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: jsonMode
        ? { responseMimeType: "application/json", temperature: 0.2 }
        : { temperature: 0.3 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callOpenAI(apiKey: string, prompt: string, jsonMode = false): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "";
}

function heuristicTodoAnalysis(
  emails: EmailMessage[],
  settings: AgentSettings
): { todos: TodoItem[]; summaryNote: string } {
  const vipSet = settings.vipSenders.map((s) => s.toLowerCase().trim()).filter(Boolean);
  const kwList = settings.urgencyKeywords.map((k) => k.toLowerCase().trim()).filter(Boolean);

  const scored: TodoItem[] = [];

  for (const email of emails) {
    const text = `${email.subject} ${email.snippet} ${email.body}`.toLowerCase();
    const senderLower = `${email.from} ${email.fromEmail}`.toLowerCase();

    // Skip obvious promotions unless VIP or keyword match
    const isPromo =
      email.labels.includes("CATEGORY_PROMOTIONS") ||
      email.labels.includes("CATEGORY_SOCIAL") ||
      text.includes("unsubscribe");

    let score = 35;
    const reasons: string[] = [];

    if (vipSet.some((v) => senderLower.includes(v))) {
      score += 35;
      reasons.push("VIP sender");
    }

    const matchedKws = kwList.filter((kw) => text.includes(kw));
    if (matchedKws.length > 0) {
      score += Math.min(35, matchedKws.length * 14);
      reasons.push(`Matches: ${matchedKws.slice(0, 3).join(", ")}`);
    }

    if (email.labels.includes("IMPORTANT")) {
      score += 12;
      reasons.push("Marked Important");
    }
    if (email.labels.includes("UNREAD")) {
      score += 8;
    }
    if (/\b(today|eod|asap|before \d|deadline|due)\b/i.test(text)) {
      score += 18;
      reasons.push("Time-sensitive language");
    }
    if (/\b(please|can you|need your|review|approve|confirm|reply|sign)\b/i.test(text)) {
      score += 10;
      if (reasons.length === 0) reasons.push("Action or reply requested");
    }

    if (isPromo && matchedKws.length === 0 && !vipSet.some((v) => senderLower.includes(v))) {
      continue;
    }

    score = Math.max(10, Math.min(99, score));
    const urgency: UrgencyLevel =
      score >= 85 ? "critical" : score >= 68 ? "high" : score >= 45 ? "medium" : "low";

    const deadlineMatch = text.match(
      /\b(today(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?|tomorrow|before\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)|by\s+(?:monday|tuesday|wednesday|thursday|friday|eod))\b/i
    );

    scored.push({
      id: email.id,
      emailId: email.id,
      title: email.subject,
      reason: reasons.length > 0 ? reasons.join(" · ") : email.snippet.slice(0, 110),
      sender: email.from,
      senderEmail: email.fromEmail,
      subject: email.subject,
      receivedAt: email.date,
      urgency,
      urgencyScore: score,
      deadlineHint: deadlineMatch ? deadlineMatch[0] : undefined,
      gmailUrl: email.gmailUrl,
      completed: false,
    });
  }

  scored.sort((a, b) => b.urgencyScore - a.urgencyScore);

  return {
    todos: scored.slice(0, 12),
    summaryNote: `Scanned ${emails.length} recent emails using local priority rules. Add a Gemini or OpenAI key in Settings for deeper AI summarization.`,
  };
}

export async function analyzeEmailsForTodos(
  emails: EmailMessage[],
  settings: AgentSettings
): Promise<{ todos: TodoItem[]; summaryNote: string; providerUsed: string }> {
  if (emails.length === 0) {
    return {
      todos: [],
      summaryNote: "No recent emails found in your scan window.",
      providerUsed: "None",
    };
  }

  const { provider, apiKey } = resolveProvider(settings);
  if (provider === "local") {
    const local = heuristicTodoAnalysis(emails, settings);
    return { ...local, providerUsed: "Local Priority Engine" };
  }

  const emailDigest = emails.map((e) => ({
    id: e.id,
    from: `${e.from} <${e.fromEmail}>`,
    subject: e.subject,
    date: e.date,
    labels: e.labels,
    body: e.body.slice(0, 800),
  }));

  const prompt = `You are a sharp executive assistant agent scanning an employee's Gmail inbox to build their Daily Brief.
Employee Name: ${settings.employeeName || "Employee"}
VIP Senders: ${settings.vipSenders.join(", ") || "None specified"}
Urgency Keywords: ${settings.urgencyKeywords.join(", ") || "None specified"}
Custom Instructions: ${settings.customInstructions || "Prioritize urgent tasks and ignore newsletters."}

Analyze these ${emails.length} emails and extract actionable TO-DO items, sorted from MOST URGENT to LEAST URGENT.
Skip pure marketing newsletters, spam, or FYI-only automated receipts unless action is needed.

Return ONLY valid JSON with this exact shape:
{
  "summaryNote": "1-2 sentence executive overview of today's inbox",
  "todos": [
    {
      "emailId": "exact id from input",
      "title": "concise imperative action item (max 12 words)",
      "reason": "1 sentence explaining why this matters / what is requested",
      "urgency": "critical" | "high" | "medium" | "low",
      "urgencyScore": 1-100,
      "deadlineHint": "optional short deadline string like 'Today 2 PM' or null"
    }
  ]
}

Emails:
${JSON.stringify(emailDigest)}`;

  try {
    const raw =
      provider === "gemini"
        ? await callGemini(apiKey, prompt, true)
        : await callOpenAI(apiKey, prompt, true);

    const parsed = JSON.parse(raw) as {
      summaryNote?: string;
      todos?: Array<{
        emailId: string;
        title: string;
        reason: string;
        urgency: UrgencyLevel;
        urgencyScore: number;
        deadlineHint?: string | null;
      }>;
    };

    const emailMap = new Map(emails.map((e) => [e.id, e]));
    const todos: TodoItem[] = [];

    for (const item of parsed.todos || []) {
      const src = emailMap.get(item.emailId);
      if (!src) continue;
      todos.push({
        id: src.id,
        emailId: src.id,
        title: item.title || src.subject,
        reason: item.reason || src.snippet,
        sender: src.from,
        senderEmail: src.fromEmail,
        subject: src.subject,
        receivedAt: src.date,
        urgency: ["critical", "high", "medium", "low"].includes(item.urgency)
          ? item.urgency
          : "medium",
        urgencyScore: typeof item.urgencyScore === "number" ? item.urgencyScore : 50,
        deadlineHint: item.deadlineHint || undefined,
        gmailUrl: src.gmailUrl,
        completed: false,
      });
    }

    todos.sort((a, b) => b.urgencyScore - a.urgencyScore);

    return {
      todos,
      summaryNote: parsed.summaryNote || `Scanned ${emails.length} emails.`,
      providerUsed: provider === "gemini" ? "Gemini 2.5 Flash" : "OpenAI GPT-4o mini",
    };
  } catch (err) {
    console.warn("AI todo analysis failed, falling back to local heuristic:", err);
    const local = heuristicTodoAnalysis(emails, settings);
    return {
      ...local,
      providerUsed: "Local Priority Engine (AI fallback)",
    };
  }
}

export async function answerEmailSearchQuery(
  query: string,
  emails: EmailMessage[],
  settings: AgentSettings
): Promise<{ answer: string; citations: EmailCitation[]; providerUsed: string }> {
  const citations: EmailCitation[] = emails.slice(0, 6).map((e) => ({
    id: e.id,
    subject: e.subject,
    from: `${e.from} <${e.fromEmail}>`,
    date: e.date,
    snippet: e.snippet,
    gmailUrl: e.gmailUrl,
  }));

  if (emails.length === 0) {
    return {
      answer: `I scanned your Gmail for "${query}" and didn't find any matching emails.`,
      citations: [],
      providerUsed: "Gmail Search",
    };
  }

  const { provider, apiKey } = resolveProvider(settings);
  if (provider === "local") {
    const top = emails[0];
    return {
      answer: `Found ${emails.length} matching email${
        emails.length === 1 ? "" : "s"
      }. Most relevant: "${top.subject}" from ${top.from} — ${top.snippet}`,
      citations,
      providerUsed: "Gmail Keyword Search",
    };
  }

  const context = emails.slice(0, 12).map((e) => ({
    id: e.id,
    from: `${e.from} <${e.fromEmail}>`,
    subject: e.subject,
    date: e.date,
    body: e.body.slice(0, 1200),
  }));

  const prompt = `You are a personal email search assistant. Answer the user's question directly and concisely using ONLY the provided Gmail messages. Cite sender names and dates when helpful. If the emails don't contain the answer, say so clearly.

User Question: "${query}"

Matching Emails:
${JSON.stringify(context)}`;

  try {
    const answer =
      provider === "gemini"
        ? await callGemini(apiKey, prompt, false)
        : await callOpenAI(apiKey, prompt, false);

    return {
      answer: answer.trim() || `Found ${emails.length} relevant emails.`,
      citations,
      providerUsed: provider === "gemini" ? "Gemini 2.5 Flash" : "OpenAI GPT-4o mini",
    };
  } catch (err) {
    console.warn("AI search synthesis failed:", err);
    const top = emails[0];
    return {
      answer: `Found ${emails.length} matching email(s). Top match from ${top.from}: "${top.subject}" — ${top.snippet}`,
      citations,
      providerUsed: "Gmail Search (AI fallback)",
    };
  }
}
