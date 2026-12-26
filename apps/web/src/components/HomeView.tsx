import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button, Card, Label, ToggleButton, ToggleButtonGroup, toast } from "@heroui/react";
import { DoorOpen, Eye, ImagePlus, LayoutGrid, Pencil, Plus, RotateCcw, SquareDashed, Trash2, Wifi, Zap } from "lucide-react";
import { defaultCatalog, type Home, type PlanResult } from "@shp/engine";
import { iconForNeed } from "../lib/icons";
import { layoutHouse, MARGIN, type DeviceNode } from "../lib/layout";
import {
  DOOR_LEN,
  emptyPlan,
  fitBackground,
  hubRange,
  isOutsideAt,
  moveRoom,
  newId,
  RANGE_NOTE,
  resizeRoom,
  sideOfOpening,
  snapRect,
  snapToWall,
  syncPlan,
  WINDOW_LEN,
  type FloorPlan,
  type Opening,
  type Rect,
  type Side,
} from "../lib/floorplan";
import type { PickSummary } from "../lib/picks";
import { load, save } from "../lib/storage";
import { money } from "./controls";
import { LAYERS, layerColor } from "./layers";
import type { PriceSnapshot } from "../lib/snapshot";
import { DeviceDetails, FrontDoor, HubLabel, Legend } from "./HomeViewParts";
import { NudgePad } from "./NudgePad";
import { LABEL_MIN_PX, shortLabel, textSize, unitsPerPx } from "../lib/planScale";
import { arrowDelta, nudgeDevice, nudgeHub, nudgeOpening, nudgeRoom, resizeRoomBy } from "../lib/nudge";

const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));
const hubProtocol = new Map(defaultCatalog.hubs.map((h) => [h.id, h.provides[0] ?? ""]));

