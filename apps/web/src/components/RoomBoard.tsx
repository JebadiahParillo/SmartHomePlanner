import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Button,
  Card,
  Chip,
  Label,
  Meter,
  NumberField,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  toast,
} from "@heroui/react";
import { ChevronDown, GripVertical, Plus, Trash2, X } from "lucide-react";
import { defaultCatalog, type Home, type HomeNeed, type InstallType, type NeutralState, type Room } from "@shp/engine";
import { iconForNeed } from "../lib/icons";
import { AnimatedMoney } from "./controls";

const needById = new Map(defaultCatalog.needs.map((n) => [n.id, n]));

interface BoardProps {
  home: Home;
  setHome: (fn: (h: Home) => Home) => void;
  roomTotals: Map<string, number>;
  grandTotal: number;
}

export function RoomBoard({ home, setHome, roomTotals, grandTotal }: BoardProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [open, setOpen] = useState<string | null>(home.rooms[0]?.id ?? null);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setHome((h) => {
      const from = h.rooms.findIndex((r) => r.id === active.id);
      const to = h.rooms.findIndex((r) => r.id === over.id);
      return { ...h, rooms: arrayMove(h.rooms, from, to) };
    });
  };

  const update = (id: string, fn: (r: Room) => Room) =>
    setHome((h) => ({ ...h, rooms: h.rooms.map((r) => (r.id === id ? fn(r) : r)) }));

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={home.rooms.map((r) => r.id)} strategy={rectSortingStrategy}>
        <div className="grid gap-4 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {home.rooms.map((room) => (
              <SortableRoom
                key={room.id}
                room={room}
                home={home}
                expanded={open === room.id}
                onToggle={() => setOpen((o) => (o === room.id ? null : room.id))}
                onChange={(fn) => update(room.id, fn)}
                onRemove={() => {
                  setHome((h) => ({ ...h, rooms: h.rooms.filter((r) => r.id !== room.id) }));
                  toast(`Removed ${room.name}`);
                }}
                total={roomTotals.get(room.id) ?? 0}
                share={grandTotal > 0 ? ((roomTotals.get(room.id) ?? 0) / grandTotal) * 100 : 0}
              />
            ))}
          </AnimatePresence>
          <AddRoomCard
            onAdd={(name) => {
              const id = uniqueId(name, home.rooms.map((r) => r.id));
              setHome((h) => ({ ...h, rooms: [...h.rooms, { id, name, needs: [] }] }));
              setOpen(id);
              toast.success(`Added ${name}`, { description: "Tap the tiles to add what you want in it." });
            }}
          />
        </div>
      </SortableContext>
    </DndContext>
  );
}

export function uniqueId(name: string, taken: string[]) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
}

interface RoomProps {
  room: Room;
  home: Home;
  expanded: boolean;
  onToggle: () => void;
  onChange: (fn: (r: Room) => Room) => void;
  onRemove: () => void;
  total: number;
  share: number;
}

