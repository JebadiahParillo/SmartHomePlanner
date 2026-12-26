import type { Home, InstallType } from "@shp/engine";

export type LightChoice = "bulb" | "switch";
export type LightUse = "onoff" | "colour";

export interface Advice {
  pick: LightChoice;
  why: string;
  other: LightChoice;
  otherWhy: string;
}

/** Plain-words recommendation for one light. Both outcomes are always returned; the caller shows both. */
export function advise(i: { housing?: "rent" | "own"; use: LightUse; switchUsed?: boolean }): Advice {
  const renter = i.housing === "rent";
  const assumed: string[] = [];
  if (!i.housing) assumed.push("that you own the place");
  if (i.switchUsed === undefined) assumed.push("that the wall switch will still be used");
  const note = assumed.length ? ` This assumes ${assumed.join(" and ")}; tell us if not.` : "";
  const stays = i.switchUsed !== false;

  let pick: LightChoice;
  let why: string;
  if (i.use === "colour") {
    pick = "bulb";
    why = "Only bulbs can change colour or warmth, so they fit.";
    if (stays) why += " Keep the wall switch on, because a bulb with the power cut cannot hear your phone or voice.";
  } else if (!stays) {
    pick = "bulb";
    why = "Nobody flips the wall switch, so bulbs work well and need no tools.";
  } else if (renter) {
    pick = "bulb";
    why =
      "Replacing a switch may break your lease, so bulbs are the safe start. People still flip the wall switch, and that cuts power to the bulbs, so fit a switch guard or cover to keep it on.";
  } else {
    pick = "switch";
    why =
      "People still flip the wall switch, and turning it off makes bulbs unreachable from your phone or voice. A smart switch keeps working, and one switch covers every bulb in the fixture.";
  }

  const other: LightChoice = pick === "bulb" ? "switch" : "bulb";
  const otherWhy =
    other === "switch"
      ? "A smart switch keeps the wall switch working and covers every bulb in the fixture, but it is a wiring job that may require a licensed electrician, and many need a neutral wire."
      : "Smart bulbs need no wiring, but each bulb costs more and the wall switch must stay on. Turning it off makes them unreachable.";
  return { pick, why: why + note, other, otherWhy };
}

/** What this light currently uses: its own choice, else its room's, else the home's. */
export function lightChoice(home: Home, roomId: string, needId: string): LightChoice {
  const room = home.rooms.find((r) => r.id === roomId);
  const entry = room?.needs.find((n) => n.needId === needId);
  const pref: InstallType = entry?.installPreference ?? room?.installPreference ?? home.defaults.installPreference;
  return pref === "permanent" ? "switch" : "bulb";
}

function patchNeed(home: Home, roomId: string, needId: string, patch: Record<string, unknown>): Home {
  return {
    ...home,
    rooms: home.rooms.map((r) =>
      r.id === roomId ? { ...r, needs: r.needs.map((n) => (n.needId === needId ? { ...n, ...patch } : n)) } : r,
    ),
  };
}

/** One tap: set this light to bulbs or a switch. Other lights are untouched. */
export function setLightChoice(home: Home, roomId: string, needId: string, choice: LightChoice): Home {
  return patchNeed(home, roomId, needId, { installPreference: choice === "bulb" ? "temporary" : "permanent" });
}

export function setLightAnswer(home: Home, roomId: string, needId: string, answer: { use?: LightUse; switchUsed?: boolean }): Home {
  return patchNeed(home, roomId, needId, answer);
}
