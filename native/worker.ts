import { parentPort, workerData } from "node:worker_threads";
import { Library } from "./library.js";

import { Watchers } from "./watch.js";
const notify = () => parentPort!.postMessage({ changed: true });
const watchers = new Watchers(notify);
setInterval(() => {
  if (!library.watching()) return;
  watchers.close();
  notify();
}, 90000).unref();
const library = new Library(workerData);
let checkAfter = 0;
function scheduleBackup() {
  if (Date.now() < checkAfter) return;
  checkAfter = Date.now() + 3600000;
  setTimeout(
    () =>
      void Library.snapshot(workerData).catch((error) =>
        console.error("Catalog backup failed", error),
      ),
    3000,
  ).unref();
}
type Job =
  | {
      serial: number;
      method: "manage";
      key: string;
      index: Parameters<Library["manage"]>[0];
      paths: never;
    }
  | {
      serial: number;
      method: "scan" | "open" | "page" | "reveal" | "cover" | "drop";
      paths: string[];
      key: string;
      index: number;
    }
  | {
      serial: number;
      method: "change";
      index: Parameters<Library["change"]>[1];
      key: string;
      paths: never;
    }
  | {
      serial: number;
      method: "range";
      key: string;
      index: Parameters<Library["range"]>[1];
      paths: never;
    }
  | {
      serial: number;
      method: "cache";
      key: string;
      index: Parameters<Library["cache"]>[1];
      paths: never;
    };
async function run({ method, key, index, paths }: Job) {
  switch (method) {
    case "drop":
    case "scan": {
      const result =
        method === "scan"
          ? await library.scan(paths)
          : await library.drop(paths);
      if (library.watching()) await watchers.sync(library.roots());
      return result;
    }
    case "manage": {
      const result = library.manage(index);
      if (index.kind === "remove" || index.kind === "watch") {
        watchers.close();
        if (result.watch) {
          await watchers.sync(library.roots());
        }
      }
      return result;
    }
    case "reveal":
      return library.reveal(key);
    case "open":
      return library.open(key);
    case "page":
      return library.page(key, index);
    case "cover":
      return library.cover(key);
    case "cache":
      return library.cache(key, index);
    case "range":
      return library.range(key, index);
    case "change": {
      const result = library.change(key, index);
      scheduleBackup();
      return result;
    }
  }
}
parentPort!.on("message", async (job: Job) => {
  try {
    const result = await run(job);
    parentPort!.postMessage({ serial: job.serial, result });
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "Read failed";
    parentPort!.postMessage({ serial: job.serial, error: message });
  }
});
