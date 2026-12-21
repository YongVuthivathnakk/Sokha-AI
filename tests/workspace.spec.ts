import { expect, test, type Page } from "@playwright/test";

async function send(page: Page, message: string) {
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill(message);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
}
async function finished(page: Page) {
  await expect(page.getByRole("button", { name: "Stop response" })).toHaveCount(
    0,
  );
}

// Only Source 3 is cited: the UI must keep the number 3 rather than renumber it as 1.
const ANSWER = {
  answer: "WERead VIP costs $30 per year [Source 3].",
  sources: [
    {
      citation: 3,
      chunk_id: "weread_bp_en_chunk_004",
      doc_title: "WERead Business Plan (English)",
      section: "Pricing",
      pages: "5, 6",
      score: 0.82,
      text: "Pricing: WERead VIP subscription is $30/year or $5/month.",
    },
  ],
};
// Stand-in for the API gateway + backend: answers /api/rag/ask after a short delay.
async function mockApi(page: Page, status = 200, body: unknown = ANSWER) {
  await page.unroute("**/api/rag/ask");
  await page.route("**/api/rag/ask", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({ status, json: body }).catch(() => {}); // request may have been stopped
  });
}

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Back at it" })).toBeVisible();
});

test("landing themes and sidebar persist", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await expect(page).toHaveTitle("Sokha — Your space to think");
  await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  await expect(page.locator(".workspace")).toHaveCSS("display", "flex");
  await page
    .getByRole("button", { name: "Switch to light mode", exact: true })
    .click();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await page
    .getByRole("button", { name: "Switch to dark mode", exact: true })
    .click();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-theme",
    "dark",
  );
  await page.screenshot({ path: "test-results/home-dark.png", fullPage: true });
  await page.getByRole("button", { name: "Main menu", exact: true }).click();
  await page.getByRole("button", { name: "Light mode", exact: true }).click();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await expect(page.locator(".nav-item.active")).toHaveCSS(
    "background-color",
    "rgb(238, 237, 230)",
  );
  await page.screenshot({
    path: "test-results/home-light.png",
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Collapse sidebar", exact: true })
    .click();
  await expect(page.getByRole("complementary")).toHaveClass(/is-collapsed/);
  await page.reload();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(page.getByText("Your chats will show up here")).toBeVisible();
  expect(errors).toEqual([]);
});

