import { Lists, ListDialog, useLists } from "./lists.js";
import { bookTitle } from "./title.js";
import { SettingsPanel, appearance } from "./settings.js";
import { loadPrefs } from "./preferences.js";
import pkg from "../package.json" with { type: "json" };
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ChevronRight,
  FolderPlus,
  Folder,
  RefreshCw,
  Settings,
  Search,
  Heart,
  Ellipsis,
  Bookmark,
} from "lucide-react";
import {
  continuations,
  type ReadingList,
  neighbors,
  collect,
  listing,
  fraction,
  type Item,
} from "./shelf.js";
import { Grid } from "./grid.js";
import type { Reading, Change, Book, Folder as Collection } from "../shared.js";
import { Home, Sidebar, Cover, samples, shortcuts, progress } from "./home.js";
import "@fontsource-variable/manrope";
import "@fontsource-variable/cormorant-garamond";
import { Ebook } from "./ebook.js";
import { Reader } from "./reader.js";
import "./style.css";
import "./home.css";

function DisplayTitle({
  book,
  save,
}: {
  book: Book;
  save: (value: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const automatic = bookTitle({ name: book.name });
  async function submit(value: string) {
    setBusy(true);
    try {
      await save(value.trim());
      setEditing(false);
      setError("");
    } catch {
      setError("Could not save this title. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>{book.customTitle ?? automatic.title}</h2>
      {!book.customTitle && automatic.subtitle && (
        <div>{automatic.subtitle}</div>
      )}
      <div className="source-name">Original name · {book.name}</div>
      {editing ? (
        <form
          className="title-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(draft);
          }}
        >
          <label>
            Display title
            <input
              autoFocus
              maxLength={240}
              placeholder={automatic.label}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <button type="submit" disabled={busy || !draft.trim()}>
            Save title
          </button>
          {book.customTitle && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit("")}
            >
              Use automatic title
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setEditing(false);
              setError("");
            }}
          >
            Cancel
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      ) : (
        <button
          onClick={() => {
            setDraft(book.customTitle ?? automatic.label);
            setEditing(true);
          }}
        >
          Edit title
        </button>
      )}
    </>
  );
}

function Tile({
  item,
  enter,
  show,
}: {
  item: Book | Collection;
  enter: () => void;
  show: (item: Book, x: number, y: number) => void;
}) {
  const folder = "children" in item;
  const books = folder ? samples(item) : [item];
  return (
    <article
      className="entry"
      onContextMenu={(e) => {
        if (!folder) {
          e.preventDefault();
          show(item, e.clientX, e.clientY);
        }
      }}
    >
      <button className="tile" onClick={enter} title={item.name}>
        <span className={folder ? "slot stack" : "slot"}>
          {books.length ? (
            books.map((book) => <Cover key={book.id} book={book} />)
          ) : (
            <Folder size={42} />
          )}
          {!folder && fraction(item) > 0 && (
            <i
              className="progress"
              style={{ width: 100 * fraction(item) + "%" }}
            />
          )}
        </span>
        <strong>
          {folder && <Folder size={14} />}
          <span>{folder ? item.name : bookTitle(item).label}</span>
        </strong>
        <small>
          {folder ? (
            item.unavailable ? (
              "Unavailable"
            ) : (
              item.count + " book" + (item.count === 1 ? "" : "s")
            )
          ) : (
            <>
              {item.format.toUpperCase()}
              {item.status === "Completed"
                ? " · Read"
                : item.status === "Reading"
                  ? item.format === "epub"
                    ? " · " + Math.round(fraction(item) * 100) + "%"
                    : " · p. " + (item.position + 1)
                  : ""}
              {item.favorite && <Heart size={12} fill="currentColor" />}
              {!!item.marks.length && <Bookmark size={12} />}
            </>
          )}
        </small>
      </button>
      {!folder && (
        <button
          className="more"
          title="Book actions"
          aria-label={"Actions for " + bookTitle(item).label}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            show(item, box.right - 220, box.bottom);
          }}
        >
          <Ellipsis size={18} />
        </button>
      )}
    </article>
  );
}

