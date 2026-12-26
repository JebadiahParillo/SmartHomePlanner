import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "./picks";

export type Phase = "now" | "later";
/** slotId → "later". A slot that is not listed is in Start now. */
export type Phases = Record<string, Phase>;

const round = (n: number) => Math.round(n * 100) / 100;

export const phaseOf = (phases: Phases, slotId: string): Phase => phases[slotId] ?? "now";

/** Puts the given slots in a phase. Only "later" is stored, so old plans and new plans look the same. */
export function setPhase(phases: Phases, slotIds: string[], phase: Phase): Phases {
  const next = { ...phases };
  for (const id of slotIds) {
    if (phase === "later") next[id] = "later";
    else delete next[id];
  }
  return next;
}

export interface PhaseTotals {
  /** Everything in Start now, hubs included. */
  now: number;
  later: number;
  hubs: number;
}

/** Start now plus Later always equals the full total. Hubs are bought first, so they count in Start now. */
export function phaseTotals(result: PlanResult, summary: PickSummary, phases: Phases): PhaseTotals {
  let now = 0;
  let later = 0;
  for (const s of result.slots) {
    const line = summary.picks.get(s.id)?.lineTotal ?? 0;
    if (phaseOf(phases, s.id) === "later") later += line;
    else now += line;
  }
  return { now: round(now + summary.hubsTotal), later: round(later), hubs: summary.hubsTotal };
}

export interface Suggestion {
  slotId: string;
  kind: "defer" | "downgrade";
  /** For a downgrade, the cheaper product that would be picked. */
  toProductId?: string;
  saves: number;
}

export interface BudgetAdvice {
  budget: number;
  spend: number;
  /** Budget minus what Start now costs; negative when over. */
  difference: number;
  over: boolean;
  /** True when the suggestions, if all taken, bring Start now within the budget. */
  covered: boolean;
  suggestions: Suggestion[];
}

/**
 * Compares the Start now total with an optional budget and, when over, lists what could be downgraded or deferred.
 * It only suggests: nothing here changes a pick or a phase.
 * `prices` maps productId → unit price the user is using (store or typed in); other products use the catalog example.
 */
export function budgetAdvice(
  result: PlanResult,
  summary: PickSummary,
  phases: Phases,
  budget: number | null,
  prices: Record<string, number>,
): BudgetAdvice | null {
  if (budget === null || !Number.isFinite(budget) || budget < 0) return null;
  const spend = phaseTotals(result, summary, phases).now;
  const difference = round(budget - spend);
  const base = { budget, spend, difference, over: difference < 0 };
  if (!base.over) return { ...base, covered: true, suggestions: [] };
  const missing = -difference;

  const downgrades: Suggestion[] = [];
  const defers: Suggestion[] = [];
  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    if (!pick || phaseOf(phases, slot.id) === "later") continue;
    defers.push({ slotId: slot.id, kind: "defer", saves: pick.lineTotal });
    // A cheaper product that does not add a hub, so the saving is real.
    const cheaper = result.offerings
      .filter((o) => o.slotId === slot.id && !o.needsExtraHub && o.productId !== pick.offering.productId)
      .map((o) => ({ o, line: round((prices[o.productId] ?? o.unitPrice) * slot.quantity) }))
      .filter((c) => c.line < pick.lineTotal)
      .sort((a, b) => a.line - b.line)[0];
    if (cheaper) downgrades.push({ slotId: slot.id, kind: "downgrade", toProductId: cheaper.o.productId, saves: round(pick.lineTotal - cheaper.line) });
  }

  const take = (list: Suggestion[]) => {
    const out: Suggestion[] = [];
    let saved = 0;
    for (const s of [...list].sort((a, b) => b.saves - a.saves)) {
      if (saved >= missing - 1e-9) break;
      if (s.saves <= 0) continue;
      out.push(s);
      saved += s.saves;
    }
    return { out, saved };
  };
  const d = take(downgrades);
  if (d.saved >= missing - 1e-9) return { ...base, covered: true, suggestions: d.out };
  const f = take(defers);
  return { ...base, covered: f.saved >= missing - 1e-9, suggestions: f.out };
}
