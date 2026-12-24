import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { books, images } from "./books.js";
import { detectContainer, inspect } from "../native/archive.js";
import { readFile } from "node:fs/promises";
const { dir, files, root } = await books();
for (const name of Object.keys(files).filter((name) =>
  name.startsWith("Book"),
)) {
  test(name, async () => {
    const file = join(dir, name);
    const type = await detectContainer(file);

    if (type === "pdf") throw Error("Expected an archive");
    const archive = await inspect(file, type);
    assert.equal(archive.count, 3);
    for (const [i, n] of [1, 2, 10].entries())
      assert.deepEqual(await archive.read(i), images[n + ".png"]);
    assert.throws(() => archive.read(3));
    assert.deepEqual(await readFile(file), Buffer.from(files[name]));
  });
}
test("identify mismatched containers and reject unknown files", async () => {
  for (const [name, type] of Object.entries({
    "Book 6.cbr": "zip",
    "Book 7.cbr": "7z",
    "Book 8.cbz": "rar5",
    "Print copy.cbr": "pdf",
  })) {
    assert.equal(await detectContainer(join(dir, name)), type);
  }
  await assert.rejects(detectContainer(join(dir, "Broken.cbz")), /too short/);
  const folder = await mkdtemp(join(tmpdir(), "invalid-"));
  const file = join(folder, "not-a-book.cbr");
  await writeFile(file, "<html>Not a book</html>");
  await assert.rejects(detectContainer(file), /Unrecognized book format/);
});

