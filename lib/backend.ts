// Server-only helpers for the Next.js API routes that forward requests to the RAG backend.
// RAG_API_URL is read at request time (no NEXT_PUBLIC_ prefix), so the backend address never
// reaches the browser and can change without rebuilding the app.

const DEFAULT_RAG_API_URL = "http://localhost:8000";
// Retrieval plus generation can take a while. The backend allows Gemini 30 s and the local LLM
// 180 s, so wait a little longer than that and let the backend report its own, clearer timeout.
const TIMEOUT_MS = 200_000;

export function ragApiUrl(path: string) {
  const base = (process.env.RAG_API_URL || DEFAULT_RAG_API_URL).replace(
    /\/+$/,
    "",
  );
  return `${base}${path}`;
}

const detail = (message: string, status: number) =>
  Response.json({ detail: message }, { status });

// Forwards a request to the backend and returns its status and JSON body unchanged.
// Network failures and timeouts become readable {"detail": ...} errors, matching the backend's format.
export async function forward(
  request: Request,
  path: string,
  init: RequestInit = {},
) {
  // Stop when the browser cancels (the Stop button) or when the backend takes too long.
  const signal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(TIMEOUT_MS),
  ]);
  let response: Response;
  try {
    response = await fetch(ragApiUrl(path), {
      ...init,
      signal,
      cache: "no-store",
    });
  } catch (error) {
    if (request.signal.aborted) return detail("Request cancelled.", 499);
    if (error instanceof DOMException && error.name === "TimeoutError")
      return detail("The answer took too long. Please try again.", 504);
    console.error(`RAG backend unreachable at ${ragApiUrl(path)}:`, error);
    return detail(
      "The answer service is unavailable. Check that the backend is running and RAG_API_URL is correct.",
      503,
    );
  }
  const body = await response.text();
  return new Response(body, {
    status: response.status,
    headers: {
      "Content-Type":
        response.headers.get("Content-Type") ?? "application/json",
    },
  });
}
