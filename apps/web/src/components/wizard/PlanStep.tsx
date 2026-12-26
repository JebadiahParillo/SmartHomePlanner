import { useState } from "react";
import { Dropdown } from "../Dropdown";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "@heroui/react";
import { AlertTriangle, Check, ChevronDown, Copy, Download, Info, Link2, Pencil, Printer, Radio as RadioIcon, ShoppingCart, Store, Zap } from "lucide-react";
import { defaultCatalog, meshAdvice, wifiAdvice, type Guide, type Home, type Offering, type PlanResult, type ProtocolId, type Slot } from "@shp/engine";
import type { PickSummary } from "../../lib/picks";
import { iconForNeed } from "../../lib/icons";
import { NEED_COPY, SUBSCRIPTION_NEEDS } from "../../lib/wizard";
import { plainNotes } from "../../lib/notes";
import { PAIRING_NOTE, pairingChecklist, pairingLines, protocolLabel } from "../../lib/pairing";
import { discontinuedPicks } from "../../lib/swaps";
import { guideFor, guideLines, toolsAndSupplies, toolsLines } from "../../lib/guideText";
import { roomProgress, STATUSES, statusOf, stillToBuy, testLine, type Progress, type Status } from "../../lib/progress";
import { AnimatedMoney, money } from "../controls";
import { csvList, haStarter, planJson, type ExportInput } from "../../lib/exports";
import { LivePriceDrawer } from "../PriceDrawer";
import { CompareDrawer } from "../CompareDrawer";
import { ECOSYSTEM_COPY } from "./Steps";
import { WhyThisWorks } from "../WhyThisWorks";
import { BeyondThePrice } from "../BeyondThePrice";
import { ShoppingList } from "../ShoppingList";
import { buyLink } from "../../lib/shopping";
import type { PriceSnapshot } from "../../lib/snapshot";
import { OutagePanel } from "../OutagePanel";
import { MatterPanel } from "../MatterPanel";
import { matterLines, matterView } from "../../lib/matterCheck";
import { SavingsRebates } from "../SavingsRebates";
import { StarterRoutines } from "../StarterRoutines";
import { Plain } from "../Plain";
import { HandoffPack } from "../HandoffPack";
import { handoffPack } from "../../lib/handoff";
import { hubVariants } from "../../lib/hubVariants";
import { EcosystemCompare } from "../EcosystemCompare";
import { MeshCoverage } from "../MeshCoverage";
import { WifiCheck } from "../WifiCheck";
import { FitCheck } from "../FitCheck";
import { CameraStorage } from "../CameraStorage";
import { SecurityPanel } from "../SecurityPanel";
import { securityFor, securityLines } from "../../lib/securityText";
import { cameraLines, cameraPlan } from "../../lib/cameraText";
import { meshLines } from "../../lib/meshText";
import { wifiLines } from "../../lib/wifiText";
import { ExpertPanel } from "../ExpertPanel";
import type { Bans } from "../../lib/expert";
import { FeedbackLink, ReportProblem } from "../ReportProblem";
import { budgetAdvice, phaseOf, phaseTotals, type Phase, type Phases } from "../../lib/phases";

const hubById = new Map(defaultCatalog.hubs.map((h) => [h.id, h]));
const shortHub = (id: string) => hubById.get(id)?.name.replace(/\s*\(.*\)/, "") ?? id;
const TIER_NAME = { budget: "Save money", mid: "Balanced", premium: "Best quality" } as const;

interface Props {
  home: Home;
  result: PlanResult;
  summary: PickSummary;
  ecosystemId: string;
  fewestHubs: boolean;
  onFewestHubs: (on: boolean) => void;
  onEcosystem: (id: string) => void;
  livePrices: Record<string, number>;
  apiOnline: boolean;
  shareLink: string | null;
  tier: number;
  overrides: Record<string, string>;
  progress: Progress;
  onProgress: (slotId: string, status: Status) => void;
  phases: Phases;
  budget: number | null;
  /** productId → unit price in use (store or typed in), for budget suggestions. */
  prices: Record<string, number>;
  onPhase: (slotIds: string[], phase: Phase) => void;
  onBudget: (budget: number | null) => void;
  onPick: (slotId: string, productId: string) => void;
  onLivePrice: (productId: string, price: number) => void;
  onEdit: (step: "rooms" | "devices", roomId?: string) => void;
  expert: boolean;
  onExpert: (on: boolean) => void;
  bans: Bans;
  onBan: (kind: keyof Bans, value: string) => void;
  onPin: (productId: string) => void;
  /** The store price file, or null when the site has none. */
  snapshot: PriceSnapshot | null;
  /** The device highlighted on the map; shared so the list row lights up too. */
  focusSlotId?: string | null;
  onFocusSlot?: (slotId: string | null) => void;
}

