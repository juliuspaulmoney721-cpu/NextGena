import { createFileRoute, Link } from "@tanstack/react-router";
import { WindowForm } from "@/components/window-form";
import { Screen, TopBar } from "@/components/shell";
import { useLeeway } from "@/components/leeway-context";
import { FREE_OPEN_LIMIT } from "@/lib/leeway/logic";

export const Route = createFileRoute("/app/add")({
  component: Add,
});

function Add() {
  const { boot } = useLeeway();
  const open = boot?.leeways.filter((item) => item.status === "open" && item.mine).length ?? 0;
  const capped = boot?.profile.plan === "free" && !boot.circle && open >= FREE_OPEN_LIMIT;
  return (
    <>
      <TopBar title="Add" />
      <Screen>
        <p className="mb-5 text-sm text-stone">
          A window is a decision that is not final yet. Returns, trials, bookings, claims, renewals.
        </p>
        {capped ? (
          <div className="rounded-card bg-card p-5 shadow-border">
            <h2 className="font-display text-3xl leading-none">Six open windows.</h2>
            <p className="mt-3 text-sm text-stone">
              Free stops here so the list stays honest. Close one, or move to Plus for unlimited.
            </p>
            <Link to="/app/you" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-clay">
              See plans
            </Link>
          </div>
        ) : (
          <WindowForm />
        )}
      </Screen>
    </>
  );
}
