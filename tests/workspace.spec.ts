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
  await expect(
    page.getByRole("heading", { name: "Back at it, Ann" }),
  ).toBeVisible();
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
  await expect(
    page.getByRole("heading", { name: "Back at it, Ann" }),
  ).toBeVisible();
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
  await page.getByRole("button", { name: "Account", exact: true }).focus();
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
  await expect(
    page.getByRole("heading", { name: "Back at it, Ann" }),
  ).toBeVisible();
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
  await expect(
    page.getByRole("heading", { name: "Back at it, Ann" }),
  ).toBeVisible();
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

test("model option is sent and processing times are shown", async ({
  page,
}) => {
  await mockApi(page, 200, {
    ...ANSWER,
    provider: "local",
    timings: { retrieval_seconds: 67, llm_seconds: 6.7, total_seconds: 73.7 },
  });
  await page.getByRole("button", { name: "Choose model", exact: true }).click();
  await page.getByRole("button", { name: /Local LLM/ }).click();
  await expect(
    page.getByRole("button", { name: "Choose model", exact: true }),
  ).toHaveText("Local LLM");
  const request = page.waitForRequest("**/api/rag/ask");
  await send(page, "How much is WERead VIP?");
  expect((await request).postDataJSON()).toEqual({
    question: "How much is WERead VIP?",
    provider: "local",
  });
  await finished(page);
  const times = page.getByLabel("Processing time");
  await expect(times).toContainText("Processing time (Local LLM): 73.7s");
  await expect(times).toHaveAttribute("title", "Retrieval: 67.0s · LLM: 6.70s");
  await expect(times).toContainText("demo purposes only");
  await page.reload();
  await page
    .getByRole("button", { name: "How much is WERead VIP?", exact: true })
    .click();
  await expect(page.getByLabel("Processing time")).toContainText(
    "Processing time (Local LLM): 73.7s",
  );
  await expect(
    page.getByRole("button", { name: "Choose model", exact: true }),
  ).toHaveText("Local LLM");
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
  const saved = await page.evaluate(() =>
    localStorage.getItem("sokha-workspace-v1"),
  );
  expect(saved).not.toContain("pinned");
  expect(saved).not.toContain("projects");
});