appearance(loadPrefs());
function App() {
  const lists = useLists();
  const [showLists, setShowLists] = useState(false);
  const [queue, setQueue] = useState<ReadingList>();
  const [home, setHome] = useState(true);
  const [details, inspect] = useState<Book>();
  const [panel, showPanel] = useState(false);
  const settingsButton = (
    <button
      aria-label="Settings"
      title="Settings"
      onClick={() => showPanel(true)}
    >
      <Settings size={18} />
      <span>Settings</span>
    </button>
  );
  const [roots, setRoots] = useState<Collection[]>([]);
  const [trail, setTrail] = useState<Collection[]>([]);
  const [book, setBook] = useState<Book>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [size, setSize] = useState(
    () => Number(localStorage.getItem("coverSize")) || 152,
  );
  const [query, search] = useState("");
  const [filter, filterBy] = useState("All books");
  const [sort, order] = useState("Title");
  const [menu, popup] = useState<{ item: Book; x: number; y: number }>();
  const [drag, dragging] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const queuedDrop = useRef(false);
  const scanning = useRef(false),
    pending = useRef(false),
    reading = useRef(false);
  const latest = useRef(new Map<string, Reading>());
  const revisions = useRef(new Map<string, number>());
  async function edit(id: string, change: Change) {
    const revision = (revisions.current.get(id) ?? 0) + 1;
    revisions.current.set(id, revision);
    const result = await window.folio.change(id, change);
    if (revisions.current.get(id) === revision) refreshItem(id, result);
    return result;
  }
  function open(item: Book, page?: number, sequence?: ReadingList) {
    setQueue(sequence);
    inspect(undefined);
    reading.current = true;
    popup(undefined);
    const saved = latest.current.get(item.id) ?? item;
    setBook({
      ...item,
      ...saved,
      position: page ?? (loadPrefs().resume ? saved.position : 0),
    });
  }
  async function scan(mode: "auto" | "add" | "drop" | "refresh" = "refresh") {
    if (scanning.current || reading.current) {
      if (mode === "drop") queuedDrop.current = true;
      pending.current = true;
      return;
    }
    if (queuedDrop.current) {
      mode = "drop";
      queuedDrop.current = false;
    }
    scanning.current = true;
    setBusy(true);
    if (mode !== "auto") {
      setError("");
    }
    try {
      const result =
        mode === "drop"
          ? await window.folio.dropped()
          : {
              roots: await window.folio.library(mode === "add"),
              openId: undefined,
            };
      const folders = result.roots;
      const all = collect(folders);
      for (const [id, data] of latest.current) {
        const item = all.get(id);
        if (item) Object.assign(item, data);
      }
      setRoots(folders);
      setTrail((previous) => {
        const path: Collection[] = [];
        let level: Item[] = folders;
        for (const old of previous) {
          const match = level.find((item) => item.id === old.id);
          if (!match || !("children" in match)) break;
          path.push(match);
          level = match.children;
        }
        return path;
      });
      if (result.openId && all.has(result.openId))
        open(all.get(result.openId)!);
    } catch {
      setError(
        mode === "drop"
          ? "Drop a folder or supported local book."
          : "Could not refresh the library. Check folder access and retry.",
      );
    } finally {
      scanning.current = false;
      setBusy(false);
      if (pending.current && !reading.current) {
        pending.current = false;
        void scan("auto");
      }
    }
  }
  useEffect(() => {
    void scan();
    const changed = window.folio.onChange(() => void scan("auto"));
    const dropped = window.folio.onDrop(() => {
      dragging(false);
      void scan("drop");
    });
    function keys(e: KeyboardEvent) {
      if (reading.current || document.querySelector("dialog[open]")) return;
      if (e.ctrlKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        field.current?.focus();
      }
      if (e.key === "Escape") popup(undefined);
    }
    window.addEventListener("keydown", keys);
    return () => {
      changed();
      dropped();
      window.removeEventListener("keydown", keys);
    };
  }, []);
  function reset() {
    search("");
    filterBy("All books");
    order("Title");
  }
  function navigate(path: Collection[]) {
    setShowLists(false);
    setHome(false);
    setTrail(path);
    reset();
    grid.current?.scrollTo(0, 0);
  }
  const current = trail.at(-1);
  const items = listing(current?.children ?? roots, query, filter, sort);
  const filtered = !!query.trim() || filter !== "All books";
  const onHome = home && !filtered;
  const paths = shortcuts(roots);
  const count = filtered
    ? items.length
    : (current?.count ?? roots.reduce((n, r) => n + r.count, 0));
  function refreshItem(id: string, data: Reading) {
    latest.current.set(id, data);
    if (!reading.current)
      setRoots((previous) => {
        const item = collect(previous).get(id);
        if (item) Object.assign(item, data);
        return [...previous];
      });
  }
  function act(item: Book, action: Change | "reveal") {
    popup(undefined);
    if (action === "reveal")
      void window.folio
        .reveal(item.id)
        .catch(() => setError("File moved or unavailable."));
    else
      void edit(item.id, action).catch(() =>
        setError("Could not save your changes."),
      );
  }
  function show(item: Book, x: number, y: number) {
    popup({
      item,
      x: Math.max(8, Math.min(x, innerWidth - 240)),
      y: Math.max(8, Math.min(y, innerHeight - 300)),
    });
  }
  function view(value: string) {
    filterBy(value);
    order(
      ["Continue reading", "Recently read"].includes(value)
        ? "Recently read"
        : "Title",
    );
    grid.current?.scrollTo(0, 0);
  }
  const context =
    book && book.format !== "epub" ? neighbors(roots, book) : undefined;
  const ActiveReader = book?.format === "epub" ? Ebook : Reader;
  const choose = (
    <button className="choose" disabled={busy} onClick={() => scan("add")}>
      <FolderPlus size={17} />
      {roots.length ? "Add folder" : "Choose folder"}
    </button>
  );
  return (
    <>
      <main
        inert={!!book}
        onDragOver={(e) => {
          e.preventDefault();
          dragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.relatedTarget) dragging(false);
        }}
        onDrop={() => dragging(false)}
        onKeyDown={(e) => {
          if (menu || e.target instanceof HTMLSelectElement) return;
          if (e.target instanceof HTMLInputElement) {
            if (e.key === "Escape") {
              search("");
              e.target.blur();
            }
            return;
          }
          if (e.key === "Escape" && filtered) reset();
          else if ((e.key === "Backspace" || e.key === "Escape") && current)
            navigate(trail.slice(0, -1));
        }}
      >
        {drag && (
          <div className="drop">Drop folders or books to add them to Folio</div>
        )}
        {!roots.length ? (
          <section className="welcome">
            <img src="./assets/folio.png" width="104" height="104" alt="" />
            <h1>Folio</h1>
            <small>v{pkg.version}</small>
            <p>
              Choose a folder to start your library.
              <br />
              Your books and reading history stay on this device.
            </p>
            {busy ? (
              <p role="status">Opening library…</p>
            ) : (
              <>
                {choose}
                {settingsButton}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
        ) : (
          <div className="workspace">
            <Sidebar
              paths={paths}
              navigate={navigate}
              section={
                showLists
                  ? "Reading lists"
                  : onHome
                    ? "Home"
                    : (current?.id ??
                      (filter === "Favorites"
                        ? "Favorites"
                        : filter === "Recently read"
                          ? "History"
                          : "Library"))
              }
              settings={settingsButton}
              version={pkg.version}
              select={(name) => {
                navigate([]);
                if (name === "Reading lists") setShowLists(true);
                if (name === "Home") setHome(true);
                if (name === "History") view("Recently read");
                if (name === "Favorites") view(name);
              }}
            />
            {showLists ? (
              <Lists
                model={lists}
                books={collect(roots)}
                open={(item) => open(item, undefined, lists.current)}
              />
            ) : (
              <div className={onHome ? "pane home" : "pane"}>
                <header>
                  <label className="find">
                    <Search size={16} />
                    <input
                      ref={field}
                      type="search"
                      aria-label="Search books"
                      placeholder={
                        current ? "Search this folder" : "Search your library…"
                      }
                      value={query}
                      onChange={(e) => {
                        search(e.target.value);
                        grid.current?.scrollTo(0, 0);
                      }}
                    />
                  </label>
                  {busy && <small role="status">Scanning…</small>}
                  <button
                    title="Rescan library"
                    aria-label="Rescan library"
                    disabled={busy}
                    onClick={() => scan()}
                  >
                    <RefreshCw size={16} />
                  </button>
                  {choose}
                </header>
                <div className="shelf" ref={grid}>
                  {onHome ? (
                    <>
                      {error && <p role="alert">{error}</p>}
                      <Home
                        roots={roots}
                        paths={paths}
                        navigate={navigate}
                        open={open}
                        background={loadPrefs().backdrop}
                        render={(item) => (
                          <Tile
                            key={item.id}
                            item={item}
                            enter={() => open(item)}
                            show={show}
                          />
                        )}
                      />
                    </>
                  ) : (
                    <>
                      <nav aria-label="Breadcrumbs">
                        {current && (
                          <button
                            aria-label="Back"
                            onClick={() => navigate(trail.slice(0, -1))}
                          >
                            <ArrowLeft size={17} />
                          </button>
                        )}
                        <button
                          aria-label="Library root"
                          onClick={() => navigate([])}
                        >
                          Library
                        </button>
                        {trail.map((f, i) => (
                          <span key={f.id}>
                            <ChevronRight size={14} />
                            <button
                              onClick={() => navigate(trail.slice(0, i + 1))}
                            >
                              {f.name}
                            </button>
                          </span>
                        ))}
                      </nav>
                      <div className="tools">
                        <select
                          aria-label="Filter books"
                          value={filter}
                          onChange={(e) => view(e.target.value)}
                        >
                          {[
                            "All books",
                            "Unread",
                            "Reading",
                            "Completed",
                            "Favorites",
                            "Bookmarks",
                            "Continue reading",
                            "Recently read",
                          ].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Sort books"
                          value={sort}
                          onChange={(e) => order(e.target.value)}
                        >
                          {[
                            "Title",
                            "Date added",
                            "Recently read",
                            "Progress",
                          ].map((v) => (
                            <option value={v} key={v}>
                              Sort by {v.toLowerCase()}
                            </option>
                          ))}
                        </select>
                        {!current && (
                          <>
                            <button
                              aria-pressed={filter === "Continue reading"}
                              onClick={() =>
                                view(
                                  filter === "Continue reading"
                                    ? "All books"
                                    : "Continue reading",
                                )
                              }
                            >
                              Continue reading
                            </button>
                            <button
                              aria-pressed={filter === "Recently read"}
                              onClick={() =>
                                view(
                                  filter === "Recently read"
                                    ? "All books"
                                    : "Recently read",
                                )
                              }
                            >
                              Recently read
                            </button>
                          </>
                        )}
                        {filtered && <button onClick={reset}>Clear</button>}
                      </div>
                      <div className="heading">
                        <h2>
                          {query.trim()
                            ? "Search results"
                            : filtered
                              ? filter
                              : (current?.name ?? "Collections")}
                        </h2>
                        <small>
                          {count} {count === 1 ? "book" : "books"}
                        </small>
                        <div className="space" />
                        <input
                          aria-label="Cover size"
                          title="Cover size"
                          type="range"
                          min="112"
                          max="240"
                          value={size}
                          onChange={(e) => {
                            setSize(+e.target.value);
                            localStorage.setItem("coverSize", e.target.value);
                          }}
                        />
                      </div>
                      {error && <p role="alert">{error}</p>}
                      {current?.unavailable ? (
                        <p>Folder unavailable. Reconnect it and rescan.</p>
                      ) : !items.length ? (
                        <p>
                          {filtered
                            ? "No matching books. Try clearing the filters."
                            : "No supported books here. Add a folder or rescan."}
                        </p>
                      ) : null}
                      <Grid
                        size={size}
                        items={items}
                        render={(item) => (
                          <Tile
                            key={item.id}
                            item={item}
                            show={show}
                            enter={() =>
                              "children" in item
                                ? navigate([...trail, item])
                                : open(item)
                            }
                          />
                        )}
                      />
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      {lists.task && <ListDialog model={lists} />}
      {details && (
        <dialog
          className="details settings"
          aria-label="Book details"
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={() => inspect(undefined)}
        >
          <div className="detail-cover">
            <Cover book={details} />
          </div>
          <DisplayTitle
            book={details}
            save={async (value) => {
              const data = await edit(details.id, { kind: "title", value });
              inspect((current) =>
                current?.id === details.id ? { ...current, ...data } : current,
              );
            }}
          />
          <p>
            {details.format.toUpperCase()} · {details.status}
            {details.total > 0 ? " · " + progress(details) : ""}
          </p>
          <button className="choose" onClick={() => open(details)}>
            Open book
          </button>
          <button onClick={() => inspect(undefined)}>Close</button>
        </dialog>
      )}
      {menu && (
        <div
          className="backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) popup(undefined);
          }}
        >
          <section
            className="actions"
            aria-label="Book actions"
            style={{ left: menu.x, top: menu.y }}
          >
            <strong>{bookTitle(menu.item).label}</strong>
            <button autoFocus onClick={() => open(menu.item)}>
              Open book
            </button>
            <button
              onClick={() => {
                inspect(menu.item);
                popup(undefined);
              }}
            >
              Book details
            </button>
            <button
              onClick={() => {
                lists.edit({ kind: "create", book: menu.item });
                popup(undefined);
              }}
            >
              Add to reading list
            </button>
            <button onClick={() => act(menu.item, { kind: "favorite" })}>
              {menu.item.favorite
                ? "Remove from favorites"
                : "Add to favorites"}
            </button>
            <button
              onClick={() =>
                act(menu.item, {
                  kind: menu.item.status === "Completed" ? "unread" : "read",
                })
              }
            >
              {menu.item.status === "Completed" ? "Mark unread" : "Mark read"}
            </button>
            {menu.item.status === "Reading" && (
              <button onClick={() => act(menu.item, { kind: "unread" })}>
                Mark unread
              </button>
            )}
            <button onClick={() => act(menu.item, "reveal")}>
              Show in folder
            </button>
            {menu.item.marks.map((n) => (
              <button key={n} onClick={() => open(menu.item, n)}>
                <Bookmark size={14} />
                {menu.item.format === "epub"
                  ? Math.round((100 * (n + 1)) / menu.item.total) + "%"
                  : "Page " + (n + 1)}
              </button>
            ))}
          </section>
        </div>
      )}
      {panel && (
        <SettingsPanel
          close={() => showPanel(false)}
          scan={scan}
          size={size}
          resize={(n) => {
            setSize(n);
            localStorage.setItem("coverSize", String(n));
          }}
        />
      )}
      {book && (
        <div className="reader-host">
          <ActiveReader
            key={book.id}
            folderId={context?.folderId}
            paths={continuations(
              roots,
              book,
              context?.next,
              lists.lists ?? [],
              queue,
            )}
            advance={({ book: next, list }) => open(next, undefined, list)}
            book={book}
            update={edit}
            exit={(index) => {
              reading.current = false;
              // The final SQLite reply can arrive after the next click.
              const data = latest.current.get(book.id) ?? book;
              if (index >= 0)
                latest.current.set(book.id, { ...data, position: index });
              // Older volumes can receive their last save reply while the next one is open.
              setRoots((previous) => {
                const all = collect(previous);
                for (const [id, value] of latest.current) {
                  const item = all.get(id);
                  if (item) Object.assign(item, value);
                }
                return [...previous];
              });
              setQueue(undefined);
              setBook(undefined);
              if (pending.current) {
                pending.current = false;
                void scan("auto");
              }
            }}
          />
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