import { Library } from "../native/library.js";
import { mkdtemp, rename, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
test("multiple roots, hierarchy, scope, missing files and restart", async () => {
  const empty = await mkdtemp(join(tmpdir(), "empty-"));
  const db = join(empty, "data.sqlite");
  let lib = new Library(db);
  const [first, second] = await lib.scan([root, empty]);
  assert.equal(second.count, 0);
  assert.equal(first.count, 11);
  const series = first.children[0];
  assert.ok("children" in series);
  const folder = series.children[0];
  assert.ok("children" in folder);
  assert.deepEqual(
    folder.children.map((b) => b.name),
    [
      "Book 1",
      "Book 2",
      "Book 4",
      "Book 5",
      "Book 6",
      "Book 7",
      "Book 8",
      "Book 10",
      "Broken",
      "Print copy",
      "Print",
    ],
  );
  const key = folder.children[0].id;
  assert.deepEqual(await lib.page(key, 1), images["2.png"]);
  await assert.rejects(lib.open("../outside"));
  lib.change(key, { kind: "position", page: 1, total: 3 });
  lib.close();
  lib = new Library(db);
  assert.match(JSON.stringify(await lib.scan()), /"position":1/);
  const outside = join(empty, "other.cbz");
  await writeFile(outside, files["Book 10.CbZ"]);
  if (process.platform !== "win32") {
    await symlink(outside, join(root, "link.cbz"));
    assert.equal((await lib.scan())[0].count, 11);
  }
  await rename(root, root + "-moved");
  await assert.rejects(lib.open(key));
  assert.equal((await lib.scan())[0].unavailable, true);
  lib.close();
});
import { gesture, move } from "../ui/navigation.js";
test("keys clamp and alternating turns converge", () => {
  let i = 0;
  for (const key of [
    "ArrowLeft",
    " ",
    "End",
    "ArrowRight",
    "Home",
    "ArrowRight",
    "ArrowRight",
    "ArrowLeft",
  ])
    i = move(i, 3, key);
  assert.equal(i, 1);
  assert.equal(move(i, 3, " ", true), 0);
});
test("trackpad burst turns once until idle", () => {
  const wheel = gesture();
  assert.deepEqual(
    [10, 15, 12, 30, 40, 30, 1].map((delta, i) => wheel(delta, i * 50)),
    [0, 0, 1, 0, 0, 0, 0],
  );
  assert.equal(wheel(-100, 600), -1);
});

import { zipSync } from "fflate";
test("reject traversal, duplicate page names and empty comics", async () => {
  const folder = await mkdtemp(join(tmpdir(), "unsafe-"));
  const file = join(folder, "comic.cbz");
  for (const names of [["../page.png"], ["1.png", "1.PNG"], ["Metadata.xml"]]) {
    await writeFile(
      file,
      zipSync(Object.fromEntries(names.map((name) => [name, images["1.png"]]))),
    );
    await assert.rejects(inspect(file, "zip"), /Unsafe|No readable/);
  }
});

test("protected and incomplete volumes have distinct errors", async () => {
  for (const fixture of ["locked", "hidden"])
    await assert.rejects(
      inspect("tests/fixtures/" + fixture + ".cbr", "rar5"),
      /password-protected/,
    );
  await assert.rejects(
    inspect("tests/fixtures/partial.cbr", "rar5"),
    /multiple volumes/,
  );
});

test("fallback reads RAR4/5 solid pages when the helper is missing", async () => {
  for (const type of ["rar", "rar5"] as const) {
    const book = await inspect(
      "tests/fixtures/" + (type === "rar" ? "solid4" : "solid5") + ".cbr",
      type,
      "missing-7zip-helper",
    );
    assert.equal(book.count, 3);
    for (const [index, name] of ["1.png", "2.png", "10.png"].entries())
      assert.deepEqual(await book.read(index), images[name]);
  }
});

import { largePdf } from "./books.js";
test("versioned PDF ranges and cached covers survive restart and reject stale reads", async () => {
  const folder = await mkdtemp(join(tmpdir(), "ranges-"));
  const path = join(folder, "Large.pdf");
  await largePdf(path);
  const database = join(folder, "local.sqlite");
  let lib = new Library(database);
  const [
    {
      children: [{ id }],
    },
  ] = await lib.scan([folder]);
  const doc = await lib.open(id);
  assert.ok("pdfSize" in doc && doc.pdfSize > 96 * 1024 ** 2);
  const { version } = doc;
  const begin = 128 * 1024 ** 2;
  assert.equal(
    (await lib.range(id, { version, begin, end: begin + 4 })).toString(),
    "xref",
  );
  await assert.rejects(
    lib.range(id, { version, begin: 0, end: doc.pdfSize }),
    /range/,
  );
  await lib.cache(id, { version, data: images["1.png"] });
  lib.close();
  lib = new Library(database);
  await lib.scan();
  assert.deepEqual(Buffer.from((await lib.cover(id)).data!), images["1.png"]);
  await lib.open(id);
  await writeFile(path, "replaced");
  assert.equal((await lib.cover(id)).data, undefined);
  await assert.rejects(lib.range(id, { version, begin: 0, end: 1 }), /changed/);
  await lib.cache(id, { version, data: images["1.png"] });
  assert.equal((await lib.cover(id)).data, undefined);
  lib.close();
});

import { pair, spread, step, geometry, defaults } from "../ui/layout.js";
test("pairing preserves exact anchors, odd tails, covers, landscape and reverse traversal", () => {
  for (const layout of [
    "Single",
    "Double",
    "Separate cover",
    "Automatic",
  ] as const) {
    for (let count = 1; count < 14; count++) {
      const visible = (i: number) =>
        spread(pair(i, count, layout, 1400, 800), i, (p) => p === 3 || p === 8);
      for (const dir of [1, -1]) {
        let i = dir === 1 ? 0 : count - 1;
        const seen: number[] = [];
        for (let turns = 0; turns < count; turns++) {
          const group = visible(i);
          assert.ok(group.includes(i));
          if (group.includes(3) || group.includes(8))
            assert.equal(group.length, 1);
          seen.push(...group);
          const next = step(group, count, dir);
          if (group.includes(next)) break;
          i = next;
        }
        assert.deepEqual(
          seen.sort((a, b) => a - b),
          Array.from({ length: count }, (_, i) => i),
        );
      }
    }
  }
  assert.deepEqual(pair(0, 5, "Separate cover", 1200, 800), [0]);
  assert.deepEqual(pair(2, 5, "Automatic", 1200, 800), [1, 2]);
  assert.deepEqual(pair(2, 5, "Automatic", 700, 800), [2]);
  assert.deepEqual(pair(4, 5, "Double", 1200, 800), [4]);
});
test("fit preserves aspect ratios, gap and margins", () => {
  const sizes = [
    { width: 100, height: 200 },
    { width: 300, height: 400 },
  ];
  const view = { width: 540, height: 430 };
  const g = geometry(sizes, view, { ...defaults, gap: 20, margin: 10 });
  assert.equal(g.width, 520);
  assert.equal(g.height, 400);
  assert.equal(g.pages[0].width, 200);
  assert.deepEqual(
    geometry(sizes, view, { ...defaults, fit: "Original" }).pages,
    sizes,
  );
  assert.equal(
    geometry(sizes, view, { ...defaults, fit: "Custom", zoom: 200 }).height,
    800,
  );
});

test("data follows moves, survives restart and stays separate from copies", async () => {
  const folder = await mkdtemp(join(tmpdir(), "folio-move-"));
  const db = join(folder, "library.db"),
    file = join(folder, "A.cbz");
  await writeFile(file, files["Book 10.CbZ"]);
  let lib = new Library(db);
  const key = (await lib.scan([folder]))[0].children[0].id;
  lib.change(key, { kind: "position", page: 1, total: 3 });
  lib.change(key, { kind: "favorite" });
  lib.change(key, { kind: "title", value: "My title" });
  lib.change(key, { kind: "bookmark", page: 1 });
  lib.close();
  await rename(file, join(folder, "B.cbz"));
  await writeFile(file, files["Book 10.CbZ"]);
  lib = new Library(db);
  const [copy, moved] = (await lib.scan())[0].children;
  assert.ok("favorite" in moved && "favorite" in copy);
  assert.equal(moved.id, key);
  assert.equal(moved.favorite, true);
  assert.equal(moved.customTitle, "My title");
  assert.equal(copy.customTitle, undefined);
  assert.throws(() =>
    lib.change(key, { kind: "title", value: "a".repeat(241) }),
  );
  assert.equal(
    lib.change(key, { kind: "title", value: "" }).customTitle,
    undefined,
  );
  assert.deepEqual(moved.marks, [1]);
  assert.equal(moved.position, 1);
  assert.equal(copy.status, "Unread");
  assert.equal(lib.change(key, { kind: "read" }).status, "Completed");
  assert.equal(lib.change(key, { kind: "unread" }).position, 0);
  assert.throws(() => lib.change(key, { kind: "bookmark", page: 3 }));
  lib.close();
});

import { Watchers } from "../native/watch.js";
import { mkdir, unlink } from "node:fs/promises";
test("nested native events coalesce and a dropped file grants no sibling access", async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), "watch-")));
  const sub = join(folder, "series");
  await mkdir(sub);
  const file = join(sub, "Comic.cbz");
  let events = 0;
  const watch = new Watchers(() => {
    events++;
  });
  await watch.sync([folder]);
  try {
    await writeFile(file, "partial");
    await writeFile(file, files["Book 10.CbZ"]);
    await writeFile(join(sub, "other.pdf"), "anything");
    await new Promise((resolve) => setTimeout(resolve, 1500));
    assert.equal(events, 1);
    const lib = new Library(":memory:");
    const { roots, openId } = await lib.drop([file]);
    assert.equal(roots[0].count, 1);
    assert.equal(roots[0].children[0].id, openId);
    assert.equal(await lib.reveal(openId!), file);
    await unlink(file);
    await assert.rejects(lib.reveal(openId!));
    lib.close();
  } finally {
    watch.close();
  }
});

