/** Plain-language guide to checking for a neutral wire, and the advice for a "Not sure" answer. */

export interface GuideStep {
  title: string;
  detail: string;
  /** Illustration shown with this step. */
  figure?: FigureId;
}

export type FigureId = "tester" | "box-neutral" | "box-no-neutral";

export interface GuideFigure {
  id: FigureId;
  /** Text description, shown to screen readers and used as the figure caption. */
  alt: string;
}

export interface GuideSource {
  label: string;
  url: string;
}

export const NEUTRAL_GUIDE: {
  intro: string;
  steps: GuideStep[];
  figures: GuideFigure[];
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
        "Hold a non-contact voltage tester against the switch and the wires and confirm it stays silent. Shutting off the power is not enough on its own: test before you touch. If you do not have a tester, stop here and ask a licensed electrician.",
      figure: "tester",
    },
    {
      title: "Open the box",
      detail:
        "Take off the cover plate, unscrew the switch from the box and pull it gently forward. Do not disconnect any wires.",
    },
    {
      title: "Count the cables and look at the white wires",
      detail:
        "Two cables enter the box with their white wires twisted together in the back, out of the way of the switch: you have a neutral. Only one cable enters and its white wire is connected to the switch: that is a switched hot, not a neutral, so you have none. The pictures show both.",
      figure: "box-neutral",
    },
    {
      title: "Put it back and tell us",
      detail:
        "Put the switch back, fit the cover plate, then turn the breaker on. Answer Yes or No in the planner. If you could not tell, choose Not sure.",
    },
  ],
  figures: [
    {
      id: "tester",
      alt: "A non-contact voltage tester held against the front of a switch and its wires with the breaker off; it should stay silent.",
    },
    {
      id: "box-neutral",
      alt: "Inside a switch box with a neutral: two cables enter, the white wires are twisted together at the back, and each black wire goes to the switch.",
    },
    {
      id: "box-no-neutral",
      alt: "Inside a switch box without a neutral: one cable enters, and its white wire is connected to the switch (a switched hot), so there is no neutral.",
    },
  ],
  stop: [
    "You cannot tell which wires are which.",
    "Wires are cloth-covered, crumbling, scorched or aluminum, or you see anything you do not recognise.",
    "The switch plate is warm, you smell burning plastic near it, or the lights flicker for no reason: stop and get expert advice right away.",
    "You have not had electrical training and are not comfortable: that is reason enough.",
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
      label: "ESFI: test before you touch",
      url: "https://www.esfi.org/?p=746",
    },
    {
      label: "CPSC: safety recommendations for aluminum wiring in homes",
      url: "https://www.cpsc.gov/Newsroom/News-Releases/1974/CPSC-Safety-Recommendations-For-Aluminum-Wiring-In-Homes",
    },
    {
      label: "Wisconsin DSPS: 2011 NEC requirements (neutral at switch locations, NEC 404.2(C))",
      url: "https://DSPS.WI.GOV/Documents/Programs/ElectricalLighting/FAQ2011NECRequirements.pdf",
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
