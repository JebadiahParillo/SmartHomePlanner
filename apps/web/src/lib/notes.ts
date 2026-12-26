import type { PlanResult, WarningCode } from "@shp/engine";
import { NEED_COPY } from "./wizard";
import { notSureAdvice } from "./wiring";

export interface Note {
  code: WarningCode;
  /** "must" = read before buying; "fyi" = good to know. */
  level: "must" | "fyi";
  title: string;
  detail: string;
  /** Plain names of the affected items, e.g. "Living room: dimmable ceiling light". */
  items: string[];
}

const COPY: Record<WarningCode, { level: Note["level"]; title: string; detail: string }> = {
  ELECTRICIAN: {
    level: "must",
    title: "Wiring needed — may require a licensed electrician",
    detail: "These replace something wired into your wall. Turn off the breaker first, and check local rules: many places require a licensed electrician.",
  },
  NO_MATCH: {
    level: "must",
    title: "Nothing found",
    detail: "No product in our list fits. Try switching the room between “No wiring” and “Wired”.",
  },
  UNSUPPORTED_PROTOCOL: {
    level: "must",
    title: "Doesn't work with your app",
    detail: "Products exist, but none in our list work with the app you picked. Try a different app on step 1.",
  },
  NEUTRAL_UNKNOWN: {
    level: "must",
    title: "Check for a white (neutral) wire",
    detail: "Some smart switches need one. Options that don't need one are marked.",
  },
  THREE_WAY_WIRING: {
    level: "fyi",
    title: "Lights on two switches",
    detail: "Follow the product's “3-way” instructions. Some need a second companion switch or remote.",
  },
  OWNED_INCOMPATIBLE: {
    level: "fyi",
    title: "Something you own won't work here",
    detail: "We left it out of the plan and priced what you'd need instead. You can still keep using it with its own app.",
  },
  OWNED_UNUSED: {
    level: "fyi",
    title: "Something you own isn't needed",
    detail: "Nothing in this plan calls for it, so it isn't counted. Add a matching device to a room to put it to use.",
  },
  INSTALL_FALLBACK: {
    level: "fyi",
    title: "Swapped install type",
    detail: "There was no option of the kind you asked for, so we picked the other kind.",
  },
};

/** Turn engine warnings into a short list of plain-language notes, one per kind, worst first. */
export function plainNotes(result: PlanResult): Note[] {
  const slotName = new Map(
    result.slots.map((s) => [s.id, `${s.roomName}: ${(NEED_COPY[s.needId]?.title ?? s.needLabel).toLowerCase()}`]),
  );
  const byCode = new Map<WarningCode, Set<string>>();
  for (const w of result.warnings) {
    const set = byCode.get(w.code) ?? new Set<string>();
    set.add((w.slotId && slotName.get(w.slotId)) || w.message);
    byCode.set(w.code, set);
  }
  const order: WarningCode[] = ["NO_MATCH", "UNSUPPORTED_PROTOCOL", "ELECTRICIAN", "NEUTRAL_UNKNOWN", "THREE_WAY_WIRING", "INSTALL_FALLBACK", "OWNED_INCOMPATIBLE", "OWNED_UNUSED"];
  // "Not sure" about the neutral: say whether the recommended picks need one.
  const unsureSlots = new Set(result.warnings.filter((w) => w.code === "NEUTRAL_UNKNOWN" && w.slotId).map((w) => w.slotId));
  const allWorkEitherWay = result.offerings.filter((o) => o.recommended && unsureSlots.has(o.slotId)).every((o) => !o.requiresNeutral);
  return order
    .filter((c) => byCode.has(c))
    .map((c) => {
      const copy = c === "NEUTRAL_UNKNOWN" ? { ...COPY[c], detail: `${COPY[c].detail} ${notSureAdvice({ allWorkEitherWay })}` } : COPY[c];
      return { code: c, ...copy, items: [...byCode.get(c)!] };
    });
}
