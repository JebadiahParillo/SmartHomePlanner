import { ArrowRight, Check, Play } from "lucide-react";
import { defaultCatalog } from "@shp/engine";
import { regionScope } from "../lib/regionScope";
import { galleryCards } from "../lib/gallery";
import { exampleSummary, FAQ, TRUST_POINTS, WHAT_YOU_GET, type SavedPlanInfo } from "../lib/landing";

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** The first screen: what the tool does, why to trust it, and one click to start or carry on. */
export function Landing({ saved, onStart, onContinue, onExample, onSample }: { saved: SavedPlanInfo | null; onStart: () => void; onContinue: () => void; onExample: () => void; onSample: (id: string) => void }) {
  const ex = exampleSummary();
  const scope = regionScope(defaultCatalog);
  return (
    <div className="space-y-10 sm:space-y-14" data-testid="landing">
      <section className="space-y-4 pt-2 sm:pt-6">
        <p className="label-mono text-muted">Free · no account</p>
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Plan a smart home where everything works together.</h2>
        <p className="max-w-2xl text-lg text-muted">Pick your rooms and what you want to do. Get a shopping list of devices that should work together, with a map of where they go.</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {saved && (
            <button type="button" onClick={onContinue} className="touch flex items-center gap-2 rounded-[var(--radius)] bg-accent px-5 py-2.5 font-semibold text-accent-foreground shadow hover:opacity-90">
              Continue “{saved.name}” <ArrowRight size={16} />
            </button>
          )}
          <button type="button" onClick={onStart} className={saved ? "btn-soft touch" : "touch flex items-center gap-2 rounded-[var(--radius)] bg-accent px-5 py-2.5 font-semibold text-accent-foreground shadow hover:opacity-90"}>
            {saved ? "Start a new plan" : "Start planning"} {!saved && <ArrowRight size={16} />}
          </button>
        </div>
        {saved && (
          <p className="text-sm text-muted">
            Saved on this device: {saved.rooms} {saved.rooms === 1 ? "room" : "rooms"}, {saved.devices} {saved.devices === 1 ? "device" : "devices"}. A new plan keeps this one.
          </p>
        )}
      </section>

      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how" className="label-mono text-muted">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {WHAT_YOU_GET.map((w, i) => (
            <li key={w.title} className="title-block space-y-1 p-4">
              <span className="label-mono text-accent">Step {i + 1}</span>
              <h3 className="font-semibold">{w.title}</h3>
              <p className="text-sm text-muted">{w.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="example" className="title-block flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1">
          <h2 id="example" className="font-semibold">See a finished plan first</h2>
          <p className="text-sm text-muted">
            An example home with {ex.rooms} rooms and {ex.devices} devices comes to about {money(ex.total)} at example prices. Look around, then make your own.
          </p>
        </div>
        <button type="button" onClick={onExample} className="btn-soft touch">
          <Play size={14} /> Open the example plan
        </button>
      </section>

      <section aria-labelledby="gallery" className="space-y-4" data-testid="gallery">
        <div className="space-y-1">
          <h2 id="gallery" className="label-mono text-muted">Or start from a sample home</h2>
          <p className="text-sm text-muted">Each one opens as your own copy. Change anything you like. Prices are examples.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {galleryCards().map((c) => (
            <li key={c.id} className="title-block flex flex-col gap-3 p-4">
              <div className="space-y-1">
                <h3 className="font-semibold">{c.title}</h3>
                <p className="text-sm text-muted">{c.blurb}</p>
                <p className="label-mono text-muted">
                  {c.rooms} {c.rooms === 1 ? "room" : "rooms"} · {c.devices} {c.devices === 1 ? "device" : "devices"} · about {money(c.total)} · {c.ecosystemName}
                </p>
              </div>
              <button type="button" onClick={() => onSample(c.id)} className="btn-soft touch self-start" aria-label={`Open this home: ${c.title}`}>
                <Play size={14} /> Open this home
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="trust" className="space-y-4">
        <h2 id="trust" className="label-mono text-muted">What you can count on</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {TRUST_POINTS.map((t) => (
            <li key={t.title} className="space-y-1">
              <h3 className="flex items-center gap-2 font-semibold">
                <Check size={16} className="text-accent" strokeWidth={3} /> {t.title}
              </h3>
              <p className="text-sm text-muted">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="regions" className="space-y-2" data-testid="region-scope">
        <h2 id="regions" className="label-mono text-muted">Where it works</h2>
        <p className="font-medium">{scope.headline}</p>
        <p className="text-sm text-muted">{scope.why}</p>
        <p className="text-sm text-muted">Not covered yet: {scope.notYet.map((r) => r.name).join(", ")}.</p>
      </section>

      <section aria-labelledby="faq" className="space-y-3">
        <h2 id="faq" className="label-mono text-muted">Questions</h2>
        <div className="divide-y divide-border rounded-2xl border border-border">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="text-center">
        <button type="button" onClick={saved ? onContinue : onStart} className="touch inline-flex items-center gap-2 rounded-[var(--radius)] bg-accent px-5 py-2.5 font-semibold text-accent-foreground shadow hover:opacity-90">
          {saved ? "Continue my plan" : "Start planning"} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
