import { test, expect } from "@playwright/test";
import { seedMockKey, clearKey, ask } from "./helpers";

// ---------------------------------------------------------------------------
// BYOK (Bring Your Own Key) gate + Settings UI.
// ---------------------------------------------------------------------------

test.describe("BYOK gate", () => {
  test("without a key, AI is gated and shows the settings hint", async ({ page }) => {
    await clearKey(page);
    await page.goto("/");

    // The inline hint is visible and the send control is disabled.
    await expect(page.getByTestId("byok-hint")).toContainText(
      "Choose a provider and paste your API key in Settings to enable live AI."
    );
    await expect(page.getByTestId("send")).toBeDisabled();

    // A one-click "mock demo" escape hatch enables the AI without a real key.
    await page.getByTestId("enable-mock").click();
    await expect(page.getByTestId("send")).toBeEnabled();
    await ask(page, "How much does the Pro plan cost?");
    await expect(page.getByTestId("assistant-answer").first()).toBeVisible();
  });

  test("with a key set, the happy path returns deterministic mock answers", async ({
    page,
  }) => {
    await seedMockKey(page);
    await page.goto("/");
    await expect(page.getByTestId("byok-hint")).toHaveCount(0);

    await ask(page, "Is my data encrypted?");
    await expect(page.getByTestId("assistant-answer").first()).toContainText(
      "AES-256"
    );
    await expect(page.getByTestId("source").first()).toContainText("Security");
  });
});

test.describe("Settings UI", () => {
  test("saves provider/key/model to localStorage and updates model options", async ({
    page,
  }) => {
    await page.goto("/settings");

    // Default provider is Anthropic; label + model options reflect it.
    await expect(page.getByTestId("api-key-label")).toContainText("Anthropic API key");
    await expect(page.getByTestId("model")).toContainText("claude-haiku-4-5");

    // Switch to OpenAI — label and model options update.
    await page.getByTestId("provider").selectOption("openai");
    await expect(page.getByTestId("api-key-label")).toContainText("OpenAI API key");
    await expect(page.getByTestId("model")).toContainText("gpt-4o-mini");

    // Fill + save.
    await page.getByTestId("api-key").fill("sk-test-123");
    await page.getByTestId("model").selectOption("gpt-4o");
    await page.getByTestId("save").click();
    await expect(page.getByTestId("saved")).toBeVisible();

    const stored = await page.evaluate(() => window.localStorage.getItem("byok"));
    expect(JSON.parse(stored || "{}")).toEqual({
      provider: "openai",
      apiKey: "sk-test-123",
      model: "gpt-4o",
    });

    // Clear wipes the stored key.
    await page.getByTestId("clear").click();
    const cleared = await page.evaluate(() => window.localStorage.getItem("byok"));
    expect(cleared).toBeNull();
  });
});
