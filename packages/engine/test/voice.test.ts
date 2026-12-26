import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { plan } from "../src/plan";
import { defaultCatalog } from "../src/catalog";
import { oneRoom } from "./fixtures";

const VOICE = ["voice-speaker", "voice-display"];
const ECO_WITH_SPEAKER = ["amazon-alexa", "apple-home", "google-home", "home-assistant"];
const ECO_WITH_DISPLAY = ["amazon-alexa", "google-home"];
const hubOf = (id: string) => defaultCatalog.hubs.find((h) => h.id === id)!;

describe("smart speakers and displays (#39)", () => {
  it("adds a speaker need and a display need", () => {
    for (const id of VOICE) expect(defaultCatalog.needs.map((n) => n.id), id).toContain(id);
  });

  it("a speaker gets a recommended offering in every ecosystem that has one", () => {
    for (const eco of ECO_WITH_SPEAKER) {
      const r = plan(oneRoom([{ needId: "voice-speaker" }]), eco);
      expect(r.offerings.length, eco).toBeGreaterThan(0);
      expect(r.offerings.filter((o) => o.recommended), eco).toHaveLength(1);
    }
    for (const eco of ECO_WITH_DISPLAY) {
      expect(plan(oneRoom([{ needId: "voice-display" }]), eco).offerings.length, eco).toBeGreaterThan(0);
    }
  });

  it("only offers speakers made for the chosen ecosystem", () => {
    const brands = (eco: string) => plan(oneRoom([{ needId: "voice-speaker" }]), eco).offerings.map((o) => o.brand);
    expect(brands("amazon-alexa").every((b) => b === "Amazon")).toBe(true);
    expect(brands("google-home").every((b) => b === "Google")).toBe(true);
    expect(brands("apple-home").every((b) => b === "Apple")).toBe(true);
  });

  it("an ecosystem with no matching speaker warns instead of failing", () => {
    const r = plan(oneRoom([{ needId: "voice-display" }]), "apple-home");
    expect(r.offerings).toHaveLength(0);
    expect(r.warnings.map((w) => w.code)).toContain("UNSUPPORTED_PROTOCOL");
  });

  it("speakers that are also hubs name the hub, and the price matches the hub's", () => {
    const hubSpeakers = defaultCatalog.products.filter((p) => p.actsAsHub);
    expect(hubSpeakers.length).toBeGreaterThanOrEqual(3);
    for (const p of hubSpeakers) {
      const hub = hubOf(p.actsAsHub!);
      expect(hub, p.id).toBeDefined();
      expect(p.price.amount, p.id).toBe(hub.price.amount);
      expect(hub.worksWith, p.id).toEqual(p.ecosystems);
    }
  });

  it("a speaker that is a hub counts once: no separate hub is bought or charged", () => {
    // A Thread door sensor in Apple Home needs a hub; the room's speaker (HomePod mini) is that hub.
    const home = oneRoom([{ needId: "voice-speaker" }, { needId: "door-window-open" }]);
    const withSpeaker = plan(home, "apple-home");
    const rec = withSpeaker.offerings.find((o) => o.recommended && o.slotId.includes("voice-speaker"))!;
    expect(rec.actsAsHub).toBe("hub-homepod-mini");
    const hub = withSpeaker.requiredHubs.find((h) => h.hubId === "hub-homepod-mini");
    if (hub) {
      expect(hub.price).toBe(0);
      expect(hub.includedInSlotId).toBe(rec.slotId);
      expect(hub.reason).toMatch(/counted once/);
    }
    const sensorOnly = plan(oneRoom([{ needId: "door-window-open" }]), "apple-home");
    const hubCost = sensorOnly.totals.hubs;
    expect(withSpeaker.totals.hubs).toBeLessThan(hubCost || Infinity);
    const total = withSpeaker.totals.home.recommended;
    const lines = withSpeaker.offerings.filter((o) => o.recommended).reduce((s, o) => s + o.lineTotal, 0);
    expect(total).toBeCloseTo(lines + withSpeaker.totals.hubs, 2);
  });

  it("prefers the speaker that is also the hub when the plan needs that hub anyway", () => {
    const home = oneRoom([{ needId: "voice-speaker" }, { needId: "door-window-open" }]);
    for (const eco of ["apple-home", "amazon-alexa"]) {
      const r = plan(home, eco);
      expect(r.requiredHubs.length, eco).toBeGreaterThan(0);
      const rec = r.offerings.find((o) => o.recommended && o.slotId.includes("voice-speaker"))!;
      expect(rec.actsAsHub, eco).not.toBeNull();
    }
    // Google's speakers are not hubs, but its Nest Hub display is.
    const g = plan(oneRoom([{ needId: "voice-display" }, { needId: "door-window-open" }]), "google-home");
    expect(g.offerings.find((o) => o.recommended && o.slotId.includes("voice-display"))!.actsAsHub).toBe("hub-nest-hub-2");
  });

  it("new products are not claimed as checked and skip the weekly price search", () => {
    const voiceClasses = ["smart-speaker", "smart-display"];
    const raw = JSON.parse(readFileSync(new URL("../../../data/products.json", import.meta.url), "utf8")) as Array<{ id: string; deviceClass: string; priceSearch?: boolean }>;
    const voice = raw.filter((p) => voiceClasses.includes(p.deviceClass));
    expect(voice.length).toBeGreaterThanOrEqual(8);
    for (const p of voice) expect(p.priceSearch, p.id).toBe(false);
    for (const p of defaultCatalog.products.filter((p) => voiceClasses.includes(p.deviceClass))) {
      expect(p.price.isExample, p.id).toBe(true);
      expect(p.datasheet, p.id).toBeNull();
    }
  });

  it("plug-in only: asking for permanent falls back with a warning, never an electrician flag", () => {
    const r = plan(oneRoom([{ needId: "voice-speaker", installPreference: "permanent" }]), "amazon-alexa");
    expect(r.warnings.map((w) => w.code)).toContain("INSTALL_FALLBACK");
    expect(r.warnings.map((w) => w.code)).not.toContain("ELECTRICIAN");
  });
});
