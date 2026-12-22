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
  const scale = edge / Math.max(width, height);
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  return { canvas, scale };
}
export async function openBook(book: Book): Promise<Pages> {
  const source = await window.folio.open(book.id);
  if ("pdf" in source) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const loading = pdfjs.getDocument({
      data: new Uint8Array(source.pdf),
      maxImageSize: 40000000,
      useWorkerFetch: true,
      cMapUrl: "folio://local/assets/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "folio://local/assets/standard_fonts/",
      iccUrl: "folio://local/assets/iccs/",
      wasmUrl: "folio://local/assets/wasm/",
      stopAtErrors: true,
    });
    const doc = await loading.promise;
    return {
      count: doc.numPages,
      close() {
        void loading.destroy();
      },
      async render(index, edge) {
        const page = await doc.getPage(index + 1);
        const original = page.getViewport({ scale: 1 });
        const { canvas, scale } = dimensions(
          original.width,
          original.height,
          edge,
        );
        try {
          await page.render({ canvas, viewport: page.getViewport({ scale }) })
            .promise;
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
      pages = await openBook(book);
      if (!active) return;
      const canvas = await pages.render(0, 480);
      if (active) done(canvas);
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
