import { z } from "zod";
import rules from "../../../data/mesh-rules.json";
import { defaultCatalog } from "./catalog";
import type { Catalog, Home } from "./schema";
import type { PlanResult } from "./types";

export type MeshProtocol = "zigbee" | "thread" | "zwave";
const MESH: MeshProtocol[] = ["zigbee", "thread", "zwave"];

/**
 * One number a mesh estimate rests on. `spec` means a standard or maker document states it (and `source` says where);
 * `rule-of-thumb` means it is an approximation. A `source` with no `checked` date is shown as not yet checked.
 */
export const Fact = z.object({
  value: z.number().positive(),
  basis: z.enum(["spec", "rule-of-thumb"]),
  source: z.string().url().nullable(),
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  note: z.string().optional(),
});
export type MeshFact = z.infer<typeof Fact>;

const ProtocolRules = z.object({
  label: z.string(),
  rangeFeet: Fact,
  roomsPerRepeater: Fact,
  roomsPerBorderRouter: Fact.optional(),
  repeaterDevices: z.string(),
});
const MeshRules = z.object({ protocols: z.object({ zigbee: ProtocolRules, thread: ProtocolRules, zwave: ProtocolRules }) });
export type MeshRules = z.infer<typeof MeshRules>;

export const parseMeshRules = (raw: unknown): MeshRules => MeshRules.parse(raw);
export const meshRules: MeshRules = parseMeshRules(rules);

export interface MeshOptions {
  /** Expert override: rooms one repeater is assumed to reach, per protocol. */
  roomsPerRepeater?: Partial<Record<MeshProtocol, number>>;
}

export interface ProtocolMesh {
  protocol: MeshProtocol;
  label: string;
  /** Devices (by quantity) in the plan using this protocol. */
  devices: number;
  mainsDevices: number;
  batteryDevices: number;
  roomsWithDevices: number;
  /** Rooms that already hold a mains-powered device of this protocol. */
  roomsWithRepeater: number;
  roomsPerRepeater: number;
  overridden: boolean;
  extraRepeaters: number;
  reason: string;
  borderRouters?: { have: number; suggested: number; extra: number; productId: string | null; name: string | null; price: number; reason: string };
  rangeFeet: MeshFact;
  roomsPerRepeaterFact: MeshFact;
}

export interface RepeaterItem {
  protocol: MeshProtocol;
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  priceIsExample: boolean;
  reason: string;
  /** A hub bought for more than one in the plan, not a repeater. */
  kind: "repeater" | "border-router";
}

export interface MeshAdvice {
  protocols: ProtocolMesh[];
  repeaters: RepeaterItem[];
  repeaterTotal: number;
  disclaimer: string;
}

export const MESH_DISCLAIMER =
  "These counts are approximate rules of thumb, not a radio survey. Walls, floors, metal and interference change what works, so coverage is not guaranteed. Start with the plan, test each room, and add a mains-powered device where a battery sensor drops out.";

const round = (n: number) => Math.round(n * 100) / 100;

