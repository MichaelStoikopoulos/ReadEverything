import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  mkdir,
  lstat,
  readdir,
  readFile,
  rename,
  rm,
  rmdir,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

const manifest = "folio-files.json";
const launcher = "Update Selida.cmd";
const required = ["Selida.exe", launcher, "resources"];

// Hash entire top-level components, including names. A personal file added
// inside a managed component must prevent that component from being removed.
async function fingerprint(path) {
  const hash = createHash("sha256");
  async function visit(file, name) {
    const info = await lstat(file);
    if (info.isDirectory()) {
      hash.update(JSON.stringify(["dir", name]));
      for (const entry of (await readdir(file)).sort())
        await visit(join(file, entry), name + "/" + entry);
    } else if (info.isFile()) {
      hash.update(JSON.stringify(["file", name, info.size]));
      for await (const chunk of createReadStream(file)) hash.update(chunk);
    } else throw Error("Unsupported link or special file: " + file);
  }
  await visit(path, "");
  return hash.digest("hex");
}

export async function record(folder) {
  const files = {};
  for (const name of (await readdir(folder)).sort()) {
    if (name !== manifest) files[name] = await fingerprint(join(folder, name));
  }
  await writeFile(join(folder, manifest), JSON.stringify(files, null, 2));
}

async function verify(folder) {
  const file = join(folder, manifest);
  if (!(await lstat(file)).isFile()) throw Error("Invalid Selida file list");
  const files = JSON.parse(await readFile(file, "utf8"));
  const names = Object.keys(files);
  if (required.some((name) => !names.includes(name)))
    throw Error("Incomplete Selida package");
  const existing = new Set(await readdir(folder));
  for (const name of names) {
    if (
      !existing.has(name) ||
      name === manifest ||
      name.startsWith(".") ||
      /[\\/:]/.test(name)
    )
      throw Error("Missing or invalid Selida file: " + name);
    if ((await fingerprint(join(folder, name))) !== files[name])
      throw Error(
        "Changed files detected. Nothing replaced: " + join(folder, name),
      );
  }
  return files;
}

export async function install(root, work, move = rename) {
  const stage = join(work, "new");
  const backup = join(work, "backup");
  const old = await verify(root);
  const next = await verify(stage);
  if (old[launcher] !== next[launcher])
    throw Error("New launcher required. Use the full ZIP.");
  const existing = new Set((await readdir(root)).map((n) => n.toLowerCase()));
  for (const name of Object.keys(next)) {
    if (!Object.hasOwn(old, name) && existing.has(name.toLowerCase()))
      throw Error("A personal file is in the way: " + name);
  }
  const changed = (name) => name === "Selida.exe" || old[name] !== next[name];
  const undo = [];
  async function transfer(from, to, name) {
    const src = join(from, name),
      dest = join(to, name);
    await move(src, dest);
    undo.push(() => rename(dest, src));
  }
  await mkdir(backup);
  try {
    for (const name of [...Object.keys(old).filter(changed), manifest])
      await transfer(root, backup, name);
    for (const name of [...Object.keys(next).filter(changed), manifest])
      await transfer(stage, root, name);
  } catch (error) {
    let restored = true;
    for (const reverse of undo.reverse()) {
      try {
        await reverse();
      } catch {
        restored = false;
      }
    }
    if (!restored)
      throw Error("Restore incomplete. Keep the recovery files in " + work, {
        cause: error,
      });
    await rmdir(backup);
    throw Error(
      "Could not install. The previous version was restored. " + error.message,
    );
  }
  // Only discard the previous components once every replacement is in place.
  await rm(backup, { recursive: true, maxRetries: 3 });
  await rm(stage, { recursive: true, maxRetries: 3 });
}
