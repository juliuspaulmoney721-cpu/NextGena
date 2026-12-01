import { useState } from "react";
import { updateProfile } from "@/lib/leeway/api";
import { CURRENCIES } from "@/lib/leeway/logic";
import { useLeeway } from "@/components/leeway-context";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";

export function Onboarding() {
  const { boot, refresh } = useLeeway();
  const [name, setName] = useState(boot?.profile.displayName ?? "");
  const [currency, setCurrency] = useState(boot?.profile.homeCurrency ?? "USD");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    if (!boot) return;
    setPending(true);
    setError(null);
    const result = await updateProfile({
      data: {
        displayName: name,
        homeCurrency: currency,
        tone: boot.profile.tone,
        onboarded: true,
        browserNotify: boot.profile.browserNotify,
      },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await refresh();
  }

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-paper">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 py-8">
        <p className="text-sm font-medium text-clay">Before the first window</p>
        <h1 className="mt-2 font-display text-4xl leading-none text-balance text-ink">
          Where should Leeway count?
        </h1>
        <p className="mt-3 text-base text-stone">
          Your name, and the currency you actually spend. You can change both later.
        </p>
        <div className="mt-8 space-y-6">
          <Field label="Your name">
            <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">Home currency</p>
            <div className="flex flex-wrap gap-2">
              {CURRENCIES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`min-h-11 rounded-full px-4 text-sm ${
                    currency === code ? "bg-ink text-paper" : "bg-card text-ink shadow-border"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
        {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
        <Button full className="mt-8" disabled={pending} onClick={() => void save()}>
          {pending ? "Saving…" : "I'm in"}
        </Button>
      </div>
    </div>
  );
}
