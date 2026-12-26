import { useEffect, useMemo, useRef, useState } from "react";
import { Toast, toast } from "@heroui/react";
import { ArrowLeft, ArrowRight, BookOpen, Check, ShieldCheck, Home as HomeIcon, List, RotateCcw } from "lucide-react";
import { defaultCatalog, plan, sampleHome, sampleHomes, type Home } from "@shp/engine";
import { fetchSupplierStatus, type SupplierStatus } from "./lib/api";
import { fetchPriceSnapshot, storePriceMap, type PriceSnapshot } from "./lib/snapshot";
import { choosePicks } from "./lib/picks";
import { applyBans, EXPERT_KEY, NO_BANS, pinProduct, toggleBan, type Bans } from "./lib/expert";
import { samplePlanData } from "./lib/gallery";
import { setStatus, type Progress } from "./lib/progress";
import { setPhase, type Phase, type Phases } from "./lib/phases";
import { load, save } from "./lib/storage";
import { useThemeMode } from "./lib/theme";
import { codeFromHash, decodeShare, encodeShare, shareUrl } from "./lib/share";
import { PLANS_KEY, duplicatePlan, newPlanData, parseStore, uniquePlanName, removePlan, renamePlan, startStore, switchPlan, updateCurrent, type PlanData, type PlansStore } from "./lib/plans";
import { PlansMenu } from "./components/PlansMenu";
import { HistoryMenu } from "./components/HistoryMenu";
import { jumpTo, newHistory, record, redo, redoable, undo, undoable, type History, type Snapshot } from "./lib/history";
import { emptyPlan, syncPlan, type FloorPlan } from "./lib/floorplan";
import { STEPS, blockerFor, blockerKey, deviceCount, emptyHome, homeFromKit, uniqueId, type Goal, type StepId } from "./lib/wizard";
import { AnimatedMoney, ThemeToggle } from "./components/controls";
import { Landing } from "./components/Landing";
import { GlossaryPage } from "./components/Plain";
import { PrivacyPage } from "./components/PrivacyPage";
import { savedPlanInfo } from "./lib/landing";
import { HomeView } from "./components/HomeView";
import { DevicesStep, RoomsStep, StartStep } from "./components/wizard/Steps";
import { PlanStep } from "./components/wizard/PlanStep";
import { LanguagePicker, TranslationNote, useI18n } from "./components/I18n";

