/** Whether the service worker may keep a copy of this request: same-site files, never the live supplier API. */
export const shouldCache = (url: URL): boolean => !url.pathname.includes("/api/");

/** Register the offline worker (public/sw.js) under the app's base path. False when unsupported or it fails. */
export async function registerServiceWorker(nav: { serviceWorker?: { register: (url: string, o: { scope: string }) => Promise<unknown> } }, base: string): Promise<boolean> {
  if (!nav.serviceWorker) return false;
  try {
    await nav.serviceWorker.register(`${base}sw.js`, { scope: base });
    return true;
  } catch {
    return false;
  }
}
