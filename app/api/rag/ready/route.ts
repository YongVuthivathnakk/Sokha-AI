import { forward } from "@/lib/backend";

// GET /api/rag/ready → RAG backend GET /ready. Use it to check the connection:
// curl http://localhost:3000/api/rag/ready
export async function GET(request: Request) {
  return forward(request, "/ready");
}
