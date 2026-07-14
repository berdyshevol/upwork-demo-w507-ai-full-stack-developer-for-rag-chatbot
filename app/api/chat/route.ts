import { NextRequest, NextResponse } from "next/server";
import { retrieve, buildContext } from "@/lib/rag";

export const runtime = "nodejs";

// RAG retrieval endpoint: embeds the query, runs cosine similarity over the
// in-memory knowledge base, and returns the top-k chunks + grounding context.
// Answer GENERATION happens client-side with the visitor's own key (BYOK),
// so this route never needs an API key and never bills anyone.
export async function POST(req: NextRequest) {
  let query = "";
  try {
    const body = await req.json();
    query = typeof body?.query === "string" ? body.query : "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!query.trim()) {
    return NextResponse.json({ error: "Missing 'query'" }, { status: 400 });
  }

  const chunks = retrieve(query, 2);
  return NextResponse.json({
    sources: chunks.map((c) => ({ id: c.id, title: c.title })),
    context: buildContext(chunks),
    topTitle: chunks[0]?.title ?? "",
  });
}
