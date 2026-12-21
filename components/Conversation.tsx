import { useEffect, useRef } from "react";
import { Copy, FileText } from "lucide-react";
import { PROVIDERS, type Message, type Source } from "@/lib/types";
import { Brand, IconButton } from "./ui";

const sourceId = (messageId: string, citation: number) =>
  `${messageId}-source-${citation}`;

function openSource(messageId: string, citation: number) {
  const panel = document.getElementById(sourceId(messageId, citation));
  if (!(panel instanceof HTMLDetailsElement)) return;
  panel.open = true;
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  panel.querySelector("summary")?.focus();
}

// Turns each [Source N] in the answer into a button that opens the passage with the same N.
function AnswerText({ message }: { message: Message }) {
  const known = new Set(message.sources?.map((source) => source.citation));
  const parts = message.content.split(/\[Source (\d+)\]/);
  return (
    <div className="message-content">
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const citation = Number(part);
        return known.has(citation) ? (
          <button
            key={i}
            type="button"
            className="citation"
            aria-label={`Show source ${citation}`}
            onClick={() => openSource(message.id, citation)}
          >
            {citation}
          </button>
        ) : (
          `[Source ${part}]`
        );
      })}
    </div>
  );
}

const seconds = (value: number) =>
  `${value >= 10 ? value.toFixed(1) : value.toFixed(2)}s`;

// Demo only: one total for finding passages plus running the LLM. Hover shows the breakdown.
function ProcessTime({ message }: { message: Message }) {
  if (!message.timings) return null;
  const { retrieval_seconds, llm_seconds, total_seconds } = message.timings;
  const total = total_seconds ?? retrieval_seconds + (llm_seconds ?? 0);
  const model = PROVIDERS.find((item) => item.id === message.provider)?.name;
  const breakdown = `Retrieval: ${seconds(retrieval_seconds)} · LLM: ${
    llm_seconds === null ? "skipped" : seconds(llm_seconds)
  }`;
  return (
    <div
      className="process-time"
      aria-label="Processing time"
      title={breakdown}
    >
      <ul>
        <li>
          Processing time{model ? ` (${model})` : ""}: {seconds(total)}
        </li>
      </ul>
      <p>Processing time is shown for demo purposes only.</p>
    </div>
  );
}

function SourceItem({
  messageId,
  source,
}: {
  messageId: string;
  source: Source;
}) {
  const title = (
    <>
      <FileText size={14} />
      <span>
        {source.citation !== undefined && <b>Source {source.citation} · </b>}
        {source.doc_title}
        {source.section ? ` · ${source.section}` : ""}
        {source.pages ? ` · p. ${source.pages}` : ""}
      </span>
    </>
  );
  if (source.citation === undefined || !source.text)
    return <li className="attachment">{title}</li>; // chats saved before passages were returned
  return (
    <li>
      <details
        className="source-panel"
        id={sourceId(messageId, source.citation)}
      >
        <summary className="attachment">{title}</summary>
        <blockquote className="source-text">{source.text}</blockquote>
      </details>
    </li>
  );
}

export function Conversation({
  messages,
  thinking,
  onNotify,
}: {
  messages: Message[];
  thinking: boolean;
  onNotify: (message: string) => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, thinking]);
  return (
    <div className="conversation-scroll">
      <div className="conversation-messages">
        {messages.map((message) => (
          <article
            key={message.id}
            className={`message message-${message.role}${message.error ? " message-error" : ""}`}
            aria-label={
              message.role === "user" ? "Your message" : "Assistant response"
            }
          >
            {message.attachments?.length ? (
              <div className="message-attachments">
                {message.attachments.map((file, i) => (
                  <span className="attachment" key={i}>
                    <FileText size={14} />
                    {file.name}
                  </span>
                ))}
              </div>
            ) : null}
            {message.role === "assistant" && message.sources?.length ? (
              <AnswerText message={message} />
            ) : (
              <div className="message-content">{message.content}</div>
            )}
            {message.sources?.length ? (
              <ul className="message-sources" aria-label="Sources">
                {message.sources.map((source, i) => (
                  <SourceItem
                    key={source.citation ?? `i${i}`}
                    messageId={message.id}
                    source={source}
                  />
                ))}
              </ul>
            ) : null}
            {message.role === "assistant" && (
              <>
                <ProcessTime message={message} />
                <div className="message-actions">
                  <IconButton
                    label="Copy response"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(message.content);
                        onNotify("Response copied.");
                      } catch {
                        onNotify(
                          "Could not copy. Select the response text to copy it.",
                        );
                      }
                    }}
                  >
                    <Copy size={14} />
                  </IconButton>
                </div>
                <Brand small />
              </>
            )}
          </article>
        ))}
        {thinking && (
          <div className="thinking" role="status" aria-label="Thinking">
            <span />
            <span />
            <span />
            <span className="sr-only">Thinking...</span>
          </div>
        )}
        <div ref={end} />
      </div>
    </div>
  );
}
