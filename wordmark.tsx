import { cn } from "@/components/ui/button";

export function Mark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("relative grid h-7 w-7 shrink-0 place-items-center rounded-md bg-clay", className)}
    >
      <span className="h-px w-4 bg-clay-ink" />
    </span>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-2xl text-ink">
      <Mark />
      Leeway
    </span>
  );
}
