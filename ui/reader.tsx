import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft } from "lucide-react";
import type { Book } from "../shared.js";
import { openBook, readError, type Pages } from "./document.js";
import { gesture, move } from "./navigation.js";

// Keep one decode in flight. A newer target replaces queued turns immediately.
function stage(
  node: HTMLElement,
  pages: Pages,
  shown: (page: number) => void,
  failed: (message: string) => void,
) {
  let directionHint = 1;
  let active = true,
    busy = false,
    target = -1,
    current = -1;
  const cache = new Map<number, HTMLCanvasElement>();
  const broken = new Map<number, string>();
  function display(canvas: HTMLCanvasElement, index: number) {
    const old = node.lastElementChild;
    const direction = Math.sign(index - current);
    for (const animation of node.getAnimations({ subtree: true }))
      animation.cancel();
    node.replaceChildren(canvas);
    if (
      old &&
      old !== canvas &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      node.prepend(old);
      const timing = { duration: 180, easing: "cubic-bezier(.22,.68,.26,1)" };
      const from = (x: number) => ({
        transform: "translateX(" + x * 100 + "%)",
      });
      canvas.animate([from(direction), from(0)], timing);
      const leaving = old.animate([from(0), from(-direction)], timing);
      leaving.onfinish = () => {
        if (old !== node.lastElementChild) old.remove();
      };
    }
    current = index;
    shown(index);
  }
  async function pump() {
    if (!active) return;
    for (const key of cache.keys())
      if (Math.abs(key - target) > 1) cache.delete(key);
    if (target !== current && cache.has(target))
      display(cache.get(target)!, target);
    if (broken.has(target)) {
      failed(broken.get(target)!);
      return;
    }
    if (busy) return;
    const next = directionHint;
    const index = [target, target + next, target - next].find(
      (i) => i >= 0 && i < pages.count && !cache.has(i) && !broken.has(i),
    );
    if (index === undefined) return;
    busy = true;
    try {
      const edge = Math.min(
        3072,
        Math.max(
          1600,
          Math.ceil(Math.max(innerWidth, innerHeight) * devicePixelRatio),
        ),
      );
      const canvas = await pages.render(index, edge);
      if (active && Math.abs(index - target) <= 1) cache.set(index, canvas);
    } catch (reason) {
      broken.set(
        index,
        "Page " + (index + 1) + ": " + readError(reason) + " Try another page.",
      );
    } finally {
      busy = false;
      void pump();
    }
  }
  return {
    // Escape can arrive after the canvas changes but before React commits the counter.
    position: () => current,
    seek(index: number) {
      if (target !== index) directionHint = index > target ? 1 : -1;
      target = index;
      void pump();
    },
    close() {
      active = false;
      cache.clear();
      pages.close();
    },
  };
}
export function Reader({
  book,
  exit,
}: {
  book: Book;
  exit: (index: number) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const [target, seek] = useState(book.position);
  const [current, setCurrent] = useState(-1);
  const [controls, toggle] = useState(false);
  const [error, setError] = useState("");
  const [warning, warn] = useState(false);
  const player = useRef<ReturnType<typeof stage> | null>(null);
  const wheel = useRef(gesture());
  useEffect(() => {
    let alive = true;
    frame.current?.focus();
    openBook(book)
      .then((pages) => {
        if (!alive) {
          pages.close();
          return;
        }
        player.current = stage(
          surface.current!,
          pages,
          (index) => {
            setError("");
            setCurrent(index);

            void window.folio.save(book.id, index).catch(() => warn(true));
          },
          setError,
        );
        seek(Math.min(book.position, pages.count - 1));
        setCount(pages.count);
      })
      .catch((reason) => {
        if (alive) setError("Cannot open this book. " + readError(reason));
      });
    return () => {
      alive = false;
      player.current?.close();
    };
  }, [book]);
  useEffect(() => {
    if (count) {
      setError("");
      player.current?.seek(target);
    }
  }, [target, count]);
  function turn(key: string, shift = false) {
    if (count) seek((i) => move(i, count, key, shift));
  }
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        exit(player.current?.position() ?? current);
        return;
      }
      if (
        e.key === "Tab" ||
        (e.key === "Enter" && e.target === frame.current)
      ) {
        toggle(true);
        return;
      }
      if (
        (e.target !== frame.current && e.target !== document.body) ||
        !["Home", "End", "ArrowLeft", "ArrowRight", " "].includes(e.key)
      )
        return;
      e.preventDefault();
      turn(e.key, e.shiftKey);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });
  const visible = controls || !!error;
  return (
    <div
      ref={frame}
      className="reader"
      role="dialog"
      aria-label={book.name}
      tabIndex={-1}
    >
      <div
        className="surface"
        ref={surface}
        onClick={() => {
          frame.current?.focus();
          toggle(!controls);
        }}
        onWheel={(e) => {
          if (e.ctrlKey || !e.deltaY) return;
          const step = wheel.current(
            e.deltaY * (e.deltaMode ? 40 : 1),
            e.timeStamp,
          );
          if (step) turn(step > 0 ? "ArrowRight" : "ArrowLeft");
        }}
      />
      {error ? (
        <p role="alert">{error}</p>
      ) : current < 0 ? (
        <p role="status">Opening…</p>
      ) : null}
      <div className={"bars" + (visible ? " visible" : "")} inert={!visible}>
        <header>
          <button
            aria-label="Back to library"
            title="Back to library (Esc)"
            onClick={() => exit(player.current?.position() ?? current)}
          >
            <ArrowLeft size={19} />
          </button>
          <strong>{book.name}</strong>
          {warning && <small>Position not saved</small>}
        </header>
        {count > 0 && (
          <footer>
            <button
              aria-label="Previous page"
              disabled={target === 0}
              onClick={() => turn("ArrowLeft")}
            >
              <ChevronLeft />
            </button>
            <output>
              {current < 0 ? "–" : current + 1} / {count}
            </output>
            <input
              aria-label="Page"
              type="range"
              min="1"
              max={count}
              value={target + 1}
              onChange={(e) => seek(+e.target.value - 1)}
            />
            <small>{Math.round(((current + 1) * 100) / count)}%</small>
            <button
              aria-label="Next page"
              disabled={target === count - 1}
              onClick={() => turn("ArrowRight")}
            >
              <ChevronRight />
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
