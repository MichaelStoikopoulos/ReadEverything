import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { open } from "node:fs/promises";
import { path7z } from "7zip-bin-full";

const execute = promisify(execFile);
const locked =
  "This comic is password-protected. Folio needs an unencrypted copy.";
const multipart =
  "This comic spans multiple volumes. Folio needs a single-volume copy.";
function checkProtection(listing: string) {
  if (
    /^(Multivolume|Split Before|Split After) = \+$/m.test(listing) ||
    /^ERROR = Missing volume/m.test(listing)
  )
    throw Error(multipart);
  if (/^Encrypted = \+$/m.test(listing)) throw Error(locked);
}
const maxPage = 32 * 1024 ** 2;
export const natural = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
}).compare;
// A comic's extension determines discovery, not the decoder. Never hand
// arbitrary content to 7-Zip's automatic format detection.
type ArchiveType = "zip" | "rar" | "rar5" | "7z";
export async function detectContainer(
  file: string,
): Promise<ArchiveType | "pdf"> {
  const handle = await open(file, "r");
  try {
    const header = Buffer.alloc(8);
    const { bytesRead } = await handle.read(header);
    const hex = header.toString("hex", 0, bytesRead);
    if (hex.startsWith("504b0304") || hex.startsWith("504b0506")) return "zip";
    if (hex.startsWith("526172211a0700")) return "rar";
    if (hex === "526172211a070100") return "rar5";
    if (hex.startsWith("377abcaf271c")) return "7z";
    if (hex.startsWith("255044462d")) return "pdf";
    if (bytesRead < 8)
      throw Error("File is too short to be a book. Check the download.");
    throw Error(
      "Unrecognized book format (header " +
        hex.toUpperCase() +
        "). Expected ZIP, RAR, 7z or PDF.",
    );
  } finally {
    await handle.close();
  }
}

export async function inspect(file: string, type: ArchiveType) {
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
    } catch (reason) {
      // A missing volume can produce a useful listing and a nonzero exit.
      const failure = reason as {
        stdout?: Buffer;
        stderr?: Buffer;
        killed?: boolean;
      };
      if (action === "l")
        checkProtection(failure.stdout?.toString().replaceAll("\r", "") ?? "");
      if (
        /Cannot open encrypted archive|Wrong password/i.test(
          failure.stderr?.toString() ?? "",
        )
      )
        throw Error(locked);
      if (failure.killed)
        throw Error("Archive read timed out or exceeded the output limit.");
      throw Error(
        "Could not read the archive. Check that the download is complete.",
      );
    }
  }
  const listing = (await run("l", 4 * 1024 ** 2, ["-slt"]))
    .toString()
    .replaceAll("\r", "");
  checkProtection(listing);
  // 7-Zip decodes preceding solid members internally and writes only the selected page.
  // Count non-image members too, since they can be part of the same compression block.
  const entries = listing
    .split("\n----------\n")
    .at(-1)!
    .trim()
    .split(/\n\n+(?=Path = )/);
  if (entries.length > 10000) throw Error("Too many archive entries");
  const names = new Set<string>();
  const pages: string[] = [];
  let total = 0;
  for (const entry of entries) {
    const path = /^Path = (.+)$/m.exec(entry)?.[1];
    if (!path) throw Error("Unreadable archive listing");
    const size = Number(/^Size = (\d+)$/m.exec(entry)?.[1]);
    total += size;
    if (!Number.isSafeInteger(size) || total > 4 * 1024 ** 3)
      throw Error("Invalid archive size or over the 4 GiB limit");
    if (
      !/\.(jpe?g|webp|gif|png)$/i.test(path) ||
      /(^|[\\/])(__MACOSX[\\/]|\._)/.test(path)
    )
      continue;
    if (
      size > maxPage ||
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
