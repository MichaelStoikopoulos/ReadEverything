export const standard = {
  theme: "Dark",
  accent: "#b7cde6",
  brightness: 0,
  sensitivity: 100,
  resume: true,
  autoNext: false,
  hide: true,
  next: "",
  previous: "",
  fullscreen: "",
  library: "",
  motion: true,
  backdrop: true,
  font: 20,
  spacing: 1.6,
  family: "Georgia",
  continuous: false,
};
export type Preferences = typeof standard;
export function loadPrefs(key = "preferences"): Preferences {
  try {
    return { ...standard, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return standard;
  }
}
export function hotkey(key: string, p: Preferences) {
  if (!key) return key;
  const k = key.toUpperCase();
  return k === p.next
    ? "Next"
    : k === p.previous
      ? "Previous"
      : k === p.fullscreen
        ? "F11"
        : k === p.library
          ? "Library"
          : key;
}
