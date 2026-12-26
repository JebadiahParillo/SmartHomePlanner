import type { Product } from "./schema";
import type { Basis } from "./running";

/** native: Matter out of the box. via-update: needs a firmware update first. via-bridge: Matter only through a bridge. none: maker says no. */
export type MatterStatus = "native" | "via-update" | "via-bridge" | "none" | "claimed" | "not-recorded";

export interface MatterReadiness {
  status: MatterStatus;
  /** "maker" only when the catalog holds a sourced, dated fact. */
  basis: Basis;
  /** The Matter version, only from the maker's page. Never filled in by us. */
  version: string | null;
  note: string;
  firmwareAdvice: string;
  source: string | null;
  checked: string | null;
}

const FIRMWARE = "Before pairing, open the maker's app and install any firmware update. Matter support and fixes often arrive that way.";

/** Matter support for one product. Anything the catalog doesn't hold from a maker page is labelled, never guessed. */
export function matterReadiness(product: Product): MatterReadiness {
  const m = product.matter;
  if (m) {
    return {
      status: m.status,
      basis: "maker",
      version: m.version ?? null,
      note: m.note ?? "",
      firmwareAdvice: m.status === "via-update" ? `This one needs a firmware update to speak Matter. ${FIRMWARE}` : FIRMWARE,
      source: m.source,
      checked: m.checked,
    };
  }
  const radio = product.protocols.some((p) => p === "matter-wifi" || p === "thread");
  return radio
    ? {
        status: "claimed",
        basis: "unchecked",
        version: null,
        note: "Our catalog lists a Matter or Thread radio, but we have not checked it against the maker's page. Treat it as a claim until you have.",
        firmwareAdvice: FIRMWARE,
        source: null,
        checked: null,
      }
    : {
        status: "not-recorded",
        basis: "unchecked",
        version: null,
        note: "No Matter support recorded. Not checked: some makers add it later, or sell a bridge that does.",
        firmwareAdvice: FIRMWARE,
        source: null,
        checked: null,
      };
}
