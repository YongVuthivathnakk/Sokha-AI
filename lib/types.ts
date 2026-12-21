export type Attachment = { name: string; size: number };
// `citation` is the N of the answer's [Source N] marker. Older saved chats may not have the optional fields.
export type Source = {
  doc_title: string;
  section: string;
  score: number;
  citation?: number;
  chunk_id?: string;
  pages?: string;
  text?: string;
};
// Which LLM writes the answer: Gemini (cloud) or a local LLM served by Ollama on the backend.
export type Provider = "gemini" | "local";
export const PROVIDERS: { id: Provider; name: string; description: string }[] =
  [
    {
      id: "gemini",
      name: "Gemini 3.5 Flash-Lite",
      description: "Google cloud model",
    },
    {
      id: "local",
      name: "Qwen3.5:4b",
      description: "Local model (Ollama) on the backend server",
    },
  ];
// Demo only: how long the backend spent on each IR stage. llm_seconds is null when the LLM was
// skipped. retrieval_seconds = embedding_seconds + search_seconds; older answers only have the total.
export type Timings = {
  retrieval_seconds: number;
  llm_seconds: number | null;
  total_seconds?: number;
  embedding_seconds?: number;
  search_seconds?: number;
  filter_seconds?: number;
};
// Demo only: what the relevance filter did. `candidates` passages were retrieved and `kept` of them
// scored at least `threshold` (cosine similarity), so they were given to the LLM.
export type RetrievalStats = {
  candidates: number;
  kept: number;
  threshold: number;
  top_score?: number;
};
export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
  sources?: Source[];
  error?: boolean;
  provider?: Provider;
  timings?: Timings;
  retrieval?: RetrievalStats;
};
export type Chat = { id: string; title: string; messages: Message[] };
export const STORAGE_KEY = "sokha-workspace-v1";
