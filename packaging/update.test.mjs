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
    name: "Folio-Windows-x64.zip",
    browser_download_url:
      "https://github.com/MichaelStoikopoulos/ReadEverything/releases/download/v0.10.0/Folio-Windows-x64.zip",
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
