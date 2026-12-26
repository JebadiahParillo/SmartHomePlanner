export type Phone = "iphone" | "android" | "samsung" | "other";
export type Speaker = "none" | "echo" | "nest" | "homepod";
export interface EcosystemAnswers {
  phone: Phone;
  speaker: Speaker;
  tinker: boolean;
}

export const PHONE_OPTIONS: { id: Phone; label: string }[] = [
  { id: "iphone", label: "iPhone" },
  { id: "android", label: "Android" },
  { id: "samsung", label: "Samsung Galaxy" },
  { id: "other", label: "Something else" },
];
export const SPEAKER_OPTIONS: { id: Speaker; label: string }[] = [
  { id: "none", label: "None" },
  { id: "echo", label: "Amazon Echo" },
  { id: "nest", label: "Google Nest" },
  { id: "homepod", label: "Apple HomePod" },
];

/** Suggest one ecosystem and say why in plain words. Always overridable: the caller only suggests. */
export function suggestEcosystem(a: EcosystemAnswers): { ecosystemId: string; reason: string } {
  if (a.tinker)
    return {
      ecosystemId: "home-assistant",
      reason: "You like to tinker. Home Assistant works with almost anything and runs in your home, but it takes some setup.",
    };
  if (a.speaker === "echo")
    return { ecosystemId: "amazon-alexa", reason: "You already have an Echo, and it can be the home base for Alexa." };
  if (a.speaker === "nest")
    return { ecosystemId: "google-home", reason: "You already have a Nest speaker, and it can be the home base for Google Home." };
  if (a.speaker === "homepod")
    return { ecosystemId: "apple-home", reason: "You already have a HomePod, and it can be the home base for Apple Home." };
  if (a.phone === "iphone")
    return { ecosystemId: "apple-home", reason: "You have an iPhone, and Apple Home is built into it." };
  if (a.phone === "samsung")
    return { ecosystemId: "smartthings", reason: "Samsung Galaxy phones come with SmartThings, which works with many brands." };
  if (a.phone === "android")
    return { ecosystemId: "google-home", reason: "You have an Android phone, and Google Home is made for it." };
  return { ecosystemId: "amazon-alexa", reason: "The Alexa app works on almost any phone, so it is a safe starting point." };
}
