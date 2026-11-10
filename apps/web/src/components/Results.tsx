import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Card, Chip, Drawer, Label, NumberField, Skeleton, Tabs, Tooltip, toast } from "@heroui/react";
import { AlertTriangle, ExternalLink, Info, Radio as RadioIcon, Store, Zap } from "lucide-react";
import { defaultCatalog, type Offering, type PlanResult, type PlanWarning } from "@shp/engine";
import { fetchLivePrices, type PriceResponse } from "../lib/api";
import type { PickSummary } from "../lib/picks";
import { iconForNeed } from "../lib/icons";
import { AnimatedMoney, money } from "./controls";

const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));
const protocolName = new Map(defaultCatalog.protocols.map((p) => [p.id, p.name]));

const warningHelp: Record<PlanWarning["code"], string> = {
  ELECTRICIAN: "Hardwired work. Turn off the breaker, and check local code — many places require a licensed electrician.",
  NEUTRAL_UNKNOWN: "Open the switch box (power off) and look for a bundle of white wires. Set the room's neutral answer to narrow the list.",
  THREE_WAY_WIRING: "This light is controlled from two places. Follow the product's 3-way instructions.",
  INSTALL_FALLBACK: "Nothing fit your temporary/permanent choice, so the planner used the other type.",
  NO_MATCH: "Nothing in the sample catalog fits. Try a different install type or ecosystem.",
  UNSUPPORTED_PROTOCOL: "Products exist, but none work with this ecosystem. Try another ecosystem.",
};

interface Props {
  result: PlanResult;
  summary: PickSummary;
  onPick: (slotId: string, productId: string) => void;
  onLivePrice: (productId: string, price: number) => void;
  livePrices: Record<string, number>;
  apiOnline: boolean;
}

