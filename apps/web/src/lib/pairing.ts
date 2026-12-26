import type { ProtocolId } from "@shp/engine";

/**
 * First-pairing checklist per connection type. These are the general steps the Matter, Zigbee and Z-Wave standards
 * describe, not product-by-product instructions: each product's own manual wins if it differs.
 * The planner never asks for, reads or saves a setup code, so there is nothing here to leak into a share link or export.
 */

export const PAIRING_NOTE =
  "Keep the box, or the card inside it, until everything is set up. The setup code on it is how your home app adds the device to your home, so treat it like a key. This planner does not store setup codes: they stay on the device, the box and your own phone. If you want a backup, take a photo and keep it somewhere private, not in a shared album.";

const KEEP_BOX = "Keep the box or card that has the setup code until the device is working.";
const POWER = "Power it on and leave it plugged in or wired. If pairing fails, switch it off for 10 seconds and on again to restart pairing.";
const NEAR = "Stay close to the device (in the same room) while pairing, then move it to its final spot.";

const MATTER = [
  KEEP_BOX,
  "Find the code: a QR code on the device, its box or the manual, with an 11-digit number under it.",
  POWER,
  "In your home app choose Add device, scan the QR code, or type the number if the camera cannot read it. Pairing opens for a limited time after power-on, so do this soon after.",
  NEAR,
];

const CHECKLIST: Record<ProtocolId, string[]> = {
  "matter-wifi": MATTER,
  thread: [...MATTER, "A Thread device needs a Thread border router on your network first (see the hub steps)."],
  "homekit-wifi": [
    KEEP_BOX,
    "Find the HomeKit code: a QR code or an 8-digit number on the device, box or manual.",
    POWER,
    "In the Apple Home app choose Add Accessory and scan the QR code, or type the number.",
    NEAR,
  ],
  wifi: [
    KEEP_BOX,
    "Check that your phone is on a 2.4 GHz Wi-Fi network: many devices cannot join 5 GHz only.",
    POWER,
    "Open the vendor's app, create or sign in to an account, and follow its steps. Some devices have a QR code or number on them for this.",
    NEAR,
  ],
  zigbee: [
    KEEP_BOX,
    "Some Zigbee devices have an install code (a QR code or long number). Most do not need it; use it only if your hub asks.",
    POWER,
    "Start search on your hub, then put the device in pairing mode as its manual says (often a button held for several seconds, or switching it on and off).",
    NEAR,
  ],
  zwave: [
    KEEP_BOX,
    "Find the Z-Wave code: a QR code, or a 5-digit PIN printed on the device or box, if your controller offers secure setup.",
    POWER,
    "Put your controller in add mode, then press the device's button as its manual says.",
    NEAR,
  ],
  "vendor-rf": [
    KEEP_BOX,
    "Set up the vendor bridge first (see the hub steps).",
    POWER,
    "In the vendor's app choose Add device and follow its steps.",
    NEAR,
  ],
};

export function pairingChecklist(protocol: ProtocolId): string[] {
  return CHECKLIST[protocol];
}

const LABEL: Record<ProtocolId, string> = {
  "matter-wifi": "Matter over Wi-Fi",
  thread: "Matter over Thread",
  "homekit-wifi": "HomeKit",
  wifi: "Wi-Fi with the vendor's app",
  zigbee: "Zigbee",
  zwave: "Z-Wave",
  "vendor-rf": "Vendor bridge",
};

export function protocolLabel(p: ProtocolId): string {
  return LABEL[p];
}

/** Plain-text version for Copy list. Only the connection types in this plan are printed. */
export function pairingLines(protocols: ProtocolId[]): string[] {
  const used = [...new Set(protocols)];
  if (!used.length) return [];
  const lines = ["Pairing checklist", "", PAIRING_NOTE, ""];
  for (const p of used) {
    lines.push(`${LABEL[p]}:`);
    pairingChecklist(p).forEach((c) => lines.push(`  [ ] ${c}`));
    lines.push("");
  }
  return lines;
}
