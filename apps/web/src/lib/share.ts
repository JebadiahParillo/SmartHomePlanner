import { defaultCatalog, Home, type Home as HomeT } from "@shp/engine";
import { cleanBans, hasBans, type Bans } from "./expert";

/** Everything a link carries: enough to rebuild the same plan and total. */
export interface SharedPlan {
  home: HomeT;
  ecosystemId: string;
  tier: number;
  /** Fewest hubs (true) or lowest price per device (false). Links made before this existed mean false. */
  fewestHubs: boolean;
  overrides: Record<string, string>;
  /** Products and brands left out of the plan. Absent means none, so older links open as before. */
  bans?: Bans;
  /** A second ecosystem used alongside the first (Matter multi-admin). Absent means one, so older links open as before. */
  secondEcosystemId?: string;
}

export type Decoded = { ok: true; plan: SharedPlan } | { ok: false; message: string };

const VERSION = "p1.";
export const SHARE_PARAM = "plan=";
const BAD = "That link didn't work. It may be incomplete or from an older version. Ask for a fresh link, or start a new plan.";

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

/** Compact, URL-safe text for a plan: deflated JSON, base64url, with a version prefix. */
export async function encodeShare(p: SharedPlan): Promise<string> {
  const json = JSON.stringify({ h: p.home, e: p.ecosystemId, t: p.tier, f: p.fewestHubs ? 1 : 0, o: p.overrides, ...(hasBans(p.bans) ? { b: p.bans } : {}), ...(p.secondEcosystemId ? { s: p.secondEcosystemId } : {}) });
  return VERSION + b64(await pipe(new TextEncoder().encode(json), new CompressionStream("deflate-raw")));
}

/** Checks decoded parts against the catalog and clamps what can be clamped. Shared by links and JSON files. */
export function fromParts(d: { h: unknown; e: unknown; t: unknown; o: unknown; f?: unknown; b?: unknown; s?: unknown }): Decoded {
  const home = Home.safeParse(d.h);
  if (!home.success) return { ok: false, message: BAD };
  const needIds = new Set(defaultCatalog.needs.map((n) => n.id));
  const known = home.data.rooms.every((r) => r.needs.every((n) => needIds.has(n.needId)));
  if (!known || typeof d.e !== "string" || !defaultCatalog.ecosystems.some((e) => e.id === d.e)) return { ok: false, message: BAD };
  const overrides: Record<string, string> = {};
  if (d.o && typeof d.o === "object") for (const [k, v] of Object.entries(d.o)) if (typeof v === "string") overrides[k] = v;
  const tier = typeof d.t === "number" && Number.isFinite(d.t) ? Math.min(2, Math.max(0, Math.round(d.t))) : 1;
  const bans = cleanBans(d.b);
  // A second ecosystem that is unknown, or the same as the first, is dropped instead of failing the whole link.
  const second = typeof d.s === "string" && d.s !== d.e && defaultCatalog.ecosystems.some((e) => e.id === d.s) ? d.s : undefined;
  return {
    ok: true,
    plan: { home: home.data as HomeT, ecosystemId: d.e, tier, fewestHubs: d.f === 1 || d.f === true, overrides, ...(hasBans(bans) ? { bans } : {}), ...(second ? { secondEcosystemId: second } : {}) },
  };
}

export async function decodeShare(code: string): Promise<Decoded> {
  if (!code.startsWith(VERSION)) return { ok: false, message: BAD };
  try {
    const raw = await pipe(unb64(code.slice(VERSION.length)), new DecompressionStream("deflate-raw"));
    const d = JSON.parse(new TextDecoder().decode(raw)) as { h: unknown; e: unknown; t: unknown; o: unknown; f?: unknown; b?: unknown; s?: unknown };
    return fromParts(d);
  } catch {
    return { ok: false, message: BAD };
  }
}

/** The full link for a code, on whatever page the app is served from. */
export const shareUrl = (code: string) => `${location.origin}${location.pathname}#${SHARE_PARAM}${code}`;

/** The code in the current URL hash, or null when there isn't one. */
export const codeFromHash = (hash: string) => (hash.startsWith(`#${SHARE_PARAM}`) ? hash.slice(SHARE_PARAM.length + 1) : null);
