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
export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
  sources?: Source[];
  error?: boolean;
};
export type Chat = { id: string; title: string; messages: Message[] };
export const STORAGE_KEY = "sokha-workspace-v1";