test("removed and hidden controls are not shown", async ({ page }) => {
  for (const name of [
    "Go back",
    "Go forward",
    "Search chats",
    "Projects",
    "Start incognito chat",
    "Add attachments and tools",
    "Dictate message",
    "Voice language",
    "Voice input",
    "Project or folder",
  ]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  }
  await expect(page.getByText("Pinned", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Main menu", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "New chat", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Search chats", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await send(page, "Check response actions");
  await finished(page);
  await expect(
    page.getByRole("button", { name: "Copy response", exact: true }),
  ).toBeVisible();
  for (const name of ["Good response", "Poor response", "Regenerate response"])
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  await page.getByRole("button", { name: "Conversation options" }).click();
  await expect(
    page.getByRole("button", { name: "Pin", exact: true }),
  ).toHaveCount(0);
});

test("conversation thinks, replies, can be renamed and deleted", async ({
  page,
}) => {
  await send(page, "First conversation");
  await expect(page.getByRole("status", { name: "Thinking" })).toBeVisible();
  await page.screenshot({ path: "test-results/thinking.png", fullPage: true });
  await finished(page);
  await expect(page).toHaveTitle("First conversation · Sokha");
  await expect(
    page.getByRole("article", { name: "Assistant response" }),
  ).toContainText("WERead VIP costs $30 per year");
  await page.screenshot({
    path: "test-results/conversation.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Conversation options" }).click();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page
    .getByLabel("Conversation name", { exact: true })
    .fill("Interface ideas");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Interface ideas", exact: true })
    .click();
  await expect(
    page.getByRole("article", { name: "Assistant response" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Conversation options" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete conversation", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Back at it" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Interface ideas", exact: true }),
  ).toHaveCount(0);
});

test("stop response, delete all and menu keyboard access", async ({ page }) => {
  await send(page, "Hello");
  await page.getByRole("button", { name: "Stop response" }).click();
  await expect(page.getByRole("status", { name: "Thinking" })).toHaveCount(0);
  await send(page, "Try again");
  await finished(page);
  await expect(
    page.getByRole("article", { name: "Assistant response" }),
  ).toHaveCount(1);
  await page
    .getByRole("button", { name: "About this workspace", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Your workspace");
  await page.getByRole("button", { name: "Got it", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Settings", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("button", { name: "Light mode", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("button", { name: "Delete all chats", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Back at it" })).toBeVisible();
  await expect(page.locator(".chat-link")).toHaveCount(0);
});

test("mobile sidebar and layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Open sidebar", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({
    path: "test-results/mobile-home.png",
    fullPage: true,
    animations: "disabled",
  });
  await send(page, "Mobile chat");
  await finished(page);
  await page.getByRole("button", { name: "Open sidebar", exact: true }).click();
  await expect(page.getByRole("complementary")).toHaveClass(/mobile-open/);
  await page
    .locator(".sidebar-navigation")
    .getByRole("button", { name: "New", exact: true })
    .click();
  await expect(page.getByRole("complementary")).not.toHaveClass(/mobile-open/);
  await expect(page.getByRole("heading", { name: "Back at it" })).toBeVisible();
});

test("question is sent through the gateway and sources are shown", async ({
  page,
}) => {
  const request = page.waitForRequest("**/api/rag/ask");
  await send(page, "  How much is WERead VIP?  ");
  expect((await request).postDataJSON()).toEqual({
    question: "How much is WERead VIP?",
    provider: "gemini",
  });
  await finished(page);
  const sources = page.getByRole("list", { name: "Sources" });
  await expect(sources).toContainText(
    "Source 3 · WERead Business Plan (English) · Pricing · p. 5, 6",
  );
  const passage = page.getByText(
    "Pricing: WERead VIP subscription is $30/year or $5/month.",
  );
  await expect(passage).toBeHidden();
  await page
    .getByRole("button", { name: "Show source 3", exact: true })
    .click();
  await expect(passage).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "How much is WERead VIP?", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Show source 3", exact: true })
    .click();
  await expect(passage).toBeVisible();
});

test("answers are rendered as Markdown with citation buttons", async ({
  page,
}) => {
  await mockApi(page, 200, {
    ...ANSWER,
    answer:
      "Plans:\n\n* **VIP monthly:** $5\n* **VIP yearly:** $30 [Source 3]\n\n1. Sign up\n2. Pay\n\nLine one\nLine two [Source 9] <b>raw</b> ![x](https://example.com/x.png)",
  });
  await send(page, "Plans?");
  await finished(page);
  const answer = page
    .getByRole("article", { name: "Assistant response" })
    .locator(".markdown");
  await expect(answer.locator("ul > li")).toHaveText([
    "VIP monthly: $5",
    /^VIP yearly: \$30/,
  ]);
  await expect(answer.locator("strong").first()).toHaveText("VIP monthly:");
  await expect(answer.locator("ol > li")).toHaveText(["Sign up", "Pay"]);
  await expect(answer.locator("br")).toHaveCount(1); // single line break kept
  await expect(answer).toContainText("[Source 9]"); // unknown citation stays text
  await expect(answer).toContainText("<b>raw</b>"); // raw HTML is shown, not rendered
  await expect(answer.locator("b, img")).toHaveCount(0);
  await answer
    .getByRole("button", { name: "Show source 3", exact: true })
    .click();
  await expect(
    page.getByText("Pricing: WERead VIP subscription is $30/year or $5/month."),
  ).toBeVisible();
});

test("model option is sent and processing times are shown", async ({
  page,
}) => {
  await mockApi(page, 200, {
    ...ANSWER,
    provider: "local",
    timings: {
      embedding_seconds: 0.1204,
      search_seconds: 0.0042,
      retrieval_seconds: 0.125,
      filter_seconds: 0.00002,
      llm_seconds: 6.7,
      total_seconds: 6.9,
    },
    retrieval: { candidates: 4, kept: 2, threshold: 0.45, top_score: 0.7467 },
  });
  await page.getByRole("button", { name: "Choose model", exact: true }).click();
  await page.getByRole("button", { name: /Qwen3\.5:4b/ }).click();
  await expect(
    page.getByRole("button", { name: "Choose model", exact: true }),
  ).toHaveText("Qwen3.5:4b");
  const request = page.waitForRequest("**/api/rag/ask");
  await send(page, "How much is WERead VIP?");
  expect((await request).postDataJSON()).toEqual({
    question: "How much is WERead VIP?",
    provider: "local",
  });
  await finished(page);
  // The IR pipeline is a dropdown: closed by default, the summary shows the total.
  const times = page.getByLabel("Processing time");
  const summary = times.getByText("IR pipeline (Qwen3.5:4b) · total 6.90s");
  await expect(summary).toBeVisible();
  const steps = times.getByRole("listitem");
  await expect(steps.first()).toBeHidden();
  await summary.click();
  // Each IR stage is listed in the order it ran.
  await expect(steps.first()).toBeVisible();
  await expect(steps).toHaveText([
    /Query embedding.*120 ms/,
    /Vector search · top 4 by cosine similarity.*4 ms/,
    /Relevance filter · 2 of 4 passages ≥ 0\.45 · best 0\.75.*<1 ms/,
    /Answer generation · Qwen3\.5:4b.*6\.70s/,
  ]);
  await expect(times).toContainText("demo purposes only");
  await summary.click();
  await expect(steps.first()).toBeHidden(); // clicking again closes it
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(steps.first()).toBeVisible(); // keyboard works too
  await page.reload();
  await page
    .getByRole("button", { name: "How much is WERead VIP?", exact: true })
    .click();
  await page.getByText("IR pipeline (Qwen3.5:4b) · total 6.90s").click(); // closed again after reload
  await expect(
    page.getByLabel("Processing time").getByRole("listitem"),
  ).toHaveCount(4); // the stages are saved with the chat
  await expect(
    page.getByRole("button", { name: "Choose model", exact: true }),
  ).toHaveText("Qwen3.5:4b");
});

test("backend and gateway errors are shown in the conversation", async ({
  page,
}) => {
  await mockApi(page, 503, {
    detail:
      "RAG is not ready. Run setup and indexing, then restart the server.",
  });
  await send(page, "Is it ready?");
  await finished(page);
  await expect(
    page.getByRole("article", { name: "Assistant response" }),
  ).toContainText("RAG is not ready");
  await mockApi(page, 429, null);
  await send(page, "Again");
  await finished(page);
  await expect(
    page.getByRole("article", { name: "Assistant response" }).last(),
  ).toContainText("Too many requests");
  await page.unroute("**/api/rag/ask");
  await page.route("**/api/rag/ask", (route) => route.abort());
  await send(page, "Offline");
  await finished(page);
  await expect(
    page.getByRole("article", { name: "Assistant response" }).last(),
  ).toContainText("Could not reach the server");
});

test("saved data from the previous version still loads", async ({ page }) => {
  await page.evaluate(() =>
    localStorage.setItem(
      "sokha-workspace-v1",
      JSON.stringify({
        chats: [
          {
            id: "old",
            title: "Earlier chat",
            pinned: true,
            project: "project-0",
            incognito: false,
            messages: [
              { id: "m1", role: "user", content: "Hi", feedback: "up" },
              {
                id: "m2",
                role: "assistant",
                content: "Hello",
                provider: "gemini",
                // saved before the per-stage timings existed
                timings: { retrieval_seconds: 0.5, llm_seconds: 1.25 },
              },
            ],
          },
          { id: 1, title: null },
        ],
        projects: [null, 3],
        theme: "light",
      }),
    ),
  );
  await page.reload();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await page.getByRole("button", { name: "Earlier chat", exact: true }).click();
  await expect(
    page.getByRole("article", { name: "Your message" }),
  ).toContainText("Hi");
  await page
    .getByText("IR pipeline (Gemini 3.5 Flash-Lite) · total 1.75s")
    .click();
  await expect(
    page.getByLabel("Processing time").getByRole("listitem"),
  ).toHaveText([/Retrieval.*500 ms/, /Answer generation · Gemini.*1\.25s/]);
  const saved = await page.evaluate(() =>
    localStorage.getItem("sokha-workspace-v1"),
  );
  expect(saved).not.toContain("pinned");
  expect(saved).not.toContain("projects");
});
