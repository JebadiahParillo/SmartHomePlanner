import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Card, Chip, ToggleButton, ToggleButtonGroup, Tooltip } from "@heroui/react";
import { Cable, Camera, Lightbulb, Plug, Radio as RadioIcon, RotateCcw, ShieldCheck, Thermometer, Wifi, Zap } from "lucide-react";
import { defaultCatalog, type Home, type PlanResult } from "@shp/engine";
import { iconForNeed } from "../lib/icons";
import { layoutHouse, MARGIN, type DeviceNode, type Layer } from "../lib/layout";
import type { PickSummary } from "../lib/picks";
import { load, save } from "../lib/storage";
import { money } from "./controls";

const LAYERS: Array<{ id: Layer | "links"; label: string; icon: typeof Lightbulb; color: string }> = [
  { id: "lights", label: "Lights", icon: Lightbulb, color: "text-amber-500" },
  { id: "power", label: "Power", icon: Plug, color: "text-sky-500" },
  { id: "sensors", label: "Sensors", icon: RadioIcon, color: "text-violet-500" },
  { id: "security", label: "Security", icon: ShieldCheck, color: "text-rose-500" },
  { id: "climate", label: "Climate", icon: Thermometer, color: "text-orange-500" },
  { id: "links", label: "Hub links", icon: Cable, color: "text-accent" },
];
const layerColor = Object.fromEntries(LAYERS.map((l) => [l.id, l.color])) as Record<Layer | "links", string>;
const protocolName = new Map(defaultCatalog.protocols.map((p) => [p.id, p.name]));
const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));

type Pos = Record<string, { x: number; y: number }>;

interface Props {
  home: Home;
  result: PlanResult;
  summary: PickSummary;
  onPick: (slotId: string, productId: string) => void;
}

