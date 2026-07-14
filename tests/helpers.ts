import { Page } from "@playwright/test";

/** Seed a deterministic mock BYOK config so AI features work without a real key. */
export async function seedMockKey(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "byok",
      JSON.stringify({ provider: "mock", apiKey: "test", model: "mock" })
    );
  });
}

/** Ensure no BYOK config is present (fresh visitor, AI gated). */
export async function clearKey(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.removeItem("byok");
  });
}

/** Send a chat message and wait for it to register. */
export async function ask(page: Page, question: string) {
  await page.getByTestId("chat-input").fill(question);
  await page.getByTestId("send").click();
}
