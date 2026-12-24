import { imageSize } from "image-size";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtemp,
  rename,
  rm,
  readdir,
  realpath,
  stat,
  open,
} from "node:fs/promises";
import {
  dirname,
  basename,
  join,
  extname,
  relative,
  isAbsolute,
} from "node:path";
import { createHash } from "node:crypto";
import { detectContainer, inspect, natural } from "./archive.js";
import { migrate, register, records, updateReading } from "./catalog.js";
import type { Management, Book, Change, Bridge, Folder } from "../shared.js";

function supported(name: string) {
  return /[.](cbz|cbr|pdf|cb7|cbt|rar|zip|epub)$/i.test(name);
}
function id(path: string) {
  return createHash("sha256").update(path).digest("hex");
}
type Entry = {
  root: string;
  file: string;
  version: string;
  pdfVersion?: string;
};
export class Library {
  private db: DatabaseSync;
  private entries = new Map<string, Entry>();
  private manifests = new Map<string, Awaited<ReturnType<typeof inspect>>>();
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    if (this.db.prepare("PRAGMA user_version").get()?.user_version === 0)
      this.db.exec(`
 BEGIN;
 CREATE TABLE roots(path TEXT PRIMARY KEY);
 CREATE TABLE progress(id TEXT PRIMARY KEY, page INTEGER NOT NULL);
 PRAGMA user_version=1;
 COMMIT;`);
    if (this.db.prepare("PRAGMA user_version").get()?.user_version === 1)
      this.db.exec(`
 BEGIN;
 CREATE TABLE covers(id TEXT PRIMARY KEY, version TEXT NOT NULL, data BLOB NOT NULL);
 PRAGMA user_version=2;
 COMMIT;`);
    migrate(this.db);
    if (this.db.prepare("PRAGMA user_version").get()?.user_version === 3)
      this.db.exec(
        "BEGIN; CREATE TABLE settings(watch INTEGER NOT NULL); INSERT INTO settings VALUES(1); PRAGMA user_version=4; COMMIT;",
      );
    if (this.db.prepare("PRAGMA user_version").get()?.user_version === 4)
      this.db.exec(
        "BEGIN; ALTER TABLE catalog ADD COLUMN customTitle TEXT; PRAGMA user_version=5; COMMIT;",
      );
  }
  // Build a fully restorable catalog without copying the thumbnail cache.
  // The caller runs in the library worker, outside the UI thread.
  static async snapshot(path: string) {
    const slots = [path + ".backup-1", path + ".backup-2"];
    const times = await Promise.all(
      slots.map(
        async (file) => (await stat(file).catch(() => null))?.mtimeMs ?? 0,
      ),
    );
    if (Date.now() - Math.max(...times) < 86400000) return;
    const target = slots[times[0] <= times[1] ? 0 : 1];
    const dir = await mkdtemp(path + ".snapshot-");
    const temp = join(dir, "catalog.sqlite");
    try {
      const copy = new Library(temp);
      try {
        const db = copy.db;
        db.prepare("ATTACH DATABASE ? AS source").run(path);
        db.exec("BEGIN; DELETE FROM main.settings");
        for (const table of [
          "settings",
          "roots",
          "catalog",
          "marks",
          "progress",
          "migrated",
        ])
          db.exec(
            "INSERT INTO main." + table + " SELECT * FROM source." + table,
          );
        db.exec("COMMIT; DETACH DATABASE source");
        if (db.prepare("PRAGMA quick_check").get()?.quick_check !== "ok")
          throw Error("Invalid catalog backup");
      } finally {
        copy.close();
      }
      await rename(temp, target);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  watching() {
    return Boolean(this.db.prepare("SELECT watch FROM settings").get()?.watch);
  }
  manage(request: Management) {
    switch (request.kind) {
      case "watch":
        if (typeof request.enabled !== "boolean")
          throw Error("Invalid watcher option");
        this.db
          .prepare("UPDATE settings SET watch=?")
          .run(Number(request.enabled));
        break;
      case "clear":
        this.db.exec("DELETE FROM covers");
        break;
      case "remove": {
        const root = this.roots().find((p) => id(p) === request.id);
        if (!root) throw Error("Unknown library source");
        this.db.prepare("DELETE FROM roots WHERE path=?").run(root);
        for (const [key, entry] of this.entries)
          if (entry.root === root || entry.file === root) {
            this.entries.delete(key);
            this.manifests.delete(key);
          }
        break;
      }
      case "list":
        break;
      default:
        throw Error("Invalid library option");
    }
    return {
      watch: this.watching(),
      covers: Number(
        this.db.prepare("SELECT COUNT(*) AS n FROM covers").get()?.n,
      ),
      paths: this.roots().map((name) => ({ name, id: id(name) })),
    };
  }
  close() {
    this.db.close();
  }
  roots() {
    return this.db
      .prepare("SELECT path FROM roots")
      .all()
      .map((row) => String(row.path));
  }
  async reveal(key: string) {
    return (await this.resolve(key)).file;
  }
  async scan(paths: string[] = []) {
    const added = await Promise.all(
      paths.map(async (path) => {
        const file = await realpath(path);
        const info = await stat(file);
        if (!info.isDirectory() && (!info.isFile() || !supported(file)))
          throw Error("Drop a folder or supported book");
        return { file, individual: Number(info.isFile()) };
      }),
    );
    for (const { file, individual } of added)
      this.db
        .prepare("INSERT OR REPLACE INTO roots(path,individual) VALUES (?,?)")
        .run(file, individual);
    const next = new Map<string, Entry>();
    const legacy = new Map<string, string>();
    const books: Book[] = [];
    const previous = this.entries;
    async function add(
      folder: Folder,
      root: string,
      file: string,
      info?: import("node:fs").BigIntStats,
    ) {
      const ext = extname(file),
        format = ext.slice(1).toLowerCase();
      if (!supported(file)) return;
      try {
        info ??= await stat(file, { bigint: true });
        if (!info.isFile()) return;
        const pathId = id(file);
        const key =
          info.ino && info.birthtimeNs > 0n && info.nlink === 1n
            ? id([info.dev, info.ino, info.birthtimeNs].join(":"))
            : pathId;
        const version = [info.size, info.mtimeNs, info.ctimeNs].join(":");
        const old = previous.get(key);
        next.set(key, old?.file === file ? old : { root, file, version: "" });
        if (!old) legacy.set(key, pathId);
        const book = {
          id: key,
          name: basename(file, ext),
          format,
          version,
        } as Book;
        books.push(book);
        folder.children.push(book);
        folder.count++;
      } catch {
        /* A concurrent rename is reconciled on the next scan. */
      }
    }
    async function walk(root: string, path: string) {
      const folder: Folder = {
        id: id(path),
        name: basename(path) || path,
        count: 0,
        children: [],
      };
      try {
        if ((await realpath(path)) !== path) throw Error();
        const items = await readdir(path, { withFileTypes: true });
        items.sort(
          (a, b) =>
            Number(b.isDirectory()) - Number(a.isDirectory()) ||
            natural(a.name, b.name),
        );
        // Bound filesystem pressure and commit results in natural order.
        for (let i = 0; i < items.length; i += 16) {
          const batch = items.slice(i, i + 16);
          const stats = await Promise.all(
            batch.map((item) =>
              item.isFile() && supported(item.name)
                ? stat(join(path, item.name), { bigint: true }).catch(
                    () => undefined,
                  )
                : undefined,
            ),
          );
          for (const [j, item] of batch.entries()) {
            const file = join(path, item.name);
            if (item.isDirectory()) {
              const child = await walk(root, file);
              folder.children.push(child);
              folder.count += child.count;
            } else if (stats[j]) await add(folder, root, file, stats[j]);
          }
        }
      } catch {
        folder.unavailable = true;
      }
      return folder;
    }
    const roots: Folder[] = [];
    const loose: Folder = {
      id: id("loose"),
      name: "Individual books",
      individual: true,
      count: 0,
      children: [],
    };
    for (const row of this.db
      .prepare("SELECT path,individual FROM roots ORDER BY individual,path")
      .all()) {
      const path = String(row.path);
      if (!row.individual) roots.push(await walk(path, path));
      else if (
        ![...next.values()].some((entry) => entry.file === path) &&
        (await realpath(path).catch(() => null)) === path
      )
        await add(loose, dirname(path), path);
    }
    if (loose.count) roots.push(loose);
    if (legacy.size) register(this.db, legacy);
    const data = records(this.db);
    for (const book of books) Object.assign(book, data.get(book.id));
    for (const key of this.manifests.keys())
      if (previous.get(key) !== next.get(key)) this.manifests.delete(key);
    this.entries = next;
    return roots;
  }
  async drop(paths: string[]) {
    const roots = await this.scan(paths);
    const first = paths.length === 1 ? await realpath(paths[0]) : undefined;
    return {
      roots,
      openId: [...this.entries].find(([, e]) => e.file === first)?.[0],
    };
  }
  private async resolve(key: string) {
    const entry = this.entries.get(key);
    if (!entry) throw Error("Choose a library folder first");
    const { file, root } = entry;
    const rel = relative(root, await realpath(file));
    if (
      isAbsolute(rel) ||
      rel.split(/[\\/]/)[0] === ".." ||
      join(root, rel) !== file
    )
      throw Error("File moved outside library");
    const info = await stat(file);
    if (!info.isFile() || !info.size) throw Error("Missing or empty file");
    const version = info.size + ":" + info.mtimeMs + ":" + info.ctimeMs;
    if (entry.version !== version) this.manifests.delete(key);
    entry.version = version;
    return { ...entry, size: info.size };
  }
  async open(key: string): ReturnType<Bridge["open"]> {
    const { file, size, version } = await this.resolve(key);
    const cached = this.manifests.get(key);
    if (cached) return { count: cached.count, members: cached.members };
    const format = await detectContainer(file);
    const epub = extname(file).toLowerCase() === ".epub";
    if (epub && format !== "zip") throw Error("Invalid EPUB container");
    if (format === "pdf") {
      if (size > 2 ** 31 - 1) throw Error("PDF exceeds the 2 GiB safety limit");
      const entry = this.entries.get(key);
      if (!entry || entry.version !== version)
        throw Error("File changed. Reopen this book.");
      entry.pdfVersion = version;
      return { pdfSize: size, version };
    }
    const archive = await inspect(file, format, undefined, epub);
    if (this.manifests.size >= 32)
      this.manifests.delete(this.manifests.keys().next().value!);
    this.manifests.set(key, archive);
    return { count: archive.count, members: archive.members };
  }
  async range(
    key: string,
    { version, begin, end }: { version: string; begin: number; end: number },
  ) {
    const entry = await this.resolve(key);
    if (!version || entry.pdfVersion !== version || entry.version !== version)
      throw Error("PDF changed. Reopen this book.");
    if (
      !Number.isSafeInteger(begin) ||
      !Number.isSafeInteger(end) ||
      begin < 0 ||
      end > entry.size ||
      end <= begin ||
      end - begin > 1024 ** 2
    )
      throw Error("Invalid PDF range");
    const handle = await open(entry.file, "r");
    try {
      const bytes = Buffer.alloc(end - begin);
      let offset = 0;
      while (offset < bytes.length) {
        const result = await handle.read(
          bytes,
          offset,
          bytes.length - offset,
          begin + offset,
        );
        if (!result.bytesRead) throw Error("Incomplete PDF");
        offset += result.bytesRead;
      }
      return bytes;
    } finally {
      await handle.close();
    }
  }
  async cover(key: string) {
    const { version } = await this.resolve(key);
    const row = this.db
      .prepare("SELECT data FROM covers WHERE id=? AND version=?")
      .get(key, version);
    return { version, data: row?.data as Uint8Array | undefined };
  }
  async cache(
    key: string,
    { version, data }: { version: string; data: Uint8Array },
  ) {
    if (
      !(data instanceof Uint8Array) ||
      !data.length ||
      data.length > 256 * 1024
    )
      throw Error("Invalid cover");
    if ((await this.resolve(key)).version !== version) return;
    this.db
      .prepare("INSERT OR REPLACE INTO covers VALUES(?,?,?)")
      .run(key, version, data);
    // FIFO eviction. Bound both the entry count and per-image size.
    this.db.exec(
      "DELETE FROM covers WHERE rowid <= (SELECT rowid FROM covers ORDER BY rowid DESC LIMIT 1 OFFSET 4096)",
    );
  }
  async page(key: string, index: number) {
    await this.resolve(key);
    if (!this.manifests.has(key)) await this.open(key);
    const archive = this.manifests.get(key);
    if (!archive) throw Error("Archive unavailable");
    const bytes = await archive.read(index);
    const member = archive.members?.[index];
    if (member && /\.(xml|opf|x?html?|xht)$/i.test(member)) {
      if (bytes.length > 2 * 1024 * 1024) throw Error("EPUB chapter too large");
      return bytes;
    }
    const { type, width, height } = imageSize(bytes);
    if (
      !type ||
      !["jpg", "png", "webp", "gif"].includes(type) ||
      !width ||
      !height ||
      width * height > 40000000 ||
      Math.max(width, height) > 16384
    )
      throw Error("Unsupported or oversized image");
    return bytes;
  }
  change(key: string, change: Change) {
    if (!this.entries.has(key)) throw Error("Unknown book");
    return updateReading(this.db, key, change);
  }
}