import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { realpath } from "node:fs/promises";
import { listing, neighbors, collect, continuations } from "../ui/shelf.js";
test("v0.3 library migrates positions, filters and preserves bookmarks across reopen", async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), "migration-")));
  const database = join(folder, "old.sqlite");
  const path = join(folder, "Comic 10.cbz");
  await writeFile(path, files["Book 10.CbZ"]);
  const old = new DatabaseSync(database);
  old.exec(
    "CREATE TABLE roots(path TEXT PRIMARY KEY);CREATE TABLE progress(id TEXT PRIMARY KEY,page INTEGER NOT NULL); CREATE TABLE covers(id TEXT PRIMARY KEY, version TEXT NOT NULL, data BLOB NOT NULL);PRAGMA user_version=2;",
  );
  old.prepare("INSERT INTO roots VALUES(?)").run(folder);
  old
    .prepare("INSERT INTO progress VALUES(?,1)")
    .run(createHash("sha256").update(path).digest("hex"));
  old.close();
  let lib = new Library(database);
  const [first] = await lib.scan();
  const item = first.children[0];
  assert.ok("position" in item);
  assert.equal(item.position, 1);
  lib.change(item.id, { kind: "position", page: 1, total: 3 });
  lib.change(item.id, { kind: "bookmark", page: 1 });
  lib.change(item.id, { kind: "favorite" });
  lib.close();
  await writeFile(join(folder, "Comic 2.cbz"), files["Book 10.CbZ"]);
  lib = new Library(database);
  const roots = await lib.scan();
  for (const filter of [
    "Recently read",
    "Favorites",
    "Reading",
    "Bookmarks",
    "Continue reading",
  ])
    assert.equal(listing(roots, "", filter, "Title")[0].name, "Comic 10");
  for (const sort of ["Recently read", "Progress"])
    assert.equal(
      listing(roots, "COMIC", "All books", sort)[0].name,
      "Comic 10",
    );
  for (const sort of ["Title", "Date added"])
    assert.equal(listing(roots, "comic", "All books", sort)[0].name, "Comic 2");
  lib.close();
});

