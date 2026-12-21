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
    { id: "gemini", name: "Gemini", description: "Google cloud model" },
    {
      id: "local",
      name: "Local LLM",
      description: "Runs on the backend server",
    },
  ];
// Demo only: how long the backend spent on each stage. llm_seconds is null when the LLM was skipped.
export type Timings = {
  retrieval_seconds: number;
  llm_seconds: number | null;
  total_seconds?: number;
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
};
export type Chat = { id: string; title: string; messages: Message[] };
export const STORAGE_KEY = "sokha-workspace-v1";
