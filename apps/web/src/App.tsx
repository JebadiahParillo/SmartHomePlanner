import { useEffect, useMemo, useState } from "react";
import { Button, Card, Toast, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Home as HomeIcon, LayoutList, Map as MapIcon, RotateCcw } from "lucide-react";
import { plan, sampleHome, type Home } from "@shp/engine";
import { fetchSupplierStatus, type SupplierStatus } from "./lib/api";
import { choosePicks } from "./lib/picks";
import { load, save } from "./lib/storage";
import { useThemeMode } from "./lib/theme";
import { AnimatedMoney, BudgetSlider, EcosystemPicker, SupplierChip, ThemeToggle, money } from "./components/controls";
import { InstallToggle, NeutralToggle, RoomBoard, uniqueId } from "./components/RoomBoard";
import { emptyPlan, syncPlan, type FloorPlan } from "./lib/floorplan";
import { Results } from "./components/Results";
import { HomeView } from "./components/HomeView";

export default function App() {
  const [themeMode, setThemeMode] = useThemeMode();
  const [home, setHomeState] = useState<Home>(() => load("shp.home", sampleHome));
  const [ecosystemId, setEcosystemId] = useState(() => load("shp.ecosystem", "home-assistant"));
  const [tierPref, setTierPref] = useState(() => load("shp.tier", 0));
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [view, setView] = useState<"planner" | "home">(() => load("shp.view", "planner"));
  const [floorPlan, setFloorPlan] = useState<FloorPlan>(() => load("shp.floorplan", emptyPlan()));
  const [suppliers, setSuppliers] = useState<SupplierStatus[] | null | undefined>(undefined);

  useEffect(() => save("shp.home", home), [home]);
  useEffect(() => save("shp.ecosystem", ecosystemId), [ecosystemId]);
  useEffect(() => save("shp.tier", tierPref), [tierPref]);
  useEffect(() => save("shp.view", view), [view]);
  // Keep the floor plan in step with the room list (new rooms get a rectangle, removed rooms drop theirs).
  const syncedPlan = useMemo(() => syncPlan(floorPlan, home.rooms), [floorPlan, home.rooms]);
  useEffect(() => {
    if (syncedPlan !== floorPlan) setFloorPlan(syncedPlan);
  }, [syncedPlan, floorPlan]);
  useEffect(() => save("shp.floorplan", floorPlan), [floorPlan]);
  useEffect(() => {
    fetchSupplierStatus().then(setSuppliers);
  }, []);

  const setHome = (fn: (h: Home) => Home) => setHomeState((h) => fn(h));

  const planned = useMemo(() => {
    try {
      return { ok: plan(home, ecosystemId) } as const;
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) } as const;
    }
  }, [home, ecosystemId]);

  const summary = useMemo(
    () => ("ok" in planned && planned.ok ? choosePicks(planned.ok, tierPref, overrides, livePrices) : null),
    [planned, tierPref, overrides, livePrices],
  );
  const roomTotals = useMemo(() => new Map(summary?.rooms.map((r) => [r.roomId, r.total]) ?? []), [summary]);
  const anyLive = summary ? [...summary.picks.values()].some((p) => p.live) : false;

  return (
    <div className="app-glow min-h-screen">
      <Toast.Provider placement="bottom end" />
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <header className="mb-6 flex flex-wrap items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-[0_0_24px_-4px_var(--accent)]">
            <HomeIcon size={20} />
          </span>
          <div className="mr-auto">
            <h1 className="text-xl font-bold tracking-tight">Smart Home Planner</h1>
            <p className="text-sm text-muted">Rooms in, a compatible parts list out.</p>
          </div>
          <SupplierChip status={suppliers} />
          <ThemeToggle mode={themeMode} onChange={setThemeMode} />
        </header>

        <section className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <EcosystemPicker
            value={ecosystemId}
            onChange={(id) => {
              setEcosystemId(id);
              setOverrides({});
            }}
          />
          <Card className="justify-center">
            <Card.Content className="gap-1">
              <span className="text-sm text-muted">Your total</span>
              <AnimatedMoney value={summary?.total ?? 0} className="text-3xl font-bold" />
              <span className="text-xs text-muted">
                incl. {money(summary?.hubsTotal ?? 0)} hubs · {anyLive ? "mix of live and example prices" : "example prices"}
              </span>
            </Card.Content>
          </Card>
        </section>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <ToggleButtonGroup
            aria-label="View"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={new Set([view])}
            onSelectionChange={(keys) => setView(([...keys][0] as "planner" | "home") ?? "planner")}
          >
            <ToggleButton id="planner">
              <LayoutList size={16} /> Planner
            </ToggleButton>
            <ToggleButton id="home">
              <ToggleButtonGroup.Separator />
              <MapIcon size={16} /> Home view
            </ToggleButton>
          </ToggleButtonGroup>
          <span className="text-sm text-muted">
            {view === "home" ? "See where everything goes. Drag devices to rearrange." : "Set up rooms and pick products."}
          </span>
        </div>

        {view === "home" && planned.ok && summary && (
          <HomeView
            home={home}
            result={planned.ok}
            summary={summary}
            plan={syncedPlan}
            setPlan={(fn) => setFloorPlan((p) => fn(syncPlan(p, home.rooms)))}
            onPick={(slotId, productId) => setOverrides((o) => ({ ...o, [slotId]: productId }))}
            onAddRoom={(name) => {
              const id = uniqueId(name, home.rooms.map((r) => r.id));
              setHome((h) => ({ ...h, rooms: [...h.rooms, { id, name, needs: [] }] }));
              return id;
            }}
            onRemoveRoom={(id) => setHome((h) => ({ ...h, rooms: h.rooms.filter((r) => r.id !== id) }))}
            onRenameRoom={(id, name) => setHome((h) => ({ ...h, rooms: h.rooms.map((r) => (r.id === id ? { ...r, name } : r)) }))}
          />
        )}

        <div className={`grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] ${view === "home" ? "hidden" : ""}`}>
          <section aria-label="Rooms" className="min-w-0 space-y-4">
            <Card>
              <Card.Content className="gap-4">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <span className="text-sm font-semibold">Whole home</span>
                  <InstallToggle
                    value={home.defaults.installPreference}
                    onChange={(v) => v && setHome((h) => ({ ...h, defaults: { ...h.defaults, installPreference: v } }))}
                  />
                  <NeutralToggle
                    value={home.defaults.hasNeutral}
                    onChange={(v) => v !== undefined && setHome((h) => ({ ...h, defaults: { ...h.defaults, hasNeutral: v } }))}
                  />
                </div>
                <BudgetSlider
                  value={tierPref}
                  onChange={(v) => {
                    setTierPref(v);
                    setOverrides({});
                  }}
                />
              </Card.Content>
            </Card>
            <RoomBoard home={home} setHome={setHome} roomTotals={roomTotals} grandTotal={summary?.total ?? 0} />
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onPress={() => {
                  setHomeState(sampleHome);
                  setOverrides({});
                  setLivePrices({});
                }}
              >
                <RotateCcw size={14} /> Reset to sample home
              </Button>
            </div>
          </section>

          <section aria-label="Parts list" className="min-w-0">
            {"error" in planned ? (
              <Card>
                <Card.Content className="text-danger">{planned.error}</Card.Content>
              </Card>
            ) : (
              <Results
                result={planned.ok}
                summary={summary!}
                onPick={(slotId, productId) => setOverrides((o) => ({ ...o, [slotId]: productId }))}
                onLivePrice={(productId, price) => setLivePrices((p) => ({ ...p, [productId]: price }))}
                livePrices={livePrices}
                apiOnline={!!suppliers}
              />
            )}
            <p className="mt-4 text-xs text-muted">
              Example prices are placeholders from a sample catalog. Live prices are keyword matches from store APIs — check the
              listing before buying. Permanent electrical work may require a licensed electrician.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
