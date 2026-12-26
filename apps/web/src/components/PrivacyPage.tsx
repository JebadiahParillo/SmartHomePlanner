import { ShieldCheck, X } from "lucide-react";
import { PRIVACY_PAGE } from "../lib/privacy";

/** What the site does with your plan, in plain words. The text lives in lib/privacy.ts, beside the checks that guard it. */
export function PrivacyPage({ onClose }: { onClose: () => void }) {
  const p = PRIVACY_PAGE;
  return (
    <section aria-labelledby="privacy-title" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="privacy-title" className="flex items-center gap-2 text-xl font-semibold">
          <ShieldCheck size={20} /> {p.title}
        </h2>
        <button type="button" onClick={onClose} className="btn-soft touch">
          <X size={14} /> Close
        </button>
      </div>
      <p>{p.intro}</p>
      <ul className="space-y-3">
        {p.promises.map((x) => (
          <li key={x.say} className="rounded-2xl border border-border p-3">
            <p className="font-semibold">{x.say}</p>
            <p className="text-sm text-muted">{x.because}</p>
          </li>
        ))}
      </ul>
      <h3 className="font-semibold">What we can't promise</h3>
      <ul className="list-disc space-y-2 pl-5 text-sm">
        {p.limits.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="margin-note margin-note--fyi p-3 text-sm">{p.check}</p>
    </section>
  );
}
