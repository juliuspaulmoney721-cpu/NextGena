import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { UserButton } from "@/lib/auth/gates";
import { setPlan, updateProfile } from "@/lib/leeway/api";
import { CURRENCIES, PLAN_INFO, PLANS, type Plan, type Tone } from "@/lib/leeway/logic";
import { useLeeway } from "@/components/leeway-context";
import { Screen, TopBar } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";

export const Route = createFileRoute("/app/you")({
  component: You,
});

function You() {
  const { boot, loading, refresh } = useLeeway();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [tone, setTone] = useState<Tone>("calm");
  const [notify, setNotify] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!boot) return;
    setName(boot.profile.displayName);
    setCurrency(boot.profile.homeCurrency);
    setTone(boot.profile.tone);
    setNotify(boot.profile.browserNotify);
  }, [boot]);

  if (loading || !boot) {
    return (
      <>
        <TopBar title="You" />
        <Screen>
          <p className="text-sm text-stone">Loading your profile…</p>
        </Screen>
      </>
    );
  }

  async function save() {
    setPending(true);
    setError(null);
    setSaved(false);
    const result = await updateProfile({
      data: {
        displayName: name,
        homeCurrency: currency,
        tone,
        onboarded: true,
        browserNotify: notify,
      },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(true);
    await refresh();
  }

  async function choose(plan: Plan) {
    setError(null);
    const result = await setPlan({ data: { plan } });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await refresh();
  }

  async function enableNotify() {
    if (typeof Notification === "undefined") {
      setError("This browser doesn't support notifications. Alerts still live in the bell.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setNotify(false);
      setError("Notifications stay inside Leeway until the browser allows them.");
      return;
    }
    setNotify(true);
  }

  return (
    <>
      <TopBar title="You" />
      <Screen>
        <p className="text-sm text-stone">{boot.profile.email}</p>
        <div className="mt-5 space-y-4">
          <Field label="Name">
            <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Home currency">
            <select className={fieldClass} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </Field>
          <div>
            <p className="mb-2 text-sm font-medium">Voice of the drafts</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["calm", "Calm"],
                  ["direct", "Direct"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTone(id)}
                  className={`min-h-11 rounded-full text-sm ${
                    tone === id ? "bg-ink text-paper" : "bg-card text-ink shadow-border"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
            <span>Phone notifications when a window is close</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-clay"
              checked={notify}
              onChange={(e) => {
                if (e.target.checked) void enableNotify();
                else setNotify(false);
              }}
            />
          </label>
          <Button full disabled={pending} onClick={() => void save()}>
            {pending ? "Saving…" : saved ? "Saved" : "Save profile"}
          </Button>
        </div>

        <section className="mt-10">
          <h2 className="font-display text-3xl">Plans</h2>
          <p className="mt-2 text-sm text-stone">
            Store billing comes later, through Apple and Google. Switching here is free so you can use the
            plan you actually need. Current plan: {PLAN_INFO[boot.profile.plan].name}.
          </p>
          <div className="mt-4 space-y-3">
            {PLANS.map((plan) => {
              const info = PLAN_INFO[plan];
              const current = boot.profile.plan === plan;
              return (
                <article key={plan} className="rounded-card bg-card p-4 shadow-border">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-2xl">{info.name}</h3>
                    <p className="text-sm tabular-nums text-stone">{info.price}</p>
                  </div>
                  <p className="mt-1 text-sm text-stone">{info.line}</p>
                  <ul className="mt-3 space-y-1 text-sm">
                    {info.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <Button
                    tone={current ? "quiet" : "clay"}
                    className="mt-4"
                    disabled={current}
                    onClick={() => void choose(plan)}
                  >
                    {current ? "Current plan" : `Use ${info.name}`}
                  </Button>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-10 rounded-card bg-card p-4 shadow-border">
          <h2 className="font-medium">On your phone</h2>
          <p className="mt-2 text-sm text-stone">
            iPhone: Share, then Add to Home Screen. Android: the browser menu, then Install app or Add to
            Home screen. Leeway stays the same account.
          </p>
        </section>

        {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}

        <div className="mt-8">
          <UserButton />
        </div>
      </Screen>
    </>
  );
}
