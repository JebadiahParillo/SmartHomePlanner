import { cameraStorage, defaultCatalog, type CameraQuality, type CameraStorage, type PlanResult, type RecordingOption } from "@shp/engine";
import type { PickSummary } from "./picks";
import { localSwaps } from "./beyond";

export const QUALITIES: Array<{ id: CameraQuality; label: string }> = [
  { id: "1080p", label: "1080p" },
  { id: "2k", label: "2K" },
  { id: "4k", label: "4K" },
];

const WORDS: Record<RecordingOption, string> = { "sd-card": "SD card", hub: "hub", nvr: "recorder (NVR)", nas: "your own storage (NAS)", cloud: "cloud" };

/** Camera and doorbell load for the picked products, or null when the plan has none. */
export function cameraPlan(result: PlanResult, summary: PickSummary, quality: CameraQuality, uploadMbps?: number): CameraStorage | null {
  const rows = result.slots.flatMap((s) => {
    const pick = summary.picks.get(s.id);
    return pick ? [{ slotId: s.id, roomName: s.roomName, productId: pick.offering.productId, quantity: s.quantity }] : [];
  });
  return cameraStorage(rows, defaultCatalog, { quality, uploadMbps });
}

/** Where a camera can keep video, in words, with where the claim comes from. */
export function recordingLabel(r: CameraStorage["rows"][number]["recording"]): string {
  if (!r.options) return "Storage options not checked";
  return `${r.options.map((o) => WORDS[o]).join(", ")} (maker's page, checked ${r.checked})`;
}

export interface CameraAlternative {
  slotId: string;
  from: string;
  toProductId: string;
  to: string;
}

/** Cameras in the plan that have a cheaper-first option likely to keep working without the maker's cloud (inferred from its wireless standard). */
export function cameraAlternatives(result: PlanResult, summary: PickSummary): CameraAlternative[] {
  const cs = cameraPlan(result, summary, "1080p");
  if (!cs) return [];
  const cameraSlots = new Set(cs.rows.map((r) => r.slotId));
  const out: CameraAlternative[] = [];
  for (const [slotId, productId] of localSwaps(result, summary)) {
    if (!cameraSlots.has(slotId)) continue;
    const to = result.offerings.find((o) => o.slotId === slotId && o.productId === productId);
    out.push({ slotId, from: summary.picks.get(slotId)!.offering.name, toProductId: productId, to: to?.name ?? productId });
  }
  return out;
}

/** Lines for the copied list and the printout. Empty without cameras. */
export function cameraLines(c: CameraStorage): string[] {
  const lines = ["Cameras (estimate, not a quote):"];
  lines.push(`  - ${c.cameras} camera${c.cameras === 1 ? "" : "s"} at an assumed ${c.assumption.value} Mbps (${c.qualityLabel}; ${c.assumption.basis === "spec" ? "spec" : "rule of thumb, no source"}).`);
  lines.push(`  - Up to ${c.uploadMbps} Mbps upload if all stream at once; about ${c.gbPerDayEach} GB a day each if recording nonstop (${c.gbPerDayTotal} GB for all).`);
  for (const r of c.rows) lines.push(`  - ${r.quantity} × ${r.name} (${r.roomName}): ${recordingLabel(r.recording)}.`);
  lines.push("  Monthly video plans are ongoing costs and are not in the total.");
  return lines;
}
