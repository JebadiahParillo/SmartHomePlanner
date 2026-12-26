import { describe, expect, it } from "vitest";
import { plan } from "@shp/engine";
import { KITS, homeFromKit } from "./wizard";

describe.each(KITS.map((k) => [k.id, k] as const))("starter kit %s", (_id, kit) => {
  it.each(["home-assistant", "apple-home", "google-home", "amazon-alexa", "smartthings"])("plans cleanly in %s", (eco) => {
    const r = plan(homeFromKit(kit), eco);
    const bad = r.warnings.filter((w) => w.code === "NO_MATCH" || w.code === "UNSUPPORTED_PROTOCOL");
    expect(bad.map((w) => w.message)).toEqual([]);
    for (const o of r.offerings.filter((o) => o.recommended)) expect(o.needsExtraHub).toBe(false);
  });
});