import { extended, novel } from "./formats.js";
test("CB7, CBT, ZIP, RAR, image variants and indexed EPUB resources", async () => {
  const folder = await extended();
  await writeFile(join(folder, "Morning.epub"), await novel());
  const lib = new Library(":memory:");
  const [root] = await lib.scan([folder]);
  assert.equal(root.count, 5);
  for (const book of root.children) {
    const source = await lib.open(book.id);
    assert.ok("count" in source);
    if (book.name === "Morning") {
      assert.ok(source.members?.includes("Book/content.opf"));
      const bytes = await lib.page(
        book.id,
        source.members!.indexOf("Book/start.xhtml"),
      );
      assert.match(bytes.toString(), /Morning light/);
      continue;
    }
    assert.equal(source.count, 3);
    for (const [i, name] of ["1.jpg", "2.webp", "10.gif"].entries()) {
      const data = await lib.page(book.id, i);
      if (book.name !== "Archive")
        assert.deepEqual(data, await readFile("tests/fixtures/images/" + name));
    }
  }
  lib.close();
});

test("watch preference persists, clearing thumbnails and removing a root leave books intact", async () => {
  const folder = await extended();
  const path = join(folder, "Archive.rar");
  const before = await readFile(path);
  const db = join(folder, "local.db");
  let lib = new Library(db);
  const [root] = await lib.scan([folder]);
  const key = root.children[0].id;
  const { version } = await lib.cover(key);
  await lib.cache(key, { data: images["1.png"], version });
  assert.equal(lib.manage({ kind: "list" }).covers, 1);
  assert.equal(lib.manage({ kind: "clear" }).covers, 0);
  lib.manage({ kind: "watch", enabled: false });
  lib.close();
  lib = new Library(db);
  assert.equal(lib.watching(), false);
  await lib.scan();
  assert.equal(lib.manage({ kind: "remove", id: root.id }).paths.length, 0);
  await assert.rejects(lib.open(key));
  assert.equal((await lib.scan()).length, 0);
  assert.deepEqual(await readFile(path), before);
  lib.close();
});

import { bookTitle } from "../ui/title.js";
test("separate issue information from the display title without losing ambiguous numbers", () => {
  assert.deepEqual(
    bookTitle({ name: "2013_10---INFINITY---01 (Jonathan Hickman)" }),
    {
      title: "Infinity",
      subtitle: "Issue 01 · Jonathan Hickman · 2013",
      label: "Infinity · Issue 01",
    },
  );
  assert.equal(
    bookTitle({ name: "Blade Runner 2049" }).title,
    "Blade Runner 2049",
  );
  assert.equal(
    bookTitle({ name: "A_Book #012 (2021)" }).label,
    "A Book · Issue 012",
  );
  assert.equal(
    bookTitle({ name: "Les_Mondes_Tome_3" }).label,
    "Les Mondes · Tome 3",
  );
  assert.equal(
    bookTitle({ name: "1984", customTitle: "My edition" }).label,
    "My edition",
  );
});

test("numbered releases use common conventions across series, formats and languages", () => {
  for (const [name, label] of [
    ["Choujin.X.T01.FRENCH.CBZ.eBook-Paprika+", "Choujin X · Tome 01"],
    [
      "Les.Cités.Obscures.T12.FRENCH.PDF.eBook-Atelier",
      "Les Cités Obscures · Tome 12",
    ],
    ["Another_Series_v03_ENGLISH_Digital-Team9", "Another Series · Volume 03"],
    ["Night.Signal.Vol.07.CBR", "Night Signal · Volume 07"],
    ["Blue.Sky.Ch.12.5.Digital", "Blue Sky · Chapter 12.5"],
    ["3.14.T02", "3.14 · Tome 02"],
    ["Dr. Stone T05", "Dr. Stone · Tome 05"],
    ["Spider-Man #004", "Spider-Man · Issue 004"],
    ["Spider-Man - The Return", "Spider-Man - The Return"],
    ["A.T01.The.Return", "A.T01.The.Return"],
    ["A.B.C.", "A.B.C."],
    ["The French", "The French"],
  ]) {
    assert.equal(bookTitle({ name }).label, label, name);
    assert.equal(
      bookTitle({ name, customTitle: "My own title" }).label,
      "My own title",
    );
  }
});

