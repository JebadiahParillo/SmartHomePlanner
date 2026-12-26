import { z } from "zod";
import rules from "../../../data/camera-rules.json";
import { runningFacts } from "./running";
import type { Basis } from "./running";
import type { Catalog, Product } from "./schema";

const Fact = z.object({
  value: z.number().positive(),
  basis: z.enum(["spec", "rule-of-thumb"]),
  source: z.string().url().nullable(),
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  note: z.string().optional(),
});
export type CameraFact = z.infer<typeof Fact>;

const Quality = z.object({ label: z.string(), mbps: Fact });
const CameraRules = z.object({
  qualities: z.object({ "1080p": Quality, "2k": Quality, "4k": Quality }),
  uploadHeadroom: Fact,
});
export type CameraRules = z.infer<typeof CameraRules>;
export type CameraQuality = keyof CameraRules["qualities"];

export const parseCameraRules = (raw: unknown): CameraRules => CameraRules.parse(raw);
export const cameraRules: CameraRules = parseCameraRules(rules);

export type RecordingOption = "sd-card" | "hub" | "nvr" | "nas" | "cloud";

export interface CameraRow {
  slotId: string;
  roomName: string;
  productId: string;
  name: string;
  quantity: number;
  /** Where video can be kept. `options` is null until a maker's page has been checked. */
  recording: { options: RecordingOption[] | null; basis: Basis; source: string | null; checked: string | null };
  cloudRecording: "none" | "optional" | "required" | "unknown";
  subscriptionNote: string;
}

export interface CameraStorage {
  cameras: number;
  rows: CameraRow[];
  /** Cameras (by quantity) whose storage options nobody has checked. */
  unchecked: number;
  quality: CameraQuality;
  qualityLabel: string;
  /** The assumed stream rate every figure below rests on. */
  assumption: CameraFact;
  /** If every camera streams at once. */
  uploadMbps: number;
  /** Continuous recording, per camera and for all. Motion-only recording uses less. */
  gbPerDayEach: number;
  gbPerDayTotal: number;
  /** Present only when the person gave an upload speed. */
  upload: { needed: number; allowed: number; fits: boolean; headroom: CameraFact } | null;
}

export interface CameraRowInput {
  slotId: string;
  roomName: string;
  productId: string;
  quantity: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Rough load from the cameras and doorbells in a plan. All figures come from one assumed bitrate that is labelled
 * as such; storage options and subscriptions come only from the catalog and are marked unchecked otherwise.
 * No money: a subscription's price is ongoing and stays out of the totals.
 */
export function cameraStorage(
  rows: CameraRowInput[],
  catalog: Catalog,
  opts: { quality: CameraQuality; uploadMbps?: number },
): CameraStorage | null {
  const byId = new Map<string, Product>(catalog.products.map((p) => [p.id, p]));
  const cameraClasses = new Set(catalog.deviceClasses.filter((c) => c.category === "camera").map((c) => c.id));
  const out: CameraRow[] = [];
  for (const r of rows) {
    const p = byId.get(r.productId);
    if (!p || !cameraClasses.has(p.deviceClass)) continue;
    const facts = runningFacts(p, p.protocols[0]!);
    const rec = p.running?.recording;
    out.push({
      slotId: r.slotId,
      roomName: r.roomName,
      productId: p.id,
      name: p.name,
      quantity: r.quantity,
      recording: rec
        ? { options: rec, basis: "maker", source: p.running!.source, checked: p.running!.checked }
        : { options: null, basis: "unchecked", source: null, checked: null },
      cloudRecording: facts.subscription.value,
      subscriptionNote: facts.subscription.basis === "maker" ? facts.subscription.note : "",
    });
  }
  if (!out.length) return null;
  const cameras = out.reduce((n, r) => n + r.quantity, 0);
  const q = cameraRules.qualities[opts.quality];
  const mbps = q.mbps.value;
  const gbPerDayEach = round((mbps * 86400) / 8 / 1000);
  const uploadMbps = round(cameras * mbps);
  const headroom = cameraRules.uploadHeadroom;
  const upload =
    opts.uploadMbps && opts.uploadMbps > 0
      ? (() => {
          const allowed = round(opts.uploadMbps * headroom.value);
          return { needed: uploadMbps, allowed, fits: uploadMbps <= allowed, headroom };
        })()
      : null;
  return {
    cameras,
    rows: out,
    unchecked: out.filter((r) => r.recording.basis === "unchecked").reduce((n, r) => n + r.quantity, 0),
    quality: opts.quality,
    qualityLabel: q.label,
    assumption: q.mbps,
    uploadMbps,
    gbPerDayEach,
    gbPerDayTotal: round(gbPerDayEach * cameras),
    upload,
  };
}
