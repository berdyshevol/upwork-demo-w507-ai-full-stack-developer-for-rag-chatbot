import { test, expect } from "@playwright/test";
import { seedMockKey, clearKey, ask } from "./helpers";

// ---------------------------------------------------------------------------
// Acceptance criteria from the PRD. One test() block per criterion.
// All AI-gated tests seed a deterministic mock provider so no real key/API is
// needed (the mock LM returns grounded, deterministic output).
// ---------------------------------------------------------------------------

test.describe("RAG chatbot — acceptance criteria", () => {
  test.beforeEach(async ({ page }) => {
    await seedMockKey(page);
  });

  // Criterion 1: type a question and get a streamed, grounded AI answer.
  test("streams a grounded AI answer to a question", async ({ page }) => {
    await page.goto("/");
    await ask(page, "How much does the Pro plan cost?");

    // A loading/streaming state appears while the answer is generated.
    await expect(page.getByTestId("loading")).toBeVisible();

    // The grounded answer arrives and cites a source doc.
    const answer = page.getByTestId("assistant-answer").first();
    await expect(answer).toBeVisible();
    await expect(answer).toContainText("$9");
    await expect(page.getByTestId("source").first()).toContainText("Pricing");

    // Loading state clears once done.
    await expect(page.getByTestId("loading")).toBeHidden();
  });

  // Criterion 2: two different questions cite two DISTINCT source docs.
  test("two questions cite distinct source docs", async ({ page }) => {
    await page.goto("/");

    await ask(page, "How much does the Pro plan cost?");
    await expect(page.getByTestId("source").nth(0)).toContainText("Pricing");

    await ask(page, "How is my data encrypted and kept secure?");
    await expect(page.getByTestId("source").nth(1)).toContainText("Security");

    const first = await page.getByTestId("source").nth(0).textContent();
    const second = await page.getByTestId("source").nth(1).textContent();
    expect(first).not.toEqual(second);
  });

  // Criterion 3: an "action" query routes to a different path than a lookup.
  test("action query routes to a ticket stub, distinct from a RAG lookup", async ({
    page,
  }) => {
    await page.goto("/");

    // Action-style query -> agent branches to the ticket stub, NOT a RAG answer.
    await ask(page, "Create a support ticket for a billing overcharge");
    await expect(page.getByTestId("ticket-card")).toBeVisible();
    await expect(page.getByTestId("ticket-card")).toContainText("ticket");
    // The action path does not produce a source citation.
    await expect(page.getByTestId("source")).toHaveCount(0);

    // A lookup query on the same page routes to the RAG answer path instead.
    await ask(page, "What platforms does Nimbus support?");
    await expect(page.getByTestId("assistant-answer").first()).toBeVisible();
    await expect(page.getByTestId("source").first()).toBeVisible();
  });

  // Criterion 4: clear loading state + a simulated API error is handled gracefully.
  test("shows loading state and handles a simulated API error without crashing", async ({
    page,
  }) => {
    await page.goto("/");

    // Turn on the built-in "simulate API error" switch, then ask a question.
    await page.getByTestId("simulate-error").check();
    await ask(page, "How much does the Pro plan cost?");

    // Error is surfaced to the user, and the app stays usable (no crash).
    await expect(page.getByTestId("error")).toBeVisible();
    await expect(page.getByTestId("chat-input")).toBeEnabled();

    // Recover: turn the switch off and a normal answer works again.
    await page.getByTestId("simulate-error").uncheck();
    await ask(page, "How much does the Pro plan cost?");
    await expect(page.getByTestId("assistant-answer").first()).toBeVisible();
  });

  // Criterion 5: no console errors on load; responsive at mobile width.
  test("loads with no console errors and is responsive on mobile", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      // Ignore favicon / resource 404 noise — the criterion targets JS errors.
      if (/favicon|Failed to load resource/i.test(text)) return;
      errors.push(text);
    });

    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("chat-input")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Nimbus Assistant/i })).toBeVisible();

    expect(errors, `Console errors on load: ${errors.join(" | ")}`).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Edge case: the mock provider itself needs no network; verify a lookup that
// pulls a third distinct doc still grounds correctly (retrieval robustness).
// ---------------------------------------------------------------------------
test.describe("RAG retrieval robustness", () => {
  test.beforeEach(async ({ page }) => {
    await seedMockKey(page);
  });

  test("recovers a file-history answer from the right doc", async ({ page }) => {
    await page.goto("/");
    await ask(page, "Can I restore a file I deleted last week?");
    await expect(page.getByTestId("assistant-answer").first()).toBeVisible();
    await expect(page.getByTestId("source").first()).toContainText("Version History");
  });
});
