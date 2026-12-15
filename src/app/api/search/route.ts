import { NextRequest, NextResponse } from "next/server";
import { answerEmailSearchQuery } from "@/lib/ai";
import { getDemoEmails } from "@/lib/demo-data";
import { fetchGmailMessages } from "@/lib/google";
import { readStore } from "@/lib/store";

const STOP_WORDS = new Set([
  "what",
  "when",
  "where",
  "who",
  "whom",
  "which",
  "why",
  "how",
  "did",
  "does",
  "do",
  "is",
  "are",
  "was",
  "were",
  "the",
  "a",
  "an",
  "about",
  "from",
  "for",
  "with",
  "any",
  "find",
  "search",
  "check",
  "tell",
  "me",
  "my",
  "email",
  "emails",
  "gmail",
  "have",
  "has",
  "had",
  "say",
  "said",
  "regarding",
  "on",
  "in",
  "to",
  "of",
  "and",
  "or",
]);

function buildGmailQuery(naturalQuery: string): string {
  const cleaned = naturalQuery
    .replace(/[?"'.,!]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w.toLowerCase()));

  if (cleaned.length === 0) {
    return naturalQuery;
  }
  // Use OR for broader recall when multiple terms, or exact terms if <= 3
  return cleaned.slice(0, 6).join(" ");
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { query?: string };
    const query = body.query?.trim();
    if (!query) {
      return NextResponse.json({ error: "Search query is required" }, { status: 400 });
    }

    const store = readStore();
    const isConnected = Boolean(store.user && store.tokens);

    let emails;
    if (isConnected) {
      const gmailQuery = buildGmailQuery(query);
      emails = await fetchGmailMessages(`${gmailQuery} -in:spam -in:trash`, 15);
      // If strict AND query returned 0, broaden with OR
      if (emails.length === 0 && gmailQuery.includes(" ")) {
        const orQuery = gmailQuery.split(/\s+/).join(" OR ");
        emails = await fetchGmailMessages(`(${orQuery}) -in:spam -in:trash`, 15);
      }
    } else {
      const terms = buildGmailQuery(query).toLowerCase().split(/\s+/);
      emails = getDemoEmails().filter((e) => {
        const hay = `${e.from} ${e.subject} ${e.body}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      });
    }

    const result = await answerEmailSearchQuery(query, emails, store.settings);

    return NextResponse.json({
      query,
      answer: result.answer,
      citations: result.citations,
      searchedAt: new Date().toISOString(),
      scannedCount: emails.length,
      providerUsed: result.providerUsed,
      isDemo: !isConnected,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
