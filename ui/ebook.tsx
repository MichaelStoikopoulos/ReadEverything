import { Timeline } from "./timeline.js";
import { bookTitle } from "./title.js";
import { useEffect, useLayoutEffect, useRef, useState, memo } from "react";
import {
  ArrowLeft,
  Heart,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Maximize,
} from "lucide-react";
import { publication, type Publication, type Block } from "./epub.js";
import { gesture } from "./navigation.js";
import { loadPrefs, hotkey } from "./preferences.js";
import { readError } from "./document.js";
import type { Book, Change, Reading } from "../shared.js";

function Illustration({ id, block }: { id: string; block: Block }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const node = ref.current!;
    let url = "",
      revision = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const token = ++revision;
        if (url) URL.revokeObjectURL(url);
        node.removeAttribute("src");
        if (entry.isIntersecting)
          void window.folio
            .page(id, block.image!)
            .then((bytes) => {
              if (token !== revision) return;
              node.src = url = URL.createObjectURL(
                new Blob([new Uint8Array(bytes)]),
              );
            })
            .catch(() => {
              node.alt = "Image unavailable";
            });
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => {
      revision++;
      observer.disconnect();
      URL.revokeObjectURL(url);
    };
  }, [id, block]);
  return <img ref={ref} alt={block.text} />;
}
const Text = memo(function Text({ pub, id }: { pub: Publication; id: string }) {
  return (
    <>
      {pub.blocks.map((b) =>
        b.image !== undefined ? (
          <Illustration key={b.offset} id={id} block={b} />
        ) : b.heading ? (
          <h2 key={b.offset}>{b.text}</h2>
        ) : (
          <p key={b.offset}>{b.text}</p>
        ),
      )}
    </>
  );
});

