import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { Book } from "../shared.js";
import { Cover, progress } from "./home.js";
import { bookTitle } from "./title.js";
import "./lists.css";

import type { ReadingList as List } from "./shelf.js";
const storageKey = "readingLists.v1";

function load(): List[] | null {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (
      Array.isArray(data) &&
      data.every(
        (list) =>
          typeof list?.name === "string" &&
          Array.isArray(list.ids) &&
          list.ids.every((id: unknown) => typeof id === "string"),
      )
    )
      return data;
  } catch {
    /* Leave unreadable storage untouched. */
  }
  return null;
}

type Task =
  { kind: "create"; book?: Book } | { kind: "rename" | "delete"; list: List };
export function useLists() {
  const [lists, setLists] = useState(load);
  const [selected, select] = useState("");
  const [task, edit] = useState<Task>();
  const [error, warn] = useState("");
  const current = lists?.find((l) => l.name === selected) ?? lists?.[0];
  function save(next: List[], name?: string) {
    if (!lists) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      warn("Could not save your lists. Check available local storage.");
      return;
    }
    setLists(next);
    if (name) select(name);
    edit(undefined);
    warn("");
  }
  function change(list: List, ids: string[]) {
    save(
      (lists ?? []).map((l) => (l === list ? { ...l, ids } : l)),
      list.name,
    );
  }
  function submit(name: string) {
    if (!task || !lists) return;
    if (task.kind === "delete") {
      save(lists.filter((l) => l !== task.list));
      return;
    }
    const value = name.trim();
    if (!value) return warn("Enter a list name.");
    if (
      lists.some(
        (l) =>
          l.name.toLowerCase() === value.toLowerCase() &&
          (task.kind === "create" || l !== task.list),
      )
    )
      return warn("This list name is already in use.");
    save(
      task.kind === "create"
        ? [...lists, { name: value, ids: task.book ? [task.book.id] : [] }]
        : lists.map((l) => (l === task.list ? { ...l, name: value } : l)),
      value,
    );
  }
  return {
    lists,
    current,
    select,
    task,
    edit,
    change,
    submit,
    error: lists
      ? error
      : "Could not read your saved lists. Your data has been left untouched.",
    warn,
  };
}
type Model = ReturnType<typeof useLists>;

export function ListDialog({ model }: { model: Model }) {
  const { task, lists, edit, submit, change, error, warn } = model;
  if (!task) return null;
  const book = task.kind === "create" ? task.book : undefined;
  const title = book
    ? "Add to reading list"
    : task.kind === "rename"
      ? "Rename list"
      : task.kind === "delete"
        ? "Delete list"
        : "New reading list";
  function close() {
    edit(undefined);
    warn("");
  }
  return (
    <dialog
      className="list-dialog"
      aria-label={title}
      ref={(node) => {
        if (node && !node.open) node.showModal();
      }}
      onCancel={close}
    >
      <button
        className="dismiss"
        aria-label="Close list dialog"
        onClick={close}
      >
        <X size={18} />
      </button>
      <h2>{title}</h2>
      {book && (
        <>
          <p>{bookTitle(book).label}</p>
          <div className="list-choices">
            {lists?.map((list) => {
              const added = list.ids.includes(book.id);
              return (
                <button
                  key={list.name}
                  disabled={added}
                  onClick={() => change(list, [...list.ids, book.id])}
                >
                  {list.name}{" "}
                  {added ? <small>Added</small> : <Plus size={16} />}
                </button>
              );
            })}
          </div>
        </>
      )}
      {task.kind === "delete" ? (
        <>
          <p>
            Delete “{task.list.name}”? All books and reading progress will stay
            in your library.
          </p>
          <button onClick={close}>Cancel</button>{" "}
          <button className="choose" onClick={() => submit("")}>
            Confirm deletion
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(String(new FormData(e.currentTarget).get("name")));
          }}
        >
          <input
            autoFocus
            required
            maxLength={80}
            aria-label="List name"
            name="name"
            placeholder="New list name"
            defaultValue={task.kind === "rename" ? task.list.name : ""}
          />
          <button className="choose" disabled={!lists}>
            {task.kind === "rename"
              ? "Save"
              : book
                ? "Create and add"
                : "Create"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}

export function Lists({
  model,
  books,
  open,
}: {
  model: Model;
  books: Map<string, Book>;
  open: (book: Book) => void;
}) {
  const { current, lists, select, edit, change, error } = model;
  const ids = current?.ids ?? [];
  function move(i: number, to: number) {
    const next = [...ids];
    next.splice(to, 0, ...next.splice(i, 1));
    if (current) change(current, next);
  }
  return (
    <section className="lists">
      <div className="list-tools">
        <h1>Reading lists</h1>
        <button
          className="choose"
          disabled={!lists}
          onClick={() => edit({ kind: "create" })}
        >
          <Plus size={16} />
          New list
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {current && (
        <div className="list-tools">
          <select
            aria-label="Current reading list"
            value={current.name}
            onChange={(e) => select(e.target.value)}
          >
            {lists?.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.ids.length})
              </option>
            ))}
          </select>
          <button
            title="Rename list"
            aria-label="Rename list"
            onClick={() => edit({ kind: "rename", list: current })}
          >
            <Pencil size={17} />
          </button>
          <button
            title="Delete list"
            aria-label="Delete list"
            onClick={() => edit({ kind: "delete", list: current })}
          >
            <Trash2 size={17} />
          </button>
        </div>
      )}
      {!ids.length ? (
        <div className="list-empty">
          <ListOrdered size={36} />
          <h2>Choose your reading order</h2>Right-click a book in your library
          and choose <strong>Add to reading list</strong>.<br />
          Combine books from different folders without moving any files.
        </div>
      ) : (
        <ol>
          {ids.map((id, i) => {
            const book = books.get(id);
            const label = book ? bookTitle(book).label : "Unavailable book";
            return (
              <li key={id}>
                <small>{i + 1}</small>
                <button
                  className="list-open"
                  disabled={!book}
                  onClick={() => book && open(book)}
                >
                  {book && (
                    <span className="slot">
                      <Cover book={book} />
                    </span>
                  )}
                  <span>
                    {label}
                    <small>
                      {book
                        ? book.format.toUpperCase() +
                          " · " +
                          (book.total ? progress(book) : book.status)
                        : "Reconnect the source folder"}
                    </small>
                  </span>
                </button>
                <button
                  title="Move up"
                  aria-label={"Move up " + label}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  title="Move down"
                  aria-label={"Move down " + label}
                  disabled={i === ids.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={17} />
                </button>
                <button
                  title="Remove from list"
                  aria-label={"Remove from list " + label}
                  onClick={() =>
                    current &&
                    change(
                      current,
                      ids.filter((item) => item !== id),
                    )
                  }
                >
                  <X size={17} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
