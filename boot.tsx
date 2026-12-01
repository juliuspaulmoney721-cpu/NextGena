export function BootSkeleton({ label = "Checking the windows…" }: { label?: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-6 text-ink">
      <div className="text-center">
        <p className="font-display text-4xl">Leeway</p>
        <p className="mt-2 text-sm text-stone">{label}</p>
      </div>
    </main>
  );
}
