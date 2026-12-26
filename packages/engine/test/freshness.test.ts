import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { catalogStatus, renderStatusHtml, renderStatusMarkdown } from "../src/freshness";
import type { Product } from "../src/schema";

const base = defaultCatalog.products[0]!;
const make = (over: Partial<Product>): Product => ({ ...base, datasheet: "https://example.com/ds", discontinued: false, lastVerified: "2026-12-01", ...over });
const today = "2026-12-26";

describe("catalogStatus", () => {
  it("marks a recently checked product with a datasheet as verified", () => {
    const [row] = catalogStatus([make({})], today).rows;
    expect(row).toMatchObject({ status: "verified", ageDays: 25 });
  });

  it("marks a product stale once lastVerified is older than the limit", () => {
    const rows = catalogStatus([make({ id: "a", lastVerified: "2026-09-26" }), make({ id: "b", lastVerified: "2026-09-27" })], today, 90).rows;
    expect(rows.map((r) => r.status)).toEqual(["stale", "verified"]);
  });

  it("marks a product with no datasheet unchecked", () => {
    expect(catalogStatus([make({ datasheet: null })], today).rows[0]!.status).toBe("unchecked");
  });

  it("never flags a discontinued product", () => {
    const { rows, needsAttention } = catalogStatus([make({ discontinued: true, datasheet: null, lastVerified: "2020-01-01" })], today);
    expect(rows[0]!.status).toBe("discontinued");
    expect(needsAttention).toEqual([]);
  });

  it("lists stale and unchecked products as needing attention, oldest first", () => {
    const { needsAttention } = catalogStatus(
      [make({ id: "ok" }), make({ id: "new-unchecked", datasheet: null }), make({ id: "old", lastVerified: "2026-01-01" })],
      today,
    );
    expect(needsAttention.map((r) => r.id)).toEqual(["old", "new-unchecked"]);
  });

  it("rejects a bad today", () => {
    expect(() => catalogStatus([], "soon")).toThrow();
  });
});

describe("status reports", () => {
  const status = catalogStatus([make({ id: "ok", name: "Fine <b>" }), make({ id: "old", lastVerified: "2026-01-01" })], today);

  it("markdown lists what needs attention and counts", () => {
    const md = renderStatusMarkdown(status);
    expect(md).toContain("1 of 2");
    expect(md).toMatch(/\| old \|.*stale/);
  });

  it("html escapes names and shows every product", () => {
    const html = renderStatusHtml(status);
    expect(html).toContain("Fine &lt;b&gt;");
    expect(html).not.toContain("Fine <b>");
    expect(html).toContain("old");
  });
});

describe("sample catalog", () => {
  it("has a status row for every product", () => {
    expect(catalogStatus(defaultCatalog.products, today).rows).toHaveLength(defaultCatalog.products.length);
  });
});
