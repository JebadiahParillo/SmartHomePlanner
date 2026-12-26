import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** One look for every fold-away section on the plan page: a rounded card, a header you can press, a short hint, and a turning arrow. */
export function Collapsible({
  title,
  hint,
  icon,
  testId,
  defaultOpen,
  printable,
  className = "",
  children,
}: {
  title: string;
  hint?: ReactNode;
  icon?: ReactNode;
  testId?: string;
  defaultOpen?: boolean;
  /** Shown on paper when open. Off by default. */
  printable?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details className={`collapsible ${printable ? "" : "print:hidden"} ${className}`} data-testid={testId} open={defaultOpen || undefined}>
      <summary className="collapsible-summary">
        {icon && <span className="collapsible-icon" aria-hidden="true">{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">{title}</span>
          {hint && <span className="block text-sm font-normal text-muted">{hint}</span>}
        </span>
        <ChevronDown size={20} className="collapsible-chevron" aria-hidden="true" />
      </summary>
      <div className="collapsible-body space-y-3">{children}</div>
    </details>
  );
}
