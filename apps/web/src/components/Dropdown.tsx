import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { moveIndex, typeAhead } from "../lib/dropdown";

export type DropdownOption = { value: string; label: string; lang?: string };

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  /** "bare" drops the box so it can sit inside a button-like label. */
  variant?: "field" | "bare";
  "data-testid"?: string;
};

/**
 * The one dropdown for the whole site: a rounded button and a rounded, themed list.
 * It follows the select-only combobox pattern, so a screen reader hears a collapsed list box,
 * and the keys work as they do on a native select (arrows, Home, End, Enter, Space, Esc, Tab, type-ahead).
 */
export function Dropdown({ value, onChange, options, id, className, variant = "field", ...rest }: Props) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<{ left: number; top: number; width: number; maxHeight: number; up: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const labels = useMemo(() => options.map((o) => o.label), [options]);
  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options.find((o) => o.value === value) ?? options[0];

  const openList = (to = selected) => {
    setActive(to);
    setOpen(true);
  };
  const choose = (i: number) => {
    const o = options[i];
    setOpen(false);
    button.current?.focus();
    if (o && o.value !== value) onChange(o.value);
  };

  // Put the list under the button, or above it when there is no room below.
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const place = () => {
      const r = button.current!.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const up = below < 180 && above > below;
      setBox({ left: r.left, top: up ? r.top - 6 : r.bottom + 6, width: r.width, maxHeight: Math.max(120, Math.min(320, up ? above : below)), up });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // Close on a click anywhere else.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!button.current?.contains(t) && !list.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Keep the highlighted row in view.
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, box]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (!open) {
      if (k === "ArrowDown" || k === "ArrowUp" || k === "Enter" || k === " ") {
        e.preventDefault();
        openList();
        return;
      }
    } else if (k === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    } else if (k === "Enter" || k === " ") {
      e.preventDefault();
      choose(active);
      return;
    } else if (k === "Tab") {
      setOpen(false);
      return;
    }
    const to = moveIndex(k, open ? active : selected, options.length);
    if (to !== null) {
      e.preventDefault();
      if (open) setActive(to);
      else if (options[to] && options[to].value !== value) onChange(options[to].value);
      return;
    }
    if (k.length === 1 && k !== " ") {
      const now = Date.now();
      typed.current = { text: now - typed.current.at > 700 ? k : typed.current.text + k, at: now };
      const hit = typeAhead(labels, typed.current.text, open ? active : selected);
      if (hit !== null) {
        e.preventDefault();
        if (open) setActive(hit);
        else if (options[hit] && options[hit].value !== value) onChange(options[hit].value);
      }
    }
  };

  const skin =
    variant === "field"
      ? "w-full min-h-9 justify-between rounded-xl border border-border bg-surface px-3 py-1.5 text-left shadow-sm hover:border-accent"
      : "gap-1 rounded-xl bg-transparent";

  return (
    <>
      <button
        ref={button}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${uid}-o${active}` : undefined}
        aria-label={rest["aria-label"]}
        aria-labelledby={rest["aria-labelledby"]}
        data-testid={rest["data-testid"]}
        data-value={value}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        lang={current?.lang}
        className={`inline-flex cursor-pointer items-center text-sm text-foreground ${skin} ${className ?? ""}`}
      >
        <span className="truncate">{current?.label ?? ""}</span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open &&
        box &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={rest["aria-label"]}
            aria-labelledby={rest["aria-labelledby"]}
            tabIndex={-1}
            style={{
              position: "fixed",
              left: Math.max(8, Math.min(box.left, window.innerWidth - Math.max(box.width, 180) - 8)),
              minWidth: Math.max(box.width, 180),
              maxWidth: "calc(100vw - 16px)",
              maxHeight: box.maxHeight,
              ...(box.up ? { bottom: window.innerHeight - box.top } : { top: box.top }),
            }}
            className="dropdown-list z-[100] overflow-y-auto rounded-2xl border border-border bg-overlay p-1.5 text-sm text-foreground shadow-[var(--shadow-lift)]"
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${uid}-o${i}`}
                role="option"
                aria-selected={o.value === value}
                data-index={i}
                lang={o.lang}
                onPointerEnter={() => setActive(i)}
                onClick={() => choose(i)}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 ${
                  i === active ? "bg-accent/15 text-foreground" : ""
                } ${o.value === value ? "font-semibold" : ""}`}
              >
                <span className="flex-1">{o.label}</span>
                {o.value === value && <Check size={14} aria-hidden="true" className="text-accent" />}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
