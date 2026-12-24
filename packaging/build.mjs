import { embedIcon } from "./icon.mjs";
import { testUpgrade } from "./windows-test.mjs";
import {
  cp,
  mkdir,
  readFile,
  rename,
  writeFile,
  mkdtemp,
} from "node:fs/promises";
import electronPath from "electron";
import { dirname, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { path7z } from "7zip-bin-full";
import { record } from "./install.mjs";
import { download } from "./update.mjs";

const win = process.platform === "win32";
if (!["linux", "win32"].includes(process.platform) || process.arch !== "x64")
  throw Error("Use an x64 Windows or Linux build host");
const out = resolve("out");
await mkdir(out, { recursive: true });
const folder = await mkdtemp(join(out, "Selida-"));
const app = join(folder, "resources/app");
const notices = join(folder, "notices");
await cp(dirname(electronPath), folder, {
  recursive: true,
  filter: (path) => !path.endsWith("default_app.asar"),
});
const exe = win ? "Selida.exe" : "Selida";
await rename(
  join(folder, win ? "electron.exe" : "electron"),
  join(folder, exe),
);
const { version } = JSON.parse(await readFile("package.json", "utf8"));
if (win) await embedIcon(join(folder, exe), version);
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
for (const dep of ["image-size", "unrar-async"]) {
  const dir = join("node_modules", dep);
  await cp(dir, join(app, dir), { recursive: true });
}
const helper = "node_modules/7zip-bin-full";
for (const file of [
  "package.json",
  "index.js",
  "LICENSE.txt",
  ...(win ? ["win/x64/7z.exe", "win/x64/7z.dll"] : ["linux/x64/7zz"]),
]) {
  await cp(join(helper, file), join(app, helper, file));
}
execFileSync(join(app, helper, win ? "win/x64/7z.exe" : "linux/x64/7zz"), [
  "i",
]);
for (const font of ["manrope"])
  await cp(
    "node_modules/@fontsource-variable/" + font + "/LICENSE",
    join(notices, font + ".txt"),
  );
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
  await cp("packaging/Update Selida.cmd", join(folder, "Update Selida.cmd"));
  await cp("packaging/install.mjs", join(app, "install.mjs"));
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

console.log("Testing packaged Selida", version);
for (const suite of ["smoke", "phase4", "advanced"])
  execFileSync(process.execPath, ["dist/tests/" + suite + ".js"], {
    stdio: "inherit",
    env: { ...process.env, FOLIO_EXE: join(folder, exe) },
  });
if (win) {
  await record(folder);
  const archive = join(out, "Selida-Windows-x64.zip");
  await writeFile(archive + ".version", version);
  execFileSync(path7z, ["a", "-tzip", "-mx3", folder + ".zip", "."], {
    cwd: folder,
    stdio: "inherit",
  });
  await rename(folder + ".zip", archive);
  execFileSync(path7z, ["t", archive], { stdio: "inherit" });
  await testUpgrade(folder, archive, version);

  // Older updaters require the old EXE, byte-identical launcher and package ID.
  // Keep the clean Selida ZIP separate. Both aliases retire on the next update.
  const bridge = await mkdtemp(join(out, "Migration-"));
  await cp(folder, bridge, { recursive: true });
  await cp(join(folder, exe), join(bridge, "Folio.exe"));
  await cp(
    "packaging/legacy/Update Folio.cmd",
    join(bridge, "Update Folio.cmd"),
  );
  await record(bridge);
  const compatibility = join(out, "Folio-Windows-x64.zip");
  execFileSync(path7z, ["a", "-tzip", "-mx3", bridge + ".zip", "."], {
    cwd: bridge,
    stdio: "inherit",
  });
  await rename(bridge + ".zip", compatibility);
  execFileSync(path7z, ["t", compatibility], { stdio: "inherit" });
  await testUpgrade(bridge, archive, version, "aliases");
  await testUpgrade(folder, compatibility, version, "migration");
}
