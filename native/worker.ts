import { parentPort, workerData } from "node:worker_threads";
import { Library } from "./library.js";

const library = new Library(workerData);
type Job = {
  serial: number;
  method: "scan" | "open" | "page" | "save";
  paths: string[];
  key: string;
  index: number;
};
async function run({ method, key, index, paths }: Job) {
  switch (method) {
    case "scan":
      return library.scan(paths);
    case "open":
      return library.open(key);
    case "page":
      return library.page(key, index);
    case "save":
      return library.save(key, index);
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
