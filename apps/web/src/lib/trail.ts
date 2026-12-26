import { defaultCatalog, ELECTRICIAN_MESSAGE, type Catalog, type PlanResult, type Slot } from "@shp/engine";
import type { Pick, PickSummary } from "./picks";

export interface TrailCheck {
  text: string;
  /** "ok" = the planner's rule passed; "check" = something only the buyer can confirm. */
  status: "ok" | "check";
}

export interface TrailDevice {
  slotId: string;
  roomName: string;
  /** e.g. "4 × Wiz bulb". */
  label: string;
  /** True only when the catalog entry was checked against a manufacturer datasheet. */
  verified: boolean;
  checks: TrailCheck[];
}

export interface TrailBranch {
  key: string;
  hub: { id: string; name: string } | null;
  protocolId: string;
  protocol: string;
  /** Why the hub (if any) can carry this protocol to the app. */
  link: string;
  devices: TrailDevice[];
}

export interface Trail {
  app: string;
  branches: TrailBranch[];
  passed: number;
  total: number;
  /** What the buyer has to confirm, one line per item. */
  toCheck: string[];
  /** Picked devices whose specs have not been checked against the manufacturer. */
  unverified: number;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function checksFor(slot: Slot, pick: Pick, app: string, protocol: string, hubName: string | null): TrailCheck[] {
  const o = pick.offering;
  const checks: TrailCheck[] = [];
  const kind = `${slot.installType} ${lower(slot.deviceClassName ?? "device")}`;
  checks.push(
    slot.installType === slot.requestedInstallType
      ? { status: "ok", text: `Install: it is a ${kind}, as you asked.` }
      : { status: "check", text: `Install: you asked for ${slot.requestedInstallType}, but only a ${kind} works here.` },
  );
  checks.push({
    status: "ok",
    text: hubName ? `Connects: ${hubName} carries ${protocol} and works with ${app}.` : `Connects: ${app} supports ${protocol} directly, so no hub.`,
  });
  if (o.requiresNeutral)
    checks.push(
      slot.hasNeutral === true
        ? { status: "ok", text: "Wiring: needs a neutral wire, and you said this room has one." }
        : { status: "check", text: "Wiring: needs a neutral wire. Look in the switch box before you buy." },
    );
  if (slot.threeWay)
    checks.push(
      o.supportsThreeWay
        ? { status: "ok", text: "3-way: supports a circuit with two switches." }
        : { status: "check", text: "3-way: this product doesn't list 3-way support." },
    );
  if (o.installType === "permanent" && o.power === "mains")
    checks.push({ status: "check", text: `Install: ${ELECTRICIAN_MESSAGE}` });
  return checks;
}

/**
 * The compatibility trail for the devices the user picked: app → hub → protocol → device.
 * Every line is derived from the engine result, the user's picks and the catalog; nothing is hand-written per product.
 */
export function buildTrail(result: PlanResult, summary: PickSummary, catalog: Catalog = defaultCatalog): Trail {
  const app = catalog.ecosystems.find((e) => e.id === result.ecosystemId)?.name ?? result.ecosystemId;
  const hubName = (id: string) => catalog.hubs.find((h) => h.id === id)?.name.replace(/\s*\(.*\)/, "") ?? id;
  const protocolName = (id: string) => catalog.protocols.find((p) => p.id === id)?.name ?? id;
  const branches = new Map<string, TrailBranch>();
  const toCheck: string[] = [];
  let passed = 0;
  let total = 0;
  let unverified = 0;

  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    if (!pick) continue;
    const o = pick.offering;
    const hubId = o.via.kind === "hub" ? o.via.hubId : null;
    const key = `${hubId ?? "direct"}|${o.protocolUsed}`;
    const protocol = protocolName(o.protocolUsed);
    let branch = branches.get(key);
    if (!branch) {
      branch = {
        key,
        hub: hubId ? { id: hubId, name: hubName(hubId) } : null,
        protocolId: o.protocolUsed,
        protocol,
        link: hubId ? `${hubName(hubId)} works with ${app}.` : `${app} supports ${protocol} directly.`,
        devices: [],
      };
      branches.set(key, branch);
    }
    const checks = checksFor(slot, pick, app, protocol, hubId ? hubName(hubId) : null);
    const label = `${slot.quantity > 1 ? `${slot.quantity} × ` : ""}${o.name}`;
    for (const c of checks) {
      total += 1;
      if (c.status === "ok") passed += 1;
      else toCheck.push(`${slot.roomName}, ${label}: ${c.text}`);
    }
    if (!o.datasheet) unverified += 1;
    branch.devices.push({ slotId: slot.id, roomName: slot.roomName, label, verified: Boolean(o.datasheet), checks });
  }

  // Direct branches first, then hubs, so the plain case reads top to bottom.
  const ordered = [...branches.values()].sort((a, b) => Number(Boolean(a.hub)) - Number(Boolean(b.hub)) || a.key.localeCompare(b.key));
  return { app, branches: ordered, passed, total, toCheck, unverified };
}
