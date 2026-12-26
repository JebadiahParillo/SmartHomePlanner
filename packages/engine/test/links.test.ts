import { describe, expect, it } from "vitest";
import { checkLinks } from "../src/links";

const fake = (statuses: Record<string, number | "throw">) => async (url: string) => {
  const s = statuses[url];
  if (s === "throw" || s === undefined) throw new Error("network");
  return { status: s };
};

describe("checkLinks", () => {
  const urls = [
    { id: "a", url: "https://ok.example/a" },
    { id: "b", url: "https://gone.example/b" },
    { id: "c", url: "https://down.example/c" },
    { id: "d", url: "https://blocked.example/d" },
  ];
  it("reports only 404/410 and unreachable links as dead; 403 and 5xx are not proof", async () => {
    const dead = await checkLinks(urls, fake({ "https://ok.example/a": 200, "https://gone.example/b": 404, "https://down.example/c": "throw", "https://blocked.example/d": 403 }));
    expect(dead.map((d) => d.id)).toEqual(["b", "c"]);
  });
  it("retries a failure once before calling it dead", async () => {
    let calls = 0;
    const flaky = async () => {
      if (++calls === 1) throw new Error("blip");
      return { status: 200 };
    };
    expect(await checkLinks([{ id: "a", url: "https://x.example" }], flaky)).toEqual([]);
    expect(calls).toBe(2);
  });
});
