import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "@heroui/react";
import {
  Apple,
  Baby,
  Bath,
  BedDouble,
  Briefcase,
  Car,
  ChefHat,
  DoorClosed,
  Footprints,
  Globe,
  House,
  KeyRound,
  Droplets,
  WashingMachine,
  Lightbulb,
  Mic,
  Network,
  Plus,
  ShieldCheck,
  Sofa,
  Sparkles,
  Thermometer,
  Trash2,
  Trees,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { defaultCatalog, type Home, type InstallType, type NeutralState, type Room } from "@shp/engine";
import { ownableProducts, setOwnedProduct, toggleOwnedHub } from "../../lib/owned";
import { NEUTRAL_GUIDE, type FigureId } from "../../lib/wiring";
import { advise, lightChoice, setLightAnswer, setLightChoice } from "../../lib/bulbSwitch";
import { iconForNeed } from "../../lib/icons";
import {
  GOALS,
  KITS,
  LIGHT_NEEDS,
  NEED_COPY,
  NEEDS_IN_ORDER,
  ROOM_TEMPLATES,
  countOf,
  hasWiredSwitch,
  leaseReminderFor,
  nextRoomName,
  roomFromTemplate,
  roomSuggestions,
  toggleSuggestion,
  setCount,
  setHousing,
  setWiringOk,
  swapToWired,
  uniqueId,
  type Goal,
  type Kit,
} from "../../lib/wizard";
import { importFromHa, ownedFromImport, roomsFromImport, type HaImport } from "../../lib/haImport";
import {
  PHONE_OPTIONS,
  SPEAKER_OPTIONS,
  suggestEcosystem,
  type Phone,
  type Speaker,
} from "../../lib/ecosystemPick";
import { ChoiceCard, CountPicker, Question, Segmented } from "./ui";
import { Plain } from "../Plain";

const goalIcon: Record<Goal, LucideIcon> = { lights: Lightbulb, security: ShieldCheck, comfort: Thermometer, safety: Droplets, voice: Mic };
const roomIcon: Record<string, LucideIcon> = {
  living: Sofa,
  bedroom: BedDouble,
  kitchen: ChefHat,
  bathroom: Bath,
  office: Briefcase,
  kids: Baby,
  hallway: Footprints,
  entry: DoorClosed,
  garage: Car,
  yard: Trees,
  laundry: WashingMachine,
};

export const ECOSYSTEM_COPY: Record<string, { title: string; blurb: string; icon: LucideIcon }> = {
  "apple-home": { title: "Apple Home", blurb: "Best if you have an iPhone. Uses a HomePod mini or Apple TV as its home base.", icon: Apple },
  "google-home": { title: "Google Home", blurb: "Best for Android phones and Nest speakers or displays.", icon: Globe },
  "amazon-alexa": { title: "Amazon Alexa", blurb: "Best if you use Echo speakers or displays. An Echo can be its home base.", icon: Mic },
  smartthings: { title: "Samsung SmartThings", blurb: "Works with many brands. Uses a SmartThings or Aeotec box to connect them.", icon: Network },
  "home-assistant": { title: "Home Assistant", blurb: "For tinkerers. Works with almost anything and runs in your home, but takes setup.", icon: House },
};

/** Three quick questions that suggest an app. Only suggests: the cards below stay in charge. */
function EcosystemHelper({ ecosystemId, setEcosystemId }: { ecosystemId: string; setEcosystemId: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState<Phone>("iphone");
  const [speaker, setSpeaker] = useState<Speaker>("none");
  const [tinker, setTinker] = useState(false);
  const pick = suggestEcosystem({ phone, speaker, tinker });
  const title = ECOSYSTEM_COPY[pick.ecosystemId]?.title ?? pick.ecosystemId;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mb-3 text-sm font-medium text-accent hover:underline">
        Not sure? Answer 3 quick questions
      </button>
    );
  return (
    <div className="mb-4 space-y-3 rounded-2xl border-2 border-dashed border-border bg-surface p-4" role="group" aria-label="Help me choose an app">
      <div className="grid gap-3 md:grid-cols-3">
        <label className="space-y-1 text-sm">
          <span className="font-medium">What phone do you use?</span>
          <select className="w-full rounded-lg border border-border bg-surface p-2" value={phone} onChange={(e) => setPhone(e.target.value as Phone)}>
            {PHONE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Do you own a voice speaker?</span>
          <select className="w-full rounded-lg border border-border bg-surface p-2" value={speaker} onChange={(e) => setSpeaker(e.target.value as Speaker)}>
            {SPEAKER_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Do you like to tinker?</span>
          <select className="w-full rounded-lg border border-border bg-surface p-2" value={tinker ? "yes" : "no"} onChange={(e) => setTinker(e.target.value === "yes")}>
            <option value="no">No, keep it simple</option>
            <option value="yes">Yes, I enjoy setup</option>
          </select>
        </label>
      </div>
      <p className="text-sm" aria-live="polite">
        <strong>Suggestion: {title}.</strong> {pick.reason}
      </p>
      <div className="flex gap-3 text-sm">
        <button type="button" className="font-medium text-accent hover:underline" onClick={() => setEcosystemId(pick.ecosystemId)}>
          {ecosystemId === pick.ecosystemId ? `${title} is already picked` : `Use ${title}`}
        </button>
        <span className="text-muted">You can pick any other app below.</span>
      </div>
    </div>
  );
}

/** Optional: a second app, for homes where one person uses an iPhone and another uses Android. */
function SecondApp({ ecosystemId, second, setSecond }: { ecosystemId: string; second: string | null; setSecond: (id: string | null) => void }) {
  const others = Object.entries(ECOSYSTEM_COPY).filter(([id]) => id !== ecosystemId);
  return (
    <div className="mt-4 space-y-2 text-sm">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={second !== null}
          onChange={(e) => setSecond(e.target.checked ? others[0]![0] : null)}
        />{" "}
        Also use a second app
      </label>
      <p className="text-muted">
        For a home where people use different phones. Matter lets one device work in two apps. We only suggest devices that work in both, and tell you what each one loses.
      </p>
      {second !== null && (
        <label className="block space-y-1">
          <span className="font-medium">Second app</span>
          <select className="w-full max-w-xs rounded-lg border border-border bg-surface p-2" value={second} onChange={(e) => setSecond(e.target.value)}>
            {others.map(([id, c]) => (
              <option key={id} value={id}>{c.title}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

/* ───────────────────────────── Step 1: Start ───────────────────────────── */

export function StartStep({
  ecosystemId,
  setEcosystemId,
  secondEcosystemId,
  setSecondEcosystemId,
  goals,
  setGoals,
  home,
  setHome,
  tier,
  setTier,
  onKit,
}: {
  ecosystemId: string;
  setEcosystemId: (id: string) => void;
  secondEcosystemId: string | null;
  setSecondEcosystemId: (id: string | null) => void;
  goals: Goal[];
  setGoals: (g: Goal[]) => void;
  home: Home;
  setHome: (fn: (h: Home) => Home) => void;
  tier: number;
  setTier: (t: number) => void;
  onKit: (kit: Kit) => void;
}) {
  const install = home.defaults.installPreference;
  const housing = home.defaults.housing;
  const lease = leaseReminderFor(home);
  return (
    <div className="space-y-10">
      <Question title="Quick start: pick a kit" help="A ready-made plan you can change afterwards. Uses your answer to question 1 below.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {KITS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => onKit(k)}
              className="group flex flex-col gap-1 rounded-2xl border-2 border-dashed border-border bg-surface p-4 text-left transition hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-focus"
            >
              <span className="flex items-center gap-2 font-semibold">
                <Sparkles size={16} className="text-accent" /> {k.title}
              </span>
              <span className="text-sm text-muted">{k.blurb}</span>
              <span className="mt-auto pt-2 text-sm font-medium text-accent group-hover:underline">Use this kit →</span>
            </button>
          ))}
        </div>
      </Question>

      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-border" /> or build your own in 5 questions <span className="h-px flex-1 bg-border" />
      </div>

      <Question n={1} title="Which phone or app will you use?" help="Not sure? Pick the one that matches your phone. You can change this any time.">
        <EcosystemHelper ecosystemId={ecosystemId} setEcosystemId={setEcosystemId} />
        <div role="radiogroup" aria-label="App" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(ECOSYSTEM_COPY).map(([id, c]) => (
            <ChoiceCard
              key={id}
              selected={ecosystemId === id}
              onSelect={() => setEcosystemId(id)}
              icon={<c.icon size={22} />}
              title={c.title}
              blurb={c.blurb}
            />
          ))}
        </div>
        <SecondApp ecosystemId={ecosystemId} second={secondEcosystemId} setSecond={setSecondEcosystemId} />
      </Question>

      <Question n={2} title="What do you want help with?" help="Pick one or more. This decides which devices we suggest for each room.">
        <div className="grid gap-3 md:grid-cols-3">
          {GOALS.map((g) => {
            const Icon = goalIcon[g.id];
            const on = goals.includes(g.id);
            return (
              <ChoiceCard
                key={g.id}
                multi
                selected={on}
                onSelect={() => setGoals(on ? goals.filter((x) => x !== g.id) : [...goals, g.id])}
                icon={<Icon size={22} />}
                title={g.title}
                blurb={g.blurb}
              />
            );
          })}
        </div>
      </Question>

      <Question n={3} title="Do you rent or own?" help="Renters start with plug-in and stick-on devices; owners start with wiring. Nothing is hidden: you can change any room later.">
        <div role="radiogroup" aria-label="Rent or own" className="grid gap-3 md:grid-cols-2">
          <ChoiceCard
            selected={housing === "rent"}
            onSelect={() => setHome((h) => setHousing(h, "rent"))}
            icon={<KeyRound size={22} />}
            title="I rent"
            blurb="Smart bulbs, plugs and stick-on sensors. Nothing to undo when you move."
          />
          <ChoiceCard
            selected={housing === "own"}
            onSelect={() => setHome((h) => setHousing(h, "own"))}
            icon={<House size={22} />}
            title="I own"
            blurb="In-wall switches and a wired doorbell are on the table."
          />
        </div>
        {lease && (
          <p className="margin-note mt-3 p-3 text-sm" role="note">
            {lease}
          </p>
        )}
      </Question>

      <Question n={4} title="Are you comfortable with some wiring?" help="Some jobs may require a licensed electrician.">
        <div role="radiogroup" aria-label="Wiring" className="grid gap-3 md:grid-cols-2">
          <ChoiceCard
            selected={install === "temporary"}
            onSelect={() => setHome((h) => setWiringOk(h, false))}
            icon={<KeyRound size={22} />}
            title="No wiring"
            blurb="Smart bulbs, plugs and stick-on sensors."
          />
          <ChoiceCard
            selected={install === "permanent"}
            onSelect={() => setHome((h) => setWiringOk(h, true))}
            icon={<Wrench size={22} />}
            title="Some wiring is fine"
            blurb="Smart wall switches and a wired doorbell where it makes sense."
          />
        </div>
      </Question>

      <Question n={5} title="What matters more?" help="We pick a product for each spot to match. You can swap any of them on the last step.">
        <div role="radiogroup" aria-label="Budget" className="grid gap-3 md:grid-cols-3">
          {[
            { t: 0, title: "Save money", blurb: "Lowest-cost options that still work well" },
            { t: 1, title: "Balanced", blurb: "Popular, well-reviewed mid-range picks" },
            { t: 2, title: "Best quality", blurb: "Premium brands and extra features" },
          ].map((o) => (
            <ChoiceCard key={o.t} selected={tier === o.t} onSelect={() => setTier(o.t)} title={o.title} blurb={o.blurb} />
          ))}
        </div>
      </Question>

      <OwnedPanel home={home} setHome={setHome} ecosystemId={ecosystemId} />
    </div>
  );
}

/** Optional: tick the hubs and devices you already have so the plan reuses them and doesn't charge for them. */
function OwnedPanel({ home, setHome, ecosystemId }: { home: Home; setHome: (fn: (h: Home) => Home) => void; ecosystemId: string }) {
  const ownedHubs = home.owned?.hubs ?? [];
  const ownedProducts = home.owned?.products ?? [];
  const eco = ECOSYSTEM_COPY[ecosystemId]?.title ?? ecosystemId;
  // Hubs for the chosen app, plus anything already ticked (so switching apps never hides a choice).
  const hubs = defaultCatalog.hubs.filter((h) => h.worksWith.includes(ecosystemId) || ownedHubs.includes(h.id));
  const products = ownableProducts();
  const nameOf = (id: string) => defaultCatalog.products.find((p) => p.id === id)?.name ?? id;
  return (
    <Question
      title="What do you already own? (optional)"
      help="Tick what's already in your home. The plan reuses it and leaves it out of the total."
    >
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Hubs and smart speakers</legend>
        <div className="flex flex-wrap gap-2">
          {hubs.map((h) => {
            const on = ownedHubs.includes(h.id);
            return (
              <button
                key={h.id}
                type="button"
                aria-pressed={on}
                onClick={() => setHome((x) => toggleOwnedHub(x, h.id))}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-accent bg-accent-soft font-medium text-accent" : "border-border bg-surface hover:border-accent"}`}
              >
                {on ? "✓ " : ""}
                {h.name}
              </button>
            );
          })}
        </div>
        {ownedHubs.some((id) => !defaultCatalog.hubs.find((h) => h.id === id)?.worksWith.includes(ecosystemId)) && (
          <p className="text-sm text-muted">Some of what you ticked doesn't work with {eco}. The plan will say which.</p>
        )}
      </fieldset>

      <div className="space-y-2">
        <label className="block text-sm font-medium" htmlFor="owned-add">Smart devices</label>
        <select
          id="owned-add"
          value=""
          onChange={(e) => e.target.value && setHome((x) => setOwnedProduct(x, e.target.value, 1))}
          className="w-full rounded-xl border border-border bg-surface px-3 py-2 sm:w-auto"
        >
          <option value="">Add a device you have…</option>
          {products
            .filter((p) => !ownedProducts.some((o) => o.productId === p.id))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} · {p.name}
              </option>
            ))}
        </select>
        {ownedProducts.length > 0 && (
          <ul className="space-y-1.5">
            {ownedProducts.map((o) => (
              <li key={o.productId} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">{nameOf(o.productId)}</span>
                <CountPicker
                  value={o.quantity ?? 1}
                  max={20}
                  label={`How many ${nameOf(o.productId)} you own`}
                  onChange={(n) => setHome((x) => setOwnedProduct(x, o.productId, n))}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Question>
  );
}

/* ───────────────────────────── Step 2: Rooms ───────────────────────────── */

export function RoomsStep({ home, setHome, goals }: { home: Home; setHome: (fn: (h: Home) => Home) => void; goals: Goal[] }) {
  const [custom, setCustom] = useState("");
  const [ha, setHa] = useState<HaImport | null>(null);
  const readHa = async (file: File | undefined) => {
    if (!file) return;
    setHa(importFromHa(await file.text()));
  };
  const add = (name: string, template = ROOM_TEMPLATES.find((t) => t.name === name)) =>
    setHome((h) => {
      const taken = h.rooms.map((r) => r.id);
      const room = template
        ? roomFromTemplate(template, goals, taken, nextRoomName(template, h.rooms))
        : { id: uniqueId(name, taken), name, needs: [] };
      return { ...h, rooms: [...h.rooms, room] };
    });

  return (
    <div className="space-y-8">
      <Question
        title="Which rooms do you want to make smart?"
        help="Tap a room to add it. Tap again for a second one (Bedroom 2). We tick the usual devices for your goals; tick or untick any of them below."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {ROOM_TEMPLATES.map((t) => {
            const Icon = roomIcon[t.id] ?? House;
            const n = home.rooms.filter((r) => r.name === t.name || r.name.startsWith(`${t.name} `)).length;
            return (
              <motion.button
                key={t.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => add(t.name, t)}
                className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-4 text-center font-medium transition focus-visible:outline-2 focus-visible:outline-focus ${
                  n ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-accent/50"
                }`}
              >
                <Icon size={28} className={n ? "text-accent" : "text-muted"} />
                <span className="text-sm">{t.name}</span>
                {n > 0 ? (
                  <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                    {n}
                  </span>
                ) : (
                  <Plus size={14} className="absolute right-2 top-2 text-muted" />
                )}
              </motion.button>
            );
          })}
        </div>
        <form
          className="flex max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!custom.trim()) return;
            add(custom.trim());
            setCustom("");
          }}
        >
          <input
            aria-label="Another room"
            placeholder="Another room, e.g. Basement"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            className="min-w-0 flex-1 rounded-full border border-field-border bg-field px-4 py-2 text-sm text-field-foreground outline-none focus:border-field-border-focus"
          />
          <button
            type="submit"
            disabled={!custom.trim()}
            className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-40"
          >
            Add
          </button>
        </form>
      </Question>

      <Question
        title="Start from Home Assistant"
        help="Already use Home Assistant? Pick an export of your areas, devices and entities. It is read in this browser and goes nowhere."
      >
        <label className="inline-flex w-fit cursor-pointer items-center rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium hover:border-accent/50 focus-within:outline-2 focus-within:outline-focus">
          Choose a Home Assistant file
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Home Assistant export file"
            className="sr-only"
            onChange={(e) => {
              void readHa(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {ha && !ha.ok && (
          <p role="alert" className="text-sm text-danger">
            {ha.message}
          </p>
        )}
        {ha?.ok && (
          <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm" data-testid="ha-preview">
            <p className="font-medium">Found {ha.rooms.length} {ha.rooms.length === 1 ? "room" : "rooms"}.</p>
            <ul className="space-y-1">
              {ha.rooms.map((r, i) => (
                <li key={i}>
                  <span className="font-medium">{r.name}</span>
                  <span className="text-muted">
                    {r.found.length ? `: ${r.found.map((f) => `${f.label}${f.count > 1 ? ` ×${f.count}` : ""}`).join(", ")}` : ": no devices we recognise"}
                  </span>
                </li>
              ))}
            </ul>
            {ha.unmatched.length > 0 && (
              <div data-testid="ha-unmatched">
                <p className="font-medium">Not matched, so left out ({ha.unmatched.length})</p>
                <p className="text-muted">{ha.unmatched.join(", ")}</p>
              </div>
            )}
            {ha.owned.length > 0 && (
              <div data-testid="ha-owned">
                <p className="font-medium">Devices you already own ({ha.owned.reduce((n, o) => n + o.quantity, 0)})</p>
                <p className="text-muted">{ha.owned.map((o) => `${o.name}${o.quantity > 1 ? ` ×${o.quantity}` : ""}`).join(", ")}</p>
                <p className="text-muted">Matched by maker and model. They are added to your "already own" list, so the plan doesn't charge for them.</p>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded-full bg-accent px-4 py-2 font-medium text-accent-foreground"
                onClick={() => {
                  const { rooms, skipped } = roomsFromImport(ha.rooms, home.rooms);
                  const before = home;
                  setHome((h) => ownedFromImport({ ...h, rooms: [...h.rooms, ...roomsFromImport(ha.rooms, h.rooms).rooms] }, ha.owned));
                  toast(`Added ${rooms.length} ${rooms.length === 1 ? "room" : "rooms"}${ha.owned.length ? ` and ${ha.owned.length} owned ${ha.owned.length === 1 ? "device" : "devices"}` : ""}${skipped.length ? `, skipped ${skipped.length} you already have` : ""}`, {
                    actionProps: { children: "Undo", onPress: () => setHome(() => before) },
                  });
                  setHa(null);
                }}
              >
                Add these rooms
              </button>
              <button type="button" className="rounded-full border border-border px-4 py-2" onClick={() => setHa(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </Question>

      <Question title={`Your rooms (${home.rooms.length})`}>
        {home.rooms.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-border p-6 text-center text-muted">No rooms yet. Tap one above.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {home.rooms.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <input
                      aria-label="Room name"
                      value={r.name}
                      onChange={(e) => setHome((h) => ({ ...h, rooms: h.rooms.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)) }))}
                      className="w-full rounded-md bg-transparent px-1 font-medium outline-none hover:bg-surface-secondary focus:bg-surface-secondary"
                    />
                    <p className="px-1 text-xs text-muted">{summarizeRoom(r)}</p>
                    <Suggestions
                      room={r}
                      onToggle={(needId) => setHome((h) => ({ ...h, rooms: h.rooms.map((x) => (x.id === r.id ? toggleSuggestion(x, needId) : x)) }))}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${r.name}`}
                    onClick={() => {
                      const before = home;
                      setHome((h) => ({ ...h, rooms: h.rooms.filter((x) => x.id !== r.id) }));
                      toast(`Removed ${r.name}`, { actionProps: { children: "Undo", onPress: () => setHome(() => before) } });
                    }}
                    className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 size={16} />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Question>
    </div>
  );
}

/** Suggested devices for a room as checkmarks. Ticking one adds it to the plan; nothing is priced until the plan step. */
function Suggestions({ room, onToggle }: { room: Room; onToggle: (needId: string) => void }) {
  const list = roomSuggestions(room);
  if (list.length === 0) return null;
  return (
    <fieldset className="mt-2 space-y-1 px-1">
      <legend className="text-xs font-medium text-muted">Suggested for this room (tick what you want)</legend>
      {list.map((s) => (
        <label key={s.needId} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={s.on} onChange={() => onToggle(s.needId)} className="size-4 accent-[var(--accent)]" />
          <span>
            {s.quantity > 1 ? `${s.quantity} × ` : ""}
            {NEED_COPY[s.needId]?.title ?? s.needId}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function summarizeRoom(r: Room): string {
  const n = r.needs.reduce((s, x) => s + (x.quantity ?? 1), 0);
  if (!n) return "No devices yet";
  return r.needs.map((x) => `${x.quantity ?? 1} ${(NEED_COPY[x.needId]?.title ?? x.needId).toLowerCase()}`).join(" · ");
}

/* ───────────────────────────── Step 3: Devices ───────────────────────────── */

export function DevicesStep({
  home,
  setHome,
  goals,
  roomId,
  setRoomId,
}: {
  home: Home;
  setHome: (fn: (h: Home) => Home) => void;
  goals: Goal[];
  roomId: string | null;
  setRoomId: (id: string) => void;
}) {
  const room = home.rooms.find((r) => r.id === roomId) ?? home.rooms[0];
  useEffect(() => {
    if (room && room.id !== roomId) setRoomId(room.id);
  }, [room, roomId, setRoomId]);
  const [showAll, setShowAll] = useState(false);
  if (!room) return null;

  const update = (fn: (r: Room) => Room) => setHome((h) => ({ ...h, rooms: h.rooms.map((r) => (r.id === room.id ? fn(r) : r)) }));
  const idx = home.rooms.indexOf(room);
  const next = home.rooms[idx + 1];
  const visible = (needId: string) =>
    showAll || goals.length === 0 || goals.includes(NEED_COPY[needId]!.goal) || countOf(room, needId) > 0;
  const hidden = NEEDS_IN_ORDER.filter((id) => !visible(id)).length;
  const install = room.installPreference ?? home.defaults.installPreference;
  const wired = hasWiredSwitch(room, home);

  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      {/* Room list: a vertical list on desktop, a scrolling strip on phones. */}
      <nav aria-label="Rooms" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
        {home.rooms.map((r) => {
          const n = r.needs.reduce((s, x) => s + (x.quantity ?? 1), 0);
          const active = r.id === room.id;
          return (
            <button
              key={r.id}
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => setRoomId(r.id)}
              className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-sm font-medium transition ${
                active ? "bg-accent text-accent-foreground" : "bg-surface hover:bg-surface-secondary"
              }`}
            >
              <span className="truncate">{r.name}</span>
              <span className={`rounded-full px-2 text-xs tabular-nums ${active ? "bg-white/25" : n ? "bg-accent-soft text-accent" : "text-muted"}`}>{n}</span>
            </button>
          );
        })}
      </nav>

      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">What do you want in the {room.name.toLowerCase()}?</h2>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">Install</span>
            <Segmented<InstallType>
              label={`Install type for ${room.name}`}
              value={install}
              onChange={(v) => update((r) => ({ ...r, installPreference: v }))}
              options={[
                { id: "temporary", label: "No wiring" },
                { id: "permanent", label: "Wired" },
              ]}
            />
          </div>
        </div>

        {leaseReminderFor(home) && (
          <p className="margin-note p-3 text-sm" role="note">
            {leaseReminderFor(home)}
            {install === "temporary" && (
              <>
                {" "}
                <button type="button" onClick={() => setHome((h) => swapToWired(h, room.id))} className="font-medium text-accent hover:underline">
                  Swap the {room.name.toLowerCase()} back to wired
                </button>
              </>
            )}
          </p>
        )}

        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {NEEDS_IN_ORDER.filter(visible).map((needId) => {
            const copy = NEED_COPY[needId]!;
            const Icon = iconForNeed(needId);
            const count = countOf(room, needId);
            const entry = room.needs.find((n) => n.needId === needId);
            const switchable = LIGHT_NEEDS.includes(needId) && (entry?.installPreference ?? install) === "permanent";
            return (
              <li key={needId} className={`p-3 sm:p-4 ${count ? "" : "opacity-80"}`}>
                <div className="flex items-center gap-3">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${count ? "bg-accent-soft text-accent" : "bg-surface-secondary text-muted"}`}>
                    <Icon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{copy.title}</p>
                    <p className="text-sm text-muted">{copy.blurb}</p>
                  </div>
                  <CountPicker label={copy.title} value={count} onChange={(n) => update((r) => setCount(r, needId, n))} />
                </div>
                {count > 0 && switchable && (
                  <div className="mt-2 pl-[3.25rem]">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-surface-secondary">
                      <input
                        type="checkbox"
                        checked={!!entry?.threeWay}
                        onChange={(e) =>
                          update((r) => ({ ...r, needs: r.needs.map((n) => (n.needId === needId ? { ...n, threeWay: e.target.checked } : n)) }))
                        }
                        className="size-5 accent-[var(--accent)]"
                      />
                      This light has two wall switches (e.g. top and bottom of stairs)
                    </label>
                    {entry?.threeWay && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-surface-secondary">
                        <input
                          type="checkbox"
                          checked={!!entry?.fourWay}
                          onChange={(e) =>
                            update((r) => ({ ...r, needs: r.needs.map((n) => (n.needId === needId ? { ...n, fourWay: e.target.checked } : n)) }))
                          }
                          className="size-5 accent-[var(--accent)]"
                        />
                        It has three or more wall switches
                      </label>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-sm">
                      <label className="flex items-center gap-2">
                        Wall box depth
                        <select
                          value={entry?.boxDepth ?? ""}
                          onChange={(e) =>
                            update((r) => ({
                              ...r,
                              needs: r.needs.map((n) => {
                                if (n.needId !== needId) return n;
                                const { boxDepth: _drop, ...rest } = n;
                                return e.target.value ? { ...rest, boxDepth: e.target.value as "shallow" | "deep" } : rest;
                              }),
                            }))
                          }
                          className="rounded-lg border border-border bg-surface px-2 py-1"
                        >
                          <option value="">Not sure (fine)</option>
                          <option value="shallow">Shallow</option>
                          <option value="deep">Deep</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-2">
                        Total bulb watts
                        <input
                          type="number"
                          min={1}
                          inputMode="numeric"
                          placeholder="Not sure"
                          value={entry?.bulbWatts ?? ""}
                          onChange={(e) =>
                            update((r) => ({
                              ...r,
                              needs: r.needs.map((n) => {
                                if (n.needId !== needId) return n;
                                const { bulbWatts: _drop, ...rest } = n;
                                const w = Number(e.target.value);
                                return w > 0 ? { ...rest, bulbWatts: w } : rest;
                              }),
                            }))
                          }
                          className="w-24 rounded-lg border border-border bg-surface px-2 py-1"
                        />
                      </label>
                    </div>
                    <p className="px-1 pt-1 text-xs text-muted">
                      Only answer these if you already know them. Don't take a switch apart to find out; "Not sure" is safe, and we flag it for an electrician to check.
                    </p>
                  </div>
                )}
                {count > 0 && LIGHT_NEEDS.includes(needId) && (
                  <BulbOrSwitch home={home} setHome={setHome} roomId={room.id} needId={needId} />
                )}
              </li>
            );
          })}
        </ul>
        {hidden > 0 && (
          <button type="button" onClick={() => setShowAll(true)} className="text-sm font-medium text-accent hover:underline">
            Show {hidden} more {hidden === 1 ? "device type" : "device types"}
          </button>
        )}

        <AnimatePresence initial={false}>
          {wired && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="margin-note space-y-2 p-4">
                <p className="font-medium">One wiring question for the {room.name.toLowerCase()}</p>
                <p className="text-sm text-muted">
                  <Plain>
                    Many smart switches need a neutral wire in the switch box. A white wire is not always a neutral, so “Not sure” is a fine answer: we will pick switches that work either way where we can.
                  </Plain>
                </p>
                <NeutralGuide />
                <Segmented<string>
                  label="Neutral wire"
                  value={String(room.hasNeutral ?? home.defaults.hasNeutral ?? "unknown")}
                  onChange={(v) =>
                    update((r) => ({ ...r, hasNeutral: (v === "true" ? true : v === "false" ? false : "unknown") as NeutralState }))
                  }
                  options={[
                    { id: "true", label: "Yes, there is one" },
                    { id: "false", label: "No" },
                    { id: "unknown", label: "Not sure" },
                  ]}
                />
                {(room.hasNeutral ?? home.defaults.hasNeutral ?? "unknown") === "unknown" && (
                  <p className="text-sm text-muted">
                    Not sure: we will recommend switches that work without a neutral and mark the ones that need it. If none exist for
                    a light, we will say so, and you can choose a no-wiring option or ask a licensed electrician.
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {next && (
          <button
            type="button"
            onClick={() => setRoomId(next.id)}
            className="w-full rounded-2xl border-2 border-dashed border-border p-3 text-sm font-medium text-muted transition hover:border-accent hover:text-accent"
          >
            Next room: {next.name} →
          </button>
        )}
      </div>
    </div>
  );
}

/** Expandable how-to-check guide for the neutral wire question. */
function NeutralGuide() {
  const g = NEUTRAL_GUIDE;
  return (
    <details className="rounded-xl bg-surface p-3 text-sm">
      <summary className="cursor-pointer font-medium text-accent">How to check (about five steps)</summary>
      <div className="mt-2 space-y-3">
        <p className="text-muted">{g.intro}</p>
        <ol className="list-decimal space-y-2 pl-5">
          {g.steps.map((st) => (
            <li key={st.title}>
              <span className="font-medium">{st.title}.</span> <span className="text-muted">{st.detail}</span>
              {st.figure === "box-neutral" ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <WiringFigure id="box-neutral" />
                  <WiringFigure id="box-no-neutral" />
                </div>
              ) : st.figure ? (
                <div className="mt-2 max-w-xs">
                  <WiringFigure id={st.figure} />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
        <div className="rounded-lg border border-warning/40 p-3">
          <p className="font-medium">Stop and call a licensed electrician if:</p>
          <ul className="list-disc pl-5 text-muted">
            {g.stop.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted">{g.disclaimer}</p>
        <p className="text-xs text-muted">
          Sources:{" "}
          {g.sources.map((src, i) => (
            <span key={src.url}>
              {i > 0 && "; "}
              <a href={src.url} target="_blank" rel="noreferrer" className="underline">
                {src.label}
              </a>
            </span>
          ))}
        </p>
      </div>
    </details>
  );
}

/** Per-light helper: a plain-words recommendation, both options visible, one tap to switch. */
function BulbOrSwitch({ home, setHome, roomId, needId }: { home: Home; setHome: (fn: (h: Home) => Home) => void; roomId: string; needId: string }) {
  const entry = home.rooms.find((r) => r.id === roomId)?.needs.find((n) => n.needId === needId);
  const use = entry?.use ?? "onoff";
  const choice = lightChoice(home, roomId, needId);
  const a = advise({ housing: home.defaults.housing, use, switchUsed: entry?.switchUsed });
  const label = (c: "bulb" | "switch") => (c === "bulb" ? "Smart bulbs" : "Smart switch");
  return (
    <details className="mt-2 pl-[3.25rem] text-sm">
      <summary className="cursor-pointer font-medium text-accent">
        Bulb or switch? Now: {label(choice).toLowerCase()}
      </summary>
      <div className="mt-2 space-y-3 rounded-xl bg-surface-secondary p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted">Will people still use the wall switch?</span>
          <Segmented<string>
            label="Wall switch still used"
            value={entry?.switchUsed === undefined ? "" : String(entry.switchUsed)}
            onChange={(v) => setHome((h) => setLightAnswer(h, roomId, needId, { switchUsed: v === "true" }))}
            options={[
              { id: "true", label: "Yes" },
              { id: "false", label: "No" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted">How is it used?</span>
          <Segmented<string>
            label="How the light is used"
            value={use}
            onChange={(v) => setHome((h) => setLightAnswer(h, roomId, needId, { use: v as "onoff" | "colour" }))}
            options={[
              { id: "onoff", label: "On, off, dim" },
              { id: "colour", label: "Colour or warmth" },
            ]}
          />
        </div>
        <p>
          <span className="font-medium">We suggest {label(a.pick).toLowerCase()}.</span> {a.why}
        </p>
        <p className="text-muted">
          <span className="font-medium">{label(a.other)} instead:</span> {a.otherWhy}
        </p>
        <Segmented<string>
          label="Choose for this light"
          value={choice}
          onChange={(v) => setHome((h) => setLightChoice(h, roomId, needId, v as "bulb" | "switch"))}
          options={[
            { id: "bulb", label: "Smart bulbs" },
            { id: "switch", label: "Smart switch" },
          ]}
        />
      </div>
    </details>
  );
}

const CABLE = "#9aa7b5";
const W = "#1b2733";

/** Simple line drawings for the how-to-check guide. */
function WiringFigure({ id }: { id: FigureId }) {
  const alt = NEUTRAL_GUIDE.figures.find((f) => f.id === id)!.alt;
  const label = id === "tester" ? "Tester stays silent" : id === "box-neutral" ? "Neutral: white wires joined" : "No neutral: white wire on the switch";
  return (
    <figure className="m-0">
      <svg viewBox="0 0 220 140" role="img" aria-label={alt} className="w-full rounded-lg border border-border bg-surface-secondary">
        <rect x="70" y="20" width="80" height="100" rx="4" fill="none" stroke={W} strokeWidth="2" />
        {id === "tester" ? (
          <>
            <rect x="88" y="45" width="44" height="50" rx="4" fill="#fff" stroke={W} strokeWidth="2" />
            <rect x="100" y="55" width="20" height="30" rx="2" fill="none" stroke={W} />
            <rect x="150" y="8" width="56" height="16" rx="8" fill="#fff" stroke={W} strokeWidth="2" transform="rotate(35 150 16)" />
            <circle cx="148" cy="40" r="4" fill="none" stroke={W} />
            <text x="12" y="134" fontSize="9" fill={W}>No beep or light = no power</text>
          </>
        ) : (
          <>
            <path d="M0 50 H70" stroke={CABLE} strokeWidth="10" />
            <text x="4" y="40" fontSize="8" fill={W}>cable</text>
            <rect x="92" y="45" width="36" height="50" rx="4" fill="#fff" stroke={W} strokeWidth="2" />
            <text x="96" y="74" fontSize="8" fill={W}>switch</text>
            <path d="M70 46 H92" stroke={W} strokeWidth="3" />
            <text x="72" y="42" fontSize="7" fill={W}>black</text>
            {id === "box-neutral" ? (
              <>
                <path d="M0 100 H70" stroke={CABLE} strokeWidth="10" />
                <text x="4" y="124" fontSize="8" fill={W}>2nd cable</text>
                <path d="M70 62 H80 M70 94 H80 M80 62 V94" stroke="#6b7785" strokeWidth="3" fill="none" />
                <circle cx="80" cy="78" r="6" fill="#fff" stroke={W} strokeWidth="2" />
                <text x="84" y="108" fontSize="7" fill={W}>whites joined</text>
                <path d="M70 94 H70" stroke={W} />
                <path d="M70 100 H92" stroke={W} strokeWidth="3" />
              </>
            ) : (
              <>
                <path d="M0 62 H92" stroke="#6b7785" strokeWidth="3" />
                <text x="4" y="78" fontSize="8" fill={W}>white wire goes to switch</text>
              </>
            )}
          </>
        )}
      </svg>
      <figcaption className="mt-1 text-xs text-muted">{label}</figcaption>
    </figure>
  );
}
