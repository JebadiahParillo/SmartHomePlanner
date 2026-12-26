import { storeCaption, type PriceSnapshot } from "../lib/snapshot";
import { Plain } from "./Plain";
import { useState } from "react";
import { Button, Card, Chip, Tooltip } from "@heroui/react";
import { CompareDrawer } from "./CompareDrawer";
import { Camera, Wifi, Zap } from "lucide-react";
import { defaultCatalog, type PlanResult } from "@shp/engine";
import { iconForNeed } from "../lib/icons";
import type { DeviceNode } from "../lib/layout";
import type { PickSummary } from "../lib/picks";
import { money } from "./controls";
import { LAYERS, layerColor } from "./layers";

const protocolName = new Map(defaultCatalog.protocols.map((p) => [p.id, p.name]));
const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));

export function HubLabel({ x, y, text, scale = 1 }: { x: number; y: number; text: string; scale?: number }) {
  const w = (text.length * 6.4 + 14) * scale;
  return (
    <g transform={`translate(${x - w / 2} ${y})`}>
      <rect width={w} height={20 * scale} rx={10 * scale} className="fill-background stroke-accent/70" strokeWidth={1.5} />
      <text x={w / 2} y={14.5 * scale} textAnchor="middle" fontSize={11 * scale} className="fill-foreground font-medium">
        {text}
      </text>
    </g>
  );
}

export function FrontDoor({ entry, fontSize = 11 }: { entry: { x: number; y: number; side: "top" | "right" | "bottom" | "left" }; fontSize?: number }) {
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
        fontSize={fontSize}
        className="fill-muted"
      >
        front door
      </text>
    </g>
  );
}

export function Legend({ devices, hubs }: { devices: DeviceNode[]; hubs: number }) {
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
          Shaded wedges show camera views and motion zones. <Plain>Dashed lines show which hub each device uses. The faint circle around a Thread, Zigbee or Z-Wave hub is its approximate range (drag the hub to try other spots); walls and floors shorten it.</Plain>
        </p>
      </Card.Content>
    </Card>
  );
}

export function DeviceDetails({
  node,
  result,
  summary,
  snapshot = null,
  onPick,
  onClose,
}: {
  node: DeviceNode;
  result: PlanResult;
  summary: PickSummary;
  snapshot?: PriceSnapshot | null;
  onPick: (slotId: string, productId: string) => void;
  onClose: () => void;
}) {
  const slot = result.slots.find((s) => s.id === node.slotId)!;
  const pick = summary.picks.get(slot.id);
  const offers = result.offerings.filter((o) => o.slotId === slot.id);
  const warnings = result.warnings.filter((w) => w.slotId === slot.id);
  const Icon = iconForNeed(slot.needId);
  const caption = pick ? storeCaption(snapshot, pick.offering.productId) : null;
  const [comparing, setComparing] = useState(false);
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
              {money(pick.unitPrice)} <span className="text-xs text-muted">{pick.priceSource === "yours" ? "your price" : pick.priceSource === "store" ? "store price" : "example"}</span>
            </p>
            {pick.priceSource === "store" && caption && (
              <p className="text-xs text-muted">
                {caption.text} ·{" "}
                <a className="underline" href={caption.url} target="_blank" rel="noreferrer noopener">
                  {caption.linkLabel}
                </a>
              </p>
            )}
            {pick.priceSource === "example" && <p className="text-xs text-muted">Example price, not a real quote.</p>}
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
            <Button size="sm" variant="secondary" className="mt-2" onPress={() => setComparing(true)}>
              Compare side by side
            </Button>
            {comparing && (
              <CompareDrawer
                slotLabel={`${slot.needLabel} · ${slot.roomName}`}
                offers={offers}
                initial={[pick?.offering.productId, ...offers.map((o) => o.productId)].filter((x, i, a): x is string => !!x && a.indexOf(x) === i).slice(0, 2)}
                isOpen
                onClose={() => setComparing(false)}
                onPick={(id) => onPick(slot.id, id)}
              />
            )}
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
