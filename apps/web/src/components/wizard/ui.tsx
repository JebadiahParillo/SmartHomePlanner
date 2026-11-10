import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Check, Minus, Plus } from "lucide-react";

/** A big tappable card used instead of dropdowns and radio buttons. */
export function ChoiceCard({
  selected,
  onSelect,
  icon,
  title,
  blurb,
  multi,
  badge,
  className = "",
}: {
  selected: boolean;
  onSelect: () => void;
  icon?: ReactNode;
  title: string;
  blurb?: string;
  /** Checkbox style (several can be picked) instead of radio style. */
  multi?: boolean;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      whileTap={{ scale: 0.98 }}
      onClick={onSelect}
      className={`relative flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
        selected ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-accent/50"
      } ${className}`}
    >
      {icon && (
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-accent text-accent-foreground" : "bg-surface-secondary text-foreground"}`}
          aria-hidden
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-semibold">
          {title}
          {badge}
        </span>
        {blurb && <span className="mt-0.5 block text-sm text-muted">{blurb}</span>}
      </span>
      <span
        aria-hidden
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center border-2 ${multi ? "rounded-md" : "rounded-full"} ${
          selected ? "border-accent bg-accent text-accent-foreground" : "border-border"
        }`}
      >
        {selected && <Check size={14} strokeWidth={3} />}
      </span>
    </motion.button>
  );
}

/** Large − n + control, easy to hit on a phone. */
export function CountPicker({ value, onChange, label, max = 20 }: { value: number; onChange: (n: number) => void; label: string; max?: number }) {
  return (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`Fewer: ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="flex size-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-accent disabled:opacity-30"
      >
        <Minus size={16} />
      </button>
      <span aria-live="polite" className={`w-8 text-center text-lg font-semibold tabular-nums ${value ? "" : "text-muted"}`}>
        {value}
      </span>
      <button
        type="button"
        aria-label={`More: ${label}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground transition hover:opacity-90 disabled:opacity-30"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

export function Question({ n, title, help, children }: { n?: number; title: string; help?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          {n !== undefined && (
            <span className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-sm text-accent">{n}</span>
          )}
          {title}
        </h2>
        {help && <p className="mt-1 text-sm text-muted">{help}</p>}
      </div>
      {children}
    </section>
  );
}

/** Segmented control: two or three plain-language options side by side. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | undefined;
  options: Array<{ id: T; label: string }>;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-full border border-border bg-surface-secondary p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            value === o.id ? "bg-accent text-accent-foreground shadow" : "text-muted hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
