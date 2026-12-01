import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { createCircle, joinCircle, leaveCircle } from "@/lib/leeway/api";
import { useLeeway } from "@/components/leeway-context";
import { Screen, TopBar } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";

export const Route = createFileRoute("/app/people")({
  component: People,
});

function People() {
  const { boot, loading, refresh } = useLeeway();
  const [name, setName] = useState("Home");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  async function act(task: () => Promise<{ ok: boolean; error?: string }>) {
    setPending(true);
    setError(null);
    const result = await task();
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "That didn't work");
      return;
    }
    await refresh();
  }

  return (
    <>
      <TopBar title="Circle" />
      <Screen>
        <p className="text-sm text-stone">
          A circle is the household that shares one mental load. Private windows stay private. Shared ones
          show up for everyone in the circle.
        </p>
        {loading || !boot ? (
          <p className="mt-6 text-sm text-stone">Loading…</p>
        ) : boot.circle ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-card bg-card p-5 shadow-border">
              <p className="text-xs font-semibold tracking-wide text-stone uppercase">
                {boot.circle.role === "owner" ? "You host this" : "You joined"}
              </p>
              <h2 className="mt-2 font-display text-4xl leading-none">{boot.circle.name}</h2>
              <p className="mt-4 text-sm text-stone">Invite code</p>
              <p className="font-display text-3xl tracking-wide tabular-nums">{boot.circle.inviteCode}</p>
              <Button
                tone="quiet"
                className="mt-3"
                onClick={() => {
                  void navigator.clipboard.writeText(boot.circle?.inviteCode ?? "").then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1400);
                  });
                }}
              >
                {copied ? "Copied" : "Copy code"}
              </Button>
            </div>
            <ul className="divide-y divide-line rounded-card bg-card px-4 shadow-border">
              {boot.circle.members.map((member) => (
                <li key={member.userId} className="flex min-h-14 items-center justify-between gap-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{member.name}</p>
                    <p className="text-sm text-stone">{member.email}</p>
                  </div>
                  <p className="text-xs tracking-wide text-stone uppercase">{member.role}</p>
                </li>
              ))}
            </ul>
            <Button
              tone="quiet"
              disabled={pending}
              onClick={() => void act(async () => leaveCircle({ data: {} }))}
            >
              {boot.circle.role === "owner" ? "Close circle" : "Leave circle"}
            </Button>
          </div>
        ) : boot.profile.plan === "home" ? (
          <div className="mt-6 space-y-6">
            <Field label="Circle name">
              <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Button full disabled={pending} onClick={() => void act(async () => createCircle({ data: { name } }))}>
              Start a circle
            </Button>
            <Field label="Or join with a code">
              <input
                className={`${fieldClass} tracking-wide uppercase`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </Field>
            <Button tone="quiet" full disabled={pending} onClick={() => void act(async () => joinCircle({ data: { code } }))}>
              Join
            </Button>
          </div>
        ) : (
          <div className="mt-6 rounded-card bg-card p-5 shadow-border">
            <h2 className="font-display text-3xl leading-none">Home keeps the circle.</h2>
            <p className="mt-3 text-sm text-stone">
              One plan, up to six people, shared windows. You can still join someone else's circle from any
              plan if they send a code — switch to Home when you want to host.
            </p>
            <div className="mt-4 space-y-3">
              <Field label="Have a code?">
                <input
                  className={`${fieldClass} tracking-wide uppercase`}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </Field>
              <Button tone="quiet" full disabled={pending} onClick={() => void act(async () => joinCircle({ data: { code } }))}>
                Join their circle
              </Button>
            </div>
            <Link to="/app/you" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-clay">
              See Home
            </Link>
          </div>
        )}
        {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
      </Screen>
    </>
  );
}
