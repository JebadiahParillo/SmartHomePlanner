import { useState } from "react";
import { Button, Chip, Drawer } from "@heroui/react";
import { ExternalLink } from "lucide-react";
import type { Offering } from "@shp/engine";
import { compareOffers, MAX_COMPARE, toggleCompare } from "../lib/compare";

/** Side-by-side specs for 2-3 alternatives in one slot. Unchecked specs are labelled, never shown as fact. */
export function CompareDrawer({
  slotLabel,
  offers,
  initial,
  isOpen,
  onClose,
  onPick,
}: {
  slotLabel: string;
  offers: Offering[];
  /** Product ids to start with (the current pick first). */
  initial: string[];
  isOpen: boolean;
  onClose: () => void;
  onPick: (productId: string) => void;
}) {
  const [ids, setIds] = useState<string[]>(initial.slice(0, MAX_COMPARE));
  const chosen = ids.map((id) => offers.find((o) => o.productId === id)).filter((o): o is Offering => !!o);
  const table = compareOffers(chosen);
  return (
    <Drawer isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="w-full sm:w-[46rem] sm:max-w-[95vw]">
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>Compare products</Drawer.Heading>
              <p className="text-sm text-muted">{slotLabel} · pick up to {MAX_COMPARE}</p>
            </Drawer.Header>
            <Drawer.Body className="space-y-4">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Products to compare">
                {offers.map((o) => (
                  <Button
                    key={o.productId}
                    size="sm"
                    variant={ids.includes(o.productId) ? "primary" : "tertiary"}
                    aria-pressed={ids.includes(o.productId)}
                    isDisabled={!ids.includes(o.productId) && ids.length >= MAX_COMPARE}
                    onPress={() => setIds((s) => toggleCompare(s, o.productId))}
                  >
                    {o.name}
                  </Button>
                ))}
              </div>
              {chosen.length < 2 ? (
                <p className="text-sm text-muted">Choose at least two products to compare.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead>
                      <tr>
                        <th className="w-28 p-2"><span className="sr-only">Feature</span></th>
                        {table.columns.map((c) => (
                          <th key={c.productId} className="p-2 align-top">
                            <p className="font-semibold">{c.name}</p>
                            <p className="text-xs font-normal text-muted">{c.brand}</p>
                            {c.verified ? (
                              <Chip size="sm" variant="soft" color="success">checked</Chip>
                            ) : (
                              <Chip size="sm" variant="soft" color="warning">specs unverified</Chip>
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((r) => (
                        <tr key={r.label} className={`border-t border-border ${r.differs ? "bg-surface-secondary" : ""}`}>
                          <th scope="row" className="sticky left-0 bg-surface p-2 text-xs font-medium text-muted">{r.label}</th>
                          {r.cells.map((c, i) => (
                            <td key={table.columns[i]!.productId} className="p-2">
                              {c.text}
                              {r.kind === "spec" && !c.verified && <span className="ml-1 text-xs text-warning" title="Not checked against a datasheet">(unverified)</span>}
                              {c.note && <p className="text-xs text-muted">{c.note}</p>}
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr className="border-t border-border">
                        <th scope="row" className="sticky left-0 bg-surface p-2 text-xs font-medium text-muted">Manufacturer</th>
                        {table.columns.map((c) => (
                          <td key={c.productId} className="p-2 text-xs">
                            {c.datasheet ? (
                              <a className="text-link underline" href={c.datasheet} target="_blank" rel="noreferrer noopener">
                                spec page <ExternalLink size={10} className="inline" />
                              </a>
                            ) : (
                              <span className="text-muted">no spec page on file</span>
                            )}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-t border-border">
                        <th scope="row"><span className="sr-only">Choose</span></th>
                        {table.columns.map((c) => (
                          <td key={c.productId} className="p-2">
                            <Button size="sm" variant="secondary" onPress={() => { onPick(c.productId); onClose(); }}>
                              Use this one
                            </Button>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                  <p className="mt-2 text-xs text-muted">Shaded rows differ between the products.</p>
                </div>
              )}
            </Drawer.Body>
            <Drawer.Footer>
              <Button variant="ghost" onPress={onClose}>Close</Button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
