import { epubCover } from "./epub.js";
import type { Book } from "../shared.js";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export function readError(reason: unknown) {
  const message = reason instanceof Error ? reason.message : String(reason);
  return message.split("Error: ").pop()?.trim() || "Unable to read this file.";
}

export interface Pages {
  count: number;
  render(index: number, edge: number): Promise<HTMLCanvasElement>;
  close(): void;
}

function dimensions(width: number, height: number, edge: number) {
  const canvas = document.createElement("canvas");
  canvas.dataset.width = String(width);
  canvas.dataset.height = String(height);
  const scale = edge / Math.max(width, height);
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  return { canvas, scale };
}
export async function openBook(book: Book): Promise<Pages> {
  const source = await window.folio.open(book.id);
  if ("members" in source && source.members) {
    const members = source.members;
    return { count: 1, render: () => epubCover(book, members), close() {} };
  }
  if ("pdfSize" in source) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const { pdfSize, version } = source;
    const chunkSize = 1024 * 1024;
    const read = (begin: number, end: number) =>
      window.folio.range(book.id, { version, begin, end });
    const initial = new Uint8Array(await read(0, Math.min(chunkSize, pdfSize)));
    let stopped = false;
    const range = new pdfjs.PDFDataRangeTransport(pdfSize, initial, true);
    range.abort = () => {
      stopped = true;
    };
    const failure = Promise.withResolvers<never>();
    range.requestDataRange = (begin, end) => {
      void (async () => {
        if (end - begin > 32 * 1024 ** 2)
          throw Error("PDF requested too much data at once");
        const data = new Uint8Array(end - begin);
        for (let offset = begin; offset < end && !stopped; offset += chunkSize)
          data.set(
            await read(offset, Math.min(offset + chunkSize, end)),
            offset - begin,
          );
        if (!stopped) range.onDataRange(begin, data);
      })().catch((error) => {
        if (!stopped) {
          failure.reject(error);
          void loading.destroy();
        }
      });
    };
    const loading = pdfjs.getDocument({
      ...(initial.length === pdfSize
        ? { data: initial }
        : {
            range,
            rangeChunkSize: chunkSize,
            disableAutoFetch: true,
            disableStream: true,
          }),
      maxImageSize: 40000000,
      useWorkerFetch: true,
      cMapUrl: "folio://local/assets/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "folio://local/assets/standard_fonts/",
      iccUrl: "folio://local/assets/iccs/",
      wasmUrl: "folio://local/assets/wasm/",
      stopAtErrors: true,
    });
    const doc = await Promise.race([loading.promise, failure.promise]).catch(
      (error) => {
        void loading.destroy();
        throw error;
      },
    );
    return {
      count: doc.numPages,
      close() {
        void loading.destroy();
      },
      async render(index, edge) {
        const page = await Promise.race([
          doc.getPage(index + 1),
          failure.promise,
        ]);
        const original = page.getViewport({ scale: 1 });
        const { canvas, scale } = dimensions(
          original.width,
          original.height,
          edge,
        );
        try {
          await Promise.race([
            page.render({ canvas, viewport: page.getViewport({ scale }) })
              .promise,
            failure.promise,
          ]);
          return canvas;
        } finally {
          page.cleanup();
        }
      },
    };
  }
  return {
    count: source.count,
    close() {},
    async render(index, edge) {
      const bytes = await window.folio.page(book.id, index);
      const blob = new Blob([new Uint8Array(bytes)]);
      const bitmap = await createImageBitmap(blob);
      try {
        if (bitmap.width * bitmap.height > 40000000)
          throw Error("Page too large");
        const { canvas } = dimensions(
          bitmap.width,
          bitmap.height,
          Math.min(edge, Math.max(bitmap.width, bitmap.height)),
        );
        canvas
          .getContext("2d")!
          .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas;
      } finally {
        bitmap.close();
      }
    },
  };
}

// Only two visible-cover jobs at once. Queued work is discarded on unmount.
const queue = new Set<() => Promise<void>>();
let running = 0;
function pump() {
  const next = queue.values().next().value;
  if (running >= 2 || !next) return;
  queue.delete(next);
  running++;
  void next().finally(() => {
    running--;
    pump();
  });
}
export function thumbnail(
  book: Book,
  done: (canvas?: HTMLCanvasElement, error?: string) => void,
) {
  let active = true;
  async function work() {
    let pages: Pages | undefined;
    try {
      const cached = await window.folio.cover(book.id).catch(() => undefined);
      if (!active) return;
      if (cached?.data) {
        const bitmap = await createImageBitmap(
          new Blob([new Uint8Array(cached.data)]),
        ).catch(() => null);
        if (bitmap) {
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
          bitmap.close();
          if (active) done(canvas);
          return;
        }
      }
      pages = await openBook(book);
      // A damaged first image should not hide a readable comic.
      let firstError: unknown;
      for (let index = 0; index < Math.min(pages.count, 3) && active; index++) {
        try {
          const canvas = await pages.render(index, 480);
          if (!active) return;
          done(canvas);
          if (cached)
            canvas.toBlob(
              (blob) => {
                if (blob && blob.size <= 256 * 1024)
                  void blob
                    .arrayBuffer()
                    .then((buffer) =>
                      window.folio.cache(book.id, {
                        version: cached.version,
                        data: new Uint8Array(buffer),
                      }),
                    )
                    .catch(() => {});
              },
              "image/webp",
              0.86,
            );
          return;
        } catch (error) {
          firstError ??= error;
        }
      }
      if (active) throw firstError;
    } catch (reason) {
      if (active) done(undefined, readError(reason));
    } finally {
      pages?.close();
    }
  }
  queue.add(work);
  pump();
  return () => {
    active = false;
    queue.delete(work);
  };
}
