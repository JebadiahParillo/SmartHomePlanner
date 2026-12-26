import { z } from "zod";
import rules from "../../../data/security-rules.json";
import type { Catalog } from "./schema";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** A fact about a monitoring plan is accepted only with the maker's page it came from and the day it was read. */
const Sourced = { source: z.string().url(), checked: isoDate };

const SecurityRules = z.object({
  /** Professional monitoring plans. Prices are monthly and ongoing: they never enter a plan's one-time total. */
  monitoringPlans: z.array(
    z.object({
      id: z.string(),
      brand: z.string(),
      name: z.string(),
      monthly: z.object({ amount: z.number().nonnegative(), ...Sourced }),
    }),
  ),
  /** Which products a plan works with. A product with no rule here is "not checked", never "supported". */
  pairings: z.array(z.object({ planId: z.string(), productId: z.string(), supported: z.boolean(), ...Sourced })),
});
export type SecurityRules = z.infer<typeof SecurityRules>;

export const parseSecurityRules = (raw: unknown): SecurityRules => SecurityRules.parse(raw);
export const securityRules: SecurityRules = parseSecurityRules(rules);

export const SECURITY_DISCLAIMER =
  "This is a list of parts, not an alarm service. A plan here is not professional monitoring and can't promise anything about break-ins, fire or other emergencies. Keep the smoke alarms your local code requires, and call emergency services for an emergency.";

export interface SecurityRowInput {
  slotId: string;
  roomName: string;
  productId: string;
  quantity: number;
}

export interface SecurityPlan {
  counts: { entrySensors: number; keypads: number; sirens: number; cameras: number };
  /** Plain-language things the plan doesn't include yet. Empty when every kind is present. */
  gaps: string[];
  monitoring: Array<{
    planId: string;
    brand: string;
    name: string;
    /** Per month, ongoing. Not part of any one-time total. */
    monthly: number;
    source: string;
    checked: string;
    cameras: Array<{ productId: string; name: string; support: "yes" | "no" | "not checked" }>;
    /** Sensors, keypads and sirens are never matched to a plan unless a sourced rule says so. */
    otherDevices: "not checked";
  }>;
  monitoringNote: string;
}

const KINDS = new Set(["contact-sensor", "keypad", "siren", "indoor-camera", "outdoor-camera", "video-doorbell"]);

/** What the picked products add up to as a home-security setup, or null when the plan has none of them. */
export function securityPlan(rows: SecurityRowInput[], catalog: Catalog, r: SecurityRules = securityRules, opts: { unfilled?: Array<"siren" | "keypad"> } = {}): SecurityPlan | null {
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  const counts = { entrySensors: 0, keypads: 0, sirens: 0, cameras: 0 };
  const cameras = new Map<string, string>();
  for (const row of rows) {
    const p = byId.get(row.productId);
    if (!p || !KINDS.has(p.deviceClass)) continue;
    if (p.deviceClass === "contact-sensor") counts.entrySensors += row.quantity;
    else if (p.deviceClass === "keypad") counts.keypads += row.quantity;
    else if (p.deviceClass === "siren") counts.sirens += row.quantity;
    else {
      counts.cameras += row.quantity;
      cameras.set(p.id, p.name);
    }
  }
  if (Object.values(counts).every((n) => n === 0)) return null;

  const gaps: string[] = [];
  if (counts.entrySensors === 0) gaps.push("No door or window sensors, so nothing tells you when an entrance opens.");
  const unfilled = (k: "siren" | "keypad") => opts.unfilled?.includes(k) ?? false;
  const cant = (k: string) => `You asked for a ${k}, but nothing in the catalog works with your app. Z-Wave parts need a hub that supports Z-Wave.`;
  if (counts.sirens === 0) gaps.push(unfilled("siren") ? cant("siren") : "No siren, so nothing sounds in the home when a sensor trips.");
  if (counts.keypads === 0) gaps.push(unfilled("keypad") ? cant("keypad") : "No keypad, so arming and disarming is from your phone or hub only.");

  const monitoring = r.monitoringPlans.map((plan) => ({
    planId: plan.id,
    brand: plan.brand,
    name: plan.name,
    monthly: plan.monthly.amount,
    source: plan.monthly.source,
    checked: plan.monthly.checked,
    cameras: [...cameras].map(([productId, name]) => {
      const rule = r.pairings.find((x) => x.planId === plan.id && x.productId === productId);
      return { productId, name, support: rule ? (rule.supported ? ("yes" as const) : ("no" as const)) : ("not checked" as const) };
    }),
    otherDevices: "not checked" as const,
  }));
  return {
    counts,
    gaps,
    monitoring,
    monitoringNote: monitoring.length
      ? "Monthly plan prices are ongoing costs from each maker's page and are not in the one-time total."
      : "Monitoring plans and their prices are not recorded yet. Ask the maker, and treat any monthly fee as an ongoing cost on top of the total.",
  };
}
