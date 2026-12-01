import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { askWorth, deleteLeeway, rewriteDraft, setStatus, setStep } from "@/lib/leeway/api";
import {
  KIND_META,
  centsFromMajor,
  closesLabel,
  daysUntil,
  formatMoney,
  localToday,
  majorFromCents,
  quickRead,
} from "@/lib/leeway/logic";
import { useLeeway } from "@/components/leeway-context";
import { Screen } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";

export const Route = createFileRoute("/app/windows/$id")({
  component: Detail,
});

function Detail() {
  const { id } = Route.useParams();
  const { boot, loading, today, refresh } = useLeeway();
  const navigate = useNavigate();
  const item = boot?.leeways.find((row) => row.id === id);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recoverOpen, setRecoverOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (loading || !boot) {
    return (
      <Screen>
        <p className="pt-6 text-sm text-stone">Opening the window…</p>
      </Screen>
    );
  }
  if (!item) {
    return (
      <Screen>
        <p className="pt-8 font-display text-3xl">That window is gone.</p>
        <Link to="/app/windows" className="mt-4 inline-flex min-h-11 items-center text-sm text-clay">
          Back to windows
        </Link>
      </Screen>
    );
  }

  const days = daysUntil(item.deadline, today);
  const urgent = item.status === "open" && days <= 2;
  const read = quickRead({
    days,
    amountCents: item.amountCents,
    kind: item.kind,
    stepsDone: item.steps.filter((step) => step.done).length,
    stepsTotal: item.steps.length,
  });

  async function run(task: () => Promise<{ ok: boolean; error?: string }>) {
    setPending(true);
    setError(null);
    const result = await task();
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "Something failed");
      return false;
    }
    await refresh();
    return true;
  }

  return (
    <Screen>
      <header className="pt-5">
        <Link to="/app/windows" className="text-sm text-stone">
          Windows
        </Link>
        <p className={`mt-3 text-xs font-semibold tracking-wide uppercase ${urgent ? "text-clay" : "text-stone"}`}>
          {KIND_META[item.kind].label}
          {item.circleId ? " · Circle" : ""}
        </p>
        <h1 className="mt-2 font-display text-4xl leading-none text-balance">{item.title}</h1>
        <p className="mt-3 text-sm text-stone">
          {item.merchant || "No merchant"}
          <span className="text-ink"> · </span>
          <span className="tabular-nums text-ink">{formatMoney(item.amountCents, item.currency)}</span>
        </p>
        <p className={`mt-2 text-sm tabular-nums ${urgent ? "font-medium text-clay" : "text-ink"}`}>
          {item.status === "open" ? closesLabel(days) : item.status} · {item.deadline}
        </p>
      </header>

      <section className="mt-6 rounded-card bg-card p-4 shadow-border">
        <p className="text-xs font-semibold tracking-wide text-stone uppercase">Quick read</p>
        <p className="mt-2 text-sm">{read}</p>
        {item.worthNote ? <p className="mt-3 text-sm text-ink">{item.worthNote}</p> : null}
        <Button
          tone="quiet"
          className="mt-4"
          disabled={pending}
          onClick={() =>
            void run(async () => {
              const result = await askWorth({ data: { id: item.id, today: localToday() } });
              return result;
            })
          }
        >
          {pending ? "Thinking…" : "Ask Leeway if it's worth it"}
        </Button>
      </section>

      {item.notes ? <p className="mt-4 text-sm text-stone">{item.notes}</p> : null}

      <section className="mt-6">
        <h2 className="text-sm font-medium text-stone">Steps</h2>
        <ul className="mt-2 divide-y divide-line rounded-card bg-card px-4 shadow-border">
          {item.steps.map((step) => (
            <li key={step.id}>
              <label className="flex min-h-12 items-center gap-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={step.done}
                  className="h-5 w-5 accent-clay"
                  onChange={(e) =>
                    void run(async () => setStep({ data: { id: item.id, stepId: step.id, done: e.target.checked } }))
                  }
                />
                <span className={step.done ? "text-stone line-through" : ""}>{step.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-stone">Message</h2>
          <button
            type="button"
            className="min-h-11 text-sm text-ink"
            onClick={() =>
              void run(async () => {
                const result = await rewriteDraft({ data: { id: item.id } });
                return result.ok ? result : result;
              })
            }
          >
            Rewrite
          </button>
        </div>
        <pre className="mt-2 rounded-card bg-card p-4 text-sm whitespace-pre-wrap shadow-border">{item.draft}</pre>
        <Button
          tone="quiet"
          className="mt-3"
          onClick={() => {
            void navigator.clipboard.writeText(item.draft).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            });
          }}
        >
          {copied ? "Copied" : "Copy message"}
        </Button>
      </section>

      {item.status === "open" ? (
        <section className="mt-8 space-y-3">
          {recoverOpen ? (
            <div className="space-y-3 rounded-card bg-card p-4 shadow-border">
              <label className="block text-sm font-medium">
                How much came back?
                <input
                  inputMode="decimal"
                  className={`${fieldClass} mt-2 tabular-nums`}
                  value={amount}
                  placeholder={majorFromCents(item.amountCents)}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <Button
                full
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    const cents = amount.trim() ? centsFromMajor(amount) : item.amountCents;
                    if (amount.trim() && cents == null) {
                      return { ok: false, error: "That amount isn't a number." };
                    }
                    return setStatus({ data: { id: item.id, status: "recovered", recoveredCents: cents } });
                  })
                }
              >
                Mark recovered
              </Button>
            </div>
          ) : (
            <Button
              full
              onClick={() => {
                setAmount(majorFromCents(item.amountCents));
                setRecoverOpen(true);
              }}
            >
              I got it back
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button
              tone="quiet"
              disabled={pending}
              onClick={() => void run(async () => setStatus({ data: { id: item.id, status: "kept", recoveredCents: null } }))}
            >
              I kept it
            </Button>
            <Button
              tone="quiet"
              disabled={pending}
              onClick={() =>
                void run(async () => setStatus({ data: { id: item.id, status: "expired", recoveredCents: null } }))
              }
            >
              It expired
            </Button>
          </div>
        </section>
      ) : (
        <Button
          tone="quiet"
          className="mt-8"
          disabled={pending}
          onClick={() => void run(async () => setStatus({ data: { id: item.id, status: "open", recoveredCents: null } }))}
        >
          Reopen
        </Button>
      )}

      {item.mine ? (
        <div className="mt-6">
          {confirmDelete ? (
            <div className="flex gap-2">
              <Button
                tone="ink"
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    const result = await deleteLeeway({ data: { id: item.id } });
                    if (result.ok) await navigate({ to: "/app/windows" });
                    return result;
                  })
                }
              >
                Delete
              </Button>
              <Button tone="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <button type="button" className="min-h-11 text-sm text-stone" onClick={() => setConfirmDelete(true)}>
              Delete this window
            </button>
          )}
        </div>
      ) : (
        <p className="mt-6 text-sm text-stone">Shared with you. Only the person who logged it can delete it.</p>
      )}

      {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
    </Screen>
  );
}
