import { useMemo, useState } from "react";
import {
  defaultCatalog,
  plan,
  sampleHome,
  type Home,
  type HomeNeed,
  type InstallType,
  type NeutralState,
  type Offering,
  type PlanResult,
  type Room,
} from "@shp/engine";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const needById = new Map(defaultCatalog.needs.map((n) => [n.id, n]));
const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));
const protocolName = new Map(defaultCatalog.protocols.map((p) => [p.id, p.name]));

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";

function uniqueId(name: string, taken: string[]) {
  const base = slug(name);
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
}

export default function App() {
  const [home, setHome] = useState<Home>(sampleHome);
  const [ecosystemId, setEcosystemId] = useState("home-assistant");

  const result = useMemo<{ ok: PlanResult } | { error: string }>(() => {
    try {
      return { ok: plan(home, ecosystemId) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [home, ecosystemId]);

  const updateRoom = (id: string, fn: (r: Room) => Room) =>
    setHome((h) => ({ ...h, rooms: h.rooms.map((r) => (r.id === id ? fn(r) : r)) }));

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Smart Home Planner</h1>
          <p className="text-sm text-slate-600">Rooms and needs in, a compatible parts list out.</p>
        </div>
        <label className="text-sm">
          <span className="mr-2 font-medium">Ecosystem</span>
          <select
            className="rounded border border-slate-300 bg-white px-2 py-1"
            value={ecosystemId}
            onChange={(e) => setEcosystemId(e.target.value)}
          >
            {defaultCatalog.ecosystems.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="mb-4 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        <strong>Example data.</strong> All prices are placeholders, not real quotes, and compatibility comes from a
        small sample catalog. Check the manufacturer before buying.
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-label="Rooms">
          <HomeDefaults home={home} setHome={setHome} />
          {home.rooms.map((room) => (
            <RoomEditor
              key={room.id}
              room={room}
              onChange={(fn) => updateRoom(room.id, fn)}
              onRemove={() => setHome((h) => ({ ...h, rooms: h.rooms.filter((r) => r.id !== room.id) }))}
            />
          ))}
          <AddRoom
            onAdd={(name) =>
              setHome((h) => ({
                ...h,
                rooms: [...h.rooms, { id: uniqueId(name, h.rooms.map((r) => r.id)), name, needs: [] }],
              }))
            }
          />
          <div className="mt-3 flex gap-3 text-sm">
            <button className="text-slate-600 underline" onClick={() => setHome(sampleHome)}>
              Reset to sample home
            </button>
            <button className="text-slate-600 underline" onClick={() => setHome({ ...home, rooms: [] })}>
              Clear rooms
            </button>
          </div>
        </section>

        <section aria-label="Parts list">
          {"error" in result ? (
            <p className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{result.error}</p>
          ) : (
            <Results result={result.ok} />
          )}
        </section>
      </div>
    </div>
  );
}

function HomeDefaults({ home, setHome }: { home: Home; setHome: (h: Home) => void }) {
  return (
    <div className="mb-4 flex flex-wrap gap-4 rounded border border-slate-200 bg-white p-3 text-sm">
      <span className="font-medium">Home defaults</span>
      <InstallSelect
        value={home.defaults.installPreference}
        onChange={(v) => setHome({ ...home, defaults: { ...home.defaults, installPreference: v! } })}
      />
      <NeutralSelect
        value={home.defaults.hasNeutral}
        onChange={(v) => setHome({ ...home, defaults: { ...home.defaults, hasNeutral: v! } })}
      />
    </div>
  );
}

function InstallSelect({
  value,
  onChange,
  inherit,
}: {
  value: InstallType | undefined;
  onChange: (v: InstallType | undefined) => void;
  inherit?: string;
}) {
  return (
    <label>
      <span className="mr-1 text-slate-600">Install</span>
      <select
        className="rounded border border-slate-300 bg-white px-1 py-0.5"
        value={value ?? ""}
        onChange={(e) => onChange((e.target.value || undefined) as InstallType | undefined)}
      >
        {inherit && <option value="">{inherit}</option>}
        <option value="temporary">Temporary (renter-friendly)</option>
        <option value="permanent">Permanent (in-wall)</option>
      </select>
    </label>
  );
}

function NeutralSelect({
  value,
  onChange,
  inherit,
}: {
  value: NeutralState | undefined;
  onChange: (v: NeutralState | undefined) => void;
  inherit?: string;
}) {
  const enc = (v: NeutralState | undefined) => (v === undefined ? "" : String(v));
  return (
    <label>
      <span className="mr-1 text-slate-600">Neutral wire</span>
      <select
        className="rounded border border-slate-300 bg-white px-1 py-0.5"
        value={enc(value)}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === "" ? undefined : v === "true" ? true : v === "false" ? false : "unknown");
        }}
      >
        {inherit && <option value="">{inherit}</option>}
        <option value="true">Yes</option>
        <option value="false">No</option>
        <option value="unknown">Unknown</option>
      </select>
    </label>
  );
}

