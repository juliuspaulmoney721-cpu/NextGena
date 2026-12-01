import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { createLeeway, parseCapture, type ParsedWindow } from "@/lib/leeway/api";
import {
  CURRENCIES,
  KIND_META,
  KINDS,
  centsFromMajor,
  defaultSteps,
  localToday,
  shiftDay,
  type Kind,
} from "@/lib/leeway/logic";
import { useLeeway } from "@/components/leeway-context";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";

const SAMPLES = [
  "Bought a kettle on Jumia yesterday. 7-day return. ₦18,400.",
  "Showmax trial started Monday. It bills ₦2,500 next week if I don't cancel.",
  "Hotel in Accra, free cancellation until Friday.",
  "Samsung phone bought 2 March. One-year warranty if it fails.",
];

type Draft = {
  title: string;
  merchant: string;
  kind: Kind;
  amount: string;
  currency: string;
  deadline: string;
  notes: string;
  steps: string;
  draft: string;
  share: boolean;
  sourceText: string;
};

function blank(currency: string, share: boolean): Draft {
  const today = localToday();
  return {
    title: "",
    merchant: "",
    kind: "return",
    amount: "",
    currency,
    deadline: shiftDay(today, 14),
    notes: "",
    steps: defaultSteps("return")
      .map((step) => step.label)
      .join("\n"),
    draft: "",
    share,
    sourceText: "",
  };
}

function fromParsed(parsed: ParsedWindow, share: boolean, source: string): Draft {
  return {
    title: parsed.title,
    merchant: parsed.merchant,
    kind: parsed.kind,
    amount: parsed.amount,
    currency: parsed.currency,
    deadline: parsed.deadline,
    notes: parsed.notes,
    steps: parsed.steps.join("\n"),
    draft: parsed.draft,
    share,
    sourceText: source,
  };
}

