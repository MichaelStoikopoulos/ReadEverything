// Exercise the shipped batch launcher against the real ZIP without publishing it.
// Only the test installation gets a local substitute for GitHub's two responses.
import {
  appendFile,
  cp,
  mkdtemp,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { record } from "./install.mjs";

export async function testUpgrade(folder, archive, version) {
  const root = await mkdtemp(join(dirname(folder), "Upgrade test "));
  await cp(folder, root, { recursive: true });
  const app = join(root, "resources/app");
  const pkg = join(app, "package.json");
  const data = JSON.parse(await readFile(pkg, "utf8"));
  data.version = "0.0.1";
  await writeFile(pkg, JSON.stringify(data));
  const digest =
    "sha256:" +
    createHash("sha256")
      .update(await readFile(archive))
      .digest("hex");
  const name = "Folio-Windows-x64.zip";
  const tag_name = "v" + version;
  const browser_download_url =
    "https://github.com/MichaelStoikopoulos/ReadEverything/releases/download/" +
    tag_name +
    "/" +
    name;
  const metadata = {
    tag_name,
    assets: [{ name, digest, browser_download_url }],
  };
  const script = join(app, "update.mjs");
  const source = await readFile(script, "utf8");
  await writeFile(
    script,
    `globalThis.fetch=async url=>url===${JSON.stringify(browser_download_url)}
   ? new Response(await readFile(${JSON.stringify(archive)}))
   : Response.json(${JSON.stringify(metadata)});\n` + source,
  );
  await appendFile(join(root, "LICENSE"), "\nOld version\n");
  await record(root);
  await writeFile(join(root, "Notes.txt"), "keep");
  const before = await readdir(root);
  execFileSync("cmd.exe", ["/d", "/c", "call", '"Update Folio.cmd"'], {
    windowsVerbatimArguments: true,
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CI: "true" },
  });
  assert.deepEqual(await readdir(root), before);
  assert.equal(await readFile(join(root, "Notes.txt"), "utf8"), "keep");
  assert.equal(await readFile(script, "utf8"), source);
  assert.equal(JSON.parse(await readFile(pkg, "utf8")).version, version);
  assert.deepEqual(
    await readFile(join(root, "LICENSE")),
    await readFile(join(folder, "LICENSE")),
  );
  console.log("Windows in-place upgrade passed");
}
