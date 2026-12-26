/** Plain-words meanings for the jargon the app can't avoid. Every entry: what it is, and why you care. */
export type Entry = { term: string; aliases?: string[]; cased?: boolean; meaning: string; why: string };

export const GLOSSARY: Entry[] = [
  { term: "Matter", meaning: "A shared language that lets smart devices from different brands work together.", why: "A Matter device should work with Apple, Google, Alexa and SmartThings alike." },
  { term: "Thread", cased: true, meaning: "A low-power wireless network that smart devices form between themselves. Each one helps pass messages along.", why: "It is fast and reliable, but it needs a Thread border router, which many speakers and hubs already include." },
  { term: "Zigbee", meaning: "A low-power wireless standard used by many bulbs, sensors and switches.", why: "Its devices need a Zigbee hub or bridge nearby, but they run for years on a battery." },
  { term: "Z-Wave", meaning: "A low-power wireless standard that stays off the crowded Wi-Fi airwaves.", why: "Its devices need a Z-Wave hub, and they tend to reach farther through a house." },
  { term: "hub", aliases: ["hubs", "home hub"], meaning: "A small box (or a smart speaker) that connects your devices to each other and to your phone.", why: "Some devices only work with the right hub, so we add one to your plan when you need it." },
  { term: "bridge", aliases: ["bridges", "border router", "coordinator", "controller"], meaning: "A plug-in box that lets one kind of wireless device talk to your home network.", why: "Without it those devices can't be reached from your phone." },
  { term: "neutral wire", aliases: ["neutral"], meaning: "A wire in the switch box that completes the circuit. Smart switches use it for their own small power supply.", why: "Many smart switches won't work without one. Older homes often don't have it." },
  { term: "local control", aliases: ["works locally"], meaning: "The device keeps working through your home network, without reaching out to the maker's servers.", why: "It still works when the internet is down or the maker shuts its service." },
  { term: "cloud", aliases: ["maker's cloud"], meaning: "The maker's servers on the internet.", why: "A device that needs the cloud stops working if the maker's service does." },
  { term: "Vendor RF", aliases: ["RF"], meaning: "A radio system one maker designed for its own gear, such as remotes, blinds and sensors.", why: "It usually only works with that maker's own hub or bridge." },
  { term: "mesh", meaning: "A network where devices pass messages through each other instead of all talking to one box.", why: "More devices make it stronger, and the signal reaches farther." },
  { term: "HomeKit", meaning: "Apple's smart-home system, shown in the Apple Home app.", why: "HomeKit devices work with Apple Home, and need a HomePod or Apple TV to use away from home." },
  { term: "ecosystem", aliases: ["ecosystems"], meaning: "The app and assistant that run your home, such as Apple Home, Google Home or Alexa.", why: "It decides which devices work together, so you pick it first." },
];

export function findTerm(term: string): Entry | undefined {
  const t = term.toLowerCase();
  return GLOSSARY.find((e) => e.term.toLowerCase() === t || e.aliases?.some((a) => a.toLowerCase() === t));
}

export type Segment = { text: string; entry?: Entry };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = GLOSSARY.flatMap((e) => [e.term, ...(e.aliases ?? [])]).sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`(?<![\\w-])(${names.map(escape).join("|")})(?![\\w-])`, "gi");

/** Cuts text into plain and term pieces. Only the first use of each term in the text is marked. */
export function segments(text: string): Segment[] {
  const out: Segment[] = [];
  const seen = new Set<Entry>();
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const entry = findTerm(m[1]!)!;
    if (entry.cased && m[1] !== entry.term) continue; // "Thread" the network, not a thread of cotton
    if (seen.has(entry)) continue;
    seen.add(entry);
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1]!, entry });
    last = m.index! + m[1]!.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
