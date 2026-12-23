import {
  cp,
  mkdir,
  readFile,
  rename,
  writeFile,
  mkdtemp,
} from "node:fs/promises";
import electronPath from "electron";
import { dirname, join, resolve, relative, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { path7z } from "7zip-bin-full";
import { download } from "./update.mjs";

const win = process.platform === "win32";
if (!["linux", "win32"].includes(process.platform) || process.arch !== "x64")
  throw Error("Use an x64 Windows or Linux build host");
const out = resolve("out");
await mkdir(out, { recursive: true });
const folder = await mkdtemp(join(out, "Folio-"));
const app = join(folder, "resources/app");
const notices = join(folder, "notices");
await cp(dirname(electronPath), folder, {
  recursive: true,
  filter: (path) => !path.endsWith("default_app.asar"),
});
const exe = win ? "Folio.exe" : "Folio";
await rename(
  join(folder, win ? "electron.exe" : "electron"),
  join(folder, exe),
);
await mkdir(notices);
await mkdir(app, { recursive: true });
for (const part of [
  "dist/assets",
  "dist/native",
  "dist/index.html",
  "package.json",
]) {
  await cp(part, join(app, part), { recursive: true });
}
for (const dep of ["7zip-bin-full", "image-size", "unrar-async"]) {
  const dir = join("node_modules", dep);
  await cp(dir, join(app, dir), {
    recursive: true,
    filter: (path) => {
      const rel = relative(dir, path).split(sep).join("/");
      if (dep !== "7zip-bin-full")
        return !/^dist\/(test|build)(\/|$)/.test(rel);
      return (
        (!rel.includes("/") && !["win", "mac", "linux"].includes(rel)) ||
        rel === process.platform ||
        rel === process.platform + "/x64" ||
        (rel.startsWith(process.platform + "/x64/") && !rel.includes("7zc"))
      );
    },
  });
}
for (const name of [
  "lucide-react",
  "pdfjs-dist",
  "react",
  "react-dom",
  "scheduler",
]) {
  await cp("node_modules/" + name + "/LICENSE", join(notices, name + ".txt"));
}
if (win) {
  await cp("packaging/Update Folio.cmd", join(folder, "Update Folio.cmd"));
  await cp("packaging/update.mjs", join(app, "update.mjs"));
  await cp(
    "node_modules/7zip-bin-full/win/x64/License.txt",
    join(notices, "7zip-license.txt"),
  );
  for (const name of ["NOTICE.txt", "LGPL-2.1.txt"])
    await cp("packaging/" + name, join(notices, name));
  await download(
    await fetch(
      "https://github.com/ip7z/7zip/releases/download/26.06/7z2606-src.7z",
    ),
    join(notices, "7z2606-src.7z"),
    "sha256:e0364d39e8208557d939472c9a12d02ed1c12f45ca402e3b408bcaa63b36dd93",
  );
}
const { version } = JSON.parse(await readFile("package.json", "utf8"));
console.log("Testing packaged Folio", version);
execFileSync(process.execPath, ["dist/tests/smoke.js"], {
  stdio: "inherit",
  env: { ...process.env, FOLIO_EXE: join(folder, exe) },
});
if (win) {
  const archive = join(out, "Folio-Windows-x64.zip");
  await writeFile(archive + ".version", version);
  execFileSync(path7z, ["a", "-tzip", "-mx3", folder + ".zip", "."], {
    cwd: folder,
    stdio: "inherit",
  });
  await rename(folder + ".zip", archive);
  execFileSync(path7z, ["t", archive], { stdio: "inherit" });
}
