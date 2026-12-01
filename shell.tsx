import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, House, Layers, Plus, Sun, UserRound } from "lucide-react";
import { useLeeway } from "@/components/leeway-context";
import { cn } from "@/components/ui/button";

const tabs = [
  { to: "/app", label: "Today", icon: Sun, exact: true },
  { to: "/app/windows", label: "Windows", icon: Layers, exact: false },
  { to: "/app/add", label: "Add", icon: Plus, exact: true },
  { to: "/app/people", label: "Circle", icon: House, exact: true },
  { to: "/app/you", label: "You", icon: UserRound, exact: true },
] as const;

export function BottomNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-end justify-between px-1 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
        {tabs.map((tab) => {
          const on = tab.exact ? path === tab.to : path === tab.to || path.startsWith(`${tab.to}/`);
          const Icon = tab.icon;
          const add = tab.to === "/app/add";
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                "flex min-h-12 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs",
                on ? "text-ink" : "text-stone",
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-8 place-items-center rounded-full",
                  add && "h-11 w-11 -mt-4 bg-clay text-clay-ink",
                  on && !add && "bg-ink/5",
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className={add ? "font-medium text-ink" : ""}>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function TopBar({ title, back }: { title: string; back?: boolean }) {
  const { boot } = useLeeway();
  const unread = boot?.unread ?? 0;
  return (
    <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-2">
      <div className="min-w-0">
        {back ? (
          <Link to="/app/windows" className="text-sm text-stone">
            Windows
          </Link>
        ) : null}
        <h1 className="truncate font-display text-3xl leading-none text-ink">{title}</h1>
      </div>
      <Link
        to="/app/alerts"
        aria-label={unread ? `${unread} unread alerts` : "Alerts"}
        className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card shadow-border"
      >
        <Bell className="h-5 w-5" strokeWidth={1.75} />
        {unread > 0 ? (
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-clay" />
        ) : null}
      </Link>
    </header>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col px-5 pb-28">{children}</div>;
}
