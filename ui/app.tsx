import pkg from "../package.json" with { type: "json" };
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ChevronRight,
  FolderPlus,
  Folder,
  ImageOff,
  RefreshCw,
  LibraryBig,
} from "lucide-react";
import type { Book, Folder as Collection } from "../shared.js";
import { thumbnail } from "./document.js";
import { Reader } from "./reader.js";
import "./style.css";

function Cover({ book }: { book: Book }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    const node = ref.current!;
    let cancel: (() => void) | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        cancel?.();
        if (!entry.isIntersecting) {
          node.querySelector("canvas")?.remove();
          return;
        }
        setFailure("");
        cancel = thumbnail(book, (canvas, error) => {
          if (canvas) node.replaceChildren(canvas);
          else setFailure(error ?? "Cover unavailable");
        });
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancel?.();
    };
  }, [book]);
  return (
    <span ref={ref} className="cover" title={failure || undefined}>
      {failure && <ImageOff aria-label={failure} />}
    </span>
  );
}
function samples(folder: Collection, result: Book[] = []) {
  for (const child of folder.children) {
    if (result.length >= 3) break;
    if ("children" in child) samples(child, result);
    else result.push(child);
  }
  return result;
}
function Tile({
  item,
  enter,
  position,
}: {
  item: Book | Collection;
  enter: () => void;
  position?: number;
}) {
  const folder = "children" in item;
  const books = folder ? samples(item) : [item];
  return (
    <button className="tile" onClick={enter} title={item.name}>
      <span className={folder ? "slot stack" : "slot"}>
        {books.length ? (
          books.map((book) => <Cover key={book.id} book={book} />)
        ) : (
          <Folder size={42} />
        )}
      </span>
      <strong>
        {folder && <Folder size={14} />}
        <span>{item.name}</span>
      </strong>
      <small>
        {folder
          ? item.unavailable
            ? "Unavailable"
            : item.count + " book" + (item.count === 1 ? "" : "s")
          : item.format.toUpperCase() +
            (position ? " · Page " + (position + 1) : "")}
      </small>
    </button>
  );
}

function App() {
  const [roots, setRoots] = useState<Collection[]>([]);
  const [trail, setTrail] = useState<Collection[]>([]);
  const positions = useRef(new Map<string, number>());
  const [book, setBook] = useState<Book>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [size, setSize] = useState(152);
  const [revision, setRevision] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  async function scan(add = false) {
    setBusy(true);
    setError("");
    try {
      const folders = await window.folio.library(add);
      setRoots(folders);
      setTrail((previous) => {
        const path: Collection[] = [];
        let level: (Collection | Book)[] = folders;
        for (const old of previous) {
          const match = level.find((item) => item.id === old.id);
          if (!match || !("children" in match)) break;
          path.push(match);
          level = match.children;
        }
        return path;
      });
      setRevision((n) => n + 1);
    } catch {
      setError(
        "Could not load the library. Check folder access and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void scan();
  }, []);
  function navigate(path: Collection[]) {
    setTrail(path);
    grid.current?.scrollTo(0, 0);
  }
  const current = trail.at(-1);
  const items = current?.children ?? roots;
  const count = current?.count ?? roots.reduce((n, r) => n + r.count, 0);
  const choose = (
    <button className="choose" disabled={busy} onClick={() => scan(true)}>
      <FolderPlus size={17} />
      {roots.length ? "Add folder" : "Choose folder"}
    </button>
  );
  return (
    <>
      <main
        inert={!!book}
        onKeyDown={(e) => {
          if ((e.key === "Backspace" || e.key === "Escape") && current)
            navigate(trail.slice(0, -1));
        }}
      >
        {!roots.length ? (
          <section className="welcome">
            <svg
              width="104"
              height="96"
              viewBox="0 0 104 96"
              aria-hidden="true"
            >
              <path
                fill="#576679"
                d="M5 19h36l11 9 11-9h36v62H63L52 88 41 81H5z"
              />
              <path
                fill="#a3b7ce"
                d="M12 12l29 4 11 12v58L39 75 12 71zM92 12l-29 4-11 12v58l13-11 27-4z"
              />
              <path
                fill="#e1e9f2"
                d="M22 4q23 3 29 24v54Q40 64 22 63zM82 4Q59 7 53 28v54q11-18 29-19z"
              />
            </svg>
            <h1>Folio</h1>
            <small>v{pkg.version}</small>
            <p>
              Choose a folder to start your library.
              <br />
              Your books and reading history stay on this device.
            </p>
            {busy ? <p role="status">Opening library…</p> : choose}
            {error && <p role="alert">{error}</p>}
          </section>
        ) : (
          <>
            <header>
              <LibraryBig size={21} />
              <b>Folio</b>
              <small>v{pkg.version}</small>
              <div className="space" />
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
              <nav aria-label="Breadcrumbs">
                {current && (
                  <button
                    aria-label="Back"
                    onClick={() => navigate(trail.slice(0, -1))}
                  >
                    <ArrowLeft size={17} />
                  </button>
                )}
                <button onClick={() => navigate([])}>Library</button>
                {trail.map((f, i) => (
                  <span key={f.id}>
                    <ChevronRight size={14} />
                    <button onClick={() => navigate(trail.slice(0, i + 1))}>
                      {f.name}
                    </button>
                  </span>
                ))}
              </nav>
              <div className="heading">
                <h2>{current?.name ?? "Collections"}</h2>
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
                  onChange={(e) => setSize(+e.target.value)}
                />
              </div>
              {error && <p role="alert">{error}</p>}
              {current?.unavailable ? (
                <p>Folder unavailable. Reconnect it and rescan.</p>
              ) : !items.length ? (
                <p>No CBZ, CBR or PDF books here. Add a folder or rescan.</p>
              ) : null}
              <section
                key={revision + ":" + current?.id}
                className="grid"
                style={{
                  gridTemplateColumns:
                    "repeat(auto-fill,minmax(" + size + "px,1fr))",
                }}
              >
                {items.map((item) => (
                  <Tile
                    key={item.id}
                    position={
                      positions.current.get(item.id) ??
                      ("position" in item ? item.position : undefined)
                    }
                    item={item}
                    enter={() =>
                      "children" in item
                        ? navigate([...trail, item])
                        : setBook({
                            ...item,
                            position:
                              positions.current.get(item.id) ?? item.position,
                          })
                    }
                  />
                ))}
              </section>
            </div>
          </>
        )}
      </main>
      {book && (
        <Reader
          book={book}
          exit={(index) => {
            if (index >= 0) positions.current.set(book.id, index);
            setBook(undefined);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
