export interface LinkToCheck {
  id: string;
  url: string;
}
export interface DeadLink extends LinkToCheck {
  reason: string;
}
type Probe = (url: string) => Promise<{ status: number }>;

/**
 * Links that are definitely gone: 404/410 or unreachable after one retry.
 * Other statuses (403 bot walls, 5xx) prove nothing, so they are not reported.
 */
export async function checkLinks(links: LinkToCheck[], probe: Probe): Promise<DeadLink[]> {
  const dead: DeadLink[] = [];
  for (const l of links) {
    let reason = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { status } = await probe(l.url);
        reason = status === 404 || status === 410 ? `HTTP ${status}` : "";
        break;
      } catch (e) {
        reason = `unreachable (${(e as Error).message})`;
      }
    }
    if (reason) dead.push({ ...l, reason });
  }
  return dead;
}
