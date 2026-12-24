import { Timeline } from "./timeline.js";
import { profiles, type Profile } from "./profiles.js";
import { useEffect, useRef, useState } from "react";
import type { Pages } from "./document.js";
import { defaults, type Settings } from "./layout.js";

export function Options({
  profile,
  selectProfile,
  s,
  change,
  custom,
  scope,
  marks,
  jump,
}: {
  s: Settings;
  profile: Profile;
  selectProfile: (value: Profile) => void;
  custom: boolean;
  scope: (value: boolean) => void;
  marks: number[];
  jump: (page: number) => void;
  change: (s: Settings) => void;
}) {
  return (
    <section className="options" aria-label="Reading settings">
      <label>
        Reading profile
        <select
          aria-label="Reading profile"
          disabled={custom}
          value={profile}
          onChange={(e) => selectProfile(e.target.value as Profile)}
        >
          {profiles.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <small className="profile-info">
        {custom
          ? "Turn off Only this book to switch profiles."
          : "Shared settings. Profile choice is saved for comics or PDFs in this folder."}
      </small>
      <small className="profile-info">
        Hold the right mouse button over the page to magnify.
      </small>
      <label>
        Layout
        <select
          aria-label="Layout"
          value={s.layout}
          onChange={(e) =>
            change({ ...s, layout: e.target.value as Settings["layout"] })
          }
        >
          {["Single", "Double", "Separate cover", "Automatic"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Fit
        <select
          aria-label="Fit"
          value={s.fit}
          onChange={(e) =>
            change({ ...s, fit: e.target.value as Settings["fit"] })
          }
        >
          {["Whole page", "Height", "Width", "Original", "Custom"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Zoom
        <input
          type="range"
          min="25"
          max="400"
          step="5"
          value={s.zoom}
          onChange={(e) =>
            change({ ...s, fit: "Custom", zoom: +e.target.value })
          }
        />
        <span>{s.zoom}%</span>
      </label>
      <label>
        Rotation
        <select
          value={s.rotation}
          aria-label="Rotation"
          onChange={(e) => change({ ...s, rotation: +e.target.value })}
        >
          {[0, 90, 180, 270].map((n) => (
            <option key={n} value={n}>
              {n}°
            </option>
          ))}
        </select>
      </label>
      <label>
        Alignment
        <select
          value={s.align}
          onChange={(e) =>
            change({ ...s, align: e.target.value as Settings["align"] })
          }
        >
          {["Left", "Center", "Right"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {(["margin", "gap"] as const).map((key) => (
        <label key={key}>
          {key === "gap" ? "Page gap" : "Margins"}
          <input
            type="range"
            min="0"
            max={key === "gap" ? 64 : 80}
            value={s[key]}
            onChange={(e) => change({ ...s, [key]: +e.target.value })}
          />
          <span>{s[key]} px</span>
        </label>
      ))}
      <label className="motion-toggle">
        Trim white edges
        <input
          type="checkbox"
          role="switch"
          checked={s.crop}
          onChange={(e) => change({ ...s, crop: e.target.checked })}
        />
      </label>
      <label className="motion-toggle">
        Only this book
        <input
          type="checkbox"
          role="switch"
          checked={custom}
          onChange={(e) => scope(e.target.checked)}
        />
      </label>
      <label className="motion-toggle">
        Animate turns
        <input
          type="checkbox"
          role="switch"
          checked={s.animate}
          onChange={(e) => change({ ...s, animate: e.target.checked })}
        />
      </label>
      <label className="turn-speed">
        Page turn speed
        <span>{s.turnSpeed.toFixed(1)}×</span>
        <input
          aria-label="Page turn speed"
          type="range"
          min="0.5"
          max="2"
          step="0.1"
          aria-valuetext={s.turnSpeed.toFixed(1) + " times normal speed"}
          disabled={!s.animate}
          value={s.turnSpeed}
          onChange={(e) => change({ ...s, turnSpeed: +e.target.value })}
        />
        <small>Slower</small>
        <small>Faster</small>
      </label>
      <small className="motion-note">
        System reduced motion is on. Turns are instant.
      </small>
      {marks.length > 0 && (
        <label>
          Bookmarks
          <select
            aria-label="Bookmarks"
            value=""
            onChange={(e) => jump(Number(e.target.value))}
          >
            <option value="" disabled>
              Go to page…
            </option>
            {marks.map((n) => (
              <option key={n} value={n}>
                Page {n + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      <button onClick={() => change({ ...defaults, rtl: profile === "Manga" })}>
        Reset reading settings
      </button>
    </section>
  );
}

export function Progress({
  marks,
  jump,
  pages,
  index,
  seek,
}: {
  marks: number[];
  jump: (page: number) => void;
  pages: Pages;
  index: number;
  seek: (i: number) => void;
}) {
  const [hover, preview] = useState<number | null>(null);
  const [drag, scrub] = useState<number | null>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const at = drag ?? hover;
  useEffect(() => {
    const node = thumb.current;
    if (!node || at === null) return;
    node.replaceChildren();
    let live = true;
    async function render() {
      if (!live || at === null || !node) return;
      if (busy.current) {
        timer = setTimeout(render, 60);
        return;
      }
      busy.current = true;
      try {
        const canvas = await pages.render(at, 240);
        if (live) node.replaceChildren(canvas);
      } catch {
        if (live) node.textContent = "Unavailable";
      } finally {
        busy.current = false;
      }
    }
    let timer = setTimeout(render, 80);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [at, pages]);
  return (
    <Timeline
      marks={marks}
      count={pages.count}
      label={(n) => "Page " + (n + 1)}
      jump={jump}
    >
      {at !== null && (
        <div
          className="preview"
          style={{
            left:
              "clamp(0px," +
              (100 * at) / Math.max(1, pages.count - 1) +
              "%,100%)",
          }}
        >
          <span ref={thumb} />
          Page {at + 1}
        </div>
      )}
      <input
        aria-label="Page"
        type="range"
        min={1}
        max={pages.count}
        value={(drag ?? index) + 1}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          preview(
            Math.round(
              Math.min(
                1,
                Math.max(
                  0,
                  (e.clientX - box.left - 8) / Math.max(1, box.width - 16),
                ),
              ) *
                (pages.count - 1),
            ),
          );
        }}
        onPointerLeave={() => preview(null)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          scrub(index);
        }}
        onPointerCancel={() => {
          scrub(null);
          preview(null);
        }}
        onPointerUp={(e) => {
          seek(+e.currentTarget.value - 1);
          scrub(null);
          preview(null);
        }}
        onChange={(e) => {
          const i = +e.target.value - 1;
          if (drag !== null) scrub(i);
          else seek(i);
        }}
      />
    </Timeline>
  );
}
