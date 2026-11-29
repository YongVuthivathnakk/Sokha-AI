# Sokha AI

A Next.js App Router, TypeScript and Tailwind CSS chat frontend. The app opens in dark mode and includes a light theme. This repository contains the complete application; run commands from this directory.

For the full implementation history, migration details, validation results, Git workflow, and remaining work, see [Development handoff](DEVELOPMENT-HANDOFF.md).

## Run locally

```powershell
cd Sokha-AI
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:3000.

### Connect to the backend

```zsh
cp .env.example .env.local      # RAG_API_URL=http://localhost:8000 by default
bun run dev
curl http://localhost:3000/api/rag/ready   # {"status":"ready"} when the backend is up
```

Start the backend first (`uvicorn api:app --port 8000` in `Sokha-AI-backend`). If it is not running, the chat shows "The answer service is unavailable".

## Folders

```text
Sokha-AI/
  app/           App Router homepage, root layout, global styles and app icon
  components/    Reusable sidebar, composer, conversation, projects and UI controls
  lib/           Shared data types and initial projects
  public/        Static assets
  tests/         Browser interaction tests
  bun.lock       The single dependency lockfile
```

## Included interactions

- Dark/light themes with a toggle beside incognito, collapsible sidebar, mobile drawer, back/forward navigation.
- New conversations, inline search with Ctrl/Cmd+K, pinned and recent chats.
- Incognito mode with in-memory conversations excluded from browser storage.
- Message entry, animated thinking, simulated streaming, stop and regenerate.
- Copy response, thumbs up/down, rename, pin/unpin and deletion dialogs.
- Attachment picker, removable attachment chips, research and web-search toggles.
- Project selector, project creation, project conversations and project file lists.
- Account menu with theme switching and delete-all confirmation.
- Browser speech dictation where supported, with English/Khmer language selection.
- Keyboard-operated popovers, focus-trapped dialogs and reduced-motion support.

## Frontend scope

Replies come from the Sokha AI backend through this app's own API routes: `lib/api.ts` posts `{question}` to `/api/rag/ask`, and `app/api/rag/ask/route.ts` forwards it on the server to `RAG_API_URL` (see `lib/backend.ts`). The backend address stays on the server and is read at request time, so it can change without a rebuild. `GET /api/rag/ready` checks the connection. Set `NEXT_PUBLIC_API_BASE` only to bypass these routes (for example, to call a gateway directly). Each answer's `[Source N]` markers are buttons that open the cited passage below it. Backend and gateway errors (not ready, rate limited, unreachable) appear as red messages in the conversation. No research service, authentication or subscription service is connected. Research and web-search selections are UI state only. File pickers retain names and sizes; file contents are not uploaded or analyzed. The Ann/Pro profile is a placeholder from the references. Dictation uses the browser's speech-recognition service and requires microphone permission.

Normal chats, project metadata, theme and sidebar preference are saved to this browser's localStorage (`sokha-workspace-v1`). Incognito chats remain in memory and disappear on refresh or a new chat. The initial project choices match the reference: Study notes, Games project and Work.

The homepage (`app/page.tsx`) renders the interactive client component `components/ChatWorkspace.tsx`. Metadata and the document shell live in `app/layout.tsx`. Tailwind uses the existing Turbopack integration in `next.config.ts`.

The Gemini API key lives only in the backend's `.env`; the browser never sees it. The Playwright tests mock `/api/rag/ask`, so they run without the backend.

## Validation

```powershell
bun run typecheck
bun run build
bun run test:e2e
```

Browser tests start the production app on port 3100 and use installed Google Chrome. Build before running tests after source changes. To use Playwright's bundled Chromium on another machine, remove `channel: "chrome"` in `playwright.config.ts` and run `bunx playwright install chromium`.

## Git and dependencies

Use Bun for dependency changes and commit `package.json` together with `bun.lock`. Do not add npm or Yarn lockfiles. `.gitignore` excludes dependencies, build outputs, browser-test artifacts, environment files and TypeScript caches. Existing browser data remains available when the app is served from the same origin (for example, `http://localhost:3000`).

Reference setup documentation: [Next.js](https://nextjs.org/docs/app/getting-started/installation) and [Tailwind CSS](https://tailwindcss.com/docs/installation/framework-guides/nextjs).
