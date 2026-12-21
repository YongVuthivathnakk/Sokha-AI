# Sokha AI

The chat frontend for Sokha AI, a Khmer/English assistant that answers from business documents. Built with Next.js (App Router), TypeScript and Tailwind CSS, using Bun. The app opens in dark mode and has a light theme. Run all commands from this directory.

## Run locally

Start the backend first (in `Sokha-AI-backend`: `uvicorn api:app --reload --port 8000`), then:

```zsh
cd Sokha-AI
bun install --frozen-lockfile
cp .env.example .env.local      # RAG_API_URL=http://localhost:8000 by default
bun run dev
```

Open http://localhost:3000. Check the connection with:

```zsh
curl http://localhost:3000/api/rag/ready   # {"status":"ready"} when the backend is up
```

If the backend is not running, the chat shows "The answer service is unavailable".

## Folders

```text
Sokha-AI/
  app/
    api/rag/[...path]/route.ts   Server-side proxy to the backend (allowlisted paths only)
    layout.tsx, page.tsx         Document shell and homepage
    globals.css                  All styles, both themes
    icon.svg                     Browser-tab icon (lotus logo)
  components/    Chat workspace, sidebar, composer, conversation and shared UI controls
  lib/
    api.ts       Browser calls to /api/rag and response validation
    backend.ts   Server-only forwarding: backend URL, session cookie, timeout
    types.ts     Shared types and the model list
  tests/         Playwright browser tests
  bun.lock       The single dependency lockfile
```

## Features

- **Answers from documents.** Each question goes to the RAG backend. `[Source N]` markers in an answer are buttons that open the cited passage, with its document, section and pages.
- **Markdown answers.** Bold, bullet and numbered lists, headings, tables and code are formatted (`react-markdown` with `remark-gfm` and `remark-breaks`). Raw HTML from a model is shown as text, never run, and images are not loaded.
- **Model picker.** Choose **Gemini 3.5 Flash-Lite** (Google cloud) or **Qwen3.5:4b** (local model served by Ollama on the backend machine).
- **IR pipeline dropdown.** Under each answer, a closed-by-default dropdown shows the total time. Opening it shows each stage:
  - Query embedding (question → vector)
  - Vector search (top N by cosine similarity)
  - Relevance filter (how many passages passed the score threshold, and the best score)
  - Answer generation (the model, or "skipped" when no passage was relevant)

  Times are for demos. Answers saved before the stage timings existed show a single "Retrieval" row.
- **Chats.** New chat, recent chats, rename, delete, and delete all (with confirmation). Stop a response while it is being written. Copy a response.
- **Settings menu** (sidebar footer). Switches the light/dark theme and deletes all chats. The **ⓘ** button opens the About dialog.
- **Layout.** Collapsible sidebar, mobile drawer, keyboard-operated menus, focus-trapped dialogs, and reduced-motion support.
- **Khmer text.** Every font list names Khmer fonts explicitly (Khmer Sangam MN / Khmer MN on macOS, Khmer UI / Leelawadee UI on Windows, Noto Sans Khmer elsewhere), so Khmer never falls back to empty boxes.
- **Dictation.** Uses the browser's speech recognition, in English or Khmer, where the browser supports it. Needs microphone permission.

**UI-only controls:**
- **Attachments.** The picker shows file names and sizes as chips. File contents are not uploaded.
- **Research and web-search toggles.** These are interface state only. No research or web-search service is connected.

There is no login.

## How the frontend talks to the backend

```text
Browser ──► /api/rag/<path>  (this Next.js app, server side) ──► RAG_API_URL/<path>  (FastAPI backend)
```

- **Only allowlisted paths are forwarded** ([app/api/rag/[...path]/route.ts](app/api/rag/[...path]/route.ts)):
  - `ready`, `health`, `documents`, `sources/<id>`
  - `ask`
  - `conversations` and `conversations/<id>`

  Admin endpoints are not reachable from the browser.
- **Session cookie.** The server keeps an httpOnly `sokha_session` cookie and sends it to the backend as `X-Session-Token`, so browser JavaScript never sees the token.
- **Timeout.** Requests wait up to 200 s, longer than the backend's own LLM timeouts, so the backend can report a clearer error itself.
- **Errors.** Backend and gateway errors (not ready, rate limited, unreachable, timeout) appear as red messages in the conversation.
- **Configuration.** `RAG_API_URL` is read on the server at request time, so it can change without a rebuild. Set `NEXT_PUBLIC_API_BASE` only to skip the proxy and call a gateway directly.
- **The Gemini API key lives only in the backend's `.env`.** The browser never sees it.

Chats, theme and sidebar state are saved in this browser's localStorage (`sokha-workspace-v1`). Chats saved by older versions still load: fields the app no longer uses (pins, projects, feedback) are dropped, and incognito chats are skipped.

The model names in the picker are set in [lib/types.ts](lib/types.ts) (`PROVIDERS`). If the backend's `GEMINI_MODEL` or `LOCAL_MODEL` changes, update the names there too.

## Validation

```zsh
bun run lint
bun run typecheck
bun run build
bun run test:e2e
```

The 10 Playwright tests mock `/api/rag/*`, so they run without the backend. They cover:
- themes and layout
- chats, stop and delete-all
- sources and Markdown answers
- the model option and the IR pipeline dropdown
- error messages
- loading saved data from older versions.

The tests start the production build on port 3100 using installed Google Chrome, so build before running them. To use Playwright's bundled Chromium instead, remove `channel: "chrome"` from `playwright.config.ts` and run `bunx playwright install chromium`.

## Git and dependencies

Use Bun for dependency changes and commit `package.json` together with `bun.lock`. Do not add npm or Yarn lockfiles. `.gitignore` excludes dependencies, build output, test artifacts, environment files (including `.env.local`) and TypeScript caches. Never commit `.env.local`.

Reference documentation: [Next.js](https://nextjs.org/docs/app/getting-started/installation) and [Tailwind CSS](https://tailwindcss.com/docs/installation/framework-guides/nextjs).