export function WindowForm() {
  const { boot, refresh } = useLeeway();
  const navigate = useNavigate();
  const currency = boot?.profile.homeCurrency ?? "USD";
  const inCircle = Boolean(boot?.circle);
  const [mode, setMode] = useState<"sentence" | "hand">("sentence");
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function edit(partial: Partial<Draft>) {
    setDraft((current) => (current ? { ...current, ...partial } : current));
  }

  async function readNote() {
    setPending(true);
    setError(null);
    const result = await parseCapture({ data: { text: note, today: localToday() } });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDraft(fromParsed(result.window, inCircle, note));
  }

  async function save() {
    if (!draft) return;
    const amountCents = centsFromMajor(draft.amount);
    if (draft.amount.trim() && amountCents == null) {
      setError("Amount should be a number, or left blank.");
      return;
    }
    setPending(true);
    setError(null);
    const steps = draft.steps
      .split("\n")
      .map((label) => label.trim())
      .filter(Boolean)
      .map((label, index) => ({ id: `s${index + 1}`, label, done: false }));
    const result = await createLeeway({
      data: {
        title: draft.title,
        merchant: draft.merchant,
        kind: draft.kind,
        amountCents,
        currency: draft.currency,
        deadline: draft.deadline,
        notes: draft.notes,
        steps,
        draft: draft.draft,
        share: draft.share && inCircle,
        sourceText: draft.sourceText,
      },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await refresh();
    await navigate({ to: "/app/windows/$id", params: { id: result.id } });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 rounded-full bg-ink/5 p-1">
        {(
          [
            ["sentence", "In a sentence"],
            ["hand", "By hand"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMode(id);
              setError(null);
              if (id === "hand" && !draft) setDraft(blank(currency, inCircle));
            }}
            className={`min-h-11 rounded-full text-sm font-medium ${
              mode === id ? "bg-card text-ink shadow-border" : "text-stone"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "sentence" && !draft ? (
        <div className="space-y-4">
          <Field label="Paste a confirmation, or just say it" hint="Leeway reads the merchant, the money, and the date.">
            <textarea
              className={`${fieldClass} min-h-36`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="I ordered sneakers on Friday. Return window is 30 days. $86."
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setNote(sample)}
                className="rounded-full bg-card px-3 py-2 text-left text-sm text-stone shadow-border"
              >
                {sample}
              </button>
            ))}
          </div>
          <Button full disabled={pending || note.trim().length < 8} onClick={() => void readNote()}>
            {pending ? "Reading…" : "Read this"}
          </Button>
        </div>
      ) : null}

      {draft && (mode === "hand" || draft.title || mode === "sentence") ? (
        <Editor
          draft={draft}
          inCircle={inCircle}
          pending={pending}
          onChange={edit}
          onKind={(kind) => {
            edit({
              kind,
              steps: draft.steps.trim()
                ? draft.steps
                : defaultSteps(kind)
                    .map((step) => step.label)
                    .join("\n"),
            });
          }}
          onSave={() => void save()}
          onBack={
            mode === "sentence"
              ? () => {
                  setDraft(null);
                  setError(null);
                }
              : undefined
          }
        />
      ) : null}

      {error ? <p className="text-sm text-clay">{error}</p> : null}
    </div>
  );
}

function Editor({
  draft,
  inCircle,
  pending,
  onChange,
  onKind,
  onSave,
  onBack,
}: {
  draft: Draft;
  inCircle: boolean;
  pending: boolean;
  onChange: (partial: Partial<Draft>) => void;
  onKind: (kind: Kind) => void;
  onSave: () => void;
  onBack?: () => void;
}) {
  return (
    <div className="space-y-4">
      {onBack ? (
        <button type="button" onClick={onBack} className="text-sm text-stone">
          Edit the sentence
        </button>
      ) : null}
      <Field label="Name">
        <input className={fieldClass} value={draft.title} onChange={(e) => onChange({ title: e.target.value })} />
      </Field>
      <Field label="Merchant">
        <input
          className={fieldClass}
          value={draft.merchant}
          onChange={(e) => onChange({ merchant: e.target.value })}
          placeholder="Jumia, Showmax, the hotel…"
        />
      </Field>
      <div>
        <p className="mb-2 text-sm font-medium">Kind of window</p>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => onKind(kind)}
              className={`min-h-11 rounded-full px-4 text-sm ${
                draft.kind === kind ? "bg-ink text-paper" : "bg-card text-ink shadow-border"
              }`}
            >
              {KIND_META[kind].label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount">
          <input
            inputMode="decimal"
            className={`${fieldClass} tabular-nums`}
            value={draft.amount}
            onChange={(e) => onChange({ amount: e.target.value })}
            placeholder="0"
          />
        </Field>
        <Field label="Currency">
          <select
            className={fieldClass}
            value={draft.currency}
            onChange={(e) => onChange({ currency: e.target.value })}
          >
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Closes">
        <input
          type="date"
          className={`${fieldClass} tabular-nums`}
          value={draft.deadline}
          onChange={(e) => onChange({ deadline: e.target.value })}
        />
      </Field>
      <Field label="Notes">
        <textarea
          className={`${fieldClass} min-h-20`}
          value={draft.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
        />
      </Field>
      <Field label="Steps" hint="One step per line.">
        <textarea
          className={`${fieldClass} min-h-28`}
          value={draft.steps}
          onChange={(e) => onChange({ steps: e.target.value })}
        />
      </Field>
      <Field label="Message you can send">
        <textarea
          className={`${fieldClass} min-h-32`}
          value={draft.draft}
          onChange={(e) => onChange({ draft: e.target.value })}
        />
      </Field>
      {inCircle ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={draft.share}
            onChange={(e) => onChange({ share: e.target.checked })}
            className="h-5 w-5 accent-clay"
          />
          Share with your circle
        </label>
      ) : null}
      <Button full disabled={pending} onClick={onSave}>
        {pending ? "Saving…" : "Save window"}
      </Button>
    </div>
  );
}
