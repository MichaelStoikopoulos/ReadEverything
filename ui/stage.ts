import { panelsFor, panelView, type Guide } from "./panels.js";
import { calibrate } from "./calibrate.js";
import { readError, type Pages } from "./document.js";
import {
  pair,
  spread,
  step,
  geometry,
  defaults,
  type Settings,
} from "./layout.js";

// Keep the displayed frame intact until every member of its replacement is ready.
export function stage(
  node: HTMLElement,
  pages: Pages,
  shown: (index: number, group: number[], panel: number, guide?: Guide) => void,
  failed: (message: string) => void,
) {
  let active = true,
    busy = false,
    target = -1,
    current = -1,
    hint = 1,
    dirty = true;
  let settings = defaults;
  let guided = false,
    panel = 0,
    total = 0;
  const cache = new Map<number, HTMLCanvasElement>(),
    broken = new Map<number, string>();
  const solo = new Set<number>();
  const pending: number[] = [];
  const slots = (i: number) =>
    pair(i, pages.count, settings.layout, node.clientWidth, node.clientHeight);
  const group = (i: number) => spread(slots(i), i, (p) => solo.has(p));
  const known = (i: number) => cache.has(i) || broken.has(i);
  // Keep the active spread intact. Reserve at most 96 MiB of RGBA pixels
  // for it and speculative neighbors, even on high DPI displays.
  const budget = 96 * 1024 * 1024;
  function paint(indices: number[]) {
    const previous = node.lastElementChild;
    const order = settings.rtl ? [...indices].reverse() : indices;
    const canvases = order.map((i) => cache.get(i)!);
    const guide = guided ? panelsFor(canvases[0], settings.rtl) : undefined;
    const panels = guide?.panels ?? [];
    total = panels.length;
    panel =
      panel < 0
        ? Math.max(0, total - 1)
        : Math.min(panel, Math.max(0, total - 1));
    if (total) canvases[0] = panelView(canvases[0], panels[panel]);
    const view = { width: node.clientWidth, height: node.clientHeight };
    const box = geometry(
      canvases.map((c) => ({
        width: Number(c.dataset.width),
        height: Number(c.dataset.height),
      })),
      view,
      settings,
    );
    const frame = document.createElement("div");
    frame.className = "sheet";
    const row = document.createElement("div");
    row.className = "paper";
    const spare = Math.max(0, view.width - box.width - 2 * settings.margin);
    const offset =
      settings.align === "Left"
        ? 0
        : settings.align === "Right"
          ? spare
          : spare / 2;
    Object.assign(row.style, {
      gap: box.gap + "px",
      padding: settings.margin + "px",
      marginLeft: offset + "px",
      minHeight: "100%",
    });
    const overlap = canvases.some((c) => previous?.contains(c));
    canvases.forEach((canvas, i) => {
      canvas.style.width = box.pages[i].width + "px";
      canvas.style.height = box.pages[i].height + "px";
      row.append(canvas);
    });
    frame.append(row);
    for (const a of node.getAnimations({ subtree: true })) a.cancel();
    node.replaceChildren(frame);
    const overflow = frame.scrollWidth - frame.clientWidth;
    frame.scrollLeft =
      settings.align === "Center"
        ? overflow / 2
        : settings.align === "Right"
          ? overflow
          : 0;
    node.classList.toggle(
      "pan",
      overflow > 0 || frame.scrollHeight > frame.clientHeight,
    );
    if (
      previous &&
      current !== target &&
      !overlap &&
      settings.animate &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      node.prepend(previous);
      const d = Math.sign(target - current) * (settings.rtl ? -1 : 1);
      // Keep the old page opaque under the incoming one to avoid a dip to black.
      const timing = {
        duration: Math.round(320 / settings.turnSpeed),
        easing: "ease-in-out",
      };
      const at = (x: number) => ({ transform: "translateX(" + x * 16 + "px)" });
      const incoming = frame.animate(
        [
          { ...at(d), opacity: 0 },
          { ...at(0), opacity: 1 },
        ],
        timing,
      );
      previous.animate([at(0), at(-d)], timing);
      incoming.onfinish = () => previous.remove();
    }
    current = target;
    dirty = false;
    shown(current, indices, panel, guide);
  }
  async function decode(index: number, edge: number) {
    busy = true;
    try {
      const source = await pages.render(index, edge);
      if (!active) return;
      const canvas = calibrate(source, settings);
      if (active) {
        canvas.dataset.index = String(index);
        if (Number(canvas.dataset.width) > Number(canvas.dataset.height))
          solo.add(index);
        cache.set(index, canvas);
      }
    } catch (e) {
      solo.add(index);
      broken.set(
        index,
        "Page " + (index + 1) + ": " + readError(e) + " Try another page.",
      );
    } finally {
      busy = false;
      pump();
    }
  }
  function pump() {
    if (!active || target < 0) return;
    // Resolve any unknown pair before stepping across it. Coalesce queued turns.
    while (pending.length) {
      const indices = group(target);
      if (indices.length === 2 && !indices.every(known)) break;
      if (guided && dirty) break;
      const delta = pending.shift()!;
      if (
        guided &&
        !broken.has(target) &&
        panel + delta >= 0 &&
        panel + delta < total
      ) {
        panel += delta;
        dirty = true;
        break;
      }
      const next = step(indices, pages.count, delta);
      if (!indices.includes(next)) {
        panel = guided && delta < 0 ? -1 : 0;
        target = next;
        dirty = true;
      }
    }
    const indices = group(target);
    const neighbors = [indices.at(-1)! + 1, indices[0] - 1];
    if (hint < 0) neighbors.reverse();
    if (settings.layout === "Single") neighbors.push(target + 2 * hint);
    const wanted = [
      ...new Set([
        target,
        ...indices,
        ...neighbors.filter((i) => i >= 0 && i < pages.count).flatMap(slots),
      ]),
    ];
    const edge = Math.min(
      3072,
      Math.max(
        1800,
        Math.ceil(Math.max(innerWidth, innerHeight) * devicePixelRatio),
      ),
    );
    let remaining = budget;
    for (const [slot, index] of wanted.entries()) {
      const canvas = cache.get(index);
      if (broken.has(index)) continue;
      const bytes = canvas ? canvas.width * canvas.height * 4 : edge * edge * 4;
      if (!indices.includes(index) && bytes > remaining) {
        wanted.length = slot;
        break;
      }
      remaining -= bytes;
    }
    for (const i of cache.keys()) if (!wanted.includes(i)) cache.delete(i);
    if (dirty && indices.every(known)) {
      if (broken.has(target)) {
        failed(broken.get(target)!);
        dirty = false;
      } else paint(indices);
      if (guided && pending.length) {
        requestAnimationFrame(pump);
        return;
      }
    }
    const next = wanted.find((i) => !known(i));
    if (next === undefined || busy) return;
    void decode(next, edge);
  }
  function resize() {
    dirty = true;
    pump();
  }
  window.addEventListener("resize", resize);
  return {
    position: () => current,
    // A seek can be in flight while the old last page is still on screen.
    settledAt: (index: number) =>
      current === index && target === index && !dirty && !pending.length,
    configure(input: Settings, guide = false) {
      const modeChanged = guided !== guide;
      guided = guide;
      const s: Settings = guided
        ? {
            ...input,
            layout: "Single",
            fit: "Whole page",
            align: "Center",
            margin: 0,
          }
        : input;
      if (
        modeChanged ||
        settings.rotation !== s.rotation ||
        settings.crop !== s.crop ||
        settings.rtl !== s.rtl
      )
        panel = 0;
      const redraw =
        modeChanged ||
        (Object.keys(defaults) as (keyof Settings)[]).some(
          (key) =>
            key !== "turnSpeed" &&
            key !== "animate" &&
            s[key] !== settings[key],
        );
      if (settings.rotation !== s.rotation || settings.crop !== s.crop) {
        cache.clear();
        solo.clear();
        for (const i of broken.keys()) solo.add(i);
      }
      settings = s;
      if (redraw) resize();
      else if (!s.animate) {
        for (const animation of node.getAnimations({ subtree: true }))
          animation.finish();
      }
    },
    focusPanel(index: number) {
      if (!guided || target !== current || dirty || index < 0 || index >= total)
        return;
      pending.length = 0;
      panel = index;
      dirty = true;
      pump();
    },
    seek(i: number) {
      pending.length = 0;
      panel = 0;
      hint = i >= target ? 1 : -1;
      target = i;
      dirty = true;
      pump();
    },
    turn(delta: number) {
      if (target < 0) return;
      hint = delta;
      pending.push(delta);
      pump();
    },
    close() {
      active = false;
      window.removeEventListener("resize", resize);
      cache.clear();
      pages.close();
    },
  };
}
