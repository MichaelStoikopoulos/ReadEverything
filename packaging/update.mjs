import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import {
  copyFile,
  mkdir,
  lstat,
  readFile,
  readdir,
  rm,
  rmdir,
  unlink,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { pipeline } from "node:stream/promises";
import { execFileSync } from "node:child_process";

import { install } from "./install.mjs";

const repo = "MichaelStoikopoulos/ReadEverything";
const name = "Selida-Windows-x64.zip";
export function newer(release, current) {
  if (
    !/^v\d+\.\d+\.\d+$/.test(release.tag_name) ||
    release.draft ||
    release.prerelease
  )
    throw Error("Unexpected release");
  const installed = current.split(".").map(Number);
  const parts = release.tag_name.slice(1).split(".").map(Number);
  const difference = parts.findIndex((part, i) => part !== installed[i]);
  if (difference === -1 || parts[difference] < installed[difference])
    return null;
  const asset = release.assets.find((item) => item.name === name);
  const url =
    "https://github.com/" +
    repo +
    "/releases/download/" +
    release.tag_name +
    "/" +
    name;
  if (
    asset?.browser_download_url !== url ||
    !/^sha256:[a-f0-9]{64}$/.test(asset.digest)
  )
    throw Error("No verified Windows asset available");
  return { url, digest: asset.digest, tag: release.tag_name };
}

export async function download(response, path, digest) {
  if (!response.ok || !response.body) throw Error("Download failed");
  const hash = createHash("sha256");
  await pipeline(
    response.body,
    async function* (chunks) {
      for await (const data of chunks) {
        hash.update(data);
        yield data;
      }
    },
    createWriteStream(path, { flags: "wx" }),
  );
  if ("sha256:" + hash.digest("hex") !== digest)
    throw Error("Checksum mismatch. Do not use the download.");
}

let cleanupWork;
async function update() {
  const root = resolve(import.meta.dirname, "../..");
  const [action, folder] = process.argv.slice(2);
  if (!/^\.folio-update-\d+-\d+-\d+$/.test(folder))
    throw Error("Run Update Selida.cmd");
  const work = join(root, folder);
  if (!(await lstat(work)).isDirectory()) throw Error("Invalid update folder");
  const stage = join(work, "new");
  const runtime = join(work, "runtime");
  const lock = join(root, ".folio-install.lock");
  const { version } = JSON.parse(
    await readFile(join(import.meta.dirname, "package.json"), "utf8"),
  );
  // The old batch file is a managed alias that the next install removes.
  // Never run an install from that file while cmd.exe is still reading it.
  if (action === "prepare" && process.execPath.endsWith("\\Folio.exe")) {
    console.log("Folio is now Selida. Use Update Selida.cmd in this folder.");
    return 0;
  }
  if (action === "install") {
    if (resolve(process.execPath) !== join(runtime, "Selida.exe"))
      throw Error("Run Update Selida.cmd");
    cleanupWork = work;
    await mkdir(lock);
    try {
      console.log("Checking installed files and applying the update...");
      await install(root, work);
      console.log("Selida updated. Open Selida.exe in the same folder.");
    } finally {
      await rmdir(lock);
    }
    return 0;
  }
  if (action !== "prepare" || (await readdir(work)).length)
    throw Error("Invalid update folder");
  cleanupWork = work;
  console.log("Checking GitHub for updates to Selida " + version + "...");
  const response = await fetch(
    "https://api.github.com/repos/" + repo + "/releases/latest",
    { signal: AbortSignal.timeout(20000) },
  );
  if (!response.ok)
    throw Error("Cannot check releases. GitHub returned " + response.status);
  const release = newer(await response.json(), version);
  if (!release) {
    console.log("This version is up to date.");
    return 0;
  }
  const archive = join(work, name);
  console.log("Downloading " + release.tag + " and checking SHA-256...");
  await download(
    await fetch(release.url, { signal: AbortSignal.timeout(600000) }),
    archive,
    release.digest,
  );
  const helper = join(
    import.meta.dirname,
    "node_modules/7zip-bin-full/win/x64/7z.exe",
  );
  execFileSync(helper, ["x", "-y", "-o" + stage, archive], {
    windowsHide: true,
  });
  await unlink(archive);
  const pkg = JSON.parse(
    await readFile(join(stage, "resources/app/package.json"), "utf8"),
  );
  if (pkg.name !== "folio" || "v" + pkg.version !== release.tag)
    throw Error("Unexpected package version");
  // The verified release supplies the temporary runtime. The launcher waits for
  // this process to exit before starting it, releasing Windows file locks.
  await mkdir(runtime);
  for (const entry of await readdir(stage)) {
    if (
      entry === "Selida.exe" ||
      entry.endsWith(".dll") ||
      entry.endsWith(".bin") ||
      entry === "icudtl.dat"
    )
      await copyFile(join(stage, entry), join(runtime, entry));
  }
  return 10;
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  update()
    .then((code) => {
      process.exitCode = code;
    })
    .catch(async (error) => {
      console.error(error.message);
      process.exitCode = 1;
      if (!cleanupWork) return;
      const work = cleanupWork;
      // Keep an incomplete rollback intact for manual recovery.
      const entries = await readdir(work).catch(() => null);
      if (entries && !entries.includes("backup")) {
        for (const entry of ["new", name])
          await rm(join(work, entry), { recursive: true, force: true });
        if (process.argv[2] === "prepare")
          await rm(join(work, "runtime"), { recursive: true, force: true });
      }
    });
}
