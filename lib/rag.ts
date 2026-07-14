import knowledge from "@/data/knowledge.json";

export type Doc = { id: string; title: string; content: string };
export type Retrieved = { id: string; title: string; content: string; score: number };

const DOCS = knowledge as Doc[];

// Fixed-dimension in-memory embedding: hash each token into a bag-of-words
// vector, TF-weight it, and L2-normalise. Deterministic and dependency-free —
// no external embedding API is needed, so retrieval works with zero API keys.
const DIM = 512;

const STOPWORDS = new Set([
  "the", "a", "an", "of", "to", "and", "or", "is", "are", "in", "on", "for",
  "with", "how", "do", "does", "can", "i", "my", "me", "you", "your", "it",
  "what", "when", "where", "which", "that", "this", "at", "be", "as", "by",
  "from", "if", "so", "we", "our", "us", "will", "would", "about",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// Small deterministic string hash (FNV-1a).
function hash(token: string): number {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % DIM;
}

function embed(text: string): Float64Array {
  const vec = new Float64Array(DIM);
  const tokens = tokenize(text);
  for (const tok of tokens) {
    vec[hash(tok)] += 1;
    // Also index a lightweight stem so "encrypted"/"encryption" collide.
    if (tok.length > 5) vec[hash(tok.slice(0, 5))] += 0.5;
  }
  let norm = 0;
  for (let i = 0; i < DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < DIM; i++) vec[i] /= norm;
  return vec;
}

function cosine(a: Float64Array, b: Float64Array): number {
  let dot = 0;
  for (let i = 0; i < DIM; i++) dot += a[i] * b[i];
  return dot;
}

// Precompute document embeddings once at module load.
const DOC_VECTORS: { doc: Doc; vec: Float64Array }[] = DOCS.map((doc) => ({
  doc,
  vec: embed(`${doc.title} ${doc.title} ${doc.content}`),
}));

/** Retrieve the top-k most relevant docs for a query via cosine similarity. */
export function retrieve(query: string, k = 2): Retrieved[] {
  const qv = embed(query);
  return DOC_VECTORS.map(({ doc, vec }) => ({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    score: cosine(qv, vec),
  }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .filter((r) => r.score > 0);
}

/** Build a compact grounding context string from retrieved chunks. */
export function buildContext(chunks: Retrieved[]): string {
  return chunks
    .map((c) => `[${c.title}] ${c.content}`)
    .join("\n\n");
}
