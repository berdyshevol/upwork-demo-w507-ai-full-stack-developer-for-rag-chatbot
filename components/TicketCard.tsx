import type { Ticket } from "@/lib/agent";

export function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <div
      data-testid="ticket-card"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm shadow-sm"
    >
      <div className="mb-2 flex items-center gap-2 font-semibold text-amber-900">
        <span aria-hidden>🎫</span>
        <span>Support ticket created</span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-amber-900">
        <dt className="text-amber-700">Ticket</dt>
        <dd className="font-mono">{ticket.id}</dd>
        <dt className="text-amber-700">Subject</dt>
        <dd>{ticket.subject}</dd>
        <dt className="text-amber-700">Category</dt>
        <dd>{ticket.category}</dd>
        <dt className="text-amber-700">Priority</dt>
        <dd>{ticket.priority}</dd>
        <dt className="text-amber-700">Status</dt>
        <dd>
          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium">
            {ticket.status}
          </span>
        </dd>
      </dl>
      <p className="mt-3 text-xs text-amber-700">
        Agent action branch — in production this would call your ticketing API
        (Zendesk, Linear, Jira). No knowledge-base lookup was performed.
      </p>
    </div>
  );
}
