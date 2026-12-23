import type { Book } from "../shared.js";

// XML is parsed in a detached document. Never attach publication nodes, styles,
// event attributes or supplied URLs to the app's document.
function xml(bytes: Uint8Array) {
  const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (/<!ENTITY|<!DOCTYPE[^>]*\[|<\?xml-stylesheet/i.test(source))
    throw Error("Unsupported XML declarations");
  const doc = new DOMParser().parseFromString(
    source.replaceAll("&nbsp;", "&#160;"),
    "application/xml",
  );
  if (doc.querySelector("parsererror")) throw Error("Malformed EPUB XML");
  return doc;
}
function local(base: string, href: string | null) {
  if (!href || /^[a-z][a-z0-9+.-]*:|^[/\\]|\\/i.test(href.trim())) return "";
  try {
    const path = decodeURIComponent(href.split(/[?#]/)[0]);
    const parts = base.split("/").slice(0, -1);
    for (const part of path.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") {
        if (!parts.pop()) return "";
      } else parts.push(part);
    }
    return parts.join("/");
  } catch {
    return "";
  }
}
export type Block = {
  offset: number;
  text: string;
  heading: boolean;
  image?: number;
};
export type Publication = {
  blocks: Block[];
  length: number;
  chapters: { title: string; offset: number }[];
};
export async function publication(
  book: Book,
  members: string[],
  signal?: AbortSignal,
) {
  const index = new Map(members.map((name, i) => [name, i]));
  let budget = 8 * 1024 * 1024;
  async function read(path: string) {
    signal?.throwIfAborted();
    const id = index.get(path);
    if (id === undefined) throw Error("Missing EPUB resource");
    const bytes = await window.folio.page(book.id, id);
    signal?.throwIfAborted();
    budget -= bytes.length;
    if (budget < 0) throw Error("EPUB text exceeds 8 MiB");
    return xml(bytes);
  }
  const container = await read("META-INF/container.xml");
  const opf = local(
    "",
    container.querySelector("rootfile")?.getAttribute("full-path") ?? null,
  );
  const pkg = await read(opf);
  const items = new Map<string, string>();
  let cover = "";
  const coverId = pkg
    .querySelector('meta[name="cover"]')
    ?.getAttribute("content");
  for (const item of pkg.querySelectorAll("manifest > item")) {
    const path = local(opf, item.getAttribute("href"));
    items.set(item.id, path);
    if (
      item.id === coverId ||
      item.getAttribute("properties")?.split(/\s+/).includes("cover-image")
    )
      cover = path;
  }
  const spine = Array.from(
    pkg.querySelectorAll("spine > itemref"),
    (ref) => items.get(ref.getAttribute("idref") ?? "") ?? "",
  );
  if (!spine.length || spine.length > 512)
    throw Error("Missing or oversized EPUB spine");
  const raster = (path: string) =>
    /\.(jpe?g|png|gif|webp)$/i.test(path) ? index.get(path) : undefined;
  async function load(firstOnly = false) {
    const blocks: Block[] = [],
      chapters: Publication["chapters"] = [];
    let length = 0;
    for (const path of spine) {
      if (!/\.(x?html?|xht)$/i.test(path))
        throw Error("Unsupported EPUB chapter type");
      const doc = await read(path);
      const body = doc.querySelector("body");
      if (!body) throw Error("Missing chapter body");
      const start = blocks.length;
      const offset = length;
      let text = "";
      function flush(heading = false) {
        const value = text.replace(/\s+/g, " ").trim();
        text = "";
        if (!value) return;
        blocks.push({ offset: length, text: value, heading });
        length += value.length;
      }
      function visit(node: Node, depth: number, heading = false) {
        if (depth > 80 || blocks.length > 25000)
          throw Error("EPUB structure is too complex");
        if (node.nodeType === Node.TEXT_NODE) {
          text += node.textContent;
          return;
        }
        if (!(node instanceof Element)) return;
        const tag = node.localName.toLowerCase();
        if (
          [
            "script",
            "style",
            "iframe",
            "object",
            "embed",
            "audio",
            "video",
            "form",
            "template",
            "noscript",
          ].includes(tag) ||
          node.hasAttribute("hidden")
        )
          return;
        if (tag === "img" || tag === "image") {
          const image = raster(
            local(
              path,
              node.getAttribute("src") ??
                node.getAttribute("href") ??
                node.getAttribute("xlink:href"),
            ),
          );
          if (image !== undefined) {
            flush();
            blocks.push({
              offset: length++,
              text: node.getAttribute("alt") || "",
              heading: false,
              image,
            });
          }
          return;
        }
        const block =
          /^(h[1-6]|p|br|div|li|blockquote|section|article|td|tr|pre|figcaption)$/.test(
            tag,
          );
        if (block) flush(heading);
        const title = /^h[1-6]$/.test(tag);
        for (const child of node.childNodes)
          visit(child, depth + 1, heading || title);
        if (block) flush(heading || title);
      }
      visit(body, 0);
      flush();
      if (blocks.length > start) {
        const title =
          blocks.slice(start).find((b) => b.heading)?.text ||
          doc.querySelector("title")?.textContent ||
          "Chapter " + (chapters.length + 1);
        chapters.push({ title: title.slice(0, 100), offset });
        if (firstOnly) break;
      }
    }
    if (!length) throw Error("No readable EPUB content");
    return { blocks, length, chapters };
  }
  return { cover: raster(cover), load };
}
export async function epubCover(book: Book, members: string[]) {
  const pub = await publication(book, members);
  const first = pub.cover === undefined ? await pub.load(true) : undefined;
  const image =
    pub.cover ?? first?.blocks.find((b) => b.image !== undefined)?.image;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  if (image !== undefined) {
    const bitmap = await createImageBitmap(
      new Blob([new Uint8Array(await window.folio.page(book.id, image))]),
    );
    const scale = 480 / Math.max(bitmap.width, bitmap.height);
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
  } else {
    canvas.width = 336;
    canvas.height = 480;
    ctx.fillStyle = "#f5f2e9";
    ctx.fillRect(0, 0, 336, 480);
    ctx.fillStyle = "#222";
    let y = 40;
    for (const b of first!.blocks) {
      ctx.font = b.heading ? "bold 21px Georgia" : "15px Georgia";
      let line = "";
      for (const word of b.text.split(" ")) {
        if (ctx.measureText(line + word).width > 286) {
          ctx.fillText(line, 24, y, 286);
          y += 21;
          line = "";
        }
        line += word + " ";
        if (y > 460) return canvas;
      }
      ctx.fillText(line, 24, y, 286);
      y += 30;
    }
  }
  return canvas;
}
