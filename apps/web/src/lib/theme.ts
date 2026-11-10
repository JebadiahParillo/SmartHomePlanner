import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
const KEY = "shp.theme";

function apply(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.documentElement;
  // Suppress color transitions for one frame so the whole page switches at once.
  el.classList.add("theme-switching");
  el.classList.toggle("dark", dark);
  el.setAttribute("data-theme", dark ? "dark" : "light");
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("theme-switching")));
}

/** Light / dark / follow-system theme, saved per browser. HeroUI reads the `.dark` class + data-theme. */
export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark" || saved === "system") return saved;
    } catch {
      /* ignore */
    }
    return "system";
  });

  useEffect(() => {
    apply(mode);
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      /* ignore */
    }
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  return [mode, setMode] as const;
}
