import { useEffect, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { CalendarClock, RefreshCw, RotateCcw, ShieldCheck, Timer } from "lucide-react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Wordmark } from "@/components/wordmark";
import { PLAN_INFO, PLANS } from "@/lib/leeway/logic";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { user, isPending } = useCurrentUserState();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (ready && !isPending && user) return <Navigate to="/app" />;
  return <Landing />;
}

const kinds = [
  { icon: RotateCcw, name: "Returns", line: "The parcel you meant to send back." },
  { icon: Timer, name: "Trials", line: "The free month that is about to bill." },
  { icon: CalendarClock, name: "Bookings", line: "The room you can still cancel." },
  { icon: ShieldCheck, name: "Claims", line: "Warranty and refunds while they count." },
  { icon: RefreshCw, name: "Renewals", line: "Passport, cover, prescription." },
];

function Landing() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Wordmark />
        <Link
          to="/login"
          search={{ mode: "in" }}
          className="inline-flex min-h-11 items-center rounded-full bg-card px-4 text-sm font-medium shadow-border"
        >
          Sign in
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 pt-4 pb-14 md:grid-cols-2 md:pt-10">
          <div>
            <p className="text-sm font-semibold tracking-wide text-clay uppercase">Grace periods</p>
            <h1 className="mt-3 font-display text-4xl leading-[1.05] text-balance text-ink md:text-6xl">
              The money you can still get back.
            </h1>
            <p className="mt-4 max-w-md text-base text-stone">
              Leeway watches the short window after a purchase, a trial, a booking, or a renewal —
              then tells you what to do before it becomes permanent.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/login"
                search={{ mode: "join" }}
                className="inline-flex min-h-11 items-center rounded-full bg-clay px-5 text-sm font-medium text-clay-ink"
              >
                Create your account
              </Link>
              <a
                href="#how"
                className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-ink"
              >
                How it works
              </a>
            </div>
          </div>
          <SampleStack />
        </section>

        <section id="how" className="border-t border-line">
          <div className="mx-auto grid max-w-5xl gap-8 px-5 py-14 md:grid-cols-3">
            {[
              ["01", "Say it in a sentence", "Paste the confirmation, or talk the way you would to a friend."],
              ["02", "Leeway reads the window", "Merchant, amount, deadline, the steps, and a message you can send."],
              ["03", "Close it on purpose", "Recovered, kept, or expired. The quiet losses stop being quiet."],
            ].map(([n, title, line]) => (
              <div key={n}>
                <p className="font-display text-2xl text-clay">{n}</p>
                <h2 className="mt-2 font-display text-2xl text-ink">{title}</h2>
                <p className="mt-2 text-sm text-stone">{line}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-14">
          <h2 className="font-display text-3xl text-balance">Five kinds of almost-gone</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {kinds.map((kind) => (
              <div key={kind.name} className="flex gap-3 rounded-card bg-card p-4 shadow-border">
                <kind.icon className="mt-0.5 h-5 w-5 shrink-0 text-clay" strokeWidth={1.75} />
                <div>
                  <h3 className="font-medium">{kind.name}</h3>
                  <p className="text-sm text-stone">{kind.line}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto max-w-5xl px-5 py-14">
            <h2 className="max-w-xl font-display text-3xl text-balance">
              Calendars need the date. Banks need the country. This needs a sentence.
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                ["Splitwise and the rest", "They settle who owes whom. They never notice the return window closing."],
                ["A reminder app", "It pings a date you already knew. It will not draft the cancellation."],
                ["Subscription killers", "Useful in one country, tied to a bank. Useless for a Jumia parcel or a hotel."],
              ].map(([title, line]) => (
                <div key={title} className="rounded-card bg-card p-5 shadow-border">
                  <h3 className="font-medium">{title}</h3>
                  <p className="mt-2 text-sm text-stone">{line}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="plans" className="border-t border-line">
          <div className="mx-auto max-w-5xl px-5 py-14">
            <h2 className="font-display text-3xl">Simple plans</h2>
            <p className="mt-2 max-w-lg text-sm text-stone">
              On the App Store and Google Play, Plus and Home bill through the store. Here you can
              switch plans freely so you can feel the difference — nothing is charged in the browser.
            </p>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {PLANS.map((plan) => {
                const info = PLAN_INFO[plan];
                return (
                  <article
                    key={plan}
                    className={`rounded-card p-5 ${plan === "plus" ? "bg-ink text-paper" : "bg-card text-ink shadow-border"}`}
                  >
                    <h3 className="font-display text-2xl">{info.name}</h3>
                    <p className={`mt-1 text-sm tabular-nums ${plan === "plus" ? "text-paper/80" : "text-stone"}`}>
                      {info.price}
                    </p>
                    <p className="mt-3 text-sm">{info.line}</p>
                    <ul className="mt-4 space-y-2 text-sm">
                      {info.points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-14 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-display text-4xl text-balance">Catch it while you still can.</h2>
              <p className="mt-2 max-w-md text-sm text-stone">
                Same Leeway on iPhone and Android. Create an account, then add it to your home screen.
              </p>
            </div>
            <Link
              to="/login"
              search={{ mode: "join" }}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-clay px-5 text-sm font-medium text-clay-ink"
            >
              Create your account
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

function SampleStack() {
  return (
    <div className="relative">
      <p className="mb-3 text-xs font-semibold tracking-wide text-stone uppercase">An example morning</p>
      <div className="space-y-3">
        <article className="rounded-card bg-card p-4 shadow-border">
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-semibold tracking-wide text-clay uppercase">Return · closes today</p>
            <p className="text-sm tabular-nums text-clay">₦18,400</p>
          </div>
          <h2 className="mt-2 font-display text-3xl leading-none">Kettle, still sealed</h2>
          <p className="mt-2 text-sm text-stone">Jumia · 1 of 4 steps done</p>
        </article>
        <article className="rounded-card bg-card p-4 shadow-border">
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-semibold tracking-wide text-stone uppercase">Trial · 4 days left</p>
            <p className="text-sm tabular-nums">₦2,500</p>
          </div>
          <h2 className="mt-2 font-display text-2xl leading-none">Showmax</h2>
          <p className="mt-2 text-sm text-stone">Cancel before Monday or it bills.</p>
        </article>
      </div>
    </div>
  );
}
