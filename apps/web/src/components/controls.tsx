import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";
import {
  Chip,
  Label,
  Radio,
  RadioGroup,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from "@heroui/react";
import { Globe, Monitor, Moon, Sun } from "lucide-react";
import { defaultCatalog } from "@shp/engine";
import type { ThemeMode } from "../lib/theme";
import { ecosystemStyle } from "../lib/icons";
import type { SupplierStatus } from "../lib/api";

export const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** Counts smoothly to the new value whenever it changes. */
export function AnimatedMoney({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: 0.6,
      ease: "easeOut",
      onUpdate: (v) => setShown(v),
    });
    from.current = value;
    return () => controls.stop();
  }, [value]);
  return <span className={`tabular-nums ${className ?? ""}`}>{money(shown)}</span>;
}

export function ThemeToggle({ mode, onChange }: { mode: ThemeMode; onChange: (m: ThemeMode) => void }) {
  return (
    <ToggleButtonGroup
      aria-label="Color theme"
      size="sm"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={new Set([mode])}
      onSelectionChange={(keys) => {
        const k = [...keys][0];
        if (k) onChange(k as ThemeMode);
      }}
    >
      <ToggleButton id="light" isIconOnly aria-label="Light theme">
        <Sun size={16} />
      </ToggleButton>
      <ToggleButton id="dark" isIconOnly aria-label="Dark theme">
        <ToggleButtonGroup.Separator />
        <Moon size={16} />
      </ToggleButton>
      <ToggleButton id="system" isIconOnly aria-label="Match system theme">
        <ToggleButtonGroup.Separator />
        <Monitor size={16} />
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

/** Radio cards for the ecosystem choice. */
export function EcosystemPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <RadioGroup value={value} onChange={onChange} orientation="horizontal" className="w-full">
      <Label className="sr-only">Ecosystem</Label>
      <div className="grid w-full gap-3 sm:grid-cols-3">
        {defaultCatalog.ecosystems.map((e) => {
          const s = ecosystemStyle[e.id] ?? { icon: Globe, hue: "bg-accent text-accent-foreground", blurb: "" };
          const Icon = s.icon;
          return (
            <Radio key={e.id} value={e.id} className="w-full">
              <Radio.Content
                className="group flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-border bg-surface p-3 transition hover:border-accent/60 data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft data-[selected=true]:shadow-[0_0_24px_-6px_var(--accent)]"
              >
                <Radio.Control className="sr-only">
                  <Radio.Indicator />
                </Radio.Control>
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${s.hue}`}
                  aria-hidden
                >
                  <Icon size={20} />
                </span>
                <span className="min-w-0 text-left">
                  <span className="block font-semibold">{e.name}</span>
                  <span className="block text-xs text-muted">{s.blurb}</span>
                </span>
              </Radio.Content>
            </Radio>
          );
        })}
      </div>
    </RadioGroup>
  );
}

const TIER_LABELS = ["Budget", "Mid", "Premium"];

export function BudgetSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <Slider
      value={value}
      onChange={(v) => onChange(Array.isArray(v) ? v[0]! : v)}
      minValue={0}
      maxValue={2}
      step={1}
      className="w-full"
    >
      <div className="flex items-baseline justify-between">
        <Label>Price tier preference</Label>
        <Slider.Output>{() => TIER_LABELS[value]}</Slider.Output>
      </div>
      <Slider.Track>
        <Slider.Fill />
        <Slider.Steps />
        <Slider.Thumb />
      </Slider.Track>
      <Slider.Marks>
        {TIER_LABELS.map((t, i) => (
          <Slider.Mark key={t} value={i}>
            {t}
          </Slider.Mark>
        ))}
      </Slider.Marks>
    </Slider>
  );
}

export function SupplierChip({ status }: { status: SupplierStatus[] | null | undefined }) {
  if (status === undefined) return null;
  const live = status?.filter((s) => s.configured) ?? [];
  const label = status === null ? "Live prices offline" : live.length ? `Live: ${live.map((s) => s.name).join(", ")}` : "No suppliers set up";
  const color = status === null ? "danger" : live.length ? "success" : "warning";
  return (
    <Tooltip delay={200}>
      <Tooltip.Trigger>
        <button type="button" className="rounded-full focus-visible:outline-2 focus-visible:outline-focus">
          <Chip size="sm" variant="soft" color={color}>
            <span className={`mr-1 inline-block size-2 rounded-full ${live.length ? "animate-pulse bg-success" : "bg-current opacity-60"}`} />
            {label}
          </Chip>
        </button>
      </Tooltip.Trigger>
      <Tooltip.Content className="max-w-xs">
        <Tooltip.Arrow />
        {status === null ? (
          <span>Start the price API with <code>npm run dev</code> to fetch live store prices. Example prices are shown meanwhile.</span>
        ) : (
          <ul className="space-y-0.5">
            {status.map((s) => (
              <li key={s.id}>
                {s.configured ? "✓" : "–"} {s.name} {s.configured ? "" : "(add keys to .env, see docs/SUPPLIERS.md)"}
              </li>
            ))}
          </ul>
        )}
      </Tooltip.Content>
    </Tooltip>
  );
}
