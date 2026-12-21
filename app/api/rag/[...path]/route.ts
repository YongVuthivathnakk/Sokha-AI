import { detail, forward } from "@/lib/backend";

// Browser → /api/rag/<path> → RAG backend /<path>.
// Only the public endpoints below are forwarded. /admin/* (needs the admin key) and
// /sessions (handled on the server, see lib/backend.ts) are not reachable from the browser.
type Method = "GET" | "POST" | "PATCH" | "DELETE";
type Rule = { pattern: RegExp; methods: Method[]; session?: boolean };

const RULES: Rule[] = [
  { pattern: /^(ready|health)$/, methods: ["GET"] },
  { pattern: /^documents$/, methods: ["GET"] },
  { pattern: /^sources\/[^/]+$/, methods: ["GET"] },
  // /ask works without a session, but saved (conversation) asks need one.
  { pattern: /^ask$/, methods: ["POST"], session: true },
  { pattern: /^conversations$/, methods: ["GET", "POST"], session: true },
  { pattern: /^conversations\/[^/]+$/, methods: ["GET", "PATCH", "DELETE"], session: true },
];

type Context = { params: Promise<{ path: string[] }> };

async function handle(method: Method, request: Request, { params }: Context) {
  const { path } = await params;
  const route = path.map(encodeURIComponent).join("/");
  const rule = RULES.find((item) => item.pattern.test(route));
  if (!rule) return detail("Not found.", 404, "not_found");
  if (!rule.methods.includes(method))
    return detail("Method not allowed.", 405, "method_not_allowed");

  const { search } = new URL(request.url);
  const hasBody = method === "POST" || method === "PATCH";
  return forward(
    request,
    `/${route}${search}`,
    {
      method,
      ...(hasBody && {
        headers: { "Content-Type": "application/json" },
        body: await request.text(),
      }),
    },
    { session: rule.session },
  );
}

export const GET = (request: Request, context: Context) => handle("GET", request, context);
export const POST = (request: Request, context: Context) => handle("POST", request, context);
export const PATCH = (request: Request, context: Context) => handle("PATCH", request, context);
export const DELETE = (request: Request, context: Context) =>
  handle("DELETE", request, context);
