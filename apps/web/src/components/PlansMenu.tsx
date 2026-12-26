import { useState } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";
import type { PlansStore } from "../lib/plans";

/** Switch between saved plans, and duplicate, rename or delete the current one. */
export function PlansMenu({
  store,
  onSwitch,
  onDuplicate,
  onRename,
  onDelete,
}: {
  store: PlansStore;
  onSwitch: (id: string) => void;
  onDuplicate: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const current = store.plans.find((p) => p.id === store.currentId)!;
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const finish = () => {
    onRename(draft);
    setRenaming(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden" data-testid="plans-menu">
      {renaming ? (
        <input
          autoFocus
          aria-label="Plan name"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => (e.key === "Enter" ? finish() : e.key === "Escape" && setRenaming(false))}
          className="rounded-[var(--radius)] border border-border bg-background px-2 py-1 text-sm"
        />
      ) : (
        <select
          aria-label="Current plan"
          value={store.currentId}
          onChange={(e) => onSwitch(e.target.value)}
          className="rounded-[var(--radius)] border border-border bg-background px-2 py-1 text-sm"
        >
          {store.plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}
      <button type="button" className="btn-soft" onClick={onDuplicate} title="Duplicate this plan">
        <Copy size={14} /> <span className="sr-only sm:not-sr-only">Duplicate</span>
      </button>
      <button
        type="button"
        className="btn-soft"
        onClick={() => {
          setDraft(current.name);
          setRenaming(true);
        }}
        title="Rename this plan"
      >
        <Pencil size={14} /> <span className="sr-only sm:not-sr-only">Rename</span>
      </button>
      <button type="button" className="btn-soft" onClick={onDelete} disabled={store.plans.length <= 1} title="Delete this plan">
        <Trash2 size={14} /> <span className="sr-only sm:not-sr-only">Delete</span>
      </button>
    </div>
  );
}