test("continuation follows sibling order and stops at folder, format and loose book boundaries", async () => {
  const folder = await mkdtemp(join(tmpdir(), "folio-next-"));
  const nested = join(folder, "series");
  await mkdir(nested);
  for (const name of ["1.cbz", "2.cbr", "10.cbz", "11.pdf"])
    await writeFile(
      join(nested, name),
      files[
        name.endsWith(".pdf")
          ? "Print.pdf"
          : name.endsWith(".cbr")
            ? "Book 1.cbr"
            : "Book 10.CbZ"
      ],
    );
  await writeFile(join(folder, "12.cbz"), files["Book 10.CbZ"]);
  const lib = new Library(":memory:");
  const roots = await lib.scan([folder]);
  const [first, second, third, pdf, last] = Array.from(collect(roots).values());
  assert.equal(neighbors(roots, first)?.next?.id, second.id);
  assert.equal(neighbors(roots, second)?.next?.name, "10");
  assert.equal(neighbors(roots, third)?.next, undefined);
  assert.equal(neighbors(roots, pdf)?.next, undefined);
  assert.equal(neighbors(roots, last)?.next, undefined);
  const event = { name: "Event", ids: [second.id, last.id] };
  const same = { name: "Series", ids: [second.id, third.id] };
  const missing = { name: "Offline", ids: [second.id, "missing", last.id] };
  const fork = continuations(
    roots,
    second,
    third,
    [same, event, missing],
    event,
  );
  assert.deepEqual(
    fork.options.map((choice) => choice.book.id),
    [last.id, third.id],
  );
  assert.equal(fork.automatic, undefined);
  assert.equal(
    continuations(roots, second, third, [same], same).automatic?.list,
    same,
  );
  assert.equal(
    continuations(roots, second, third, [missing], missing).automatic,
    undefined,
  );
  assert.deepEqual(continuations(roots, first, second, [event]).options, [
    { book: second },
  ]);
  assert.deepEqual(continuations(roots, last, undefined, [event]).options, []);
  lib.close();
  const loose = new Library(":memory:");
  const separate = await loose.scan([
    join(nested, "1.cbz"),
    join(nested, "2.cbr"),
  ]);
  assert.equal(neighbors(separate, first), undefined);
  loose.close();
});

test("catalog backup reopens independently, retains marks and skips covers", async () => {
  const folder = await mkdtemp(join(tmpdir(), "folio-backup-"));
  const path = join(folder, "library.sqlite");
  await writeFile(join(folder, "Test.cbz"), files["Book 10.CbZ"]);
  const lib = new Library(path);
  const [book] = collect(await lib.scan([folder])).values();
  lib.change(book.id, { kind: "position", page: 1, total: 3 });
  lib.change(book.id, { kind: "bookmark", page: 1 });
  await lib.cache(book.id, {
    version: (await lib.cover(book.id)).version,
    data: images["1.png"],
  });
  await Library.snapshot(path);
  lib.change(book.id, { kind: "unread" });
  await Library.snapshot(path);
  lib.close();
  const saved = new Library(path + ".backup-1");
  const [restored] = collect(await saved.scan()).values();
  assert.equal(restored.position, 1);
  assert.deepEqual(restored.marks, [1]);
  assert.equal(saved.manage({ kind: "list" }).covers, 0);
  saved.close();
});

import { detectPanels } from "../ui/panels.js";
test("guided reading splits tiers before columns and rejects weak gaps", () => {
  const ink = new Uint8Array(10000).fill(1);
  assert.deepEqual(detectPanels(ink, 100, 100, false), []);
  ink.fill(0, 4800, 5200);
  for (let y = 52; y < 100; y++) ink.fill(0, y * 100 + 48, y * 100 + 52);
  const order = detectPanels(ink, 100, 100, true);
  assert.deepEqual(
    order.map((r) => [r.x, r.y]),
    [
      [0, 0],
      [0.5, 0.5],
      [0, 0.5],
    ],
  );
  ink.fill(0);
  for (let y = 5; y < 99; y += 10) ink.fill(1, y * 100, y * 100 + 30);
  assert.deepEqual(detectPanels(ink, 100, 100, false), []);
});
