import type { Provider, RetrievalStats, Source, Timings } from "@/lib/types";

// The browser calls this app's own API routes (app/api/rag/*), which forward to the RAG backend at
// RAG_API_URL (see lib/backend.ts). NEXT_PUBLIC_API_BASE can point elsewhere, e.g. a gateway.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "/api/rag";

export type Answer = {
  answer: string;
  sources: Source[];
  provider?: Provider;
  timings?: Timings;
  retrieval?: RetrievalStats;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
const optional = (value: unknown, type: "number" | "string") =>
  value === undefined || typeof value === type;
export function isSource(value: unknown): value is Source {
  return (
    isRecord(value) &&
    typeof value.doc_title === "string" &&
    typeof value.section === "string" &&
    typeof value.score === "number" &&
    optional(value.citation, "number") &&
    optional(value.chunk_id, "string") &&
    optional(value.pages, "string") &&
    optional(value.text, "string")
  );
}
export function isProvider(value: unknown): value is Provider {
  return value === "gemini" || value === "local";
}
export function isTimings(value: unknown): value is Timings {
  return (
    isRecord(value) &&
    typeof value.retrieval_seconds === "number" &&
    (value.llm_seconds === null || typeof value.llm_seconds === "number") &&
    optional(value.total_seconds, "number") &&
    optional(value.embedding_seconds, "number") &&
    optional(value.search_seconds, "number") &&
    optional(value.filter_seconds, "number")
  );
}
export function isRetrievalStats(value: unknown): value is RetrievalStats {
  return (
    isRecord(value) &&
    typeof value.candidates === "number" &&
    typeof value.kept === "number" &&
    typeof value.threshold === "number" &&
    optional(value.top_score, "number")
  );
}
function isAnswer(value: unknown): value is Answer {
  return (
    isRecord(value) &&
    typeof value.answer === "string" &&
    Array.isArray(value.sources) &&
    value.sources.every(isSource) &&
    (value.provider === undefined || isProvider(value.provider)) &&
    (value.timings === undefined || isTimings(value.timings)) &&
    (value.retrieval === undefined || isRetrievalStats(value.retrieval))
  );
}

export class AskError extends Error {}

function errorMessage(status: number, data: unknown) {
  // The backend sends readable messages as {"detail": "..."}; validation errors (422) send a list instead.
  if (isRecord(data) && typeof data.detail === "string") return data.detail;
  if (status === 422)
    return "Your question could not be processed. Keep it under 4,000 characters.";
  if (status === 429) return "Too many requests. Wait a moment and try again.";
  if (status === 404 || status === 502 || status === 503)
    return "The answer service is unavailable. Check that the gateway and backend are running.";
  if (status === 504) return "The answer took too long. Please try again.";
  return `Something went wrong (HTTP ${status}). Please try again.`;
}

export async function askQuestion(
  question: string,
  provider: Provider,
  signal: AbortSignal,
): Promise<Answer> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, provider }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AskError(
      "Could not reach the server. Check that the gateway and backend are running.",
    );
  }
  const data: unknown = await response.json().catch(() => null);
  if (response.ok && isAnswer(data)) return data;
  throw new AskError(
    response.ok
      ? "The server sent an unexpected answer. Please try again."
      : errorMessage(response.status, data),
  );
}
