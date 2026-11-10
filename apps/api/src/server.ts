import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { suppliers } from "./prices";

const env = process.env;
const port = Number(env.API_PORT ?? 8787);

serve({ fetch: createApp(env).fetch, port, hostname: "127.0.0.1" }, () => {
  console.log(`Price API on http://127.0.0.1:${port}`);
  for (const s of suppliers) console.log(`  ${s.name.padEnd(9)} ${s.isConfigured(env) ? "configured" : "not configured"}`);
});