export function PlanStep({ home, result, summary, ecosystemId, fewestHubs, onFewestHubs, onEcosystem, livePrices, apiOnline, shareLink, tier, overrides, phases, budget, prices, onPhase, onBudget, progress, onProgress, onPick, onLivePrice, onEdit, expert, onExpert, bans, onBan, onPin, snapshot, focusSlotId = null, onFocusSlot }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [skipBought, setSkipBought] = useState(false);
  const [packOpen, setPackOpen] = useState(false);
  const guide = guideFor(result, summary);
  const [priceFor, setPriceFor] = useState<Offering | null>(null);
  const notes = plainNotes(result);
  const discontinued = discontinuedPicks(overrides, ecosystemId);
  const hasCams = result.slots.some((s) => SUBSCRIPTION_NEEDS.has(s.needId));
  const ecoFirst = ECOSYSTEM_COPY[ecosystemId]?.title ?? ecosystemId;
  const eco = result.secondEcosystemId ? `${ecoFirst} and ${ECOSYSTEM_COPY[result.secondEcosystemId]?.title ?? result.secondEcosystemId}` : ecoFirst;
  const devices = result.slots.reduce((n, s) => n + s.quantity, 0);
  const totals = phaseTotals(result, summary, phases);
  const advice = budgetAdvice(result, summary, phases, budget, prices);
  const phased = totals.later > 0;

  return (
    <div className="space-y-6">
      {/* Summary first: the one number people came for, with nothing subtracted or hidden. */}
      <div className="title-block grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="text-sm text-muted">
            <Plain>{`One-time cost for ${devices} devices${summary.hubs.length ? ` and ${summary.hubs.length} hub${summary.hubs.length > 1 ? "s" : ""}` : ""}, using ${eco}`}</Plain>
          </p>
          <AnimatedMoney value={summary.total} className="text-4xl font-bold" />
          <p className="mt-1 text-xs text-muted">
            Example prices{Object.keys(livePrices).length ? " mixed with store prices you chose" : ""}. No account, no email, no sales call.
            {hasCams && " Monthly video plans for cameras are not included (see below)."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => copyList(home, result, summary, eco, phases, skipBought ? progress : null, snapshot)} className="btn-soft">
            <Copy size={16} /> Copy list
          </button>
          <a href="#shopping-list" className="btn-soft">
            <ShoppingCart size={16} /> Shopping list
          </a>
          <label className="flex items-center gap-1.5 text-sm text-muted">
            <input type="checkbox" checked={skipBought} onChange={(e) => setSkipBought(e.target.checked)} /> Leave out items I've bought
          </label>
          <button
            type="button"
            disabled={!shareLink}
            onClick={() => shareLink && navigator.clipboard.writeText(shareLink).then(() => toast.success("Link copied"), () => toast.danger("Couldn't copy. Select the link below instead."))}
            className="btn-soft"
          >
            <Link2 size={16} /> Copy link
          </button>
          <button type="button" onClick={() => window.print()} className="btn-soft">
            <Printer size={16} /> Print
          </button>
          <button type="button" onClick={() => setPackOpen(true)} className="btn-soft">
            <Zap size={16} /> Installer pack
          </button>
          {EXPORTS.map((x) => (
            <button key={x.file} type="button" onClick={() => download(x.file, x.type, x.make({ home, ecosystemId, secondEcosystemId: result.secondEcosystemId, tier, fewestHubs, overrides, bans, result, summary, snapshot }))} className="btn-soft">
              <Download size={16} /> {x.label}
            </button>
          ))}
        </div>
      </div>

      {packOpen && <HandoffPack pack={handoffPack(home.name, result, summary)} onClose={() => setPackOpen(false)} />}

      <ShoppingList result={result} summary={summary} snapshot={snapshot} progress={progress} phases={phases} />

      <PhasePanel
        result={result}
        summary={summary}
        phases={phases}
        totals={totals}
        phased={phased}
        budget={budget}
        advice={advice}
        onBudget={onBudget}
        onPhase={onPhase}
        onPick={onPick}
      />

      {shareLink && (
        <label className="flex flex-wrap items-center gap-2 text-sm text-muted print:hidden">
          <span>Share this plan</span>
          <input readOnly value={shareLink} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-foreground" />
        </label>
      )}

      {discontinued.length > 0 && (
        <section aria-label="Discontinued picks" className="space-y-2">
          {discontinued.map((d) => (
            <div key={d.slotId} className="margin-note p-4">
              <span className="label-mono block text-danger">Note</span>
              <p className="font-medium">{d.oldName} is discontinued, so the planner no longer offers it.</p>
              <p className="text-sm text-muted">
                {d.swapName ? `Closest swap: ${d.swapName}. ${d.why}` : d.why} This list has no stock information, so check the store before you buy.
              </p>
              {d.swapId && (
                <button type="button" className="btn-soft mt-2" onClick={() => onPick(d.slotId, d.swapId!)}>
                  Use {d.swapName} instead
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {notes.length > 0 && (
        <section aria-label="Before you buy" className="space-y-2">
          {notes.map((n) => (
            <details
              key={n.code}
              className={`margin-note group p-4 ${n.level === "must" ? "" : "margin-note--fyi"}`}
            >
              <summary className="flex cursor-pointer list-none items-start gap-3">
                {n.code === "ELECTRICIAN" ? (
                  <Zap size={18} className="mt-0.5 shrink-0 text-danger" />
                ) : n.level === "must" ? (
                  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" />
                ) : (
                  <Info size={18} className="mt-0.5 shrink-0 text-muted" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="label-mono block text-danger">{n.level === "must" ? "Note" : "FYI"}</span>
                  <span className="font-medium">{n.title}</span>
                  <span className="block text-sm text-muted">{n.items.join(" · ")}</span>
                </span>
                <ChevronDown size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-2 pl-8 text-sm">{n.detail}</p>
            </details>
          ))}
        </section>
      )}

      {summary.hubs.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Buy once for the whole home</h2>
          <p className="text-sm text-muted">
            A hub is a small box that lets your devices talk to {eco}. You need it once, no matter how many devices use it.
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {summary.hubs.map((h) => (
              <li key={h.hubId} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <RadioIcon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{h.name}</span>
                  <span className="text-xs text-muted">
                    Used by {result.slots.filter((s) => summary.picks.get(s.id)?.offering.via.kind === "hub" && (summary.picks.get(s.id)!.offering.via as { hubId: string }).hubId === h.hubId).reduce((n, s) => n + s.quantity, 0)} of your devices
                    {h.extra && " · added by a product you chose"}
                    {h.coveredBy && ` · your ${h.coveredBy} is this hub, so it is counted once`}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{h.owned ? "You own it" : money(h.price)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <HubChoice home={home} ecosystemId={ecosystemId} secondEcosystemId={result.secondEcosystemId} tier={tier} prices={prices} fewestHubs={fewestHubs} bans={bans} onFewestHubs={onFewestHubs} />

      <label className="flex items-center gap-2 text-sm text-muted print:hidden">
        <input type="checkbox" checked={expert} onChange={(e) => onExpert(e.target.checked)} /> Expert mode: table view, radios, hubs, pin and exclude
      </label>
      {expert && <ExpertPanel result={result} summary={summary} bans={bans} onBan={onBan} onPin={onPin} />}

      <EcosystemCompare bans={bans} home={home} ecosystemId={ecosystemId} secondEcosystemId={result.secondEcosystemId} fewestHubs={fewestHubs} tier={tier} overrides={overrides} prices={prices} livePrices={livePrices} onSwitch={onEcosystem} />

      <MeshCoverage home={home} result={result} />

      <FitCheck result={result} />

      <WifiCheck result={result} />

      <SecurityPanel result={result} summary={summary} />

      <CameraStorage result={result} summary={summary} onPick={onPick} />

      {summary.rooms.map((room) => {
        const slots = result.slots.filter((s) => s.roomId === room.roomId);
        return (
          <section key={room.roomId} className="space-y-2">
            <div className="flex items-baseline gap-3">
              <h2 className="text-lg font-semibold">{room.roomName}</h2>
              <button type="button" onClick={() => onEdit("devices", room.roomId)} className="flex items-center gap-1 text-sm text-accent hover:underline print:hidden">
                <Pencil size={12} /> Edit
              </button>
              {slots.length > 0 && <RoomProgress slots={slots} progress={progress} />}
              {slots.some((s) => summary.picks.has(s.id)) && (
                <button
                  type="button"
                  onClick={() => {
                    const ids = slots.filter((s) => summary.picks.has(s.id)).map((s) => s.id);
                    onPhase(ids, ids.every((id) => phaseOf(phases, id) === "later") ? "now" : "later");
                  }}
                  className="text-sm text-accent hover:underline print:hidden"
                >
                  {slots.filter((s) => summary.picks.has(s.id)).every((s) => phaseOf(phases, s.id) === "later") ? "Move room to Start now" : "Move room to Later"}
                </button>
              )}
              <span className="ml-auto font-semibold tabular-nums">{money(room.total)}</span>
            </div>
            {slots.length === 0 && <p className="text-sm text-muted">No devices in this room.</p>}
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {slots.map((slot) => (
                <LineItem
                  key={slot.id}
                  focused={focusSlotId === slot.id}
                  onFocus={onFocusSlot ? () => onFocusSlot(focusSlotId === slot.id ? null : slot.id) : undefined}
                  ecosystem={eco}
                  slot={slot}
                  offers={result.offerings.filter((o) => o.slotId === slot.id)}
                  summary={summary}
                  livePrices={livePrices}
                  open={open === slot.id}
                  onToggle={() => setOpen((o) => (o === slot.id ? null : slot.id))}
                  onPick={(id) => onPick(slot.id, id)}
                  phase={phaseOf(phases, slot.id)}
                  onPhase={(p) => onPhase([slot.id], p)}
                  onPrices={setPriceFor}
                  apiOnline={apiOnline}
                  status={statusOf(progress, slot.id)}
                  onStatus={(st) => onProgress(slot.id, st)}
                  test={testLine(guide, slot.id)}
                />
              ))}
            </ul>
          </section>
        );
      })}

      <BeyondThePrice result={result} summary={summary} onPick={onPick} />
      <OutagePanel result={result} summary={summary} />
      <MatterPanel result={result} summary={summary} />

      <SavingsRebates result={result} summary={summary} />
      <StarterRoutines result={result} ecosystemName={ecoFirst} />
      <FeedbackLink />

      <WhyThisWorks result={result} summary={summary} />

      <ToolsList result={result} />
      <ConnectGuide result={result} summary={summary} />

      {hasCams && (
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
          <strong className="text-foreground">About camera subscriptions:</strong> many cameras and doorbells work without a plan but
          charge monthly to save video history. Check the product page before you buy. We never fold a subscription into the total.
        </p>
      )}
      <p className="text-xs text-muted">
        Prices are examples from a sample catalog, not quotes. Store prices are keyword matches, so check the listing before buying.
        Permanent electrical work may require a licensed electrician.
      </p>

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

function LineItem({
  slot,
  offers,
  summary,
  livePrices,
  open,
  onToggle,
  onPick,
  phase,
  onPhase,
  onPrices,
  apiOnline,
  status,
  onStatus,
  test,
  ecosystem,
  focused,
  onFocus,
}: {
  focused: boolean;
  onFocus?: () => void;
  ecosystem: string;
  slot: Slot;
  offers: Offering[];
  summary: PickSummary;
  livePrices: Record<string, number>;
  open: boolean;
  onToggle: () => void;
  onPick: (productId: string) => void;
  phase: Phase;
  onPhase: (p: Phase) => void;
  onPrices: (o: Offering) => void;
  apiOnline: boolean;
  status: Status;
  onStatus: (s: Status) => void;
  test: string | null;
}) {
  const Icon = iconForNeed(slot.needId);
  const pick = summary.picks.get(slot.id);
  const title = NEED_COPY[slot.needId]?.title ?? slot.needLabel;
  const [comparing, setComparing] = useState(false);
  return (
    <li data-slot-id={slot.id} aria-current={focused ? "true" : undefined} className={focused ? "bg-accent-soft/60 ring-2 ring-inset ring-accent" : undefined}>
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <button
          type="button"
          onClick={onFocus}
          disabled={!onFocus}
          aria-pressed={focused}
          aria-label={`Show ${title} on the plan`}
          title="Show on the plan"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent print:hidden"
        >
          <Icon size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {slot.quantity > 1 && <span className="tabular-nums">{slot.quantity} × </span>}
            {title}
            {slot.installType === "permanent" && pick?.offering.power === "mains" && (
              <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
                <Zap size={10} /> wiring
              </span>
            )}
          </p>
          {pick ? (
            <p className="truncate text-sm text-muted">
              {pick.offering.name} · {connects(pick.offering)}
              {pick.ownedQuantity > 0 && (
                <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                  {pick.ownedQuantity >= slot.quantity ? "you own it" : `you own ${pick.ownedQuantity}`}
                </span>
              )}
            </p>
          ) : (
            <p className="text-sm text-danger">Nothing found for this — see the note above</p>
          )}
        </div>
        <div className="text-right">
          {pick && <p className="font-semibold tabular-nums">{pick.lineTotal === 0 && pick.ownedQuantity > 0 ? "Owned" : money(pick.lineTotal)}</p>}
          {pick && (
            <button
              type="button"
              aria-pressed={phase === "later"}
              onClick={() => onPhase(phase === "later" ? "now" : "later")}
              className={`mr-3 rounded-full border px-2 py-0.5 text-xs font-medium print:mr-0 ${phase === "later" ? "border-border bg-surface-secondary text-muted" : "border-accent text-accent"}`}
            >
              {phase === "later" ? "Later" : "Start now"}
            </button>
          )}
          {offers.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={onToggle}
              className="text-sm font-medium text-accent hover:underline print:hidden"
            >
              {open ? "Done" : offers.length > 1 ? "Change" : "Details"}
            </button>
          )}
        </div>
      </div>

      {pick && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-3 sm:px-4 print:hidden">
          <Dropdown
            aria-label={`Progress for ${title}`}
            value={status}
            onChange={(v) => onStatus(v as Status)}
            options={STATUSES.map((s) => ({ value: s.id, label: s.label }))}
            className="!w-auto"
          />
          {status !== "to-buy" && test && <span className="text-xs text-muted">Test it: {test}</span>}
        </div>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div role="radiogroup" aria-label={`Options for ${title}`} className="grid gap-2 bg-surface-secondary p-3 sm:grid-cols-3">
              {offers.map((o) => {
                const selected = pick?.offering.productId === o.productId;
                const live = livePrices[o.productId];
                return (
                  <div
                    key={o.productId}
                    className={`flex flex-col gap-1 rounded-xl border-2 bg-surface p-3 text-sm transition ${selected ? "border-accent" : "border-transparent"}`}
                  >
                    <button type="button" role="radio" aria-checked={selected} onClick={() => onPick(o.productId)} className="flex flex-col gap-1 text-left">
                      <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted">
                        {TIER_NAME[o.tier]}
                        {selected && (
                          <span className="flex items-center gap-1 normal-case text-accent">
                            <Check size={14} /> Chosen
                          </span>
                        )}
                      </span>
                      <span className="font-medium">{o.name}</span>
                      <span className="text-xs text-muted">{connects(o)}</span>
                      <span className="mt-1 text-base font-semibold tabular-nums">
                        {money(live ?? o.unitPrice)}
                        <span className="ml-1 text-xs font-normal text-muted">{live !== undefined ? "store price" : "example price"} each</span>
                      </span>
                    </button>
                    {o.actsAsHub && <span className="text-xs text-accent"><Plain>{`Also your ${shortHub(o.actsAsHub)} hub`}</Plain></span>}
                    {o.needsExtraHub && <span className="text-xs text-warning"><Plain>{`Adds a hub (${shortHub((o.via as { hubId: string }).hubId)})`}</Plain></span>}
                    <span className="text-xs text-muted">
                      <Plain>{o.requiresNeutral ? "Needs a neutral wire in the switch box" : o.installType === "permanent" ? "Works without a neutral wire" : ""}</Plain>
                    </span>
                    <button
                      type="button"
                      onClick={() => onPrices(o)}
                      className="mt-1 flex items-center gap-1 self-start text-xs font-medium text-accent hover:underline"
                    >
                      <Store size={12} /> {apiOnline ? "Check store prices" : "Enter a price you found"}
                    </button>
                    {!o.datasheet && (
                      <span className="flex items-center gap-1 self-start text-xs text-muted">
                        <Info size={12} /> Specs not yet checked against the manufacturer
                      </span>
                    )}
                    {o.datasheet && (
                      <a
                        href={o.datasheet}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="flex items-center gap-1 self-start text-xs font-medium text-accent hover:underline"
                      >
                        <Info size={12} /> Manufacturer datasheet
                      </a>
                    )}
                    <ReportProblem productId={o.productId} productName={o.name} ecosystem={ecosystem} lastVerified={o.lastVerified} />
                  </div>
                );
              })}
            </div>
            {offers.length > 1 && (
              <div className="bg-surface-secondary px-3 pb-3 print:hidden">
                <button type="button" onClick={() => setComparing(true)} className="text-sm font-medium text-accent hover:underline">
                  Compare side by side
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {comparing && (
        <CompareDrawer
          slotLabel={title}
          offers={offers}
          initial={[pick?.offering.productId, ...offers.map((o) => o.productId)].filter((x, i, a): x is string => !!x && a.indexOf(x) === i).slice(0, 2)}
          isOpen
          onClose={() => setComparing(false)}
          onPick={onPick}
        />
      )}
    </li>
  );
}

function RoomProgress({ slots, progress }: { slots: Slot[]; progress: Progress }) {
  const r = roomProgress(slots, progress);
  return (
    <span className="text-xs text-muted print:hidden" aria-label="Room progress">
      {r.bought} of {r.total} bought · {r.installed} installed · {r.paired} paired
    </span>
  );
}

function ToolsList({ result }: { result: PlanResult }) {
  const t = toolsAndSupplies(result);
  if (!t.items.length) return null;
  return (
    <section className="space-y-3 break-before-page" aria-label="Tools and supplies">
      <h2 className="text-lg font-semibold">Tools and supplies</h2>
      {t.safetyNote && (
        <p className="margin-note flex items-start gap-2 rounded-2xl border border-border bg-surface p-3 text-sm">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" /> <span>{t.safetyNote}</span>
        </p>
      )}
      <ul className="space-y-1 rounded-2xl border border-border bg-surface p-4 text-sm">
        {t.items.map((i) => (
          <li key={i.item}>
            ☐ {i.item}
            {i.optional && <span className="text-muted"> (optional)</span>}
            <span className="text-muted"> · for {i.usedFor.join(", ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Connection types of the devices in the guide, in the order they first appear. */
function pickedProtocols(result: PlanResult, guide: Guide): ProtocolId[] {
  const out: ProtocolId[] = [];
  for (const d of guide.devices) {
    const o = result.offerings.find((x) => x.slotId === d.slotId && x.productId === d.productId);
    if (o && !out.includes(o.protocolUsed)) out.push(o.protocolUsed);
  }
  return out;
}

function ConnectGuide({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const guide = guideFor(result, summary);
  if (!guide.devices.length) return null;
  const protocols = pickedProtocols(result, guide);
  const Steps = ({ steps }: { steps: string[] }) => (
    <ol className="list-decimal space-y-0.5 pl-5 text-sm text-muted">
      {steps.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ol>
  );
  return (
    <section className="space-y-3 break-before-page">
      <h2 className="text-lg font-semibold">How to connect everything</h2>
      {guide.hubs.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-border bg-surface p-4">
          <h3 className="font-medium">Set up your hubs first</h3>
          {guide.hubs.map((h) => (
            <div key={h.hubId}>
              <p className="text-sm font-medium">{h.name}</p>
              <Steps steps={h.steps} />
            </div>
          ))}
        </div>
      )}
      {protocols.length > 0 && (
        <details className="rounded-2xl border border-border bg-surface p-4" data-testid="pairing-help">
          <summary className="cursor-pointer font-medium">First pairing: setup codes and QR codes</summary>
          <p className="mt-2 text-sm text-muted">{PAIRING_NOTE}</p>
          {protocols.map((p) => (
            <div key={p} className="mt-3">
              <p className="text-sm font-medium">{protocolLabel(p)}</p>
              <ul className="space-y-0.5 text-sm text-muted">
                {pairingChecklist(p).map((c) => (
                  <li key={c}>☐ {c}</li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      )}
      {guide.rooms.map((room) => (
        <div key={room.roomId} className="space-y-2 rounded-2xl border border-border bg-surface p-4">
          <h3 className="font-medium">{room.roomName}</h3>
          {guide.devices
            .filter((d) => d.roomId === room.roomId)
            .map((d) => (
              <div key={d.slotId}>
                <p className="text-sm font-medium">{d.name}</p>
                <Steps steps={d.steps} />
              </div>
            ))}
          <ul className="space-y-0.5 text-sm">
            {room.checklist.map((c) => (
              <li key={c}>☐ {c}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const EXPORTS: Array<{ label: string; file: string; type: string; make: (i: ExportInput) => string }> = [
  { label: "CSV", file: "smart-home-list.csv", type: "text/csv", make: csvList },
  { label: "JSON", file: "smart-home-plan.json", type: "application/json", make: planJson },
  { label: "Home Assistant", file: "home-assistant-starter.yaml", type: "text/yaml", make: haStarter },
];

function download(file: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement("a"), { href: url, download: file });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast.success(`Saved ${file}`);
}

function connects(o: Offering): string {
  return o.via.kind === "hub" ? `works through ${shortHub(o.via.hubId)}` : "connects directly, no hub";
}

/** `progress` is given when the person wants items they already bought left out. */
function copyList(home: Home, result: PlanResult, summary: PickSummary, eco: string, phases: Phases, progress: Progress | null, snapshot: PriceSnapshot | null) {
  const lines = [`${home.name} — smart home plan (${eco})`, ""];
  if (summary.hubs.length) {
    lines.push("Buy once:");
    for (const h of summary.hubs) {
      lines.push(`  - ${h.name}: ${h.owned ? "owned" : money(h.price)}`);
      if (!h.owned) lines.push(`      ${buyLink({ id: h.hubId, name: h.name }, snapshot).url}`);
    }
    lines.push("");
  }
  for (const r of summary.rooms) {
    lines.push(`${r.roomName}:`);
    const mine = result.slots.filter((x) => x.roomId === r.roomId);
    for (const s of progress ? stillToBuy(mine, progress) : mine) {
      const p = summary.picks.get(s.id);
      const own = p && p.ownedQuantity > 0 ? (p.ownedQuantity >= s.quantity ? " (owned)" : ` (${p.ownedQuantity} owned)`) : "";
      lines.push(`  - ${s.quantity} × ${p?.offering.name ?? `${s.needLabel} (nothing found)`}${own}${p ? `: ${money(p.lineTotal)}` : ""}${p && phaseOf(phases, s.id) === "later" ? " [Later]" : ""}`);
      if (p) {
        const l = buyLink({ id: p.offering.productId, name: p.offering.name, datasheet: p.offering.datasheet }, snapshot);
        lines.push(`      ${l.kind === "listing" ? "Store listing" : l.kind === "maker" ? "Maker page (not a store)" : "Search stores"}: ${l.url}`);
      }
    }
  }
  const t = phaseTotals(result, summary, phases);
  if (t.later > 0 && !progress) lines.push("", `Start now: ${money(t.now)} (hubs included). Later: ${money(t.later)}.`);
  const total = progress
    ? summary.hubs.reduce((n, h) => n + h.price, 0) + stillToBuy(result.slots, progress).reduce((n, s) => n + (summary.picks.get(s.id)?.lineTotal ?? 0), 0)
    : summary.total;
  lines.push("", `${progress ? "Still to buy" : "Total"}: ${money(total)} (example prices; permanent electrical work may require a licensed electrician)`);
  const mesh = [...meshLines(meshAdvice(result, home)), ...wifiLines(wifiAdvice(result))];
  const cams = cameraPlan(result, summary, "1080p");
  const sec = securityFor(result, summary);
  const matter = matterLines(matterView(result, summary));
  lines.push("", ...toolsLines(toolsAndSupplies(result)), ...guideLines(guideFor(result, summary)), "", ...pairingLines(pickedProtocols(result, guideFor(result, summary))), ...(mesh.length ? ["", ...mesh] : []), ...(cams ? ["", ...cameraLines(cams)] : []), ...(matter.length ? ["", ...matter] : []), ...(sec ? ["", ...securityLines(sec)] : []));
  const text = lines.join("\n");
  navigator.clipboard
    ?.writeText(text)
    .then(() => toast.success("Copied your list", { description: "Paste it into a note, email or message." }))
    .catch(() => toast("Couldn't copy. Use Print instead."));
}

function PhasePanel({
  result,
  summary,
  phases,
  totals,
  phased,
  budget,
  advice,
  onBudget,
  onPhase,
  onPick,
}: {
  result: PlanResult;
  summary: PickSummary;
  phases: Phases;
  totals: ReturnType<typeof phaseTotals>;
  phased: boolean;
  budget: number | null;
  advice: ReturnType<typeof budgetAdvice>;
  onBudget: (b: number | null) => void;
  onPhase: (slotIds: string[], phase: Phase) => void;
  onPick: (slotId: string, productId: string) => void;
}) {
  const label = (slotId: string) => {
    const s = result.slots.find((x) => x.id === slotId)!;
    return `${s.roomName}: ${NEED_COPY[s.needId]?.title ?? s.needLabel}`;
  };
  return (
    <section aria-label="Buy in phases" className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h2 className="text-lg font-semibold">Buy in phases</h2>
        <p className="text-sm text-muted">
          Mark rooms or items as Later to start smaller. Hubs are bought first, so they count in Start now.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">Start now{summary.hubs.length ? ` (includes ${money(totals.hubs)} of hubs)` : ""}</dt>
          <dd className="text-xl font-semibold tabular-nums">{money(totals.now)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Later</dt>
          <dd className="text-xl font-semibold tabular-nums">{money(totals.later)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">All together</dt>
          <dd className="text-xl font-semibold tabular-nums">{money(summary.total)}</dd>
        </div>
      </dl>
      {phased && (
        <button type="button" onClick={() => onPhase(Object.keys(phases), "now")} className="text-sm text-accent hover:underline print:hidden">
          Move everything back to Start now
        </button>
      )}
      <label className="flex flex-wrap items-center gap-2 text-sm print:hidden">
        <span className="text-muted">Budget for Start now (optional)</span>
        <span className="flex items-center gap-1">
          $
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={10}
            value={budget ?? ""}
            onChange={(e) => onBudget(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
            className="w-28 rounded-xl border border-border bg-surface px-3 py-1.5 tabular-nums"
          />
        </span>
      </label>
      {advice && !advice.over && (
        <p className="text-sm" role="status">
          Under budget: {money(advice.difference)} left for Start now.
        </p>
      )}
      {advice?.over && (
        <div className="space-y-2" role="status">
          <p className="text-sm font-medium text-danger">Over budget by {money(-advice.difference)}.</p>
          <p className="text-sm text-muted">
            {advice.suggestions.length === 0
              ? "Nothing can be cut: the hubs alone cost more than your budget."
              : advice.covered
                ? "These are only suggestions. Nothing has changed. Doing all of them gets Start now within your budget:"
                : "These are only suggestions and nothing has changed. Even doing all of them leaves Start now over your budget, because hubs are bought first:"}
          </p>
          <ul className="space-y-1.5">
            {advice.suggestions.map((x) => (
              <li key={x.slotId} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1">
                  {x.kind === "defer" ? "Move to Later" : "Pick a cheaper one"}: {label(x.slotId)} <span className="text-muted">(saves {money(x.saves)})</span>
                </span>
                <button
                  type="button"
                  className="btn-soft print:hidden"
                  onClick={() => (x.kind === "defer" ? onPhase([x.slotId], "later") : onPick(x.slotId, x.toProductId!))}
                >
                  {x.kind === "defer" ? "Move to Later" : "Use cheaper"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Hub-light vs Cheapest: what each costs, how many hubs it needs, and which one the plan uses. */
function HubChoice({ home, ecosystemId, secondEcosystemId, tier, prices, fewestHubs, bans, onFewestHubs }: { home: Home; ecosystemId: string; secondEcosystemId: string | null; tier: number; prices: Record<string, number>; fewestHubs: boolean; bans: Bans; onFewestHubs: (on: boolean) => void }) {
  const v = hubVariants(home, ecosystemId, tier, prices, {}, bans, secondEcosystemId);
  if (v.hubLight.hubs === 0 && v.cheapest.hubs === 0) return null;
  const card = (title: string, on: boolean, variant: typeof v.hubLight, pick: () => void) => (
    <button
      type="button"
      onClick={pick}
      aria-pressed={on}
      className={`touch rounded-2xl border p-3 text-left ${on ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
    >
      <span className="block font-medium">{title}{on ? " · in your plan" : ""}</span>
      <span className="block text-sm text-muted">
        {variant.hubs === 0 ? "No hubs" : `${variant.hubs} hub${variant.hubs === 1 ? "" : "s"}: ${variant.hubNames.join(", ")}`}
      </span>
      <span className="block font-semibold tabular-nums">{money(variant.total)}</span>
    </button>
  );
  return (
    <section className="space-y-2 print:hidden" aria-label="Fewer hubs or lower price">
      <h2 className="text-lg font-semibold">Fewer hubs or lowest price?</h2>
      <p className="text-sm text-muted">{v.explanation}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {card("Hub-light", fewestHubs, v.hubLight, () => onFewestHubs(true))}
        {card(v.cheapestLabel, !fewestHubs, v.cheapest, () => onFewestHubs(false))}
      </div>
    </section>
  );
}
