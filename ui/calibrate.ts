import type { Settings } from "./layout.js";

// Sample a small copy to bound scanning work even on very large pages.
// Keep a small buffer and never remove more than one fifth from any edge.
function bounds(source: HTMLCanvasElement) {
  const sample = document.createElement("canvas");
  const scale = Math.min(1, 480 / Math.max(source.width, source.height));
  const w = (sample.width = Math.max(1, Math.round(source.width * scale)));
  const h = (sample.height = Math.max(1, Math.round(source.height * scale)));
  const ctx = sample.getContext("2d")!;
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let left = w,
    top = h,
    right = 0,
    bottom = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (
        data[i + 3] < 16 ||
        Math.min(data[i], data[i + 1], data[i + 2]) >= 244
      )
        continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  if (left >= right || top >= bottom)
    return [0, 0, source.width, source.height];
  const trim = (n: number, size: number, full: number) =>
    Math.floor((Math.max(0, Math.min(size / 5, n - 2)) * full) / size);
  const x = trim(left, w, source.width),
    y = trim(top, h, source.height);
  return [
    x,
    y,
    source.width - x - trim(w - right, w, source.width),
    source.height - y - trim(h - bottom, h, source.height),
  ];
}
export function calibrate(source: HTMLCanvasElement, s: Settings) {
  if (!s.rotation && !s.crop) return source;
  const [x, y, w, h] = s.crop
    ? bounds(source)
    : [0, 0, source.width, source.height];
  const swap = s.rotation % 180 !== 0;
  const canvas = document.createElement("canvas");
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;
  const width = (Number(source.dataset.width) * w) / source.width,
    height = (Number(source.dataset.height) * h) / source.height;
  canvas.dataset.width = String(swap ? height : width);
  canvas.dataset.height = String(swap ? width : height);
  const ctx = canvas.getContext("2d")!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((s.rotation * Math.PI) / 180);
  ctx.drawImage(source, x, y, w, h, -w / 2, -h / 2, w, h);
  return canvas;
}
