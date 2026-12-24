import { bookTitle } from "./title.js";
import type { Book, Folder } from "../shared.js";
export type Item = Book | Folder;
export function collect(items: Item[], result = new Map<string, Book>()) {
  for (const item of items) {
    if ("children" in item) collect(item.children, result);
    else result.set(item.id, item);
  }
  return result;
}
const compare = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
}).compare;
export function fraction(book: Book) {
  return book.status === "Completed"
    ? 1
    : book.total && book.status === "Reading"
      ? (book.position + 1) / book.total
      : 0;
}
export function listing(
  source: Item[],
  query: string,
  filter: string,
  sort: string,
) {
  const needle = query.trim().toLocaleLowerCase();
  const browsing = !needle && filter === "All books";
  if (browsing && sort === "Title") return source;
  const items = browsing
    ? [...source]
    : Array.from(collect(source).values()).filter(
        (b) =>
          (!needle ||
            b.name.toLocaleLowerCase().includes(needle) ||
            bookTitle(b).label.toLocaleLowerCase().includes(needle)) &&
          (filter === "All books" ||
            filter === b.status ||
            (filter === "Favorites" && b.favorite) ||
            (filter === "Bookmarks" && b.marks.length > 0) ||
            (filter === "Recently read" && b.recent > 0) ||
            (filter === "Continue reading" && b.status === "Reading")),
      );
  function score(book: Book) {
    switch (sort) {
      case "Date added":
        return book.added;
      case "Recently read":
        return book.recent;
      case "Progress":
        return fraction(book);
      default:
        return 0;
    }
  }
  const scores = new Map<string, number>();
  for (const item of items) {
    if ("children" in item) {
      let value = 0;
      for (const book of collect(item.children).values())
        value = Math.max(value, score(book));
      scores.set(item.id, value);
    } else scores.set(item.id, score(item));
  }
  return items.sort(
    (a, b) =>
      Number("children" in b) - Number("children" in a) ||
      scores.get(b.id)! - scores.get(a.id)! ||
      compare(a.name, b.name),
  );
}

// Always use the scanned folder's natural file order, even from search or Home.
export function neighbors(
  roots: Folder[],
  book: Book,
): { folderId: string; next?: Book } | undefined {
  for (const root of roots) {
    if (root.individual) continue;
    for (const [index, item] of root.children.entries()) {
      if ("children" in item) {
        const found = neighbors([item], book);
        if (found) return found;
      } else if (item.id === book.id) {
        const next = root.children[index + 1];
        const related =
          next &&
          !("children" in next) &&
          next.format !== "epub" &&
          (next.format === "pdf") === (book.format === "pdf");
        return { folderId: root.id, next: related ? next : undefined };
      }
    }
  }
}

export type ReadingList = { name: string; ids: string[] };
export type Continuation = { book: Book; list?: ReadingList };

export function continuations(
  roots: Folder[],
  current: Book,
  sibling: Book | undefined,
  lists: ReadingList[],
  active?: ReadingList,
) {
  // Prefer the active sequence when multiple routes share a destination.
  const choices = new Map<string, Continuation>();
  let catalog: Map<string, Book> | undefined;
  const ordered = active
    ? [active, ...lists.filter((list) => list !== active)]
    : lists;
  for (const list of ordered) {
    const index = list.ids.indexOf(current.id);
    if (index < 0 || index + 1 >= list.ids.length) continue;
    const id = list.ids[index + 1];
    if (choices.has(id)) continue;
    catalog ??= collect(roots);
    const book = catalog.get(id);
    if (book) choices.set(id, { book, list });
  }
  if (sibling && !choices.has(sibling.id))
    choices.set(sibling.id, { book: sibling });
  const options = [...choices.values()];
  const first = options[0];
  // Auto-open only along the original route. Never switch lists silently.
  const automatic =
    options.length === 1 &&
    (active ? first.list === active : first.book.id === sibling?.id)
      ? active
        ? first
        : { book: first.book }
      : undefined;
  return { options, automatic };
}
