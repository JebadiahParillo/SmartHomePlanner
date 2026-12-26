import type { ReactNode } from "react";
import { fitDiagrams } from "../lib/fitDiagrams";

const line = { stroke: "currentColor", strokeWidth: 2, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const hi = { stroke: "var(--accent)", strokeWidth: 3, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const t = { fill: "currentColor", fontSize: 13, fontFamily: "inherit" } as const;

function Thermostat() {
  return (
    <>
      <rect x="20" y="20" width="110" height="130" rx="18" {...line} />
      <circle cx="75" cy="70" r="30" {...line} />
      <text x="75" y="75" textAnchor="middle" {...t}>72°</text>
      <rect x="40" y="112" width="70" height="28" rx="4" {...hi} />
      <text x="75" y="126" textAnchor="middle" {...t} fontSize={10}>Model … 24 V</text>
      <text x="75" y="136" textAnchor="middle" {...t} fontSize={8}>label on the front</text>
      <text x="145" y="50" {...t}>Low voltage: 24 V</text>
      <text x="145" y="68" {...t} fontSize={11}>usual for furnace or A/C</text>
      <text x="145" y="100" {...t}>Mains: 120 V or 240 V</text>
      <text x="145" y="118" {...t} fontSize={11}>often electric baseboard</text>
      <text x="145" y="146" {...t} fontSize={11}>Not sure? Ask a professional.</text>
    </>
  );
}

function Terminals() {
  const names = ["R", "W", "Y", "G", "C"];
  return (
    <>
      <text x="20" y="28" {...t}>Terminal list in the manual</text>
      {names.map((n, i) => (
        <g key={n}>
          <rect x={20 + i * 50} y="50" width="40" height="50" rx="6" {...(n === "C" ? hi : line)} />
          <text x={40 + i * 50} y="82" textAnchor="middle" {...t} fontSize={18}>{n}</text>
        </g>
      ))}
      <path d="M220 108 L220 128" {...hi} />
      <text x="20" y="145" {...t}>C = constant power wire. Is it in your list?</text>
    </>
  );
}

function DoorEdge() {
  return (
    <>
      <rect x="110" y="10" width="40" height="150" rx="3" {...line} />
      <rect x="116" y="98" width="28" height="14" rx="5" {...line} />
      <rect x="112" y="52" width="36" height="24" rx="5" {...hi} />
      <text x="162" y="68" {...t} fontSize={12}>Deadbolt: separate bolt</text>
      <text x="162" y="108" {...t} fontSize={12}>Latch bolt: at the handle</text>
      <path d="M40 135 L110 135 M40 129 L40 141 M110 129 L110 141" {...line} />
      <text x="42" y="158" {...t} fontSize={11}>Backset</text>
    </>
  );
}

function Doorbell() {
  return (
    <>
      <rect x="20" y="20" width="14" height="120" {...line} />
      <text x="8" y="12" {...t} fontSize={11}>Outside</text>
      <circle cx="46" cy="70" r="9" {...hi} />
      <text x="62" y="74" {...t} fontSize={11}>Press</text>
      <path d="M46 79 C46 110 120 110 150 100" {...hi} strokeDasharray="5 5" />
      <rect x="150" y="82" width="70" height="40" rx="8" {...line} />
      <text x="185" y="106" textAnchor="middle" {...t}>Chime</text>
      <text x="150" y="140" {...t} fontSize={11}>Chime sounds inside = wired</text>
      <text x="150" y="36" {...t} fontSize={11}>Inside the house</text>
      <rect x="150" y="46" width="150" height="24" rx="6" {...line} strokeDasharray="3 4" />
      <text x="225" y="62" textAnchor="middle" {...t} fontSize={10}>plug-in chime = not wired</text>
    </>
  );
}

const drawings: Record<string, () => ReactNode> = {
  "thermostat-voltage": Thermostat,
  "thermostat-cwire": Terminals,
  "lock-deadbolt": DoorEdge,
  "doorbell-wired": Doorbell,
};

/** A collapsed-by-default drawing under a fit question's "How to check". Plain inline SVG: no photos, no maker images. */
export function FitDiagram({ id }: { id: string }) {
  const info = fitDiagrams[id];
  const Draw = drawings[id];
  if (!info || "none" in info || !Draw) return null;
  return (
    <details className="fit-diagram mt-2 rounded-xl border border-border px-3 py-2" data-testid={`fit-diagram-${id}`}>
      <summary className="cursor-pointer text-sm text-accent">Show a diagram: {info.title}</summary>
      <svg role="img" aria-label={info.alt} viewBox="0 0 340 170" className="mt-2 h-auto w-full max-w-md text-foreground">
        <Draw />
      </svg>
      <p className="text-xs text-muted">{info.caption}</p>
    </details>
  );
}
