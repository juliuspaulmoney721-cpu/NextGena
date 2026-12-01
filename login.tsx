import { useEffect, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { authClient, GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { BootSkeleton } from "@/components/boot";
import { Wordmark } from "@/components/wordmark";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: search.mode === "join" ? ("join" as const) : ("in" as const),
  }),
  component: LoginPage,
});

function LoginPage() {
  const { mode } = Route.useSearch();
  const { user, isPending } = useCurrentUserState();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready || isPending) return <BootSkeleton label="Opening the door…" />;
  if (user) return <Navigate to="/app" />;
  return <Login mode={mode} />;
}

function Login({ mode }: { mode: "join" | "in" }) {
  const [joining, setJoining] = useState(mode === "join");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [social, setSocial] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!email.includes("@") || password.length < 8) {
      setError("Use a real email and a password of at least 8 characters.");
      return;
    }
    if (joining && name.trim().length < 2) {
      setError("Add the name people know you by.");
      return;
    }
    setPending(true);
    const result = joining
      ? await authClient.signUp.email({
          email: email.trim(),
          password,
          name: name.trim(),
          callbackURL: "/app",
        })
      : await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: "/app",
        });
    if (result.error) {
      setPending(false);
      setError(result.error.message || "That didn't work. Try again.");
      return;
    }
    const token = result.data && "token" in result.data ? result.data.token : null;
    if (typeof token === "string" && token) {
      try {
        sessionStorage.setItem("grok-auth.bearer-token", token);
      } catch {
        /* session cookie still covers a normal browser */
      }
    }
    window.location.href = "/app";
  }

  return (
    <main className="min-h-dvh bg-paper text-ink">
      <div className="mx-auto grid min-h-dvh w-full max-w-5xl md:grid-cols-2">
        <section className="flex flex-col justify-between px-5 py-6 md:py-10">
          <Link to="/">
            <Wordmark />
          </Link>
          <div className="py-10">
            <h1 className="font-display text-4xl leading-none text-balance md:text-5xl">
              {joining ? "Start with the windows still open." : "Welcome back."}
            </h1>
            <p className="mt-3 max-w-sm text-sm text-stone">
              An account keeps your deadlines, drafts, and circle on every phone you use.
            </p>
          </div>
          <p className="hidden text-sm text-stone md:block">iPhone and Android, from this same account.</p>
        </section>

        <section className="px-5 pb-12 md:grid md:place-items-center md:py-10">
          <div className="w-full max-w-sm space-y-4">
            <div className="space-y-2">
              {GROK_PROVIDERS.map((provider) => (
                <Button
                  key={provider.providerId}
                  tone="quiet"
                  full
                  disabled={social !== null}
                  onClick={() => {
                    setSocial(provider.providerId);
                    void signIn(provider.providerId, { callbackURL: "/app" }).catch((err: unknown) => {
                      setSocial(null);
                      setError(err instanceof Error ? err.message : "Sign-in failed");
                    });
                  }}
                >
                  {social === provider.providerId ? "Opening…" : `Continue with ${provider.label}`}
                </Button>
              ))}
            </div>
            <p className="text-center text-xs tracking-wide text-stone uppercase">or email</p>
            <div className="space-y-3">
              {joining ? (
                <Field label="Name">
                  <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </Field>
              ) : null}
              <Field label="Email">
                <input
                  className={fieldClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  inputMode="email"
                />
              </Field>
              <Field label="Password" hint="At least 8 characters.">
                <input
                  type="password"
                  className={fieldClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={joining ? "new-password" : "current-password"}
                />
              </Field>
            </div>
            {error ? <p className="text-sm text-clay">{error}</p> : null}
            <Button full disabled={pending} onClick={() => void submit()}>
              {pending ? "One moment…" : joining ? "Create account" : "Sign in"}
            </Button>
            <button
              type="button"
              className="min-h-11 w-full text-sm text-stone"
              onClick={() => {
                setJoining((v) => !v);
                setError(null);
              }}
            >
              {joining ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
