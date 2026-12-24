import { preferences, defaults } from "./layout.js";
export const profiles = ["Default", "Comics", "Manga", "PDF"] as const;
export type Profile = (typeof profiles)[number];

export function selectedProfile(key: string): Profile {
  const selected = localStorage.getItem(key);
  return profiles.find((p) => p === selected) ?? "Default";
}
export function settingsKey(profile: Profile) {
  return profile === "Default" ? "reader.v1" : "profile.settings." + profile;
}
export function profileSettings(profile: Profile) {
  const key = settingsKey(profile);
  if (localStorage.getItem(key)) return preferences(key);
  // Keep the user's motion and speed choices when introducing a profile.
  const base = preferences();
  if (profile === "Default") return base;
  return {
    ...defaults,
    animate: base.animate,
    turnSpeed: base.turnSpeed,
    rtl: profile === "Manga",
  };
}
