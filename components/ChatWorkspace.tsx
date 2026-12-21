"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Pencil, Trash2, Menu, X, Sun, Moon } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { Composer } from "@/components/Composer";
import { Conversation } from "@/components/Conversation";
import { Brand, IconButton, MenuItem, Modal, Popover } from "@/components/ui";
import {
  STORAGE_KEY,
  type Attachment,
  type Chat,
  type Message,
  type Provider,
} from "@/lib/types";
import {
  AskError,
  askQuestion,
  isProvider,
  isSource,
  isRetrievalStats,
  isTimings,
} from "@/lib/api";

type Dialog = "rename" | "delete" | "delete-all" | "about" | null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function isAttachment(value: unknown): value is Attachment {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.size === "number"
  );
}
function isMessage(value: unknown): value is Message {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    ["user", "assistant"].includes(String(value.role)) &&
    typeof value.content === "string" &&
    (value.attachments === undefined ||
      (Array.isArray(value.attachments) &&
        value.attachments.every(isAttachment))) &&
    (value.sources === undefined ||
      (Array.isArray(value.sources) && value.sources.every(isSource))) &&
    (value.error === undefined || typeof value.error === "boolean") &&
    (value.provider === undefined || isProvider(value.provider)) &&
    (value.timings === undefined || isTimings(value.timings)) &&
    (value.retrieval === undefined || isRetrievalStats(value.retrieval))
  );
}
function isChat(value: unknown): value is Record<string, unknown> & {
  id: string;
  title: string;
  messages: Message[];
} {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    value.incognito !== true &&
    Array.isArray(value.messages) &&
    value.messages.every(isMessage)
  );
}
// Keep only the fields the app still uses, so older saved chats (with pin/project/feedback data) load cleanly.
function toChat(value: {
  id: string;
  title: string;
  messages: Message[];
}): Chat {
  return {
    id: value.id,
    title: value.title,
    messages: value.messages.map(
      ({
        id,
        role,
        content,
        attachments,
        sources,
        error,
        provider,
        timings,
        retrieval,
      }) => ({
        id,
        role,
        content,
        ...(attachments ? { attachments } : {}),
        ...(sources ? { sources } : {}),
        ...(error ? { error } : {}),
        ...(provider ? { provider } : {}),
        ...(timings ? { timings } : {}),
        ...(retrieval ? { retrieval } : {}),
      }),
    ),
  };
}

