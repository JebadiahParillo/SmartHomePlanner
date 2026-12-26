import type { LucideIcon } from "lucide-react";
import { Camera, Check, Droplets, Lightbulb, Lock, Thermometer } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import type { PointerEvent } from "react";
import type { Key } from "../lib/i18n";
import { useI18n } from "./I18n";

/** Where each floating chip sits (percent of the scene), how far it drifts with the pointer, and its float timing. */
const CHIPS: { key: Key; icon: LucideIcon; x: number; y: number; depth: number; delay: number; tone: string }[] = [
  { key: "scene.lights", icon: Lightbulb, x: 2, y: 8, depth: 28, delay: 0, tone: "text-amber-500" },
  { key: "scene.lock", icon: Lock, x: 64, y: 2, depth: 18, delay: 1.2, tone: "text-violet-500" },
  { key: "scene.leak", icon: Droplets, x: 70, y: 70, depth: 32, delay: 0.6, tone: "text-sky-500" },
  { key: "scene.camera", icon: Camera, x: 0, y: 74, depth: 22, delay: 1.8, tone: "text-rose-500" },
  { key: "scene.climate", icon: Thermometer, x: 76, y: 38, depth: 14, delay: 2.4, tone: "text-emerald-500" },
];

/** Device dots on the little floor plan, in the plan's own 0 to 100 units. */
const DOTS = [
  { x: 22, y: 30 },
  { x: 40, y: 62 },
  { x: 72, y: 28 },
  { x: 80, y: 70 },
  { x: 55, y: 45 },
];

function Chip({ chip, mx, my, still }: { chip: (typeof CHIPS)[number]; mx: MotionValue<number>; my: MotionValue<number>; still: boolean }) {
  const { t } = useI18n();
  const x = useTransform(mx, (v) => v * chip.depth);
  const y = useTransform(my, (v) => v * chip.depth);
  const Icon = chip.icon;
  return (
    <motion.div className="absolute" style={{ left: `${chip.x}%`, top: `${chip.y}%`, x, y }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 16 }}
        animate={still ? { opacity: 1, scale: 1, y: 0 } : { opacity: 1, scale: 1, y: [0, -10, 0] }}
        transition={
          still
            ? { duration: 0 }
            : { opacity: { duration: 0.6, delay: 0.3 + chip.delay / 4 }, scale: { duration: 0.6, delay: 0.3 + chip.delay / 4 }, y: { duration: 5 + chip.delay, repeat: Infinity, ease: "easeInOut", delay: chip.delay } }
        }
        className="title-block flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium"
      >
        <span className={`flex size-7 items-center justify-center rounded-full bg-default ${chip.tone}`}>
          <Icon size={15} strokeWidth={2.4} />
        </span>
        {t(chip.key)}
      </motion.div>
    </motion.div>
  );
}

/**
 * The landing page's moving picture: a glass card with a small floor plan, and device chips floating around it.
 * The chips bob gently and lean toward the pointer. With reduced motion on, everything holds still.
 * It is decoration: screen readers get one sentence, and nothing in it can be clicked.
 */
export function HeroScene() {
  const { t } = useI18n();
  const still = !!useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const mx = useSpring(px, { stiffness: 60, damping: 18 });
  const my = useSpring(py, { stiffness: 60, damping: 18 });
  const tiltX = useTransform(my, (v) => v * -6);
  const tiltY = useTransform(mx, (v) => v * 8);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (still || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => (px.set(0), py.set(0));

  return (
    <div
      role="img"
      aria-label={t("scene.label")}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="relative mx-auto h-[22rem] w-full max-w-md select-none [perspective:1200px] sm:h-[26rem]"
      data-testid="hero-scene"
    >
      {/* The plan card in the middle, tilting a little with the pointer. */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: still ? 0 : 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ rotateX: tiltX, rotateY: tiltY }}
        className="title-block absolute inset-x-[12%] inset-y-[16%] overflow-hidden p-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="label-mono text-muted">{t("scene.plan")}</p>
            <p className="text-sm font-semibold">{t("scene.rooms")}</p>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--success)_15%,transparent)] px-2 py-1 text-xs font-semibold text-success">
            <Check size={12} strokeWidth={3} /> {t("scene.match")}
          </span>
        </div>
        <svg viewBox="0 0 100 100" className="mt-3 h-[calc(100%-3rem)] w-full" aria-hidden="true">
          <defs>
            <linearGradient id="hero-wall" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="#7c5cff" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#hero-wall)" strokeWidth="1.4" strokeLinejoin="round" opacity="0.85">
            <rect x="6" y="8" width="88" height="84" rx="5" />
            <path d="M 52 8 V 52 H 94" />
            <path d="M 6 58 H 34 M 44 58 H 52 V 92" />
          </g>
          {DOTS.map((d, i) => (
            <g key={i}>
              {!still && <circle cx={d.x} cy={d.y} r="3" fill="var(--accent)" className="pulse-ring" style={{ animationDelay: `${i * 0.45}s` }} />}
              <circle cx={d.x} cy={d.y} r="2.6" fill="var(--accent)" />
            </g>
          ))}
          {/* Lines from the hub to each device, drawn in one after another. */}
          {DOTS.slice(0, 4).map((d, i) => (
            <motion.path
              key={i}
              d={`M 55 45 L ${d.x} ${d.y}`}
              stroke="var(--accent)"
              strokeWidth="0.6"
              strokeDasharray="1.5 1.5"
              initial={{ pathLength: still ? 1 : 0, opacity: 0.6 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: still ? 0 : 1.2, delay: still ? 0 : 0.6 + i * 0.25 }}
            />
          ))}
        </svg>
      </motion.div>

      {CHIPS.map((c) => (
        <Chip key={c.key} chip={c} mx={mx} my={my} still={still} />
      ))}
    </div>
  );
}
