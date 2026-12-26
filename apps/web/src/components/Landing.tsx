import { ArrowRight, Check, Home, ListChecks, Map as MapIcon, Play, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { defaultCatalog } from "@shp/engine";
import { regionScope } from "../lib/regionScope";
import { galleryCards } from "../lib/gallery";
import { exampleSummary, landingLists, type SavedPlanInfo } from "../lib/landing";
import { HeroScene } from "./HeroScene";
import { useI18n } from "./I18n";

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const STEP_ICONS: LucideIcon[] = [Home, ListChecks, MapIcon];
const PRIMARY = "btn-glow touch inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold";

/** A section that rises into place the first time it scrolls into view (held still under reduced motion). */
function Reveal({ children, className, testId, labelledBy }: { children: ReactNode; className?: string; testId?: string; labelledBy?: string }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      className={className}
      aria-labelledby={labelledBy}
      data-testid={testId}
    >
      {children}
    </motion.section>
  );
}

/** The first screen: what the tool does, why to trust it, and one click to start or carry on. */
export function Landing({ saved, onStart, onContinue, onExample, onSample }: { saved: SavedPlanInfo | null; onStart: () => void; onContinue: () => void; onExample: () => void; onSample: (id: string) => void }) {
  const { t, word, locale } = useI18n();
  const { what, trust, faq } = landingLists(locale);
  const ex = exampleSummary();
  const scope = regionScope(defaultCatalog);
  return (
    <div className="space-y-14 sm:space-y-20" data-testid="landing">
      <section className="grid items-center gap-8 pt-2 sm:pt-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5">
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="title-block label-mono inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-accent">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="pulse-ring absolute inset-0 rounded-full bg-accent" />
              <span className="relative size-2 rounded-full bg-accent" />
            </span>
            {t("hero.badge")}
          </motion.p>
          <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.6 }} className="max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            {t("hero.titleLead")} <span className="text-brand">{t("hero.titleBrand")}</span>
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.6 }} className="max-w-xl text-lg text-muted">
            {t("hero.lead")}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.6 }} className="flex flex-wrap items-center gap-3 pt-1">
            {saved && (
              <button type="button" onClick={onContinue} className={PRIMARY}>
                {t("hero.continue", { name: saved.name })} <ArrowRight size={16} />
              </button>
            )}
            <button type="button" onClick={onStart} className={saved ? "btn-soft touch" : PRIMARY}>
              {saved ? t("hero.startNew") : t("hero.start")} {!saved && <ArrowRight size={16} />}
            </button>
          </motion.div>
          {saved && (
            <p className="text-sm text-muted">
              {t("hero.saved", { rooms: saved.rooms, roomWord: word("room", saved.rooms), devices: saved.devices, deviceWord: word("device", saved.devices) })}
            </p>
          )}
        </div>
        <HeroScene />
      </section>

      <Reveal labelledBy="how" className="space-y-4">
        <h2 id="how" className="label-mono text-muted">{t("how.title")}</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {what.map((w, i) => {
            const Icon = STEP_ICONS[i] ?? Home;
            return (
              <li key={w.title} className="title-block lift space-y-2 p-5">
                <span className="flex items-center gap-3">
                  <span className="btn-glow flex size-10 items-center justify-center rounded-xl" aria-hidden="true">
                    <Icon size={18} strokeWidth={2.4} />
                  </span>
                  <span className="label-mono text-accent">{t("how.step", { n: i + 1 })}</span>
                </span>
                <h3 className="font-semibold">{w.title}</h3>
                <p className="text-sm text-muted">{w.body}</p>
              </li>
            );
          })}
        </ol>
      </Reveal>

      <Reveal labelledBy="example" className="title-block lift flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="space-y-1">
          <h2 id="example" className="font-semibold">{t("example.title")}</h2>
          <p className="text-sm text-muted">
            {t("example.body", { rooms: ex.rooms, devices: ex.devices, total: money(ex.total) })}
          </p>
        </div>
        <button type="button" onClick={onExample} className="btn-soft touch">
          <Play size={14} /> {t("example.open")}
        </button>
      </Reveal>

      <Reveal labelledBy="gallery" className="space-y-4" testId="gallery">
        <div className="space-y-1">
          <h2 id="gallery" className="label-mono text-muted">{t("gallery.title")}</h2>
          <p className="text-sm text-muted">{t("gallery.lead")}</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {galleryCards().map((c) => (
            <li key={c.id} className="title-block lift flex flex-col gap-3 p-5">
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
      </Reveal>

      <Reveal labelledBy="trust" className="space-y-4">
        <h2 id="trust" className="label-mono text-muted">{t("trust.title")}</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {trust.map((t) => (
            <li key={t.title} className="title-block space-y-1 p-5">
              <h3 className="flex items-center gap-2 font-semibold">
                <Check size={16} className="text-accent" strokeWidth={3} /> {t.title}
              </h3>
              <p className="text-sm text-muted">{t.body}</p>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal labelledBy="regions" className="space-y-2" testId="region-scope">
        <h2 id="regions" className="label-mono text-muted">{t("region.title")}</h2>
        <p className="font-medium">{scope.headline}</p>
        <p className="text-sm text-muted">{scope.why}</p>
        <p className="text-sm text-muted">{t("region.notYet", { list: scope.notYet.map((r) => r.name).join(", ") })}</p>
      </Reveal>

      <Reveal labelledBy="faq" className="space-y-3">
        <h2 id="faq" className="label-mono text-muted">{t("faq.title")}</h2>
        <div className="title-block divide-y divide-[var(--glass-edge)]">
          {faq.map((f) => (
            <details key={f.q} className="group p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Reveal>

      <div className="text-center">
        <button type="button" onClick={saved ? onContinue : onStart} className={PRIMARY}>
          {saved ? t("hero.continueMy") : t("hero.start")} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
