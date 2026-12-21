import { forward } from "@/lib/backend";

// POST /api/rag/ask → RAG backend POST /ask. The backend validates the question and k.
export async function POST(request: Request) {
  const body = await request.text();
  return forward(request, "/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}
