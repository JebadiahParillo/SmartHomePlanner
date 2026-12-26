import { ArrowRight, Check, Play } from "lucide-react";
import { defaultCatalog } from "@shp/engine";
import { regionScope } from "../lib/regionScope";
import { galleryCards } from "../lib/gallery";
import { exampleSummary, landingLists, type SavedPlanInfo } from "../lib/landing";
import { useI18n } from "./I18n";

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** The first screen: what the tool does, why to trust it, and one click to start or carry on. */
export function Landing({ saved, onStart, onContinue, onExample, onSample }: { saved: SavedPlanInfo | null; onStart: () => void; onContinue: () => void; onExample: () => void; onSample: (id: string) => void }) {
  const { t, word, locale } = useI18n();
  const { what, trust, faq } = landingLists(locale);
  const ex = exampleSummary();
  const scope = regionScope(defaultCatalog);
  return (
    <div className="space-y-10 sm:space-y-14" data-testid="landing">
      <section className="space-y-4 pt-2 sm:pt-6">
        <p className="label-mono text-muted">{t("hero.badge")}</p>
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">{t("hero.title")}</h2>
        <p className="max-w-2xl text-lg text-muted">{t("hero.lead")}</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {saved && (
            <button type="button" onClick={onContinue} className="touch flex items-center gap-2 rounded-[var(--radius)] bg-accent px-5 py-2.5 font-semibold text-accent-foreground shadow hover:opacity-90">
              {t("hero.continue", { name: saved.name })} <ArrowRight size={16} />
            </button>
          )}
          <button type="button" onClick={onStart} className={saved ? "btn-soft touch" : "touch flex items-center gap-2 rounded-[var(--radius)] bg-accent px-5 py-2.5 font-semibold text-accent-foreground shadow hover:opacity-90"}>
            {saved ? t("hero.startNew") : t("hero.start")} {!saved && <ArrowRight size={16} />}
          </button>
        </div>
        {saved && (
          <p className="text-sm text-muted">
            {t("hero.saved", { rooms: saved.rooms, roomWord: word("room", saved.rooms), devices: saved.devices, deviceWord: word("device", saved.devices) })}
          </p>
        )}
      </section>

      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how" className="label-mono text-muted">{t("how.title")}</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {what.map((w, i) => (
            <li key={w.title} className="title-block space-y-1 p-4">
              <span className="label-mono text-accent">{t("how.step", { n: i + 1 })}</span>
              <h3 className="font-semibold">{w.title}</h3>
              <p className="text-sm text-muted">{w.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="example" className="title-block flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1">
          <h2 id="example" className="font-semibold">{t("example.title")}</h2>
          <p className="text-sm text-muted">
            {t("example.body", { rooms: ex.rooms, devices: ex.devices, total: money(ex.total) })}
          </p>
        </div>
        <button type="button" onClick={onExample} className="btn-soft touch">
          <Play size={14} /> {t("example.open")}
        </button>
      </section>

      <section aria-labelledby="gallery" className="space-y-4" data-testid="gallery">
        <div className="space-y-1">
          <h2 id="gallery" className="label-mono text-muted">{t("gallery.title")}</h2>
          <p className="text-sm text-muted">{t("gallery.lead")}</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {galleryCards().map((c) => (
            <li key={c.id} className="title-block flex flex-col gap-3 p-4">
              <div className="space-y-1">
                <h3 className="font-semibold">{c.title}</h3>
                <p className="text-sm text-muted">{c.blurb}</p>
                <p className="label-mono text-muted">
                  {t("gallery.meta", { rooms: c.rooms, roomWord: word("room", c.rooms), devices: c.devices, deviceWord: word("device", c.devices), total: money(c.total), ecosystem: c.ecosystemName })}
                </p>
              </div>
              <button type="button" onClick={() => onSample(c.id)} className="btn-soft touch self-start" aria-label={t("gallery.openAria", { title: c.title })}>
                <Play size={14} /> {t("gallery.open")}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="trust" className="space-y-4">
        <h2 id="trust" className="label-mono text-muted">{t("trust.title")}</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {trust.map((t) => (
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
        <h2 id="regions" className="label-mono text-muted">{t("region.title")}</h2>
        <p className="font-medium">{scope.headline}</p>
        <p className="text-sm text-muted">{scope.why}</p>
        <p className="text-sm text-muted">{t("region.notYet", { list: scope.notYet.map((r) => r.name).join(", ") })}</p>
      </section>

      <section aria-labelledby="faq" className="space-y-3">
        <h2 id="faq" className="label-mono text-muted">{t("faq.title")}</h2>
        <div className="divide-y divide-border rounded-2xl border border-border">
          {faq.map((f) => (
            <details key={f.q} className="group p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="text-center">
        <button type="button" onClick={saved ? onContinue : onStart} className="touch inline-flex items-center gap-2 rounded-[var(--radius)] bg-accent px-5 py-2.5 font-semibold text-accent-foreground shadow hover:opacity-90">
          {saved ? t("hero.continueMy") : t("hero.start")} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
