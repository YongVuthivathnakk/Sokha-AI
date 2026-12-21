import { useEffect, useRef } from "react";
import { ChevronRight, Copy, FileText } from "lucide-react";
import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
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
// Assistant answers are Markdown (bold, lists, headings, tables); single line breaks are kept. Each known [Source N] marker
// becomes an internal "#cite-N" link that renders as a citation button. Raw HTML in an answer is
// never rendered (react-markdown escapes it), and images are dropped so an answer cannot load
// remote content.
const CITE = "#cite-";
function AnswerText({ message }: { message: Message }) {
  const known = new Set(message.sources?.map((source) => source.citation));
  const markdown = message.content.replace(/\[Source (\d+)\]/g, (marker, n) =>
    known.has(Number(n)) ? `[${n}](${CITE}${n})` : marker,
  );
  return (
    <div className="message-content markdown">
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        disallowedElements={["img"]}
        unwrapDisallowed
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith(CITE)) {
              const citation = Number(href.slice(CITE.length));
              return (
                <button
                  type="button"
                  className="citation"
                  aria-label={`Show source ${citation}`}
                  onClick={() => openSource(message.id, citation)}
                >
                  {citation}
                </button>
              );
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {markdown}
      </Markdown>
    </div>
  );
}

const seconds = (value: number) =>
  `${value >= 10 ? value.toFixed(1) : value.toFixed(2)}s`;
// Short stages read better in milliseconds: 0.0042 → "4 ms", 0.0003 → "<1 ms".
const duration = (value: number) =>
  value >= 1
    ? seconds(value)
    : value < 0.001
      ? "<1 ms"
      : `${Math.round(value * 1000)} ms`;

// Demo only: how long each step of the IR pipeline took for this answer, in the order it ran.
// A dropdown (closed by default) so the timings don't crowd the answer; the summary shows the total.
// Answers saved before the stage split only have retrieval_seconds, shown as one "Retrieval" row.
function ProcessTime({ message }: { message: Message }) {
  if (!message.timings) return null;
  const {
    retrieval_seconds,
    llm_seconds,
    total_seconds,
    embedding_seconds,
    search_seconds,
    filter_seconds,
  } = message.timings;
  const stats = message.retrieval;
  const total = total_seconds ?? retrieval_seconds + (llm_seconds ?? 0);
  const model = PROVIDERS.find((item) => item.id === message.provider)?.name;
  const searched = stats !== undefined || retrieval_seconds > 0;
  const steps: { name: string; detail?: string; time: string }[] = [];
  if (embedding_seconds !== undefined && search_seconds !== undefined) {
    steps.push({
      name: "Query embedding",
      detail: "question → vector",
      time: duration(embedding_seconds),
    });
    steps.push({
      name: "Vector search",
      detail: stats
        ? `top ${stats.candidates} by cosine similarity`
        : undefined,
      time: duration(search_seconds),
    });
  } else if (searched) {
    steps.push({ name: "Retrieval", time: duration(retrieval_seconds) });
  }
  if (stats)
    steps.push({
      name: "Relevance filter",
      detail: `${stats.kept} of ${stats.candidates} passages ≥ ${stats.threshold}${
        stats.top_score !== undefined
          ? ` · best ${stats.top_score.toFixed(2)}`
          : ""
      }`,
      time: duration(filter_seconds ?? 0),
    });
  steps.push({
    name: "Answer generation",
    detail: llm_seconds === null ? undefined : model,
    time:
      llm_seconds !== null
        ? duration(llm_seconds)
        : searched
          ? "skipped: no relevant passage"
          : "skipped",
  });
  return (
    <details className="process-time" aria-label="Processing time">
      <summary className="process-time-title">
        <ChevronRight size={14} aria-hidden="true" />
        IR pipeline{model ? ` (${model})` : ""} · total {seconds(total)}
      </summary>
      <ol>
        {steps.map((step) => (
          <li key={step.name}>
            <span>
              {step.name}
              {step.detail && <small> · {step.detail}</small>}
            </span>
            <span className="process-time-value">{step.time}</span>
          </li>
        ))}
      </ol>
      <p className="process-time-note">
        Processing times are shown for demo purposes only.
      </p>
    </details>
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
            {message.role === "assistant" && !message.error ? (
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
