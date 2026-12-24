import { bookTitle } from "./title.js";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Folder,
  Heart,
  History,
  House,
  ImageOff,
  LibraryBig,
  ListOrdered,
  PanelLeft,
  BookOpen,
} from "lucide-react";
import type { Book, Folder as Collection } from "../shared.js";
import { collect, fraction } from "./shelf.js";
import { thumbnail } from "./document.js";

export function Cover({ book }: { book: Book }) {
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
  }, [book.id, book.version]);
  return (
    <span ref={ref} className="cover" title={failure || undefined}>
      {failure && <ImageOff aria-label={failure} />}
    </span>
  );
}
export function samples(folder: Collection, result: Book[] = []) {
  for (const child of folder.children) {
    if (result.length >= 3) break;
    if ("children" in child) samples(child, result);
    else result.push(child);
  }
  return result;
}

export function shortcuts(roots: Collection[]) {
  // A single library often contains genre folders. Keep the parent in its breadcrumb.
  if (roots.length === 1) {
    const folders = roots[0].children.filter(
      (item): item is Collection => "children" in item,
    );
    if (folders.length) return folders.map((folder) => [roots[0], folder]);
  }
  return roots.map((folder) => [folder]);
}
type Paths = { paths: Collection[][]; navigate: (path: Collection[]) => void };
const destinations = [
  ["Home", House],
  ["Library", LibraryBig],
  ["Favorites", Heart],
  ["History", History],
  ["Reading lists", ListOrdered],
] as const;
export type Destination = (typeof destinations)[number][0];
export function Sidebar({
  paths,
  navigate,
  section,
  select,
  settings,
  version,
}: Paths & {
  section: string;
  select: (destination: Destination) => void;
  settings: ReactNode;
  version: string;
}) {
  const [compact, collapse] = useState(
    () => localStorage.getItem("compact") === "true",
  );
  return (
    <aside aria-label="Library shortcuts" className={compact ? "compact" : ""}>
      <img
        className="narrow-brand"
        src="./assets/selida.png"
        width="32"
        height="32"
        alt="Selida"
      />
      <button
        className="brand"
        aria-label="Toggle sidebar"
        aria-pressed={!compact}
        title="Toggle sidebar"
        onClick={() => {
          localStorage.setItem("compact", String(!compact));
          collapse(!compact);
        }}
      >
        <img src="./assets/selida.png" width="34" height="34" alt="" />
        <b>Selida</b>
        <PanelLeft size={16} />
      </button>
      {destinations.map(([name, Icon]) => (
        <button
          key={name}
          title={name}
          aria-label={name}
          aria-current={section === name ? "page" : undefined}
          onClick={() => select(name)}
        >
          <Icon size={19} />
          <span>{name}</span>
        </button>
      ))}
      <div className="pins">
        {paths.slice(0, 12).map((path) => {
          const folder = path.at(-1)!;
          return (
            <button
              key={folder.id}
              title={folder.name}
              aria-current={section === folder.id ? "page" : undefined}
              onClick={() => navigate(path)}
            >
              <Folder size={17} />
              <span>{folder.name}</span>
            </button>
          );
        })}
      </div>
      <div className="rail-foot">
        {settings}
        <small>v{version}</small>
      </div>
    </aside>
  );
}

export function progress(book: Book) {
  if (!book.total) return book.format.toUpperCase();
  if (book.status === "Completed") return "Completed";
  if (book.status === "Unread")
    return book.format === "epub" ? "Unread" : book.total + " pages";
  return book.format === "epub"
    ? Math.round(fraction(book) * 100) + "% read"
    : "Page " + (book.position + 1) + " of " + book.total;
}

