import type { Product } from "./schema";

export type VerificationStatus = "verified" | "stale" | "unchecked" | "discontinued";

export interface StatusRow {
  id: string;
  name: string;
  brand: string;
  lastVerified: string;
  ageDays: number;
  status: VerificationStatus;
  datasheet: string | null;
  link: string | null;
}

export interface CatalogStatus {
  today: string;
  maxAgeDays: number;
  rows: StatusRow[];
  /** Stale or unchecked products, oldest verification first. */
  needsAttention: StatusRow[];
}

const DAY = 86_400_000;
const parse = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) throw new Error(`expected YYYY-MM-DD, got "${d}"`);
  return Date.parse(d);
};

/**
 * How recently each product's facts were checked against the manufacturer.
 * Stale: lastVerified is more than `maxAgeDays` ago. Unchecked: no datasheet recorded.
 * Discontinued products are records only and never need attention. This is about product
 * facts; store prices have their own freshness.
 */
export function catalogStatus(products: Product[], today: string, maxAgeDays = 90): CatalogStatus {
  const now = parse(today);
  const rows: StatusRow[] = products.map((p) => {
    const ageDays = Math.round((now - parse(p.lastVerified)) / DAY);
    const status: VerificationStatus = p.discontinued ? "discontinued" : ageDays > maxAgeDays ? "stale" : p.datasheet ? "verified" : "unchecked";
    return { id: p.id, name: p.name, brand: p.brand, lastVerified: p.lastVerified, ageDays, status, datasheet: p.datasheet, link: p.link };
  });
  const needsAttention = rows.filter((r) => r.status === "stale" || r.status === "unchecked").sort((a, b) => b.ageDays - a.ageDays);
  return { today, maxAgeDays, rows, needsAttention };
}

const summary = (s: CatalogStatus) =>
  `${s.needsAttention.length} of ${s.rows.length} products need attention (older than ${s.maxAgeDays} days, or no datasheet) as of ${s.today}.`;

export function renderStatusMarkdown(s: CatalogStatus): string {
  const lines = [`## Catalog verification`, "", summary(s), ""];
  if (s.needsAttention.length) {
    lines.push("| Product | Last verified | Age (days) | Status |", "| --- | --- | --- | --- |");
    for (const r of s.needsAttention) lines.push(`| ${r.id} | ${r.lastVerified} | ${r.ageDays} | ${r.status} |`);
  }
  return lines.join("\n") + "\n";
}

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

/** A standalone page for the static site. */
export function renderStatusHtml(s: CatalogStatus): string {
  const rows = [...s.rows].sort((a, b) => b.ageDays - a.ageDays);
  const body = rows
    .map(
      (r) =>
        `<tr class="${r.status}"><td>${esc(r.brand)}</td><td>${esc(r.name)}<br><small>${esc(r.id)}</small></td><td>${r.lastVerified}</td><td>${r.ageDays}</td><td>${r.status}</td><td>${
          r.datasheet ? `<a href="${esc(r.datasheet)}">datasheet</a>` : "none"
        }</td></tr>`,
    )
    .join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Catalog verification status</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font:16px system-ui;margin:2rem auto;max-width:60rem;padding:0 1rem}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;padding:.4rem;text-align:left}tr.stale td:nth-child(5),tr.unchecked td:nth-child(5){color:#b00;font-weight:600}tr.discontinued{color:#777}</style></head>
<body><h1>Catalog verification status</h1><p>${esc(summary(s))}</p>
<table><thead><tr><th>Brand</th><th>Product</th><th>Last verified</th><th>Age (days)</th><th>Status</th><th>Source</th></tr></thead><tbody>
${body}
</tbody></table>
<p>Prices are tracked separately. To add or fix a product, see CONTRIBUTING.md.</p></body></html>
`;
}