export function meshAdvice(result: PlanResult, home: Home, catalog: Catalog = defaultCatalog, opts: MeshOptions = {}): MeshAdvice {
  const roomName = new Map(home.rooms.map((r) => [r.id, r.name]));
  const protocols: ProtocolMesh[] = [];
  const repeaters: RepeaterItem[] = [];
  const slotById = new Map(result.slots.map((s) => [s.id, s]));
  const eco = catalog.ecosystems.find((e) => e.id === result.ecosystemId);

  for (const protocol of MESH) {
    const used = result.offerings.filter((o) => o.recommended && o.protocolUsed === protocol);
    if (!used.length) continue;
    const rule = meshRules.protocols[protocol];
    const override = opts.roomsPerRepeater?.[protocol];
    const k = override && override > 0 ? override : rule.roomsPerRepeater.value;

    let mains = 0;
    let battery = 0;
    const rooms = new Set<string>();
    const mainsRooms = new Set<string>();
    for (const o of used) {
      const slot = slotById.get(o.slotId);
      if (!slot) continue;
      rooms.add(slot.roomId);
      if (o.power === "battery") battery += slot.quantity;
      else {
        mains += slot.quantity;
        mainsRooms.add(slot.roomId);
      }
    }
    // The hub covers one zone of k rooms, each mains-powered room covers another; the rest need new repeaters.
    const zones = Math.ceil(rooms.size / k);
    const extra = Math.max(0, zones - 1 - mainsRooms.size);
    const batteryOnly = [...rooms].filter((r) => !mainsRooms.has(r)).map((r) => roomName.get(r) ?? r);

    const entry: ProtocolMesh = {
      protocol,
      label: rule.label,
      devices: mains + battery,
      mainsDevices: mains,
      batteryDevices: battery,
      roomsWithDevices: rooms.size,
      roomsWithRepeater: mainsRooms.size,
      roomsPerRepeater: k,
      overridden: override !== undefined && override > 0 && override !== rule.roomsPerRepeater.value,
      extraRepeaters: extra,
      reason: extra
        ? `${rooms.size} rooms use ${rule.label}, ${mainsRooms.size} with a mains-powered device. Assuming one repeater or hub reaches about ${k} rooms, ${extra} more mains-powered ${rule.label} device${extra === 1 ? "" : "s"} should help reach the battery sensors in ${batteryOnly.slice(0, 4).join(", ")}${batteryOnly.length > 4 ? " and others" : ""}.`
        : `${rooms.size} room${rooms.size === 1 ? "" : "s"} use ${rule.label}; the hub and the mains-powered devices already in the plan should reach them at about ${k} rooms each (approximate).`,
      rangeFeet: rule.rangeFeet,
      roomsPerRepeaterFact: rule.roomsPerRepeater,
    };

    if (protocol === "thread" && rule.roomsPerBorderRouter) {
      const have = result.requiredHubs.filter((h) => h.kind === "thread-border-router").length;
      const suggested = Math.max(1, Math.ceil(rooms.size / rule.roomsPerBorderRouter.value));
      const hub = catalog.hubs
        .filter((h) => h.kind === "thread-border-router" && h.worksWith.includes(result.ecosystemId))
        .sort((a, b) => a.price.amount - b.price.amount)[0];
      const native = have === 0;
      const more = native ? 0 : Math.max(0, suggested - have);
      entry.borderRouters = {
        have,
        suggested,
        extra: more,
        productId: hub?.id ?? null,
        name: hub?.name ?? null,
        price: hub?.price.amount ?? 0,
        reason: native
          ? `This plan buys no Thread border router, so ${eco?.name ?? "your app"} must use one you already own. Check you have one; about one per ${rule.roomsPerBorderRouter.value} rooms is a rule of thumb (approximate).`
          : more
          ? `${rooms.size} rooms use Thread and the plan has ${have} border router${have === 1 ? "" : "s"}; about one per ${rule.roomsPerBorderRouter.value} rooms is a rule of thumb, so ${more} more may help.`
          : `The plan has ${have} Thread border router${have === 1 ? "" : "s"}, enough at about one per ${rule.roomsPerBorderRouter.value} rooms (approximate).`,
      };
      if (more && hub) {
        repeaters.push({
          protocol,
          productId: hub.id,
          name: hub.name,
          quantity: more,
          unitPrice: hub.price.amount,
          lineTotal: round(hub.price.amount * more),
          priceIsExample: hub.price.isExample,
          reason: entry.borderRouters.reason,
          kind: "border-router",
        });
      }
    }

    if (extra) {
      const plug = catalog.products
        .filter(
          (p) =>
            !p.discontinued &&
            p.deviceClass === "smart-plug" &&
            p.power === "plug" &&
            p.requiresBridge === null &&
            p.protocols.includes(protocol),
        )
        .sort((a, b) => a.price.amount - b.price.amount || a.id.localeCompare(b.id))[0];
      if (plug) {
        repeaters.push({
          protocol,
          productId: plug.id,
          name: plug.name,
          quantity: extra,
          unitPrice: plug.price.amount,
          lineTotal: round(plug.price.amount * extra),
          priceIsExample: plug.price.isExample,
          reason: `A plugged-in ${rule.label} device passes messages along; battery sensors in ${batteryOnly.slice(0, 3).join(", ")} may not reach the hub alone.`,
          kind: "repeater",
        });
      } else {
        entry.reason += ` This plan reaches ${rule.label} through a vendor bridge, so add that maker's own plug-in devices; none is listed here.`;
      }
    }
    protocols.push(entry);
  }

  return {
    protocols,
    repeaters,
    repeaterTotal: round(repeaters.reduce((s, r) => s + r.lineTotal, 0)),
    disclaimer: MESH_DISCLAIMER,
  };
}
