import { supabase } from "@/src/lib/supabase";
import type { QAEntry } from "@/src/lib/types";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "can", "do", "does", "for", "from", "how", "i", "in", "is", "it", "my", "of", "on", "or", "the", "to", "we", "what", "when", "where", "which", "who", "why", "with",
]);
const MATCH_THRESHOLD = 0.44;

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function tokens(value: string) {
  return [...new Set(normalize(value).split(" ").filter((word) => word.length > 1 && !STOP_WORDS.has(word)))];
}

function scoreMatch(question: string, entry: QAEntry) {
  const normalizedQuestion = normalize(question);
  const normalizedEntry = normalize(entry.question);
  if (normalizedQuestion === normalizedEntry) return 1;
  if (normalizedQuestion.length > 5 && (normalizedEntry.includes(normalizedQuestion) || normalizedQuestion.includes(normalizedEntry))) return 0.92;

  const queryTokens = tokens(question);
  const entryTokens = tokens(`${entry.question} ${entry.keywords.join(" ")}`);
  if (!queryTokens.length || !entryTokens.length) return 0;
  const overlap = queryTokens.filter((word) => entryTokens.includes(word)).length;
  const queryCoverage = overlap / queryTokens.length;
  const entryCoverage = overlap / entryTokens.length;
  return Math.min(0.9, queryCoverage * 0.72 + entryCoverage * 0.18);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const question = typeof body === "object" && body !== null && "question" in body
    ? String((body as { question: unknown }).question).trim()
    : "";

  if (question.length < 3) return Response.json({ error: "Please enter a longer question." }, { status: 400 });
  if (question.length > 500) return Response.json({ error: "Question must be 500 characters or fewer." }, { status: 400 });

  const { data, error } = await supabase.from("qa_entries").select("*").eq("status", "approved");
  if (error) return Response.json({ error: "The knowledge base is unavailable. Check the Supabase schema setup." }, { status: 503 });

  const ranked = ((data ?? []) as QAEntry[])
    .map((entry) => ({ entry, score: scoreMatch(question, entry) }))
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  const answered = Boolean(best && best.score >= MATCH_THRESHOLD);

  const logResult = await supabase.from("question_logs").insert({
    question,
    matched_qa_id: answered ? best.entry.id : null,
    confidence: best?.score ?? 0,
    answered,
  });

  if (!answered) {
    const normalized = normalize(question).slice(0, 500);
    const queueResult = await supabase.rpc("queue_unanswered", { p_question: question, p_normalized: normalized });
    if (queueResult.error || logResult.error) {
      console.error("QA telemetry write failed", queueResult.error ?? logResult.error);
    }
    return Response.json({ answered: false, answer: null, confidence: best?.score ?? 0, message: "I don’t have an approved answer for that yet. I’ve added your question to the review queue." });
  }

  if (logResult.error) console.error("QA question log failed", logResult.error);
  return Response.json({ answered: true, answer: best.entry.answer, matchedQuestion: best.entry.question, confidence: best.score });
}

