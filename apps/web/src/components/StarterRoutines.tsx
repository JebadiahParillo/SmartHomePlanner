import { useState } from "react";
import { Sparkles } from "lucide-react";
import { suggestRoutines, type PlanResult } from "@shp/engine";

/** Starter routines the plan's devices can run, with setup steps for the chosen app. */
export function StarterRoutines({ result, ecosystemName }: { result: PlanResult; ecosystemName: string }) {
  const [open, setOpen] = useState(false);
  const routines = suggestRoutines(result);
  if (!routines.length) return null;
  return (
    <section aria-label="Starter routines" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3 print:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-soft">
          <Sparkles size={16} /> {open ? "Hide starter routines" : "Starter routines"}
        </button>
        {!open && <span className="text-sm text-muted">{routines.length} things to set up once your devices arrive.</span>}
      </div>
      {open && (
        <div className="title-block space-y-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Starter routines for {ecosystemName}</h2>
          <p className="text-sm text-muted">
            Only routines your planned devices can run. The steps are drafts written from how the apps usually work and have not been
            followed in the current version of each app, so menu names may differ.
          </p>
          <ul className="space-y-3">
            {routines.map((r) => (
              <li key={r.id} className="space-y-2 rounded-2xl border border-border bg-surface p-3 text-sm">
                <p className="font-medium">{r.title}</p>
                <p className="text-muted">{r.why}</p>
                <p className="text-muted">Uses: {r.devices.map((d) => `${d.roomName} ${d.deviceName.toLowerCase()}`).join(", ")}</p>
                {r.steps ? (
                  <ol className="list-decimal space-y-0.5 pl-5">
                    {r.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted">We haven&apos;t written steps for {ecosystemName} yet. Look for Routines or Automations in its app.</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
