import { useId, useState, type ReactNode } from "react";
import { BookOpen, X } from "lucide-react";
import { GLOSSARY, segments, type Entry } from "../lib/glossary";

/** One term you can tap (or Tab to and press Enter) to see what it means, in the page beside it. */
export function Term({ entry, children }: { entry: Entry; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="term cursor-help rounded-sm underline decoration-dotted decoration-accent underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {children ?? entry.term}
      </button>
      {open && (
        <span id={id} role="note" className="margin-note margin-note--fyi my-1 block p-3 text-sm font-normal normal-case text-foreground">
          <strong>{entry.term}:</strong> {entry.meaning} <span className="text-muted">Why you care: {entry.why}</span>
        </span>
      )}
    </>
  );
}

/** Text with each jargon term, on its first use, turned into a tap-for-meaning button. */
export function Plain({ children }: { children: string }) {
  return (
    <>
      {segments(children).map((s, i) =>
        s.entry ? (
          <Term key={i} entry={s.entry}>
            {s.text}
          </Term>
        ) : (
          s.text
        ),
      )}
    </>
  );
}

/** The whole glossary on one page. */
export function GlossaryPage({ onClose }: { onClose: () => void }) {
  return (
    <section aria-labelledby="glossary-title" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="glossary-title" className="flex items-center gap-2 text-xl font-semibold">
          <BookOpen size={20} /> Smart home words, in plain English
        </h2>
        <button type="button" onClick={onClose} className="btn-soft touch">
          <X size={14} /> Close
        </button>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {[...GLOSSARY]
          .sort((a, b) => a.term.localeCompare(b.term))
          .map((e) => (
            <div key={e.term} className="title-block p-4">
              <dt className="font-semibold">{e.term}</dt>
              <dd className="mt-1 text-sm">{e.meaning}</dd>
              <dd className="mt-1 text-sm text-muted">Why you care: {e.why}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}
