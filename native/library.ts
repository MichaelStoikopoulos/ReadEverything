import { imageSize } from "image-size";
import { DatabaseSync } from "node:sqlite";
import { readdir, realpath, stat, open } from "node:fs/promises";
import { basename, join, extname, relative, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import { detectContainer, inspect, natural } from "./archive.js";
import type { Folder } from "../shared.js";

function id(path: string) {
  return createHash("sha256").update(path).digest("hex");
}
type Entry = {
  root: string;
  file: string;
  version: string;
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
  }
  close() {
    this.db.close();
  }
  async scan(paths: string[] = []) {
    for (const path of paths)
      this.db
        .prepare("INSERT OR IGNORE INTO roots VALUES (?)")
        .run(await realpath(path));
    const next = new Map<string, Entry>();
    const positions = new Map(
      this.db
        .prepare("SELECT * FROM progress")
        .all()
        .map((row) => [String(row.id), Number(row.page)]),
    );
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
        for (const item of items) {
          const file = join(path, item.name);
          if (item.isDirectory()) {
            const child = await walk(root, file);
            folder.children.push(child);
            folder.count += child.count;
          } else if (item.isFile()) {
            const ext = extname(file),
              format = ext.slice(1).toLowerCase();
            if (format !== "cbz" && format !== "cbr" && format !== "pdf")
              continue;
            const key = id(file);
            next.set(key, { root, file, version: "" });
            folder.children.push({
              id: key,
              name: basename(file, ext),
              format,
              position: positions.get(key) ?? 0,
            });
            folder.count++;
          }
        }
      } catch {
        folder.unavailable = true;
      }
      return folder;
    }
    const roots: Folder[] = [];
    for (const { path } of this.db.prepare("SELECT path FROM roots").all())
      roots.push(await walk(String(path), String(path)));
    this.entries = next;
    this.manifests.clear();
    return roots;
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
    const version = info.size + ":" + info.mtimeMs;
    if (entry.version !== version) this.manifests.delete(key);
    entry.version = version;
    return { ...entry, size: info.size };
  }
  async open(key: string) {
    const { file, size } = await this.resolve(key);
    const cached = this.manifests.get(key);
    if (cached) return { count: cached.count };
    const format = await detectContainer(file);
    if (format === "pdf") {
      if (size > 96 * 1024 ** 2) throw Error("PDF exceeds 96 MiB");
      const handle = await open(file, "r");
      try {
        const pdf = Buffer.allocUnsafe(size);
        let offset = 0;
        while (offset < size) {
          const { bytesRead } = await handle.read(pdf, offset, size - offset);
          if (!bytesRead) throw Error("Incomplete PDF");
          offset += bytesRead;
        }
        if (pdf.toString("ascii", 0, 5) !== "%PDF-") throw Error("Invalid PDF");
        return { pdf };
      } finally {
        await handle.close();
      }
    }
    const archive = await inspect(file, format);
    if (this.manifests.size >= 32)
      this.manifests.delete(this.manifests.keys().next().value!);
    this.manifests.set(key, archive);
    return { count: archive.count };
  }
  async page(key: string, index: number) {
    await this.resolve(key);
    if (!this.manifests.has(key)) await this.open(key);
    const archive = this.manifests.get(key);
    if (!archive) throw Error("Archive unavailable");
    const bytes = await archive.read(index);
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
  save(key: string, page: number) {
    if (!this.entries.has(key) || !Number.isSafeInteger(page) || page < 0)
      throw Error("Invalid position");
    this.db
      .prepare("INSERT OR REPLACE INTO progress VALUES (?,?)")
      .run(key, page);
  }
}
