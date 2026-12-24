import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Item } from "./shelf.js";

// Equal height rows with two extra rows on each side for cover preloading.
export function Grid({
  items,
  size,
  render,
}: {
  items: Item[];
  size: number;
  render: (item: Item) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [window, setWindow] = useState({
    start: 0,
    end: 60,
    top: 0,
    bottom: 0,
  });
  useLayoutEffect(() => {
    const grid = ref.current!,
      shelf = grid.parentElement!;
    let last = "";
    function measure() {
      const width = grid.clientWidth;
      const columns = Math.max(1, Math.floor((width + 24) / (size + 24)));
      const height = ((width + 24) / columns - 24) / 0.7 + 84;
      const y =
        shelf.getBoundingClientRect().top - grid.getBoundingClientRect().top;
      const rows = Math.ceil(items.length / columns);
      const start = Math.min(
        Math.max(0, rows - 1),
        Math.max(0, Math.floor(y / height) - 2),
      );
      const end = Math.min(
        rows,
        Math.max(start + 1, Math.ceil((y + shelf.clientHeight) / height) + 2),
      );
      const key = [start, end, columns, height, rows].join(":");
      if (last === key) return;
      last = key;
      setWindow({
        start: start * columns,
        end: end * columns,
        top: start * height,
        bottom: (rows - end) * height,
      });
    }
    if (items.length <= 80) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(shelf);
    shelf.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      shelf.removeEventListener("scroll", measure);
    };
  }, [items.length, size]);
  const large = items.length > 80;
  return (
    <section
      className="grid"
      ref={ref}
      style={{
        gridTemplateColumns: "repeat(auto-fill,minmax(" + size + "px,1fr))",
        paddingTop: large ? window.top : 0,
        paddingBottom: large ? window.bottom : 0,
      }}
    >
      {(large ? items.slice(window.start, window.end) : items).map(render)}
    </section>
  );
}
