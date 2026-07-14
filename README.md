# Nimbus Assistant — RAG Chatbot & AI Agent Demo

## Live demo

https://upwork-demo-w507-ai-full-stack-deve.vercel.app


A live, deployable demo of a **retrieval-augmented (RAG) chatbot with streaming
answers and agent-style query routing**, built on a lean Next.js / TypeScript
stack — no separate Python backend, no external vector DB. It answers questions
about a fictional cloud-storage product ("Nimbus") from a small seeded knowledge
base and cites the source doc for every answer.

## What it demonstrates

- **RAG over a seeded knowledge base** — 8 short Nimbus docs (`data/knowledge.json`).
  Queries are embedded in-memory (hashed bag-of-words vectors) and matched with
  cosine similarity in `lib/rag.ts`. Top chunks are retrieved server-side in the
  `/api/chat` route handler — no external vector database.
- **Streaming, grounded answers** — the answer streams token-by-token into the UI
  and shows a **source citation** naming the doc(s) it pulled from.
- **Agent-style routing** — the `/api/agent` route classifies each query as a
  `lookup` (RAG answer) or an `action` (e.g. "create a support ticket"), which
  branches to a structured ticket-stub response instead of a knowledge lookup.
- **BYOK (Bring Your Own Key)** — pick Anthropic / OpenAI / Google and paste your
  own API key in **Settings**. The key is stored only in your browser
  (`localStorage`) and calls go **browser → provider directly** via the Vercel AI
  SDK, so the hosted demo never bills anyone but you. With no key, a one-click
  **mock demo** returns deterministic, grounded canned answers.
- **Robust UX** — clear loading/streaming state, a "Simulate API error" switch to
  show graceful error handling, and a mobile-responsive layout.

## Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Vercel AI SDK (`ai`, `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`)
- Playwright for behavioral (acceptance) tests

## Architecture notes

- LLM **generation** is client-side and BYOK — the server never holds a key and
  never calls a paid API. The `/api/chat` route does retrieval only; `/api/agent`
  does deterministic intent classification. Both work without any API key.
- Everything is in-memory / seeded JSON — no database, no auth, no persistence.

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Open the app, click **Try mock demo** (or add your own key in **Settings**), and
ask something like *"How much does the Pro plan cost?"* or
*"Create a support ticket for a billing overcharge"*.

### Tests

```bash
pnpm exec playwright install --with-deps chromium   # once
pnpm test
```

The Playwright suite covers every acceptance criterion (streamed grounded
answers, distinct source citations, agent branching, loading + simulated-error
handling, no console errors / mobile responsiveness) plus the BYOK gate and
Settings UI. Tests stub the LLM with a deterministic mock provider — **no real
API key is required.**

## Production build (what real work would swap in)

Out of scope for this demo but noted for the real build: document-upload
ingestion, a production vector DB (pgvector / Pinecone), persistent chat history
and auth, and multi-turn memory.
