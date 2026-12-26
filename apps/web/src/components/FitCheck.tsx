import { useMemo, useState } from "react";
import { FitDiagram } from "./FitDiagram";
import { fitChecks, type FitCheck as Check, type PlanResult } from "@shp/engine";

const STATUS_LABEL = { ask: "Not answered", ok: "Fits", warn: "Check first", stop: "Stop: ask a professional" } as const;

function basisLabel(c: Check): string {
  if (c.basis === "maker" && c.source && c.checked) return `Maker's page, checked ${c.checked}`;
  return "Not checked with the maker: general guidance, so confirm on the maker's page for your exact model";
}

/** Fit questions for thermostats, locks and video doorbells. Shown only when the plan has one. Answers stay on this page. */
export function FitCheck({ result }: { result: PlanResult }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const checks = useMemo(() => fitChecks(result, answers), [result, answers]);
  if (!checks.length) return null;
  const stops = checks.filter((c) => c.status === "stop").length;
  const open = checks.filter((c) => c.status === "ask").length;
  return (
    <details className="space-y-3 print:hidden" data-testid="fit-check" open={stops > 0 || undefined}>
      <summary className="cursor-pointer text-lg font-semibold">
        Will it fit your home?
        <span className="ml-2 text-sm font-normal text-muted">
          {stops ? "stop: ask a professional" : open ? `${open} question${open === 1 ? "" : "s"} to answer before buying` : "answered"}
        </span>
      </summary>
      <p className="text-sm text-muted">
        Thermostats, door locks and video doorbells depend on what is already in your walls and doors. Answers stay on this page and are not saved or shared. Picking "Not sure" always gives the safer advice.
      </p>
      {checks.map((c) => (
        <fieldset key={c.id} className={`space-y-2 p-3 ${c.status === "stop" ? "margin-note" : "margin-note margin-note--fyi"}`} data-testid={`fit-${c.id}`}>
          <legend className="px-1 font-medium">{c.question}</legend>
          <p className="text-xs text-muted">For: {c.affects.join("; ")}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {c.options.map((o) => (
              <label key={o.id} className="flex items-center gap-1">
                <input type="radio" name={c.id} checked={c.answer === o.id} onChange={() => setAnswers((a) => ({ ...a, [c.id]: o.id }))} /> {o.label}
              </label>
            ))}
          </div>
          <p className="text-sm" role="status">
            <strong>{STATUS_LABEL[c.status]}.</strong> {c.message}
          </p>
          {c.alternatives.length > 0 && <p className="text-sm">No-wiring options in the catalog: {c.alternatives.join(", ")}.</p>}
          <details>
            <summary className="cursor-pointer text-sm text-accent">How to check</summary>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {c.howToCheck.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <FitDiagram id={c.id} />
          </details>
          <p className="text-xs text-muted">{basisLabel(c)}</p>
        </fieldset>
      ))}
    </details>
  );
}
