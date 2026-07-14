import { streamText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

// ---------------------------------------------------------------------------
// BYOK (Bring Your Own Key) LLM layer.
//
// The visitor's {provider, apiKey, model} lives ONLY in their browser
// localStorage. Real calls go browser -> provider directly via the Vercel AI
// SDK (dangerouslyAllowBrowser), never through our server, so the deployed
// demo bills nobody but the visitor. A "mock" provider returns deterministic,
// grounded output with no network — used as the demo/default and in tests.
// ---------------------------------------------------------------------------

export type Byok = { provider: string; apiKey: string; model: string };

export const BYOK_KEY = "byok";

export const PROVIDERS = {
  anthropic: {
    label: "Anthropic",
    keyLabel: "Anthropic API key",
    models: ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"],
  },
  openai: {
    label: "OpenAI",
    keyLabel: "OpenAI API key",
    models: ["gpt-4o-mini", "gpt-4o", "o1-mini"],
  },
  google: {
    label: "Google",
    keyLabel: "Google API key",
    models: ["gemini-2.0-flash", "gemini-2.5-pro"],
  },
} as const;

export type ProviderId = keyof typeof PROVIDERS;

export function readByok(): Byok | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BYOK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Byok;
    if (!parsed || !parsed.provider) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeByok(byok: Byok) {
  window.localStorage.setItem(BYOK_KEY, JSON.stringify(byok));
}

export function clearByok() {
  window.localStorage.removeItem(BYOK_KEY);
}

/** AI is usable when running the mock, or when a real provider + key are set. */
export function isEnabled(byok: Byok | null): boolean {
  if (!byok) return false;
  if (byok.provider === "mock") return true;
  return !!byok.apiKey && byok.apiKey.trim().length > 0;
}

function getModel(byok: Byok) {
  const opts = { apiKey: byok.apiKey, dangerouslyAllowBrowser: true } as Record<string, unknown>;
  switch (byok.provider) {
    case "anthropic":
      return createAnthropic({
        ...opts,
        // Allow direct browser -> Anthropic calls for the BYOK demo path.
        headers: { "anthropic-dangerous-direct-browser-access": "true" },
      } as never)(byok.model);
    case "openai":
      return createOpenAI(opts as never)(byok.model);
    case "google":
      return createGoogleGenerativeAI(opts as never)(byok.model);
    default:
      throw new Error(`Unsupported provider: ${byok.provider}`);
  }
}

const SYSTEM_PROMPT =
  "You are the Nimbus support assistant. Answer the user's question using ONLY " +
  "the provided context from the Nimbus knowledge base. Be concise (2-4 " +
  "sentences). If the context does not contain the answer, say you don't have " +
  "that information yet.";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function tokens(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
}

// Pick the sentence(s) from the top chunk that best answer the query — this is
// the grounded, deterministic mock response.
function mockAnswer(query: string, context: string, topTitle: string): string {
  const qset = new Set(tokens(query));
  const firstChunk = context.split("\n\n")[0].replace(/^\[[^\]]+\]\s*/, "");
  const sentences = firstChunk.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
  const scored = sentences
    .map((s) => ({ s, score: tokens(s).filter((t) => qset.has(t)).length }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ? scored[0].s : sentences[0] ?? firstChunk;
  const second = scored[1]?.score ? scored[1].s : "";
  const snippet = [best, second].filter(Boolean).join(" ").trim();
  return `Based on the "${topTitle}" section of the Nimbus docs: ${snippet}`;
}

export type StreamArgs = {
  byok: Byok;
  query: string;
  context: string;
  topTitle: string;
  simulateError?: boolean;
};

/** Stream a grounded answer token-by-token. Throws on a simulated error. */
export async function* streamAnswer(args: StreamArgs): AsyncGenerator<string> {
  if (args.simulateError) {
    // Give the UI a beat to show its loading state before the failure.
    await sleep(150);
    throw new Error("Simulated API failure — the provider returned an error.");
  }

  if (args.byok.provider === "mock") {
    const text = mockAnswer(args.query, args.context, args.topTitle);
    const words = text.split(" ");
    await sleep(150);
    for (let i = 0; i < words.length; i++) {
      yield (i === 0 ? "" : " ") + words[i];
      await sleep(18);
    }
    return;
  }

  const result = streamText({
    model: getModel(args.byok),
    system: SYSTEM_PROMPT,
    prompt: `Context from the Nimbus knowledge base:\n${args.context}\n\nQuestion: ${args.query}`,
  });
  for await (const delta of result.textStream) {
    yield delta;
  }
}
