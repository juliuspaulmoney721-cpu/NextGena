import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...parts: Array<string | false | null | undefined>) {
  return twMerge(clsx(parts));
}

const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-full px-5 text-sm font-medium min-h-11 transition-[transform,box-shadow] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      tone: {
        clay: "bg-clay text-clay-ink",
        ink: "bg-ink text-paper",
        quiet: "bg-card text-ink shadow-border",
        ghost: "bg-transparent text-ink px-3",
      },
      full: { true: "w-full", false: "" },
    },
    defaultVariants: { tone: "clay", full: false },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof styles>;

export function Button({ tone, full, className, type = "button", ...props }: Props) {
  return <button type={type} className={cn(styles({ tone, full }), className)} {...props} />;
}
