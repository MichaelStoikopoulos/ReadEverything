import { PanelMap } from "./PanelMap.js";
import type { Guide } from "./panels.js";
import type { Continuation } from "./shelf.js";
import { profileSettings, selectedProfile, settingsKey } from "./profiles.js";
import { Magnifier, Overview, ReaderDialog } from "./inspect.js";
import { bookTitle } from "./title.js";
import { loadPrefs, hotkey } from "./preferences.js";
import { useEffect, useRef, useState } from "react";
import {
  Grid2X2,
  PanelsTopLeft,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  SlidersHorizontal,
  BookOpen,
  ArrowLeftRight,
  Heart,
  Bookmark,
} from "lucide-react";
import type { Book, Reading, Change } from "../shared.js";
import { openBook, readError, type Pages } from "./document.js";
import { gesture } from "./navigation.js";
import { preferences } from "./layout.js";
import { stage } from "./stage.js";
import { Options, Progress } from "./controls.js";

export function Reader({
  book,
  folderId,
  paths,
  advance,
  exit,
  update,
}: {
  book: Book;
  folderId?: string;
  paths: { options: Continuation[]; automatic?: Continuation };
  advance: (next: Continuation) => void;
  update: (id: string, change: Change) => Promise<Reading>;
  exit: (index: number) => void;
}) {
  const [reading, metadata] = useState<Reading>(book);
  const lastEdit = useRef(0);
  function edit(value: Change) {
    const revision = ++lastEdit.current;
    void update(book.id, value)
      .then((data) => {
        if (revision === lastEdit.current) metadata(data);
      })
      .catch(() => warn("Could not save reading data"));
  }
  const frame = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null);
  const player = useRef<ReturnType<typeof stage> | null>(null);
  const [pages, setPages] = useState<Pages>();
  const [current, show] = useState(-1),
    [group, setGroup] = useState<number[]>([]);
  const [guided, guide] = useState(false);
  const [panel, setPanel] = useState<{
    index: number;
    total: number;
    map?: Guide;
  }>({ index: 0, total: 0 });
  const [finished, finish] = useState(false);
  const [overview, browse] = useState(false);
  const [controls, toggle] = useState(false),
    [menu, options] = useState(false),
    [full, fullscreen] = useState(false);
  const [error, fail] = useState(""),
    [warning, warn] = useState("");
  const own = "reader." + book.id;
  const [prefs] = useState(() => loadPrefs());
  const [custom, scope] = useState(() => !!localStorage.getItem(own));
  const profileKey =
    "profile.choice." +
    (folderId ?? book.id) +
    (book.format === "pdf" ? ".pdf" : ".comic");
  const [profile, setProfile] = useState(() => selectedProfile(profileKey));
  const [s, change] = useState(() =>
    custom ? preferences(own) : profileSettings(profile),
  );
  useEffect(() => {
    if (!overview && !finished) frame.current?.focus();
  }, [overview, finished]);
  const wheel = useRef(gesture());
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const count = pages?.count ?? 0;
  useEffect(() => {
    let alive = true;
    openBook(book)
      .then((doc) => {
        if (!alive) {
          doc.close();
          return;
        }
        let saved = -1;
        player.current = stage(
          surface.current!,
          doc,
          (i, visible, index, map) => {
            setPanel({ index, total: map?.panels.length ?? 0, map });
            fail("");
            show(i);
            setGroup(visible);
            if (saved !== i) {
              saved = i;
              edit({ kind: "position", page: i, total: doc.count });
            }
          },
          fail,
        );
        setPages(doc);
      })
      .catch((e) => {
        if (alive) fail("Cannot open this book. " + readError(e));
      });
    return () => {
      alive = false;
      player.current?.close();
    };
  }, [book]);
  useEffect(() => {
    try {
      localStorage.setItem(
        custom ? own : settingsKey(profile),
        JSON.stringify(s),
      );
    } catch {
      warn("Settings not saved");
    }
    player.current?.configure(s, guided);
  }, [s, pages, custom, own, profile, guided]);
  useEffect(() => {
    if (pages) player.current?.seek(Math.min(book.position, pages.count - 1));
  }, [pages, book]);
  const visible = controls || !!error;
  useEffect(() => {
    const node = frame.current!;
    let timer: ReturnType<typeof setTimeout>;
    function wake() {
      node.classList.remove("idle");
      clearTimeout(timer);
      if (!prefs.hide) return;
      timer = setTimeout(() => {
        if (
          overview ||
          finished ||
          menu ||
          error ||
          drag.current ||
          node.querySelector(
            ".bars header:hover, footer:hover, .panel-map:hover, .bars :focus",
          )
        )
          return;
        node.classList.add("idle");
        toggle(false);
      }, 3500);
    }
    function sync() {
      fullscreen(!!document.fullscreenElement);
    }
    sync();
    wake();
    document.addEventListener("fullscreenchange", sync);
    for (const name of ["pointermove", "pointerdown", "pointerup", "keydown"])
      window.addEventListener(name, wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("fullscreenchange", sync);
      for (const name of ["pointermove", "pointerdown", "pointerup", "keydown"])
        window.removeEventListener(name, wake);
    };
  }, [menu, error, overview, finished]);
  function expand() {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : frame.current!.parentElement!.requestFullscreen();
    void request.catch(() => warn("Fullscreen unavailable"));
  }
  function leave() {
    if (document.fullscreenElement) void document.exitFullscreen();
    exit(player.current?.position() ?? current);
  }
  function jump(page: number) {
    player.current?.seek(page);
    options(false);
    frame.current?.focus();
  }
  const last =
    panel.index + 1 >= panel.total &&
    count > 0 &&
    group.at(-1) === count - 1 &&
    !error;
  function turn(d: number) {
    if (d > 0 && last && player.current?.settledAt(current)) {
      if (current !== count - 1) player.current.seek(count - 1);
      if (paths.automatic && prefs.autoNext) advance(paths.automatic);
      else {
        options(false);
        finish(true);
      }
      return;
    }
    player.current?.turn(d);
  }
  const direction = s.rtl ? -1 : 1;
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (overview || finished) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const key = hotkey(e.key, prefs);
      if (e.key === "Escape") {
        e.preventDefault();
        if (document.fullscreenElement) expand();
        else if (menu) {
          options(false);
          frame.current?.focus();
        } else leave();
        return;
      }
      if (key === "F11" && !(e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        expand();
        return;
      }
      if (
        e.key === "Tab" ||
        (e.key === "Enter" && e.target === frame.current)
      ) {
        toggle(true);
        return;
      }
      if (e.target !== frame.current && e.target !== document.body) return;
      if (
        last &&
        e.repeat &&
        (key === "Next" ||
          (key === " " && !e.shiftKey) ||
          key === (s.rtl ? "ArrowLeft" : "ArrowRight"))
      ) {
        e.preventDefault();
        return;
      }
      switch (key) {
        case "Library":
          leave();
          break;
        case "Next":
          turn(1);
          break;
        case "Previous":
          turn(-1);
          break;
        case "Home":
          player.current?.seek(0);
          break;
        case "End":
          if (count) player.current?.seek(count - 1);
          break;
        case "ArrowRight":
          turn(direction);
          break;
        case "ArrowLeft":
          turn(-direction);
          break;
        case " ":
          turn(e.shiftKey ? -1 : 1);
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  const Previous = s.rtl ? ChevronRight : ChevronLeft,
    Next = s.rtl ? ChevronLeft : ChevronRight;
  const fullLabel = full ? "Exit fullscreen" : "Fullscreen";
  return (
    <div
      ref={frame}
      className="reader"
      role="dialog"
      aria-label={bookTitle(book).label}
      tabIndex={-1}
    >
      <div
        className="surface"
        ref={surface}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          const sheet = e.currentTarget.lastElementChild;
          if (e.button !== 0 || !sheet) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: sheet.scrollLeft,
            top: sheet.scrollTop,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current,
            sheet = e.currentTarget.lastElementChild;
          if (!d || !sheet || !e.currentTarget.classList.contains("pan"))
            return;
          const x = d.x - e.clientX,
            y = d.y - e.clientY;
          if (Math.abs(x) + Math.abs(y) > 4) d.moved = true;
          if (d.moved) sheet.scrollTo(d.left + x, d.top + y);
        }}
        onPointerCancel={() => (drag.current = null)}
        onClick={() => {
          const moved = drag.current?.moved;
          drag.current = null;
          frame.current?.focus();
          if (moved) return;
          if (menu) options(false);
          else toggle(!controls);
        }}
        onWheel={(e) => {
          if (e.ctrlKey || e.currentTarget.classList.contains("magnifying"))
            return;
          const sheet = e.currentTarget.lastElementChild;
          const factor = e.deltaMode ? 40 : 1;
          if (
            sheet &&
            ((!guided && s.fit === "Custom") ||
              e.currentTarget.classList.contains("pan"))
          ) {
            const horizontal = sheet.scrollHeight <= sheet.clientHeight;
            sheet.scrollBy(
              (e.deltaX || (horizontal ? e.deltaY : 0)) * factor,
              horizontal ? 0 : e.deltaY * factor,
            );
            return;
          }
          const delta =
            Math.abs(e.deltaX) > Math.abs(e.deltaY)
              ? e.deltaX * direction
              : e.deltaY;
          if (delta) {
            const d = wheel.current(
              (delta * factor * prefs.sensitivity) / 100,
              e.timeStamp,
            );
            if (d) turn(d);
          }
        }}
      />
      <Magnifier surface={surface} />
      {overview && pages && (
        <Overview
          pages={pages}
          settings={s}
          current={current}
          close={() => browse(false)}
          jump={(i) => {
            browse(false);
            toggle(false);
            player.current?.seek(i);
          }}
        />
      )}
      {finished && (
        <ReaderDialog title="End of book" close={() => finish(false)}>
          <div className="ending">
            <p>{bookTitle(book).label}</p>
            {paths.options.map((path, index) => (
              <button
                key={path.book.id}
                className={index === 0 ? "choose continuation" : "continuation"}
                onClick={() => advance(path)}
              >
                {path.list ? (
                  <>
                    <span>Continue reading list · {path.list.name}</span>
                    <strong>{bookTitle(path.book).label}</strong>
                  </>
                ) : (
                  <>Next volume · {bookTitle(path.book).label}</>
                )}
              </button>
            ))}
            <button
              onClick={() => {
                finish(false);
                toggle(false);
                player.current?.seek(0);
              }}
            >
              Read again
            </button>
            <button onClick={leave}>Return to library</button>
          </div>
        </ReaderDialog>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : current < 0 ? (
        <p role="status">Opening…</p>
      ) : null}
      <div className={"bars" + (visible ? " visible" : "")} inert={!visible}>
        {guided && !menu && !error && panel.map && panel.total > 0 && (
          <PanelMap
            guide={panel.map}
            index={panel.index}
            jump={(i) => {
              player.current?.focusPanel(i);
              frame.current?.focus();
            }}
          />
        )}
        <header>
          <button
            aria-label="Back to library"
            title="Back to library (Esc)"
            onClick={leave}
          >
            <ArrowLeft />
          </button>
          <strong>{bookTitle(book).label}</strong>
          {warning && <small>{warning}</small>}
          <button
            title="Favorite"
            aria-label="Favorite"
            aria-pressed={reading.favorite}
            onClick={() => edit({ kind: "favorite" })}
          >
            <Heart fill={reading.favorite ? "currentColor" : "none"} />
          </button>
          <button
            title={
              reading.marks.includes(current)
                ? "Remove bookmark"
                : "Bookmark page"
            }
            aria-label="Bookmark page"
            disabled={current < 0}
            aria-pressed={reading.marks.includes(current)}
            onClick={() => edit({ kind: "bookmark", page: current })}
          >
            <Bookmark
              fill={reading.marks.includes(current) ? "currentColor" : "none"}
            />
          </button>
          <button
            title="Page overview"
            aria-label="Page overview"
            disabled={!pages}
            onClick={() => {
              options(false);
              browse(true);
            }}
          >
            <Grid2X2 />
          </button>
          <button
            aria-label="Guided reading"
            title={
              guided ? "Return to full pages" : "Guided reading · follow panels"
            }
            aria-pressed={guided}
            disabled={!pages}
            onClick={() => {
              options(false);
              guide(!guided);
              frame.current?.focus();
            }}
          >
            <PanelsTopLeft />
          </button>
          <button
            disabled={guided}
            title="Double page"
            aria-label="Double page"
            aria-pressed={!guided && s.layout === "Double"}
            onClick={() =>
              change({
                ...s,
                layout: s.layout === "Double" ? "Single" : "Double",
              })
            }
          >
            <BookOpen />
          </button>
          <button
            aria-label="Manga mode"
            title="Manga mode (right to left)"
            aria-pressed={s.rtl}
            onClick={() => change({ ...s, rtl: !s.rtl })}
          >
            <ArrowLeftRight />
          </button>
          <button
            aria-label="Reading settings"
            title="Reading settings"
            aria-expanded={menu}
            onClick={() => options(!menu)}
          >
            <SlidersHorizontal />
          </button>
          <button
            aria-label={fullLabel}
            title={fullLabel + " (F11)"}
            onClick={expand}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </header>
        {menu && (
          <Options
            profile={profile}
            selectProfile={(value) => {
              localStorage.setItem(profileKey, value);
              setProfile(value);
              change(profileSettings(value));
            }}
            s={s}
            change={(next) => {
              if (
                next.fit !== s.fit ||
                next.layout !== s.layout ||
                next.align !== s.align ||
                next.margin !== s.margin
              )
                guide(false);
              change(next);
            }}
            custom={custom}
            scope={(value) => {
              scope(value);
              if (!value) {
                localStorage.removeItem(own);
                change(profileSettings(profile));
              }
            }}
            marks={reading.marks}
            jump={jump}
          />
        )}
        {pages && (
          <footer>
            <button
              aria-label="Previous page"
              title="Previous page"
              disabled={!error && group[0] === 0 && !panel.index}
              onClick={() => turn(-1)}
            >
              <Previous />
            </button>
            <output>
              {group.length === 2
                ? group[0] + 1 + "–" + (group[1] + 1)
                : current < 0
                  ? "–"
                  : current + 1}{" "}
              / {count}
              {guided && (
                <span className="panel-status">
                  {panel.total
                    ? "Panel " + (panel.index + 1) + " of " + panel.total
                    : "Full page"}
                </span>
              )}
            </output>
            <Progress
              marks={reading.marks}
              jump={jump}
              pages={pages}
              index={Math.max(0, current)}
              seek={(i) => player.current?.seek(i)}
            />
            <small>{Math.round(((current + 1) * 100) / count)}%</small>
            <button
              aria-label="Next page"
              title={last ? "Finish book" : "Next page"}
              onClick={() => turn(1)}
            >
              <Next />
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
