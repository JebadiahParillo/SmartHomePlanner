import type { Home } from "./schema";

export interface SampleHome {
  id: string;
  title: string;
  /** One or two plain sentences: who this home is for and what it shows off. */
  blurb: string;
  /** The app or assistant the sample is planned around when it opens. */
  ecosystemId: string;
  home: Home;
}

/** A small gallery of finished example homes. Each is checked in tests against every ecosystem. */
export const sampleHomes: SampleHome[] = [
  {
    id: "renter-studio",
    title: "Renter studio",
    blurb: "One room, nothing wired in, all of it comes with you when you move. Lamps, a camera, a door sensor and a leak sensor.",
    ecosystemId: "apple-home",
    home: {
      name: "Renter studio",
      defaults: { installPreference: "temporary", hasNeutral: "unknown" },
      rooms: [
        {
          id: "studio",
          name: "Studio",
          needs: [
            { needId: "lamp-control", quantity: 3 },
            { needId: "indoor-camera", quantity: 1 },
            { needId: "door-window-open", quantity: 1 },
            { needId: "leak-detection", quantity: 1 },
          ],
        },
      ],
    },
  },
  {
    id: "two-bedroom-apartment",
    title: "Two-bedroom apartment",
    blurb: "A rented apartment with bright lights and a few sensors. Mostly plug-in and stick-on, with one wired thermostat to ask your landlord about.",
    ecosystemId: "google-home",
    home: {
      name: "Two-bedroom apartment",
      defaults: { installPreference: "temporary", hasNeutral: "unknown" },
      rooms: [
        {
          id: "living",
          name: "Living room",
          needs: [
            { needId: "lamp-control", quantity: 2 },
            { needId: "thermostat", quantity: 1, installPreference: "permanent" },
            { needId: "motion-detection", quantity: 1 },
          ],
        },
        { id: "kitchen", name: "Kitchen", needs: [{ needId: "leak-detection", quantity: 1 }, { needId: "lamp-control", quantity: 1 }] },
        { id: "bed1", name: "Main bedroom", needs: [{ needId: "lamp-control", quantity: 2 }, { needId: "smart-blinds", quantity: 1 }] },
        { id: "bed2", name: "Second bedroom", needs: [{ needId: "lamp-control", quantity: 1 }, { needId: "indoor-camera", quantity: 1 }] },
        { id: "entry", name: "Front door", needs: [{ needId: "door-window-open", quantity: 1 }, { needId: "video-doorbell", quantity: 1 }] },
      ],
    },
  },
  {
    id: "family-house",
    title: "Family house",
    blurb: "An owned house with wired-in dimmers (one on a 3-way circuit), a thermostat, a lock and a garage door. Shows the electrician flags.",
    ecosystemId: "home-assistant",
    home: {
      name: "Family house",
      defaults: { installPreference: "permanent", hasNeutral: "unknown" },
      rooms: [
        {
          id: "living",
          name: "Living room",
          hasNeutral: true,
          needs: [
            { needId: "dimmable-ceiling-light", quantity: 2, threeWay: true },
            { needId: "thermostat", quantity: 1 },
            { needId: "lamp-control", quantity: 2, installPreference: "temporary" },
          ],
        },
        { id: "kitchen", name: "Kitchen", hasNeutral: true, needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }, { needId: "leak-detection", quantity: 1, installPreference: "temporary" }] },
        { id: "kids", name: "Kids' room", installPreference: "temporary", needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }, { needId: "indoor-camera", quantity: 1 }] },
        { id: "hall", name: "Hallway", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }, { needId: "smoke-co-alarm", quantity: 1, installPreference: "temporary" }] },
        { id: "entry", name: "Front door", needs: [{ needId: "video-doorbell", quantity: 1 }, { needId: "door-lock", quantity: 1 }] },
        { id: "garage", name: "Garage", installPreference: "temporary", needs: [{ needId: "garage-door", quantity: 1 }, { needId: "outdoor-camera", quantity: 1 }] },
      ],
    },
  },
  {
    id: "security-first",
    title: "Security-first house",
    blurb: "Cameras, a doorbell, a lock and sensors on every way in, plus smoke and leak alerts. Lights are left alone.",
    ecosystemId: "smartthings",
    home: {
      name: "Security-first house",
      defaults: { installPreference: "temporary", hasNeutral: "unknown" },
      rooms: [
        {
          id: "entry",
          name: "Front door",
          needs: [
            { needId: "video-doorbell", quantity: 1 },
            { needId: "door-lock", quantity: 1 },
            { needId: "door-window-open", quantity: 1 },
          ],
        },
        { id: "back", name: "Back door and yard", needs: [{ needId: "door-window-open", quantity: 1 }, { needId: "outdoor-camera", quantity: 2 }, { needId: "motion-detection", quantity: 1 }] },
        { id: "living", name: "Living room", needs: [{ needId: "door-window-open", quantity: 2 }, { needId: "indoor-camera", quantity: 1 }, { needId: "motion-detection", quantity: 1 }] },
        { id: "hall", name: "Hallway", needs: [{ needId: "smoke-co-alarm", quantity: 1 }, { needId: "motion-detection", quantity: 1 }] },
        { id: "garage", name: "Garage", needs: [{ needId: "garage-door", quantity: 1 }, { needId: "door-window-open", quantity: 1 }, { needId: "leak-detection", quantity: 1 }] },
      ],
    },
  },
];