function Artwork({ book, background }: { book: Book; background: boolean }) {
  const art = useRef<HTMLSpanElement>(null);
  const backdrop = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    fail(false);
    const target = art.current!;
    target.replaceChildren();
    const bg = backdrop.current;
    if (bg) bg.width = 0;
    return thumbnail(book, (canvas) => {
      if (!canvas) {
        fail(true);
        return;
      }
      target.replaceChildren(canvas);
      if (bg) {
        bg.width = canvas.width;
        bg.height = canvas.height;
        bg.getContext("2d")?.drawImage(canvas, 0, 0);
      }
    });
  }, [book.id, book.version, background]);
  return (
    <>
      {background && (
        <canvas aria-hidden="true" ref={backdrop} className="backdrop-art" />
      )}
      <div className="jacket">
        <span ref={art} />
        {failed && <BookOpen size={52} />}
      </div>
    </>
  );
}

export function Home({
  roots,
  paths,
  navigate,
  open,
  render,
  background,
}: Paths & {
  roots: Collection[];
  open: (book: Book, page?: number) => void;
  render: (book: Book) => ReactNode;
  background: boolean;
}) {
  const { reading, recent } = useMemo(() => {
    const books = Array.from(collect(roots).values());
    return {
      reading: books
        .filter((b) => b.status === "Reading")
        .sort((a, b) => b.recent - a.recent),
      recent: books.sort((a, b) => b.added - a.added).slice(0, 12),
    };
  }, [roots]);
  const [selected, select] = useState("");
  useEffect(() => select(""), [reading[0]?.id]);
  const choices = reading.length ? reading : recent;
  const index = Math.max(
    0,
    choices.findIndex((b) => b.id === selected),
  );
  const book = choices[index];
  const resume = book?.status === "Reading";
  const display = book && bookTitle(book);
  return (
    <>
      {book && (
        <section className="feature" aria-label="Featured book">
          <Artwork book={book} background={background} />
          <div className="feature-copy">
            <div className="eyebrow">
              {resume ? "Continue reading" : "From your library"}
            </div>
            <div className="feature-title" title={book.name}>
              <h1>{display.title}</h1>
              {display.subtitle && (
                <div className="feature-meta">{display.subtitle}</div>
              )}
            </div>
            <div>{progress(book)}</div>
            {resume && (
              <progress
                value={fraction(book)}
                max={1}
                aria-label="Reading progress"
              />
            )}
            <div className="feature-actions">
              <button
                className="choose"
                onClick={() => open(book, resume ? book.position : 0)}
              >
                {resume
                  ? "Resume reading"
                  : book.status === "Completed"
                    ? "Read again"
                    : "Start reading"}{" "}
                <ArrowRight size={17} />
              </button>
              {choices.length > 1 &&
                [-1, 1].map((d) => (
                  <button
                    key={d}
                    aria-label={
                      (d < 0 ? "Previous" : "Next") + " featured book"
                    }
                    onClick={() =>
                      select(
                        choices[(index + d + choices.length) % choices.length]
                          .id,
                      )
                    }
                  >
                    {d < 0 ? (
                      <ChevronLeft size={17} />
                    ) : (
                      <ChevronRight size={17} />
                    )}
                  </button>
                ))}
            </div>
          </div>
        </section>
      )}
      <div className="rows">
        <h2>Folders</h2>
        <div className="folder-row">
          {paths.slice(0, 8).map((path) => {
            const folder = path.at(-1)!;
            const first = samples(folder)[0];
            return (
              <button
                key={folder.id}
                onClick={() => navigate(path)}
                title={folder.name}
              >
                <span className="folder-art">
                  {first ? <Cover book={first} /> : <Folder />}
                </span>
                <span>
                  {folder.name}
                  <small>
                    {folder.unavailable
                      ? "Unavailable"
                      : folder.count +
                        (folder.count === 1 ? " book" : " books")}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
            );
          })}
        </div>
        {paths.length > 8 && (
          <button onClick={() => navigate([])}>
            All folders <ArrowRight size={15} />
          </button>
        )}
        {recent.length > 0 && (
          <>
            <h2>Recently added</h2>
            <div className="new-grid">{recent.map(render)}</div>
          </>
        )}
      </div>
    </>
  );
}