export default function ChatWorkspace() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [provider, setProvider] = useState<Provider>("gemini");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [name, setName] = useState("");
  const [toast, setToast] = useState("");
  const [draftVersion, setDraftVersion] = useState(0);
  const request = useRef<AbortController | null>(null);
  const active = chats.find((chat) => chat.id === activeId);
  const thinking = !!active && busyId === active.id;
  const closeDialog = useCallback(() => setDialog(null), []);
  const notify = useCallback((message: string) => setToast(message), []);

  useEffect(() => {
    document.title = active
      ? `${active.title} · Sokha`
      : "Sokha — Your space to think";
  }, [active, active?.title]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
        if (isRecord(saved)) {
          if (Array.isArray(saved.chats))
            setChats(saved.chats.filter(isChat).map(toChat));
          if (saved.theme === "light" || saved.theme === "dark")
            setTheme(saved.theme);
          if (typeof saved.collapsed === "boolean")
            setCollapsed(saved.collapsed);
          if (isProvider(saved.provider)) setProvider(saved.provider);
        }
      } catch {
        setToast(
          "Saved workspace could not be loaded. A fresh workspace is ready.",
        );
      }

      setReady(true);
    });

    return () => {
      cancelled = true;
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ chats, theme, collapsed, provider }),
      );
    } catch {
      queueMicrotask(() => {
        setToast(
          "Browser storage is unavailable. Changes will last for this session only.",
        );
      });
    }
  }, [chats, theme, collapsed, provider, ready]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);

  function open(id: string | null) {
    setActiveId(id);
    setMobileOpen(false);
  }
  function stop() {
    request.current?.abort();
    request.current = null;
    setBusyId(null);
  }
  function newChat() {
    setDraftVersion((value) => value + 1);
    open(null);
  }
  // Browser → API gateway (/api/rag/ask) → RAG backend → vector DB + Gemini or a local LLM.
  async function answer(id: string, question: string, model: Provider) {
    stop();
    setBusyId(id);
    const controller = new AbortController();
    request.current = controller;
    let reply: Message;
    try {
      const result = await askQuestion(question, model, controller.signal);
      reply = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.answer,
        ...(result.sources.length ? { sources: result.sources } : {}),
        provider: result.provider ?? model,
        ...(result.timings ? { timings: result.timings } : {}),
        ...(result.retrieval ? { retrieval: result.retrieval } : {}),
      };
    } catch (error) {
      if (controller.signal.aborted) return;
      reply = {
        id: crypto.randomUUID(),
        role: "assistant",
        error: true,
        content:
          error instanceof AskError
            ? error.message
            : "Something went wrong. Please try again.",
      };
    }
    if (request.current !== controller) return; // stopped or replaced by a newer question
    request.current = null;
    setChats((previous) =>
      previous.map((chat) =>
        chat.id === id
          ? { ...chat, messages: [...chat.messages, reply] }
          : chat,
      ),
    );
    setBusyId(null);
  }
  function send(text: string, attachments: Attachment[]) {
    const id = active?.id ?? crypto.randomUUID();
    const message = {
      id: crypto.randomUUID(),
      role: "user" as const,
      content: text,
      attachments,
    };
    if (active)
      setChats((previous) =>
        previous.map((chat) =>
          chat.id === id
            ? { ...chat, messages: [...chat.messages, message] }
            : chat,
        ),
      );
    else {
      const chat: Chat = {
        id,
        title: (text || attachments[0]?.name || "New conversation").slice(
          0,
          65,
        ),
        messages: [message],
      };
      setChats((previous) => [chat, ...previous]);
      open(id);
    }
    void answer(id, text, provider);
  }
  function removeActive() {
    if (active?.id === busyId) stop();
    setChats((previous) => previous.filter((chat) => chat.id !== active?.id));
    setDialog(null);
    open(null);
  }
  function toggleSidebar() {
    if (window.innerWidth <= 700) setMobileOpen((value) => !value);
    else setCollapsed((value) => !value);
  }
  function showDialog(value: Dialog) {
    setName(value === "rename" ? (active?.title ?? "") : "");
    setDialog(value);
  }

  return (
    <>
      <div className="workspace" data-theme={theme}>
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          chats={chats}
          activeId={active?.id ?? null}
          theme={theme}
          onCollapse={toggleSidebar}
          onNew={newChat}
          onSelect={(id) => open(id)}
          onTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
          onDeleteAll={() => showDialog("delete-all")}
          onAbout={() => showDialog("about")}
        />
        <main className={`main-panel ${active ? "has-conversation" : ""}`}>
          <header className="main-header">
            <IconButton
              label="Open sidebar"
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={19} />
            </IconButton>
            {active && (
              <Popover
                label="Conversation options"
                triggerClass="conversation-title"
                trigger={
                  <>
                    <span className="truncate">{active.title}</span>
                    <ChevronDown size={13} />
                  </>
                }
              >
                {(close) => (
                  <>
                    <MenuItem
                      onClick={() => {
                        showDialog("rename");
                        close();
                      }}
                    >
                      <Pencil />
                      Rename
                    </MenuItem>
                    <div className="menu-divider" />
                    <MenuItem
                      danger
                      onClick={() => {
                        showDialog("delete");
                        close();
                      }}
                    >
                      <Trash2 />
                      Delete
                    </MenuItem>
                  </>
                )}
              </Popover>
            )}
            <div className="ml-auto flex items-center gap-2">
              <IconButton
                label={
                  theme === "dark"
                    ? "Switch to light mode"
                    : "Switch to dark mode"
                }
                onClick={() =>
                  setTheme((value) => (value === "dark" ? "light" : "dark"))
                }
              >
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              </IconButton>
            </div>
          </header>
          {active ? (
            <>
              <Conversation
                messages={active.messages}
                thinking={
                  thinking && active.messages.at(-1)?.role !== "assistant"
                }
                onNotify={notify}
              />
              <Composer
                key={active.id}
                inConversation
                thinking={thinking}
                onSend={send}
                onStop={stop}
                onNotify={notify}
                provider={provider}
                onProviderChange={setProvider}
              />
            </>
          ) : (
            <div className="home-content">
              <div className="greeting">
                <Brand />
                <h1>Back at it</h1>
              </div>
              <Composer
                key={`new-${draftVersion}`}
                inConversation={false}
                thinking={false}
                onSend={send}
                onStop={stop}
                onNotify={notify}
                provider={provider}
                onProviderChange={setProvider}
              />
            </div>
          )}
        </main>
        {toast && (
          <div className="toast" role="status">
            {toast}
            <IconButton
              label="Dismiss notification"
              onClick={() => setToast("")}
            >
              <X size={14} />
            </IconButton>
          </div>
        )}
        {dialog && (
          <Modal
            title={
              {
                rename: "Rename conversation",
                delete: "Delete conversation?",
                "delete-all": "Delete all chats?",
                about: "Your workspace",
              }[dialog]
            }
            onClose={closeDialog}
          >
            {dialog === "rename" && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!name.trim()) return;
                  setChats((previous) =>
                    previous.map((chat) =>
                      chat.id === active?.id
                        ? { ...chat, title: name.trim() }
                        : chat,
                    ),
                  );
                  closeDialog();
                }}
              >
                <label className="field-label" htmlFor="name">
                  Conversation name
                </label>
                <input
                  id="name"
                  className="text-input"
                  value={name}
                  maxLength={100}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
                <div className="modal-actions">
                  <button
                    type="button"
                    className="outline-button"
                    onClick={closeDialog}
                  >
                    Cancel
                  </button>
                  <button
                    className="primary-button"
                    disabled={!name.trim()}
                    type="submit"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
            {(dialog === "delete" || dialog === "delete-all") && (
              <>
                <p className="dialog-description">
                  {dialog === "delete"
                    ? `“${active?.title}” will be removed from this browser. This cannot be undone.`
                    : "All conversations will be removed from this browser. This cannot be undone."}
                </p>
                <div className="modal-actions">
                  <button className="outline-button" onClick={closeDialog}>
                    Cancel
                  </button>
                  <button
                    className="danger-button"
                    onClick={() => {
                      if (dialog === "delete") removeActive();
                      else {
                        stop();
                        setChats([]);
                        open(null);
                        closeDialog();
                      }
                    }}
                  >
                    {dialog === "delete"
                      ? "Delete conversation"
                      : "Delete all chats"}
                  </button>
                </div>
              </>
            )}
            {dialog === "about" && (
              <>
                <div className="about-brand">
                  <Brand />
                  <h3>Sokha</h3>
                </div>
                <p className="dialog-description">
                  Your space to think, explore and create.
                </p>
                <p className="dialog-description">
                  Answers come from your business documents through the Sokha AI
                  backend. Conversations and preferences are saved in this
                  browser.
                </p>
                <button className="outline-button mt-5" onClick={closeDialog}>
                  Got it
                </button>
              </>
            )}
          </Modal>
        )}
      </div>
    </>
  );
}
