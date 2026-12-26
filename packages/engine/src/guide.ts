import { defaultCatalog } from "./catalog";
import type { Catalog, Hub, ProtocolId } from "./schema";
import { ELECTRICIAN_MESSAGE, type PlanResult } from "./types";

export interface DeviceGuide {
  slotId: string;
  roomId: string;
  productId: string;
  name: string;
  permanent: boolean;
  steps: string[];
}
export interface HubGuide {
  hubId: string;
  name: string;
  steps: string[];
}
export interface RoomGuide {
  roomId: string;
  roomName: string;
  checklist: string[];
}
export interface Guide {
  hubs: HubGuide[];
  devices: DeviceGuide[];
  rooms: RoomGuide[];
}

const HUB_STEPS: Record<Hub["kind"], string[]> = {
  "matter-controller": ["Plug it in and add it in your home app.", "Keep it on the same Wi-Fi network as your devices."],
  "zigbee-coordinator": ["Plug it in near the middle of the home.", "Add it in your app (or Home Assistant) and confirm it shows as online."],
  "thread-border-router": ["Plug it in and add it in your app.", "Confirm it reports as a Thread border router before adding Thread devices."],
  "zwave-controller": ["Plug it in and add it in your app (or Home Assistant).", "Choose a security option when asked, then keep it as it is."],
  "vendor-bridge": ["Plug it into your router with the cable provided.", "Set it up in the vendor's app, then link it to your home app."],
};

const PAIR: Record<ProtocolId, string> = {
  wifi: "Set it up in the vendor's app on your phone, then link that account to your home app.",
  "matter-wifi": "Scan the Matter code on the device (or its box) with your home app.",
  "homekit-wifi": "Scan the HomeKit code on the device with your home app.",
  thread: "Scan the Matter code with your home app. It joins through your Thread border router.",
  zigbee: "Put the device in pairing mode (see its manual) while your hub searches for new devices.",
  zwave: "Put your controller in add mode, then follow the device's manual to include it.",
  "vendor-rf": "Pair it in the vendor's app through the vendor bridge.",
};

/** `chosen` maps slotId → productId when the user picked something other than the recommendation. */
export function buildGuide(result: PlanResult, catalog: Catalog = defaultCatalog, chosen: Record<string, string> = {}): Guide {
  const hubKind = new Map(catalog.hubs.map((h) => [h.id, h.kind]));
  const hubs: HubGuide[] = result.requiredHubs.map((h) => ({
    hubId: h.hubId,
    name: h.name,
    steps: HUB_STEPS[hubKind.get(h.hubId) ?? h.kind],
  }));
  const hubName = new Map(result.requiredHubs.map((h) => [h.hubId, h.name]));
  const slotById = new Map(result.slots.map((s) => [s.id, s]));

  const devices: DeviceGuide[] = result.offerings
    .filter((o) => (chosen[o.slotId] ? o.productId === chosen[o.slotId] : o.recommended))
    .map((o) => {
      const slot = slotById.get(o.slotId)!;
      const permanent = o.installType === "permanent";
      const steps: string[] = [];
      if (permanent) {
        steps.push(`${ELECTRICIAN_MESSAGE} Turn off the breaker first and check local rules.`);
      }
      if (o.via.kind === "hub") {
        steps.push(`Set up ${hubName.get(o.via.hubId) ?? "its hub"} first (see the hub steps).`);
      }
      steps.push(permanent ? `Install it in ${slot.roomName}, then turn the power back on.` : `Place it in ${slot.roomName}.`);
      steps.push(PAIR[o.protocolUsed]);
      if (slot.needId === "smoke-co-alarm") {
        steps.push("Keep the smoke and CO alarms your building code requires. This one adds phone alerts; it does not replace them.");
      }
      steps.push("Name it for its room in your app and test it once.");
      return { slotId: o.slotId, roomId: slot.roomId, productId: o.productId, name: o.name, permanent, steps };
    });

  const rooms: RoomGuide[] = [];
  for (const s of result.slots) {
    if (rooms.some((r) => r.roomId === s.roomId)) continue;
    const mine = devices.filter((d) => d.roomId === s.roomId);
    const checklist = [
      ...(mine.some((d) => d.permanent) ? ["Switch off the breaker for this room before any wiring."] : []),
      ...mine.map((d) => `${d.name}: installed, paired and tested`),
      ...(mine.length === 0 ? ["Nothing recommended for this room yet. Try other settings in the planner."] : []),
    ];
    rooms.push({ roomId: s.roomId, roomName: s.roomName, checklist });
  }
  return { hubs, devices, rooms };
}
