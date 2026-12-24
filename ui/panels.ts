// Recursive cuts through light gutters. Coordinates are normalized so a
// small analysis image can guide a crop of the full rendered page.
type Rect = { x: number; y: number; w: number; h: number };
export function detectPanels(
  ink: Uint8Array,
  width: number,
  height: number,
  rtl: boolean,
) {
  const result: Rect[] = [];
  function visit(r: Rect, depth: number) {
    // Try horizontal cuts first, then columns within each tier.
    for (const horizontal of [true, false]) {
      const size = horizontal ? r.h : r.w;
      const span = horizontal ? r.w : r.h;
      const minimum = Math.ceil((horizontal ? height : width) * 0.14);
      if (depth >= 6 || size < 2 * minimum) continue;
      const density = new Float32Array(size);
      for (let i = 0; i < size; i++) {
        let count = 0;
        for (let j = 0; j < span; j++) {
          const x = r.x + (horizontal ? j : i),
            y = r.y + (horizontal ? i : j);
          count += ink[y * width + x];
        }
        density[i] = count / span;
      }
      let best = 0,
        cut = 0;
      for (let i = 0; i < size;) {
        if (density[i] > 0.018) {
          i++;
          continue;
        }
        const start = i;
        while (i < size && density[i] <= 0.018) i++;
        const gap = i - start;
        if (
          start < minimum ||
          size - i < minimum ||
          gap < Math.max(2, Math.round(minimum / 24))
        )
          continue;
        // Reject whitespace between lines of text and blank outer margins.
        const edge = (from: number, dir: number) => {
          let peak = 0;
          for (let d = 0; d < Math.min(6, minimum); d++)
            peak = Math.max(peak, density[from + dir * d]);
          return peak;
        };
        if (Math.min(edge(start - 1, -1), edge(i, 1)) < 0.55) continue;
        if (gap > best) {
          best = gap;
          cut = start + Math.floor(gap / 2);
        }
      }
      if (!cut) continue;
      const a = horizontal ? { ...r, h: cut } : { ...r, w: cut };
      const b = horizontal
        ? { ...r, y: r.y + cut, h: r.h - cut }
        : { ...r, x: r.x + cut, w: r.w - cut };
      const reverse = !horizontal && rtl;
      visit(reverse ? b : a, depth + 1);
      visit(reverse ? a : b, depth + 1);
      return;
    }
    result.push({
      x: r.x / width,
      y: r.y / height,
      w: r.w / width,
      h: r.h / height,
    });
  }
  visit({ x: 0, y: 0, w: width, h: height }, 0);
  return result.length > 1 && result.length <= 16 ? result : [];
}

export type Guide = { rtl: boolean; panels: Rect[]; sample: HTMLCanvasElement };
const analysis = new WeakMap<HTMLCanvasElement, Guide>();
export function panelsFor(source: HTMLCanvasElement, rtl: boolean) {
  const saved = analysis.get(source);
  if (saved?.rtl === rtl) return saved;
  const sample = document.createElement("canvas");
  const scale = Math.min(1, 420 / Math.max(source.width, source.height));
  const w = (sample.width = Math.max(1, Math.round(source.width * scale)));
  const h = (sample.height = Math.max(1, Math.round(source.height * scale)));
  const ctx = sample.getContext("2d")!;
  ctx.drawImage(source, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < ink.length; i++) {
    const j = i * 4;
    if (
      pixels[j + 3] > 32 &&
      Math.min(pixels[j], pixels[j + 1], pixels[j + 2]) < 228
    )
      ink[i] = 1;
  }
  let panels = detectPanels(ink, w, h, rtl);
  // A black gutter needs a continuous dark band and lighter edges on both
  // sides. Try this polarity only if no light separations were found.
  if (!panels.length) {
    for (let i = 0; i < ink.length; i++) {
      const j = i * 4;
      ink[i] =
        pixels[j + 3] > 224 &&
        Math.max(pixels[j], pixels[j + 1], pixels[j + 2]) <= 24
          ? 0
          : 1;
    }
    panels = detectPanels(ink, w, h, rtl);
  }
  const guide = { rtl, panels, sample };
  analysis.set(source, guide);
  return guide;
}

export function panelView(source: HTMLCanvasElement, r: Rect) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = Math.max(1, Math.round(r.w * source.width)));
  const h = (canvas.height = Math.max(1, Math.round(r.h * source.height)));
  canvas.dataset.index = source.dataset.index;
  canvas.dataset.width = String(w);
  canvas.dataset.height = String(h);
  canvas
    .getContext("2d")!
    .drawImage(
      source,
      Math.round(r.x * source.width),
      Math.round(r.y * source.height),
      w,
      h,
      0,
      0,
      w,
      h,
    );
  return canvas;
}
