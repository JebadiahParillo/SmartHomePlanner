/** Plain-language guide to checking for a neutral wire, and the advice for a "Not sure" answer. */

export interface GuideStep {
  title: string;
  detail: string;
}

export interface GuideSource {
  label: string;
  url: string;
}

export const NEUTRAL_GUIDE: {
  intro: string;
  steps: GuideStep[];
  /** Reasons to stop and hand the job to a licensed electrician. */
  stop: string[];
  disclaimer: string;
  sources: GuideSource[];
} = {
  intro:
    "Many smart switches need a neutral wire in the switch box so they can stay powered when the light is off. Checking means opening the box, so only do it if you are comfortable working near household wiring.",
  steps: [
    {
      title: "Turn the power off",
      detail:
        "Turn the light on, then switch off its breaker until the light goes out. Other circuits can share the same box, so switch off any others that feed it.",
    },
    {
      title: "Prove it is off",
      detail:
        "Hold a non-contact voltage tester against the switch and the wires and confirm it stays silent. If you do not have a tester, stop here and ask a licensed electrician.",
    },
    {
      title: "Open the box",
      detail:
        "Take off the cover plate, unscrew the switch from the box and pull it gently forward. Do not disconnect any wires.",
    },
    {
      title: "Count the cables and look at the white wires",
      detail:
        "Two cables enter the box with their white wires twisted together in the back, out of the way of the switch: you have a neutral. Only one cable enters and its white wire is connected to the switch: that is a switched hot, not a neutral, so you have none.",
    },
    {
      title: "Put it back and tell us",
      detail:
        "Put the switch back, fit the cover plate, then turn the breaker on. Answer Yes or No in the planner. If you could not tell, choose Not sure.",
    },
  ],
  stop: [
    "You cannot tell which wires are which.",
    "Wires are cloth-covered, crumbling, scorched, aluminum, or you see anything you do not recognise.",
    "You have no voltage tester, or the tester beeps with the breaker off.",
  ],
  disclaimer:
    "This is a planning aid, not electrical advice. Wiring varies, and many places require a licensed electrician for permanent wiring changes. When in doubt, ask one.",
  sources: [
    {
      label: "Leviton: How do I know if I have a neutral?",
      url: "https://leviton.com/support/resources/product-support/decora-smart-support/decora-smart-wi-fi/how-do-i-know-if-i-have-a-neutral",
    },
    {
      label: "IAEI Magazine: Do we need a grounded conductor at that switch location? (NEC 404.2(C), since the 2011 code)",
      url: "https://iaeimagazine.org/magazine/2018/03/12/do-we-need-a-grounded-conductor-at-that-switch-location-or-not/",
    },
    {
      label: "Tom's Guide: What a neutral wire is and what to do if you don't have one",
      url: "https://www.tomsguide.com/news/diy-smart-home-whats-a-neutral-wire-and-what-do-to-if-you-dont-have-one",
    },
  ],
};

/** What to tell someone who answered "Not sure", depending on whether our picks need a neutral. */
export function notSureAdvice({ allWorkEitherWay }: { allWorkEitherWay: boolean }): string {
  if (allWorkEitherWay) {
    return "Not sure is fine: the switches we picked work with or without a neutral wire, so you can buy without opening the box. Other options marked “Needs a neutral” are only safe once you have checked.";
  }
  return "Not sure: no option for some of these works without a neutral, so what we picked may not fit. Check the switch box first with the how-to-check guide, or pick a no-wiring option instead (a smart bulb or plug-in device). If you still cannot tell, ask a licensed electrician.";
}
