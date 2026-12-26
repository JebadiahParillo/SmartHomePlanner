import { useState } from "react";
import { ExternalLink, ShoppingCart } from "lucide-react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import type { Phases } from "../lib/phases";
import type { Progress } from "../lib/progress";
import { searchUrl, shoppingList, type ShopRow } from "../lib/shopping";
import type { PriceSnapshot } from "../lib/snapshot";
import { money } from "./controls";

function Row({ row }: { row: ShopRow }) {
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-2 ${row.bought ? "opacity-60" : ""}`}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium">
          {row.quantity} × {row.name}
          {row.later && <span className="ml-2 text-xs text-muted">Later</span>}
          {row.bought && <span className="ml-2 text-xs text-muted">Bought</span>}
        </p>
        <p className="text-xs text-muted">{row.priceNote}</p>
      </div>
      <p className="text-sm tabular-nums">{money(row.lineTotal)}</p>
      <a href={row.link.url} target="_blank" rel="noopener noreferrer" className="btn-soft print:hidden">
        <ExternalLink size={14} /> {row.link.label}
        <span className="sr-only"> for {row.name} (opens in a new tab)</span>
      </a>
      {row.link.kind === "maker" && (
        <a href={searchUrl(row.name)} target="_blank" rel="noopener noreferrer" className="btn-soft print:hidden">
          <ExternalLink size={14} /> Search stores
          <span className="sr-only"> for {row.name} (opens in a new tab)</span>
        </a>
      )}
      <span className="hidden break-all text-xs text-muted print:inline">{row.link.url}</span>
    </li>
  );
}

/** One place to see everything to buy, with a link on every row. Always open so it is easy to find. */
export function ShoppingList({ result, summary, snapshot, progress, phases }: { result: PlanResult; summary: PickSummary; snapshot: PriceSnapshot | null; progress: Progress; phases: Phases }) {
  const [hideBought, setHideBought] = useState(false);
  const list = shoppingList(result, summary, snapshot, progress, phases);
  const show = (rows: ShopRow[]) => (hideBought ? rows.filter((r) => !r.bought) : rows);
  const hasBought = list.rooms.some((r) => r.rows.some((x) => x.bought));
  return (
    <section id="shopping-list" aria-labelledby="shopping-list-title" className="title-block space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="shopping-list-title" className="flex items-center gap-2 text-lg font-semibold">
          <ShoppingCart size={18} aria-hidden /> Shopping list
        </h2>
        {hasBought && (
          <label className="flex items-center gap-1.5 text-sm text-muted print:hidden">
            <input type="checkbox" checked={hideBought} onChange={(e) => setHideBought(e.target.checked)} /> Hide items I've bought
          </label>
        )}
      </div>
      <p className="text-sm text-muted">
        Every row has a link. A store listing is a price search result from the last refresh and may be a different product, so check it before you buy. A store search or a maker page is shown when there is no listing yet. Prices without a store listing are examples, not quotes.
      </p>
      {list.hubs.length > 0 && (
        <div>
          <h3 className="label-mono">Buy once for the whole home</h3>
          <ul className="divide-y divide-border">{show(list.hubs).map((r) => <Row key={r.key} row={r} />)}</ul>
        </div>
      )}
      {list.rooms.map((room) => {
        const rows = show(room.rows);
        return rows.length ? (
          <div key={room.roomId}>
            <h3 className="label-mono">{room.roomName}</h3>
            <ul className="divide-y divide-border">{rows.map((r) => <Row key={r.key} row={r} />)}</ul>
          </div>
        ) : null;
      })}
    </section>
  );
}
