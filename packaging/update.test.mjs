import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { newer, download } from "./update.mjs";
const digest =
  "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
test("update only accepts a newer stable release at the expected repository", () => {
  const asset = {
    name: "Selida-Windows-x64.zip",
    browser_download_url:
      "https://github.com/MichaelStoikopoulos/ReadEverything/releases/download/v0.10.0/Selida-Windows-x64.zip",
    digest,
  };
  const release = { tag_name: "v0.10.0", assets: [asset] };
  assert.equal(newer(release, "0.2.0").digest, digest);
  assert.equal(newer(release, "0.10.0"), null);
  assert.equal(newer(release, "1.0.0"), null);
  assert.throws(() => newer({ ...release, draft: true }, "0.1.0"));
  assert.throws(() =>
    newer(
      {
        ...release,
        assets: [{ ...asset, browser_download_url: "https://example.com" }],
      },
      "0.1.0",
    ),
  );
});
test("verify the download before unpacking and never overwrite a file", async () => {
  const folder = await mkdtemp(join(tmpdir(), "update-"));
  const path = join(folder, "file");
  await download(new Response("abc"), path, digest);
  await assert.rejects(download(new Response("def"), path, digest));
  assert.equal(await readFile(path, "utf8"), "abc");
  await assert.rejects(
    download(new Response("def"), join(folder, "bad"), digest),
    /Checksum/,
  );
});

import { mkdir, writeFile, readdir, rename } from "node:fs/promises";
import { record, install } from "./install.mjs";

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "folio home "));
  const work = join(root, ".folio-update-test"),
    stage = join(work, "new");
  for (const [folder, version] of [
    [root, "old"],
    [stage, "new"],
  ]) {
    await mkdir(join(folder, "resources"), { recursive: true });
    await writeFile(join(folder, "resources", "app"), version);
    await writeFile(join(folder, "Selida.exe"), version);
    await writeFile(join(folder, "Update Selida.cmd"), "launcher");
    await writeFile(join(folder, version + ".dll"), "data");
    await record(folder);
  }
  await writeFile(join(root, "personal.cbr"), "untouched");
  return { root, work, stage };
}
test("swap in place, remove obsolete packaged files and keep personal files", async () => {
  const { root, work } = await setup();
  await install(root, work);
  assert.equal(await readFile(join(root, "Selida.exe"), "utf8"), "new");
  assert.equal(await readFile(join(root, "personal.cbr"), "utf8"), "untouched");
  assert.equal((await readdir(root)).includes("old.dll"), false);
  assert.deepEqual(await readdir(work), []);
});
test("reject modified installation, conflicting personal file and corrupt staged data", async () => {
  for (const path of [
    "resources/personal.pdf",
    "new.dll",
    ".folio-update-test/new/Selida.exe",
  ]) {
    const { root, work } = await setup();
    await writeFile(join(root, path), "mine");
    await assert.rejects(install(root, work), /Changed files|personal file/);
    assert.equal(await readFile(join(root, path), "utf8"), "mine");
    if (path !== "new.dll")
      assert.equal(await readFile(join(root, "Selida.exe"), "utf8"), "old");
  }
});
test("restore the installed app when replacement fails mid-update", async () => {
  const { root, work, stage } = await setup();
  await assert.rejects(
    install(root, work, async (from, to) => {
      if (from === join(stage, "resources")) throw Error("locked");
      await rename(from, to);
    }),
    /restored/,
  );
  for (const item of ["Selida.exe", "resources/app"])
    assert.equal(await readFile(join(root, item), "utf8"), "old");
  assert.equal((await readdir(root)).includes("new.dll"), false);
});