function SortableRoom(props: RoomProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: props.room.id,
  });
  return (
    <motion.div
      ref={setNodeRef}
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 20 : undefined }}
      className={`min-w-0 ${props.expanded ? "md:col-span-2" : ""}`}
    >
      <RoomCard
        {...props}
        dragging={isDragging}
        handle={
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder ${props.room.name}`}
            className="cursor-grab touch-none rounded-lg p-1 text-muted hover:bg-default active:cursor-grabbing"
          >
            <GripVertical size={18} />
          </button>
        }
      />
    </motion.div>
  );
}

function RoomCard({
  room,
  home,
  expanded,
  onToggle,
  onChange,
  onRemove,
  total,
  share,
  handle,
  dragging,
}: RoomProps & { handle: React.ReactNode; dragging: boolean }) {
  const counts = new Map<string, number>();
  for (const n of room.needs) counts.set(n.needId, (counts.get(n.needId) ?? 0) + (n.quantity ?? 1));
  const setNeed = (i: number, patch: Partial<HomeNeed>) =>
    onChange((r) => ({ ...r, needs: r.needs.map((n, j) => (j === i ? { ...n, ...patch } : n)) }));

  return (
    <Card className={`overflow-hidden transition-shadow ${dragging ? "shadow-2xl ring-2 ring-accent" : ""}`}>
      <Card.Header className="flex-row items-center gap-2">
        {handle}
        <input
          aria-label="Room name"
          value={room.name}
          onChange={(e) => onChange((r) => ({ ...r, name: e.target.value }))}
          className="min-w-0 flex-1 rounded-md bg-transparent px-1 text-lg font-semibold outline-none hover:bg-default focus:bg-default"
        />
        <AnimatedMoney value={total} className="text-sm font-medium" />
        <Button isIconOnly size="sm" variant="ghost" aria-label={expanded ? "Collapse room" : "Edit room"} onPress={onToggle}>
          <motion.span animate={{ rotate: expanded ? 180 : 0 }} className="flex">
            <ChevronDown size={18} />
          </motion.span>
        </Button>
      </Card.Header>

      <Card.Content className="gap-3">
        {/* Summary: icons with counts */}
        <div className="flex min-h-8 flex-wrap gap-2">
          {[...counts.entries()].map(([needId, count]) => {
            const Icon = iconForNeed(needId);
            return (
              <Chip key={needId} size="sm" variant="soft" color="accent">
                <Icon size={14} className="mr-1" />×{count}
              </Chip>
            );
          })}
          {counts.size === 0 && <span className="text-sm text-muted">Nothing yet — open the room to add devices.</span>}
        </div>
        <Meter value={share} size="sm" aria-label={`${room.name} share of total`}>
          <Meter.Track>
            <Meter.Fill />
          </Meter.Track>
        </Meter>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="space-y-4 pt-2">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <InstallToggle
                    value={room.installPreference}
                    inherited={home.defaults.installPreference}
                    onChange={(v) => onChange((r) => ({ ...r, installPreference: v }))}
                  />
                  <NeutralToggle
                    value={room.hasNeutral}
                    inherited={home.defaults.hasNeutral}
                    onChange={(v) => onChange((r) => ({ ...r, hasNeutral: v }))}
                  />
                </div>

                <NeedTiles
                  counts={counts}
                  onAdd={(needId) => {
                    onChange((r) => ({ ...r, needs: [...r.needs, { needId, quantity: 1 }] }));
                    toast(`${needById.get(needId)?.label} added to ${room.name}`);
                  }}
                />

                <ul className="space-y-2">
                  <AnimatePresence initial={false}>
                    {room.needs.map((n, i) => (
                      <motion.li
                        key={`${n.needId}-${i}`}
                        layout
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 12 }}
                      >
                        <NeedRow
                          need={n}
                          onChange={(patch) => setNeed(i, patch)}
                          onRemove={() => onChange((r) => ({ ...r, needs: r.needs.filter((_, j) => j !== i) }))}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <div className="flex justify-end">
                  <Button size="sm" variant="danger-soft" onPress={onRemove}>
                    <Trash2 size={14} /> Remove room
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card.Content>
    </Card>
  );
}

function NeedTiles({ counts, onAdd }: { counts: Map<string, number>; onAdd: (needId: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Add to this room</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {defaultCatalog.needs.map((need) => {
          const Icon = iconForNeed(need.id);
          const count = counts.get(need.id);
          return (
            <motion.button
              key={need.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onAdd(need.id)}
              className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center text-xs transition focus-visible:outline-2 focus-visible:outline-focus ${
                count ? "border-accent bg-accent-soft text-accent-soft-foreground" : "border-border bg-surface-secondary hover:border-accent/60"
              }`}
            >
              <Icon size={22} />
              <span className="leading-tight">{need.label}</span>
              {count ? (
                <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground">
                  {count}
                </span>
              ) : (
                <Plus size={12} className="absolute right-1 top-1 opacity-50" />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function NeedRow({
  need,
  onChange,
  onRemove,
}: {
  need: HomeNeed;
  onChange: (p: Partial<HomeNeed>) => void;
  onRemove: () => void;
}) {
  const meta = needById.get(need.needId);
  const Icon = iconForNeed(need.needId);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-secondary px-3 py-2">
      <Icon size={18} className="text-accent" />
      <span className="min-w-[8rem] flex-1 text-sm font-medium">{meta?.label ?? need.needId}</span>
      <NumberField
        aria-label="Quantity"
        value={need.quantity ?? 1}
        minValue={1}
        maxValue={50}
        onChange={(v) => onChange({ quantity: Number.isFinite(v) ? v : 1 })}
        className="w-28"
      >
        <NumberField.Group>
          <NumberField.DecrementButton />
          <NumberField.Input />
          <NumberField.IncrementButton />
        </NumberField.Group>
      </NumberField>
      {meta?.allowsThreeWay && (
        <Switch size="sm" isSelected={!!need.threeWay} onChange={(v) => onChange({ threeWay: v })}>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Content>
            <Label className="text-xs">3-way</Label>
          </Switch.Content>
        </Switch>
      )}
      <ToggleButtonGroup
        aria-label="Install type for this item"
        size="sm"
        selectionMode="single"
        selectedKeys={need.installPreference ? new Set([need.installPreference]) : new Set()}
        onSelectionChange={(keys) => onChange({ installPreference: ([...keys][0] as InstallType | undefined) ?? undefined })}
      >
        <ToggleButton id="temporary">Temp</ToggleButton>
        <ToggleButton id="permanent">
          <ToggleButtonGroup.Separator />
          Perm
        </ToggleButton>
      </ToggleButtonGroup>
      <Button isIconOnly size="sm" variant="ghost" aria-label="Remove" onPress={onRemove}>
        <X size={16} />
      </Button>
    </div>
  );
}

export function InstallToggle({
  value,
  inherited,
  onChange,
  label = "Install",
}: {
  value: InstallType | undefined;
  inherited?: InstallType;
  onChange: (v: InstallType | undefined) => void;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted">{label}</span>
      <ToggleButtonGroup
        aria-label={label}
        size="sm"
        selectionMode="single"
        disallowEmptySelection={!inherited}
        selectedKeys={value ? new Set([value]) : new Set()}
        onSelectionChange={(keys) => onChange(([...keys][0] as InstallType | undefined) ?? undefined)}
      >
        <ToggleButton id="temporary">Temporary</ToggleButton>
        <ToggleButton id="permanent">
          <ToggleButtonGroup.Separator />
          Permanent
        </ToggleButton>
      </ToggleButtonGroup>
      {inherited && !value && (
        <Tooltip delay={300}>
          <Tooltip.Trigger>
            <span className="cursor-help text-xs text-muted underline decoration-dotted">default: {inherited}</span>
          </Tooltip.Trigger>
          <Tooltip.Content>Using the home default. Pick one to override for this room.</Tooltip.Content>
        </Tooltip>
      )}
    </div>
  );
}

const neutralKey = (v: NeutralState | undefined) => (v === undefined ? undefined : String(v));
const neutralFrom = (k: string | undefined): NeutralState | undefined =>
  k === undefined ? undefined : k === "true" ? true : k === "false" ? false : "unknown";

export function NeutralToggle({
  value,
  inherited,
  onChange,
}: {
  value: NeutralState | undefined;
  inherited?: NeutralState;
  onChange: (v: NeutralState | undefined) => void;
}) {
  const k = neutralKey(value);
  return (
    <div className="flex items-center gap-2">
      <Tooltip delay={300}>
        <Tooltip.Trigger>
          <span className="cursor-help text-sm text-muted underline decoration-dotted">Neutral wire</span>
        </Tooltip.Trigger>
        <Tooltip.Content className="max-w-xs">
          Most smart switches need a neutral (usually white) wire in the switch box. Older homes often don't have one.
        </Tooltip.Content>
      </Tooltip>
      <ToggleButtonGroup
        aria-label="Neutral wire"
        size="sm"
        selectionMode="single"
        disallowEmptySelection={inherited === undefined}
        selectedKeys={k ? new Set([k]) : new Set()}
        onSelectionChange={(keys) => onChange(neutralFrom([...keys][0] as string | undefined))}
      >
        <ToggleButton id="true">Yes</ToggleButton>
        <ToggleButton id="false">
          <ToggleButtonGroup.Separator />
          No
        </ToggleButton>
        <ToggleButton id="unknown">
          <ToggleButtonGroup.Separator />
          Not sure
        </ToggleButton>
      </ToggleButtonGroup>
      {inherited !== undefined && value === undefined && (
        <span className="text-xs text-muted">default: {inherited === "unknown" ? "not sure" : inherited ? "yes" : "no"}</span>
      )}
    </div>
  );
}

function AddRoomCard({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  const submit = () => {
    if (!name.trim()) return;
    onAdd(name.trim());
    setName("");
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-border p-4 text-muted transition hover:border-accent/60"
    >
      <Plus size={28} />
      <div className="flex w-full max-w-xs gap-2">
        <input
          aria-label="New room name"
          placeholder="Kitchen, Office…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-field-border bg-field px-3 py-1.5 text-sm text-field-foreground outline-none focus:border-field-border-focus"
        />
        <Button type="submit" size="sm" isDisabled={!name.trim()}>
          Add room
        </Button>
      </div>
    </form>
  );
}
