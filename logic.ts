export const KINDS = ["return", "trial", "booking", "claim", "renewal"] as const;
export type Kind = (typeof KINDS)[number];

export const STATUSES = ["open", "kept", "recovered", "expired"] as const;
export type Status = (typeof STATUSES)[number];

export const PLANS = ["free", "plus", "home"] as const;
export type Plan = (typeof PLANS)[number];

export type Tone = "calm" | "direct";

export const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "NGN",
  "GHS",
  "KES",
  "ZAR",
  "INR",
  "CAD",
  "AUD",
  "AED",
] as const;

export const FREE_OPEN_LIMIT = 6;

export const KIND_META: Record<Kind, { label: string; verb: string; blurb: string }> = {
  return: {
    label: "Return",
    verb: "return this",
    blurb: "Send it back before the window shuts.",
  },
  trial: {
    label: "Trial",
    verb: "cancel this trial",
    blurb: "Stop it before the first real charge.",
  },
  booking: {
    label: "Booking",
    verb: "cancel this booking",
    blurb: "Get out before the fee starts.",
  },
  claim: {
    label: "Claim",
    verb: "open a claim",
    blurb: "Warranty, refund, or insurance while it still counts.",
  },
  renewal: {
    label: "Renewal",
    verb: "renew this",
    blurb: "Passport, cover, or prescription — before the penalty.",
  },
};

export const PLAN_INFO: Record<
  Plan,
  { name: string; price: string; line: string; points: string[] }
> = {
  free: {
    name: "Free",
    price: "$0",
    line: "Enough to stop the next quiet loss.",
    points: ["6 open windows", "2 AI reads a day", "Steps, drafts, and a daily check-in"],
  },
  plus: {
    name: "Plus",
    price: "$4.99 / month",
    line: "For people who shop, trial, and book often.",
    points: [
      "Unlimited windows",
      "AI reads and worth-it notes",
      "Drafts in a calm or direct voice",
    ],
  },
  home: {
    name: "Home",
    price: "$8.99 / month",
    line: "For the household that shares one mental load.",
    points: ["Everything in Plus", "One circle, up to 6 people", "Shared windows, one invite code"],
  },
};

export type Step = { id: string; label: string; done: boolean };

export function isKind(v: string): v is Kind {
  return (KINDS as readonly string[]).includes(v);
}

export function isStatus(v: string): v is Status {
  return (STATUSES as readonly string[]).includes(v);
}

export function isPlan(v: string): v is Plan {
  return (PLANS as readonly string[]).includes(v);
}

export function daysUntil(deadline: string, today: string): number {
  const a = Date.parse(`${deadline.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${today.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / 86_400_000);
}

export function shiftDay(day: string, n: number): string {
  const t = Date.parse(`${day.slice(0, 10)}T00:00:00Z`) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function localToday(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function formatMoney(cents: number | null | undefined, currency: string): string {
  if (cents == null) return "No amount";
  const value = cents / 100;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function closesLabel(days: number): string {
  if (days < 0) return days === -1 ? "Closed yesterday" : `Closed ${Math.abs(days)} days ago`;
  if (days === 0) return "Closes today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function defaultSteps(kind: Kind): Step[] {
  const labels: Record<Kind, string[]> = {
    return: [
      "Find the order number or receipt",
      "Confirm it is still eligible",
      "Start the return",
      "Keep proof of drop-off or pickup",
    ],
    trial: [
      "Open the subscription settings",
      "Cancel before the billing date",
      "Save the cancellation confirmation",
    ],
    booking: ["Open the reservation", "Cancel before the fee applies", "Save the confirmation"],
    claim: [
      "Gather the receipt and serial number",
      "File the claim with the maker or insurer",
      "Save the claim number",
    ],
    renewal: ["Check the expiry and what you need", "Start the renewal", "Save the new date"],
  };
  return labels[kind].map((label, i) => ({ id: `s${i + 1}`, label, done: false }));
}

export function defaultDraft(input: {
  tone: Tone;
  kind: Kind;
  title: string;
  merchant: string;
  deadline: string;
}): string {
  const who = input.merchant.trim() || "there";
  const verb = KIND_META[input.kind].verb;
  if (input.tone === "direct") {
    return `Hello,\n\nI need to ${verb}: ${input.title}. Please treat ${input.deadline} as the deadline and confirm what you need from me.\n\nThank you.`;
  }
  return `Hello ${who},\n\nI hope this is easy to sort. I need to ${verb} — ${input.title}. The date I have is ${input.deadline}. Could you confirm the next step, and what you need from me?\n\nThank you.`;
}

export function quickRead(input: {
  days: number;
  amountCents: number | null;
  kind: Kind;
  stepsDone: number;
  stepsTotal: number;
}): string {
  const undone = Math.max(0, input.stepsTotal - input.stepsDone);
  if (input.days < 0) {
    return "This window has already closed. Mark it expired, or recovered if you finished in time and just didn't log it.";
  }
  if (input.kind === "trial" && input.days <= 2) {
    return "Trials bill quietly. Cancel today if you are not keeping it — this is the expensive kind of forgetfulness.";
  }
  if (input.amountCents != null && input.amountCents >= 5_000 && input.days <= 3) {
    return input.stepsTotal > 0 && undone === 0
      ? "Real money, and the steps are done. Mark it recovered or kept so it leaves the list."
      : "Real money, and not much time. Do the next step now, before this slips.";
  }
  if (input.amountCents != null && input.amountCents < 1_500 && undone >= 3) {
    return "The amount is small and the hassle is not. Keep it, unless the undo is a single tap.";
  }
  if (input.days <= 1) {
    return "It closes today or tomorrow. If you still want to undo it, this is the moment.";
  }
  if (input.stepsTotal > 0 && undone === 0) {
    return "Every step is checked. Mark it recovered or kept so it leaves your morning list.";
  }
  return `${input.days} days left and ${undone} step${undone === 1 ? "" : "s"} open. You don't have to finish it now — just don't let it go quiet.`;
}

export function centsFromMajor(raw: string): number | null {
  const t = raw.trim().replace(/,/g, "");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function majorFromCents(cents: number | null): string {
  if (cents == null) return "";
  const n = cents / 100;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function aiDailyCap(plan: Plan): number {
  return plan === "free" ? 2 : 12;
}
