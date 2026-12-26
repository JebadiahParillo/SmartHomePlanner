import { useState } from "react";
import { Dropdown } from "./Dropdown";
import { Copy, Pencil, Trash2 } from "lucide-react";
import type { PlansStore } from "../lib/plans";

/** Switch between saved plans, and duplicate, rename or delete the current one. */
export function PlansMenu({
  store,
  onSwitch,
  onDuplicate,
  onRename,
  onDelete,
  compact = false,
}: {
  store: PlansStore;
  onSwitch: (id: string) => void;
  onDuplicate: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  /** Icons only, to save room in the header. */
  compact?: boolean;
}) {
  const current = store.plans.find((p) => p.id === store.currentId)!;
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const finish = () => {
    onRename(draft);
    setRenaming(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 print:hidden" data-testid="plans-menu">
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
        <Dropdown
          aria-label="Current plan"
          value={store.currentId}
          onChange={onSwitch}
          options={store.plans.map((p) => ({ value: p.id, label: p.name }))}
          className="!w-auto"
        />
      )}
      <button type="button" className="btn-soft" onClick={onDuplicate} title="Duplicate this plan">
        <Copy size={14} /> <span className={compact ? "sr-only" : "sr-only sm:not-sr-only"}>Duplicate</span>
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
        <Pencil size={14} /> <span className={compact ? "sr-only" : "sr-only sm:not-sr-only"}>Rename</span>
      </button>
      <button type="button" className="btn-soft" onClick={onDelete} disabled={store.plans.length <= 1} title="Delete this plan">
        <Trash2 size={14} /> <span className={compact ? "sr-only" : "sr-only sm:not-sr-only"}>Delete</span>
      </button>
    </div>
  );
}
