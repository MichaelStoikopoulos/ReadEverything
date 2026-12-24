import { DatabaseSync } from "node:sqlite";
import type { Change, Reading } from "../shared.js";
export function migrate(db: DatabaseSync) {
  if (db.prepare("PRAGMA user_version").get()?.user_version !== 2) return;
  db.exec(`BEGIN;
 ALTER TABLE roots ADD COLUMN individual INTEGER NOT NULL DEFAULT 0;
 CREATE TABLE catalog(id TEXT PRIMARY KEY, added INTEGER NOT NULL, recent INTEGER DEFAULT 0, total INTEGER DEFAULT 0, favorite INTEGER DEFAULT 0, status TEXT DEFAULT 'Unread');
 CREATE TABLE marks(id TEXT, page INTEGER, PRIMARY KEY(id,page));
 CREATE TABLE migrated(pathId TEXT PRIMARY KEY);
 PRAGMA user_version=3;
 COMMIT;`);
}
function transaction(db: DatabaseSync, fn: () => void) {
  db.exec("BEGIN");
  try {
    fn();
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
// Claim each legacy position once so a later copy at the old path starts fresh.
export function register(db: DatabaseSync, paths: Map<string, string>) {
  const insert = db.prepare(
    "INSERT OR IGNORE INTO catalog(id,added) VALUES(?,?)",
  );
  const claim = db.prepare("INSERT OR IGNORE INTO migrated VALUES(?)");
  const copy = db.prepare(
    "INSERT OR IGNORE INTO progress SELECT ?, page FROM progress WHERE id=?",
  );
  const resume = db.prepare(
    "UPDATE catalog SET status='Reading' WHERE id=? AND EXISTS(SELECT 1 FROM progress WHERE id=?)",
  );
  const added = Date.now();
  transaction(db, () => {
    for (const [key, path] of paths) {
      if (insert.run(key, added).changes && claim.run(path).changes) {
        copy.run(key, path);
        resume.run(key, key);
      }
    }
  });
}
const query =
  "SELECT c.*, COALESCE(p.page,0) AS position FROM catalog c LEFT JOIN progress p ON p.id=c.id";
export function records(db: DatabaseSync, key?: string) {
  const rows = key
    ? db.prepare(query + " WHERE c.id=?").all(key)
    : db.prepare(query).all();
  const result = new Map<string, Reading>();
  for (const row of rows)
    result.set(String(row.id), {
      position: Number(row.position),
      customTitle: row.customTitle ? String(row.customTitle) : undefined,
      added: Number(row.added),
      recent: Number(row.recent),
      total: Number(row.total),
      favorite: Boolean(row.favorite),
      status: row.status as Reading["status"],
      marks: [],
    });
  const marks = key
    ? db.prepare("SELECT * FROM marks WHERE id=? ORDER BY page").all(key)
    : db.prepare("SELECT * FROM marks ORDER BY page").all();
  for (const mark of marks)
    result.get(String(mark.id))?.marks.push(Number(mark.page));
  return result;
}
export function updateReading(db: DatabaseSync, key: string, change: Change) {
  transaction(db, () => {
    switch (change.kind) {
      case "title": {
        if (
          typeof change.value !== "string" ||
          change.value.length > 240 ||
          /[\r\n]/.test(change.value)
        )
          throw Error("Invalid display title");
        db.prepare("UPDATE catalog SET customTitle=? WHERE id=?").run(
          change.value.trim() || null,
          key,
        );
        break;
      }
      case "favorite":
        db.prepare("UPDATE catalog SET favorite=1-favorite WHERE id=?").run(
          key,
        );
        break;
      case "bookmark": {
        const page = change.page;
        const total = Number(
          db.prepare("SELECT total FROM catalog WHERE id=?").get(key)?.total,
        );
        if (!Number.isSafeInteger(page) || page < 0 || page >= total)
          throw Error("Invalid bookmark");
        if (
          !db.prepare("DELETE FROM marks WHERE id=? AND page=?").run(key, page)
            .changes
        )
          db.prepare("INSERT INTO marks VALUES(?,?)").run(key, page);
        break;
      }
      case "read":
        db.prepare("UPDATE catalog SET status='Completed' WHERE id=?").run(key);
        break;
      case "unread":
        db.prepare("UPDATE catalog SET status='Unread' WHERE id=?").run(key);
        db.prepare("DELETE FROM progress WHERE id=?").run(key);
        break;
      case "position": {
        const { page, total } = change;
        if (
          !Number.isSafeInteger(page) ||
          page < 0 ||
          !Number.isSafeInteger(total) ||
          page >= total
        )
          throw Error("Invalid position");
        db.prepare("INSERT OR REPLACE INTO progress VALUES(?,?)").run(
          key,
          page,
        );
        db.prepare(
          "UPDATE catalog SET recent=?, total=?,status=? WHERE id=?",
        ).run(
          Date.now(),
          total,
          page + 1 === total ? "Completed" : "Reading",
          key,
        );
        break;
      }
      default:
        throw Error("Unknown library action");
    }
  });
  return records(db, key).get(key)!;
}