// Address text by character offset, independently of page size, font and mode.
function locate(node: HTMLElement, pub: Publication, offset: number) {
  let lo = 0,
    hi = pub.blocks.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (pub.blocks[mid].offset > offset) hi = mid;
    else lo = mid;
  }
  const block = pub.blocks[lo],
    el = node.children[lo];
  if (block.image !== undefined) return el.getBoundingClientRect();
  const range = document.createRange(),
    i = offset - block.offset;
  range.setStart(el.firstChild!, i);
  range.setEnd(el.firstChild!, i + 1);
  return range.getBoundingClientRect();
}
export function Ebook({
  book,
  exit,
  update,
}: {
  book: Book;
  exit: (i: number) => void;
  update: (id: string, c: Change) => Promise<Reading>;
}) {
  const [pub, setPub] = useState<Publication>();
  const [data, setData] = useState<Reading>(book);
  const [error, fail] = useState("");
  const [menu, setMenu] = useState(false),
    [bars, toggle] = useState(false);
  const own = "text." + book.id;
  const [custom, scope] = useState(() => !!localStorage.getItem(own));
  const [s, set] = useState(() => ({
    ...loadPrefs(),
    ...JSON.parse(localStorage.getItem(own) ?? "{}"),
  }));
  const pos = useRef(book.position);
  const frame = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null);
  const [progress, report] = useState({
    page: 1,
    count: 1,
    offset: pos.current,
  });
  const gate = useRef(gesture());
  const moving = useRef(0);
  function edit(action: Change) {
    void update(book.id, action)
      .then(setData)
      .catch(() => fail("Could not save reading data"));
  }
  useEffect(() => {
    const controller = new AbortController();
    frame.current?.focus();
    void (async () => {
      const source = await window.folio.open(book.id);
      if (!("members" in source) || !source.members)
        throw Error("Invalid EPUB");
      const reader = await publication(book, source.members, controller.signal);
      setPub(await reader.load());
    })().catch((e) => {
      if (!controller.signal.aborted) fail(readError(e));
    });
    return () => controller.abort();
  }, [book]);
  function save(offset: number) {
    if (!pub) return;
    const node = content.current!;
    pos.current = offset;
    const count = Math.max(1, Math.round(node.scrollWidth / node.clientWidth));
    report({
      page: 1 + Math.round(node.scrollLeft / node.clientWidth),
      count,
      offset,
    });
    edit({ kind: "position", page: offset, total: pub.length });
  }
  function seek(value: number) {
    if (!pub) return;
    const offset = Math.max(0, Math.min(value, pub.length - 1));
    const node = content.current!,
      box = node.getBoundingClientRect(),
      at = locate(node, pub, offset);
    if (s.continuous) {
      node.scrollTo(0, node.scrollTop + at.top - box.top);
      moving.current = node.scrollTop;
    } else {
      const x = node.scrollLeft + at.left - box.left;
      node.scrollTo(
        Math.floor((x + 1) / node.clientWidth) * node.clientWidth,
        0,
      );
    }
    save(offset);
  }
  function visible() {
    const node = content.current!;
    if (!pub) return;
    const box = node.getBoundingClientRect();
    let lo = 0,
      hi = pub.length - 1;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const rect = locate(node, pub, mid);
      if (
        s.continuous ? rect.bottom <= box.top + 1 : rect.right <= box.left + 1
      )
        lo = mid + 1;
      else hi = mid;
    }
    const atEnd = s.continuous
      ? node.scrollTop > 0 &&
        node.scrollTop + node.clientHeight >= node.scrollHeight - 1
      : node.scrollLeft > 0 &&
        node.scrollLeft + node.clientWidth >= node.scrollWidth - 1;
    if (s.continuous) moving.current = node.scrollTop;
    save(atEnd ? pub.length - 1 : lo);
  }
  function turn(d: number) {
    const node = content.current!;
    if (!pub) return;
    if (s.continuous) node.scrollBy(0, d * (node.clientHeight - 32));
    else {
      node.scrollBy(d * node.clientWidth, 0);
      visible();
    }
  }
  useLayoutEffect(() => {
    if (!pub) return;
    const node = content.current!;
    const observer = new ResizeObserver(() => seek(pos.current));
    observer.observe(node);
    seek(pos.current);
    return () => observer.disconnect();
  }, [pub, s]);
  useEffect(() => {
    const { font, spacing, family, continuous } = s;
    const values = { font, spacing, family, continuous };
    if (custom) localStorage.setItem(own, JSON.stringify(values));
    else {
      localStorage.removeItem(own);
      localStorage.setItem(
        "preferences",
        JSON.stringify({ ...loadPrefs(), ...values }),
      );
    }
  }, [s, custom, own]);
  useEffect(() => {
    const node = content.current;
    if (!node || !s.continuous || !pub) return;
    let timer: ReturnType<typeof setTimeout>;
    function scroll() {
      clearTimeout(timer);
      if (node!.scrollTop === moving.current) return;
      moving.current = -1;
      timer = setTimeout(visible, 120);
    }
    node.addEventListener("scroll", scroll);
    return () => {
      clearTimeout(timer);
      node.removeEventListener("scroll", scroll);
    };
  }, [pub, s]);
  function leave() {
    if (pub && s.continuous && content.current?.scrollTop !== moving.current)
      visible();
    if (document.fullscreenElement) void document.exitFullscreen();
    exit(pub ? pos.current : -1);
  }
  function expand() {
    void (
      document.fullscreenElement
        ? document.exitFullscreen()
        : frame.current!.requestFullscreen()
    ).catch(() => fail("Fullscreen unavailable"));
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const key = hotkey(e.key, s);
      if (key === "Escape") {
        if (document.fullscreenElement) expand();
        else if (menu) {
          setMenu(false);
          frame.current?.focus();
        } else leave();
        return;
      }
      if (key === "F11") {
        e.preventDefault();
        expand();
        return;
      }
      if (key === "Tab") toggle(true);
      if (e.target !== frame.current && e.target !== document.body) return;
      switch (key) {
        case "Library":
          leave();
          break;
        case "Enter":
          toggle(true);
          break;
        case "ArrowRight":
        case "Next":
          turn(1);
          break;
        case "ArrowLeft":
        case "Previous":
          turn(-1);
          break;
        case " ":
          turn(e.shiftKey ? -1 : 1);
          break;
        case "Home":
          seek(0);
          break;
        case "End":
          if (pub) seek(pub.length - 1);
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  const shown = bars || !!error;
  const percent = Math.round(
    (100 * (progress.offset + 1)) / (pub?.length ?? 1),
  );
  return (
    <div
      className="reader ebook"
      ref={frame}
      role="dialog"
      aria-label={bookTitle(book).label}
      tabIndex={-1}
      style={{
        backgroundColor:
          "rgb(" + [s.brightness, s.brightness, s.brightness].join(",") + ")",
      }}
    >
      <div
        ref={content}
        className={"prose" + (s.continuous ? " continuous" : "")}
        style={{
          fontSize: s.font,
          fontFamily: s.family,
          lineHeight: s.spacing,
        }}
        onClick={() => {
          frame.current?.focus();
          if (menu) setMenu(false);
          else toggle(!bars);
        }}
        onWheel={(e) => {
          if (!s.continuous && e.deltaY) {
            const d = gate.current(
              (e.deltaY * (e.deltaMode ? 40 : 1) * s.sensitivity) / 100,
              e.timeStamp,
            );
            if (d) turn(d);
          }
        }}
      >
        {pub && <Text pub={pub} id={book.id} />}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !pub ? (
        <p role="status">Opening EPUB…</p>
      ) : null}
      <div className={"bars" + (shown ? " visible" : "")} inert={!shown}>
        <header>
          <button aria-label="Back to library" onClick={leave}>
            <ArrowLeft />
          </button>
          <strong>{bookTitle(book).label}</strong>
          <button
            aria-label="Favorite"
            aria-pressed={data.favorite}
            onClick={() => edit({ kind: "favorite" })}
          >
            <Heart />
          </button>
          <button
            disabled={!pub}
            title={
              data.marks.includes(progress.offset)
                ? "Remove bookmark"
                : "Bookmark page"
            }
            aria-label="Bookmark page"
            aria-pressed={data.marks.includes(progress.offset)}
            onClick={() => edit({ kind: "bookmark", page: pos.current })}
          >
            <Bookmark
              fill={
                data.marks.includes(progress.offset) ? "currentColor" : "none"
              }
            />
          </button>
          <button
            aria-label="Reading settings"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <SlidersHorizontal />
          </button>
          <button aria-label="Toggle fullscreen" onClick={expand}>
            <Maximize />
          </button>
        </header>
        {menu && (
          <section className="options">
            <label className="motion-toggle">
              Only this book
              <input
                type="checkbox"
                checked={custom}
                onChange={(e) => {
                  scope(e.target.checked);
                  if (!e.target.checked) set(loadPrefs());
                }}
              />
            </label>
            <label>
              Reading mode
              <select
                aria-label="Reading mode"
                value={s.continuous ? "Continuous" : "Pages"}
                onChange={(e) =>
                  set({ ...s, continuous: e.target.value === "Continuous" })
                }
              >
                <option>Pages</option>
                <option>Continuous</option>
              </select>
            </label>
            <label>
              Typeface
              <select
                aria-label="Typeface"
                value={s.family}
                onChange={(e) => set({ ...s, family: e.target.value })}
              >
                <option>Georgia</option>
                <option>system-ui</option>
                <option>serif</option>
                <option>monospace</option>
              </select>
            </label>
            <label>
              Text size
              <input
                aria-label="Text size"
                type="range"
                min="14"
                max="36"
                value={s.font}
                onChange={(e) => set({ ...s, font: +e.target.value })}
              />
              <span>{s.font} px</span>
            </label>
            <label>
              Line spacing
              <input
                aria-label="Line spacing"
                type="range"
                min="1.2"
                step="0.1"
                max="2.2"
                value={s.spacing}
                onChange={(e) => set({ ...s, spacing: +e.target.value })}
              />
              <span>{s.spacing}</span>
            </label>
            {pub && (
              <label>
                Chapter
                <select
                  aria-label="Chapter"
                  value=""
                  onChange={(e) => seek(+e.target.value)}
                >
                  <option value="" disabled>
                    Go to…
                  </option>
                  {pub.chapters.map((c) => (
                    <option key={c.offset} value={c.offset}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {data.marks.length > 0 && (
              <label>
                Bookmarks
                <select
                  aria-label="Bookmarks"
                  value=""
                  onChange={(e) => seek(+e.target.value)}
                >
                  <option value="" disabled>
                    Go to…
                  </option>
                  {data.marks.map((n) => (
                    <option key={n} value={n}>
                      {Math.round((100 * (n + 1)) / data.total)}%
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
        )}
        {pub && (
          <footer>
            <button aria-label="Previous page" onClick={() => turn(-1)}>
              <ChevronLeft />
            </button>
            <output>
              {s.continuous ? "Scroll" : progress.page + " / " + progress.count}
            </output>
            <Timeline
              count={pub.length}
              marks={data.marks}
              label={(n) => Math.round((100 * (n + 1)) / pub.length) + "%"}
              jump={(n) => {
                seek(n);
                setMenu(false);
                frame.current?.focus();
              }}
            >
              <input
                aria-label="Book position"
                type="range"
                min={0}
                max={pub.length - 1}
                value={progress.offset}
                onChange={(e) => seek(+e.target.value)}
              />
            </Timeline>
            <small>{percent}%</small>
            <button aria-label="Next page" onClick={() => turn(1)}>
              <ChevronRight />
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
