import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { open } from "node:fs/promises";
import { path7z } from "7zip-bin-full";

const execute = promisify(execFile);
const maxPage = 32 * 1024 ** 2;
export const natural = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
}).compare;
export async function inspect(file: string, format: "cbz" | "cbr") {
  const handle = await open(file, "r");
  const signature = Buffer.alloc(8);
  try {
    await handle.read(signature);
  } finally {
    await handle.close();
  }
  const hex = signature.toString("hex");
  const type = hex.startsWith("504b0304")
    ? "zip"
    : hex.startsWith("526172211a0700")
      ? "rar"
      : hex === "526172211a070100"
        ? "rar5"
        : null;
  if (!type || (format === "cbz") !== (type === "zip"))
    throw Error("Invalid archive signature");
  async function run(action: string, limit: number, extra: string[]) {
    try {
      const { stdout } = await execute(
        path7z,
        [
          action,
          "-t" + type,
          "-sccUTF-8",
          "-spd",
          "-p-",
          "-mmt=1",
          ...extra.slice(0, 1),
          "--",
          file,
          ...extra.slice(1),
        ],
        {
          encoding: "buffer",
          maxBuffer: limit,
          timeout: 15000,
          windowsHide: true,
        },
      );
      return stdout;
    } catch {
      throw Error("Archive is damaged, locked or exceeds read limits");
    }
  }
  const listing = (await run("l", 4 * 1024 ** 2, ["-slt"]))
    .toString()
    .replaceAll("\r", "");
  const entries = listing.split("\n----------\n").at(-1)!.trim().split("\n\n");
  if (entries.length > 10000) throw Error("Too many archive entries");
  const names = new Set<string>();
  const pages: string[] = [];
  let total = 0;
  for (const entry of entries) {
    const path = /^Path = (.+)$/m.exec(entry)?.[1];
    if (
      !path ||
      /^(Encrypted|Split Before|Split After|Solid) = \+$/m.test(entry)
    )
      throw Error("Encrypted, solid or split archive");
    if (
      !/\.(jpe?g|webp|gif|png)$/i.test(path) ||
      /(^|[\\/])(__MACOSX[\\/]|\._)/.test(path)
    )
      continue;
    const size = Number(/^Size = (\d+)$/m.exec(entry)?.[1]);
    total += size;
    if (
      !Number.isSafeInteger(size) ||
      size > maxPage ||
      total > 4 * 1024 ** 3 ||
      names.has(path.toLowerCase()) ||
      /^[\\/@-]|:|(^|[\\/])\.\.([\\/]|$)|[\x00-\x1f]/.test(path) ||
      /^(Symbolic Link|Hard Link) = .+$/m.test(entry)
    )
      throw Error("Unsafe, duplicate or oversized page");
    names.add(path.toLowerCase());
    pages.push(path);
  }
  if (!pages.length) throw Error("No readable images");
  pages.sort(natural);
  return {
    count: pages.length,
    read(index: number) {
      if (!Number.isInteger(index) || !pages[index])
        throw Error("Page out of range");
      return run("x", maxPage, ["-so", pages[index]]);
    },
  };
}
