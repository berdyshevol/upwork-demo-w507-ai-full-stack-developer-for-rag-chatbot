"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Ticket } from "@/lib/agent";
import {
  Byok,
  isEnabled,
  readByok,
  streamAnswer,
  writeByok,
} from "@/lib/llm";
import { TicketCard } from "./TicketCard";

type Message =
  | { id: number; role: "user"; content: string }
  | {
      id: number;
      role: "assistant";
      kind: "answer";
      content: string;
      sources: string[];
      streaming: boolean;
    }
  | { id: number; role: "assistant"; kind: "ticket"; ticket: Ticket };

const SUGGESTIONS = [
  "How much does the Pro plan cost?",
  "Is my data encrypted?",
  "Can I restore a file I deleted last week?",
  "Create a support ticket for a billing overcharge",
];

const MOCK_KEY: Byok = { provider: "mock", apiKey: "test", model: "mock" };

async function postJson(url: string, query: string) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`Request to ${url} failed (${res.status})`);
  return res.json();
}

export function Chat() {
  const [byok, setByok] = useState<Byok | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simulateError, setSimulateError] = useState(false);
  const idRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  // Read the visitor's BYOK config on mount, and refresh it when they return
  // from the Settings page (focus/visibility change).
  useEffect(() => {
    const refresh = () => setByok(readByok());
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, loading]);

  const enabled = isEnabled(byok);
  const nextId = () => (idRef.current += 1);

  function enableMock() {
    writeByok(MOCK_KEY);
    setByok(MOCK_KEY);
  }

  async function send(question: string) {
    const q = question.trim();
    if (!q || loading || !enabled || !byok) return;

    setError(null);
    setInput("");
    setMessages((m) => [...m, { id: nextId(), role: "user", content: q }]);
    setLoading(true);

    try {
      // 1) Agent routing: lookup (RAG) vs action (ticket stub).
      const routed = await postJson("/api/agent", q);
      if (routed.intent === "action") {
        setMessages((m) => [
          ...m,
          { id: nextId(), role: "assistant", kind: "ticket", ticket: routed.ticket },
        ]);
        return;
      }

      // 2) Lookup: retrieve grounding chunks, then stream a grounded answer.
      const rag = await postJson("/api/chat", q);
      const sources: string[] = (rag.sources ?? []).map(
        (s: { title: string }) => s.title
      );
      const answerId = nextId();
      setMessages((m) => [
        ...m,
        {
          id: answerId,
          role: "assistant",
          kind: "answer",
          content: "",
          sources,
          streaming: true,
        },
      ]);

      let acc = "";
      for await (const delta of streamAnswer({
        byok,
        query: q,
        context: rag.context ?? "",
        topTitle: rag.topTitle ?? sources[0] ?? "",
        simulateError,
      })) {
        acc += delta;
        setMessages((m) =>
          m.map((msg) =>
            msg.id === answerId && msg.role === "assistant" && msg.kind === "answer"
              ? { ...msg, content: acc }
              : msg
          )
        );
      }
      setMessages((m) =>
        m.map((msg) =>
          msg.id === answerId && msg.role === "assistant" && msg.kind === "answer"
            ? { ...msg, streaming: false }
            : msg
        )
      );
    } catch (e) {
      // Drop any half-streamed placeholder and surface a friendly error.
      setMessages((m) =>
        m.filter(
          (msg) =>
            !(msg.role === "assistant" && msg.kind === "answer" && msg.streaming)
        )
      );
      setError(
        e instanceof Error ? e.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-nimbus-500 text-lg">
              ☁️
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight">
                Nimbus Assistant
              </h1>
              <p className="text-xs text-slate-500">
                RAG chatbot over the Nimbus knowledge base
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span
              data-testid="byok-status"
              className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600 sm:inline"
            >
              {byok
                ? byok.provider === "mock"
                  ? "Mock demo"
                  : `${byok.provider} · ${byok.model}`
                : "No key"}
            </span>
            <Link
              data-testid="settings-link"
              href="/settings"
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Settings
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
        <div
          ref={listRef}
          data-testid="messages"
          className="flex-1 space-y-4 overflow-y-auto py-6"
        >
          {messages.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-semibold">Ask Nimbus anything</h2>
              <p className="mt-1 text-sm text-slate-600">
                Answers are grounded in a seeded knowledge base of 8 Nimbus docs
                and cite their source. Action requests (like &ldquo;create a
                ticket&rdquo;) route to a different agent branch.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={!enabled}
                    onClick={() => send(s)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex justify-end">
                <div
                  data-testid="msg-user"
                  className="max-w-[85%] rounded-2xl rounded-br-sm bg-nimbus-500 px-4 py-2.5 text-white"
                >
                  {msg.content}
                </div>
              </div>
            ) : msg.kind === "ticket" ? (
              <div key={msg.id} className="flex justify-start">
                <div
                  data-testid="msg-assistant"
                  className="max-w-[85%]"
                >
                  <TicketCard ticket={msg.ticket} />
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-start">
                <div
                  data-testid="msg-assistant"
                  className="max-w-[85%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-2.5"
                >
                  <p data-testid="assistant-answer" className="whitespace-pre-wrap">
                    {msg.content}
                    {msg.streaming && <span className="streaming-cursor">▋</span>}
                  </p>
                  {msg.sources.length > 0 && (
                    <p
                      data-testid="source"
                      className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-500"
                    >
                      Source: {msg.sources.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            )
          )}

          {loading && (
            <div
              data-testid="loading"
              className="flex items-center gap-2 text-sm text-slate-500"
            >
              <span className="inline-flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
              </span>
              Assistant is working…
            </div>
          )}
        </div>

        <div className="sticky bottom-0 space-y-2 bg-slate-50 pb-4 pt-2">
          {error && (
            <div
              data-testid="error"
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {!enabled && (
            <div
              data-testid="byok-hint"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-nimbus-100 bg-nimbus-50 px-3 py-2 text-sm text-nimbus-700"
            >
              <span>
                Choose a provider and paste your API key in Settings to enable
                live AI.
              </span>
              <button
                type="button"
                data-testid="enable-mock"
                onClick={enableMock}
                className="rounded-md bg-nimbus-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-nimbus-600"
              >
                Try mock demo (no key)
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              data-testid="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder="Ask about pricing, security, file history…"
              className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-nimbus-500 focus:ring-2 focus:ring-nimbus-100"
            />
            <button
              type="submit"
              data-testid="send"
              disabled={!enabled || loading}
              className="h-11 rounded-xl bg-nimbus-500 px-4 text-sm font-medium text-white hover:bg-nimbus-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>

          <label className="flex items-center gap-2 text-xs text-slate-500">
            <input
              type="checkbox"
              data-testid="simulate-error"
              checked={simulateError}
              onChange={(e) => setSimulateError(e.target.checked)}
              className="h-3.5 w-3.5"
            />
            Simulate API error (to demo error handling)
          </label>
        </div>
      </main>
    </div>
  );
}
