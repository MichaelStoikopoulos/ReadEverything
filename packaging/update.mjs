import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdtemp, readFile, rename, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { pipeline } from "node:stream/promises";
import { execFileSync, spawn } from "node:child_process";

const repo = "MichaelStoikopoulos/ReadEverything";
const name = "Folio-Windows-x64.zip";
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

async function update() {
  const { version } = JSON.parse(
    await readFile(join(import.meta.dirname, "package.json"), "utf8"),
  );
  console.log("Checking GitHub for updates to Folio " + version + "...");
  const response = await fetch(
    "https://api.github.com/repos/" + repo + "/releases/latest",
    { signal: AbortSignal.timeout(20000) },
  );
  if (!response.ok)
    throw Error("Cannot check releases. GitHub returned " + response.status);
  const release = newer(await response.json(), version);
  if (!release) {
    console.log("This version is up to date.");
    return;
  }
  const parent = resolve(import.meta.dirname, "../../..");
  const target = join(parent, "Folio-" + release.tag);
  const stage = await mkdtemp(join(parent, ".folio-update-"));
  const archive = join(stage, name);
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
  await access(join(stage, "Folio.exe"));
  await rename(stage, target);
  console.log("Open Folio.exe in " + target);
  spawn("explorer.exe", [target], { detached: true, stdio: "ignore" }).unref();
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  update().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
