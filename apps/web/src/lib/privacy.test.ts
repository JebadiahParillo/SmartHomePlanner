// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { NETWORK_ALLOWED, PRIVACY_PAGE, scanBuilt, scanSource } from "./privacy";

const root = new URL("../../", import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe("scanSource", () => {
  const none = {};
  it("passes plain app code", () => {
    expect(scanSource("src/a.ts", "const x = 1;", none)).toEqual([]);
  });
  it("flags a fetch, beacon, socket or remote image in a file that is not on the list", () => {
    for (const code of ['fetch("/api/x")', "navigator.sendBeacon(u)", "new WebSocket(u)", "new EventSource(u)", "new XMLHttpRequest()", "new Image()", '<img src={u} />', "<iframe src={u} />"]) {
      expect(scanSource("src/a.ts", code, none), code).not.toEqual([]);
    }
  });
  it("accepts those in a file that is on the list", () => {
    expect(scanSource("src/a.ts", 'fetch("/api/x")', { "src/a.ts": "why" })).toEqual([]);
  });
  it("flags a request to another site even from a listed file", () => {
    expect(scanSource("src/a.ts", 'fetch("https://example.com/x")', { "src/a.ts": "why" })).not.toEqual([]);
    expect(scanSource("src/a.ts", "fetch(`//example.com/x`)", { "src/a.ts": "why" })).not.toEqual([]);
  });
  it("flags analytics and tracking names anywhere", () => {
    expect(scanSource("src/a.ts", "gtag('config')", { "src/a.ts": "why" })).not.toEqual([]);
    expect(scanSource("src/a.ts", 'import posthog from "posthog-js"', none)).not.toEqual([]);
  });
});

describe("scanBuilt", () => {
  it("flags a page or style that loads something from another site", () => {
    expect(scanBuilt("index.html", '<script src="https://cdn.example.com/a.js"></script>')).not.toEqual([]);
    expect(scanBuilt("index.html", '<link rel="stylesheet" href="//fonts.example.com/a.css">')).not.toEqual([]);
    expect(scanBuilt("a.css", '@import url("https://fonts.example.com/a.css");')).not.toEqual([]);
    expect(scanBuilt("a.css", "a{background:url(https://x.test/a.png)}")).not.toEqual([]);
  });
  it("flags tracker code in a script", () => {
    expect(scanBuilt("a.js", 'fetch("https://www.google-analytics.com/collect")')).not.toEqual([]);
    expect(scanBuilt("a.js", 'new Image().src="https://stats.g.doubleclick.net/x"')).not.toEqual([]);
  });
  it("doesn't mistake React's onDoubleClick for an ad network", () => {
    expect(scanBuilt("a.js", 'case"onDoubleClick":Aa("dblclick","onDoubleClick")')).toEqual([]);
  });
  it("lets plain links to other sites through, since a link only loads when tapped", () => {
    expect(scanBuilt("a.js", 'const u="https://www.esfi.org/?p=746"; <a href={u}>')).toEqual([]);
    expect(scanBuilt("index.html", '<link rel="manifest" href="manifest.webmanifest"><script type="module" src="./assets/a.js"></script>')).toEqual([]);
  });
});

describe("the app's own files", () => {
  it("only reach the network where the privacy page says they do", () => {
    const files = [...walk(join(root, "src")), ...walk(join(root, "public")), join(root, "index.html")]
      .filter((f) => /\.(ts|tsx|js|html|css)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("lib/privacy.ts"))
      .map((f) => relative(root, f));
    const problems = files.flatMap((f) => scanSource(f, readFileSync(join(root, f), "utf8"), NETWORK_ALLOWED));
    expect(problems).toEqual([]);
  });
  it("lists only files that exist, so the list can't go stale", () => {
    for (const f of Object.keys(NETWORK_ALLOWED)) expect(existsSync(join(root, f)), f).toBe(true);
  });
});

// Runs after `npm run build`; scripts/check builds then re-runs this file.
describe.skipIf(!existsSync(join(root, "dist")))("the built site", () => {
  it("loads nothing from another site and has no tracker code", () => {
    const files = walk(join(root, "dist")).filter((f) => /\.(html|css|js|webmanifest)$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    const problems = files.flatMap((f) => scanBuilt(relative(root, f), readFileSync(f, "utf8")));
    expect(problems).toEqual([]);
  });
});

describe("the privacy page", () => {
  it("makes each promise with a reason, and says no analytics", () => {
    expect(PRIVACY_PAGE.promises.length).toBeGreaterThanOrEqual(5);
    const all = JSON.stringify(PRIVACY_PAGE).toLowerCase();
    expect(all).toContain("analytics");
    expect(all).toContain("no account");
    expect(all).toMatch(/github pages/);
  });
  it("says reports and feedback open a public GitHub issue that you send yourself", () => {
    const all = JSON.stringify(PRIVACY_PAGE).toLowerCase();
    expect(all).toMatch(/prefilled github issue/);
    expect(all).toMatch(/anyone can read it/);
    expect(all).toMatch(/github account/);
    expect(all).toMatch(/github receives what is on the form as soon as the link opens/);
    expect(all).not.toMatch(/nothing is sent until you/);
  });
  it("doesn't overreach: no 'never', 'guarantee', or 'anonymous' claims", () => {
    expect(JSON.stringify(PRIVACY_PAGE).toLowerCase()).not.toMatch(/\bnever\b|guarantee|anonymous|100%/);
  });
  it("names every listed file's purpose in plain words", () => {
    for (const why of Object.values(NETWORK_ALLOWED)) expect(why.length).toBeGreaterThan(15);
  });
});
