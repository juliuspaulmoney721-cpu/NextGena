import type { ReactNode } from "react";

export const fieldClass =
  "min-h-11 w-full rounded-xl bg-card px-3 py-2 text-base text-ink shadow-border outline-none";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-sm text-stone">{hint}</span> : null}
    </label>
  );
}
