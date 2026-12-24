import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { calibrate } from "./calibrate.js";
import type { Settings } from "./layout.js";
import type { Pages } from "./document.js";
import "./inspect.css";

// Sample the calibrated page at its rendered coordinates, including pan and RTL.
export function Magnifier({
  surface,
}: {
  surface: React.RefObject<HTMLDivElement | null>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const area = surface.current!,
      glass = ref.current!,
      ctx = glass.getContext("2d")!;
    let pointer = -1,
      frame = 0,
      x = 0,
      y = 0;
    function paint() {
      frame = 0;
      const size = glass.width,
        scale = (size / 208) * 2.5;
      ctx.fillStyle = "#101114";
      ctx.fillRect(0, 0, size, size);
      for (const canvas of area.querySelectorAll<HTMLCanvasElement>(
        ".sheet:last-child canvas",
      )) {
        const r = canvas.getBoundingClientRect();
        ctx.drawImage(
          canvas,
          size / 2 + (r.left - x) * scale,
          size / 2 + (r.top - y) * scale,
          r.width * scale,
          r.height * scale,
        );
      }
      glass.style.transform =
        "translate(" + (x - 104) + "px," + (y - 104) + "px)";
      glass.hidden = false;
    }
    function move(e: PointerEvent) {
      if (pointer !== e.pointerId) return;
      if (!(e.buttons & 2)) {
        stop();
        return;
      }
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function down(e: PointerEvent) {
      if (e.button !== 2 || !area.querySelector("canvas")) return;
      e.preventDefault();
      pointer = e.pointerId;
      area.setPointerCapture(pointer);
      area.classList.add("magnifying");
      move(e);
    }
    function stop() {
      if (pointer < 0) return;
      const id = pointer;
      pointer = -1;
      if (area.hasPointerCapture(id)) area.releasePointerCapture(id);
      cancelAnimationFrame(frame);
      frame = 0;
      glass.hidden = true;
      area.classList.remove("magnifying");
    }
    area.addEventListener("pointerdown", down);
    area.addEventListener("pointermove", move);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      area.addEventListener(name, stop);
    window.addEventListener("blur", stop);
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      area.removeEventListener("pointerdown", down);
      area.removeEventListener("pointermove", move);
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
        area.removeEventListener(name, stop);
      window.removeEventListener("blur", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [surface]);
  return (
    <canvas
      className="lens"
      hidden
      aria-hidden="true"
      ref={ref}
      width={416}
      height={416}
    />
  );
}

export function ReaderDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className="reader-dialog"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-heading">
        <h2>{title}</h2>
        <button aria-label="Close dialog" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

const batch = 12;
export function Overview({
  pages,
  current,
  settings,
  jump,
  close,
}: {
  pages: Pages;
  current: number;
  settings: Settings;
  jump: (n: number) => void;
  close: () => void;
}) {
  const [first, setFirst] = useState(
    Math.floor(Math.max(current, 0) / batch) * batch,
  );
  const end = Math.min(pages.count, first + batch);
  const grid = useRef<HTMLDivElement>(null);
  // At most a dozen small canvases. Serialize renders across rapid batch changes.
  const work = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    const node = grid.current!;
    node.scrollTop = 0;
    work.current = work.current.then(async () => {
      for (let i = first; active && i < end; i++) {
        const slot = node.children[i - first].firstElementChild!;
        try {
          const preview = await pages.render(i, 280);
          if (active) slot.replaceChildren(calibrate(preview, settings));
        } catch {
          if (active) slot.textContent = "Unavailable";
        }
      }
    });
    return () => {
      active = false;
    };
  }, [first, end, pages, settings]);
  return (
    <ReaderDialog title="Page overview" close={close}>
      <div className="batch">
        <button
          aria-label="Earlier pages"
          disabled={!first}
          onClick={() => setFirst(first - batch)}
        >
          <ChevronLeft />
        </button>
        <span aria-live="polite">
          {first + 1}–{end} of {pages.count}
        </span>
        {pages.count > batch * 2 && (
          <input
            aria-label="Thumbnail range"
            type="range"
            min={0}
            max={Math.ceil(pages.count / batch) - 1}
            value={first / batch}
            aria-valuetext={"Pages " + (first + 1) + " to " + end}
            onChange={(event) => setFirst(+event.target.value * batch)}
          />
        )}
        <button
          aria-label="Later pages"
          disabled={end === pages.count}
          onClick={() => setFirst(first + batch)}
        >
          <ChevronRight />
        </button>
      </div>
      <div ref={grid} className="overview" dir={settings.rtl ? "rtl" : "ltr"}>
        {Array.from({ length: end - first }, (_, k) => first + k).map((i) => (
          <button
            key={i}
            aria-label={"Go to page " + (i + 1)}
            aria-current={i === current ? "page" : undefined}
            onClick={() => jump(i)}
          >
            <span>…</span>
            {i + 1}
          </button>
        ))}
      </div>
    </ReaderDialog>
  );
}
