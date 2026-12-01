import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { markAlertsRead } from "@/lib/leeway/api";
import { useLeeway } from "@/components/leeway-context";
import { Screen, TopBar } from "@/components/shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/app/alerts")({
  component: Alerts,
});

function Alerts() {
  const { boot, loading, refresh } = useLeeway();
  const [pending, setPending] = useState(false);

  return (
    <>
      <TopBar title="Alerts" />
      <Screen>
        <p className="text-sm text-stone">
          Leeway only speaks when a window is inside a week, closes tomorrow, or has already passed.
        </p>
        {loading || !boot ? (
          <p className="mt-6 text-sm text-stone">Loading alerts…</p>
        ) : boot.alerts.length === 0 ? (
          <div className="mt-6 rounded-card bg-card p-5 shadow-border">
            <h2 className="font-display text-3xl leading-none">Quiet, for now.</h2>
            <p className="mt-3 text-sm text-stone">Add a window and this list fills itself as the date gets close.</p>
          </div>
        ) : (
          <>
            <Button
              tone="quiet"
              className="mt-4"
              disabled={pending || boot.unread === 0}
              onClick={() => {
                setPending(true);
                void markAlertsRead({ data: {} })
                  .then(() => refresh())
                  .finally(() => setPending(false));
              }}
            >
              Mark all read
            </Button>
            <ul className="mt-4 space-y-3">
              {boot.alerts.map((alert) => {
                const body = (
                  <>
                    <p className="text-sm font-medium">{alert.title}</p>
                    <p className="mt-1 text-sm text-stone">{alert.body}</p>
                  </>
                );
                return (
                  <li key={alert.id} className={`rounded-card bg-card p-4 shadow-border ${alert.read ? "opacity-70" : ""}`}>
                    {alert.leewayId ? (
                      <Link to="/app/windows/$id" params={{ id: alert.leewayId }} className="block">
                        {body}
                      </Link>
                    ) : (
                      body
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Screen>
    </>
  );
}
