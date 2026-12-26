import { useState } from "react";
import { Flag } from "lucide-react";
import { PROBLEMS, feedbackUrl, reportPreview, reportUrl, type Report } from "../lib/report";

/** "Last checked" date plus a form that builds a prefilled GitHub issue. Nothing leaves the browser until the link is opened. */
export function ReportProblem({ productId, productName, ecosystem, lastVerified }: Omit<Report, "problem" | "details">) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<Report["problem"]>(PROBLEMS[0]);
  const [details, setDetails] = useState("");
  const report: Report = { productId, productName, ecosystem, lastVerified, problem, details };
  return (
    <div className="flex flex-col gap-1 print:hidden">
      <span className="text-xs text-muted">Catalog last checked {lastVerified}</span>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-1 self-start text-xs font-medium text-accent hover:underline">
        <Flag size={12} /> Report wrong compatibility
      </button>
      {open && (
        <div className="mt-1 flex flex-col gap-2 rounded-lg border border-border p-2 text-xs">
          <label className="flex flex-col gap-1">
            What was wrong
            <select value={problem} onChange={(e) => setProblem(e.target.value as Report["problem"])} className="rounded-lg border border-border bg-surface px-2 py-1">
              {PROBLEMS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            What happened (a link to the maker's page helps)
            <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={800} rows={3} className="rounded-lg border border-border bg-surface px-2 py-1" />
          </label>
          <div>
            <p className="font-medium">This is all that will go to GitHub when you open the link, and it becomes public if you post it:</p>
            <pre className="whitespace-pre-wrap rounded bg-surface-secondary p-2" aria-label="What will be shared">{reportPreview(report)}</pre>
          </div>
          <a href={reportUrl(report)} target="_blank" rel="noreferrer noopener" className="self-start font-medium text-accent hover:underline">
            Open the report on GitHub (GitHub gets this text when it opens; you press Submit to post)
          </a>
        </div>
      )}
    </div>
  );
}

/** General feedback, same rules: a prefilled public GitHub issue the person submits themselves. */
export function FeedbackLink() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <div className="flex flex-col gap-2 text-sm print:hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="self-start font-medium text-accent hover:underline">
        Send feedback
      </button>
      {open && (
        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <textarea aria-label="Your feedback" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={800} rows={3} className="rounded-lg border border-border bg-surface px-2 py-1" />
          <p className="text-xs">This is all that will go to GitHub when you open the link, and it becomes public if you post it: <q>{message.trim() || "(nothing yet)"}</q></p>
          <a href={feedbackUrl(message)} target="_blank" rel="noreferrer noopener" className="self-start font-medium text-accent hover:underline">
            Open on GitHub (GitHub gets this text when it opens; you press Submit to post)
          </a>
        </div>
      )}
    </div>
  );
}
