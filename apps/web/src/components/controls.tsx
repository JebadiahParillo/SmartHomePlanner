import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "../lib/theme";

export const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** Counts smoothly to the new value whenever it changes. */
export function AnimatedMoney({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: reduce ? 0 : 0.6,
      ease: "easeOut",
      onUpdate: (v) => setShown(v),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, reduce]);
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