export function HomeView({ home, result, summary, onPick }: Props) {
  const layout = useMemo(() => layoutHouse(result, home.rooms), [result, home.rooms]);
  const [moved, setMoved] = useState<Pos>(() => load("shp.layout", {}));
  const [layers, setLayers] = useState<Set<string>>(new Set(LAYERS.map((l) => l.id)));
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ key: string; dx: number; dy: number; startX: number; startY: number; moved: boolean } | null>(null);

  const pos = (d: DeviceNode) => moved[d.key] ?? { x: d.x, y: d.y };
  const visible = layout.devices.filter((d) => layers.has(d.layer));
  const slotById = new Map(result.slots.map((s) => [s.id, s]));
  const selectedNode = layout.devices.find((d) => d.key === selected) ?? null;

  // Hubs sit in the middle of the house; links go to every device whose pick routes through them.
  const hubOf = (d: DeviceNode) => {
    const via = summary.picks.get(d.slotId)?.offering.via;
    return via?.kind === "hub" ? via.hubId : null;
  };
  // Each hub sits in the room with the most devices that use it; several hubs in one room line up.
  const perRoom = new Map<string, number>();
  const hubSpots = summary.hubs.map((h) => {
    const counts = new Map<string, number>();
    for (const d of layout.devices) if (hubOf(d) === h.hubId) counts.set(d.roomId, (counts.get(d.roomId) ?? 0) + 1);
    const roomId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? layout.rooms[0]?.roomId;
    const room = layout.rooms.find((r) => r.roomId === roomId) ?? layout.rooms[0]!;
    const k = perRoom.get(room.roomId) ?? 0;
    perRoom.set(room.roomId, k + 1);
    return { ...h, x: room.x + room.w * 0.58, y: room.y + room.h * 0.4 + k * 60 };
  });

  const toSvg = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  };

  const onDown = (e: React.PointerEvent, d: DeviceNode) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toSvg(e);
    const cur = pos(d);
    drag.current = { key: d.key, dx: cur.x - p.x, dy: cur.y - p.y, startX: p.x, startY: p.y, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const p = toSvg(e);
    if (!g.moved && Math.hypot(p.x - g.startX, p.y - g.startY) < 4) return;
    g.moved = true;
    const x = Math.max(-MARGIN + 12, Math.min(layout.width + MARGIN - 12, p.x + g.dx));
    const y = Math.max(-MARGIN + 12, Math.min(layout.height + MARGIN - 12, p.y + g.dy));
    setMoved((m) => ({ ...m, [g.key]: { x, y } }));
  };
  const onUp = () => {
    const g = drag.current;
    drag.current = null;
    if (!g) return;
    if (g.moved) setMoved((m) => (save("shp.layout", m), m));
    else setSelected((s) => (s === g.key ? null : g.key));
  };

  const vb = `${-MARGIN} ${-MARGIN} ${layout.width + MARGIN * 2} ${layout.height + MARGIN * 2}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="min-w-0 overflow-hidden">
        <Card.Header className="flex-row flex-wrap items-center gap-2">
          <ToggleButtonGroup
            aria-label="Visible layers"
            size="sm"
            selectionMode="multiple"
            selectedKeys={layers}
            onSelectionChange={(keys) => setLayers(new Set([...keys].map(String)))}
            className="flex-wrap"
          >
            {LAYERS.map((l, i) => {
              const Icon = l.icon;
              return (
                <ToggleButton key={l.id} id={l.id} aria-label={l.label}>
                  {i > 0 && <ToggleButtonGroup.Separator />}
                  <Icon size={14} className={l.color} />
                  <span className="hidden sm:inline">{l.label}</span>
                </ToggleButton>
              );
            })}
          </ToggleButtonGroup>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            isDisabled={Object.keys(moved).length === 0}
            onPress={() => {
              setMoved({});
              save("shp.layout", {});
            }}
          >
            <RotateCcw size={14} /> Reset layout
          </Button>
        </Card.Header>
        <Card.Content className="p-0">
          {layout.rooms.length === 0 ? (
            <p className="p-6 text-sm text-muted">Add a room in the planner to see it here.</p>
          ) : (
            <svg
              ref={svgRef}
              viewBox={vb}
              className="block h-auto w-full touch-none select-none"
              role="img"
              aria-label="Floor plan with device placement"
              onPointerMove={onMove}
              onPointerUp={onUp}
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
              </defs>

              {/* Lawn / outside */}
              <rect
                x={-MARGIN}
                y={-MARGIN}
                width={layout.width + MARGIN * 2}
                height={layout.height + MARGIN * 2}
                className="fill-success/5"
              />

              {/* Rooms */}
              {layout.rooms.map((r) => {
                const roomTotal = summary.rooms.find((x) => x.roomId === r.roomId)?.total ?? 0;
                return (
                  <g key={r.roomId}>
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} className="fill-surface" />
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="url(#floor)" />
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="none" className="stroke-foreground" strokeWidth={5} />
                    {/* Windows */}
                    {r.windows.map((w, i) =>
                      w.side === "top" || w.side === "bottom" ? (
                        <rect key={i} x={w.x - 26} y={w.y - 4} width={52} height={8} className="fill-sky-300/70 stroke-foreground" strokeWidth={1.5} />
                      ) : (
                        <rect key={i} x={w.x - 4} y={w.y - 26} width={8} height={52} className="fill-sky-300/70 stroke-foreground" strokeWidth={1.5} />
                      ),
                    )}
                    {/* Door: gap in the wall plus swing arc */}
                    <rect x={r.door.x - 23} y={r.door.y - 4} width={46} height={8} className="fill-surface" />
                    <path
                      d={`M ${r.door.x - 23} ${r.door.y} L ${r.door.x - 23} ${r.door.y - 46} A 46 46 0 0 1 ${r.door.x + 23} ${r.door.y}`}
                      fill="none"
                      className="stroke-muted"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                    />
                    {r.door.exterior && (
                      <text x={r.door.x} y={r.door.y + 20} textAnchor="middle" className="fill-muted text-[10px]">
                        outside door
                      </text>
                    )}
                    {!r.door.exterior &&
                      layout.devices.some((d) => d.roomId === r.roomId && /doorbell|lock|deadbolt/.test(d.deviceClass ?? "")) && (
                        <FrontDoor entry={r.entry} />
                      )}
                    <text x={r.x + 14} y={r.y + 24} className="fill-foreground text-[15px] font-semibold">
                      {r.name}
                    </text>
                    <text x={r.x + 14} y={r.y + 40} className="fill-muted text-[11px]">
                      {money(roomTotal)}
                    </text>
                  </g>
                );
              })}

              {/* Light glow + view cones (under icons) */}
              {visible.map((d) => {
                const p = pos(d);
                if (d.deviceClass === "smart-bulb")
                  return <circle key={`g-${d.key}`} cx={p.x} cy={p.y} r={46} fill="url(#bulb-glow)" pointerEvents="none" />;
                if (!d.cone) return null;
                const { angle, spread, radius } = d.cone;
                const a1 = ((angle - spread / 2) * Math.PI) / 180;
                const a2 = ((angle + spread / 2) * Math.PI) / 180;
                const x1 = p.x + radius * Math.cos(a1);
                const y1 = p.y + radius * Math.sin(a1);
                const x2 = p.x + radius * Math.cos(a2);
                const y2 = p.y + radius * Math.sin(a2);
                const color = d.deviceClass === "motion-sensor" ? "fill-violet-500/10 stroke-violet-500/40" : "fill-rose-500/10 stroke-rose-500/40";
                return (
                  <path
                    key={`c-${d.key}`}
                    d={`M ${p.x} ${p.y} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`}
                    className={color}
                    strokeWidth={1}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                );
              })}

              {/* Hub links */}
              {layers.has("links") &&
                visible.map((d) => {
                  const hubId = hubOf(d);
                  const hub = hubSpots.find((h) => h.hubId === hubId);
                  if (!hub || d.companion) return null;
                  const p = pos(d);
                  const hot = selected === d.key || hovered === d.key;
                  return (
                    <line
                      key={`l-${d.key}`}
                      x1={hub.x}
                      y1={hub.y}
                      x2={p.x}
                      y2={p.y}
                      className={hot ? "stroke-accent" : "stroke-accent/35"}
                      strokeWidth={hot ? 2 : 1.2}
                      strokeDasharray="5 4"
                      pointerEvents="none"
                    >
                      <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />
                    </line>
                  );
                })}

              {/* Hubs */}
              {layers.has("links") &&
                hubSpots.map((h) => (
                  <g key={h.hubId}>
                    <circle cx={h.x} cy={h.y} r={20} className="fill-accent stroke-background" strokeWidth={3} />
                    <Wifi x={h.x - 10} y={h.y - 10} width={20} height={20} className="text-accent-foreground" />
                    <HubLabel x={h.x} y={h.y + 24} text={(hubName.get(h.hubId) ?? "").replace(/\s*\(.*\)/, "").slice(0, 24)} />
                  </g>
                ))}

              {/* Devices */}
              {visible.map((d) => {
                const p = pos(d);
                const slot = slotById.get(d.slotId);
                const Icon = d.companion ? Zap : iconForNeed(slot?.needId ?? "");
                const isSel = selected === d.key;
                const missing = !summary.picks.get(d.slotId);
                return (
                  <g
                    key={d.key}
                    transform={`translate(${p.x} ${p.y})`}
                    className={`cursor-grab active:cursor-grabbing ${layerColor[d.layer]}`}
                    onPointerDown={(e) => onDown(e, d)}
                    onPointerEnter={() => setHovered(d.key)}
                    onPointerLeave={() => setHovered((h) => (h === d.key ? null : h))}
                    role="button"
                    aria-label={`${slot?.needLabel ?? "Device"} in ${slot?.roomName ?? ""}`}
                  >
                    {isSel && (
                      <circle r={22} fill="none" className="stroke-current" strokeWidth={2}>
                        <animate attributeName="r" values="16;26;16" dur="1.6s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.9;0.2;0.9" dur="1.6s" repeatCount="indefinite" />
                      </circle>
                    )}
                    <circle
                      r={d.companion ? 11 : 15}
                      className={`${missing ? "fill-danger-soft" : "fill-surface"} stroke-current`}
                      strokeWidth={isSel || hovered === d.key ? 3 : 2}
                      strokeDasharray={d.companion ? "3 2" : undefined}
                    />
                    <Icon x={d.companion ? -7 : -9} y={d.companion ? -7 : -9} width={d.companion ? 14 : 18} height={d.companion ? 14 : 18} />
                  </g>
                );
              })}

              {/* Hover label */}
              {hovered &&
                (() => {
                  const d = layout.devices.find((x) => x.key === hovered);
                  if (!d || !layers.has(d.layer)) return null;
                  const p = pos(d);
                  const pick = summary.picks.get(d.slotId);
                  const label = d.companion ? "3-way companion" : pick?.offering.name ?? slotById.get(d.slotId)?.needLabel ?? "";
                  const w = Math.min(240, label.length * 6.4 + 20);
                  return (
                    <g pointerEvents="none" transform={`translate(${p.x - w / 2} ${p.y - 46})`}>
                      <rect width={w} height={24} rx={8} className="fill-foreground" opacity={0.92} />
                      <text x={w / 2} y={16} textAnchor="middle" className="fill-background text-[11px]">
                        {label.length > 36 ? `${label.slice(0, 35)}…` : label}
                      </text>
                    </g>
                  );
                })()}
            </svg>
          )}
        </Card.Content>
      </Card>

      <aside className="min-w-0 space-y-3">
        <AnimatePresence mode="wait">
          {selectedNode ? (
            <motion.div key={selectedNode.key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
              <DeviceDetails node={selectedNode} result={result} summary={summary} onPick={onPick} onClose={() => setSelected(null)} />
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

function HubLabel({ x, y, text }: { x: number; y: number; text: string }) {
  const w = text.length * 5.6 + 14;
  return (
    <g transform={`translate(${x - w / 2} ${y})`}>
      <rect width={w} height={16} rx={8} className="fill-background stroke-accent/50" strokeWidth={1} />
      <text x={w / 2} y={11.5} textAnchor="middle" className="fill-foreground text-[10px] font-medium">
        {text}
      </text>
    </g>
  );
}

function FrontDoor({ entry }: { entry: { x: number; y: number; side: "top" | "right" | "bottom" | "left" } }) {
  const horizontal = entry.side === "top" || entry.side === "bottom";
  const dx = entry.side === "left" ? -10 : entry.side === "right" ? 10 : 0;
  const dy = entry.side === "top" ? -10 : entry.side === "bottom" ? 18 : 4;
  return (
    <g>
      {horizontal ? (
        <rect x={entry.x - 23} y={entry.y - 4} width={46} height={8} className="fill-amber-700/80" />
      ) : (
        <rect x={entry.x - 4} y={entry.y - 23} width={8} height={46} className="fill-amber-700/80" />
      )}
      <text
        x={entry.x + dx}
        y={entry.y + dy}
        textAnchor={entry.side === "left" ? "end" : entry.side === "right" ? "start" : "middle"}
        className="fill-muted text-[10px]"
      >
        front door
      </text>
    </g>
  );
}

function Legend({ devices, hubs }: { devices: DeviceNode[]; hubs: number }) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>Your home</Card.Title>
        <Card.Description>Click a device for details. Drag it to move it.</Card.Description>
      </Card.Header>
      <Card.Content className="gap-2">
        {LAYERS.filter((l) => l.id !== "links").map((l) => {
          const Icon = l.icon;
          const n = devices.filter((d) => d.layer === l.id && !d.companion).length;
          return (
            <div key={l.id} className="flex items-center gap-2 text-sm">
              <Icon size={16} className={l.color} />
              <span className="flex-1">{l.label}</span>
              <span className="tabular-nums text-muted">{n}</span>
            </div>
          );
        })}
        <div className="flex items-center gap-2 text-sm">
          <Wifi size={16} className="text-accent" />
          <span className="flex-1">Hubs &amp; bridges</span>
          <span className="tabular-nums text-muted">{hubs}</span>
        </div>
        <p className="pt-2 text-xs text-muted">
          <Camera size={12} className="mr-1 inline" />
          Shaded wedges show camera views and motion zones. Dashed lines show which hub each device uses.
        </p>
      </Card.Content>
    </Card>
  );
}

function DeviceDetails({
  node,
  result,
  summary,
  onPick,
  onClose,
}: {
  node: DeviceNode;
  result: PlanResult;
  summary: PickSummary;
  onPick: (slotId: string, productId: string) => void;
  onClose: () => void;
}) {
  const slot = result.slots.find((s) => s.id === node.slotId)!;
  const pick = summary.picks.get(slot.id);
  const offers = result.offerings.filter((o) => o.slotId === slot.id);
  const warnings = result.warnings.filter((w) => w.slotId === slot.id);
  const Icon = iconForNeed(slot.needId);
  return (
    <Card>
      <Card.Header className="flex-row items-start gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary ${layerColor[node.layer]}`}>
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <Card.Title>{node.companion ? "3-way companion" : slot.needLabel}</Card.Title>
          <Card.Description>
            {slot.roomName} · {slot.installType} · ×{slot.quantity}
          </Card.Description>
        </div>
        <Button size="sm" variant="ghost" onPress={onClose}>
          Close
        </Button>
      </Card.Header>
      <Card.Content className="gap-3 text-sm">
        {node.companion && (
          <p className="text-muted">
            The second location of a 3-way circuit. Use the switch's companion/remote, or wire it per the product's 3-way instructions.
          </p>
        )}
        {pick ? (
          <div className="rounded-xl bg-surface-secondary p-3">
            <p className="font-medium">{pick.offering.name}</p>
            <p className="text-xs text-muted">
              {protocolName.get(pick.offering.protocolUsed)}
              {pick.offering.via.kind === "hub" ? ` via ${hubName.get(pick.offering.via.hubId)}` : " · connects directly"}
            </p>
            <p className="mt-1">
              {money(pick.unitPrice)} <span className="text-xs text-muted">{pick.live ? "your price" : "example"}</span>
            </p>
          </div>
        ) : (
          <p className="text-danger">No compatible product for this ecosystem.</p>
        )}
        {offers.length > 1 && (
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">Swap product</p>
            <div className="flex flex-wrap gap-1.5">
              {offers.map((o) => (
                <Tooltip key={o.productId} delay={200}>
                  <Tooltip.Trigger>
                    <Button
                      size="sm"
                      variant={pick?.offering.productId === o.productId ? "primary" : "tertiary"}
                      onPress={() => onPick(slot.id, o.productId)}
                    >
                      {o.tier} · {money(o.unitPrice)}
                    </Button>
                  </Tooltip.Trigger>
                  <Tooltip.Content>{o.name}{o.needsExtraHub ? " (adds a hub)" : ""}</Tooltip.Content>
                </Tooltip>
              ))}
            </div>
          </div>
        )}
        {warnings.length > 0 && (
          <ul className="space-y-1">
            {warnings.map((w, i) => (
              <li key={i} className="flex gap-1.5 text-xs">
                <Chip size="sm" variant="soft" color={w.code === "ELECTRICIAN" ? "danger" : "warning"}>
                  {w.code === "ELECTRICIAN" ? <Zap size={11} /> : "!"}
                </Chip>
                <span>{w.message.replace(/^.*? – .*?: /, "")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card.Content>
    </Card>
  );
}
