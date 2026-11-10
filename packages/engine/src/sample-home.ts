import type { Home } from "./schema";

/** Living room, bedroom, garage — used by tests and as the UI's starting point. */
export const sampleHome: Home = {
  name: "Sample home",
  defaults: { installPreference: "temporary", hasNeutral: "unknown" },
  rooms: [
    {
      id: "living",
      name: "Living room",
      installPreference: "permanent",
      hasNeutral: false,
      needs: [
        { needId: "dimmable-ceiling-light", quantity: 1, threeWay: true },
        { needId: "lamp-control", quantity: 2, installPreference: "temporary" },
        { needId: "thermostat", quantity: 1 },
        { needId: "video-doorbell", quantity: 1 },
      ],
    },
    {
      id: "bedroom",
      name: "Bedroom",
      installPreference: "temporary",
      needs: [
        { needId: "dimmable-ceiling-light", quantity: 2 },
        { needId: "lamp-control", quantity: 1 },
        { needId: "motion-detection", quantity: 1 },
      ],
    },
    {
      id: "garage",
      name: "Garage",
      installPreference: "temporary",
      hasNeutral: "unknown",
      needs: [
        { needId: "door-window-open", quantity: 2 },
        { needId: "motion-detection", quantity: 1 },
        { needId: "ceiling-light-onoff", quantity: 1, installPreference: "permanent" },
        { needId: "outdoor-camera", quantity: 1 },
      ],
    },
  ],
};