export default function App() {
  const { t } = useI18n();
  const [themeMode, setThemeMode] = useThemeMode();
  const [store, setStore] = useState<PlansStore>(
    () => parseStore(load<unknown>(PLANS_KEY, null)) ?? startStore((k) => load<unknown>(k, undefined)),
  );
  const first = useMemo(() => store.plans.find((p) => p.id === store.currentId)!.data, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [home, setHomeState] = useState<Home>(first.home);
  const [ecosystemId, setEcosystemId] = useState(first.ecosystemId);
  const [secondEcosystemId, setSecondEcosystemId] = useState<string | null>(first.secondEcosystemId);
  const [fewestHubs, setFewestHubs] = useState(first.fewestHubs);
  const [tierPref, setTierPref] = useState(first.tier);
  const [goals, setGoals] = useState<Goal[]>(first.goals);
  const [step, setStep] = useState<StepId>(first.step);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string>>(first.overrides);
  const [progress, setProgress] = useState<Progress>(first.progress);
  const [phases, setPhases] = useState<Phases>(first.phases);
  const [budget, setBudget] = useState<number | null>(first.budget);
  const [expert, setExpert] = useState<boolean>(() => load(EXPERT_KEY, false));
  const [bans, setBans] = useState<Bans>(first.bans);
  useEffect(() => void save(EXPERT_KEY, expert), [expert]);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [snapshot, setSnapshot] = useState<PriceSnapshot | null>(null);
  const [focusSlot, setFocusSlot] = useState<string | null>(null);
  const [floorPlan, setFloorPlan] = useState<FloorPlan>(first.floorPlan);
  const [suppliers, setSuppliers] = useState<SupplierStatus[] | null | undefined>(undefined);
  const top = useRef<HTMLDivElement>(null);
  // Everyone sees the welcome page first, except someone opening a share link.
  const [showGlossary, setShowGlossary] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [welcome, setWelcome] = useState(() => codeFromHash(location.hash) === null);
  const saved = useMemo(() => savedPlanInfo(store), [store]);

  const syncedPlan = useMemo(() => syncPlan(floorPlan, home.rooms), [floorPlan, home.rooms]);
  useEffect(() => {
    if (syncedPlan !== floorPlan) setFloorPlan(syncedPlan);
  }, [syncedPlan, floorPlan]);
  // Keep the current plan's saved copy in step with the screen, then write everything.
  useEffect(() => {
    setStore((s) => updateCurrent(s, { home, ecosystemId, secondEcosystemId, tier: tierPref, fewestHubs, goals, step, overrides, floorPlan, phases, budget, progress, bans }));
  }, [home, ecosystemId, secondEcosystemId, tierPref, fewestHubs, goals, step, overrides, floorPlan, phases, budget, progress, bans]);
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => setSaveFailed(!save(PLANS_KEY, store)), [store]);
  // Undo/redo: every edit is a version, kept in memory only (capped), so a reload starts fresh.
  const snapNow = useMemo<Snapshot>(() => ({ home, ecosystemId, secondEcosystemId, tier: tierPref, fewestHubs, goals, overrides, bans, floorPlan: syncedPlan }), [home, ecosystemId, secondEcosystemId, tierPref, fewestHubs, goals, overrides, bans, syncedPlan]);
  const [hist, setHist] = useState<History>(() => newHistory(snapNow, Date.now()));
  useEffect(() => setHist((h) => record(h, snapNow, Date.now())), [snapNow]);
  const goTo = (h: History) => {
    if (h === hist) return;
    const s = h.versions[h.index]!.snap;
    setHist(h);
    setHomeState(s.home);
    setEcosystemId(s.ecosystemId);
    setSecondEcosystemId(s.secondEcosystemId ?? null);
    setTierPref(s.tier);
    setFewestHubs(s.fewestHubs);
    setGoals(s.goals);
    setOverrides(s.overrides);
    setBans(s.bans ?? NO_BANS);
    setFloorPlan(s.floorPlan);
    setRoomId((r) => (r && s.home.rooms.some((x) => x.id === r) ? r : null));
  };
  const doUndo = () => undoable(hist) && goTo(undo(hist));
  const doRedo = () => redoable(hist) && goTo(redo(hist));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; // leave text editing to the browser
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) doUndo();
      else if ((k === "z" && e.shiftKey) || k === "y") doRedo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const applyData = (d: PlanData) => {
    setHist(newHistory({ home: d.home, ecosystemId: d.ecosystemId, secondEcosystemId: d.secondEcosystemId, tier: d.tier, fewestHubs: d.fewestHubs, goals: d.goals, overrides: d.overrides, bans: d.bans, floorPlan: d.floorPlan }, Date.now()));
    setHomeState(d.home);
    setEcosystemId(d.ecosystemId);
    setSecondEcosystemId(d.secondEcosystemId);
    setTierPref(d.tier);
    setFewestHubs(d.fewestHubs);
    setGoals(d.goals);
    setStep(d.step);
    setOverrides(d.overrides);
    setBans(d.bans);
    setFloorPlan(d.floorPlan);
    setProgress(d.progress);
    setPhases(d.phases);
    setBudget(d.budget);
    setLivePrices({});
    setRoomId(null);
  };
  const dataOf = (s: PlansStore) => s.plans.find((p) => p.id === s.currentId)!.data;
  const current = () => updateCurrent(store, { home, ecosystemId, secondEcosystemId, tier: tierPref, fewestHubs, goals, step, overrides, floorPlan, phases, budget, progress, bans });
  const switchTo = (id: string) => {
    const next = switchPlan(current(), id);
    setStore(next);
    applyData(dataOf(next));
  };
  const duplicate = () => {
    const next = duplicatePlan(current());
    setStore(next);
    toast.success("Plan duplicated", { description: "You're now editing the copy." });
  };
  const rename = (name: string) => setStore((s) => renamePlan(s, s.currentId, name));
  const addPlan = (name: string, data: PlanData) => {
    const before = current();
    const id = `p${Date.now().toString(36)}`;
    const next = { currentId: id, plans: [...before.plans, { id, name: uniquePlanName(before.plans.map((p) => p.name), name), updatedAt: new Date().toISOString(), data }] };
    setStore(next);
    applyData(data);
  };
  const deletePlan = () => {
    const before = current();
    const name = before.plans.find((p) => p.id === before.currentId)!.name;
    const next = removePlan(before, before.currentId);
    if (next === before) return;
    setStore(next);
    applyData(dataOf(next));
    toast(`Deleted “${name}”`, {
      actionProps: {
        children: "Undo",
        onPress: () => {
          setStore(before);
          applyData(dataOf(before));
        },
      },
    });
  };
  useEffect(() => {
    fetchSupplierStatus().then(setSuppliers);
    fetchPriceSnapshot().then(setSnapshot);
  }, []);

  // Opening a share link replaces what's on this screen; Undo puts it back.
  useEffect(() => {
    const code = codeFromHash(location.hash);
    if (code === null) return;
    history.replaceState(null, "", location.pathname + location.search);
    decodeShare(code).then((r) => {
      if (!r.ok) return void toast.danger("Couldn't open that link", { description: r.message });
      const before = { home, ecosystemId, secondEcosystemId, tierPref, fewestHubs, overrides, bans, step };
      setHomeState(r.plan.home);
      setEcosystemId(r.plan.ecosystemId);
      setSecondEcosystemId(r.plan.secondEcosystemId ?? null);
      setTierPref(r.plan.tier);
      setFewestHubs(r.plan.fewestHubs);
      setOverrides(r.plan.overrides);
      setBans(r.plan.bans ?? NO_BANS);
      setProgress({});
      setPhases({});
      setFloorPlan(emptyPlan());
      setStep("plan");
      toast.success("Shared plan opened", {
        actionProps: { children: "Undo", onPress: () => (setHomeState(before.home), setEcosystemId(before.ecosystemId), setSecondEcosystemId(before.secondEcosystemId), setTierPref(before.tierPref), setFewestHubs(before.fewestHubs), setOverrides(before.overrides), setBans(before.bans), setStep(before.step)) },
      });
    });
    // Runs once, on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [shareLink, setShareLink] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    encodeShare({ home, ecosystemId, ...(secondEcosystemId ? { secondEcosystemId } : {}), tier: tierPref, fewestHubs, overrides, bans }).then((c) => current && setShareLink(shareUrl(c)));
    return () => {
      current = false;
    };
  }, [home, ecosystemId, secondEcosystemId, tierPref, fewestHubs, overrides, bans]);

  const setHome = (fn: (h: Home) => Home) => setHomeState((h) => fn(h));

  const planned = useMemo(() => {
    try {
      return { ok: plan(home, ecosystemId, applyBans(defaultCatalog, bans), { fewestHubs, ...(secondEcosystemId ? { secondEcosystemId } : {}) }) } as const;
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) } as const;
    }
  }, [home, ecosystemId, secondEcosystemId, fewestHubs, bans]);
  const summary = useMemo(
    () => ("ok" in planned && planned.ok ? choosePicks(planned.ok, tierPref, overrides, livePrices, storePriceMap(snapshot), !fewestHubs) : null),
    [planned, tierPref, fewestHubs, overrides, livePrices, snapshot],
  );

  const idx = STEPS.findIndex((s) => s.id === step);
  const blockerK = blockerKey(step, home);
  const blocker = blockerK ? t(blockerK) : null;
  const go = (s: StepId) => {
    setStep(s);
    top.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  // A step is reachable once everything before it is filled in.
  const reachable = (i: number) => STEPS.slice(0, i).every((s) => !blockerFor(s.id, home));

  const startOver = () => {
    const before = { home, step, overrides, bans, progress };
    setHomeState(emptyHome(home.defaults.installPreference));
    setOverrides({});
    setBans(NO_BANS);
    setProgress({});
    setPhases({});
    setBudget(null);
    setLivePrices({});
    setFloorPlan(emptyPlan());
    go("start");
    toast("Started over", { actionProps: { children: "Undo", onPress: () => (setHomeState(before.home), setOverrides(before.overrides), setBans(before.bans), setProgress(before.progress), go(before.step)) } });
  };

  const compact = step === "plan" && !welcome; // give the map the screen
  return (
    <div ref={top} className="app-glow min-h-screen pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      <Toast.Provider placement="top" />
      <a href="#main" className="skip-link">{t("skip.main")}</a>
      <div className={`mx-auto px-4 sm:px-6 ${compact ? "py-3" : "py-5"} ${step === "plan" ? "max-w-7xl" : "max-w-5xl"}`}>
        <header className={`flex flex-wrap items-center ${compact ? "mb-2 gap-1.5" : "mb-4 gap-3 sm:mb-6"}`}>
          <span className={`btn-glow size-10 shrink-0 items-center justify-center rounded-xl ${compact ? "hidden" : "flex"}`} aria-hidden="true">
            <HomeIcon size={20} />
          </span>
          <div className="mr-auto">
            <p className={`label-mono hidden text-muted ${compact ? "" : "sm:block"}`}>{t("app.sheet")}</p>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">
              <button type="button" onClick={() => setWelcome(true)} className="text-left">{t("app.name")}</button>
            </h1>
            <p className={`hidden text-sm text-muted ${compact ? "" : "sm:block"}`}>{t("app.tagline")}</p>
          </div>
          {!welcome && <PlansMenu compact={compact} store={store} onSwitch={switchTo} onDuplicate={duplicate} onRename={rename} onDelete={deletePlan} />}
          {!welcome && <HistoryMenu history={hist} onUndo={doUndo} onRedo={doRedo} onRestore={(i) => goTo(jumpTo(hist, i))} />}
          {!welcome && (
            <button type="button" onClick={startOver} aria-label={t("header.startOver")} className="btn-soft touch print:hidden">
              <RotateCcw size={14} /> <span className={`hidden ${compact ? "" : "sm:inline"}`}>{t("header.startOver")}</span>
            </button>
          )}
          <button type="button" onClick={() => setShowGlossary((g) => !g)} aria-expanded={showGlossary} aria-label={t("header.glossary")} className="btn-soft touch print:hidden">
            <BookOpen size={14} /> <span className={`hidden ${compact ? "" : "sm:inline"}`}>{t("header.glossary")}</span>
          </button>
          <button type="button" onClick={() => setShowPrivacy((g) => !g)} aria-expanded={showPrivacy} aria-label={t("header.privacy")} className="btn-soft touch print:hidden">
            <ShieldCheck size={14} /> <span className={`hidden ${compact ? "" : "sm:inline"}`}>{t("header.privacy")}</span>
          </button>
          <LanguagePicker />
          <span className="print:hidden">
            <ThemeToggle mode={themeMode} onChange={setThemeMode} />
          </span>
        </header>

        <TranslationNote />

        {saveFailed && (
          <p role="alert" className="mb-4 rounded-2xl border border-danger p-3 text-sm text-danger print:hidden">
            {t("save.failed")}
          </p>
        )}

        {showPrivacy && (
          <div className="mb-6">
            <PrivacyPage onClose={() => setShowPrivacy(false)} />
          </div>
        )}

        {showGlossary && (
          <div className="mb-6">
            <GlossaryPage onClose={() => setShowGlossary(false)} />
          </div>
        )}

        {/* Progress: numbered steps you can click back to. */}
        {welcome ? (
          <main id="main" tabIndex={-1} className="outline-none">
          <Landing
            saved={saved}
            onContinue={() => (setWelcome(false), go(step))}
            onStart={() => {
              if (saved) addPlan("New plan", newPlanData());
              setWelcome(false);
              go("start");
            }}
            onSample={(id) => {
              const s = sampleHomes.find((x) => x.id === id);
              if (!s) return;
              addPlan(s.title, samplePlanData(s));
              setWelcome(false);
              go("plan");
            }}
            onExample={() => {
              // Beside the visitor's own plan, never over it.
              addPlan("Example home", { ...newPlanData(), home: sampleHome, step: "plan" });
              setWelcome(false);
              go("plan");
            }}
          />
          </main>
        ) : (
        <>
        <nav aria-label={t("nav.steps")} className={`print:hidden ${compact ? "mb-3" : "mb-6 sm:mb-8"}`}>
          <p className="label-mono mb-2 text-muted sm:hidden" aria-live="polite">
            {t("step.marker", { n: idx + 1, total: STEPS.length, name: t(`step.${step}`) })}
          </p>
          <ol className="flex items-center gap-2">
            {STEPS.map((s, i) => {
              const done = i < idx;
              const current = i === idx;
              const can = reachable(i);
              return (
                <li key={s.id} className="flex flex-1 items-center gap-2">
                  <button
                    type="button"
                    disabled={!can}
                    aria-current={current ? "step" : undefined}
                    onClick={() => go(s.id)}
                    className="touch flex items-center gap-2 rounded-full pr-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${
                        current ? "border-accent bg-accent text-accent-foreground" : done ? "border-accent bg-accent-soft text-accent" : "border-border text-muted"
                      }`}
                    >
                      <span aria-hidden="true" className="contents">{done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
                    </span>
                    <span className="sr-only">{t(done ? "step.ofDone" : "step.of", { n: i + 1, total: STEPS.length, name: t(`step.${s.id}`) })}</span>
                    <span aria-hidden="true" className={`hidden sm:inline ${current ? "" : "text-muted"}`}>{t(`step.${s.id}`)}</span>
                  </button>
                  {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded ${done ? "bg-accent" : "bg-border"}`} />}
                </li>
              );
            })}
          </ol>
        </nav>

        <main id="main" tabIndex={-1} className="outline-none">
          {step === "start" && (
            <StartStep
              ecosystemId={ecosystemId}
              setEcosystemId={(id) => {
                setEcosystemId(id);
                if (id === secondEcosystemId) setSecondEcosystemId(null);
                setOverrides({});
              }}
              secondEcosystemId={secondEcosystemId}
              setSecondEcosystemId={(id) => {
                setSecondEcosystemId(id);
                setOverrides({});
              }}
              goals={goals}
              setGoals={setGoals}
              home={home}
              setHome={setHome}
              tier={tierPref}
              setTier={(t) => {
                setTierPref(t);
                setOverrides({});
              }}
              onKit={(kit) => {
                const replace = home.rooms.length === 0 || window.confirm("Replace your current rooms with this kit?");
                if (!replace) return;
                setHomeState(homeFromKit(kit, home.owned));
                setGoals(kit.goals);
                setOverrides({});
                setProgress({});
                go("plan");
                toast.success(`${kit.title} loaded`, { description: "Change anything with the Edit links or the steps above." });
              }}
            />
          )}
          {step === "rooms" && <RoomsStep home={home} setHome={setHome} goals={goals} />}
          {step === "devices" && <DevicesStep home={home} setHome={setHome} goals={goals} roomId={roomId} setRoomId={setRoomId} />}
          {step === "plan" &&
            ("error" in planned ? (
              <p className="rounded-2xl border border-danger p-4 text-danger">{planned.error}</p>
            ) : (
              summary && (
                <div className="space-y-4">
                  <h2 className="sr-only">{t("plan.title")}</h2>
                  <div className="print:hidden" data-testid="plan-map">
                    <HomeView
                      home={home}
                      result={planned.ok}
                      summary={summary}
                      snapshot={snapshot}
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
                      focusSlotId={focusSlot}
                      onFocusSlot={setFocusSlot}
                    />
                  </div>
                  <div id="plan-list" className="scroll-mt-4">
                    <PlanStep
                      focusSlotId={focusSlot}
                      onFocusSlot={(id) => {
                        setFocusSlot(id);
                        if (id) document.querySelector('[data-testid="plan-map"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      home={home}
                      result={planned.ok}
                      summary={summary}
                      ecosystemId={ecosystemId}
                      fewestHubs={fewestHubs}
                      onFewestHubs={(v) => {
                        setFewestHubs(v);
                        setOverrides({});
                      }}
                      onEcosystem={(id) => {
                        setEcosystemId(id);
                        if (id === secondEcosystemId) setSecondEcosystemId(null);
                        setOverrides({});
                      }}
                      livePrices={livePrices}
                      shareLink={shareLink}
                      tier={tierPref}
                      overrides={overrides}
                      progress={progress}
                      onProgress={(slotId, st) => setProgress((p) => setStatus(p, slotId, st))}
                      phases={phases}
                      budget={budget}
                      prices={{ ...storePriceMap(snapshot), ...livePrices }}
                      onPhase={(slotIds: string[], phase: Phase) => setPhases((p) => setPhase(p, slotIds, phase))}
                      onBudget={setBudget}
                      apiOnline={!!suppliers?.some((s) => s.configured)}
                      onPick={(slotId, productId) => setOverrides((o) => ({ ...o, [slotId]: productId }))}
                      onLivePrice={(productId, price) => setLivePrices((p) => ({ ...p, [productId]: price }))}
                      expert={expert}
                      onExpert={setExpert}
                      bans={bans}
                      onBan={(kind, v) => setBans((b) => toggleBan(b, kind, v))}
                      snapshot={snapshot}
                      onPin={(id) => planned.ok && setOverrides((o) => ({ ...o, ...pinProduct(planned.ok, id) }))}
                      onEdit={(s, rid) => {
                        if (rid) setRoomId(rid);
                        go(s);
                      }}
                    />
                  </div>
                </div>
              )
            ))}
          {step === "start" && (
            <p className="mt-8 text-center text-sm text-muted">
              {t("start.justLooking")}{" "}
              <button
                type="button"
                className="font-medium text-accent hover:underline"
                onClick={() => {
                  setHomeState(sampleHome);
                  setOverrides({});
                  setProgress({});
                  go("plan");
                }}
              >
                {t("start.openExample")}
              </button>
            </p>
          )}
        </main>
        </>
        )}
      </div>

      {/* Always-visible total and navigation, like a store's cart bar. */}
      {!welcome && <div role="region" aria-label={t("nav.bar")} className="title-block glass-bar fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] print:hidden" data-testid="title-block-bar">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => go(STEPS[idx - 1]!.id)}
            disabled={idx === 0}
            aria-label={t("nav.back")}
            className="btn-soft touch disabled:invisible"
          >
            <ArrowLeft size={16} /> <span className="hidden sm:inline">{t("nav.back")}</span>
          </button>
          <div className="min-w-0 flex-1 text-center leading-tight max-sm:text-left">
            <span className="label-mono block text-muted">{t("nav.total")}</span>
            <AnimatedMoney value={summary?.total ?? 0} className="text-lg font-bold sm:text-xl" />
            <p className="label-mono hidden truncate text-muted sm:block">
              {t("bar.counts", { devices: deviceCount(home), rooms: home.rooms.length })} ·{" "}
              {snapshot ? t("bar.prices.snapshot", { date: snapshot.generatedAt.slice(0, 10) }) : t("bar.prices.example")}
            </p>
          </div>
          {idx < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => !blocker && go(STEPS[idx + 1]!.id)}
              aria-disabled={!!blocker}
              title={blocker ?? undefined}
              className={`touch flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 font-semibold sm:px-5 text-accent-foreground shadow transition ${blocker ? "opacity-40" : "hover:opacity-90"}`}
            >
              {blocker ?? (idx === STEPS.length - 2 ? t("nav.seePlan") : t("nav.next", { name: t(`step.${STEPS[idx + 1]!.id}`) }))}
              {!blocker && <ArrowRight size={16} />}
            </button>
          ) : (
            <button type="button" onClick={() => document.getElementById("plan-list")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="touch flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 font-semibold sm:px-5 text-accent-foreground shadow">
              <List size={16} />
              {t("plan.list")}
            </button>
          )}
        </div>
      </div>}
    </div>
  );
}
