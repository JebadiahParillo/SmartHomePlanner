// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { registerServiceWorker, shouldCache } from "./pwa";

const pub = (f: string) => new URL(`../../public/${f}`, import.meta.url);
const manifest = JSON.parse(readFileSync(pub("manifest.webmanifest"), "utf8"));

describe("web app manifest", () => {
  it("is installable and works under any base path", () => {
    expect(manifest.name).toBe("Smart Home Planner");
    expect(manifest.display).toBe("standalone");
    // Relative, so it works at / and at /SmartHomePlanner/.
    expect(manifest.start_url).toBe("./");
    expect(manifest.scope).toBe("./");
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose?.includes("maskable"))).toBe(true);
    for (const i of manifest.icons) expect(() => readFileSync(pub(i.src))).not.toThrow();
  });
});

describe("service worker", () => {
  it("ships a worker file", () => {
    expect(readFileSync(pub("sw.js"), "utf8")).toContain("addEventListener(\"fetch\"");
  });
  it("caches the app and prices but never the live supplier API", () => {
    expect(shouldCache(new URL("https://x.test/SmartHomePlanner/assets/index-abc.js"))).toBe(true);
    expect(shouldCache(new URL("https://x.test/SmartHomePlanner/prices.json"))).toBe(true);
    expect(shouldCache(new URL("https://x.test/api/prices"))).toBe(false);
  });
  it("registers at the base path, and quietly does nothing where unsupported", async () => {
    const register = vi.fn().mockResolvedValue({});
    expect(await registerServiceWorker({ serviceWorker: { register } }, "/SmartHomePlanner/")).toBe(true);
    expect(register).toHaveBeenCalledWith("/SmartHomePlanner/sw.js", { scope: "/SmartHomePlanner/" });
    expect(await registerServiceWorker({}, "/")).toBe(false);
    const fails = { serviceWorker: { register: vi.fn().mockRejectedValue(new Error("no")) } };
    expect(await registerServiceWorker(fails, "/")).toBe(false);
  });
});
