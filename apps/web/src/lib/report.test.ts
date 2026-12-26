import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROBLEMS, feedbackUrl, reportPreview, reportUrl, type Report } from "./report";

const base: Report = { productId: "hue-a19", productName: "Philips Hue A19", ecosystem: "Alexa", lastVerified: "2026-12-01", problem: PROBLEMS[0]!, details: "Does not show up in the Alexa app." };
const template = (f: string) => readFileSync(new URL(`../../../../.github/ISSUE_TEMPLATE/${f}`, import.meta.url), "utf8");
const ids = (yml: string) => [...yml.matchAll(/^\s+id: (\w+)$/gm)].map((m) => m[1]!);

describe("report link", () => {
  const url = new URL(reportUrl(base));

  it("opens a new issue on this repo with the compatibility template", () => {
    expect(url.origin + url.pathname).toBe("https://github.com/JebadiahParillo/SmartHomePlanner/issues/new");
    expect(url.searchParams.get("template")).toBe("compatibility-report.yml");
  });

  it("carries only the product, the ecosystem, the problem, the date and the person's words", () => {
    const keys = [...url.searchParams.keys()].filter((k) => k !== "template" && k !== "title" && k !== "labels");
    expect(keys.sort()).toEqual(["details", "ecosystem", "lastVerified", "problem", "product"]);
    expect(url.searchParams.get("product")).toBe("hue-a19");
    expect(url.searchParams.get("details")).toBe(base.details);
  });

  it("every prefilled key is a field in the issue template", () => {
    const field = ids(template("compatibility-report.yml"));
    for (const k of url.searchParams.keys()) if (!["template", "title", "labels"].includes(k)) expect(field, k).toContain(k);
  });

  it("every problem is an option in the template dropdown", () => {
    for (const p of PROBLEMS) expect(template("compatibility-report.yml")).toContain(p);
  });

  it("keeps the link short enough for GitHub by trimming a long note", () => {
    expect(reportUrl({ ...base, details: "x".repeat(5000) }).length).toBeLessThan(2000);
  });

  it("previews exactly what the link carries", () => {
    const text = reportPreview(base);
    for (const v of [base.productId, base.ecosystem, base.problem, base.details, base.lastVerified]) expect(text).toContain(v);
  });
});

describe("feedback link", () => {
  it("uses the feedback template and carries nothing but the person's words", () => {
    const u = new URL(feedbackUrl("Love it"));
    expect(u.searchParams.get("template")).toBe("feedback.yml");
    expect([...u.searchParams.keys()].sort()).toEqual(["labels", "message", "template", "title"]);
    expect(ids(template("feedback.yml"))).toContain("message");
  });
});
