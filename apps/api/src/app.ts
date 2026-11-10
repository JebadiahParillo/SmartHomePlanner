import { Hono } from "hono";
import { defaultCatalog } from "@shp/engine";
import { livePrices, suppliers } from "./prices";
import type { FetchLike, SupplierEnv } from "./types";

/** Build the API app. `env` and `fetchImpl` are injectable for tests. */
export function createApp(env: SupplierEnv, fetchImpl: FetchLike = fetch) {
  const app = new Hono();
  const productById = new Map(defaultCatalog.products.map((p) => [p.id, p]));

  app.get("/api/health", (c) => c.json({ ok: true }));

  // Which suppliers are set up. Never returns key values.
  app.get("/api/suppliers", (c) =>
    c.json(
      suppliers.map((s) => ({ id: s.id, name: s.name, configured: s.isConfigured(env), setupUrl: s.setupUrl })),
    ),
  );

  app.get("/api/prices/:productId", async (c) => {
    const product = productById.get(c.req.param("productId"));
    if (!product) return c.json({ error: "Unknown product" }, 404);
    const { query, results } = await livePrices(product, env, fetchImpl);
    return c.json({ productId: product.id, query, fetchedAt: new Date().toISOString(), results });
  });

  return app;
}
