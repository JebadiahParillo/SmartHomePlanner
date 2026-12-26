import { Sparkles } from "lucide-react";
import { Collapsible } from "./Collapsible";
import { suggestRoutines, type PlanResult } from "@shp/engine";

/** Starter routines the plan's devices can run, with setup steps for the chosen app. */
export function StarterRoutines({ result, ecosystemName }: { result: PlanResult; ecosystemName: string }) {
  const routines = suggestRoutines(result);
  if (!routines.length) return null;
  return (
    <Collapsible
      title={`Starter routines for ${ecosystemName}`}
      hint={`${routines.length} things to set up once your devices arrive.`}
      icon={<Sparkles size={18} />}
    >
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
    </Collapsible>
  );
}
