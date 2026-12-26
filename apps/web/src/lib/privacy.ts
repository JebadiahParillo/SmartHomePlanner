/** What this site does with your data, and the checks that keep the page honest. */

/** The only files allowed to reach the network, and why. A new file here must also change the privacy page. */
export const NETWORK_ALLOWED: Record<string, string> = {
  "src/lib/api.ts": "Asks the price helper on this same site for live prices. It only exists when you run the app yourself with supplier keys.",
  "src/lib/snapshot.ts": "Loads prices.json, the weekly price list, from this same site.",
  "src/components/HomeView.tsx": "Opens the floor plan picture you chose from your own device. It never leaves the browser.",
  "src/components/PriceDrawer.tsx": "Shows a product picture from a store listing, only when you run the price helper yourself.",
  "public/sw.js": "The offline helper. It re-fetches this same site's files so updates arrive.",
};

export interface Finding {
  file: string;
  message: string;
}

const TRACKERS =
  /google-analytics|googletagmanager|\bgtag\b|\bplausible\b|segment\.(io|com)|hotjar|mixpanel|amplitude\.com|@sentry|sentry\.io|fullstory|clarity\.ms|doubleclick\.net|connect\.facebook\.net|\bfbq\(|posthog|matomo|datadoghq|logrocket|cloudflareinsights|vercel-insights|umami|fonts\.googleapis|fonts\.gstatic/i;
const NETWORK_USE = /\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|new EventSource|new Image\(|<img\b|<iframe\b/;
const FETCH_OTHER_SITE = /\bfetch\(\s*["'`](?:https?:)?\/\//;
const LOADS_OTHER_SITE = [
  /<(?:script|img|iframe|source|video|audio|embed)\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\//i,
  /<link\b[^>]*\bhref\s*=\s*["'](?:https?:)?\/\//i,
  /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//i,
  /url\(\s*["']?(?:https?:)?\/\//i,
];

/** Problems in one source file: tracker names, unlisted network use, and requests to other sites. */
export function scanSource(file: string, text: string, allowed: Record<string, string>): Finding[] {
  const out: Finding[] = [];
  if (TRACKERS.test(text)) out.push({ file, message: "mentions an analytics or tracking service" });
  if (FETCH_OTHER_SITE.test(text)) out.push({ file, message: "requests another site; the privacy page promises it doesn't" });
  if (NETWORK_USE.test(text) && !(file in allowed))
    out.push({ file, message: "uses the network; add it to NETWORK_ALLOWED in lib/privacy.ts with a reason and update the privacy page" });
  if (/\.(html|css)$/.test(file) && LOADS_OTHER_SITE.some((r) => r.test(text))) out.push({ file, message: "loads something from another site" });
  return out;
}

/** Problems in one built file. Plain links to other sites are fine: they load only when someone taps them. */
export function scanBuilt(file: string, text: string): Finding[] {
  const out: Finding[] = [];
  if (TRACKERS.test(text)) out.push({ file, message: "contains analytics or tracking code" });
  if (FETCH_OTHER_SITE.test(text)) out.push({ file, message: "requests another site" });
  if (/\.(html|css)$/.test(file) && LOADS_OTHER_SITE.some((r) => r.test(text))) out.push({ file, message: "loads something from another site" });
  return out;
}

/** The words on the privacy page. Each line is something the code or the hosting does; the checks above guard the code ones. */
export const PRIVACY_PAGE = {
  title: "Privacy: what this site does with your plan",
  intro: "Short version: your plan stays in your browser. There is no account and no analytics. This page says what that rests on, so you can check it.",
  promises: [
    { say: "There is no account.", because: "Nothing asks for a name, email or password, and there is no sign-in page." },
    { say: "Your plan is saved on this device only.", because: "Rooms, devices, prices you typed, your floor plan picture and your theme are kept in this browser's local storage. Clearing site data erases them. Nothing is sent to us to store." },
    { say: "There is no analytics and no tracking.", because: "The site has no analytics, advertising or tracking code, and loads no fonts, scripts or images from other sites. A check runs on every change and fails if that stops being true." },
    { say: "Your plan isn't sent anywhere when you work on it.", because: "The planner runs in your browser. The only requests it makes go to this same site: its own files, the weekly price list (prices.json), and a check for a price helper. That helper only exists when someone runs the app themselves, so on this site the check comes back empty. None carry any part of your plan." },
    { say: "Device setup codes are not saved.", because: "The pairing help only tells you where to find the code on the device or box. The planner has no place to type or keep one, so no code can reach a share link, export, installer pack or report." },
    { say: "A share link carries your plan inside the link itself.", because: "The plan is packed into the part of the address after the #, which browsers don't send to the server. Anyone you give the link to can read the plan in it. It leaves out your floor plan layout and picture and any prices you typed." },
    { say: "The price list is shared, not personal.", because: "A scheduled job on GitHub, not your browser, fetches store prices weekly from Google Shopping through SerpApi. The result is published as one file for everyone." },
    { say: "Reports and feedback go to GitHub only if you open them, and are public once you post.", because: "\"Report a problem\" and \"Send feedback\" are links that open a prefilled GitHub issue in a new tab. The text you see on the form is in the link's address. So GitHub receives what is on the form as soon as the link opens, even before you press Submit. Nothing is posted until you press Submit, and then anyone can read it. You need a GitHub account to post." },
    { say: "An optional ZIP for rebates stays on this device, until you open the ENERGY STAR link.", because: "If you type a ZIP in the rebate panel, it is saved in this browser only and left out of share links and exports. The ENERGY STAR Rebate Finder link includes it, so ENERGY STAR receives your ZIP when you open that link, like any site you visit. Leave the box empty and the link carries nothing." },
    { say: "Offline mode keeps copies on your device.", because: "A service worker saves the app's own files and the price list in this browser so a plan opens with no signal." },
  ],
  limits: [
    "This site is hosted on GitHub Pages. Like any host, GitHub receives the usual details of a request, such as your IP address and browser type, when your browser loads the site. GitHub's own privacy statement covers what it does with those. We don't see them and can't change them.",
    "Links to stores, makers and guides are ordinary links. They load only when you tap one, and then that site sees you as any link would show you.",
    "If you run the app yourself with supplier keys, a local helper looks up live prices for product names. It doesn't see your plan.",
  ],
  check: "How it's checked: lib/privacy.test.ts scans the app's code and the built site on every change. It fails on tracker code, files loaded from other sites, or new network use that isn't on the list. See docs/privacy-check.md.",
};
