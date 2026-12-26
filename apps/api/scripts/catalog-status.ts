/**
 * Report which catalog products need re-checking.
 * Usage: npm run catalog:status [-- --links] [--html out.html] [--max-age 90]
 *   --links     also fetch each datasheet/store link and list the dead ones
 * Writes a Markdown summary to $GITHUB_STEP_SUMMARY when set. Always exits 0: stale data is a
 * to-do list, not a build failure.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { catalogStatus, checkLinks, defaultCatalog, renderStatusHtml, renderStatusMarkdown } from "@shp/engine";

const args = process.argv.slice(2);
const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const today = new Date().toISOString().slice(0, 10);
const status = catalogStatus(defaultCatalog.products, today, Number(opt("--max-age") ?? 90));
let md = renderStatusMarkdown(status);

if (args.includes("--links")) {
  const links = status.rows
    .filter((r) => r.status !== "discontinued")
    .flatMap((r) => [r.datasheet, r.link].filter((u): u is string => !!u).map((url) => ({ id: r.id, url })));
  const dead = await checkLinks(links, async (url) => {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15_000), headers: { "user-agent": "smart-home-planner-link-check" } });
    return { status: res.status };
  });
  md += `\n### Dead links\n\n` + (dead.length ? dead.map((d) => `- ${d.id}: ${d.url} (${d.reason})`).join("\n") : "None found.") + "\n";
  for (const d of dead) console.log(`::warning::${d.id}: ${d.url} ${d.reason}`);
}

console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
const html = opt("--html");
if (html) {
  const out = resolve(html);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderStatusHtml(status));
  console.log(`Wrote ${out}`);
}
