// Server-only helpers for the Next.js API routes that forward requests to the RAG backend.
// - RAG_API_URL is read at request time (no NEXT_PUBLIC_ prefix): the backend address never
//   reaches the browser and can change without rebuilding the app.
// - The backend's session token is kept in an httpOnly cookie and attached here as
//   X-Session-Token, so browser JavaScript never sees it.
import { cookies } from "next/headers";

const DEFAULT_RAG_API_URL = "http://localhost:8000";
// Retrieval plus generation can take a while. The backend allows Gemini 30 s and the local LLM
// 180 s, so wait a little longer than that and let the backend report its own, clearer timeout.
const TIMEOUT_MS = 200_000;
const SESSION_COOKIE = "sokha_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 365; // one year
// Backend headers the browser may need (diagnostic ID, retry hint).
const PASSED_HEADERS = ["Content-Type", "X-Request-ID", "Retry-After"];

export function ragApiUrl(path: string) {
  const base = (process.env.RAG_API_URL || DEFAULT_RAG_API_URL).replace(
    /\/+$/,
    "",
  );
  return `${base}${path}`;
}

export const detail = (
  message: string,
  status: number,
  code = "request_failed",
) =>
  Response.json(
    { detail: message, code, retryable: status >= 500 },
    { status },
  );

class Unreachable extends Error {
  constructor(public response: Response) {
    super("RAG backend request failed");
  }
}

async function call(request: Request, path: string, init: RequestInit) {
  // Stop when the browser cancels (the Stop button) or when the backend takes too long.
  const signal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(TIMEOUT_MS),
  ]);
  try {
    return await fetch(ragApiUrl(path), { ...init, signal, cache: "no-store" });
  } catch (error) {
    if (request.signal.aborted)
      throw new Unreachable(detail("Request cancelled.", 499, "cancelled"));
    if (error instanceof DOMException && error.name === "TimeoutError")
      throw new Unreachable(
        detail("The answer took too long. Please try again.", 504, "timeout"),
      );
    console.error(`RAG backend unreachable at ${ragApiUrl(path)}:`, error);
    throw new Unreachable(
      detail(
        "The answer service is unavailable. Check that the backend is running and RAG_API_URL is correct.",
        503,
        "backend_unreachable",
      ),
    );
  }
}

// Returns this browser's backend session token, creating one (and its cookie) if needed.
async function sessionToken(request: Request, renew = false) {
  const store = await cookies();
  const saved = store.get(SESSION_COOKIE)?.value;
  if (saved && !renew) return saved;
  const response = await call(request, "/sessions", { method: "POST" });
  const data: unknown = await response.json().catch(() => null);
  const token =
    response.ok &&
    typeof data === "object" &&
    data !== null &&
    "session_token" in data
      ? String(data.session_token)
      : null;
  if (!token)
    throw new Unreachable(
      detail(
        "Could not start a chat session. Please try again.",
        503,
        "session_failed",
      ),
    );
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/rag",
    maxAge: SESSION_MAX_AGE,
  });
  return token;
}

function relay(response: Response, body: string) {
  const headers = new Headers();
  for (const name of PASSED_HEADERS) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  // 204/304 responses must not carry a body.
  const empty = response.status === 204 || response.status === 304;
  return new Response(empty ? null : body, {
    status: response.status,
    headers,
  });
}

// Forwards a request to the backend and returns its status, JSON body and useful headers unchanged.
// With `session`, the browser's session token is attached; an expired or unknown token
// (for example after the backend database was reset) is replaced once, automatically.
export async function forward(
  request: Request,
  path: string,
  init: RequestInit = {},
  { session = false } = {},
) {
  try {
    const send = async (renew: boolean) => {
      const headers = new Headers(init.headers);
      if (session)
        headers.set("X-Session-Token", await sessionToken(request, renew));
      return call(request, path, { ...init, headers });
    };
    let response = await send(false);
    if (session && response.status === 401) response = await send(true);
    return relay(response, await response.text());
  } catch (error) {
    if (error instanceof Unreachable) return error.response;
    throw error;
  }
}
