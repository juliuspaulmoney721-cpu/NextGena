import { useEffect, useState } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { BootSkeleton } from "@/components/boot";
import { LeewayProvider, useLeeway } from "@/components/leeway-context";
import { Onboarding } from "@/components/onboarding";
import { BottomNav } from "@/components/shell";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, isPending } = useCurrentUserState();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready || isPending) return <BootSkeleton />;
  if (!user) return <RedirectToSignIn />;
  return (
    <LeewayProvider>
      <div className="min-h-dvh bg-paper text-ink">
        <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
          <Outlet />
          <BottomNav />
          <GateOnboarding />
        </div>
      </div>
    </LeewayProvider>
  );
}

function GateOnboarding() {
  const { boot, loading } = useLeeway();
  if (loading || !boot || boot.profile.onboarded) return null;
  return <Onboarding />;
}
