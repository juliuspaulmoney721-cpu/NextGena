import { Link } from "@tanstack/react-router";
import type { LeewayItem } from "@/lib/leeway/api";
import { KIND_META, closesLabel, daysUntil, formatMoney } from "@/lib/leeway/logic";

function statusWord(status: LeewayItem["status"]) {
  if (status === "recovered") return "Recovered";
  if (status === "kept") return "Kept";
  if (status === "expired") return "Expired";
  return "Open";
}

export function Ticket({ item, today }: { item: LeewayItem; today: string }) {
  const days = daysUntil(item.deadline, today);
  const urgent = item.status === "open" && days <= 2;
  const done = item.steps.filter((step) => step.done).length;
  return (
    <Link
      to="/app/windows/$id"
      params={{ id: item.id }}
      className="block rounded-card bg-card p-4 shadow-border transition-shadow duration-150 hover:shadow-border-hover"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className={`text-xs font-semibold tracking-wide uppercase ${urgent ? "text-clay" : "text-stone"}`}>
          {KIND_META[item.kind].label}
          {item.circleId ? " · Circle" : ""}
          {!item.mine ? " · Shared" : ""}
        </p>
        <p className={`shrink-0 text-sm tabular-nums ${urgent ? "font-medium text-clay" : "text-stone"}`}>
          {item.status === "open" ? closesLabel(days) : statusWord(item.status)}
        </p>
      </div>
      <h3 className="mt-2 font-display text-2xl leading-none text-ink">{item.title}</h3>
      <p className="mt-2 text-sm text-stone">
        {item.merchant || "No merchant"}
        <span className="text-ink"> · </span>
        <span className="tabular-nums text-ink">{formatMoney(item.amountCents, item.currency)}</span>
      </p>
      {item.status === "open" && item.steps.length > 0 ? (
        <p className="mt-3 text-sm text-ink">
          {done} of {item.steps.length} steps
        </p>
      ) : null}
    </Link>
  );
}
