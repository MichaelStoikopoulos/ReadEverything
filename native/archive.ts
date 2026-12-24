import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { open } from "node:fs/promises";
import { path7z } from "7zip-bin-full";

import { RARExtractor } from "unrar-async";

const execute = promisify(execFile);
const locked =
  "This comic is password-protected. Selida needs an unencrypted copy.";
const multipart =
  "This comic spans multiple volumes. Selida needs a single-volume copy.";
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
type ArchiveType = "zip" | "rar" | "rar5" | "7z" | "tar";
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
    const tar = Buffer.alloc(5);
    await handle.read(tar, 0, 5, 257);
    if (tar.toString() === "ustar") return "tar";
    if (bytesRead < 8)
      throw Error("File is too short to be a book. Check the download.");
    throw Error(
      "Unrecognized book format (header " +
        hex.toUpperCase() +
        "). Expected ZIP, RAR, 7z, TAR or PDF.",
    );
  } finally {
    await handle.close();
  }
}

class DecoderFailure extends Error {}
type Member = { path: string; size: number; link?: boolean };
function validate(entries: Member[], epub = false) {
  if (entries.length > 10000) throw Error("Too many archive entries");
  const names = new Set<string>();
  const pages: string[] = [];
  let total = 0;
  for (const { path, size, link } of entries) {
    if (!path) throw Error("Unreadable archive listing");
    total += size;
    if (!Number.isSafeInteger(size) || size < 0 || total > 4 * 1024 ** 3)
      throw Error("Invalid archive size or over the 4 GiB limit");
    if (
      (!/\.(jpe?g|webp|gif|png)$/i.test(path) &&
        !(epub && /\.(xml|opf|x?html?|xht)$/i.test(path))) ||
      /(^|[\\/])(__MACOSX[\\/]|\._)/.test(path)
    )
      continue;
    const key = path.replaceAll("\\", "/").toLowerCase();
    if (
      size > maxPage ||
      (epub &&
        !/\.(jpe?g|webp|gif|png)$/i.test(path) &&
        size > 2 * 1024 * 1024) ||
      names.has(key) ||
      /^[\\/@-]|:|(^|[\\/])\.\.([\\/]|$)|[\x00-\x1f]/.test(path) ||
      link
    )
      throw Error("Unsafe, duplicate or oversized page");
    names.add(key);
    pages.push(path);
  }
  if (!pages.length) throw Error("No readable images");
  return pages.sort(natural);
}

// UnRAR runs in its own worker, reading the archive by path. Never write members to disk.
async function unrar(file: string, page?: string) {
  const decoder = await RARExtractor.fromFile(file, {
    idleTimeoutMs: 15000,
    outputSizeLimitFactor: 1,
  });
  try {
    const result = await decoder.extract({
      files: (header) =>
        !!page &&
        header.unpSize <= maxPage &&
        header.name.replaceAll("\\", "/") === page,
    });
    if (result.arcHeader.flags.volume) throw Error(multipart);
    if (
      result.arcHeader.flags.headerEncrypted ||
      result.fileHeaders.some((h) => h.flags.encrypted)
    )
      throw Error(locked);
    const pages = validate(
      result.fileHeaders.map((h) => ({
        path: h.name.replaceAll("\\", "/"),
        size: h.unpSize,
      })),
    );
    if (!page) return { pages };
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const { fileHeader, extraction } of result.files) {
      if (!extraction) continue;
      if (fileHeader.name.replaceAll("\\", "/") !== page)
        throw Error("Unexpected archive member");
      for await (const chunk of extraction) {
        size += chunk.length;
        if (size > maxPage) throw Error("Oversized page");
        chunks.push(chunk);
      }
      if (size !== fileHeader.unpSize) throw Error("Incomplete image");
    }
    if (!size) throw Error("Missing image");
    return { pages, data: Buffer.concat(chunks) };
  } finally {
    decoder.close();
  }
}

export async function inspect(
  file: string,
  type: ArchiveType,
  executable = path7z,
  epub = false,
) {
  const rar = type === "rar" || type === "rar5";
  async function run(action: string, limit: number, extra: string[]) {
    try {
      const { stdout } = await execute(
        executable,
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
      throw new DecoderFailure(
        "Could not read the archive. Check that the download is complete.",
      );
    }
  }
  let fallback = false;
  let pages: string[];
  try {
    const listing = (await run("l", 4 * 1024 ** 2, ["-slt"]))
      .toString()
      .replaceAll("\r", "");
    checkProtection(listing);
    const entries = listing
      .split("\n----------\n")
      .at(-1)!
      .trim()
      .split(/\n\n+(?=Path = )/);
    pages = validate(
      entries.map((entry) => ({
        path: /^Path = (.+)$/m.exec(entry)?.[1] ?? "",
        size: Number(/^Size = (\d+)$/m.exec(entry)?.[1]),
        link: /^(Symbolic Link|Hard Link) = .+$/m.test(entry),
      })),
      epub,
    );
  } catch (reason) {
    if (!rar || !(reason instanceof DecoderFailure)) throw reason;
    pages = (await unrar(file)).pages;
    fallback = true;
  }
  return {
    count: pages.length,
    members: epub ? pages.map((p) => p.replaceAll("\\", "/")) : undefined,
    read(index: number) {
      const name = pages[index];
      if (!Number.isInteger(index) || !name) throw Error("Page out of range");
      const alternate = async () =>
        (await unrar(file, name.replaceAll("\\", "/"))).data!;
      if (fallback) return alternate();
      return run("x", maxPage, ["-so", name]).catch((reason) => {
        if (!rar || !(reason instanceof DecoderFailure)) throw reason;
        return alternate();
      });
    },
  };
}
