// Lightweight, deterministic "agent" intent router. No LLM required — this
// demonstrates agent-style branching between a RAG lookup and a stub action.

export type Intent = "lookup" | "action";

export type Ticket = {
  id: string;
  subject: string;
  category: string;
  priority: "High" | "Normal";
  status: "Open";
};

export type AgentResult =
  | { intent: "lookup" }
  | { intent: "action"; ticket: Ticket };

const ACTION_PATTERNS: RegExp[] = [
  /\b(create|open|file|raise|submit|log|start)\b[^.]*\bticket\b/i,
  /\bsupport ticket\b/i,
  /\bticket\b[^.]*\b(for|about|regarding)\b/i,
  /\breport (a|an|the)?\s*(issue|bug|problem|outage|incident)\b/i,
];

export function classifyIntent(query: string): Intent {
  return ACTION_PATTERNS.some((re) => re.test(query)) ? "action" : "lookup";
}

// Deterministic ticket id derived from the query (stable across runs, no RNG).
function ticketId(query: string): string {
  let h = 0;
  for (let i = 0; i < query.length; i++) h = (h * 31 + query.charCodeAt(i)) >>> 0;
  return `NIM-${1000 + (h % 9000)}`;
}

function categorize(query: string): string {
  const q = query.toLowerCase();
  if (/bill|charge|refund|invoice|payment|price|plan/.test(q)) return "Billing";
  if (/sync|upload|download|error|crash|slow|bug|broken|down/.test(q)) return "Technical";
  if (/login|password|account|2fa|access|sign in/.test(q)) return "Account";
  return "General";
}

function prioritize(query: string): "High" | "Normal" {
  return /urgent|asap|overcharge|charged twice|outage|down|can'?t access|lost/i.test(query)
    ? "High"
    : "Normal";
}

function subjectFrom(query: string): string {
  const cleaned = query
    .replace(/^\s*(please\s+)?(create|open|file|raise|submit|log|start)\s+(a|an)?\s*(support\s+)?ticket\s*(for|about|regarding)?\s*/i, "")
    .trim();
  const text = cleaned || query.trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function route(query: string): AgentResult {
  if (classifyIntent(query) === "lookup") return { intent: "lookup" };
  return {
    intent: "action",
    ticket: {
      id: ticketId(query),
      subject: subjectFrom(query),
      category: categorize(query),
      priority: prioritize(query),
      status: "Open",
    },
  };
}
