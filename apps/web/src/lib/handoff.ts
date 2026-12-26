import { ELECTRICIAN_MESSAGE, type PlanResult } from "@shp/engine";
import type { PickSummary } from "./picks";
import { NEED_COPY } from "./wizard";

export const HANDOFF_NOTICE =
  "This pack is a shopping and planning aid. It is not electrical advice. A licensed electrician must check every wiring detail on site and follow local code.";

export interface HandoffJob {
  slotId: string;
  label: string;
  quantity: number;
  threeWay: boolean;
  product: string;
  brand: string;
  /** Wiring jobs only: why an electrician may be needed. */
  flag: string | null;
  /** Wiring jobs only: what to look at in the switch or fixture box. */
  box: string[];
  /** Whether the maker's page was used to check this entry. */
  specs: string;
  datasheet: string | null;
  lastVerified: string;
}

export interface HandoffRoom {
  roomId: string;
  roomName: string;
  wiring: HandoffJob[];
  noWiring: HandoffJob[];
}

export interface HandoffPack {
  homeName: string;
  notice: string;
  priceNote: string;
  rooms: HandoffRoom[];
}

/** Only mains-powered, in-wall devices are wiring jobs; plug-in and battery devices need no electrician. */
export function handoffPack(homeName: string, result: PlanResult, summary: PickSummary): HandoffPack {
  const rooms = new Map<string, HandoffRoom>();
  for (const s of result.slots) {
    const p = summary.picks.get(s.id);
    if (!p) continue;
    const room = rooms.get(s.roomId) ?? { roomId: s.roomId, roomName: s.roomName, wiring: [], noWiring: [] };
    rooms.set(s.roomId, room);
    const o = p.offering;
    const wired = o.installType === "permanent" && o.power === "mains";
    const box: string[] = [];
    if (wired) {
      if (o.requiresNeutral) {
        box.push(
          s.hasNeutral === true
            ? "Needs a neutral (white) wire in the box. The home owner says there is one: confirm it."
            : s.hasNeutral === false
              ? "Needs a neutral (white) wire in the box, and the home owner says there is none. Check before buying."
              : "Needs a neutral (white) wire in the box. The home owner is not sure there is one: check.",
        );
      } else box.push("Works without a neutral wire.");
      if (s.threeWay) box.push(o.supportsThreeWay ? "Light is on two switches (3-way): follow the maker's 3-way wiring." : "Light is on two switches (3-way): this model may not support it. Check.");
      box.push("Rated load and box size: not in our data. Read the rated load (watts) and box fit on the maker's page or the box.");
    }
    const job: HandoffJob = {
      slotId: s.id,
      label: NEED_COPY[s.needId]?.title ?? s.needLabel,
      quantity: s.quantity,
      threeWay: wired && s.threeWay,
      product: o.name,
      brand: o.brand,
      flag: wired ? ELECTRICIAN_MESSAGE : null,
      box,
      specs: o.datasheet
        ? `Checked against the maker's page on ${o.lastVerified}.`
        : "Not checked against the maker. Confirm every spec on the box or the maker's page before installing.",
      datasheet: o.datasheet,
      lastVerified: o.lastVerified,
    };
    (wired ? room.wiring : room.noWiring).push(job);
  }
  return {
    homeName,
    notice: HANDOFF_NOTICE,
    priceNote: "Prices are not shown in this pack. Example prices in the planner are placeholders, not quotes.",
    rooms: [...rooms.values()],
  };
}

/** Plain text version for copying into an email or message. */
export function handoffText(pack: HandoffPack): string {
  const L = [`${pack.homeName} — installer pack`, "", pack.notice, pack.priceNote, ""];
  for (const r of pack.rooms) {
    L.push(`${r.roomName}`);
    if (r.wiring.length) {
      L.push("  Wiring jobs (may require a licensed electrician):");
      for (const j of r.wiring) {
        L.push(`    - ${j.quantity} × ${j.product} (${j.label})`, `      ${j.flag}`, ...j.box.map((b) => `      ${b}`), `      ${j.specs}`);
      }
    }
    if (r.noWiring.length) {
      L.push("  No electrical work:");
      for (const j of r.noWiring) L.push(`    - ${j.quantity} × ${j.product} (${j.label})`);
    }
    L.push("  Site notes:", "    ______________________________", "    ______________________________", "");
  }
  return L.join("\n");
}
