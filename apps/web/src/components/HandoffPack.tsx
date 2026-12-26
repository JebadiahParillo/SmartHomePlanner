import { useEffect } from "react";
import { createPortal } from "react-dom";
import { toast } from "@heroui/react";
import { Copy, Printer, X } from "lucide-react";
import { handoffText, type HandoffJob, type HandoffPack as Pack } from "../lib/handoff";

function Job({ j }: { j: HandoffJob }) {
  return (
    <li className="space-y-1 border-t border-border py-2 first:border-t-0">
      <p className="font-medium">
        {j.quantity} × {j.product} <span className="font-normal text-muted">({j.label})</span>
      </p>
      {j.flag && <p className="text-sm font-medium">⚠ {j.flag}</p>}
      {j.box.map((b) => (
        <p key={b} className="text-sm">{b}</p>
      ))}
      <p className="text-sm text-muted">
        {j.specs}
        {j.datasheet && (
          <>
            {" "}
            <a href={j.datasheet} target="_blank" rel="noreferrer" className="underline">Maker's page</a>
          </>
        )}
      </p>
    </li>
  );
}

/** One-page printable pack for an electrician or installer. Shown over the planner; Print shows only this. */
export function HandoffPack({ pack, onClose }: { pack: Pack; onClose: () => void }) {
  useEffect(() => {
    const clear = () => document.body.classList.remove("print-pack");
    window.addEventListener("afterprint", clear);
    return () => (window.removeEventListener("afterprint", clear), clear());
  }, []);
  const print = () => {
    document.body.classList.add("print-pack");
    window.print();
  };
  const copy = () =>
    navigator.clipboard.writeText(handoffText(pack)).then(
      () => toast.success("Copied the pack", { description: "Paste it into an email or message." }),
      () => toast("Couldn't copy. Use Print instead."),
    );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Installer pack" className="handoff-overlay fixed inset-0 z-50 overflow-auto bg-background p-4 text-foreground sm:p-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button type="button" onClick={print} className="btn-soft"><Printer size={16} /> Print pack</button>
          <button type="button" onClick={copy} className="btn-soft"><Copy size={16} /> Copy as text</button>
          <button type="button" onClick={onClose} className="btn-soft ml-auto"><X size={16} /> Close</button>
        </div>
        <h2 className="text-2xl font-bold">{pack.homeName}: installer pack</h2>
        <p className="rounded-xl border border-border p-3 text-sm font-medium">{pack.notice}</p>
        <p className="text-sm text-muted">{pack.priceNote}</p>
        {pack.rooms.map((r) => (
          <section key={r.roomId} aria-label={r.roomName} className="break-inside-avoid space-y-2 rounded-2xl border border-border p-4">
            <h3 className="text-lg font-semibold">{r.roomName}</h3>
            {r.wiring.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold">Wiring jobs</h4>
                <ul>{r.wiring.map((j) => <Job key={j.slotId} j={j} />)}</ul>
              </div>
            )}
            {r.noWiring.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold">No electrical work (plug-in, battery or no wiring)</h4>
                <ul className="text-sm">
                  {r.noWiring.map((j) => (
                    <li key={j.slotId}>{j.quantity} × {j.product} <span className="text-muted">({j.label})</span></li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h4 className="text-sm font-semibold">Site notes</h4>
              <div className="h-16 border-b border-foreground/40" />
              <div className="h-8 border-b border-foreground/40" />
              <div className="h-8 border-b border-foreground/40" />
            </div>
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}
