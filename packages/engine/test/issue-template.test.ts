import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Product } from "../src/schema";

describe("product submission issue template", () => {
  const yml = readFileSync(new URL("../../../.github/ISSUE_TEMPLATE/product-submission.yml", import.meta.url), "utf8");
  const ids = [...yml.matchAll(/^\s+id: (\w+)$/gm)].map((m) => m[1]);
  // Fields a maintainer fills in from the form's other answers rather than asks for.
  const derived = new Set(["id", "price", "priceSearch"]);

  it("asks for every product field, so nothing needs reading the schema", () => {
    for (const key of Object.keys(Product.shape).filter((k) => !derived.has(k))) expect(ids, key).toContain(key);
  });

  it("only asks for real product fields (plus notes)", () => {
    for (const id of ids) expect([...Object.keys(Product.shape), "notes"], id).toContain(id);
  });
});
