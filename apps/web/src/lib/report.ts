export const REPO_URL = "https://github.com/JebadiahParillo/SmartHomePlanner";

/** What can be wrong. These match the dropdown in .github/ISSUE_TEMPLATE/compatibility-report.yml. */
export const PROBLEMS = [
  "It does not work with this ecosystem",
  "It needs a hub or bridge the plan did not say",
  "It needs a neutral wire or has other wiring needs",
  "The price, link or availability is wrong",
  "Something else",
] as const;

export interface Report {
  productId: string;
  productName: string;
  ecosystem: string;
  lastVerified: string;
  problem: (typeof PROBLEMS)[number];
  details: string;
}

// GitHub rejects very long URLs, so the person's note is trimmed to fit.
const MAX_DETAILS = 800;
const trim = (s: string) => s.trim().slice(0, MAX_DETAILS);

/** A GitHub new-issue link, prefilled. The text is in the link's address, so GitHub receives it when the link opens; nothing is posted until the person presses Submit there. */
export function reportUrl(r: Report): string {
  const q = new URLSearchParams({
    template: "compatibility-report.yml",
    title: `Report: ${r.productName} with ${r.ecosystem}`,
    labels: "compatibility",
    product: r.productId,
    ecosystem: r.ecosystem,
    problem: r.problem,
    lastVerified: r.lastVerified,
    details: trim(r.details),
  });
  return `${REPO_URL}/issues/new?${q}`;
}

/** The same content as plain text, so the person sees what would be shared before they open the link. */
export function reportPreview(r: Report): string {
  return [`Product: ${r.productId}`, `Ecosystem: ${r.ecosystem}`, `Problem: ${r.problem}`, `Catalog last checked: ${r.lastVerified}`, `Your note: ${trim(r.details) || "(none)"}`].join("\n");
}

export function feedbackUrl(message: string): string {
  const q = new URLSearchParams({ template: "feedback.yml", title: "Feedback", labels: "feedback", message: message.trim().slice(0, MAX_DETAILS) });
  return `${REPO_URL}/issues/new?${q}`;
}
