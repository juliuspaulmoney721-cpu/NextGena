import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { bootstrap, type Boot } from "@/lib/leeway/api";
import { localToday } from "@/lib/leeway/logic";

type State = {
  boot: Boot | null;
  loading: boolean;
  error: string | null;
  today: string;
  refresh: () => Promise<void>;
};

const Ctx = createContext<State | null>(null);

export function LeewayProvider({ children }: { children: ReactNode }) {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = localToday();

  const refresh = useCallback(async () => {
    try {
      const data = await bootstrap({ data: { today: localToday() } });
      setBoot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load Leeway");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!boot?.profile.browserNotify || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(sessionStorage.getItem("leeway-notified") || "[]") as string[];
    } catch {
      seen = [];
    }
    const known = new Set(seen);
    for (const alert of boot.alerts) {
      if (alert.read || known.has(alert.id)) continue;
      try {
        new Notification(alert.title, { body: alert.body });
      } catch {
        /* the browser can refuse without a gesture */
      }
      known.add(alert.id);
    }
    sessionStorage.setItem("leeway-notified", JSON.stringify([...known].slice(-80)));
  }, [boot]);

  const value = useMemo(
    () => ({ boot, loading, error, today, refresh }),
    [boot, loading, error, today, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLeeway() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Leeway is not ready");
  return ctx;
}
