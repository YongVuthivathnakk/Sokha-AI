import { connection } from "next/server";
import { forward } from "@/lib/backend";

// GET /api/rag/ready → RAG backend GET /ready. Use it to check the connection:
// curl http://localhost:3000/api/rag/ready
export async function GET(request: Request) {
  // Without this, `next build` prerenders the route and calls the backend at build time.
  await connection();
  return forward(request, "/ready");
}
