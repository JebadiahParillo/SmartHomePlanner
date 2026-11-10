import { useEffect, useState } from "react";
import { Button, Chip, Drawer, Label, NumberField, Skeleton } from "@heroui/react";
import { ExternalLink } from "lucide-react";
import type { Offering } from "@shp/engine";
import { fetchLivePrices, type PriceResponse } from "../lib/api";
import { money } from "./controls";

/** Store prices for one product, plus a box to type in a price you found yourself. */
export function LivePriceDrawer({
  offering,
  onClose,
  onUse,
}: {
  offering: Offering | null;
  onClose: () => void;
  onUse: (price: number) => void;
}) {
  const [data, setData] = useState<PriceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!offering) return;
    const ctrl = new AbortController();
    setData(null);
    setError(null);
    fetchLivePrices(offering.productId, ctrl.signal)
      .then(setData)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      });
    return () => ctrl.abort();
  }, [offering]);

  return (
    <Drawer isOpen={offering !== null} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="sm:max-w-md">
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>Live prices</Drawer.Heading>
              <p className="text-sm text-muted">{offering?.name}</p>
            </Drawer.Header>
            <Drawer.Body className="space-y-4">
              <ManualPrice key={offering?.productId} example={offering?.unitPrice ?? 0} onUse={onUse} />
              {error && (
                <p className="text-sm text-muted">
                  Store lookups unavailable ({error}). You can still enter a price you found above.
                </p>
              )}
              {!data && !error && (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-16 rounded-xl" />
                  ))}
                </div>
              )}
              {data && (
                <>
                  <p className="text-xs text-muted">
                    Searched for “{data.query}”. These are keyword matches — check the title before buying.
                  </p>
                  {data.results.map((r) => (
                    <section key={r.supplier}>
                      <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
                        {r.name}
                        {r.status === "ok" && r.cached && <Chip size="sm" variant="soft">cached</Chip>}
                      </h3>
                      {r.status === "not-configured" && (
                        <p className="text-xs text-muted">
                          Not set up. Add keys to <code>.env</code> —{" "}
                          <a className="text-link underline" href={r.setupUrl} target="_blank" rel="noreferrer">
                            get credentials
                          </a>
                          .
                        </p>
                      )}
                      {r.status === "error" && <p className="text-xs text-danger">{r.message}</p>}
                      {r.status === "ok" && r.offers.length === 0 && <p className="text-xs text-muted">No matching listings.</p>}
                      {r.status === "ok" && (
                        <ul className="space-y-2">
                          {r.offers.map((o) => (
                            <li key={o.url} className="flex items-center gap-3 rounded-xl bg-surface-secondary p-2">
                              {o.imageUrl && <img src={o.imageUrl} alt="" className="size-10 rounded-lg bg-white object-contain" />}
                              <div className="min-w-0 flex-1">
                                <a href={o.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-xs hover:underline">
                                  {o.title} <ExternalLink size={10} className="inline" />
                                </a>
                                <p className="text-xs text-muted">
                                  {o.seller && <span className="font-medium text-foreground">{o.seller}</span>}
                                  {o.seller && o.condition ? " · " : ""}
                                  {o.condition ?? ""}
                                  {o.inStock === false ? " · out of stock" : ""}
                                </p>
                              </div>
                              <div className="text-right">
                                <div className="font-semibold">{money(o.price)}</div>
                                <Button size="sm" variant="secondary" onPress={() => onUse(o.price)}>
                                  Use
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </>
              )}
            </Drawer.Body>
            <Drawer.Footer>
              <Button variant="ghost" onPress={onClose}>
                Close
              </Button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}

/** No API key needed: type in a price you saw in a store or online. */
function ManualPrice({ example, onUse }: { example: number; onUse: (price: number) => void }) {
  const [price, setPrice] = useState<number>(example);
  return (
    <div className="flex items-end gap-2 rounded-xl border border-dashed border-border p-3">
      <NumberField
        value={price}
        onChange={(v) => setPrice(Number.isFinite(v) ? v : 0)}
        minValue={0}
        step={0.01}
        formatOptions={{ style: "currency", currency: "USD" }}
        className="flex-1"
      >
        <Label className="text-xs">Price you found</Label>
        <NumberField.Group>
          <NumberField.Input />
        </NumberField.Group>
      </NumberField>
      <Button size="sm" variant="secondary" isDisabled={!(price > 0)} onPress={() => onUse(price)}>
        Use
      </Button>
    </div>
  );
}
