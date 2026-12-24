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
import { path7z } from "7zip-bin-full";
import { download } from "./update.mjs";
import { record } from "./install.mjs";

export async function testUpgrade(folder, archive, version, mode = "normal") {
  const root = await mkdtemp(join(dirname(folder), "Upgrade test "));
  const migration = mode === "migration";

  if (migration) {
    const old = root + ".zip";
    await download(
      await fetch(
        "https://github.com/MichaelStoikopoulos/ReadEverything/releases/download/v0.9.0/Folio-Windows-x64.zip",
      ),
      old,
      "sha256:1da01ab81d95a29f946d26af1ac2fd8e14b9b922f9dcc5edce5efb9e230a8d71",
    );
    execFileSync(path7z, ["x", "-y", "-o" + root, old]);
  } else await cp(folder, root, { recursive: true });
  const app = join(root, "resources/app");
  const pkg = join(app, "package.json");
  const data = JSON.parse(await readFile(pkg, "utf8"));
  if (!migration) {
    data.version = "0.0.1";
    await writeFile(pkg, JSON.stringify(data));
  }
  const digest =
    "sha256:" +
    createHash("sha256")
      .update(await readFile(archive))
      .digest("hex");
  const name = migration ? "Folio-Windows-x64.zip" : "Selida-Windows-x64.zip";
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
  const command = migration ? "Update Folio.cmd" : "Update Selida.cmd";
  execFileSync("cmd.exe", ["/d", "/c", "call", JSON.stringify(command)], {
    windowsVerbatimArguments: true,
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CI: "true" },
  });
  const installed = await readdir(root);
  for (const name of ["Selida.exe", "Update Selida.cmd"])
    assert.ok(installed.includes(name));
  for (const name of ["Folio.exe", "Update Folio.cmd"])
    assert.equal(installed.includes(name), migration);
  assert.ok(!installed.some((n) => n.startsWith(".folio-update-")));
  assert.equal(await readFile(join(root, "Notes.txt"), "utf8"), "keep");
  assert.equal(
    await readFile(script, "utf8"),
    await readFile(join(folder, "resources/app/update.mjs"), "utf8"),
  );
  assert.equal(JSON.parse(await readFile(pkg, "utf8")).version, version);
  assert.deepEqual(
    await readFile(join(root, "LICENSE")),
    await readFile(join(folder, "LICENSE")),
  );
  console.log("Windows in-place upgrade passed", mode);
}
