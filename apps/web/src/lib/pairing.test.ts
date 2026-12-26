import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { plan, sampleHome, type ProtocolId } from "@shp/engine";
import { PAIRING_NOTE, pairingChecklist, pairingLines } from "./pairing";

const PROTOCOLS: ProtocolId[] = ["wifi", "matter-wifi", "homekit-wifi", "thread", "zigbee", "zwave", "vendor-rf"];

describe("pairing checklist", () => {
  it("gives every protocol a short checklist that starts with keeping the box and code", () => {
    for (const p of PROTOCOLS) {
      const c = pairingChecklist(p);
      expect(c.length).toBeGreaterThanOrEqual(3);
      expect(c.length).toBeLessThanOrEqual(6);
      expect(c.join(" ")).toMatch(/box/i);
    }
  });

  it("tells Matter and HomeKit devices to keep the code and scan the QR or type the number", () => {
    for (const p of ["matter-wifi", "thread", "homekit-wifi"] as ProtocolId[]) {
      const text = pairingChecklist(p).join(" ");
      expect(text).toMatch(/QR/);
      expect(text).toMatch(/number|digit/i);
      expect(text).toMatch(/power/i);
    }
  });

  it("covers the power-cycle and nearby-distance steps for wireless pairing", () => {
    const text = pairingChecklist("zigbee").join(" ");
    expect(text).toMatch(/power/i);
    expect(text).toMatch(/near|close|within/i);
  });

  it("says the app never stores the code and says where to find it", () => {
    expect(PAIRING_NOTE).toMatch(/not store|never store|doesn't store/i);
    expect(PAIRING_NOTE).toMatch(/photo/i);
    expect(PAIRING_NOTE).toMatch(/box/i);
  });

  it("prints the checklist and note in the copied list", () => {
    const text = pairingLines(plan(sampleHome, "home-assistant").offerings.map((o) => o.protocolUsed)).join("\n");
    expect(text).toMatch(/Pairing checklist/);
    expect(text).toContain(PAIRING_NOTE);
  });

  it("never saves a setup code: no source file stores or reads one", () => {
    const root = join(__dirname, "..");
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|js)$/.test(f) && !/\.test\./.test(f) && !p.endsWith("pairing.ts")) {
          if (/setupCode|setup_code|pairingCode|manualCode|qrPayload/.test(readFileSync(p, "utf8"))) hits.push(p);
        }
      }
    };
    walk(root);
    expect(hits).toEqual([]);
  });
});