/** Read a picture file and shrink it so it fits in browser storage with the rest of the plan. */
async function readImage(file: File): Promise<{ href: string; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("That file isn't an image the browser can open."));
      i.src = url;
    });
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { href: c.toDataURL("image/jpeg", 0.8), w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
const EDIT_SLACK = 180; // extra canvas around the house while editing, so rooms can be dragged outward
const UNITS_PER_FT = 24;

/** Device offsets are stored relative to their room, so devices follow when a room moves. */
type Offsets = Record<string, { dx: number; dy: number }>;

type Selection = { kind: "device" | "room" | "opening" | "hub"; id: string } | null;
type Handles = Partial<Record<Side, true>>;

type Drag =
  | { kind: "device"; key: string; roomId: string; grabX: number; grabY: number; startX: number; startY: number; moved: boolean }
  | { kind: "room"; id: string; mode: "move" | Handles; startX: number; startY: number; plan: FloorPlan; rect: Rect; moved: boolean }
  | { kind: "opening"; id: string; startX: number; startY: number; moved: boolean }
  | { kind: "hub"; id: string; grabX: number; grabY: number; startX: number; startY: number; moved: boolean };

interface Props {
  home: Home;
  result: PlanResult;
  summary: PickSummary;
  snapshot?: PriceSnapshot | null;
  plan: FloorPlan;
  setPlan: (fn: (p: FloorPlan) => FloorPlan) => void;
  onPick: (slotId: string, productId: string) => void;
  onAddRoom: (name: string) => string;
  onRemoveRoom: (id: string) => void;
  onRenameRoom: (id: string, name: string) => void;
  /** The plan row that is highlighted in the list; shared so the map and the list agree. */
  focusSlotId?: string | null;
  onFocusSlot?: (slotId: string | null) => void;
}

const HANDLES: Array<{ id: string; mode: Handles; cursor: string; at: (r: Rect) => [number, number] }> = [
  { id: "nw", mode: { top: true, left: true }, cursor: "nwse-resize", at: (r) => [r.x, r.y] },
  { id: "n", mode: { top: true }, cursor: "ns-resize", at: (r) => [r.x + r.w / 2, r.y] },
  { id: "ne", mode: { top: true, right: true }, cursor: "nesw-resize", at: (r) => [r.x + r.w, r.y] },
  { id: "e", mode: { right: true }, cursor: "ew-resize", at: (r) => [r.x + r.w, r.y + r.h / 2] },
  { id: "se", mode: { bottom: true, right: true }, cursor: "nwse-resize", at: (r) => [r.x + r.w, r.y + r.h] },
  { id: "s", mode: { bottom: true }, cursor: "ns-resize", at: (r) => [r.x + r.w / 2, r.y + r.h] },
  { id: "sw", mode: { bottom: true, left: true }, cursor: "nesw-resize", at: (r) => [r.x, r.y + r.h] },
  { id: "w", mode: { left: true }, cursor: "ew-resize", at: (r) => [r.x, r.y + r.h / 2] },
];

export function HomeView({ home, result, summary, snapshot, plan, setPlan, onPick, onAddRoom, onRemoveRoom, onRenameRoom, focusSlotId = null, onFocusSlot }: Props) {
  const layout = useMemo(() => layoutHouse(result, home.rooms, plan), [result, home.rooms, plan]);
  const offsets: Offsets = plan.deviceOffsets ?? {};
  const setOffsets = (fn: Offsets | ((o: Offsets) => Offsets)) =>
    setPlan((p) => ({ ...p, deviceOffsets: typeof fn === "function" ? fn(p.deviceOffsets ?? {}) : fn }));
  const [layers, setLayers] = useState<Set<string>>(new Set(LAYERS.map((l) => l.id)));
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Selection>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [frozenVb, setFrozenVb] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const reduceMotion = useReducedMotion();
  /** Said aloud to screen readers after each keyboard or button move. */
  const [announce, setAnnounce] = useState("");

  useEffect(() => setSelected(null), [editing]);

  const roomBox = new Map(layout.rooms.map((r) => [r.roomId, r]));
  const rects = Object.values(plan.rooms);
  const pos = (d: DeviceNode) => {
    const off = offsets[d.key];
    const r = roomBox.get(d.roomId);
    return off && r ? { x: r.x + off.dx, y: r.y + off.dy } : { x: d.x, y: d.y };
  };
  const visible = layout.devices.filter((d) => layers.has(d.layer));
  const slotById = new Map(result.slots.map((s) => [s.id, s]));
  const selectedDevice = selected?.kind === "device" ? layout.devices.find((d) => d.key === selected.id) ?? null : null;
  const selectedRoom = selected?.kind === "room" ? layout.rooms.find((r) => r.roomId === selected.id) ?? null : null;
  const selectedOpening = selected?.kind === "opening" ? plan.openings.find((o) => o.id === selected.id) ?? null : null;

  const hubOf = (d: DeviceNode) => {
    const via = summary.picks.get(d.slotId)?.offering.via;
    return via?.kind === "hub" ? via.hubId : null;
  };
  const perRoom = new Map<string, number>();
  const hubSpots = summary.hubs.map((h) => {
    const counts = new Map<string, number>();
    for (const d of layout.devices) if (hubOf(d) === h.hubId) counts.set(d.roomId, (counts.get(d.roomId) ?? 0) + 1);
    const roomId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? layout.rooms[0]?.roomId;
    const room = layout.rooms.find((r) => r.roomId === roomId) ?? layout.rooms[0];
    const manual = plan.hubPos?.[h.hubId];
    if (manual) return { ...h, ...manual };
    if (!room) return { ...h, x: 0, y: 0 };
    const k = perRoom.get(room.roomId) ?? 0;
    perRoom.set(room.roomId, k + 1);
    return { ...h, x: room.x + room.w * 0.58, y: room.y + room.h * 0.4 + k * 60 };
  });

  const pad = MARGIN + (editing ? EDIT_SLACK : 0);
  const liveVb = `${layout.minX - pad} ${layout.minY - pad} ${layout.width + pad * 2} ${layout.height + pad * 2}`;
  const vb = frozenVb ?? liveVb;

  // Labels are sized in screen pixels, so they stay readable however wide the plan is drawn.
  const [pxWidth, setPxWidth] = useState(0);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setPxWidth(el.getBoundingClientRect().width));
    ro.observe(el);
    setPxWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [layout.rooms.length]);
  const upp = unitsPerPx(layout.width + pad * 2, pxWidth);
  const roomFont = textSize(15, LABEL_MIN_PX.room, upp);
  const priceFont = textSize(11, LABEL_MIN_PX.price, upp);
  const deviceFont = textSize(11, LABEL_MIN_PX.device, upp);
  const k = Math.min(2.2, Math.max(1, (16 * upp) / 15)); // device icons grow with the labels
  const qtyOf = (slotId: string) => slotById.get(slotId)?.quantity ?? 1;

  // The map and the list share one highlighted device.
  const lastSlot = useRef<string | null>(null);
  useEffect(() => {
    const s = selectedDevice?.slotId ?? null;
    if (s === lastSlot.current) return;
    lastSlot.current = s;
    if (s !== focusSlotId) onFocusSlot?.(s);
  }, [selectedDevice?.slotId]);
  useEffect(() => {
    if (focusSlotId === lastSlot.current) return;
    lastSlot.current = focusSlotId;
    if (!focusSlotId) return setSelected((s) => (s?.kind === "device" ? null : s));
    const d = layout.devices.find((x) => x.slotId === focusSlotId);
    if (d && !editing) setSelected({ kind: "device", id: d.key });
  }, [focusSlotId]);

  // Delete key removes the selected room/opening while editing.
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      if (selected?.kind === "opening") deleteOpening(selected.id);
      if (selected?.kind === "room") deleteRoom(selected.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const toSvg = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  };

  const begin = (e: React.PointerEvent, d: Drag) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = d;
    setFrozenVb(liveVb);
  };

  const onDeviceDown = (e: React.PointerEvent, d: DeviceNode) => {
    if (editing) return;
    const p = toSvg(e);
    const cur = pos(d);
    begin(e, { kind: "device", key: d.key, roomId: d.roomId, grabX: cur.x - p.x, grabY: cur.y - p.y, startX: p.x, startY: p.y, moved: false });
  };
  const onHubDown = (e: React.PointerEvent, h: { hubId: string; x: number; y: number }) => {
    if (editing) return;
    const p = toSvg(e);
    begin(e, { kind: "hub", id: h.hubId, grabX: h.x - p.x, grabY: h.y - p.y, startX: p.x, startY: p.y, moved: false });
  };
  const onRoomDown = (e: React.PointerEvent, roomId: string, mode: "move" | Handles) => {
    if (!editing) return;
    const p = toSvg(e);
    begin(e, { kind: "room", id: roomId, mode, startX: p.x, startY: p.y, plan, rect: plan.rooms[roomId]!, moved: false });
    setSelected({ kind: "room", id: roomId });
  };
  const onOpeningDown = (e: React.PointerEvent, o: Opening) => {
    if (!editing) return;
    const p = toSvg(e);
    begin(e, { kind: "opening", id: o.id, startX: p.x, startY: p.y, moved: false });
    setSelected({ kind: "opening", id: o.id });
  };

  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const p = toSvg(e);
    if (!g.moved && Math.hypot(p.x - g.startX, p.y - g.startY) < 4) return;
    g.moved = true;
    const dx = p.x - g.startX;
    const dy = p.y - g.startY;

    if (g.kind === "device") {
      const r = roomBox.get(g.roomId);
      if (!r) return;
      const x = p.x + g.grabX;
      const y = p.y + g.grabY;
      setOffsets((o) => ({ ...o, [g.key]: { dx: x - r.x, dy: y - r.y } }));
    } else if (g.kind === "room") {
      const others = Object.entries(g.plan.rooms)
        .filter(([id]) => id !== g.id)
        .map(([, r]) => r);
      const s = g.rect;
      if (g.mode === "move") {
        const to = snapRect({ ...s, x: s.x + dx, y: s.y + dy }, others, "move");
        setPlan(() => moveRoom(g.plan, g.id, to, s, g.plan.openings));
      } else {
        const m = g.mode;
        let r: Rect = {
          x: m.left ? s.x + dx : s.x,
          y: m.top ? s.y + dy : s.y,
          w: s.w + (m.left ? -dx : m.right ? dx : 0),
          h: s.h + (m.top ? -dy : m.bottom ? dy : 0),
        };
        r = snapRect(r, others, m);
        // Keep the opposite edge fixed when a minimum size kicks in.
        if (m.left) r.x = Math.min(r.x, s.x + s.w - r.w);
        if (m.top) r.y = Math.min(r.y, s.y + s.h - r.h);
        setPlan(() => resizeRoom(g.plan, g.id, r, s, g.plan.openings));
      }
    } else if (g.kind === "hub") {
      const at = { x: Math.round(p.x + g.grabX), y: Math.round(p.y + g.grabY) };
      setPlan((pl) => ({ ...pl, hubPos: { ...pl.hubPos, [g.id]: at } }));
    } else {
      setPlan((pl) => {
        const o = pl.openings.find((x) => x.id === g.id);
        if (!o) return pl;
        const snapped = snapToWall(p, Object.values(pl.rooms), o.len);
        if (!snapped) return pl;
        return { ...pl, openings: pl.openings.map((x) => (x.id === g.id ? { ...x, ...snapped } : x)) };
      });
    }
  };

  const onUp = () => {
    const g = drag.current;
    drag.current = null;
    setFrozenVb(null);
    if (!g || g.moved) return;
    if (g.kind === "device") setSelected((s) => (s?.kind === "device" && s.id === g.key ? null : { kind: "device", id: g.key }));
  };

  // ---- Moving without a pointer ----------------------------------------------
  const nameOf = (sel: NonNullable<Selection>): string => {
    if (sel.kind === "room") return home.rooms.find((r) => r.id === sel.id)?.name ?? "Room";
    if (sel.kind === "opening") return plan.openings.find((o) => o.id === sel.id)?.kind === "window" ? "Window" : "Door";
    if (sel.kind === "hub") return hubName.get(sel.id) ?? "Hub";
    const d = layout.devices.find((x) => x.key === sel.id);
    return slotById.get(d?.slotId ?? "")?.needLabel ?? "Device";
  };
  const moveBy = (sel: NonNullable<Selection>, dx: number, dy: number) => {
    if (sel.kind === "room") setPlan((p) => nudgeRoom(p, sel.id, dx, dy));
    else if (sel.kind === "opening") setPlan((p) => nudgeOpening(p, sel.id, dx, dy));
    else if (sel.kind === "hub") {
      const h = hubSpots.find((x) => x.hubId === sel.id);
      if (h) setPlan((p) => ({ ...p, hubPos: nudgeHub(p.hubPos, sel.id, h, dx, dy) }));
    } else {
      const d = layout.devices.find((x) => x.key === sel.id);
      const r = d && roomBox.get(d.roomId);
      if (!d || !r) return;
      const cur = pos(d);
      setOffsets((o) => nudgeDevice(o, sel.id, { dx: cur.x - r.x, dy: cur.y - r.y }, dx, dy));
    }
    const dir = dx < 0 ? "left" : dx > 0 ? "right" : dy < 0 ? "up" : "down";
    setAnnounce(`${nameOf(sel)} moved ${dir}`);
  };
  const sizeBy = (id: string, dw: number, dh: number) => {
    setPlan((p) => resizeRoomBy(p, id, dw, dh));
    setAnnounce(`${nameOf({ kind: "room", id })} is now ${dw > 0 ? "wider" : dw < 0 ? "narrower" : dh > 0 ? "taller" : "shorter"}`);
  };
  /** Arrow keys move the focused item; Enter or Space selects it. Shift plus an arrow resizes a room. */
  const onItemKey = (e: React.KeyboardEvent, sel: NonNullable<Selection>) => {
    const d = arrowDelta(e.key);
    if (d) {
      e.preventDefault();
      e.stopPropagation();
      if (sel.kind === "room" && e.shiftKey) sizeBy(sel.id, d.dx, d.dy);
      else moveBy(sel, d.dx, d.dy);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected((s) => (s?.kind === sel.kind && s.id === sel.id && (sel.kind === "device" || sel.kind === "hub") ? null : sel));
    }
  };

  // ---- Editing actions -------------------------------------------------------
  const targetRoom = (): Rect | undefined =>
    (selectedRoom && plan.rooms[selectedRoom.roomId]) || plan.rooms[home.rooms[0]?.id ?? ""];

  const addOpening = (kind: Opening["kind"]) => {
    const r = targetRoom();
    if (!r) return toast.warning("Add a room first.");
    const len = kind === "door" ? DOOR_LEN : WINDOW_LEN;
    // Doors start on the bottom wall, windows on the top wall, then can be dragged anywhere.
    const guess = kind === "door" ? { x: r.x + r.w * 0.6, y: r.y + r.h } : { x: r.x + r.w * 0.5, y: r.y };
    const snapped = snapToWall(guess, Object.values(plan.rooms), len)!;
    const o: Opening = { id: newId(kind), kind, len, ...snapped };
    setPlan((p) => ({ ...p, openings: [...p.openings, o] }));
    setSelected({ kind: "opening", id: o.id });
  };
  const deleteOpening = (id: string) => {
    setPlan((p) => ({ ...p, openings: p.openings.filter((o) => o.id !== id) }));
    setSelected(null);
  };
  const deleteRoom = (id: string) => {
    const name = home.rooms.find((r) => r.id === id)?.name ?? "Room";
    onRemoveRoom(id);
    setSelected(null);
    toast(`Removed ${name}`);
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const img = await readImage(file);
      const house = { x: layout.minX, y: layout.minY, w: layout.width, h: layout.height };
      setPlan((p) => ({ ...p, background: { href: img.href, ...fitBackground(img, house) } }));
      toast.success("Floor plan image added", { description: "Resize it to match your rooms, then drag rooms over it." });
    } catch (err) {
      toast.danger("Couldn't use that image", { description: err instanceof Error ? err.message : undefined });
    }
  };
  const setBackground = (patch: Partial<NonNullable<FloorPlan["background"]>>) =>
    setPlan((p) => (p.background ? { ...p, background: { ...p.background, ...patch } } : p));
  const [newRoom, setNewRoom] = useState("");
  const addRoom = () => {
    const name = newRoom.trim();
    if (!name) return;
    const id = onAddRoom(name);
    setNewRoom("");
    setSelected({ kind: "room", id });
    toast.success(`Added ${name}`, { description: "Drag it into place and pull the handles to resize." });
  };

  // ---- Rendering helpers -----------------------------------------------------
  const ownerSide = (o: Opening): { side: Side; exterior: boolean } | null => {
    for (const b of layout.rooms) {
      const side = sideOfOpening(b, o);
      if (side) return { side, exterior: isOutsideAt(o, side, rects) };
    }
    return null;
  };

  return (
    <div className="space-y-4" data-testid="floor-plan">
      <Card className="min-w-0 overflow-hidden">
        <Card.Header className="flex-row flex-wrap items-center gap-2">
          <ToggleButtonGroup
            aria-label="Mode"
            size="sm"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={new Set([editing ? "edit" : "view"])}
            onSelectionChange={(k) => setEditing([...k][0] === "edit")}
          >
            <ToggleButton id="view">
              <Eye size={14} /> View
            </ToggleButton>
            <ToggleButton id="edit">
              <ToggleButtonGroup.Separator />
              <Pencil size={14} /> Edit floor plan
            </ToggleButton>
          </ToggleButtonGroup>

          {editing ? (
            <>
              <Button size="sm" variant="secondary" onPress={() => addOpening("door")}>
                <DoorOpen size={14} /> Door
              </Button>
              <Button size="sm" variant="secondary" onPress={() => addOpening("window")}>
                <SquareDashed size={14} /> Window
              </Button>
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  addRoom();
                }}
              >
                <input
                  aria-label="New room name"
                  placeholder="New room…"
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  className="w-32 rounded-lg border border-field-border bg-field px-2 py-1 text-sm text-field-foreground outline-none focus:border-field-border-focus"
                />
                <Button size="sm" type="submit" isDisabled={!newRoom.trim()}>
                  <Plus size={14} /> Room
                </Button>
              </form>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                aria-label="Floor plan image file"
                className="hidden"
                onChange={(e) => {
                  void uploadImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button size="sm" variant="secondary" onPress={() => fileInput.current?.click()}>
                <ImagePlus size={14} /> {plan.background ? "Replace image" : "Upload plan image"}
              </Button>
              {plan.background && (
                <>
                  <label className="flex items-center gap-1 text-xs text-muted">
                    Fade
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(plan.background.opacity * 100)}
                      onChange={(e) => setBackground({ opacity: Number(e.target.value) / 100 })}
                      className="w-20"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-xs text-muted">
                    Size
                    <input
                      type="range"
                      min={20}
                      max={300}
                      value={Math.round((plan.background.w / (layout.width || 1)) * 100)}
                      onChange={(e) => {
                        const b = plan.background!;
                        const w = Math.max(60, ((layout.width || 1) * Number(e.target.value)) / 100);
                        setBackground({ w, h: Math.round((w * b.h) / b.w) });
                      }}
                      className="w-20"
                    />
                  </label>
                  <Button size="sm" variant="ghost" onPress={() => setPlan(({ background: _b, ...p }) => p)}>
                    <Trash2 size={14} /> Remove image
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                aria-label="Auto-arrange: put rooms back in a grid with default doors and windows"
                onPress={() => {
                  setPlan(() => syncPlan(emptyPlan(), home.rooms));
                  setSelected(null);
                }}
              >
                <LayoutGrid size={14} /> Auto-arrange
              </Button>
            </>
          ) : (
            <>
              <ToggleButtonGroup
                aria-label="Visible layers"
                size="md"
                selectionMode="multiple"
                selectedKeys={layers}
                onSelectionChange={(keys) => setLayers(new Set([...keys].map(String)))}
                className="flex-wrap"
              >
                {LAYERS.map((l, i) => {
                  const Icon = l.icon;
                  return (
                    <ToggleButton key={l.id} id={l.id} aria-label={l.label} className="min-h-11 min-w-11 text-sm">
                      {i > 0 && <ToggleButtonGroup.Separator />}
                      <Icon size={18} className={l.color} />
                      <span className="hidden sm:inline">{l.label}</span>
                    </ToggleButton>
                  );
                })}
              </ToggleButtonGroup>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                isDisabled={Object.keys(offsets).length === 0}
                onPress={() => setOffsets({})}
              >
                <RotateCcw size={14} /> Reset devices
              </Button>
            </>
          )}
        </Card.Header>

        <Card.Content className="p-0">
          {layout.rooms.length === 0 ? (
            <p className="p-6 text-sm text-muted">No rooms yet. Switch to Edit floor plan and add one.</p>
          ) : (
            <>
            <p id="plan-summary" className="sr-only">
              {layout.rooms.length} {layout.rooms.length === 1 ? "room" : "rooms"}, {layout.devices.length} devices.{" "}
              {layout.rooms
                .map((r) => `${r.name}: ${layout.devices.filter((d) => d.roomId === r.roomId).length} devices`)
                .join(". ")}
              . Tab to a {editing ? "room, door or window" : "device or hub"} and use the arrow keys to move it.
            </p>
            <div role="status" aria-live="polite" className="sr-only">{announce}</div>
            <div className="overflow-x-auto overscroll-x-contain">
            <svg
              ref={svgRef}
              viewBox={vb}
              style={{ touchAction: "pan-x pan-y pinch-zoom" }}
              className="block h-auto max-h-[88vh] w-full min-w-[720px] select-none"
              role="group"
              aria-label="Floor plan with device placement"
              aria-describedby="plan-summary"
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onPointerDown={() => setSelected(null)}
            >
              <defs>
                <radialGradient id="bulb-glow">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
                </radialGradient>
                <pattern id="floor" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M24 0H0V24" fill="none" className="stroke-border" strokeWidth="0.6" opacity="0.6" />
                </pattern>
                <pattern id="edit-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="1" cy="1" r="1" className="fill-border" />
                </pattern>
              </defs>

              {/* Outside */}
              <rect x={-1e4} y={-1e4} width={2e4} height={2e4} className={editing ? "fill-surface-secondary" : "fill-success/5"} />
              {editing && <rect x={-1e4} y={-1e4} width={2e4} height={2e4} fill="url(#edit-grid)" />}

              {plan.background && (
                <image
                  href={plan.background.href}
                  x={plan.background.x}
                  y={plan.background.y}
                  width={plan.background.w}
                  height={plan.background.h}
                  opacity={plan.background.opacity}
                  preserveAspectRatio="none"
                  pointerEvents="none"
                />
              )}

              {/* Rooms */}
              {layout.rooms.map((r) => {
                const roomTotal = summary.rooms.find((x) => x.roomId === r.roomId)?.total ?? 0;
                const isSel = selected?.kind === "room" && selected.id === r.roomId;
                return (
                  <g key={r.roomId}>
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} className="fill-surface" fillOpacity={plan.background ? 0.35 : 1} />
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="url(#floor)" />
                    <rect
                      x={r.x}
                      y={r.y}
                      width={r.w}
                      height={r.h}
                      fill={editing ? "transparent" : "none"}
                      className={isSel ? "stroke-accent" : "stroke-foreground"}
                      strokeWidth={5 * Math.min(upp, 2)}
                      style={{ cursor: editing ? "move" : undefined, touchAction: editing ? "none" : undefined }}
                      onPointerDown={editing ? (e) => onRoomDown(e, r.roomId, "move") : undefined}
                      {...(editing
                        ? {
                            tabIndex: 0,
                            role: "button",
                            "aria-label": `Room ${r.name}. Arrow keys move it; Shift plus arrow resizes it.`,
                            onFocus: () => setSelected({ kind: "room", id: r.roomId }),
                            onKeyDown: (e: React.KeyboardEvent) => onItemKey(e, { kind: "room", id: r.roomId }),
                          }
                        : {})}
                    />
                    <text
                      x={r.x + 14}
                      y={r.y + roomFont + 8}
                      fontSize={Math.min(roomFont, Math.max(15, (r.w - 28) / (Math.max(r.name.length, 4) * 0.58)))}
                      paintOrder="stroke"
                      strokeWidth={4}
                      strokeLinejoin="round"
                      className="pointer-events-none fill-foreground stroke-surface font-semibold"
                    >
                      {r.name}
                    </text>
                    <text
                      x={r.x + 14}
                      y={r.y + roomFont + priceFont + 12}
                      fontSize={priceFont}
                      paintOrder="stroke"
                      strokeWidth={3}
                      strokeLinejoin="round"
                      className="pointer-events-none fill-foreground/80 stroke-surface"
                    >
                      {editing ? `≈ ${Math.round(r.w / UNITS_PER_FT)} × ${Math.round(r.h / UNITS_PER_FT)} ft` : money(roomTotal)}
                    </text>
                    {!editing &&
                      r.entry.suggested &&
                      layout.devices.some((d) => d.roomId === r.roomId && /doorbell|lock|deadbolt/.test(d.deviceClass ?? "")) && (
                        <g opacity={0.7}>
                          <FrontDoor entry={r.entry} fontSize={priceFont} />
                        </g>
                      )}
                  </g>
                );
              })}

              {/* Doors & windows */}
              {layout.openings.map((o) => {
                const owner = ownerSide(o);
                const isSel = selected?.kind === "opening" && selected.id === o.id;
                const half = o.len / 2;
                const h = o.orient === "h";
                const inward = owner ? { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] }[owner.side] : [0, -1];
                const [nx, ny] = inward as [number, number];
                const hit = (
                  <rect
                    x={h ? o.x - half - 4 : o.x - 10}
                    y={h ? o.y - 10 : o.y - half - 4}
                    width={h ? o.len + 8 : 20}
                    height={h ? 20 : o.len + 8}
                    fill="transparent"
                    style={{ cursor: editing ? "grab" : undefined }}
                    onPointerDown={editing ? (e) => onOpeningDown(e, o) : undefined}
                    {...(editing
                      ? {
                          tabIndex: 0,
                          role: "button",
                          "aria-label": `${o.kind === "window" ? "Window" : "Door"}. Arrow keys slide it along the wall.`,
                          onFocus: () => setSelected({ kind: "opening", id: o.id }),
                          onKeyDown: (e: React.KeyboardEvent) => onItemKey(e, { kind: "opening", id: o.id }),
                        }
                      : {})}
                  />
                );
                const selRing = isSel && (
                  <rect
                    x={h ? o.x - half - 6 : o.x - 12}
                    y={h ? o.y - 12 : o.y - half - 6}
                    width={h ? o.len + 12 : 24}
                    height={h ? 24 : o.len + 12}
                    rx={6}
                    fill="none"
                    className="stroke-accent"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                );
                if (o.kind === "window") {
                  return (
                    <g key={o.id}>
                      <rect
                        x={h ? o.x - half : o.x - 4}
                        y={h ? o.y - 4 : o.y - half}
                        width={h ? o.len : 8}
                        height={h ? 8 : o.len}
                        className="fill-sky-300/70 stroke-foreground"
                        strokeWidth={1.5}
                        pointerEvents="none"
                      />
                      {selRing}
                      {hit}
                    </g>
                  );
                }
                // Door: gap in the wall + swing arc into the room it belongs to.
                const hx = h ? o.x - half : o.x;
                const hy = h ? o.y : o.y - half;
                const lx = hx + nx * o.len;
                const ly = hy + ny * o.len;
                const ex = h ? o.x + half : o.x;
                const ey = h ? o.y : o.y + half;
                const sweep = h ? (ny < 0 ? 1 : 0) : nx > 0 ? 1 : 0;
                const outside = owner?.exterior ?? false;
                return (
                  <g key={o.id}>
                    <rect
                      x={h ? o.x - half : o.x - 4}
                      y={h ? o.y - 4 : o.y - half}
                      width={h ? o.len : 8}
                      height={h ? 8 : o.len}
                      className={outside ? "fill-amber-700/80" : "fill-surface"}
                      pointerEvents="none"
                    />
                    <path
                      d={`M ${hx} ${hy} L ${lx} ${ly} A ${o.len} ${o.len} 0 0 ${sweep} ${ex} ${ey}`}
                      fill="none"
                      className="stroke-muted"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      pointerEvents="none"
                    />
                    {outside && !editing && (
                      <text
                        x={o.x - nx * 18}
                        y={o.y - ny * 18 + 4}
                        textAnchor={nx > 0 ? "end" : nx < 0 ? "start" : "middle"}
                        fontSize={priceFont}
                        className="pointer-events-none fill-muted"
                      >
                        outside door
                      </text>
                    )}
                    {selRing}
                    {hit}
                  </g>
                );
              })}

              {/* Light glow + view cones */}
              {visible.map((d) => {
                const p = pos(d);
                if (d.deviceClass === "smart-bulb")
                  return (
                    <circle key={`g-${d.key}`} cx={p.x} cy={p.y} r={46} fill="url(#bulb-glow)" pointerEvents="none" opacity={editing ? 0.3 : 1} />
                  );
                if (!d.cone || editing) return null;
                const { angle, spread, radius } = d.cone;
                const a1 = ((angle - spread / 2) * Math.PI) / 180;
                const a2 = ((angle + spread / 2) * Math.PI) / 180;
                const color = d.deviceClass === "motion-sensor" ? "fill-violet-500/10 stroke-violet-500/40" : "fill-rose-500/10 stroke-rose-500/40";
                return (
                  <path
                    key={`c-${d.key}`}
                    d={`M ${p.x} ${p.y} L ${p.x + radius * Math.cos(a1)} ${p.y + radius * Math.sin(a1)} A ${radius} ${radius} 0 0 1 ${p.x + radius * Math.cos(a2)} ${p.y + radius * Math.sin(a2)} Z`}
                    className={color}
                    strokeWidth={1}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                );
              })}

              {/* Approximate radio range around each hub */}
              {!editing &&
                layers.has("links") &&
                hubSpots.map((h) => {
                  const range = hubRange(hubProtocol.get(h.hubId) ?? "");
                  if (!range) return null;
                  const r = range.feet * UNITS_PER_FT;
                  return (
                    <g key={`range-${h.hubId}`} pointerEvents="none" data-testid="hub-range">
                      <circle cx={h.x} cy={h.y} r={r} className="fill-accent/5 stroke-accent/50" strokeWidth={1.5} strokeDasharray="2 6" />
                      <text x={h.x} y={h.y - r - 6} textAnchor="middle" fontSize={priceFont} className="fill-muted">
                        ≈{range.feet} ft range (approximate)
                      </text>
                    </g>
                  );
                })}

              {/* Hub links + hubs */}
              {!editing &&
                layers.has("links") &&
                visible.map((d) => {
                  const hub = hubSpots.find((h) => h.hubId === hubOf(d));
                  if (!hub || d.companion) return null;
                  const p = pos(d);
                  const hot = (selected?.kind === "device" && selected.id === d.key) || hovered === d.key;
                  return (
                    <line
                      key={`l-${d.key}`}
                      x1={hub.x}
                      y1={hub.y}
                      x2={p.x}
                      y2={p.y}
                      className={hot ? "stroke-accent" : "stroke-accent/70"}
                      strokeWidth={(hot ? 3.5 : 2.2) * Math.min(upp, 2)}
                      strokeDasharray="5 4"
                      pointerEvents="none"
                    >
                      {!reduceMotion && <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />}
                    </line>
                  );
                })}
              {!editing &&
                layers.has("links") &&
                hubSpots.map((h) => (
                  <g
                    key={h.hubId}
                    className="cursor-grab active:cursor-grabbing"
                    style={{ touchAction: "none" }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Move ${hubName.get(h.hubId) ?? "hub"}. Arrow keys move it.`}
                    onPointerDown={(e) => onHubDown(e, h)}
                    onKeyDown={(e) => onItemKey(e, { kind: "hub", id: h.hubId })}
                  >
                    <circle cx={h.x} cy={h.y} r={20 * k} className="fill-accent stroke-background" strokeWidth={3} />
                    <Wifi x={h.x - 10 * k} y={h.y - 10 * k} width={20 * k} height={20 * k} className="text-accent-foreground" />
                    <g pointerEvents="none">
                      <HubLabel x={h.x} y={h.y + 24 * k} scale={Math.max(1, textSize(11, LABEL_MIN_PX.hub, upp) / 11)} text={(hubName.get(h.hubId) ?? "").replace(/\s*\(.*\)/, "").slice(0, 26)} />
                    </g>
                  </g>
                ))}

              {/* Devices */}
              {visible.map((d) => {
                const p = pos(d);
                const slot = slotById.get(d.slotId);
                const Icon = d.companion ? Zap : iconForNeed(slot?.needId ?? "");
                const isSel = selected?.kind === "device" && selected.id === d.key;
                const missing = !summary.picks.get(d.slotId);
                const first = d.key.endsWith("#0") && !d.companion;
                const qty = qtyOf(d.slotId);
                const text = first ? `${shortLabel(slot?.needLabel ?? "")}${qty > 1 ? ` ×${qty}` : ""}` : "";
                const r = (d.companion ? 11 : 15) * k;
                const hot = isSel || focusSlotId === d.slotId;
                return (
                  <g
                    key={d.key}
                    transform={`translate(${p.x} ${p.y})`}
                    className={`${editing ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"} ${layerColor[d.layer]}`}
                    style={{ touchAction: "none" }}
                    opacity={editing ? 0.35 : 1}
                    onPointerDown={(e) => onDeviceDown(e, d)}
                    onPointerEnter={() => setHovered(d.key)}
                    onPointerLeave={() => setHovered((h) => (h === d.key ? null : h))}
                    role="button"
                    tabIndex={editing ? -1 : 0}
                    aria-pressed={isSel}
                    aria-label={`${slot?.needLabel ?? "Device"} in ${slot?.roomName ?? ""}. Enter shows details; arrow keys move it.`}
                    onKeyDown={(e) => onItemKey(e, { kind: "device", id: d.key })}
                  >
                    {hot && (
                      <circle r={r + 7 * k} fill="none" className="stroke-current" strokeWidth={2.5}>
                        {isSel && !reduceMotion && <animate attributeName="opacity" values="0.9;0.3;0.9" dur="1.6s" repeatCount="indefinite" />}
                      </circle>
                    )}
                    <circle
                      r={r}
                      className={`${missing ? "fill-danger-soft" : "fill-surface"} stroke-current`}
                      strokeWidth={(hot || hovered === d.key ? 3.5 : 2.5) * Math.min(k, 1.6)}
                      strokeDasharray={d.companion ? "3 2" : undefined}
                    />
                    <Icon x={-r * 0.6} y={-r * 0.6} width={r * 1.2} height={r * 1.2} />
                    {text && !editing && (
                      <text
                        y={r + deviceFont + 3}
                        textAnchor="middle"
                        fontSize={deviceFont}
                        paintOrder="stroke"
                        strokeWidth={4}
                        strokeLinejoin="round"
                        className="pointer-events-none fill-foreground stroke-surface font-medium"
                      >
                        {text}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Resize handles for the selected room */}
              {editing &&
                selectedRoom &&
                HANDLES.map((hd) => {
                  const [x, y] = hd.at(selectedRoom);
                  return (
                    <rect
                      key={hd.id}
                      x={x - 7}
                      y={y - 7}
                      width={14}
                      height={14}
                      rx={3}
                      className="fill-background stroke-accent"
                      strokeWidth={2.5}
                      style={{ cursor: hd.cursor }}
                      onPointerDown={(e) => onRoomDown(e, selectedRoom.roomId, hd.mode)}
                    />
                  );
                })}

              {/* Hover label */}
              {!editing &&
                hovered &&
                (() => {
                  const d = layout.devices.find((x) => x.key === hovered);
                  if (!d || !layers.has(d.layer)) return null;
                  const p = pos(d);
                  const pick = summary.picks.get(d.slotId);
                  const label = d.companion ? "3-way companion" : pick?.offering.name ?? slotById.get(d.slotId)?.needLabel ?? "";
                  const fs = deviceFont;
                  const w = Math.min(240 * (fs / 11), label.length * 0.6 * fs + 20);
                  return (
                    <g pointerEvents="none" transform={`translate(${p.x - w / 2} ${p.y - 30 * k - fs * 1.6})`}>
                      <rect width={w} height={fs * 2.1} rx={8} className="fill-foreground" opacity={0.92} />
                      <text x={w / 2} y={fs * 1.4} textAnchor="middle" fontSize={fs} className="fill-background">
                        {label.length > 36 ? `${label.slice(0, 35)}…` : label}
                      </text>
                    </g>
                  );
                })()}
            </svg>
            </div>
            <p className="px-4 pb-3 pt-1 text-xs text-muted sm:hidden">Swipe sideways to see the whole plan, or pinch to zoom.</p>
            </>
          )}
        </Card.Content>
      </Card>

      <aside className="mx-auto w-full max-w-xl min-w-0 space-y-3 lg:max-w-3xl">
        <AnimatePresence mode="wait">
          {editing ? (
            <motion.div key={`edit-${selected?.id ?? "none"}`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
              <EditPanel
                room={selectedRoom}
                opening={selectedOpening}
                onMove={(dx, dy) => selected && moveBy(selected, dx, dy)}
                onResize={selectedRoom ? (dw, dh) => sizeBy(selectedRoom.roomId, dw, dh) : undefined}
                onRename={(name) => selectedRoom && onRenameRoom(selectedRoom.roomId, name)}
                onDeleteRoom={() => selectedRoom && deleteRoom(selectedRoom.roomId)}
                onDeleteOpening={() => selectedOpening && deleteOpening(selectedOpening.id)}
                onOpeningKind={(kind) =>
                  selectedOpening &&
                  setPlan((p) => ({
                    ...p,
                    openings: p.openings.map((o) =>
                      o.id === selectedOpening.id ? { ...o, kind, len: kind === "door" ? DOOR_LEN : WINDOW_LEN } : o,
                    ),
                  }))
                }
                exterior={selectedOpening ? ownerSide(selectedOpening)?.exterior ?? false : false}
              />
            </motion.div>
          ) : selectedDevice ? (
            <motion.div key={selectedDevice.key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
              <DeviceDetails node={selectedDevice} result={result} summary={summary} snapshot={snapshot} onPick={onPick} onClose={() => setSelected(null)} />
              <div className="mt-3">
                <NudgePad name={nameOf(selected!)} onMove={(dx, dy) => moveBy(selected!, dx, dy)} />
              </div>
            </motion.div>
          ) : selected?.kind === "hub" ? (
            <motion.div key={`hub-${selected.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <NudgePad name={nameOf(selected)} onMove={(dx, dy) => moveBy(selected, dx, dy)} />
            </motion.div>
          ) : (
            <motion.div key="legend" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Legend devices={layout.devices} hubs={summary.hubs.length} />
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
}

function EditPanel({
  room,
  opening,
  exterior,
  onRename,
  onDeleteRoom,
  onDeleteOpening,
  onOpeningKind,
  onMove,
  onResize,
}: {
  room: { roomId: string; name: string; w: number; h: number } | null;
  opening: Opening | null;
  exterior: boolean;
  onRename: (name: string) => void;
  onDeleteRoom: () => void;
  onDeleteOpening: () => void;
  onOpeningKind: (kind: Opening["kind"]) => void;
  onMove: (dx: number, dy: number) => void;
  onResize?: (dw: number, dh: number) => void;
}) {
  if (room) {
    return (
      <Card>
        <Card.Header>
          <Card.Title>Room</Card.Title>
          <Card.Description>Drag to move. Pull the handles to resize; edges snap to neighbouring rooms.</Card.Description>
        </Card.Header>
        <Card.Content className="gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <Label>Name</Label>
            <input
              value={room.name}
              onChange={(e) => onRename(e.target.value)}
              className="rounded-lg border border-field-border bg-field px-2 py-1.5 text-field-foreground outline-none focus:border-field-border-focus"
            />
          </label>
          <p className="text-sm text-muted">
            About {Math.round(room.w / UNITS_PER_FT)} × {Math.round(room.h / UNITS_PER_FT)} ft
          </p>
          <Button size="sm" variant="danger-soft" onPress={onDeleteRoom}>
            <Trash2 size={14} /> Delete room
          </Button>
          <p className="text-xs text-muted">Deleting a room also removes its devices from the plan.</p>
          <NudgePad name={room.name} onMove={onMove} onResize={onResize} />
        </Card.Content>
      </Card>
    );
  }
  if (opening) {
    return (
      <Card>
        <Card.Header>
          <Card.Title>{opening.kind === "door" ? "Door" : "Window"}</Card.Title>
          <Card.Description>
            Drag along a wall or onto another wall; it snaps to the nearest one. {exterior ? "This is on an outside wall." : "This is on an inside wall."}
          </Card.Description>
        </Card.Header>
        <Card.Content className="gap-3">
          <ToggleButtonGroup
            aria-label="Opening type"
            size="sm"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={new Set([opening.kind])}
            onSelectionChange={(k) => onOpeningKind([...k][0] as Opening["kind"])}
          >
            <ToggleButton id="door">
              <DoorOpen size={14} /> Door
            </ToggleButton>
            <ToggleButton id="window">
              <ToggleButtonGroup.Separator />
              <SquareDashed size={14} /> Window
            </ToggleButton>
          </ToggleButtonGroup>
          <Button size="sm" variant="danger-soft" onPress={onDeleteOpening}>
            <Trash2 size={14} /> Delete
          </Button>
          <p className="text-xs text-muted">
            Contact sensors go on doors and windows. A door on an outside wall becomes the front door for doorbells and locks.
          </p>
          <NudgePad name={opening.kind === "door" ? "the door" : "the window"} onMove={onMove} />
        </Card.Content>
      </Card>
    );
  }
  return (
    <Card>
      <Card.Header>
        <Card.Title>Edit floor plan</Card.Title>
        <Card.Description>Click a room, door or window to select it.</Card.Description>
      </Card.Header>
      <Card.Content className="gap-1.5 text-sm text-muted">
        <p>• Drag a room to move it; drag its handles to resize. Or Tab to it and use the arrow keys (Shift plus an arrow resizes).</p>
        <p>• Drag doors and windows; they snap to walls. Arrow keys slide the one you have focused.</p>
        <p>• Add rooms, doors and windows from the toolbar.</p>
        <p>• Press Delete to remove the selected item.</p>
        <p>• Devices follow their room. Switch back to View to see them.</p>
      </Card.Content>
    </Card>
  );
}