function RoomEditor({
  room,
  onChange,
  onRemove,
}: {
  room: Room;
  onChange: (fn: (r: Room) => Room) => void;
  onRemove: () => void;
}) {
  const [pick, setPick] = useState(defaultCatalog.needs[0]!.id);
  const setNeed = (i: number, patch: Partial<HomeNeed>) =>
    onChange((r) => ({ ...r, needs: r.needs.map((n, j) => (j === i ? { ...n, ...patch } : n)) }));

  return (
    <div className="mb-3 rounded border border-slate-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <input
          aria-label="Room name"
          className="min-w-0 flex-1 rounded border border-transparent px-1 text-lg font-medium hover:border-slate-200"
          value={room.name}
          onChange={(e) => onChange((r) => ({ ...r, name: e.target.value }))}
        />
        <button className="text-sm text-slate-500 hover:text-red-700" onClick={onRemove}>
          Remove
        </button>
      </div>
      <div className="mb-2 flex flex-wrap gap-3 text-sm">
        <InstallSelect
          value={room.installPreference}
          inherit="Home default"
          onChange={(v) => onChange((r) => ({ ...r, installPreference: v }))}
        />
        <NeutralSelect
          value={room.hasNeutral}
          inherit="Home default"
          onChange={(v) => onChange((r) => ({ ...r, hasNeutral: v }))}
        />
      </div>

      <ul className="mb-2 space-y-1 text-sm">
        {room.needs.map((n, i) => {
          const need = needById.get(n.needId);
          return (
            <li key={i} className="flex flex-wrap items-center gap-2 rounded bg-slate-50 px-2 py-1">
              <span className="min-w-[10rem] flex-1">{need?.label ?? n.needId}</span>
              <input
                aria-label="Quantity"
                type="number"
                min={1}
                className="w-14 rounded border border-slate-300 px-1"
                value={n.quantity ?? 1}
                onChange={(e) => setNeed(i, { quantity: Math.max(1, Number(e.target.value) || 1) })}
              />
              {need?.allowsThreeWay && (
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={!!n.threeWay} onChange={(e) => setNeed(i, { threeWay: e.target.checked })} />
                  3-way
                </label>
              )}
              <select
                aria-label="Install type for this item"
                className="rounded border border-slate-300 bg-white px-1"
                value={n.installPreference ?? ""}
                onChange={(e) => setNeed(i, { installPreference: (e.target.value || undefined) as InstallType | undefined })}
              >
                <option value="">Room default</option>
                <option value="temporary">Temporary</option>
                <option value="permanent">Permanent</option>
              </select>
              <button
                aria-label="Remove need"
                className="text-slate-400 hover:text-red-700"
                onClick={() => onChange((r) => ({ ...r, needs: r.needs.filter((_, j) => j !== i) }))}
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex gap-2 text-sm">
        <select
          aria-label="Need to add"
          className="flex-1 rounded border border-slate-300 bg-white px-1 py-0.5"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
        >
          {defaultCatalog.needs.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </select>
        <button
          className="rounded bg-slate-800 px-2 py-0.5 text-white hover:bg-slate-700"
          onClick={() => onChange((r) => ({ ...r, needs: [...r.needs, { needId: pick, quantity: 1 }] }))}
        >
          Add need
        </button>
      </div>
    </div>
  );
}

function AddRoom({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  const submit = () => {
    if (!name.trim()) return;
    onAdd(name.trim());
    setName("");
  };
  return (
    <form
      className="flex gap-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        aria-label="New room name"
        placeholder="New room (e.g. Kitchen)"
        className="flex-1 rounded border border-slate-300 px-2 py-1"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="rounded border border-slate-800 px-2 py-1 hover:bg-slate-100" type="submit">
        Add room
      </button>
    </form>
  );
}

function Results({ result }: { result: PlanResult }) {
  const { slots, offerings, requiredHubs, warnings, totals } = result;
  const rooms = totals.rooms;

  return (
    <div className="space-y-4">
      <div className="rounded border border-slate-200 bg-white p-3">
        <h2 className="mb-1 font-semibold">Totals (example prices)</h2>
        <p className="text-sm text-slate-700">
          Recommended: <strong>{money(totals.home.recommended)}</strong>
          <span className="text-slate-500">
            {" "}
            · range {money(totals.home.low)} – {money(totals.home.high)} · includes hubs {money(totals.hubs)}
          </span>
        </p>
      </div>

      {warnings.length > 0 && (
        <div className="rounded border border-slate-200 bg-white p-3">
          <h2 className="mb-1 font-semibold">Warnings</h2>
          <ul className="space-y-1 text-sm">
            {warnings.map((w, i) => (
              <li key={i} className={w.severity === "warn" ? "text-amber-800" : "text-slate-600"}>
                <span className="mr-1 rounded bg-slate-100 px-1 font-mono text-xs">{w.code}</span>
                {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded border border-slate-200 bg-white p-3">
        <h2 className="mb-1 font-semibold">Hubs &amp; bridges</h2>
        {requiredHubs.length === 0 ? (
          <p className="text-sm text-slate-600">None needed for the recommended picks.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {requiredHubs.map((h) => (
              <li key={h.hubId} className="flex justify-between gap-2">
                <span>
                  <strong>{h.name}</strong> <span className="text-slate-600">— {h.reason}</span>
                </span>
                <span className="whitespace-nowrap">{money(h.price)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {rooms.map((room) => (
        <div key={room.roomId} className="rounded border border-slate-200 bg-white p-3">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-semibold">{room.roomName}</h2>
            <span className="text-sm text-slate-600">
              {money(room.recommended)} <span className="text-slate-400">({money(room.low)} – {money(room.high)})</span>
            </span>
          </div>
          {slots.filter((s) => s.roomId === room.roomId).length === 0 && (
            <p className="text-sm text-slate-500">No needs yet.</p>
          )}
          {slots
            .filter((s) => s.roomId === room.roomId)
            .map((s) => (
              <div key={s.id} className="mb-3">
                <p className="text-sm font-medium">
                  {s.needLabel} ×{s.quantity}
                  <span className="ml-2 font-normal text-slate-500">
                    {s.deviceClassName ?? "no match"} · {s.installType}
                    {s.threeWay && " · 3-way"}
                  </span>
                </p>
                <div className="mt-1 grid gap-2 sm:grid-cols-3">
                  {offerings
                    .filter((o) => o.slotId === s.id)
                    .map((o) => (
                      <OfferingCard key={o.productId} o={o} />
                    ))}
                </div>
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

function OfferingCard({ o }: { o: Offering }) {
  return (
    <div className={`rounded border p-2 text-xs ${o.recommended ? "border-emerald-500 bg-emerald-50" : "border-slate-200"}`}>
      <div className="mb-1 flex justify-between gap-1">
        <span className="uppercase tracking-wide text-slate-500">{o.tier}</span>
        {o.recommended && <span className="font-medium text-emerald-700">Recommended</span>}
      </div>
      <p className="font-medium">{o.name}</p>
      <p className="text-slate-600">
        {protocolName.get(o.protocolUsed)}
        {o.via.kind === "hub" && ` via ${hubName.get(o.via.hubId)}`}
      </p>
      {o.needsExtraHub && <p className="text-amber-700">Adds a hub not in the list</p>}
      <p className="mt-1">
        {money(o.unitPrice)} <span className="text-slate-500">each · example price</span>
      </p>
    </div>
  );
}
