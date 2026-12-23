export type Layout = "Single" | "Double" | "Separate cover" | "Automatic";
export type Fit = "Whole page" | "Height" | "Width" | "Original" | "Custom";
export type Settings = {
  layout: Layout;
  rtl: boolean;
  fit: Fit;
  zoom: number;
  margin: number;
  gap: number;
  align: "Left" | "Center" | "Right";
  animate: boolean;
  turnSpeed: number;
  rotation: number;
  crop: boolean;
};
export const defaults: Settings = {
  layout: "Single",
  rtl: false,
  fit: "Whole page",
  zoom: 100,
  margin: 0,
  gap: 0,
  align: "Center",
  animate: true,
  turnSpeed: 1,
  rotation: 0,
  crop: false,
};
export function preferences(key = "reader.v1"): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      saved &&
      ["Single", "Double", "Separate cover", "Automatic"].includes(
        saved.layout,
      ) &&
      ["Whole page", "Height", "Width", "Original", "Custom"].includes(
        saved.fit,
      ) &&
      ["Left", "Center", "Right"].includes(saved.align) &&
      typeof saved.animate === "boolean" &&
      typeof saved.rtl === "boolean" &&
      saved.zoom >= 25 &&
      saved.zoom <= 400 &&
      saved.margin >= 0 &&
      saved.margin <= 80 &&
      saved.gap >= 0 &&
      saved.gap <= 64 &&
      [saved.zoom, saved.margin, saved.gap].every(Number.isFinite)
    )
      return {
        ...saved,
        rotation: [90, 180, 270].includes(saved.rotation) ? saved.rotation : 0,
        crop: saved.crop === true,
        turnSpeed:
          Number.isFinite(saved.turnSpeed) &&
          saved.turnSpeed >= 0.5 &&
          saved.turnSpeed <= 2
            ? saved.turnSpeed
            : defaults.turnSpeed,
      };
  } catch {
    /* Storage may be disabled. */
  }
  return defaults;
}
// Fixed pairs make random seeks and backward turns independent of decode order.
// A landscape member splits its pair into two individual turns.
export function pair(
  index: number,
  count: number,
  layout: Layout,
  width: number,
  height: number,
) {
  if (layout === "Single" || (layout === "Automatic" && width < height * 1.25))
    return [index];
  const offset = layout === "Double" ? 0 : 1;
  if (index < offset) return [index];
  const first = index - ((index - offset) % 2);
  return first + 1 < count ? [first, first + 1] : [first];
}
export function spread(
  pair: number[],
  index: number,
  solo: (page: number) => boolean,
) {
  return pair.some(solo) ? [index] : pair;
}
export function step(visible: number[], count: number, delta: number) {
  const edge = delta > 0 ? visible.at(-1)! : visible[0];
  return Math.max(0, Math.min(count - 1, edge + delta));
}
export type Size = { width: number; height: number };
export function geometry(sizes: Size[], view: Size, s: Settings) {
  const gap = sizes.length === 2 ? s.gap : 0;
  const w = Math.max(1, view.width - 2 * s.margin - gap),
    h = Math.max(1, view.height - 2 * s.margin);
  const height = Math.max(...sizes.map((p) => p.height));
  const width = sizes.reduce(
    (sum, p) => sum + (p.width / p.height) * height,
    0,
  );
  const scale =
    s.fit === "Width"
      ? w / width
      : s.fit === "Height"
        ? h / height
        : Math.min(w / width, h / height);
  const pages = sizes.map((p) => {
    const factor =
      s.fit === "Original"
        ? 1
        : s.fit === "Custom"
          ? s.zoom / 100
          : (height * scale) / p.height;
    return { width: p.width * factor, height: p.height * factor };
  });
  return {
    pages,
    gap,
    width: pages.reduce((n, p) => n + p.width, 0) + gap,
    height: Math.max(...pages.map((p) => p.height)),
  };
}