export function Results({ result, summary, onPick, onLivePrice, livePrices, apiOnline }: Props) {
  const [tab, setTab] = useState<string>("all");
  const [priceFor, setPriceFor] = useState<Offering | null>(null);
  const rooms = result.totals.rooms;
  useEffect(() => {
    if (tab !== "all" && !rooms.some((r) => r.roomId === tab)) setTab("all");
  }, [rooms, tab]);

  const slotsIn = (roomId: string | "all") => result.slots.filter((s) => roomId === "all" || s.roomId === roomId);

  return (
    <div className="space-y-4">
      <WarningStrip warnings={result.warnings} />
      <HubCards summary={summary} />

      <Tabs selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <Tabs.ListContainer className="overflow-x-auto">
          <Tabs.List aria-label="Rooms">
            <Tabs.Tab id="all">
              All rooms
              <Tabs.Indicator />
            </Tabs.Tab>
            {summary.rooms.map((r) => (
              <Tabs.Tab key={r.roomId} id={r.roomId}>
                <Tabs.Separator />
                {r.roomName}
                <span className="ml-1.5 text-xs tabular-nums opacity-70">{money(r.total)}</span>
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
        {["all", ...summary.rooms.map((r) => r.roomId)].map((id) => (
          <Tabs.Panel key={id} id={id} className="space-y-3 pt-3">
            {slotsIn(id).length === 0 && <p className="text-sm text-muted">No devices yet.</p>}
            {slotsIn(id).map((slot) => {
              const Icon = iconForNeed(slot.needId);
              const offers = result.offerings.filter((o) => o.slotId === slot.id);
              const pick = summary.picks.get(slot.id);
              return (
                <motion.div key={slot.id} layout className="rounded-2xl border border-border bg-surface p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Icon size={18} className="text-accent" />
                    <span className="font-medium">
                      {slot.needLabel} <span className="text-muted">×{slot.quantity}</span>
                    </span>
                    {id === "all" && <Chip size="sm" variant="tertiary">{slot.roomName}</Chip>}
                    <Chip size="sm" variant="soft" color={slot.installType === "permanent" ? "warning" : "default"}>
                      {slot.installType}
                    </Chip>
                    {slot.threeWay && <Chip size="sm" variant="soft">3-way</Chip>}
                    <span className="ml-auto text-sm">
                      {pick ? <AnimatedMoney value={pick.lineTotal} /> : <span className="text-danger">no match</span>}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {offers.map((o) => (
                      <OfferingTile
                        key={o.productId}
                        o={o}
                        selected={pick?.offering.productId === o.productId}
                        livePrice={livePrices[o.productId]}
                        onSelect={() => onPick(slot.id, o.productId)}
                        onLive={() => setPriceFor(o)}
                        apiOnline={apiOnline}
                      />
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </Tabs.Panel>
        ))}
      </Tabs>

      <LivePriceDrawer
        offering={priceFor}
        onClose={() => setPriceFor(null)}
        onUse={(price) => {
          if (!priceFor) return;
          onLivePrice(priceFor.productId, price);
          toast.success(`Using ${money(price)} for ${priceFor.name}`);
          setPriceFor(null);
        }}
      />
    </div>
  );
}

function OfferingTile({
  o,
  selected,
  livePrice,
  onSelect,
  onLive,
  apiOnline,
}: {
  o: Offering;
  selected: boolean;
  livePrice?: number;
  onSelect: () => void;
  onLive: () => void;
  apiOnline: boolean;
}) {
  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className={`relative flex cursor-pointer flex-col gap-1 rounded-xl border-2 p-2.5 text-xs outline-none transition focus-visible:ring-2 focus-visible:ring-focus ${
        selected ? "border-accent bg-accent-soft shadow-[0_0_20px_-8px_var(--accent)]" : "border-border bg-surface-secondary hover:border-accent/50"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <Chip size="sm" variant="soft" color={o.tier === "premium" ? "accent" : o.tier === "mid" ? "default" : "success"}>
          {o.tier}
        </Chip>
        <AnimatePresence>
          {selected && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="font-semibold text-accent">
              Your pick
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <p className="text-sm font-medium leading-snug">{o.name}</p>
      <p className="flex items-center gap-1 text-muted">
        <RadioIcon size={12} />
        {protocolName.get(o.protocolUsed)}
        {o.via.kind === "hub" && ` via ${hubName.get(o.via.hubId)?.replace(/\s*\(.*\)/, "")}`}
      </p>
      {o.needsExtraHub && (
        <p className="flex items-center gap-1 text-warning">
          <Zap size={12} /> Adds a hub
        </p>
      )}
      <div className="mt-auto flex items-end justify-between gap-1 pt-1">
        <div>
          {livePrice !== undefined ? (
            <>
              <span className="text-base font-semibold">{money(livePrice)}</span>{" "}
              <span className="text-success">live</span>
              <div className="text-muted line-through">{money(o.unitPrice)} example</div>
            </>
          ) : (
            <>
              <span className="text-base font-semibold">{money(o.unitPrice)}</span>{" "}
              <span className="text-muted">example</span>
            </>
          )}
        </div>
        <Tooltip delay={300}>
          <Tooltip.Trigger>
            <Button
              size="sm"
              variant="tertiary"
              isIconOnly
              aria-label={`Live prices for ${o.name}`}
              onPress={onLive}
            >
              <Store size={14} />
            </Button>
          </Tooltip.Trigger>
          <Tooltip.Content>{apiOnline ? "Check store prices or enter your own" : "Enter a price you found"}</Tooltip.Content>
        </Tooltip>
      </div>
    </motion.div>
  );
}

function LivePriceDrawer({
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

function WarningStrip({ warnings }: { warnings: PlanWarning[] }) {
  if (!warnings.length) return null;
  return (
    <Card>
      <Card.Header>
        <Card.Title className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-warning" /> Heads up
        </Card.Title>
      </Card.Header>
      <Card.Content>
        <ul className="space-y-1.5">
          {warnings.map((w, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <Tooltip delay={200}>
                <Tooltip.Trigger>
                  <button type="button" className="shrink-0 rounded-full">
                    <Chip size="sm" variant="soft" color={w.code === "ELECTRICIAN" ? "danger" : w.severity === "warn" ? "warning" : "default"}>
                      {w.code === "ELECTRICIAN" ? <Zap size={12} className="mr-0.5" /> : <Info size={12} className="mr-0.5" />}
                      {w.code.replace(/_/g, " ").toLowerCase()}
                    </Chip>
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Content className="max-w-xs">{warningHelp[w.code]}</Tooltip.Content>
              </Tooltip>
              <span className={w.code === "ELECTRICIAN" ? "font-medium" : "text-muted"}>{w.message}</span>
            </li>
          ))}
        </ul>
      </Card.Content>
    </Card>
  );
}

function HubCards({ summary }: { summary: PickSummary }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {summary.hubs.length === 0 && (
        <Card className="sm:col-span-2">
          <Card.Content className="text-sm text-muted">No hubs or bridges needed for your picks. 🎉</Card.Content>
        </Card>
      )}
      <AnimatePresence initial={false}>
        {summary.hubs.map((h) => (
          <motion.div key={h.hubId} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <Card className={h.extra ? "ring-1 ring-warning" : ""}>
              <Card.Content className="flex-row items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <RadioIcon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug">{h.name}</p>
                  <p className="text-xs text-muted">{h.extra ? "Added by one of your picks" : "Needed once for the whole home"}</p>
                </div>
                <span className="text-sm tabular-nums">{money(h.price)}</span>
              </Card.Content>
            </Card>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
