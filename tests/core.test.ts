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
  lib.save(key, 1);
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
