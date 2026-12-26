import { History as HistoryIcon, Redo2, Undo2 } from "lucide-react";
import { redoable, undoable, type History } from "../lib/history";

/** Undo and redo buttons plus a short list of recent versions to go back to. */
export function HistoryMenu({ history, onUndo, onRedo, onRestore }: { history: History; onUndo: () => void; onRedo: () => void; onRestore: (index: number) => void }) {
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const mod = mac ? "⌘" : "Ctrl+";
  return (
    <div className="flex items-center gap-2 print:hidden" data-testid="history-menu">
      <button type="button" className="btn-soft touch" onClick={onUndo} disabled={!undoable(history)} aria-label="Undo" title={`Undo (${mod}Z)`}>
        <Undo2 size={14} />
      </button>
      <button type="button" className="btn-soft touch" onClick={onRedo} disabled={!redoable(history)} aria-label="Redo" title={`Redo (${mod}${mac ? "⇧Z" : "Shift+Z"})`}>
        <Redo2 size={14} />
      </button>
      <details className="relative">
        <summary className="btn-soft touch cursor-pointer list-none" aria-label="Change history">
          <HistoryIcon size={14} /> <span className="hidden sm:inline">History</span>
        </summary>
        <div className="absolute right-0 z-40 mt-2 w-64 rounded-[var(--radius)] border border-border bg-background p-2 shadow-lg">
          <p className="label-mono mb-1 px-2 text-muted">Changes on this device, newest first</p>
          <ol className="max-h-72 overflow-y-auto" aria-label="Versions">
            {history.versions
              .map((v, i) => ({ v, i }))
              .reverse()
              .map(({ v, i }) => (
                <li key={`${i}-${v.at}`} className="flex items-center justify-between gap-2 rounded px-2 py-1 text-sm">
                  <span className={i === history.index ? "font-semibold" : ""}>
                    {v.label}
                    {i === history.index && <span className="text-muted"> (now)</span>}
                  </span>
                  {i !== history.index && (
                    <button type="button" className="font-medium text-accent hover:underline" onClick={() => onRestore(i)}>
                      Restore
                    </button>
                  )}
                </li>
              ))}
          </ol>
        </div>
      </details>
    </div>
  );
}
