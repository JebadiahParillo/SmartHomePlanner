/** Plain-language text for the diagram under each fit question's "How to check". Keys match data/fit-rules.json ids.
 * Drawings are in components/FitDiagram.tsx. They show what to look for from the outside, never the inside of a wall. */
export type FitDiagramInfo = { title: string; alt: string; caption: string } | { none: string };

export const fitDiagrams: Record<string, FitDiagramInfo | undefined> = {
  "thermostat-voltage": {
    title: "Where to read the voltage",
    alt: "A thermostat seen from the front with a label showing its model number and voltage. Low voltage reads 24 V. Mains voltage reads 120 V or 240 V.",
    caption: "Read the model label or the voltage printed on the front or in the manual. Don't open the wall plate. If you can't tell, ask a professional.",
  },
  "thermostat-cwire": {
    title: "What a wire list in the manual looks like",
    alt: "A labelled strip of thermostat wire terminals as a manual draws it, with the letters R, W, Y, G and C. The C terminal is highlighted as the constant power wire.",
    caption: "Your manual or the maker's support page lists the terminals your thermostat uses. Look for a C there. This is a drawing, not a photo of your wall.",
  },
  "lock-deadbolt": {
    title: "Spot a deadbolt on the door edge",
    alt: "The edge of an open door. A round-cornered latch bolt sits level with the handle. A separate, larger bolt above it is the deadbolt. An arrow shows the backset, the distance from the door edge to the middle of the hole.",
    caption: "Open the door and look at its edge. A separate bolt above the handle latch is a deadbolt. The backset is the distance from the edge to the hole's middle.",
  },
  "doorbell-wired": {
    title: "Press the button and listen for the chime",
    alt: "A doorbell button on the outside wall with a line to a chime box inside the house. A note says: press the button; if a chime sounds inside, it is wired. A plug-in wireless chime has no line.",
    caption: "Press the current button. A chime inside means it is wired. A wireless plug-in chime is not wired. Battery video doorbells need no wiring.",
  },
};
