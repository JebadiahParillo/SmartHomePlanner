import { z } from "zod";
import rules from "../../../data/fit-rules.json";
import { defaultCatalog } from "./catalog";
import type { Catalog } from "./schema";
import type { PlanResult } from "./types";

const Option = z.object({ id: z.string(), label: z.string(), status: z.enum(["ok", "warn", "stop"]), message: z.string() });
const Check = z.object({
  id: z.string(),
  needId: z.string(),
  question: z.string(),
  howToCheck: z.array(z.string()).min(1),
  options: z.array(Option).min(2),
  /** `maker` needs a source and the date it was checked. `general-knowledge` is shown as not checked with the maker. */
  basis: z.enum(["maker", "general-knowledge"]),
  source: z.string().url().nullable(),
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});
const FitRules = z
  .object({ checks: z.array(Check) })
  .refine((r) => r.checks.every((c) => c.basis !== "maker" || (c.source && c.checked)), { message: "a maker-sourced check needs a source and a checked date" });
export type FitRules = z.infer<typeof FitRules>;
export type FitCheckRule = z.infer<typeof Check>;

export const parseFitRules = (raw: unknown): FitRules => FitRules.parse(raw);
export const fitRules: FitRules = parseFitRules(rules);

export type FitStatus = "ask" | "ok" | "warn" | "stop";

export interface FitCheck {
  id: string;
  needId: string;
  question: string;
  howToCheck: string[];
  options: Array<{ id: string; label: string }>;
  answer: string | null;
  status: FitStatus;
  message: string;
  /** "Room: product" for each planned device this check is about. */
  affects: string[];
  /** Battery-powered products from the catalog, offered when the answer says wiring is missing. */
  alternatives: string[];
  basis: "maker" | "general-knowledge";
  source: string | null;
  checked: string | null;
}

/** Fit questions for the thermostats, locks and doorbells in the plan. `answers` maps a check id to an option id. */
export function fitChecks(result: PlanResult, answers: Record<string, string> = {}, catalog: Catalog = defaultCatalog, r: FitRules = fitRules): FitCheck[] {
  const out: FitCheck[] = [];
  for (const c of r.checks) {
    const slots = result.slots.filter((s) => s.needId === c.needId);
    if (!slots.length) continue;
    const picked = c.options.find((o) => o.id === answers[c.id]) ?? null;
    const affects = slots.map((s) => {
      const o = result.offerings.find((x) => x.slotId === s.id && x.recommended);
      return `${s.roomName}: ${o?.name ?? s.needLabel}`;
    });
    const classes = new Set(slots.map((s) => s.deviceClass).filter((x): x is string => !!x));
    const alternatives =
      c.id === "doorbell-wired" && picked && picked.status !== "ok"
        ? catalog.products.filter((p) => !p.discontinued && classes.has(p.deviceClass) && p.power === "battery").map((p) => p.name)
        : [];
    out.push({
      id: c.id,
      needId: c.needId,
      question: c.question,
      howToCheck: c.howToCheck,
      options: c.options.map((o) => ({ id: o.id, label: o.label })),
      answer: picked?.id ?? null,
      status: picked?.status ?? "ask",
      message: picked?.message ?? "Answer this before buying.",
      affects,
      alternatives,
      basis: c.basis,
      source: c.source,
      checked: c.checked,
    });
  }
  return out;
}
